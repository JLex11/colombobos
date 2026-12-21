import { type ContratoSecop, parseContratoSecopSoda, parseNumeroSoda } from './schemas';

export const SODA_BASE_URL = 'https://www.datos.gov.co/resource';
export const DATASET_PGN = '5phs-yqfw';
export const DATASET_SECOP_CONTRATOS = 'jbjy-vk9h';
export const DATASET_SECOP_PROCESOS = 'p6dx-8zbt';

export const NOTA_PAGOS_SECOP =
	'Los contratos con $0 pagado en SECOP II no significan que no se haya girado plata: los pagos efectivos suelen reportarse en SIIF/CHIP y no siempre se actualizan aquí.';

const ORDEN_MESES: Record<string, number> = {
	enero: 1,
	febrero: 2,
	marzo: 3,
	abril: 4,
	mayo: 5,
	junio: 6,
	julio: 7,
	agosto: 8,
	septiembre: 9,
	setiembre: 9,
	octubre: 10,
	noviembre: 11,
	diciembre: 12,
};

export interface FilaPgnSoda {
	anio?: string | number;
	nombremes?: string;
	vigencia?: string;
	apropiacionvigente?: string | number;
	compromisos?: string | number;
	obligaciones?: string | number;
	pagos?: string | number;
	[key: string]: unknown;
}

export interface ResumenPgnMes {
	anio: number;
	nombreMes: string;
	numeroMes: number;
	vigencia: string;
	apropiacionVigenteBillones: number;
	compromisosBillones: number;
	obligacionesBillones: number;
	pagosBillones: number;
	pagadoPct: number;
	comprometidoPct: number;
	filasIncluidas: number;
	fechaCorte: string;
}

export interface SodaFetchOpciones {
	appToken?: string;
	fetchFn?: typeof fetch;
}

export interface SecopFetchOpciones extends SodaFetchOpciones {
	limit?: number;
}

function normalizarMes(nombre: unknown): { nombreLimpio: string; numero: number } | null {
	if (typeof nombre !== 'string') return null;
	const limpio = nombre.replace(/\u00a0/g, ' ').trim();
	const numero = ORDEN_MESES[limpio.toLowerCase()];
	if (!numero) return null;
	return { nombreLimpio: limpio, numero };
}

function parseMontoSeguro(valor: unknown): number {
	if (valor === null || valor === undefined || valor === '') return 0;
	try {
		return parseNumeroSoda(valor);
	} catch {
		return 0;
	}
}

function esVigenciaActual(valor: unknown): boolean {
	if (typeof valor !== 'string') return false;
	return valor.replace(/\u00a0/g, '').replace(/\s+/g, '').toLowerCase() === 'vigenciaactual';
}

/**
 * Selecciona exclusivamente el último mes calendario disponible de `VigenciaActual`
 * en `5phs-yqfw`. Nunca suma meses entre sí porque los valores son acumulados YTD
 * y en 2026 pueden faltar meses intermedios (ej. Febrero o Marzo).
 */
export function seleccionarUltimoMesPgn(filas: FilaPgnSoda[]): ResumenPgnMes | null {
	const vigentes = filas.filter((f) => esVigenciaActual(f.vigencia));
	if (vigentes.length === 0) return null;

	const conMes = vigentes
		.map((fila) => {
			const mes = normalizarMes(fila.nombremes);
			if (!mes) return null;
			const anio = Math.round(parseMontoSeguro(fila.anio));
			if (anio < 2000) return null;
			return { fila, anio, nombreMes: mes.nombreLimpio, numeroMes: mes.numero };
		})
		.filter((item): item is NonNullable<typeof item> => item !== null);

	if (conMes.length === 0) return null;

	let maxAnio = conMes[0].anio;
	let maxMes = conMes[0].numeroMes;
	let nombreMesMax = conMes[0].nombreMes;

	for (const item of conMes) {
		if (item.anio > maxAnio || (item.anio === maxAnio && item.numeroMes > maxMes)) {
			maxAnio = item.anio;
			maxMes = item.numeroMes;
			nombreMesMax = item.nombreMes;
		}
	}

	const ultimoMesFilas = conMes.filter(
		(item) => item.anio === maxAnio && item.numeroMes === maxMes,
	);

	let apropiacionCOP = 0;
	let compromisosCOP = 0;
	let obligacionesCOP = 0;
	let pagosCOP = 0;

	for (const item of ultimoMesFilas) {
		apropiacionCOP += parseMontoSeguro(item.fila.apropiacionvigente);
		compromisosCOP += parseMontoSeguro(item.fila.compromisos);
		obligacionesCOP += parseMontoSeguro(item.fila.obligaciones);
		pagosCOP += parseMontoSeguro(item.fila.pagos);
	}

	const BILLON = 1_000_000_000_000;
	const apropiacionVigenteBillones = Number((apropiacionCOP / BILLON).toFixed(2));
	const compromisosBillones = Number((compromisosCOP / BILLON).toFixed(2));
	const obligacionesBillones = Number((obligacionesCOP / BILLON).toFixed(2));
	const pagosBillones = Number((pagosCOP / BILLON).toFixed(2));

	const pagadoPct =
		apropiacionCOP > 0 ? Number(((pagosCOP / apropiacionCOP) * 100).toFixed(1)) : 0;
	const comprometidoPct =
		apropiacionCOP > 0 ? Number(((compromisosCOP / apropiacionCOP) * 100).toFixed(1)) : 0;
	const mesISO = String(maxMes).padStart(2, '0');

	return {
		anio: maxAnio,
		nombreMes: nombreMesMax,
		numeroMes: maxMes,
		vigencia: 'VigenciaActual',
		apropiacionVigenteBillones,
		compromisosBillones,
		obligacionesBillones,
		pagosBillones,
		pagadoPct,
		comprometidoPct,
		filasIncluidas: ultimoMesFilas.length,
		fechaCorte: `${maxAnio}-${mesISO}-01`,
	};
}

function construirHeadersSoda(appToken?: string): HeadersInit {
	const headers: Record<string, string> = {
		Accept: 'application/json',
	};
	if (appToken && appToken.trim().length > 0) {
		headers['X-App-Token'] = appToken.trim();
	}
	return headers;
}

function escaparLiteralSoql(valor: string): string {
	return valor.replace(/'/g, "''");
}

export async function fetchPgnResumen2026(
	opciones: SodaFetchOpciones = {},
): Promise<ResumenPgnMes | null> {
	const fetchImpl = opciones.fetchFn ?? fetch;
	const params = new URLSearchParams({
		$select:
			'anio,nombremes,vigencia,sum(apropiacionvigente) as apropiacionvigente,sum(compromisos) as compromisos,sum(obligaciones) as obligaciones,sum(pagos) as pagos',
		$where: "anio='2026' AND vigencia='VigenciaActual'",
		$group: 'anio,nombremes,vigencia',
		$limit: '50',
	});

	const url = `${SODA_BASE_URL}/${DATASET_PGN}.json?${params.toString()}`;
	const resp = await fetchImpl(url, {
		headers: construirHeadersSoda(opciones.appToken),
	});

	if (!resp.ok) {
		throw new Error(`Error consultando PGN (${DATASET_PGN}): HTTP ${resp.status}`);
	}

	const data = await resp.json();
	if (!Array.isArray(data)) {
		throw new Error(`Respuesta inválida de PGN (${DATASET_PGN}): se esperaba un arreglo.`);
	}

	return seleccionarUltimoMesPgn(data as FilaPgnSoda[]);
}

export async function fetchSecopContratosCiudad(
	ciudad: string,
	opciones: SecopFetchOpciones = {},
): Promise<ContratoSecop[]> {
	const ciudadLimpia = ciudad.trim();
	if (!ciudadLimpia) return [];

	const limit = Math.min(Math.max(Math.round(opciones.limit ?? 10), 1), 50);
	const fetchImpl = opciones.fetchFn ?? fetch;

	const params = new URLSearchParams({
		$select: [
			'id_contrato',
			'nombre_entidad',
			'ciudad',
			'departamento',
			'objeto_del_contrato',
			'descripcion_del_proceso',
			'proveedor_adjudicado',
			'estado_contrato',
			'tipo_de_contrato',
			'modalidad_de_contratacion',
			'valor_del_contrato',
			'valor_pagado',
			'dias_adicionados',
			'fecha_de_firma',
			'ultima_actualizacion',
			'urlproceso',
		].join(','),
		$where: `upper(ciudad) = '${escaparLiteralSoql(ciudadLimpia.toUpperCase())}' AND valor_del_contrato IS NOT NULL`,
		$order: 'valor_del_contrato DESC',
		$limit: String(limit),
	});

	const url = `${SODA_BASE_URL}/${DATASET_SECOP_CONTRATOS}.json?${params.toString()}`;
	const resp = await fetchImpl(url, {
		headers: construirHeadersSoda(opciones.appToken),
	});

	if (!resp.ok) {
		throw new Error(`Error consultando SECOP II (${DATASET_SECOP_CONTRATOS}): HTTP ${resp.status}`);
	}

	const data = await resp.json();
	if (!Array.isArray(data)) {
		throw new Error(
			`Respuesta inválida de SECOP II (${DATASET_SECOP_CONTRATOS}): se esperaba un arreglo.`,
		);
	}

	const contratos: ContratoSecop[] = [];
	for (const fila of data) {
		try {
			contratos.push(parseContratoSecopSoda(fila));
		} catch {
			// Omitir filas incompletas sin `id_contrato` para no tumbar el listado.
		}
	}

	return contratos;
}
