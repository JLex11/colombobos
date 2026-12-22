import { expect, test } from 'bun:test';
import { regiones, resumen, principal, historico } from './departamentos';
import { rutaDepartamento } from './rutasMunicipales.mjs';
import { rutaFicha } from './territorios';
import ciudades from '../data/municipios.json';

test('32 rutas departamentales limpias, fuera de Bogotá y las páginas de contratos', () => {
	const rutas = regiones.map(g => rutaDepartamento(g.nombre));
	expect(new Set(rutas).size).toBe(32);
	expect(regiones.flatMap(d => d.ciudades)).toHaveLength(1103);
	for (const c of ciudades) expect(rutas).not.toContain('/tu-ciudad/' + c.slug + '/');
	for (const g of regiones) {
		expect(principal(g.ciudades).depto).toBe(g.id);
		for (const m of g.ciudades) expect(rutaFicha(m)).toStartWith(rutaDepartamento(g.nombre));
	}
});

test('los agregados conservan la base de cada indicador y excluyen anomalías', () => {
	const base = regiones[0].ciudades[0];
	const a = { ...base, habitantes: 10, inversion: 300, pagos: 150, ingresos: 100, propios: 10 };
	const b = { ...a, habitantes: 30, inversion: 100, pagos: 110, ingresos: 300, propios: 90 };
	const c = { ...a, id: '86757', inversion: 30e12, ingresos: null, propios: null };
	expect(resumen([a,b,c])).toMatchObject({
		habitantes: 50, monto: 400, referencia: 10, cobertura: 2, superan: 1, mediana: 16.5,
		pago: { cobertura: 1, valor: 50 }, propios: { cobertura: 2, valor: 25 },
	});
	expect(historico([a,c], { [a.id]: { 2018: 0, 2019: 4 }, [c.id]: { 2019: 6 } }).slice(0,3)).toEqual([0,5,null]);
});
