import { SITE_HOST, SITE_ORIGIN } from '../consts';
import type { TarjetaFormato, TarjetaPayload, TarjetaTema } from './schemas';
import { formatBillones, formatCOP, formatPP, formatFechaCorte, formatPorcentaje } from './format';
import { comparaciones, macroPara, respaldo, serie as serieTarjeta, verificacionesPara, type Datos } from './cifras';
import { calcularModoCasa, variacionRealPct } from './calculo';
import { calcularVerificacionCard } from './verificaciones';

export { serieTarjeta };
export function ingresoTarjeta(valor?: number | string | null) {
	const monto = Number(valor);
	return monto >= 500_000 && monto <= 20_000_000 && monto % 100_000 === 0 ? monto : 4_000_000;
}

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

function presets(datos:Datos): readonly TarjetaPreset[] {
	const {deficitFiscal:f,deudaPublica:d,ejecucionPGN:p,recaudoDIAN:r}=macroPara(datos);
	const [c]=comparaciones(datos);
	const real=variacionRealPct(c.nominalPct,c.inflacionPct);
	const pct=(n:number)=>formatPorcentaje(n,{conSigno:true,decimales:2});
	const barra=(etiqueta:string,n:number,porcentaje=n):TarjetaBarra=>({etiqueta,valorTexto:formatPorcentaje(n),porcentaje});
	const meta=(v:typeof p|typeof r|typeof d|typeof f)=>({fuente:v.fuente,fechaCorte:formatFechaCorte(v.fechaCorte),rutaCorta:SITE_HOST,badge:'OJO AL DATO'});
	const antes=serieTarjeta.puntos.find(p=>p.anio===2022)!;
	const pico=serieTarjeta.puntos.reduce((a,b)=>a.deudaPctPib>b.deudaPctPib?a:b);
	const escala=Math.max(Math.abs(c.nominalPct),Math.abs(real),0.01);
	return [
		{id:'inflacion-presupuesto',etiquetaCorta:'Presupuesto vs. inflación',badge:'OJO AL DATO',tonoBadge:'warn',
			titulo:'¿Cuánto cambió el presupuesto vigente?',cifraPrincipal:pct(c.nominalPct),cifraComparada:pct(real),
			brechaLabel:formatPP(real-c.nominalPct)+' por inflación',
			contexto:'Frente al mismo mes del año anterior. IPC anual de '+formatPorcentaje(c.inflacionPct,{decimales:2})+'.',
			fuente:'MinHacienda PGN · DANE IPC',fechaCorte:formatFechaCorte(c.fechaCorte),rutaCorta:SITE_HOST + '/sin-cuento',
			barras:[{etiqueta:'Nominal',valorTexto:pct(c.nominalPct),porcentaje:100*Math.abs(c.nominalPct)/escala,tono:'muted'},
				{etiqueta:'Real',valorTexto:pct(real),porcentaje:100*Math.abs(real)/escala,tono:real<0?'alert':'ok'}]},
		{...meta(f),id:'deficit-fiscal',etiquetaCorta:'Balance fiscal',tonoBadge:'alert',titulo:'Balance del Gobierno Nacional Central',
			cifraPrincipal:formatPorcentaje(f.valor)+' del PIB',cifraComparada:formatPorcentaje(f.ingresosPctPib)+' ingresos',
			brechaLabel:formatPorcentaje(f.gastosPctPib)+' gastos',contexto:'Cierre anual preliminar. Ingresos y gastos como porcentaje del PIB.',
			barras:[barra('Ingresos',f.ingresosPctPib),barra('Gastos',f.gastosPctPib)]},
		{...meta(d),id:'deuda-publica',etiquetaCorta:'Deuda bruta',tonoBadge:'accent',titulo:'Deuda bruta del Gobierno Nacional Central',
			cifraPrincipal:formatPorcentaje(d.valor)+' del PIB',cifraComparada:formatPorcentaje(antes.deudaPctPib)+' en 2022',
			brechaLabel:formatPP(d.valor-antes.deudaPctPib)+' frente a 2022',contexto:'Máximo de la serie desde 2010 en '+pico.anio+' con '+formatPorcentaje(pico.deudaPctPib)+' del PIB.',
			barras:[barra('2022',antes.deudaPctPib),barra(d.fechaCorte.slice(0,4),d.valor)]},
		{...meta(p),id:'ejecucion-pgn',etiquetaCorta:'Ejecución presupuestal',tonoBadge:'accent',titulo:'Pagos del presupuesto nacional',
			cifraPrincipal:formatPorcentaje(p.pagadoPct)+' ya pagado',cifraComparada:formatPorcentaje(p.comprometidoPct)+' comprometido',
			brechaLabel:formatPorcentaje(100-p.pagadoPct)+' sin pagar',contexto:'Presupuesto vigente de '+formatBillones(p.totalBillones,{decimales:2})+'. El saldo puede incluir recursos aún sin comprometer.',
			barras:[barra('Comprometido',p.comprometidoPct),barra('Pagado',p.pagadoPct)]},
		{...meta(r),id:'recaudo-dian',etiquetaCorta:'Recaudo DIAN',tonoBadge:'ok',titulo:'Recaudo bruto frente a la meta anual',
			cifraPrincipal:formatBillones(r.valor),cifraComparada:formatBillones(r.metaBillones)+' de meta',
			brechaLabel:formatPorcentaje(r.cumplimientoPct)+' de la meta anual',contexto:'Comparamos el recaudo bruto acumulado con la meta del año completo.',
			barras:[barra('Meta anual',100),barra('Recaudado',r.cumplimientoPct)]},
	];
}
export const TARJETAS_PRESET = presets(respaldo);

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
		accent: '#244BE8',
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
		bg: '#102052',
		surface: '#1B3069',
		ink: '#FFFFFF',
		inkMuted: '#CBD5E1',
		inkSubtle: '#94A3B8',
		border: '#334155',
		accent: '#FFD35A',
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
export const TARJETA_FUENTE_PERSONALIZADA = 'Simulación · Datos ingresados por el usuario';
export const TARJETA_CORTE_PERSONALIZADA = 'Sin corte oficial';

// Los enlaces se pueden editar. Solo atribuimos a una entidad el contenido íntegro del corte local.
const referencias = (datos:Datos)=>verificacionesPara(datos).map((v) => ({
	dato: v,
	params: new URL(calcularVerificacionCard(v).enlaceTarjeta, SITE_ORIGIN).searchParams,
}));

export interface OpcionesTarjetaPersonalizada {
	datos?: Datos;
	ipc?: string | null;
	ingreso?: number | string | null;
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
	const referencia = referencias(opciones.datos??respaldo).find(({ params }) =>
		(['dato', 'nominal', 'real', 'brecha'] as const).every(k => params.get(k) === opciones[k]),
	)?.dato;
	if (referencia && referencia.tipoCalculo !== 'inflacion') {
		const preset = referencia.tipoCalculo === 'pib' ? 'deuda-publica'
			: referencia.tema === 'impuestos' ? 'recaudo-dian' : 'ejecucion-pgn';
		return {
			...construirPayloadTarjeta({ datos:opciones.datos, dato: preset, formato, tema, incluirCasa, ingreso: opciones.ingreso }),
			fuente: referencia.fuente,
			fechaCorte: formatFechaCorte(referencia.fechaCorte),
		};
	}

	const nominalNum = referencia?.nominalPct ?? parsearPorcentajeLibre(nominalLimpio);
	const realNum = parsearPorcentajeLibre(realLimpio);

	const titulo = referencia?.titular ?? (datoLimpio || 'Dato comprobado a plata de hoy');
	const cifraPrincipal = realLimpio || nominalLimpio || 'Sin cifra';
	const cifraComparada = realLimpio && nominalLimpio ? nominalLimpio : undefined;

	let brechaLabel: string | undefined = brechaInput || undefined;
	if (!brechaLabel && nominalNum !== null && realNum !== null) {
		brechaLabel = `${formatPP(realNum - nominalNum)} frente al dato nominal`;
	}

	let barras: TarjetaBarra[] | undefined;
	if (nominalNum !== null && realNum !== null) {
		const maxAbs = Math.max(Math.abs(nominalNum), Math.abs(realNum), 0.1);
		const pctNominal = Math.round((Math.abs(nominalNum) / maxAbs) * 100);
		const pctReal = Math.round((Math.abs(realNum) / maxAbs) * 100);
		barras = [
			{
				etiqueta: 'Anunciado (nominal)',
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
		referencia?.loQueNoTeCuentan ?? (nominalLimpio && realLimpio
			? `Cambio nominal de ${nominalLimpio} y cambio real de ${realLimpio} en esta simulación.`
			: 'Ejemplo personalizado en Colombobos.');

	let modoCasaLabel: string | undefined;
	if (incluirCasa) {
		if (nominalNum !== null && realNum !== null) {
			const ingreso = ingresoTarjeta(opciones.ingreso);
			const ipc = referencia?.inflacionPct ?? parsearPorcentajeLibre(opciones.ipc);
			const tasa = ipc !== null && ipc >= -20 && ipc <= 150 && nominalNum >= -90 && nominalNum <= 300
				? variacionRealPct(nominalNum, ipc) : realNum;
			const real = Math.round(tasa * 10) / 10 === realNum ? tasa : realNum;
			modoCasaLabel = `Sobre ${formatCOP(ingreso)}, el cambio anunciado es ${formatCOP(ingreso * nominalNum / 100)} y el real es ${formatCOP(ingreso * real / 100)}.`;
		} else {
			modoCasaLabel =
				`Sobre ${formatCOP(ingresoTarjeta(opciones.ingreso))}, cada 1% equivale a ${formatCOP(ingresoTarjeta(opciones.ingreso) / 100)}.`;
		}
	}

	return {
		id: TARJETA_PERSONALIZADA_ID,
		badge: referencia ? 'OJO AL DATO' : 'SIMULACIÓN',
		tonoBadge: 'warn',
		titulo,
		cifraPrincipal,
		cifraComparada,
		brechaLabel,
		contexto,
		modoCasaLabel,
		fuente: referencia?.fuente ?? TARJETA_FUENTE_PERSONALIZADA,
		fechaCorte: referencia ? formatFechaCorte(referencia.fechaCorte) : TARJETA_CORTE_PERSONALIZADA,
		formato,
		tema,
		barras,
		rutaCorta: SITE_HOST + '/sin-cuento',
	};
}

export function construirPayloadTarjeta(opciones: {
	datos?: Datos;
	ingreso?: number | string | null;
	deuda?: string | null;
	comparar?: string | null;
	dato?: string | null;
	formato?: string | null;
	tema?: string | null;
	incluirCasa?: boolean;
}): TarjetaSvgInput {
	const datos=opciones.datos??respaldo;
	const macro=macroPara(datos);
	const [comparacion]=comparaciones(datos);
	const lista=presets(datos);
	const preset=lista.find(p=>p.id===opciones.dato)??lista[0];
	const formato = normalizarFormato(opciones.formato);
	const tema = normalizarTema(opciones.tema);
	const incluirCasa = opciones.incluirCasa !== false;
	const ingreso = ingresoTarjeta(opciones.ingreso);
	const monto = (pct: number) => formatCOP(ingreso * pct / 100);
	const analogias: Record<string, string> = {
		'inflacion-presupuesto': `Cambio nominal de ${monto(comparacion.nominalPct)} y real de ${monto(variacionRealPct(comparacion.nominalPct, comparacion.inflacionPct))}.`,
		'deficit-fiscal': `Con la misma proporción de gastos e ingresos faltarían ${formatCOP(calcularModoCasa(ingreso, macro.deficitFiscal).deficitMensual)} al mes.`,
		'deuda-publica': `Una deuda de esa proporción sobre un año de ingresos sería de ${monto(macro.deudaPublica.valor*12)}.`,
		'ejecucion-pgn': `Quedarían ${monto(100-macro.ejecucionPGN.pagadoPct)} pendientes de pago.`,
		'recaudo-dian': `Para una meta de ese monto entrarían ${monto(macro.recaudoDIAN.cumplimientoPct)}.`,
	};
	const punto = serieTarjeta.puntos.find(p => String(p.anio) === opciones.deuda);
	const base = serieTarjeta.puntos.find(p => String(p.anio) === opciones.comparar);
	if (preset.id === 'deuda-publica' && punto && base && base !== punto) {

		const etiqueta = (p: (typeof serieTarjeta.puntos)[number]) => String(p.anio);
		return {
			id: preset.id, formato, tema, badge: 'DEUDA / PIB', tonoBadge: 'accent',
			titulo: `Deuda pública en ${etiqueta(punto)}`,
			cifraPrincipal: formatPorcentaje(punto.deudaPctPib) + ' del PIB',
			cifraComparada: formatPorcentaje(base.deudaPctPib) + ' en ' + etiqueta(base),
			brechaLabel: formatPP(punto.deudaPctPib - base.deudaPctPib) + ' frente a ' + base.anio,
			contexto: `En ${etiqueta(base)}, la deuda equivalía al ${formatPorcentaje(base.deudaPctPib)} del PIB.`,
			fuente: serieTarjeta.fuente, fechaCorte: formatFechaCorte(serieTarjeta.fechaCorte),
			barras: [base, punto].map(p => ({ etiqueta: etiqueta(p), porcentaje: p.deudaPctPib, valorTexto: formatPorcentaje(p.deudaPctPib) })),
			rutaCorta: SITE_HOST,
		};
	}

	return {
		id: preset.id,
		badge: preset.badge,
		titulo: preset.titulo,
		cifraPrincipal: preset.cifraPrincipal,
		cifraComparada: preset.cifraComparada,
		brechaLabel: preset.brechaLabel,
		contexto: preset.contexto,
		modoCasaLabel: incluirCasa ? `Ejemplo con ${formatCOP(ingreso)}. ${analogias[preset.id]}` : undefined,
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
		`<text x="${x + padX}" y="${y + padY + labelSize - 1}" font-family="${FONT_SANS}" font-size="${labelSize}" font-weight="700" letter-spacing="0.08em" fill="${paleta.accent}">EJEMPLO CON UN INGRESO MENSUAL</text>`,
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
	const rutaCorta = payload.rutaCorta ?? SITE_HOST;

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
	const rutaCorta = payload.rutaCorta ?? SITE_HOST;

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
	const rutaCorta = payload.rutaCorta ?? SITE_HOST;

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
		fechaCorte: payload.fechaCorte.trim() || 'Sin corte oficial',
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
