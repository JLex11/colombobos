import { SITE_ORIGIN } from '../consts';
import { describe, expect, test } from 'bun:test';
import {respaldo, verificacionesPara} from './cifras';
import { macroNoviembre2026, noviembre2026 } from '../../tests/corteNacional';
import { generarVerificacionesOficiales } from './noticias-ia';
const verificacionesRaw=verificacionesPara(respaldo);
import { parseVerificaciones } from './schemas';
import { calcularVerificacionCard } from './verificaciones';

describe('verificaciones', () => {
	test('parseVerificaciones valida el feed público', () => {
		const items = parseVerificaciones(verificacionesRaw);
		expect(items.length).toBe(5);
		expect(items.some((v) => v.origen === 'noticia')).toBe(false);
		expect(items.some((v) => v.origen === 'oficial')).toBe(true);
		expect(items.some((v) => v.etiquetaOjo === 'OJO AL DATO')).toBe(false);
	});

	test('parseVerificaciones rechaza arreglo vacío o tema/origen/tipo/opcionales inválidos', () => {
		expect(() => parseVerificaciones([])).toThrow();
		expect(() =>
			parseVerificaciones([
				{
					...verificacionesRaw[0],
					tema: 'otro',
				},
			]),
		).toThrow(/Tema inválido/);
		expect(() =>
			parseVerificaciones([
				{
					...verificacionesRaw[0],
					origen: 'rumor',
				},
			]),
		).toThrow(/Origen inválido/);
		expect(() =>
			parseVerificaciones([
				{
					...verificacionesRaw[0],
					tipoCalculo: 'desconocido',
				},
			]),
		).toThrow(/tipoCalculo inválido/);
		expect(() =>
			parseVerificaciones([
				{
					...verificacionesRaw[0],
					fechaCorte: '2026/12/01',
				},
			]),
		).toThrow(/YYYY-MM-DD/);
		expect(() =>
			parseVerificaciones([
				{
					...verificacionesRaw[0],
					valorActualLabel: '   ',
				},
			]),
		).toThrow(/valorActualLabel/);
	});

	test('calcularVerificacionCard calcula modo inflacion y barras proporcionales', () => {
		const presupuesto = {...verificacionesRaw[0],nominalPct:8.4,inflacionPct:7.11};
		const regional = {...presupuesto,nominalPct:6.5};

		const cardP = calcularVerificacionCard(presupuesto);
		expect(cardP.lenteSugerida).toBe('real');
		expect(cardP.realPct).toBe(1.2);
		expect(cardP.brechaPP).toBe(-7.2);
		expect(cardP.barraRealPct).toBe(14);
		expect(cardP.barraInflacionPct).toBe(86);
		expect(cardP.cifraDiceLabel).toBe('+8,4%');
		expect(cardP.cifraContextoLabel).toBe('+1,2%');
		expect(cardP.brechaLabel).toBe('−7,2 pp por inflación');

		const cardR = calcularVerificacionCard(regional);
		expect(cardR.realPct).toBe(-0.6);
		expect(cardR.barraRealPct).toBe(0);
		expect(cardR.barraInflacionPct).toBe(100);
		expect(cardR.cifraContextoLabel).toBe('−0,6%');
		expect(cardR.enlaceTarjeta.startsWith('/tarjeta?')).toBe(true);
	});

	test('calcularVerificacionCard calcula modo ejecucion con y sin etiquetas de meta', () => {
		const items = verificacionesPara(noviembre2026);
		const pgn = items.find((i) => i.id === 'ejecucion-pgn-caja')!;
		const cardPgn = calcularVerificacionCard(pgn);

		expect(cardPgn.lenteSugerida).toBe('pagado');
		expect(cardPgn.cifraDiceLabel).toBe('$543,2 billones');
		expect(cardPgn.cifraContextoLabel).toBe('78,3% pagado');
		expect(cardPgn.brechaLabel).toBe('21,7% pendiente');

		const dian = generarVerificacionesOficiales(macroNoviembre2026()).find((i) => i.id === 'recaudo-dian-meta')!;
		const cardDian = calcularVerificacionCard(dian);
		expect(cardDian.cifraDiceLabel).toBe('Meta $316,2 B');
		expect(cardDian.cifraContextoLabel).toBe('$261,8 B (82,8%)');
		expect(cardDian.brechaLabel).toBe('Faltan $54,4 B');

		const url = new URL(cardDian.enlaceTarjeta, SITE_ORIGIN);
		expect(url.pathname).toBe('/tarjeta');
		expect(url.searchParams.get('tema')).toBe('claro');
		expect(url.searchParams.get('nominal')).toBe('Meta $316,2 B');
		expect(url.searchParams.get('real')).toBe('$261,8 B (82,8%)');
		expect(url.searchParams.get('brecha')).toBe('Faltan $54,4 B');
	});

	test('calcularVerificacionCard calcula modo pib usando hitos del dato', () => {
		const items = parseVerificaciones(verificacionesRaw);
		const deuda = items.find((i) => i.id === 'deuda-publica-pib')!;
		const card = calcularVerificacionCard({
			...deuda, pibAntesAnio: 2022, pibAntesPct: 58.5, pibActualPct: 62.90735695,
			pibPicoAnio: 2025, pibPicoPct: 62.90735695,
		});

		expect(card.lenteSugerida).toBe('pib');
		expect(card.pibAntesAnio).toBe(2022);
		expect(card.pibPicoAnio).toBe(2025);
		expect(card.pibPicoPct).toBeCloseTo(62.90735695, 7);
		expect(card.cifraDiceLabel).toBe('62,9% del PIB');
		expect(card.cifraContextoLabel).toBe('+4,4 pp vs. 2022');
		expect(card.brechaLabel).toBe('Pico 2025: 62,9% del PIB');
	});
});
