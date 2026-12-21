import type { TarjetaFormato, TarjetaPayload, TarjetaTema } from './schemas';
import { formatCOP, formatPP } from './format';

export interface DimensionesTarjeta {
	width: number;
	height: number;
}

export interface TarjetaBarra {
	etiqueta: string;
	valorTexto: string;
	porcentaje: number;
	tono?: 'muted' | 'accent' | 'ok' | 'warn' | 'alert';
}

export type TarjetaTono = 'warn' | 'alert' | 'accent' | 'ok';

export interface TarjetaPreset extends Omit<TarjetaPayload, 'formato' | 'tema'> {
	etiquetaCorta: string;
	tonoBadge: TarjetaTono;
	barras: [TarjetaBarra, TarjetaBarra];
	rutaCorta: string;
}

export interface TarjetaSvgInput extends TarjetaPayload {
	barras?: readonly TarjetaBarra[];
	tonoBadge?: TarjetaTono;
	rutaCorta?: string;
}

export const TARJETA_DIMENSIONES: Record<TarjetaFormato, DimensionesTarjeta> = {
	'1:1': { width: 1080, height: 1080 },
	'9:16': { width: 1080, height: 1920 },
	'16:9': { width: 1200, height: 630 },
};

export const TARJETAS_PRESET: readonly TarjetaPreset[] = [
	{
		id: 'inflacion-presupuesto',
		etiquetaCorta: 'Presupuesto vs. inflación',
		badge: 'OJO AL DATO',
		tonoBadge: 'warn',
		titulo: '«Aprobamos el presupuesto más alto de la historia»',
		cifraPrincipal: '+8,4%',
		cifraComparada: '+1,2%',
		brechaLabel: '−7,2 pp se los comió la inflación',
		contexto:
			'Sin inflación el anuncio suena grande, pero a plata de hoy el aumento real fue apenas +1,2%.',
		modoCasaLabel:
			'En un hogar de $4.000.000/mes, el aumento real equivale a $48.000, no a $336.000.',
		fuente: 'MinHacienda PGN · DANE IPC',
		fechaCorte: 'Dic 2026',
		rutaCorta: 'colombobos.co/sin-cuento',
		barras: [
			{
				etiqueta: 'Sin inflación (nominal)',
				valorTexto: '+8,4%',
				porcentaje: 84,
				tono: 'muted',
			},
			{
				etiqueta: 'A plata de hoy (real)',
				valorTexto: '+1,2%',
				porcentaje: 12,
				tono: 'accent',
			},
		],
	},
	{
		id: 'deficit-fiscal',
		etiquetaCorta: '¿Alcanza la plata? (Déficit)',
		badge: 'PRESIÓN FISCAL',
		tonoBadge: 'alert',
		titulo: '¿Alcanza la plata? Ingresos vs. gastos del país',
		cifraPrincipal: '−5,1% del PIB',
		cifraComparada: '16,2% vs 21,3%',
		brechaLabel: 'Ingresos 16,2% · Gastos 21,3% del PIB',
		contexto:
			'El Estado gasta más de lo que recauda cada año y cubre la diferencia con nueva deuda.',
		modoCasaLabel:
			'Si en tu casa entran $4M/mes, hoy se gastarían $4,2M/mes ($204.000 cubiertos con deuda).',
		fuente: 'MinHacienda · BanRep (SPNF)',
		fechaCorte: 'Dic 2026',
		rutaCorta: 'colombobos.co/',
		barras: [
			{
				etiqueta: 'Ingresos (% del PIB)',
				valorTexto: '16,2%',
				porcentaje: 76,
				tono: 'ok',
			},
			{
				etiqueta: 'Gastos (% del PIB)',
				valorTexto: '21,3%',
				porcentaje: 100,
				tono: 'alert',
			},
		],
	},
	{
		id: 'deuda-publica',
		etiquetaCorta: 'Deuda e intereses',
		badge: 'OJO AL DATO',
		tonoBadge: 'warn',
		titulo: 'Lo que debemos y lo que se va solo en intereses',
		cifraPrincipal: '58,4% del PIB',
		cifraComparada: '21% del PGN',
		brechaLabel: '+4,2 pp entre 2022 y 2026',
		contexto:
			'De cada $100 del Presupuesto General, $21 se destinan solo al pago de deuda e intereses.',
		modoCasaLabel:
			'En un hogar de $4.000.000/mes, equivale a pagar $840.000 cada mes solo en cuotas.',
		fuente: 'MinHacienda · Crédito Público',
		fechaCorte: 'Dic 2026',
		rutaCorta: 'colombobos.co/',
		barras: [
			{
				etiqueta: 'Saldo de deuda (% del PIB)',
				valorTexto: '58,4%',
				porcentaje: 58.4,
				tono: 'alert',
			},
			{
				etiqueta: 'Intereses (% del PGN)',
				valorTexto: '21,0%',
				porcentaje: 21,
				tono: 'warn',
			},
		],
	},
	{
		id: 'ejecucion-pgn',
		etiquetaCorta: 'Ejecución del PGN',
		badge: 'REZAGO DE PAGO',
		tonoBadge: 'accent',
		titulo: 'Lo prometido en papel vs. lo ya pagado del PGN',
		cifraPrincipal: '68,2% ya pagado',
		cifraComparada: '81,0% con contrato',
		brechaLabel: '31,8% de rezago frente al 100% En papel',
		contexto:
			'Sobre $543,2 billones: 100% En papel, 81,0% Con contrato y 68,2% Ya pagado a corte.',
		modoCasaLabel:
			'De cada $4.000.000 prometidos en el año, $1.272.000 todavía no salen como pago real.',
		fuente: 'MinHacienda · datos.gov.co (5phs-yqfw)',
		fechaCorte: 'Dic 2026',
		rutaCorta: 'colombobos.co/',
		barras: [
			{
				etiqueta: 'Con contrato (comprometido)',
				valorTexto: '81,0%',
				porcentaje: 81,
				tono: 'accent',
			},
			{
				etiqueta: 'Ya pagado (de 100% En papel)',
				valorTexto: '68,2%',
				porcentaje: 68.2,
				tono: 'ok',
			},
		],
	},
	{
		id: 'recaudo-dian',
		etiquetaCorta: 'Recaudo DIAN vs. meta',
		badge: 'META ANUAL',
		tonoBadge: 'accent',
		titulo: '¿Está entrando la plata esperada por impuestos?',
		cifraPrincipal: '$264,5 billones',
		cifraComparada: '96,0% de la meta',
		brechaLabel: 'Faltante de $11,0 B frente a la meta de $275,5 B',
		contexto:
			'El recaudo acumulado va 4,0 pp por debajo de la meta anual fijada para la vigencia.',
		modoCasaLabel:
			'Si esperabas $4.000.000 en el mes, habrían entrado $3.840.000 (faltan $160.000).',
		fuente: 'DIAN · MinHacienda (PTE)',
		fechaCorte: 'Dic 2026',
		rutaCorta: 'colombobos.co/',
		barras: [
			{
				etiqueta: 'Meta anual vigente',
				valorTexto: '$275,5 B',
				porcentaje: 100,
				tono: 'muted',
			},
			{
				etiqueta: 'Recaudo acumulado (96,0%)',
				valorTexto: '$264,5 B',
				porcentaje: 96,
				tono: 'accent',
			},
		],
	},
];

interface PaletaTema {
	bg: string;
	surface: string;
	ink: string;
	inkMuted: string;
	inkSubtle: string;
	border: string;
	accent: string;
	accentBg: string;
	ok: string;
	okBg: string;
	warn: string;
	warnBg: string;
	alert: string;
	alertBg: string;
	barTrack: string;
	barMuted: string;
	brandMarkBg: string;
	brandMarkText: string;
}

const PALETAS: Record<TarjetaTema, PaletaTema> = {
	claro: {
		bg: '#FFFFFF',
		surface: '#F8FAFC',
		ink: '#0F172A',
		inkMuted: '#475569',
		inkSubtle: '#64748B',
		border: '#E4E4E7',
		accent: '#1D4ED8',
		accentBg: '#EFF6FF',
		ok: '#047857',
		okBg: '#ECFDF5',
		warn: '#B45309',
		warnBg: '#FFFBEB',
		alert: '#BE123C',
		alertBg: '#FFF1F2',
		barTrack: '#E2E8F0',
		barMuted: '#94A3B8',
		brandMarkBg: '#0F172A',
		brandMarkText: '#FFFFFF',
	},
	oscuro: {
		bg: '#0F172A',
		surface: '#1E293B',
		ink: '#FFFFFF',
		inkMuted: '#CBD5E1',
		inkSubtle: '#94A3B8',
		border: '#334155',
		accent: '#60A5FA',
		accentBg: '#172554',
		ok: '#34D399',
		okBg: '#064E3B',
		warn: '#FBBF24',
		warnBg: '#451A03',
		alert: '#FB7185',
		alertBg: '#4C0519',
		barTrack: '#334155',
		barMuted: '#64748B',
		brandMarkBg: '#FFFFFF',
		brandMarkText: '#0F172A',
	},
};

const FONT_DISPLAY = "Geist, Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
const FONT_SANS = "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";

export function escaparXml(texto: string): string {
	return String(texto)
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;')
		.replace(/'/g, '&#39;');
}

export function normalizarFormato(raw: string | null | undefined): TarjetaFormato {
	if (raw === '9:16' || raw === '16:9' || raw === '1:1') return raw;
	return '1:1';
}

export function normalizarTema(raw: string | null | undefined): TarjetaTema {
	if (raw === 'oscuro') return 'oscuro';
	return 'claro';
}

export function obtenerPresetTarjeta(id: string | null | undefined): TarjetaPreset {
	if (!id) return TARJETAS_PRESET[0];
	return TARJETAS_PRESET.find((item) => item.id === id) ?? TARJETAS_PRESET[0];
}

export const TARJETA_PERSONALIZADA_ID = 'dato-comprobado';
export const TARJETA_FUENTE_PERSONALIZADA = 'Cálculo con fórmula Fisher · DANE IPC / MinHacienda';
export const TARJETA_CORTE_PERSONALIZADA = 'Dic 2026';

export interface OpcionesTarjetaPersonalizada {
	dato?: string | null;
	nominal?: string | null;
	real?: string | null;
	brecha?: string | null;
	formato?: string | null;
	tema?: string | null;
	incluirCasa?: boolean;
}

export function esPresetTarjeta(id: string | null | undefined): boolean {
	if (!id) return false;
	return TARJETAS_PRESET.some((item) => item.id === id);
}

export function tieneParamsPersonalizados(opciones: {
	dato?: string | null;
	nominal?: string | null;
	real?: string | null;
	brecha?: string | null;
}): boolean {
	const nominal = opciones.nominal?.trim() ?? '';
	const real = opciones.real?.trim() ?? '';
	const brecha = opciones.brecha?.trim() ?? '';
	const dato = opciones.dato?.trim() ?? '';

	if (nominal.length > 0 || real.length > 0 || brecha.length > 0) {
		return true;
	}
	return dato.length > 0 && !esPresetTarjeta(dato);
}

function limpiarTextoPersonalizado(raw: string | null | undefined, maxLen: number): string {
	if (!raw) return '';
	const limpio = raw
		.replace(/[\u0000-\u001f\u007f]/g, ' ')
		.replace(/\s+/g, ' ')
		.trim();
	if (limpio.length <= maxLen) return limpio;
	return `${limpio.slice(0, Math.max(1, maxLen - 1)).trimEnd()}…`;
}

function parsearPorcentajeLibre(raw: string | null | undefined): number | null {
	if (!raw) return null;
	const normalizado = raw
		.trim()
		.replace(/\u2212/g, '-')
		.replace(/%/g, '')
		.replace(/\s+/g, '')
		.replace(',', '.');
	if (!/^[+-]?\d+(?:\.\d+)?$/.test(normalizado)) return null;
	const num = Number(normalizado);
	return Number.isFinite(num) ? num : null;
}

export function construirPayloadPersonalizado(
	opciones: OpcionesTarjetaPersonalizada,
): TarjetaSvgInput {
	const formato = normalizarFormato(opciones.formato);
	const tema = normalizarTema(opciones.tema);
	const incluirCasa = opciones.incluirCasa !== false;

	const datoLimpio = limpiarTextoPersonalizado(opciones.dato, 140);
	const nominalLimpio = limpiarTextoPersonalizado(opciones.nominal, 28);
	const realLimpio = limpiarTextoPersonalizado(opciones.real, 28);
	const brechaInput = limpiarTextoPersonalizado(opciones.brecha, 100);

	const nominalNum = parsearPorcentajeLibre(nominalLimpio);
	const realNum = parsearPorcentajeLibre(realLimpio);

	const titulo = datoLimpio || 'Dato comprobado a plata de hoy';
	const cifraPrincipal = realLimpio || nominalLimpio || 'Sin cifra';
	const cifraComparada = realLimpio && nominalLimpio ? nominalLimpio : undefined;

	let brechaLabel: string | undefined = brechaInput || undefined;
	if (!brechaLabel && nominalNum !== null && realNum !== null) {
		brechaLabel = `${formatPP(realNum - nominalNum)} frente al dato nominal`;
	}

	let barras: TarjetaBarra[] | undefined;
	if (nominalNum !== null && realNum !== null) {
		const maxAbs = Math.max(Math.abs(nominalNum), Math.abs(realNum), 0.1);
		const pctNominal = Math.max(4, Math.min(100, Math.round((Math.abs(nominalNum) / maxAbs) * 100)));
		const pctReal = Math.max(4, Math.min(100, Math.round((Math.abs(realNum) / maxAbs) * 100)));
		barras = [
			{
				etiqueta: 'Sin inflación (nominal)',
				valorTexto: nominalLimpio,
				porcentaje: pctNominal,
				tono: 'muted',
			},
			{
				etiqueta: 'A plata de hoy (real)',
				valorTexto: realLimpio,
				porcentaje: pctReal,
				tono: realNum < 0 ? 'alert' : 'accent',
			},
		];
	}

	const contexto =
		nominalLimpio && realLimpio
			? `Sin inflación suena a ${nominalLimpio}, pero a plata de hoy queda en ${realLimpio} al descontar el IPC con la fórmula de Fisher.`
			: 'Verificación generada en Colombobos con contexto de inflación y fuente oficial auditable.';

	let modoCasaLabel: string | undefined;
	if (incluirCasa) {
		if (nominalNum !== null && realNum !== null) {
			const montoNom = Math.round(4_000_000 * (Math.abs(nominalNum) / 100));
			const montoReal = Math.round(4_000_000 * (Math.abs(realNum) / 100));
			if (realNum < 0) {
				modoCasaLabel = `En un hogar de $4.000.000/mes, representa una caída real de ${formatCOP(montoReal)} aunque en papel se vea como ${nominalLimpio}.`;
			} else {
				modoCasaLabel = `En un hogar de $4.000.000/mes, el cambio real equivale a ${formatCOP(montoReal)}, no a ${formatCOP(montoNom)}.`;
			}
		} else {
			modoCasaLabel =
				'En un hogar de $4.000.000/mes, cada 1% equivale a $40.000 antes de descontar inflación.';
		}
	}

	return {
		id: TARJETA_PERSONALIZADA_ID,
		badge: 'OJO AL DATO',
		tonoBadge: 'warn',
		titulo,
		cifraPrincipal,
		cifraComparada,
		brechaLabel,
		contexto,
		modoCasaLabel,
		fuente: TARJETA_FUENTE_PERSONALIZADA,
		fechaCorte: TARJETA_CORTE_PERSONALIZADA,
		formato,
		tema,
		barras,
		rutaCorta: 'colombobos.co/sin-cuento',
	};
}

export function construirPayloadTarjeta(opciones: {
	dato?: string | null;
	formato?: string | null;
	tema?: string | null;
	incluirCasa?: boolean;
}): TarjetaSvgInput {
	const preset = obtenerPresetTarjeta(opciones.dato);
	const formato = normalizarFormato(opciones.formato);
	const tema = normalizarTema(opciones.tema);
	const incluirCasa = opciones.incluirCasa !== false;

	return {
		id: preset.id,
		badge: preset.badge,
		titulo: preset.titulo,
		cifraPrincipal: preset.cifraPrincipal,
		cifraComparada: preset.cifraComparada,
		brechaLabel: preset.brechaLabel,
		contexto: preset.contexto,
		modoCasaLabel: incluirCasa ? preset.modoCasaLabel : undefined,
		fuente: preset.fuente,
		fechaCorte: preset.fechaCorte,
		formato,
		tema,
		barras: preset.barras,
		tonoBadge: preset.tonoBadge,
		rutaCorta: preset.rutaCorta,
	};
}

/**
 * Envuelve texto en líneas con un ancho máximo aproximado en caracteres,
 * evitando desbordes con palabras largas y recortando con elipsis si supera `maxLineas`.
 */
export function envolverTexto(texto: string, maxChars: number, maxLineas = 4): string[] {
	const limpio = texto.replace(/\s+/g, ' ').trim();
	if (!limpio) return [];

	const limite = Math.max(8, Math.floor(maxChars));
	const tokens = limpio.split(' ');
	const lineas: string[] = [];
	let actual = '';

	const empujarPalabraLarga = (palabra: string) => {
		let resto = palabra;
		while (resto.length > limite) {
			lineas.push(resto.slice(0, limite));
			resto = resto.slice(limite);
		}
		return resto;
	};

	for (const token of tokens) {
		if (!actual) {
			actual = token.length > limite ? empujarPalabraLarga(token) : token;
			continue;
		}
		const candidato = `${actual} ${token}`;
		if (candidato.length <= limite) {
			actual = candidato;
		} else {
			lineas.push(actual);
			actual = token.length > limite ? empujarPalabraLarga(token) : token;
		}
	}

	if (actual) {
		lineas.push(actual);
	}

	if (lineas.length <= maxLineas) {
		return lineas;
	}

	const recortadas = lineas.slice(0, maxLineas);
	const ultima = recortadas[maxLineas - 1];
	recortadas[maxLineas - 1] =
		ultima.length >= limite ? `${ultima.slice(0, Math.max(1, limite - 1)).trimEnd()}…` : `${ultima.trimEnd()}…`;
	return recortadas;
}

function colorDeTono(paleta: PaletaTema, tono: TarjetaTono): { fg: string; bg: string } {
	if (tono === 'alert') return { fg: paleta.alert, bg: paleta.alertBg };
	if (tono === 'ok') return { fg: paleta.ok, bg: paleta.okBg };
	if (tono === 'accent') return { fg: paleta.accent, bg: paleta.accentBg };
	return { fg: paleta.warn, bg: paleta.warnBg };
}

function colorBarra(paleta: PaletaTema, tono: TarjetaBarra['tono']): string {
	if (tono === 'alert') return paleta.alert;
	if (tono === 'ok') return paleta.ok;
	if (tono === 'warn') return paleta.warn;
	if (tono === 'accent') return paleta.accent;
	return paleta.barMuted;
}

function renderTspans(
	lineas: string[],
	x: number,
	yInicial: number,
	lineHeight: number,
): string {
	return lineas
		.map((linea, idx) => {
			const y = yInicial + idx * lineHeight;
			return `<tspan x="${x}" y="${y}">${escaparXml(linea)}</tspan>`;
		})
		.join('');
}

function medirAnchoPill(texto: string, charPx: number, padX: number): number {
	return Math.max(110, Math.round(texto.length * charPx + padX * 2));
}

function resolverTonoBadge(payload: TarjetaSvgInput): TarjetaTono {
	if (payload.tonoBadge) return payload.tonoBadge;
	const b = payload.badge.toUpperCase();
	if (b.includes('FISCAL') || b.includes('ALERTA') || b.includes('CRÍT')) return 'alert';
	if (b.includes('VERIFIC') || b.includes('META')) return 'accent';
	if (b.includes('ALIVIO') || b.includes('OK')) return 'ok';
	return 'warn';
}

function renderHeader(
	paleta: PaletaTema,
	xLeft: number,
	xRight: number,
	y: number,
	badge: string,
	tonoBadge: TarjetaTono,
	compacto: boolean,
): string {
	const markSize = compacto ? 36 : 44;
	const brandFont = compacto ? 23 : 28;
	const badgeText = badge.trim().toUpperCase().slice(0, 28);
	const badgeFont = compacto ? 14 : 16;
	const badgeH = compacto ? 34 : 40;
	const pillW = medirAnchoPill(badgeText, compacto ? 9.5 : 10.8, compacto ? 16 : 20);
	const pillX = xRight - pillW;
	const pillY = y + Math.round((markSize - badgeH) / 2);
	const coloresBadge = colorDeTono(paleta, tonoBadge);

	return [
		`<rect x="${xLeft}" y="${y}" width="${markSize}" height="${markSize}" rx="${compacto ? 9 : 11}" fill="${paleta.brandMarkBg}"/>`,
		`<text x="${xLeft + markSize / 2}" y="${y + Math.round(markSize * 0.66)}" text-anchor="middle" font-family="${FONT_DISPLAY}" font-size="${compacto ? 16 : 19}" font-weight="700" fill="${paleta.brandMarkText}">CB</text>`,
		`<text x="${xLeft + markSize + (compacto ? 12 : 14)}" y="${y + Math.round(markSize * 0.69)}" font-family="${FONT_DISPLAY}" font-size="${brandFont}" font-weight="700" letter-spacing="-0.02em" fill="${paleta.ink}">Colombobos</text>`,
		`<rect x="${pillX}" y="${pillY}" width="${pillW}" height="${badgeH}" rx="${Math.round(badgeH / 2)}" fill="${coloresBadge.bg}" stroke="${coloresBadge.fg}" stroke-opacity="0.32" stroke-width="1"/>`,
		`<text x="${pillX + pillW / 2}" y="${pillY + Math.round(badgeH * 0.65)}" text-anchor="middle" font-family="${FONT_SANS}" font-size="${badgeFont}" font-weight="700" letter-spacing="0.06em" fill="${coloresBadge.fg}">${escaparXml(badgeText)}</text>`,
	].join('\n');
}

function renderBarras(
	barras: readonly TarjetaBarra[],
	paleta: PaletaTema,
	x: number,
	y: number,
	w: number,
	opciones: { barH: number; gap: number; labelSize: number; valSize: number; brecha?: string; brechaColor: string },
): { svg: string; nextY: number } {
	const partes: string[] = [];
	let cursorY = y;

	barras.slice(0, 2).forEach((barra, idx) => {
		const pct = Math.max(2, Math.min(100, barra.porcentaje));
		const fillW = Math.round((w * pct) / 100);
		const labelCortada = envolverTexto(barra.etiqueta, Math.floor(w / (opciones.labelSize * 0.72)), 1)[0] ?? '';

		partes.push(
			`<text x="${x}" y="${cursorY + opciones.labelSize}" font-family="${FONT_SANS}" font-size="${opciones.labelSize}" font-weight="500" fill="${paleta.inkMuted}">${escaparXml(labelCortada)}</text>`,
			`<text x="${x + w}" y="${cursorY + opciones.labelSize}" text-anchor="end" font-family="${FONT_DISPLAY}" font-size="${opciones.valSize}" font-weight="700" fill="${idx === 1 && barra.tono ? colorBarra(paleta, barra.tono) : paleta.ink}">${escaparXml(barra.valorTexto)}</text>`,
			`<rect x="${x}" y="${cursorY + opciones.labelSize + 12}" width="${w}" height="${opciones.barH}" rx="${Math.round(opciones.barH / 2)}" fill="${paleta.barTrack}"/>`,
			`<rect x="${x}" y="${cursorY + opciones.labelSize + 12}" width="${fillW}" height="${opciones.barH}" rx="${Math.round(opciones.barH / 2)}" fill="${colorBarra(paleta, barra.tono)}"/>`,
		);

		cursorY += opciones.labelSize + 12 + opciones.barH;

		if (idx === 0 && opciones.brecha) {
			const brechaLine = envolverTexto(opciones.brecha, Math.floor((w - 24) / (opciones.labelSize * 0.56)), 1)[0] ?? opciones.brecha;
			cursorY += Math.round(opciones.gap * 0.65);
			partes.push(
				`<rect x="${x}" y="${cursorY}" width="4" height="${opciones.labelSize + 8}" rx="2" fill="${opciones.brechaColor}"/>`,
				`<text x="${x + 14}" y="${cursorY + opciones.labelSize + 2}" font-family="${FONT_SANS}" font-size="${Math.max(15, opciones.labelSize - 2)}" font-weight="600" fill="${opciones.brechaColor}">${escaparXml(brechaLine)}</text>`,
			);
			cursorY += opciones.labelSize + 8 + Math.round(opciones.gap * 0.65);
		} else {
			cursorY += opciones.gap;
		}
	});

	return { svg: partes.join('\n'), nextY: cursorY };
}

function renderFooter(
	paleta: PaletaTema,
	width: number,
	height: number,
	xLeft: number,
	xRight: number,
	dividerY: number,
	fuente: string,
	fechaCorte: string,
	rutaCorta: string,
	compacto: boolean,
): string {
	const fuenteSize = compacto ? 15 : 18;
	const corteSize = compacto ? 15 : 18;
	const maxFuenteChars = compacto ? 64 : 52;
	const fuenteTexto = `Fuente: ${fuente}`;
	const corteTexto = `Corte: ${fechaCorte}`;
	const lineasFuente = envolverTexto(fuenteTexto, maxFuenteChars, 2);
	const leftY = dividerY + (compacto ? 34 : 42);
	const bottomSafe = height - (compacto ? 28 : 38);

	const partes = [
		`<line x1="${xLeft}" y1="${dividerY}" x2="${xRight}" y2="${dividerY}" stroke="${paleta.border}" stroke-width="1.5"/>`,
		`<text font-family="${FONT_SANS}" font-size="${fuenteSize}" font-weight="500" fill="${paleta.inkMuted}">${renderTspans(lineasFuente, xLeft, leftY, fuenteSize + 7)}</text>`,
		`<text x="${xLeft}" y="${Math.min(bottomSafe, leftY + lineasFuente.length * (fuenteSize + 7) + 4)}" font-family="${FONT_SANS}" font-size="${corteSize}" font-weight="600" fill="${paleta.inkSubtle}">${escaparXml(corteTexto)}</text>`,
		`<text x="${xRight}" y="${leftY}" text-anchor="end" font-family="${FONT_DISPLAY}" font-size="${compacto ? 18 : 22}" font-weight="700" fill="${paleta.ink}">Colombobos</text>`,
		`<text x="${xRight}" y="${leftY + (compacto ? 24 : 30)}" text-anchor="end" font-family="${FONT_SANS}" font-size="${compacto ? 15 : 17}" font-weight="600" fill="${paleta.accent}">${escaparXml(rutaCorta)}</text>`,
	];

	return partes.join('\n');
}

function renderModoCasa(
	texto: string,
	paleta: PaletaTema,
	x: number,
	y: number,
	w: number,
	fontSize: number,
	maxLineas: number,
): { svg: string; height: number } {
	const padX = 24;
	const padY = 20;
	const maxChars = Math.floor((w - padX * 2) / (fontSize * 0.56));
	const lineas = envolverTexto(texto, maxChars, maxLineas);
	const lineH = Math.round(fontSize * 1.38);
	const labelSize = Math.max(12, Math.round(fontSize * 0.65));
	const boxH = padY * 2 + labelSize + 10 + lineas.length * lineH;

	const svg = [
		`<rect x="${x}" y="${y}" width="${w}" height="${boxH}" rx="16" fill="${paleta.surface}" stroke="${paleta.border}" stroke-width="1.5"/>`,
		`<rect x="${x}" y="${y + 12}" width="5" height="${Math.max(24, boxH - 24)}" rx="2.5" fill="${paleta.accent}"/>`,
		`<text x="${x + padX}" y="${y + padY + labelSize - 1}" font-family="${FONT_SANS}" font-size="${labelSize}" font-weight="700" letter-spacing="0.08em" fill="${paleta.accent}">MODO CASA · HOGAR DE $4M/MES</text>`,
		`<text font-family="${FONT_SANS}" font-size="${fontSize}" font-weight="500" fill="${paleta.ink}">${renderTspans(lineas, x + padX, y + padY + labelSize + 10 + fontSize, lineH)}</text>`,
	].join('\n');

	return { svg, height: boxH };
}

function renderLayoutCuadrado(payload: TarjetaSvgInput, paleta: PaletaTema): string {
	const W = 1080;
	const H = 1080;
	const xLeft = 64;
	const xRight = W - 64;
	const innerW = xRight - xLeft;
	const footerDividerY = 918;
	const tonoBadge = resolverTonoBadge(payload);
	const coloresTono = colorDeTono(paleta, tonoBadge);
	const rutaCorta = payload.rutaCorta ?? 'colombobos.co';

	const tituloLineas = envolverTexto(payload.titulo, 31, 3);
	const tituloY = 186;
	const tituloLineH = 54;
	const afterTituloY = tituloY + (tituloLineas.length - 1) * tituloLineH + 34;

	const cardX = xLeft;
	const cardW = innerW;
	const cardY = afterTituloY;
	const hasBarras = Boolean(payload.barras && payload.barras.length > 0);
	const cardPadX = 34;
	const cardInnerW = cardW - cardPadX * 2;
	const cardH = hasBarras ? 330 : 210;

	const partes: string[] = [
		`<rect x="0" y="0" width="${W}" height="${H}" fill="${paleta.bg}"/>`,
		`<rect x="0" y="0" width="${W}" height="8" fill="${paleta.accent}"/>`,
		renderHeader(paleta, xLeft, xRight, 58, payload.badge, tonoBadge, false),
		`<line x1="${xLeft}" y1="124" x2="${xRight}" y2="124" stroke="${paleta.border}" stroke-width="1"/>`,
		`<text font-family="${FONT_DISPLAY}" font-size="44" font-weight="700" letter-spacing="-0.025em" fill="${paleta.ink}">${renderTspans(tituloLineas, xLeft, tituloY, tituloLineH)}</text>`,
		`<rect x="${cardX}" y="${cardY}" width="${cardW}" height="${cardH}" rx="20" fill="${paleta.surface}" stroke="${paleta.border}" stroke-width="1.5"/>`,
		`<text x="${cardX + cardPadX}" y="${cardY + 78}" font-family="${FONT_DISPLAY}" font-size="60" font-weight="700" letter-spacing="-0.03em" fill="${paleta.ink}">${escaparXml(envolverTexto(payload.cifraPrincipal, 20, 1)[0] ?? payload.cifraPrincipal)}</text>`,
	];

	if (payload.cifraComparada) {
		partes.push(
			`<text x="${cardX + cardW - cardPadX}" y="${cardY + 46}" text-anchor="end" font-family="${FONT_SANS}" font-size="14" font-weight="700" letter-spacing="0.06em" fill="${paleta.inkSubtle}">COMPARADO</text>`,
			`<text x="${cardX + cardW - cardPadX}" y="${cardY + 78}" text-anchor="end" font-family="${FONT_DISPLAY}" font-size="28" font-weight="700" fill="${coloresTono.fg}">${escaparXml(envolverTexto(payload.cifraComparada, 18, 1)[0] ?? payload.cifraComparada)}</text>`,
		);
	}

	if (hasBarras && payload.barras) {
		partes.push(
			`<line x1="${cardX + cardPadX}" y1="${cardY + 104}" x2="${cardX + cardW - cardPadX}" y2="${cardY + 104}" stroke="${paleta.border}" stroke-width="1"/>`,
		);
		const barrasRes = renderBarras(payload.barras, paleta, cardX + cardPadX, cardY + 126, cardInnerW, {
			barH: 20,
			gap: 24,
			labelSize: 21,
			valSize: 24,
			brecha: payload.brechaLabel,
			brechaColor: coloresTono.fg,
		});
		partes.push(barrasRes.svg);
	} else if (payload.brechaLabel) {
		const brechaLine = envolverTexto(payload.brechaLabel, 50, 2);
		partes.push(
			`<rect x="${cardX + cardPadX}" y="${cardY + 114}" width="4" height="${brechaLine.length * 30}" rx="2" fill="${coloresTono.fg}"/>`,
			`<text font-family="${FONT_SANS}" font-size="24" font-weight="600" fill="${coloresTono.fg}">${renderTspans(brechaLine, cardX + cardPadX + 16, cardY + 138, 30)}</text>`,
		);
	}

	const contextoY = cardY + cardH + 46;
	const maxContextLineas = payload.modoCasaLabel ? 2 : 3;
	const contextoLineas = envolverTexto(payload.contexto, 62, maxContextLineas);
	partes.push(
		`<text font-family="${FONT_SANS}" font-size="24" font-weight="400" fill="${paleta.inkMuted}">${renderTspans(contextoLineas, xLeft, contextoY, 34)}</text>`,
	);

	if (payload.modoCasaLabel) {
		const casaY = Math.min(footerDividerY - 146, contextoY + contextoLineas.length * 34 + 14);
		const casa = renderModoCasa(payload.modoCasaLabel, paleta, xLeft, casaY, innerW, 22, 2);
		partes.push(casa.svg);
	}

	partes.push(
		renderFooter(
			paleta,
			W,
			H,
			xLeft,
			xRight,
			footerDividerY,
			payload.fuente,
			payload.fechaCorte,
			rutaCorta,
			false,
		),
	);

	return partes.join('\n');
}

function renderLayoutVertical(payload: TarjetaSvgInput, paleta: PaletaTema): string {
	const W = 1080;
	const H = 1920;
	const xLeft = 72;
	const xRight = W - 72;
	const innerW = xRight - xLeft;
	const footerDividerY = 1660;
	const tonoBadge = resolverTonoBadge(payload);
	const coloresTono = colorDeTono(paleta, tonoBadge);
	const rutaCorta = payload.rutaCorta ?? 'colombobos.co';

	const tituloLineas = envolverTexto(payload.titulo, 24, 4);
	const tituloY = 340;
	const tituloLineH = 72;
	const afterTituloY = tituloY + (tituloLineas.length - 1) * tituloLineH + 64;

	const cardPadX = 44;
	const cardW = innerW;
	const cardY = afterTituloY;
	const hasBarras = Boolean(payload.barras && payload.barras.length > 0);
	const cardH = hasBarras ? 480 : 310;

	const partes: string[] = [
		`<rect x="0" y="0" width="${W}" height="${H}" fill="${paleta.bg}"/>`,
		`<rect x="0" y="0" width="${W}" height="12" fill="${paleta.accent}"/>`,
		renderHeader(paleta, xLeft, xRight, 132, payload.badge, tonoBadge, false),
		`<line x1="${xLeft}" y1="208" x2="${xRight}" y2="208" stroke="${paleta.border}" stroke-width="1.5"/>`,
		`<text x="${xLeft}" y="272" font-family="${FONT_SANS}" font-size="18" font-weight="700" letter-spacing="0.1em" fill="${paleta.inkSubtle}">DATO VERIFICADO CON CONTEXTO</text>`,
		`<text font-family="${FONT_DISPLAY}" font-size="58" font-weight="700" letter-spacing="-0.025em" fill="${paleta.ink}">${renderTspans(tituloLineas, xLeft, tituloY, tituloLineH)}</text>`,
		`<rect x="${xLeft}" y="${cardY}" width="${cardW}" height="${cardH}" rx="28" fill="${paleta.surface}" stroke="${paleta.border}" stroke-width="2"/>`,
		`<text x="${xLeft + cardPadX}" y="${cardY + 106}" font-family="${FONT_DISPLAY}" font-size="78" font-weight="700" letter-spacing="-0.03em" fill="${paleta.ink}">${escaparXml(envolverTexto(payload.cifraPrincipal, 18, 1)[0] ?? payload.cifraPrincipal)}</text>`,
	];

	if (payload.cifraComparada) {
		partes.push(
			`<text x="${xLeft + cardPadX}" y="${cardY + 158}" font-family="${FONT_SANS}" font-size="24" font-weight="600" fill="${coloresTono.fg}">Comparado: ${escaparXml(envolverTexto(payload.cifraComparada, 32, 1)[0] ?? payload.cifraComparada)}</text>`,
		);
	}

	if (hasBarras && payload.barras) {
		partes.push(
			`<line x1="${xLeft + cardPadX}" y1="${cardY + 188}" x2="${xLeft + cardW - cardPadX}" y2="${cardY + 188}" stroke="${paleta.border}" stroke-width="1.5"/>`,
		);
		const barrasRes = renderBarras(
			payload.barras,
			paleta,
			xLeft + cardPadX,
			cardY + 224,
			cardW - cardPadX * 2,
			{
				barH: 26,
				gap: 34,
				labelSize: 25,
				valSize: 29,
				brecha: payload.brechaLabel,
				brechaColor: coloresTono.fg,
			},
		);
		partes.push(barrasRes.svg);
	} else if (payload.brechaLabel) {
		const brechaLine = envolverTexto(payload.brechaLabel, 38, 2);
		partes.push(
			`<rect x="${xLeft + cardPadX}" y="${cardY + 190}" width="5" height="${brechaLine.length * 38}" rx="2.5" fill="${coloresTono.fg}"/>`,
			`<text font-family="${FONT_SANS}" font-size="29" font-weight="600" fill="${coloresTono.fg}">${renderTspans(brechaLine, xLeft + cardPadX + 18, cardY + 220, 38)}</text>`,
		);
	}

	const contextoY = cardY + cardH + 78;
	const contextoLineas = envolverTexto(payload.contexto, 44, 4);
	partes.push(
		`<text font-family="${FONT_SANS}" font-size="31" font-weight="400" fill="${paleta.inkMuted}">${renderTspans(contextoLineas, xLeft, contextoY, 45)}</text>`,
	);

	if (payload.modoCasaLabel) {
		const casaY = Math.min(footerDividerY - 220, contextoY + contextoLineas.length * 45 + 48);
		const casa = renderModoCasa(payload.modoCasaLabel, paleta, xLeft, casaY, innerW, 28, 3);
		partes.push(casa.svg);
	}

	partes.push(
		renderFooter(
			paleta,
			W,
			H,
			xLeft,
			xRight,
			footerDividerY,
			payload.fuente,
			payload.fechaCorte,
			rutaCorta,
			false,
		),
	);

	return partes.join('\n');
}

function renderLayoutHorizontal(payload: TarjetaSvgInput, paleta: PaletaTema): string {
	const W = 1200;
	const H = 630;
	const xLeft = 48;
	const xRight = W - 48;
	const footerDividerY = 524;
	const tonoBadge = resolverTonoBadge(payload);
	const coloresTono = colorDeTono(paleta, tonoBadge);
	const rutaCorta = payload.rutaCorta ?? 'colombobos.co';

	const leftW = 590;
	const rightX = 684;
	const rightW = xRight - rightX;
	const rightPad = 28;
	const panelY = 108;
	const panelH = 382;

	const tituloLineas = envolverTexto(payload.titulo, 29, 3);
	const tituloY = 166;
	const tituloLineH = 44;

	const contextoY = tituloY + (tituloLineas.length - 1) * tituloLineH + 46;
	const contextoLineas = envolverTexto(payload.contexto, 50, payload.modoCasaLabel ? 2 : 3);

	const partes: string[] = [
		`<rect x="0" y="0" width="${W}" height="${H}" fill="${paleta.bg}"/>`,
		`<rect x="0" y="0" width="${W}" height="6" fill="${paleta.accent}"/>`,
		renderHeader(paleta, xLeft, xRight, 34, payload.badge, tonoBadge, true),
		`<line x1="${xLeft}" y1="86" x2="${xRight}" y2="86" stroke="${paleta.border}" stroke-width="1"/>`,
		`<text font-family="${FONT_DISPLAY}" font-size="35" font-weight="700" letter-spacing="-0.025em" fill="${paleta.ink}">${renderTspans(tituloLineas, xLeft, tituloY, tituloLineH)}</text>`,
		`<text font-family="${FONT_SANS}" font-size="20" font-weight="400" fill="${paleta.inkMuted}">${renderTspans(contextoLineas, xLeft, contextoY, 29)}</text>`,
	];

	if (payload.modoCasaLabel) {
		const casaY = Math.min(footerDividerY - 122, contextoY + contextoLineas.length * 29 + 18);
		const casa = renderModoCasa(payload.modoCasaLabel, paleta, xLeft, casaY, leftW, 18, 2);
		partes.push(casa.svg);
	}

	partes.push(
		`<rect x="${rightX}" y="${panelY}" width="${rightW}" height="${panelH}" rx="20" fill="${paleta.surface}" stroke="${paleta.border}" stroke-width="1.5"/>`,
		`<text x="${rightX + rightPad}" y="${panelY + 38}" font-family="${FONT_SANS}" font-size="13" font-weight="700" letter-spacing="0.08em" fill="${paleta.inkSubtle}">CIFRA VERIFICADA</text>`,
		`<text x="${rightX + rightPad}" y="${panelY + 96}" font-family="${FONT_DISPLAY}" font-size="48" font-weight="700" letter-spacing="-0.03em" fill="${paleta.ink}">${escaparXml(envolverTexto(payload.cifraPrincipal, 16, 1)[0] ?? payload.cifraPrincipal)}</text>`,
	);

	if (payload.cifraComparada) {
		partes.push(
			`<text x="${rightX + rightPad}" y="${panelY + 132}" font-family="${FONT_SANS}" font-size="19" font-weight="600" fill="${coloresTono.fg}">vs. ${escaparXml(envolverTexto(payload.cifraComparada, 26, 1)[0] ?? payload.cifraComparada)}</text>`,
		);
	}

	if (payload.barras && payload.barras.length > 0) {
		partes.push(
			`<line x1="${rightX + rightPad}" y1="${panelY + 154}" x2="${rightX + rightW - rightPad}" y2="${panelY + 154}" stroke="${paleta.border}" stroke-width="1"/>`,
		);
		const barrasRes = renderBarras(
			payload.barras,
			paleta,
			rightX + rightPad,
			panelY + 178,
			rightW - rightPad * 2,
			{
				barH: 15,
				gap: 18,
				labelSize: 16,
				valSize: 18,
				brecha: payload.brechaLabel,
				brechaColor: coloresTono.fg,
			},
		);
		partes.push(barrasRes.svg);
	} else if (payload.brechaLabel) {
		const brechaLine = envolverTexto(payload.brechaLabel, 32, 3);
		partes.push(
			`<rect x="${rightX + rightPad}" y="${panelY + 168}" width="4" height="${brechaLine.length * 28}" rx="2" fill="${coloresTono.fg}"/>`,
			`<text font-family="${FONT_SANS}" font-size="20" font-weight="600" fill="${coloresTono.fg}">${renderTspans(brechaLine, rightX + rightPad + 14, panelY + 190, 28)}</text>`,
		);
	}

	partes.push(
		renderFooter(
			paleta,
			W,
			H,
			xLeft,
			xRight,
			footerDividerY,
			payload.fuente,
			payload.fechaCorte,
			rutaCorta,
			true,
		),
	);

	return partes.join('\n');
}

/**
 * Genera una tarjeta SVG pura y compatible con Cloudflare Workers runtime.
 * Garantiza que la marca Colombobos, la fuente oficial y la fecha de corte
 * siempre aparezcan en el pie fijo del SVG.
 */
export function construirTarjetaSvg(payload: TarjetaSvgInput): string {
	const formato = normalizarFormato(payload.formato);
	const tema = normalizarTema(payload.tema);
	const { width, height } = TARJETA_DIMENSIONES[formato];
	const paleta = PALETAS[tema];

	const safePayload: TarjetaSvgInput = {
		...payload,
		formato,
		tema,
		fuente: payload.fuente.trim() || 'Fuente oficial por confirmar',
		fechaCorte: payload.fechaCorte.trim() || 'Dic 2026',
	};

	const contenido =
		formato === '9:16'
			? renderLayoutVertical(safePayload, paleta)
			: formato === '16:9'
				? renderLayoutHorizontal(safePayload, paleta)
				: renderLayoutCuadrado(safePayload, paleta);

	const tituloAccesible = escaparXml(`${safePayload.titulo} — Colombobos`);
	const descAccesible = escaparXml(
		`${safePayload.cifraPrincipal}. Fuente: ${safePayload.fuente}. Corte: ${safePayload.fechaCorte}.`,
	);

	return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${tituloAccesible}">
<title>${tituloAccesible}</title>
<desc>${descAccesible}</desc>
${contenido}
</svg>`;
}
