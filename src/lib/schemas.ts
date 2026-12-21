export type UnidadFiscal = 'cop_billones' | 'cop_mes' | 'porcentaje' | 'pct_pib' | 'pp';

export interface DatoFiscal<T = number> {
	id: string;
	valor: T;
	unidad: UnidadFiscal;
	etiqueta: string;
	terminoOficial?: string;
	fuente: string;
	urlOficial: string;
	fechaCorte: string;
	metodologia?: string;
	formula?: string;
	notaNeutralidad?: string;
}

export interface GlosarioItem {
	id: string;
	termino: string;
	terminoOficial: string;
	definicion: string;
	ejemplo?: string;
}

export interface FlujoGastoItem {
	id: string;
	etiqueta: string;
	terminoOficial?: string;
	porcentaje: number;
	billones: number;
	color?: 'accent' | 'ok' | 'warn' | 'alert' | 'ink';
}

export interface MacroSnapshot {
	fechaCorte: string;
	notaCorte: string;
	deficitFiscal: DatoFiscal<number> & {
		ingresosPctPib: number;
		gastosPctPib: number;
		modoCasaBasePct: number;
	};
	deudaPublica: DatoFiscal<number> & {
		interesesPctPgn: number;
		tendencia2022_2026Pp: number;
		pico2020PctPib: number;
	};
	ejecucionPGN: DatoFiscal<number> & {
		apropiadoPct: number;
		comprometidoPct: number;
		pagadoPct: number;
		rezagoPct: number;
		totalBillones: number;
	};
	recaudoDIAN: DatoFiscal<number> & {
		metaBillones: number;
		cumplimientoPct: number;
		faltanteBillones: number;
	};
	flujoGasto: {
		fuente: string;
		urlOficial: string;
		fechaCorte: string;
		metodologia: string;
		totalBillones: number;
		porSector: FlujoGastoItem[];
		porOrigen: FlujoGastoItem[];
	};
}

export interface PuntoSerieHistorica {
	anio: number;
	gobierno: string;
	deudaPctPib: number;
	variacionNominalPct: number;
	variacionRealPct: number;
	inflacionPct: number;
	hito?: string;
}

export interface SerieHistorica {
	id: string;
	titulo: string;
	subtitulo: string;
	fuente: string;
	urlOficial: string;
	fechaCorte: string;
	metodologia: string;
	puntos: PuntoSerieHistorica[];
}

export interface TrucoCifra {
	id: string;
	numero: number;
	titulo: string;
	loQueDicen: string;
	loQueNoTeCuentan: string;
	ejemploCifra: string;
	comoVerificar: string;
}

export type TemaVerificacion = 'presupuesto' | 'deuda' | 'impuestos' | 'ejecucion' | 'regiones';
export type OrigenVerificacion = 'noticia' | 'oficial';
export type TipoCalculoVerificacion = 'inflacion' | 'ejecucion' | 'pib';

export interface VerificacionDebate {
	id: string;
	tema: TemaVerificacion;
	origen: OrigenVerificacion;
	titular: string;
	dondeSono: string;
	fechaPublicacion: string;
	etiquetaOjo: string;
	tipoCalculo: TipoCalculoVerificacion;
	nominalPct: number;
	inflacionPct: number;
	montoRefLabel: string;
	pagadoPct?: number;
	comprometidoPct?: number;
	valorActualLabel?: string;
	faltanteLabel?: string;
	pibAntesPct?: number;
	pibAntesAnio?: number;
	pibActualPct?: number;
	pibPicoPct?: number;
	pibPicoAnio?: number;
	loQueNoTeCuentan: string;
	fuente: string;
	urlOficial: string;
	fechaCorte: string;
}

export type TarjetaFormato = '1:1' | '9:16' | '16:9';
export type TarjetaTema = 'claro' | 'oscuro';

export interface TarjetaPayload {
	id: string;
	badge: string;
	titulo: string;
	cifraPrincipal: string;
	cifraComparada?: string;
	brechaLabel?: string;
	contexto: string;
	modoCasaLabel?: string;
	fuente: string;
	fechaCorte: string;
	formato: TarjetaFormato;
	tema: TarjetaTema;
}

export interface ObraPublica {
	id: string;
	nombre: string;
	sector: string;
	avanceFisicoPct: number;
	avanceFinancieroPct: number;
	retrasoMeses: number;
	presupuestoBillones?: number;
	presupuestoCOP: number;
	estado: 'en-curso' | 'atrasada' | 'entregada';
	x: number;
	y: number;
	entidad: string;
	urlOficial: string;
}

export interface ContratoSecop {
	idContrato: string;
	entidad: string;
	ciudad: string;
	departamento: string;
	objeto: string;
	contratista: string;
	estado: string;
	tipo: string;
	modalidad: string;
	valorContrato: number;
	valorPagado: number;
	diasAdicionados: number;
	fechaFirma: string;
	ultimaActualizacion?: string;
	urlProceso: string;
}

export interface MunicipioResumen {
	slug: string;
	codigoDane: string;
	nombre: string;
	departamento: string;
	poblacion: number;
	plataPropiaPct: number;
	plataNacionPct: number;
	inversionPerCapitaCOP: number;
	ejecucionPct: number;
	fechaCorte: string;
	fuente: string;
	urlOficial: string;
	obras: ObraPublica[];
	contratosDestacados: ContratoSecop[];
}

const UNIDADES_VALIDAS = new Set<UnidadFiscal>([
	'cop_billones',
	'cop_mes',
	'porcentaje',
	'pct_pib',
	'pp',
]);

function esObjeto(valor: unknown): valor is Record<string, unknown> {
	return typeof valor === 'object' && valor !== null && !Array.isArray(valor);
}

function exigirString(obj: Record<string, unknown>, campo: string, contexto: string): string {
	const v = obj[campo];
	if (typeof v !== 'string' || v.trim().length === 0) {
		throw new Error(`[${contexto}] Campo "${campo}" inválido o vacío.`);
	}
	return v.trim();
}

function exigirFechaISO(obj: Record<string, unknown>, campo: string, contexto: string): string {
	const fecha = exigirString(obj, campo, contexto);
	if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) {
		throw new Error(`[${contexto}] Campo "${campo}" debe tener formato YYYY-MM-DD (recibido: ${fecha}).`);
	}
	return fecha;
}

function exigirNumero(obj: Record<string, unknown>, campo: string, contexto: string): number {
	return parseNumeroSoda(obj[campo], `${contexto}.${campo}`);
}

function limpiarTextoSoda(valor: unknown, fallback = 'No reportado'): string {
	if (typeof valor !== 'string') return fallback;
	const limpio = valor
		.replace(/\u00a0/g, ' ')
		.replace(/\/+$/g, '')
		.replace(/\s+/g, ' ')
		.trim();
	if (!limpio) return fallback;
	const lower = limpio.toLowerCase();
	if (lower === 'no definido' || lower === 'sin descripcion' || lower === 'sin descripción') {
		return fallback;
	}
	return limpio;
}

function normalizarEstadoSecop(raw: unknown): string {
	const texto = limpiarTextoSoda(raw, 'Sin estado');
	if (texto === 'Sin estado') return texto;
	return texto.charAt(0).toUpperCase() + texto.slice(1).toLowerCase();
}

/**
 * Convierte valores numéricos de snapshots o respuestas SODA2 (`datos.gov.co`),
 * donde los números suelen llegar serializados como strings.
 */
export function parseNumeroSoda(valor: unknown, campo = 'valor'): number {
	if (typeof valor === 'number') {
		if (!Number.isFinite(valor)) {
			throw new Error(`[${campo}] Número no finito.`);
		}
		return valor;
	}
	if (typeof valor === 'string') {
		const limpio = valor.replace(/\u00a0/g, ' ').trim();
		if (limpio.length === 0) {
			throw new Error(`[${campo}] Cadena numérica vacía.`);
		}
		const n = Number(limpio);
		if (!Number.isFinite(n)) {
			throw new Error(`[${campo}] No es un número válido: "${valor}".`);
		}
		return n;
	}
	throw new Error(`[${campo}] Tipo no numérico (${typeof valor}).`);
}

function parseNumeroOpcionalSoda(valor: unknown, fallback = 0): number {
	if (valor === undefined || valor === null || valor === '') return fallback;
	try {
		return parseNumeroSoda(valor);
	} catch {
		return fallback;
	}
}

export function parseDatoFiscal(input: unknown, contexto = 'DatoFiscal'): DatoFiscal<number> {
	if (!esObjeto(input)) {
		throw new Error(`[${contexto}] Se esperaba un objeto.`);
	}
	const unidad = exigirString(input, 'unidad', contexto) as UnidadFiscal;
	if (!UNIDADES_VALIDAS.has(unidad)) {
		throw new Error(`[${contexto}] Unidad no válida: "${unidad}".`);
	}
	const dato: DatoFiscal<number> = {
		id: exigirString(input, 'id', contexto),
		valor: exigirNumero(input, 'valor', contexto),
		unidad,
		etiqueta: exigirString(input, 'etiqueta', contexto),
		fuente: exigirString(input, 'fuente', contexto),
		urlOficial: exigirString(input, 'urlOficial', contexto),
		fechaCorte: exigirFechaISO(input, 'fechaCorte', contexto),
	};
	if (typeof input.terminoOficial === 'string') dato.terminoOficial = input.terminoOficial;
	if (typeof input.metodologia === 'string') dato.metodologia = input.metodologia;
	if (typeof input.formula === 'string') dato.formula = input.formula;
	if (typeof input.notaNeutralidad === 'string') dato.notaNeutralidad = input.notaNeutralidad;
	return dato;
}

export function parseGlosario(input: unknown): Record<string, GlosarioItem> {
	if (!Array.isArray(input)) {
		throw new Error('[glosario] Se esperaba un arreglo de términos.');
	}
	const mapa: Record<string, GlosarioItem> = {};
	for (let i = 0; i < input.length; i++) {
		const raw = input[i];
		const ctx = `glosario[${i}]`;
		if (!esObjeto(raw)) {
			throw new Error(`[${ctx}] Se esperaba un objeto.`);
		}
		const item: GlosarioItem = {
			id: exigirString(raw, 'id', ctx),
			termino: exigirString(raw, 'termino', ctx),
			terminoOficial: exigirString(raw, 'terminoOficial', ctx),
			definicion: exigirString(raw, 'definicion', ctx),
		};
		if (typeof raw.ejemplo === 'string' && raw.ejemplo.trim().length > 0) {
			item.ejemplo = raw.ejemplo.trim();
		}
		mapa[item.id] = item;
	}
	return mapa;
}

function parseFlujoLista(input: unknown, contexto: string): FlujoGastoItem[] {
	if (!Array.isArray(input) || input.length === 0) {
		throw new Error(`[${contexto}] Se esperaba un arreglo no vacío.`);
	}
	return input.map((raw, idx) => {
		const ctx = `${contexto}[${idx}]`;
		if (!esObjeto(raw)) {
			throw new Error(`[${ctx}] Se esperaba un objeto.`);
		}
		const item: FlujoGastoItem = {
			id: exigirString(raw, 'id', ctx),
			etiqueta: exigirString(raw, 'etiqueta', ctx),
			porcentaje: exigirNumero(raw, 'porcentaje', ctx),
			billones: exigirNumero(raw, 'billones', ctx),
		};
		if (typeof raw.terminoOficial === 'string') item.terminoOficial = raw.terminoOficial;
		if (
			raw.color === 'accent' ||
			raw.color === 'ok' ||
			raw.color === 'warn' ||
			raw.color === 'alert' ||
			raw.color === 'ink'
		) {
			item.color = raw.color;
		}
		return item;
	});
}

export function parseMacroSnapshot(input: unknown): MacroSnapshot {
	if (!esObjeto(input)) {
		throw new Error('[macro] Se esperaba un objeto raíz.');
	}
	const deficitRaw = input.deficitFiscal;
	const deudaRaw = input.deudaPublica;
	const pgnRaw = input.ejecucionPGN;
	const dianRaw = input.recaudoDIAN;
	const flujoRaw = input.flujoGasto;

	if (!esObjeto(deficitRaw) || !esObjeto(deudaRaw) || !esObjeto(pgnRaw) || !esObjeto(dianRaw) || !esObjeto(flujoRaw)) {
		throw new Error('[macro] Faltan secciones obligatorias (deficitFiscal, deudaPublica, ejecucionPGN, recaudoDIAN, flujoGasto).');
	}

	return {
		fechaCorte: exigirFechaISO(input, 'fechaCorte', 'macro'),
		notaCorte: exigirString(input, 'notaCorte', 'macro'),
		deficitFiscal: {
			...parseDatoFiscal(deficitRaw, 'macro.deficitFiscal'),
			ingresosPctPib: exigirNumero(deficitRaw, 'ingresosPctPib', 'macro.deficitFiscal'),
			gastosPctPib: exigirNumero(deficitRaw, 'gastosPctPib', 'macro.deficitFiscal'),
			modoCasaBasePct: exigirNumero(deficitRaw, 'modoCasaBasePct', 'macro.deficitFiscal'),
		},
		deudaPublica: {
			...parseDatoFiscal(deudaRaw, 'macro.deudaPublica'),
			interesesPctPgn: exigirNumero(deudaRaw, 'interesesPctPgn', 'macro.deudaPublica'),
			tendencia2022_2026Pp: exigirNumero(deudaRaw, 'tendencia2022_2026Pp', 'macro.deudaPublica'),
			pico2020PctPib: exigirNumero(deudaRaw, 'pico2020PctPib', 'macro.deudaPublica'),
		},
		ejecucionPGN: {
			...parseDatoFiscal(pgnRaw, 'macro.ejecucionPGN'),
			apropiadoPct: exigirNumero(pgnRaw, 'apropiadoPct', 'macro.ejecucionPGN'),
			comprometidoPct: exigirNumero(pgnRaw, 'comprometidoPct', 'macro.ejecucionPGN'),
			pagadoPct: exigirNumero(pgnRaw, 'pagadoPct', 'macro.ejecucionPGN'),
			rezagoPct: exigirNumero(pgnRaw, 'rezagoPct', 'macro.ejecucionPGN'),
			totalBillones: exigirNumero(pgnRaw, 'totalBillones', 'macro.ejecucionPGN'),
		},
		recaudoDIAN: {
			...parseDatoFiscal(dianRaw, 'macro.recaudoDIAN'),
			metaBillones: exigirNumero(dianRaw, 'metaBillones', 'macro.recaudoDIAN'),
			cumplimientoPct: exigirNumero(dianRaw, 'cumplimientoPct', 'macro.recaudoDIAN'),
			faltanteBillones: exigirNumero(dianRaw, 'faltanteBillones', 'macro.recaudoDIAN'),
		},
		flujoGasto: {
			fuente: exigirString(flujoRaw, 'fuente', 'macro.flujoGasto'),
			urlOficial: exigirString(flujoRaw, 'urlOficial', 'macro.flujoGasto'),
			fechaCorte: exigirFechaISO(flujoRaw, 'fechaCorte', 'macro.flujoGasto'),
			metodologia: exigirString(flujoRaw, 'metodologia', 'macro.flujoGasto'),
			totalBillones: exigirNumero(flujoRaw, 'totalBillones', 'macro.flujoGasto'),
			porSector: parseFlujoLista(flujoRaw.porSector, 'macro.flujoGasto.porSector'),
			porOrigen: parseFlujoLista(flujoRaw.porOrigen, 'macro.flujoGasto.porOrigen'),
		},
	};
}

export function parseSeriesHistoricas(input: unknown): SerieHistorica {
	if (!esObjeto(input)) {
		throw new Error('[series] Se esperaba un objeto raíz.');
	}
	if (!Array.isArray(input.puntos) || input.puntos.length < 2) {
		throw new Error('[series] Se requieren al menos 2 puntos históricos.');
	}
	const puntos: PuntoSerieHistorica[] = input.puntos.map((raw, i) => {
		const ctx = `series.puntos[${i}]`;
		if (!esObjeto(raw)) throw new Error(`[${ctx}] Se esperaba un objeto.`);
		const p: PuntoSerieHistorica = {
			anio: exigirNumero(raw, 'anio', ctx),
			gobierno: exigirString(raw, 'gobierno', ctx),
			deudaPctPib: exigirNumero(raw, 'deudaPctPib', ctx),
			variacionNominalPct: exigirNumero(raw, 'variacionNominalPct', ctx),
			variacionRealPct: exigirNumero(raw, 'variacionRealPct', ctx),
			inflacionPct: exigirNumero(raw, 'inflacionPct', ctx),
		};
		if (typeof raw.hito === 'string' && raw.hito.trim().length > 0) {
			p.hito = raw.hito.trim();
		}
		return p;
	});
	return {
		id: exigirString(input, 'id', 'series'),
		titulo: exigirString(input, 'titulo', 'series'),
		subtitulo: exigirString(input, 'subtitulo', 'series'),
		fuente: exigirString(input, 'fuente', 'series'),
		urlOficial: exigirString(input, 'urlOficial', 'series'),
		fechaCorte: exigirFechaISO(input, 'fechaCorte', 'series'),
		metodologia: exigirString(input, 'metodologia', 'series'),
		puntos,
	};
}

export function parseTrucos(input: unknown): TrucoCifra[] {
	if (!Array.isArray(input) || input.length === 0) {
		throw new Error('[trucos] Se esperaba un arreglo no vacío.');
	}
	return input.map((raw, i) => {
		const ctx = `trucos[${i}]`;
		if (!esObjeto(raw)) throw new Error(`[${ctx}] Se esperaba un objeto.`);
		return {
			id: exigirString(raw, 'id', ctx),
			numero: exigirNumero(raw, 'numero', ctx),
			titulo: exigirString(raw, 'titulo', ctx),
			loQueDicen: exigirString(raw, 'loQueDicen', ctx),
			loQueNoTeCuentan: exigirString(raw, 'loQueNoTeCuentan', ctx),
			ejemploCifra: exigirString(raw, 'ejemploCifra', ctx),
			comoVerificar: exigirString(raw, 'comoVerificar', ctx),
		};
	});
}

const TEMAS_VERIFICACION = new Set<TemaVerificacion>([
	'presupuesto',
	'deuda',
	'impuestos',
	'ejecucion',
	'regiones',
]);
const ORIGENES_VERIFICACION = new Set<OrigenVerificacion>(['noticia', 'oficial']);
const TIPOS_CALCULO_VERIFICACION = new Set<TipoCalculoVerificacion>([
	'inflacion',
	'ejecucion',
	'pib',
]);

function exigirNumeroOpcional(
	obj: Record<string, unknown>,
	campo: string,
	contexto: string,
): number | undefined {
	const v = obj[campo];
	if (v === undefined || v === null) return undefined;
	return parseNumeroSoda(v, `${contexto}.${campo}`);
}

function exigirStringOpcional(
	obj: Record<string, unknown>,
	campo: string,
	contexto: string,
): string | undefined {
	const v = obj[campo];
	if (v === undefined || v === null) return undefined;
	if (typeof v !== 'string' || v.trim().length === 0) {
		throw new Error(`[${contexto}] Campo "${campo}" inválido o vacío.`);
	}
	return v.trim();
}

export function parseVerificaciones(raw: unknown): VerificacionDebate[] {
	if (!Array.isArray(raw) || raw.length === 0) {
		throw new Error('[verificaciones] Se esperaba un arreglo no vacío.');
	}
	return raw.map((item, i) => {
		const ctx = `verificaciones[${i}]`;
		if (!esObjeto(item)) throw new Error(`[${ctx}] Se esperaba un objeto.`);

		const tema = exigirString(item, 'tema', ctx) as TemaVerificacion;
		if (!TEMAS_VERIFICACION.has(tema)) {
			throw new Error(`[${ctx}] Tema inválido: "${tema}".`);
		}

		const origen = exigirString(item, 'origen', ctx) as OrigenVerificacion;
		if (!ORIGENES_VERIFICACION.has(origen)) {
			throw new Error(`[${ctx}] Origen inválido: "${origen}".`);
		}

		const tipoCalculo = exigirString(item, 'tipoCalculo', ctx) as TipoCalculoVerificacion;
		if (!TIPOS_CALCULO_VERIFICACION.has(tipoCalculo)) {
			throw new Error(`[${ctx}] tipoCalculo inválido: "${tipoCalculo}".`);
		}

		const pagadoPct = exigirNumeroOpcional(item, 'pagadoPct', ctx);
		const comprometidoPct = exigirNumeroOpcional(item, 'comprometidoPct', ctx);
		const valorActualLabel = exigirStringOpcional(item, 'valorActualLabel', ctx);
		const faltanteLabel = exigirStringOpcional(item, 'faltanteLabel', ctx);
		const pibAntesPct = exigirNumeroOpcional(item, 'pibAntesPct', ctx);
		const pibAntesAnio = exigirNumeroOpcional(item, 'pibAntesAnio', ctx);
		const pibActualPct = exigirNumeroOpcional(item, 'pibActualPct', ctx);
		const pibPicoPct = exigirNumeroOpcional(item, 'pibPicoPct', ctx);
		const pibPicoAnio = exigirNumeroOpcional(item, 'pibPicoAnio', ctx);

		const resultado: VerificacionDebate = {
			id: exigirString(item, 'id', ctx),
			tema,
			origen,
			titular: exigirString(item, 'titular', ctx),
			dondeSono: exigirString(item, 'dondeSono', ctx),
			fechaPublicacion: exigirFechaISO(item, 'fechaPublicacion', ctx),
			etiquetaOjo: exigirString(item, 'etiquetaOjo', ctx),
			tipoCalculo,
			nominalPct: exigirNumero(item, 'nominalPct', ctx),
			inflacionPct: exigirNumero(item, 'inflacionPct', ctx),
			montoRefLabel: exigirString(item, 'montoRefLabel', ctx),
			loQueNoTeCuentan: exigirString(item, 'loQueNoTeCuentan', ctx),
			fuente: exigirString(item, 'fuente', ctx),
			urlOficial: exigirString(item, 'urlOficial', ctx),
			fechaCorte: exigirFechaISO(item, 'fechaCorte', ctx),
		};

		if (pagadoPct !== undefined) resultado.pagadoPct = pagadoPct;
		if (comprometidoPct !== undefined) resultado.comprometidoPct = comprometidoPct;
		if (valorActualLabel !== undefined) resultado.valorActualLabel = valorActualLabel;
		if (faltanteLabel !== undefined) resultado.faltanteLabel = faltanteLabel;
		if (pibAntesPct !== undefined) resultado.pibAntesPct = pibAntesPct;
		if (pibAntesAnio !== undefined) resultado.pibAntesAnio = pibAntesAnio;
		if (pibActualPct !== undefined) resultado.pibActualPct = pibActualPct;
		if (pibPicoPct !== undefined) resultado.pibPicoPct = pibPicoPct;
		if (pibPicoAnio !== undefined) resultado.pibPicoAnio = pibPicoAnio;

		return resultado;
	});
}

/**
 * Normaliza una fila cruda de SECOP II (`jbjy-vk9h` en `datos.gov.co`).
 * Maneja las peculiaridades verificadas en vivo:
 * - llaves nulas omitidas (ej. `ultima_actualizacion`)
 * - `urlproceso` como objeto `{ url: string }`
 * - capitalización inconsistente en `estado_contrato`
 * - textos faltantes `"No Definido"` / `"Sin Descripcion"` y sufijos `"//"`
 */
export function parseContratoSecopSoda(raw: unknown): ContratoSecop {
	if (!esObjeto(raw)) {
		throw new Error('[secop] Se esperaba un objeto de contrato.');
	}
	const urlObj = esObjeto(raw.urlproceso) ? raw.urlproceso : null;
	const urlProceso =
		urlObj && typeof urlObj.url === 'string' && urlObj.url.trim().length > 0
			? urlObj.url.trim()
			: 'https://www.datos.gov.co/Estad-sticas-Nacionales/SECOP-II-Contratos-Electr-nicos/jbjy-vk9h';

	const fechaFirmaRaw = typeof raw.fecha_de_firma === 'string' ? raw.fecha_de_firma : '';
	const fechaFirma = /^\d{4}-\d{2}-\d{2}/.test(fechaFirmaRaw) ? fechaFirmaRaw.slice(0, 10) : 'Sin fecha';

	const actRaw = typeof raw.ultima_actualizacion === 'string' ? raw.ultima_actualizacion : '';
	const ultimaActualizacion = /^\d{4}-\d{2}-\d{2}/.test(actRaw) ? actRaw.slice(0, 10) : undefined;

	return {
		idContrato: exigirString(raw, 'id_contrato', 'secop'),
		entidad: limpiarTextoSoda(raw.nombre_entidad, 'Entidad no reportada'),
		ciudad: limpiarTextoSoda(raw.ciudad, 'No reportada'),
		departamento: limpiarTextoSoda(raw.departamento, 'No reportado'),
		objeto: limpiarTextoSoda(raw.objeto_del_contrato ?? raw.descripcion_del_proceso, 'Objeto no reportado'),
		contratista: limpiarTextoSoda(raw.proveedor_adjudicado, 'No reportado'),
		estado: normalizarEstadoSecop(raw.estado_contrato),
		tipo: limpiarTextoSoda(raw.tipo_de_contrato, 'No reportado'),
		modalidad: limpiarTextoSoda(raw.modalidad_de_contratacion, 'No reportada'),
		valorContrato: parseNumeroOpcionalSoda(raw.valor_del_contrato, 0),
		valorPagado: parseNumeroOpcionalSoda(raw.valor_pagado, 0),
		diasAdicionados: Math.max(0, Math.round(parseNumeroOpcionalSoda(raw.dias_adicionados, 0))),
		fechaFirma,
		ultimaActualizacion,
		urlProceso,
	};
}
