import { variacionRealPct } from './calculo';
import { formatPorcentaje, formatPP } from './format';
import type { VerificacionDebate } from './schemas';

export type LenteSugerida = 'real' | 'pagado' | 'pib';

export interface VerificacionCalculada extends VerificacionDebate {
	realPct: number;
	brechaPP: number;
	barraRealPct: number;
	barraInflacionPct: number;
	lenteSugerida: LenteSugerida;
	cifraDiceLabel: string;
	cifraContextoLabel: string;
	brechaLabel: string;
	enlaceTarjeta: string;
}



function redondear1(valor: number): number {
	return Math.round(valor * 10) / 10;
}

export function calcularVerificacionCard(v: VerificacionDebate): VerificacionCalculada {
	const realPct = redondear1(variacionRealPct(v.nominalPct, v.inflacionPct));
	const brechaPP = redondear1(variacionRealPct(v.nominalPct, v.inflacionPct) - v.nominalPct);

	let lenteSugerida: LenteSugerida = 'real';
	let cifraDiceLabel: string;
	let cifraContextoLabel: string;
	let brechaLabel: string;
	let barraRealPct = 0;
	let barraInflacionPct = 0;

	if (v.tipoCalculo === 'ejecucion') {
		lenteSugerida = 'pagado';
		const pagado = v.pagadoPct ?? 0;
		const pendiente = redondear1(Math.max(0, 100 - pagado));
		cifraDiceLabel = v.montoRefLabel;
		cifraContextoLabel = v.valorActualLabel
			? `${v.valorActualLabel} (${formatPorcentaje(pagado)})`
			: `${formatPorcentaje(pagado)} pagado`;
		brechaLabel = v.faltanteLabel ?? `${formatPorcentaje(pendiente)} pendiente`;
	} else if (v.tipoCalculo === 'pib') {
		lenteSugerida = 'pib';
		const actual = v.pibActualPct ?? 0;
		const antes = v.pibAntesPct ?? 0;
		const antesAnio = v.pibAntesAnio ?? 2022;
		const picoPct = v.pibPicoPct ?? Math.max(actual, antes);
		const picoAnio = v.pibPicoAnio ?? Number(v.fechaCorte.slice(0,4));
		const delta = redondear1(actual - antes);
		cifraDiceLabel = `${formatPorcentaje(actual)} del PIB`;
		cifraContextoLabel = `${formatPP(delta)} vs. ${antesAnio}`;
		brechaLabel = `Pico ${picoAnio}: ${formatPorcentaje(picoPct)} del PIB`;
	} else {
		lenteSugerida = 'real';
		cifraDiceLabel = formatPorcentaje(v.nominalPct, { conSigno: true });
		cifraContextoLabel = formatPorcentaje(realPct, { conSigno: true });
		brechaLabel = `${formatPP(brechaPP)} por inflación`;
		barraRealPct =
			v.nominalPct > 0 && realPct > 0
				? Math.min(100, Math.max(4, Math.round((realPct / v.nominalPct) * 100)))
				: 0;
		barraInflacionPct = v.nominalPct > 0 ? Math.max(0, 100 - barraRealPct) : 100;
	}

	const datoCorto =
		v.tipoCalculo === 'inflacion'
			? `${v.titular} → ${cifraContextoLabel} real (${formatPP(brechaPP)})`
			: `${v.titular} → ${cifraContextoLabel}`;

	const params = new URLSearchParams({
		dato: datoCorto,
		tema: 'claro',
		nominal: cifraDiceLabel,
		real: cifraContextoLabel,
		brecha: brechaLabel,
	});

	return {
		...v,
		realPct,
		brechaPP,
		barraRealPct,
		barraInflacionPct,
		lenteSugerida,
		cifraDiceLabel,
		cifraContextoLabel,
		brechaLabel,
		enlaceTarjeta: `/tarjeta?${params.toString()}`,
	};
}
