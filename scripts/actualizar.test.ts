import { expect, test } from 'bun:test';
import { respaldo } from '../src/lib/cifras';
import secop from '../src/data/secop.json';
import { archivosNacionales } from './actualizar';

function lotes() {
	const store = new Map<string, unknown>([['cifras:v2', respaldo]]);
	for (const [slug, lote] of Object.entries(secop)) {
		store.set('secop:v2:' + slug, {
			consulta: '2099-01-01T09:47:00Z',
			contratos: [...lote.contratos, lote.contratos[0]],
		});
	}
	return store;
}

test('la fecha de consulta y los contratos fuera de los cinco primeros no generan cambios', () => {
	expect(archivosNacionales(lotes()).size).toBe(0);
});

test('solo cambia la fecha de la ciudad con contratos diferentes', () => {
	const store = lotes();
	const contratos = structuredClone(secop.cali.contratos);
	contratos[0].valorPagado += 1;
	store.set('secop:v2:cali', { consulta: '2099-01-01T09:47:00Z', contratos });
	const archivos = archivosNacionales(store);
	expect([...archivos.keys()]).toEqual(['src/data/secop.json']);
	const copia = JSON.parse(archivos.get('src/data/secop.json')!);
	expect(copia.cali).toEqual({ consulta: '2099-01-01', contratos });
	expect(copia.bogota).toEqual(secop.bogota);
});

test('conserva revisiones del mismo mes y el detalle sectorial del PGN', () => {
	const store = lotes();
	const pgn = { ...respaldo.pgn, inicial: respaldo.pgn.inicial + 1 };
	const dian = structuredClone(respaldo.dian);
	dian.pesos++;
	dian.detalle!.impuestos[0].pesos++;
	dian.detalle!.seccionales[0].pesos++;
	dian.detalle!.seccionales[0].porImpuesto[0]++;
	const referencia = { ...respaldo.referencia, ipc: respaldo.referencia.ipc + 0.01 };
	store.set('cifras:v2', { pgn, comparable: pgn, dian, referencia });
	const archivos = archivosNacionales(store);
	expect(archivos.size).toBe(3);
	for (const [nombre, valor] of Object.entries({ pgn, dian, referencias: referencia })) {
		expect(JSON.parse(archivos.get('src/data/' + nombre + '.json')!)).toEqual(valor);
	}
});

test('un lote parcial o un IPC rezagado impiden generar el conjunto de respaldos', () => {
	const store = lotes();
	store.delete('secop:v2:cali');
	expect(() => archivosNacionales(store)).toThrow('cali');
	store.set('secop:v2:cali', { ...secop.cali, contratos: secop.cali.contratos.slice(0, 4) });
	expect(() => archivosNacionales(store)).toThrow('cali');
	const fecha = '2020-01-31';
	store.set('cifras:v2', {
		...respaldo, comparable: { ...respaldo.pgn, fecha }, referencia: { ...respaldo.referencia, fecha },
	});
	expect(() => archivosNacionales(store)).toThrow('IPC');
});
