import { describe, expect, test } from 'bun:test';
import { CRON_TTL_SECONDS, ejecutarSincronizacionCron } from './cron';
import type { KvStoreLike } from './kv';
import type { ContratoSecop, MacroSnapshot } from './schemas';

function crearKvMock() {
	const store = new Map<string, { value: string; ttl?: number }>();
	const kv: KvStoreLike = {
		async get(key, _type) {
			const entry = store.get(key);
			return entry ? JSON.parse(entry.value) : null;
		},
		async put(key, value, options) {
			store.set(key, { value, ttl: options?.expirationTtl });
		},
	};
	return { kv, store };
}

describe('ejecutarSincronizacionCron', () => {
	test('degrada limpiamente cuando no existe DATA_KV', async () => {
		const res = await ejecutarSincronizacionCron({});
		expect(res.ok).toBe(false);
		expect(res.pgnActualizado).toBe(false);
		expect(res.ciudadesActualizadas).toHaveLength(0);
		expect(res.errores[0]).toContain('DATA_KV');
	});

	test('escribe macro:latest, secop:<slug> y secop:latest con TTL 24h', async () => {
		const { kv, store } = crearKvMock();
		const fetchMock: typeof fetch = async (input) => {
			const url = String(input);
			if (url.includes('5phs-yqfw')) {
				return new Response(
					JSON.stringify([
						{
							anio: '2026',
							nombremes: 'Noviembre',
							vigencia: 'VigenciaActual',
							apropiacionvigente: '543234000000000',
							compromisos: '473172000000000',
							obligaciones: '426253000000000',
							pagos: '425276000000000',
						},
					]),
					{ status: 200 },
				);
			}
			return new Response(
				JSON.stringify([
					{
						id_contrato: url.includes('MEDELL') ? 'CO1.MED.1' : 'CO1.BOG.1',
						nombre_entidad: 'Entidad Demo',
						ciudad: url.includes('MEDELL') ? 'Medellín' : 'Bogotá',
						departamento: url.includes('MEDELL') ? 'Antioquia' : 'Bogotá D.C.',
						objeto_del_contrato: 'Obra vial',
						proveedor_adjudicado: 'Proveedor Demo',
						estado_contrato: 'En ejecución',
						tipo_de_contrato: 'Obra',
						modalidad_de_contratacion: 'Licitación pública',
						valor_del_contrato: '15000000000',
						valor_pagado: '0',
						dias_adicionados: '30',
						fecha_de_firma: '2026-10-01T00:00:00.000',
						urlproceso: { url: 'https://community.secop.gov.co/demo' },
					},
				]),
				{ status: 200 },
			);
		};

		const res = await ejecutarSincronizacionCron(
			{ DATA_KV: kv, SOCRATA_APP_TOKEN: 'token-demo' },
			{
				fetchFn: fetchMock,
				ciudades: [
					{ slug: 'medellin', nombre: 'Medellín' },
					{ slug: 'bogota', nombre: 'Bogotá' },
				],
			},
		);

		expect(res.ok).toBe(true);
		expect(res.pgnActualizado).toBe(true);
		expect(res.ciudadesActualizadas).toEqual(['medellin', 'bogota']);
		expect(res.errores).toHaveLength(0);

		const macroGuardado = JSON.parse(store.get('macro:latest')!.value) as MacroSnapshot;
		expect(store.get('macro:latest')!.ttl).toBe(CRON_TTL_SECONDS);
		expect(macroGuardado.ejecucionPGN.pagadoPct).toBeCloseTo(78.3, 1);
		expect(macroGuardado.ejecucionPGN.fechaCorte).toBe('2026-11-01');

		const med = JSON.parse(store.get('secop:medellin')!.value) as ContratoSecop[];
		expect(med).toHaveLength(1);
		expect(med[0]?.diasAdicionados).toBe(30);
		expect(store.has('secop:latest')).toBe(true);
	});

	test('tolera fallo parcial de una ciudad sin abortar las demás', async () => {
		const { kv, store } = crearKvMock();
		const fetchMock: typeof fetch = async (input) => {
			const url = String(input);
			if (url.includes('5phs-yqfw')) {
				return new Response('Error upstream', { status: 503 });
			}
			if (url.includes('CALI')) {
				return new Response('Timeout', { status: 504 });
			}
			return new Response(
				JSON.stringify([
					{
						id_contrato: 'CO1.MED.2',
						nombre_entidad: 'Alcaldía de Medellín',
						ciudad: 'Medellín',
						departamento: 'Antioquia',
						objeto_del_contrato: 'Colegio público',
						proveedor_adjudicado: 'Unión Temporal',
						estado_contrato: 'Modificado',
						tipo_de_contrato: 'Obra',
						modalidad_de_contratacion: 'Licitación pública',
						valor_del_contrato: '8000000000',
						valor_pagado: '2000000000',
						dias_adicionados: '0',
						fecha_de_firma: '2026-09-10T00:00:00.000',
						urlproceso: { url: 'https://community.secop.gov.co/med2' },
					},
				]),
				{ status: 200 },
			);
		};

		const res = await ejecutarSincronizacionCron(
			{ DATA_KV: kv },
			{
				fetchFn: fetchMock,
				ciudades: [
					{ slug: 'medellin', nombre: 'Medellín' },
					{ slug: 'cali', nombre: 'Cali' },
				],
			},
		);

		expect(res.ok).toBe(true);
		expect(res.pgnActualizado).toBe(false);
		expect(res.ciudadesActualizadas).toEqual(['medellin']);
		expect(res.errores.length).toBeGreaterThanOrEqual(2);
		expect(store.has('secop:medellin')).toBe(true);
		expect(store.has('secop:cali')).toBe(false);
	});
});
