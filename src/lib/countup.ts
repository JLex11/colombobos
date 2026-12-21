import { MENOS } from './format';

export interface CountUpFormatoOpciones {
	decimales?: number;
	prefijo?: string;
	sufijo?: string;
	conSigno?: boolean;
}

export function easeOutCubic(t: number): number {
	const clamped = Math.max(0, Math.min(1, t));
	return 1 - Math.pow(1 - clamped, 3);
}

export function interpolarNumero(desde: number, hasta: number, progreso: number): number {
	return desde + (hasta - desde) * easeOutCubic(progreso);
}

/**
 * Formatea un número durante un count-up respetando la convención colombiana:
 * puntos de miles, coma decimal y menos tipográfico `−`.
 */
export function formatearCountUp(valor: number, opciones: CountUpFormatoOpciones = {}): string {
	if (!Number.isFinite(valor)) return '—';
	const { decimales = 0, prefijo = '', sufijo = '', conSigno = false } = opciones;
	const factor = Math.pow(10, decimales);
	const redondeado = Math.round(valor * factor) / factor;
	const esCero = redondeado === 0;
	const abs = Math.abs(redondeado);
	const fixed = abs.toFixed(decimales);
	const [entero, frac] = fixed.split('.');
	const enteroConPuntos = entero.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
	const cuerpo = frac ? `${enteroConPuntos},${frac}` : enteroConPuntos;

	let signo = '';
	if (!esCero && redondeado < 0) signo = MENOS;
	else if (!esCero && conSigno && redondeado > 0) signo = '+';

	return `${signo}${prefijo}${cuerpo}${sufijo}`;
}
