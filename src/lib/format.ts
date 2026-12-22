export const MENOS = '−';

const MESES_CORTOS = [
	'Ene',
	'Feb',
	'Mar',
	'Abr',
	'May',
	'Jun',
	'Jul',
	'Ago',
	'Sep',
	'Oct',
	'Nov',
	'Dic',
] as const;

function formatearDecimalEsCO(valorAbs: number, decimales: number, quitarCeroFinal = false): string {
	const fixed = valorAbs.toFixed(decimales);
	const [entero, frac] = fixed.split('.');
	const enteroConPuntos = entero.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
	if (!frac) return enteroConPuntos;
	const fracFinal = quitarCeroFinal ? frac.replace(/0+$/, '') : frac;
	return fracFinal ? `${enteroConPuntos},${fracFinal}` : enteroConPuntos;
}

function resolverSigno(valor: number, conSigno = false): string {
	if (valor < 0) return MENOS;
	if (conSigno && valor > 0) return '+';
	return '';
}

export interface FormatCOPOpciones {
	compacto?: boolean;
	conSigno?: boolean;
	sufijo?: string;
}

export function formatCOP(valor: number, opciones: FormatCOPOpciones = {}): string {
	if (!Number.isFinite(valor)) return '—';
	const { compacto = false, conSigno = false, sufijo = '' } = opciones;
	const abs = Math.abs(valor);
	const signo = resolverSigno(valor, conSigno);

	let cuerpo: string;
	if (compacto && abs >= 1_000_000_000_000) {
		cuerpo = `${formatearDecimalEsCO(abs / 1_000_000_000_000, 1, true)} B`;
	} else if (compacto && abs >= 1_000_000) {
		cuerpo = `${formatearDecimalEsCO(abs / 1_000_000, 1, true)}M`;
	} else if (compacto && abs >= 1_000) {
		cuerpo = `${formatearDecimalEsCO(Math.round(abs / 1_000), 0)}k`;
	} else {
		cuerpo = formatearDecimalEsCO(Math.round(abs), 0);
	}

	return `${signo}$${cuerpo}${sufijo}`;
}

export interface FormatBillonesOpciones {
	corto?: boolean;
	decimales?: number;
	conSigno?: boolean;
}

export function formatBillones(billones: number, opciones: FormatBillonesOpciones = {}): string {
	if (!Number.isFinite(billones)) return '—';
	const { corto = false, decimales = 1, conSigno = false } = opciones;
	const signo = resolverSigno(billones, conSigno);
	const numero = formatearDecimalEsCO(Math.abs(billones), decimales);
	const unidad = corto ? ' B' : ' billones';
	return `${signo}$${numero}${unidad}`;
}

export interface FormatPorcentajeOpciones {
	conSigno?: boolean;
	decimales?: number;
}

export function formatPorcentaje(valor: number, opciones: FormatPorcentajeOpciones = {}): string {
	if (!Number.isFinite(valor)) return '—';
	const { conSigno = false, decimales = 1 } = opciones;
	const signo = resolverSigno(valor, conSigno);
	const numero = formatearDecimalEsCO(Math.abs(valor), decimales);
	return `${signo}${numero}%`;
}

export function formatPresupuesto(valor: number): string {
	if (valor < 1_000_000 || !Number.isFinite(valor)) return formatCOP(valor);
	const millones = valor / 1_000_000;
	return (valor % 100_000 ? '≈ ' : '') + '$' + formatearDecimalEsCO(millones, 1, true)
		+ (Number(millones.toFixed(1)) === 1 ? ' millón' : ' millones');
}

export function formatPP(valor: number, opciones: FormatPorcentajeOpciones & { completo?: boolean } = {}): string {
	if (!Number.isFinite(valor)) return '—';
	const { conSigno = true, decimales = 1 } = opciones;
	const signo = resolverSigno(valor, conSigno);
	const numero = formatearDecimalEsCO(Math.abs(valor), decimales);
	const unidad = opciones.completo ? (Number(Math.abs(valor).toFixed(decimales)) === 1 ? 'punto porcentual' : 'puntos porcentuales') : 'pp';
	return `${signo}${numero} ${unidad}`;
}

export function formatFechaCorte(iso: string): string {
	const match = /^(\d{4})-(\d{2})(?:-\d{2})?/.exec(iso.trim());
	if (!match) return iso;
	const anio = match[1];
	const mesIdx = Number(match[2]) - 1;
	const mes = MESES_CORTOS[mesIdx];
	if (!mes) return iso;
	return `${mes} ${anio}`;
}
