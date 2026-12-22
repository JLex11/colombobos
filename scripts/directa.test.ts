import { expect, test } from 'bun:test';
import { consolidar, consultarDirecta, ultimoMesCompleto } from './directa';
import { buscarEntidades, filtroContratos, fuenteEntidad } from '../src/lib/directa';
import { entidades } from '../src/data/directa.json';

const fecha = '2026-11-30';
const base = { codigo_entidad: '11', nit_entidad: '99', nombre_entidad: 'Clínica Central' };
const filas = [
	{ ...base, modalidad_de_contratacion: 'Contratación directa', n: '3', valor: '10.4001', mayor: '5' },
	{ ...base, nombre_entidad: 'Hospital', modalidad_de_contratacion: 'Contratación Directa (con ofertas)', n: '1', valor: '1.1', mayor: '1.1' },
	{ ...base, modalidad_de_contratacion: 'Contratación régimen especial', n: '2', valor: '15', mayor: '10' },
	{ ...base, codigo_entidad: '12', nombre_entidad: 'Secretaría', modalidad_de_contratacion: 'Mínima cuantía', n: '4', valor: '50', mayor: '20' },
];
const control = filas.map(({ modalidad_de_contratacion, n, valor }) => ({ modalidad_de_contratacion, n, valor }));

test('agrega por código, conserva nombres y cuenta ofertas sin incluir régimen especial', () => {
	const corte = consolidar(fecha, filas, control);
	expect(corte.entidades).toHaveLength(2);
	expect(corte.entidades[0]).toEqual({
		codigo: '11', nit: '99', nombre: 'Clínica Central', otrosNombres: ['Hospital'], contratos: 6,
		directos: 4, conOfertas: 1, pesos: 27, pesosDirectos: 12, mayor: 10,
	});
	expect(corte.entidades[1].directos).toBe(0);
	expect(consolidar(fecha, filas.toReversed(), control)).toEqual(corte);
});

test('busca por alias, acentos, NIT compartido y código sin modificar el corte', () => {
	const { entidades } = consolidar(fecha, filas, control);
	for (const q of ['clinica', 'hospital', '11']) {
		expect(buscarEntidades(entidades, new URLSearchParams({ q })).filas).toEqual([entidades[0]]);
	}
	expect(buscarEntidades(entidades, new URLSearchParams('q=99')).encontrados).toBe(2);
	expect(buscarEntidades(entidades, new URLSearchParams('q=xxx')).filas).toEqual([]);
});

test('rechaza montos incompletos, cambios de modalidad y descuadres por cantidad o valor', () => {
	for (const cambio of [{ n: '2' }, { valor: '10.4002' }, { mayor: '1' }, { valor: null },
		{ nit_entidad: '98' }, { nombre_entidad: ' ' }, { modalidad_de_contratacion: 'Directa nueva' }]) {
		expect(() => consolidar(fecha, [{ ...filas[0], ...cambio }, ...filas.slice(1)], control)).toThrow();
	}
	expect(() => consolidar(fecha, filas.slice(1), control)).toThrow('concilian');
	expect(() => consolidar(fecha, [], [])).toThrow('incompleta');
});

test('el corte cambia a medianoche de Colombia y enero conserva diciembre', () => {
	expect(ultimoMesCompleto(new Date('2027-01-01T04:59:59Z'))).toBe('2026-11-30');
	expect(ultimoMesCompleto(new Date('2027-01-01T05:00:00Z'))).toBe('2026-12-31');
	expect(ultimoMesCompleto(new Date('2028-03-01T05:00:00Z'))).toBe('2028-02-29');
	expect(filtroContratos('2026-12-31')).toContain("fecha_de_firma < '2027-01-01T00:00:00'");
});

test('detalle, control y enlace oficial usan el mismo universo de contratos', async () => {
	const filtros: string[] = [];
	await consultarDirecta(fecha, (async (url: string) => {
		const params = new URL(url).searchParams;
		filtros.push(params.get('$where')!);
		return Response.json(params.get('$group')?.includes('codigo_entidad') ? filas : control);
	}) as typeof fetch);
	expect(filtros).toEqual([filtroContratos(fecha), filtroContratos(fecha)]);
	expect(new URL(fuenteEntidad('11', fecha)).searchParams.get('$where')).toBe(filtros[0] + ' AND codigo_entidad=11');
	await expect(consultarDirecta(fecha, (async () => new Response(null, { status: 503 })) as typeof fetch)).rejects.toThrow('503');
});

test('el corte publicado tiene entidades únicas, proporciones válidas y paginación estable', () => {
	expect(new Set(entidades.map(e => e.codigo)).size).toBe(entidades.length);
	expect(entidades.every(e => e.contratos > 0 && e.conOfertas >= 0 && e.conOfertas <= e.directos &&
		e.directos <= e.contratos && e.pesosDirectos <= e.pesos && e.mayor <= e.pesos)).toBe(true);
	const primera = buscarEntidades(entidades, new URLSearchParams('orden=porcentaje'));
	expect(primera.filas).toHaveLength(25);
	const ultima = buscarEntidades(entidades, new URLSearchParams('pagina=999999'));
	expect(ultima.pagina).toBe(primera.paginas);
	expect(ultima.filas.length).toBeGreaterThan(0);
});
