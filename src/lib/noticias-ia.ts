import { formatBillones, formatPorcentaje } from './format';
import {
	type MacroSnapshot,
	parseVerificaciones,
	type TemaVerificacion,
	type VerificacionDebate,
} from './schemas';

export const RSS_FISCAL_COLOMBIA_URL =
	'https://news.google.com/rss/search?q=(presupuesto+OR+%22deuda+p%C3%BAblica%22+OR+%22reforma+tributaria%22+OR+%22recaudo+DIAN%22+OR+%22ejecuci%C3%B3n+presupuestal%22)+Colombia&hl=es-419&gl=CO&ceid=CO:es-419';

export const WORKERS_AI_MODELO = '@cf/meta/llama-3.1-8b-instruct-fast';
import referencia from '../data/referencias.json';
export const INFLACION_BASE_DEFAULT_PCT = referencia.ipc;

export interface WorkersAiLike {
	run(model: string, input: Record<string, unknown>): Promise<unknown>;
}

export interface RssNoticiaItem {
	titulo: string;
	enlace: string;
	fuente: string;
	fechaISO: string;
}

export interface ExtraerNoticiasOptions {
	inflacionPct?: number;
	fechaCorte?: string;
	modelo?: string;
}

const TEMAS_PERMITIDOS = new Set<TemaVerificacion>([
	'presupuesto',
	'deuda',
	'impuestos',
	'ejecucion',
	'regiones',
]);

function decodificarXml(texto: string): string {
	return texto
		.replace(/^<!\[CDATA\[([\s\S]*?)\]\]>$/, '$1')
		.replace(/&amp;/g, '&')
		.replace(/&quot;/g, '"')
		.replace(/&#39;|&apos;/g, "'")
		.replace(/&lt;/g, '<')
		.replace(/&gt;/g, '>')
		.replace(/&#x([0-9a-fA-F]+);/g, (_m, hex: string) => String.fromCharCode(Number.parseInt(hex, 16)))
		.replace(/&#(\d+);/g, (_m, dec: string) => String.fromCharCode(Number.parseInt(dec, 10)))
		.replace(/\s+/g, ' ')
		.trim();
}

function extraerTag(bloque: string, tag: string): string {
	const regex = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, 'i');
	const match = regex.exec(bloque);
	return match ? decodificarXml(match[1].trim()) : '';
}

function normalizarFechaRss(raw: string, fallbackISO: string): string {
	if (!raw) return fallbackISO;
	const ms = Date.parse(raw);
	if (!Number.isFinite(ms)) return fallbackISO;
	return new Date(ms).toISOString().slice(0, 10);
}

/**
 * Parsea un feed RSS público con regex Web-standard (sin DOMParser ni APIs Node).
 */
export function parsearRssItems(xml: string, limit = 6): RssNoticiaItem[] {
	if (!xml || limit <= 0) return [];
	const fallbackISO = new Date().toISOString().slice(0, 10);
	const items: RssNoticiaItem[] = [];
	const regex = /<item(?:\s[^>]*)?>([\s\S]*?)<\/item>/gi;

	let match: RegExpExecArray | null;
	while ((match = regex.exec(xml)) !== null && items.length < limit) {
		const bloque = match[1];
		const tituloBruto = extraerTag(bloque, 'title');
		if (!tituloBruto) continue;

		const enlace = extraerTag(bloque, 'link');
		let fuente = extraerTag(bloque, 'source');
		let titulo = tituloBruto;

		// Google News suele anexar " - Nombre del medio" al final del título.
		const sepIdx = tituloBruto.lastIndexOf(' - ');
		if (sepIdx > 10) {
			if (!fuente) {
				fuente = tituloBruto.slice(sepIdx + 3).trim();
			}
			titulo = tituloBruto.slice(0, sepIdx).trim();
		}

		const fechaISO = normalizarFechaRss(extraerTag(bloque, 'pubDate'), fallbackISO);

		items.push({
			titulo,
			enlace: enlace || 'https://news.google.com/',
			fuente: fuente || 'Prensa colombiana',
			fechaISO,
		});
	}

	return items;
}

/**
 * Genera cards oficiales 100% deterministas (cero IA) a partir del snapshot/SODA2 de macro.
 */
export function generarVerificacionesOficiales(macro: MacroSnapshot): VerificacionDebate[] {
	const pgn = macro.ejecucionPGN;
	const dian = macro.recaudoDIAN;

	const pagadoFmt = formatPorcentaje(pgn.pagadoPct);
	const comprometidoFmt = formatPorcentaje(pgn.comprometidoPct);
	const totalPgnFmt = formatBillones(pgn.totalBillones);
	const dianActualCorto = formatBillones(dian.valor, { corto: true });
	const dianMetaCorto = formatBillones(dian.metaBillones, { corto: true });
	const dianFaltanteCorto = formatBillones(dian.faltanteBillones, { corto: true });

	return parseVerificaciones([
		{
			id: 'ejecucion-pgn-caja',
			tema: 'ejecucion',
			origen: 'oficial',
			titular: `${totalPgnFmt} vigentes en el PGN`,
			dondeSono: 'Seguimiento oficial de ejecución presupuestal (5phs-yqfw)',
			fechaPublicacion: pgn.fechaCorte,
			etiquetaOjo: 'Papel vs. Caja',
			tipoCalculo: 'ejecucion',
			nominalPct: 0,
			inflacionPct: 0,
			montoRefLabel: totalPgnFmt,
			comprometidoPct: pgn.comprometidoPct,
			pagadoPct: pgn.pagadoPct,
			loQueNoTeCuentan: `Una cosa es la plata anotada en papel y otra la que salió de caja. Con ${comprometidoFmt} comprometido y ${pagadoFmt} pagado, el resto sigue sin girar.`,
			fuente: pgn.fuente,
			urlOficial: pgn.urlOficial,
			fechaCorte: pgn.fechaCorte,
		},
		{
			id: 'recaudo-dian-meta',
			tema: 'impuestos',
			origen: 'oficial',
			titular: `El recaudo DIAN suma ${formatBillones(dian.valor)} en el año`,
			dondeSono: 'Reporte oficial de recaudo frente a la meta vigente',
			fechaPublicacion: dian.fechaCorte,
			etiquetaOjo: 'Meta vs. Caja',
			tipoCalculo: 'ejecucion',
			nominalPct: 0,
			inflacionPct: 0,
			montoRefLabel: `Meta ${dianMetaCorto}`,
			valorActualLabel: dianActualCorto,
			faltanteLabel: dian.faltanteBillones >= 0 ? `Faltan ${dianFaltanteCorto}` : 'Meta superada',
			comprometidoPct: 100.0,
			pagadoPct: dian.cumplimientoPct,
			loQueNoTeCuentan: `La meta anual es ${formatBillones(dian.metaBillones)}. Para saber si va al ritmo previsto habría que comparar con la meta acumulada para ese mismo mes.`,
			fuente: dian.fuente,
			urlOficial: dian.urlOficial,
			fechaCorte: dian.fechaCorte,
		},
	]);
}

function extraerTextoRespuestaAi(respuesta: unknown): string {
	if (typeof respuesta === 'string') return respuesta;
	if (typeof respuesta !== 'object' || respuesta === null) return '';

	const obj = respuesta as Record<string, unknown>;
	if (typeof obj.response === 'string') return obj.response;
	if (Array.isArray(obj.choices) && obj.choices.length > 0) {
		const first = obj.choices[0] as Record<string, unknown>;
		const message = first?.message as Record<string, unknown> | undefined;
		if (typeof message?.content === 'string') return message.content;
	}
	return '';
}

function extraerJsonArray(texto: string): unknown[] {
	const limpio = texto.replace(/```json|```/gi, '').trim();
	const inicio = limpio.indexOf('[');
	const fin = limpio.lastIndexOf(']');
	if (inicio === -1 || fin <= inicio) return [];
	try {
		const parsed = JSON.parse(limpio.slice(inicio, fin + 1));
		return Array.isArray(parsed) ? parsed : [];
	} catch {
		return [];
	}
}

function slugId(texto: string, idx: number): string {
	const base = texto
		.toLowerCase()
		.normalize('NFD')
		.replace(/[\u0300-\u036f]/g, '')
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '')
		.slice(0, 42);
	return `rss-${base || `dato-${idx}`}`;
}

/**
 * Usa Workers AI solo para extraer estructura JSON desde titulares RSS.
 * Nunca deja que el modelo calcule inflación, brechas o valores reales:
 * eso lo hace `calculo.ts` / `verificaciones.ts` de forma determinista.
 */
export async function extraerVerificacionesConWorkersAi(
	noticias: RssNoticiaItem[],
	ai: WorkersAiLike,
	opciones: ExtraerNoticiasOptions = {},
): Promise<VerificacionDebate[]> {
	if (noticias.length === 0) return [];

	const inflacionPct = opciones.inflacionPct ?? INFLACION_BASE_DEFAULT_PCT;
	const fechaCorte = opciones.fechaCorte ?? new Date().toISOString().slice(0, 10);
	const modelo = opciones.modelo ?? WORKERS_AI_MODELO;

	const listado = noticias
		.map((n, i) => `${i + 1}. [${n.fuente} | ${n.fechaISO}] ${n.titulo} (${n.enlace})`)
		.join('\n');

	const systemPrompt =
		'Eres un extractor neutral de cifras fiscales de Colombia. ' +
		'Devuelve UNICAMENTE un arreglo JSON (maximo 3 objetos, sin texto extra) con titulares que mencionen un cambio porcentual verificable sobre presupuesto, deuda, impuestos, ejecucion o regiones. ' +
		'Si ninguno trae porcentaje verificable, devuelve []. ' +
		'Cada objeto debe tener: indice (numero 1..N del titular), titular (string corto <= 90 chars), nominalPct (numero, ej. 8.4), tema ("presupuesto"|"deuda"|"impuestos"|"ejecucion"|"regiones"), montoRefLabel (string corto, ej. "$543,2 billones" o "Variación anual"), loQueNoTeCuentan (1 frase neutral explicando por que revisar inflacion o contexto).';

	let respuestaRaw: unknown;
	try {
		respuestaRaw = await ai.run(modelo, {
			messages: [
				{ role: 'system', content: systemPrompt },
				{ role: 'user', content: `Titulares recientes:\n${listado}` },
			],
			max_tokens: 900,
			temperature: 0.1,
		});
	} catch {
		return [];
	}

	const texto = extraerTextoRespuestaAi(respuestaRaw);
	const candidatos = extraerJsonArray(texto);
	const validas: VerificacionDebate[] = [];

	for (let i = 0; i < candidatos.length && validas.length < 3; i++) {
		const raw = candidatos[i];
		if (typeof raw !== 'object' || raw === null) continue;
		const obj = raw as Record<string, unknown>;

		const nominalPct = Number(obj.nominalPct);
		if (!Number.isFinite(nominalPct) || nominalPct < -50 || nominalPct > 200) continue;

		const idxNum = Number(obj.indice);
		const ref =
			Number.isInteger(idxNum) && idxNum >= 1 && idxNum <= noticias.length
				? noticias[idxNum - 1]
				: noticias[0];

		const temaRaw = typeof obj.tema === 'string' ? obj.tema.trim().toLowerCase() : 'presupuesto';
		const tema: TemaVerificacion = TEMAS_PERMITIDOS.has(temaRaw as TemaVerificacion)
			? (temaRaw as TemaVerificacion)
			: 'presupuesto';

		const titular =
			typeof obj.titular === 'string' && obj.titular.trim().length > 0
				? obj.titular.trim().slice(0, 110)
				: ref.titulo.slice(0, 110);

		const montoRefLabel =
			typeof obj.montoRefLabel === 'string' && obj.montoRefLabel.trim().length > 0
				? obj.montoRefLabel.trim().slice(0, 40)
				: 'Dato del titular';

		const loQueNoTeCuentan =
			typeof obj.loQueNoTeCuentan === 'string' && obj.loQueNoTeCuentan.trim().length > 0
				? obj.loQueNoTeCuentan.trim().slice(0, 260)
				: 'Sin descontar la inflación ni revisar la ejecución real, el porcentaje del titular puede verse más grande de lo que es a plata de hoy.';

		try {
			const [verificada] = parseVerificaciones([
				{
					id: slugId(titular, i),
					tema,
					origen: 'noticia',
					titular,
					dondeSono: `Titular reciente · ${ref.fuente}`,
					fechaPublicacion: ref.fechaISO,
					etiquetaOjo: 'Sin inflación',
					tipoCalculo: 'inflacion',
					nominalPct,
					inflacionPct,
					montoRefLabel,
					loQueNoTeCuentan,
					fuente: ref.fuente,
					urlOficial: ref.enlace,
					fechaCorte,
				},
			]);
			validas.push(verificada);
		} catch {
			// Omitir candidato malformado sin abortar el resto del lote.
		}
	}

	return validas;
}

/**
 * Combina cards oficiales (0 IA) + noticias extraídas + fallback curado,
 * deduplicando por id y asegurando mínimo 6 cards cuando el fallback lo permite.
 */
export function combinarVerificaciones(
	oficiales: VerificacionDebate[],
	noticias: VerificacionDebate[],
	fallback: VerificacionDebate[],
	maxTotal = 8,
): VerificacionDebate[] {
	const resultado: VerificacionDebate[] = [];
	const vistos = new Set<string>();

	const agregar = (lista: VerificacionDebate[], limite = maxTotal) => {
		for (const item of lista) {
			if (resultado.length >= limite) break;
			if (vistos.has(item.id)) continue;
			vistos.add(item.id);
			resultado.push(item);
		}
	};

	agregar(oficiales, maxTotal);
	agregar(noticias, maxTotal);
	agregar(fallback, Math.max(6, Math.min(maxTotal, resultado.length < 6 ? 6 : resultado.length)));

	return resultado;
}
