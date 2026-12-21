import { describe, expect, test } from 'bun:test';
import verificacionesRaw from '../data/verificaciones.json';
import { parseVerificaciones } from './schemas';
import { calcularVerificacionCard } from './verificaciones';

describe('verificaciones', () => {
	test('parseVerificaciones valida el archivo real de src/data/verificaciones.json', () => {
		const items = parseVerificaciones(verificacionesRaw);
		expect(items.length).toBe(6);
		expect(items.some((v) => v.origen === 'noticia')).toBe(true);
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
		const [presupuesto, , , , , regional] = parseVerificaciones(verificacionesRaw);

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
		const items = parseVerificaciones(verificacionesRaw);
		const pgn = items.find((i) => i.id === 'ejecucion-pgn-caja')!;
		const cardPgn = calcularVerificacionCard(pgn);

		expect(cardPgn.lenteSugerida).toBe('pagado');
		expect(cardPgn.cifraDiceLabel).toBe('$543,2 billones');
		expect(cardPgn.cifraContextoLabel).toBe('68,2% pagado');
		expect(cardPgn.brechaLabel).toBe('31,8% pendiente');

		const dian = items.find((i) => i.id === 'recaudo-dian-meta')!;
		const cardDian = calcularVerificacionCard(dian);
		expect(cardDian.cifraDiceLabel).toBe('Meta $275,5 B');
		expect(cardDian.cifraContextoLabel).toBe('$264,5 B (96,0%)');
		expect(cardDian.brechaLabel).toBe('Faltan $11,0 B');

		const url = new URL(`https://colombobos.co${cardDian.enlaceTarjeta}`);
		expect(url.pathname).toBe('/tarjeta');
		expect(url.searchParams.get('tema')).toBe('claro');
		expect(url.searchParams.get('nominal')).toBe('Meta $275,5 B');
		expect(url.searchParams.get('real')).toBe('$264,5 B (96,0%)');
		expect(url.searchParams.get('brecha')).toBe('Faltan $11,0 B');
	});

	test('calcularVerificacionCard calcula modo pib usando hitos del dato', () => {
		const items = parseVerificaciones(verificacionesRaw);
		const deuda = items.find((i) => i.id === 'deuda-publica-pib')!;
		const card = calcularVerificacionCard(deuda);

		expect(card.lenteSugerida).toBe('pib');
		expect(card.pibAntesAnio).toBe(2022);
		expect(card.pibPicoAnio).toBe(2020);
		expect(card.pibPicoPct).toBe(61.4);
		expect(card.cifraDiceLabel).toBe('58,4% del PIB');
		expect(card.cifraContextoLabel).toBe('+4,2 pp vs. 2022');
		expect(card.brechaLabel).toBe('Pico 2020: 61,4% del PIB');
	});
});
