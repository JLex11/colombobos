import macroData from '../data/macro.json';
import municipiosRaw from '../data/municipios.json';
import verificacionesRaw from '../data/verificaciones.json';
import { calcularEjecucionPGN } from './calculo';
import { fetchPgnResumen2026, fetchSecopContratosCiudad } from './fuentes';
import { type KvStoreLike, putKvJson } from './kv';
import {
	combinarVerificaciones,
	extraerVerificacionesConWorkersAi,
	generarVerificacionesOficiales,
	parsearRssItems,
	RSS_FISCAL_COLOMBIA_URL,
	type WorkersAiLike,
} from './noticias-ia';
import {
	type ContratoSecop,
	type MacroSnapshot,
	type MunicipioResumen,
	parseMacroSnapshot,
	parseVerificaciones,
} from './schemas';

export const CRON_TTL_SECONDS = 86_400; // 24 horas (el Cron corre cada 6 horas)

export interface CronEnv {
	DATA_KV?: KvStoreLike;
	SOCRATA_APP_TOKEN?: string;
	AI?: WorkersAiLike;
}

export interface CronCiudadRef {
	slug: string;
	nombre: string;
}

export interface CronSyncOptions {
	fetchFn?: typeof fetch;
	ciudades?: CronCiudadRef[];
	limitPorCiudad?: number;
	rssUrl?: string;
	habilitarNoticiasIa?: boolean;
}

export interface CronSyncResult {
	ok: boolean;
	pgnActualizado: boolean;
	ciudadesActualizadas: string[];
	verificacionesActualizadas: boolean;
	totalVerificaciones: number;
	errores: string[];
	ejecutadoEn: string;
}

const ciudadesDefault: CronCiudadRef[] = (municipiosRaw as MunicipioResumen[]).map((m) => ({
	slug: m.slug,
	nombre: m.nombre,
}));

export async function ejecutarSincronizacionCron(
	env: CronEnv,
	opciones: CronSyncOptions = {},
): Promise<CronSyncResult> {
	const ejecutadoEn = new Date().toISOString();
	const errores: string[] = [];
	const ciudadesActualizadas: string[] = [];

	if (!env?.DATA_KV) {
		return {
			ok: false,
			pgnActualizado: false,
			ciudadesActualizadas,
			verificacionesActualizadas: false,
			totalVerificaciones: 0,
			errores: ['DATA_KV no disponible'],
			ejecutadoEn,
		};
	}

	const kv = env.DATA_KV;
	const appToken = env.SOCRATA_APP_TOKEN;
	const fetchFn = opciones.fetchFn ?? fetch;
	const ciudades = opciones.ciudades ?? ciudadesDefault;
	const limitPorCiudad = opciones.limitPorCiudad ?? 10;

	let macroActualizado: MacroSnapshot = parseMacroSnapshot(macroData);
	let pgnActualizado = false;
	try {
		const resumen = await fetchPgnResumen2026({ appToken, fetchFn });
		if (resumen && resumen.apropiacionVigenteBillones > 0) {
			const base = parseMacroSnapshot(macroData);
			const ejec = calcularEjecucionPGN(
				resumen.apropiacionVigenteBillones,
				resumen.compromisosBillones,
				resumen.pagosBillones,
			);
			macroActualizado = {
				...base,
				ejecucionPGN: {
					...base.ejecucionPGN,
					valor: ejec.pctPagado,
					comprometidoPct: ejec.pctComprometido,
					pagadoPct: ejec.pctPagado,
					rezagoPct: ejec.pctRezago,
					totalBillones: Number(resumen.apropiacionVigenteBillones.toFixed(1)),
					fechaCorte: resumen.fechaCorte,
				},
			};
			pgnActualizado = await putKvJson('macro:latest', macroActualizado, {
				kv,
				expirationTtl: CRON_TTL_SECONDS,
			});
			if (!pgnActualizado) {
				errores.push('No se pudo escribir macro:latest en DATA_KV');
			}
		} else {
			errores.push('PGN 2026 sin filas de VigenciaActual');
		}
	} catch (error) {
		errores.push(`Error sincronizando PGN: ${error instanceof Error ? error.message : String(error)}`);
	}

	const resultados = await Promise.allSettled(
		ciudades.map(async (ciudad) => {
			const contratos = await fetchSecopContratosCiudad(ciudad.nombre, {
				appToken,
				fetchFn,
				limit: limitPorCiudad,
			});
			if (contratos.length === 0) {
				return { slug: ciudad.slug, contratos: [] as ContratoSecop[], guardado: false };
			}
			const guardado = await putKvJson(`secop:${ciudad.slug}`, contratos, {
				kv,
				expirationTtl: CRON_TTL_SECONDS,
			});
			return { slug: ciudad.slug, contratos, guardado };
		}),
	);

	const todosContratos: ContratoSecop[] = [];
	for (let i = 0; i < resultados.length; i++) {
		const res = resultados[i];
		const ciudad = ciudades[i];
		if (res.status === 'fulfilled') {
			if (res.value.guardado) {
				ciudadesActualizadas.push(res.value.slug);
				todosContratos.push(...res.value.contratos);
			}
		} else {
			errores.push(
				`Error SECOP ${ciudad?.slug ?? i}: ${res.reason instanceof Error ? res.reason.message : String(res.reason)}`,
			);
		}
	}

	if (todosContratos.length > 0) {
		const topGlobal = todosContratos
			.sort((a, b) => b.valorContrato - a.valorContrato)
			.slice(0, 20);
		await putKvJson('secop:latest', topGlobal, {
			kv,
			expirationTtl: CRON_TTL_SECONDS,
		});
	}

	let verificacionesActualizadas = false;
	let totalVerificaciones = 0;
	try {
		const oficiales = generarVerificacionesOficiales(macroActualizado);
		let noticiasExtraidas: ReturnType<typeof generarVerificacionesOficiales> = [];

		if (env.AI && opciones.habilitarNoticiasIa !== false) {
			try {
				const rssUrl = opciones.rssUrl ?? RSS_FISCAL_COLOMBIA_URL;
				const respRss = await fetchFn(rssUrl, {
					headers: { Accept: 'application/rss+xml, application/xml, text/xml' },
				});
				if (respRss.ok) {
					const xml = await respRss.text();
					const itemsRss = parsearRssItems(xml, 6);
					noticiasExtraidas = await extraerVerificacionesConWorkersAi(itemsRss, env.AI, {
						fechaCorte: macroActualizado.ejecucionPGN.fechaCorte,
					});
				} else {
					errores.push(`Error RSS (${respRss.status})`);
				}
			} catch (error) {
				errores.push(
					`Error RSS/Workers AI: ${error instanceof Error ? error.message : String(error)}`,
				);
			}
		}

		const fallback = parseVerificaciones(verificacionesRaw);
		const combinadas = combinarVerificaciones(oficiales, noticiasExtraidas, fallback);
		totalVerificaciones = combinadas.length;
		verificacionesActualizadas = await putKvJson('verificaciones:latest', combinadas, {
			kv,
			expirationTtl: CRON_TTL_SECONDS,
		});
		if (!verificacionesActualizadas) {
			errores.push('No se pudo escribir verificaciones:latest en DATA_KV');
		}
	} catch (error) {
		errores.push(
			`Error generando verificaciones: ${error instanceof Error ? error.message : String(error)}`,
		);
	}

	const ok = pgnActualizado || ciudadesActualizadas.length > 0 || verificacionesActualizadas;
	return {
		ok,
		pgnActualizado,
		ciudadesActualizadas,
		verificacionesActualizadas,
		totalVerificaciones,
		errores,
		ejecutadoEn,
	};
}
