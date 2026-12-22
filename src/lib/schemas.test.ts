import { describe, expect, test } from 'bun:test';
import glosarioData from '../data/glosario.json';
import cierres from '../data/macro.json';
import { macroPara, respaldo, serie } from './cifras';
const macroData = macroPara(respaldo);
import {
	parseContratoSecopSoda,
	parseDatoFiscal,
	parseGlosario,
	parseMacroSnapshot,
	parseNumeroSoda,
	parseSeriesHistoricas,
	parseTrucos,
} from './schemas';

describe('parseNumeroSoda', () => {
	test('acepta strings numéricos de SODA2 y números válidos', () => {
		expect(parseNumeroSoda('425276929303897')).toBe(425_276_929_303_897);
		expect(parseNumeroSoda('543.23')).toBe(543.23);
		expect(parseNumeroSoda('  120\u00a0')).toBe(120);
		expect(parseNumeroSoda(58.4)).toBe(58.4);
	});

	test('rechaza valores vacíos, NaN, nulos e infinitos', () => {
		expect(() => parseNumeroSoda('')).toThrow();
		expect(() => parseNumeroSoda('No definido')).toThrow();
		expect(() => parseNumeroSoda(null)).toThrow();
		expect(() => parseNumeroSoda(Number.POSITIVE_INFINITY)).toThrow();
	});
});

describe('parseDatoFiscal', () => {
	test('valida contrato mínimo auditable', () => {
		const parsed = parseDatoFiscal({
			id: 'deficit',
			valor: -5.1,
			unidad: 'pct_pib',
			etiqueta: '¿Alcanza la plata?',
			fuente: 'MinHacienda',
			urlOficial: 'https://www.minhacienda.gov.co/',
			fechaCorte: '2026-12-01',
		});
		expect(parsed.valor).toBe(-5.1);
		expect(parsed.fechaCorte).toBe('2026-12-01');
	});

	test('rechaza fecha mal formada o unidad desconocida', () => {
		expect(() =>
			parseDatoFiscal({
				id: 'x',
				valor: 1,
				unidad: 'pesos_locos',
				etiqueta: 'X',
				fuente: 'F',
				urlOficial: 'https://x.co',
				fechaCorte: '2026-12-01',
			}),
		).toThrow();
		expect(() =>
			parseDatoFiscal({
				id: 'x',
				valor: 1,
				unidad: 'pct_pib',
				etiqueta: 'X',
				fuente: 'F',
				urlOficial: 'https://x.co',
				fechaCorte: 'Dic 2026',
			}),
		).toThrow();
	});
});

describe('parseSeriesHistoricas y parseTrucos', () => {
	test('valida serie multi-gobierno', () => {
		const s = parseSeriesHistoricas({
			id: 'deuda-2010-2026',
			titulo: 'Deuda pública',
			subtitulo: '2010–2026',
			fuente: 'BanRep',
			urlOficial: 'https://suameca.banrep.gov.co/',
			fechaCorte: '2026-12-01',
			metodologia: 'SPNF',
			puntos: [
				{ anio: 2010, gobierno: 'Santos I', deudaPctPib: 34.5, variacionNominalPct: 7.2, variacionRealPct: 4.0, inflacionPct: 3.1 },
				{ anio: 2026, gobierno: 'Transición 2026', deudaPctPib: 58.4, variacionNominalPct: 8.4, variacionRealPct: 1.2, inflacionPct: 7.1 },
			],
		});
		expect(s.puntos).toHaveLength(2);
	});

	test('valida lista de trucos', () => {
		const t = parseTrucos([
			{
				id: 'nominal-vs-real',
				numero: 1,
				titulo: 'Sin descontar inflación',
				loQueDicen: 'Subió 8,4%',
				loQueNoTeCuentan: 'Real fue 1,2%',
				ejemploCifra: '+8,4% vs +1,2%',
				comoVerificar: 'Usa IPC del DANE',
			},
		]);
		expect(t[0]?.numero).toBe(1);
	});
});

describe('parseContratoSecopSoda', () => {
	test('un pago sin reportar no se convierte en cero', () => {
		expect(() => parseContratoSecopSoda({id_contrato:'abc',valor_del_contrato:'100',valor_pagado:null})).toThrow();
	});

	test('normaliza trampas reales de jbjy-vk9h', () => {
		const c = parseContratoSecopSoda({
			id_contrato: 'CO1.PCCNTR.7969114',
			nombre_entidad: 'DEPARTAMENTO DE ANTIOQUIA//',
			ciudad: 'Medellín',
			departamento: 'Antioquia',
			objeto_del_contrato: 'No Definido',
			descripcion_del_proceso: 'Mejoramiento vía secundaria',
			proveedor_adjudicado: 'Consorcio Demo',
			estado_contrato: 'terminado',
			tipo_de_contrato: 'Obra',
			modalidad_de_contratacion: 'Licitación pública',
			valor_del_contrato: '653185088958',
			valor_pagado: '0',
			dias_adicionados: '181',
			fecha_de_firma: '2025-06-10T20:24:42.689',
			urlproceso: { url: 'https://community.secop.gov.co/demo' },
		});
		expect(c.entidad).toBe('DEPARTAMENTO DE ANTIOQUIA');
		expect(c.estado).toBe('Terminado');
		expect(c.objeto).toBe('Objeto no reportado');
		expect(c.valorContrato).toBe(653_185_088_958);
		expect(c.valorPagado).toBe(0);
		expect(c.diasAdicionados).toBe(181);
		expect(c.fechaFirma).toBe('2025-06-10');
		expect(c.ultimaActualizacion).toBeUndefined();
		expect(c.urlProceso).toBe('https://community.secop.gov.co/demo');
	});
});

describe('snapshots reales del proyecto', () => {
	test('glosario.json cumple el esquema e incluye términos territoriales y de reformas', () => {
		const g = parseGlosario(glosarioData);
		expect(g.pib?.termino).toBe('PIB');
		expect(g.pgn?.termino).toBe('PGN');
		expect(g.uvt?.ejemplo).toContain('95 UVT');
		expect(g['base-gravable']?.termino).toBe('Base gravable');
		expect(g.ciffit?.termino).toBe('CIFFIT');
		expect(g.terridata?.termino).toBe('TerriData');
		expect(g.secop?.termino).toBe('SECOP II');
	});

	test('macro.json cumple el esquema y las sumas de flujo cierran en 100%', () => {
		const m = parseMacroSnapshot(macroData);
		expect(m.deficitFiscal.valor).toBe(cierres.deficitFiscal.valor);
		expect(m.deficitFiscal.modoCasaBasePct).toBe(Math.abs(m.deficitFiscal.valor));
		expect(m.deudaPublica.valor).toBe(serie.puntos.at(-1)!.deudaPctPib);
		expect(m.deudaPublica.fechaCorte).toBe(serie.fechaCorte);
		expect(m.deficitFiscal.fechaCorte).toBe(serie.fechaCorte);
		expect(m.ejecucionPGN.pagadoPct).toBeCloseTo(100 * respaldo.pgn.pagos / respaldo.pgn.vigente, 7);
		expect(m.recaudoDIAN.valor).toBeCloseTo(respaldo.dian.pesos / 1e12, 7);

		const sumaSector = m.flujoGasto.porSector.reduce((acc, item) => acc + item.porcentaje, 0);
		const sumaOrigen = m.flujoGasto.porOrigen.reduce((acc, item) => acc + item.porcentaje, 0);
		expect(sumaSector).toBeCloseTo(100, 1);
		expect(sumaOrigen).toBeCloseTo(100, 1);
	});
});
