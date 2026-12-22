import { expect, test } from 'bun:test';
import { respaldo } from '../cifras';
import { noviembre2026 } from '../../../tests/corteNacional';
import { detectar } from './motor';
import { presupuesto } from './presupuesto';
import { seleccionar } from './seleccion';
import { temas } from './modelo';
import { recaudoDIAN } from '../../data/macro.json';

const historias = detectar(respaldo);

test('cada historia tiene fuentes auditables, identificador único y gráfico finito', () => {
	expect(new Set(historias.map(h => h.id)).size).toBe(historias.length);
	for (const h of historias) {
		expect(h.fuentes.length).toBeGreaterThan(0);
		for (const f of h.fuentes) {
			expect(f.fuente).toBeTruthy();
			expect(new URL(f.urlOficial).protocol).toBe('https:');
			expect(f.fechaCorte).toMatch(/^20\d\d-\d\d-\d\d$/);
		}
		expect(h.magnitud).toBeGreaterThanOrEqual(0);
		expect(h.magnitud).toBeLessThanOrEqual(1);
		expect(JSON.stringify(h.grafico)).not.toContain('null');
		expect(h.resumen).not.toMatch(/NaN|undefined|Infinity/);
	}
});

test('los cortes anteriores sin desgloses mantienen las historias basadas en totales', () => {
	const ids = detectar(noviembre2026).map(h => h.id);
	expect(ids).toContain('etapas');
	expect(ids.includes('meta-dian')).toBe(noviembre2026.dian.fecha.slice(0,4) === recaudoDIAN.fechaCorte.slice(0,4));
	for (const id of ['seccionales','principal-concepto','menor-pago','poder-de-compra']) {
		expect(ids).not.toContain(id);
	}
});

test('Fisher usa el mes del IPC, excluye bases nulas, cambios invisibles y sectores que sí ganan', () => {
	const d = structuredClone(noviembre2026);
	d.referencia.ipc = 10;
	d.comparable = { ...d.pgn, fecha: d.referencia.fecha, detalleSectores: [
		['CULTURA', 10500, 10000], ['SALUD', 100001, 100000], ['TRABAJO', 11500, 10000],
		['NUEVO', 2, null], ['SIN BASE', 2, 0], ['IGUAL', 11000, 10000],
	].map(([sector, vigente, anterior]) => ({
		sector: String(sector), vigente: Number(vigente), anterior: anterior === null ? null : Number(anterior),
		compromisos: 0, obligaciones: 0, pagos: 0,
	})) };
	d.pgn = { ...d.pgn, fecha: '2026-12-31' };
	const historias = presupuesto(d);
	const caida = historias.find(h => h.id === 'poder-de-compra')!;
	expect(caida.fuentes[0].fechaCorte).toBe(d.referencia.fecha);
	expect(historias.find(h => h.id === 'etapas')!.fuentes[0].fechaCorte).toBe(d.pgn.fecha);
	if (caida.grafico.tipo !== 'divergentes') throw Error('Gráfico incorrecto');
	expect(caida.grafico.filas.map(f => f.nombre)).toEqual(['Cultura']);
	expect(caida.grafico.filas[0].real).toBeCloseTo(-4.54545, 4);
	d.comparable.fecha = '2026-08-31';
	expect(presupuesto(d).some(h => h.id === caida.id)).toBeFalse();
});

test('si la DIAN supera la meta se muestra el porcentaje completo sin mezclar vigencias', () => {
	const d = structuredClone(noviembre2026);
	d.dian.fecha = recaudoDIAN.fechaCorte;
	d.dian.pesos = Math.round(recaudoDIAN.metaBillones * 1.1e12);
	const grafico = detectar(d).find(h => h.id === 'meta-dian')!.grafico;
	if (grafico.tipo !== 'ranking') throw Error('Gráfico incorrecto');
	expect(grafico.filas[0].valor).toBeGreaterThan(100);
	d.dian.fecha = (Number(recaudoDIAN.fechaCorte.slice(0,4)) + 1) + '-01-31';
	expect(detectar(d).some(h => h.id === 'meta-dian')).toBeFalse();
});

test('la selección es estable hasta medianoche en Bogotá y alterna los temas', () => {
	const a = seleccionar(historias, null, new Date('2026-12-22T05:00:00Z'));
	const b = seleccionar(historias, 'desconocido', new Date('2026-12-23T04:59:59Z'));
	const c = seleccionar(historias, null, new Date('2026-12-23T05:00:00Z'));
	expect(a).toEqual(b);
	expect(a.seleccion[0].tema).not.toBe(c.seleccion[0].tema);
	const cantidad = Object.keys(temas).length;
	expect(new Set(a.seleccion.slice(0,cantidad).map(h => h.tema)).size).toBe(cantidad);
	expect(new Set(a.seleccion.map(h => h.id)).size).toBe(historias.length);
});

test('todos los hallazgos vigentes reciben turno y los filtros no alteran el original', () => {
	const ids = historias.map(h => h.id);
	const destacados = new Set(Array.from({length: 30}, (_,i) =>
		seleccionar(historias, null, new Date(Date.UTC(2028,0,i+1,12))).seleccion[0].id));
	expect(destacados.size).toBe(historias.length);
	const { seleccion } = seleccionar(historias, 'impuestos');
	expect(seleccion.length).toBeGreaterThan(0);
	expect(seleccion.every(h => h.tema === 'impuestos')).toBeTrue();
	expect(historias.map(h => h.id)).toEqual(ids);
	expect(seleccionar([],null).seleccion).toEqual([]);
});
