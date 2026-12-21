import { describe, expect, test } from 'bun:test';
import {
	DATASET_PGN,
	DATASET_SECOP_CONTRATOS,
	fetchSecopContratosCiudad,
	seleccionarUltimoMesPgn,
} from './fuentes';

describe('constantes de datasets oficiales', () => {
	test('apuntan a los IDs reales verificados en datos.gov.co', () => {
		expect(DATASET_PGN).toBe('5phs-yqfw');
		expect(DATASET_SECOP_CONTRATOS).toBe('jbjy-vk9h');
	});
});

describe('seleccionarUltimoMesPgn', () => {
	test('elige el último mes calendario aunque lleguen desordenados y falten Febrero/Marzo', () => {
		const filas = [
			{
				anio: '2026',
				nombremes: 'Noviembre',
				vigencia: 'VigenciaActual',
				apropiacionvigente: '543230000000000',
				compromisos: '473170000000000',
				obligaciones: '426250000000000',
				pagos: '425280000000000',
			},
			{
				anio: '2026',
				nombremes: 'Enero',
				vigencia: 'VigenciaActual',
				apropiacionvigente: '540000000000000',
				compromisos: '90000000000000',
				obligaciones: '40000000000000',
				pagos: '35000000000000',
			},
			{
				anio: '2026',
				nombremes: 'Abril',
				vigencia: 'VigenciaActual',
				apropiacionvigente: '541000000000000',
				compromisos: '180000000000000',
				obligaciones: '120000000000000',
				pagos: '110000000000000',
			},
			{
				anio: '2026',
				nombremes: 'Diciembre',
				vigencia: 'Reservas Presupuestales',
				apropiacionvigente: '0',
				compromisos: '10000000000000',
				obligaciones: '8000000000000',
				pagos: '7000000000000',
			},
		];

		const resumen = seleccionarUltimoMesPgn(filas);
		expect(resumen).not.toBeNull();
		expect(resumen?.nombreMes).toBe('Noviembre');
		expect(resumen?.numeroMes).toBe(11);
		expect(resumen?.fechaCorte).toBe('2026-11-01');
		// No debe sumar Enero + Abril + Noviembre (acumulado YTD)
		expect(resumen?.apropiacionVigenteBillones).toBe(543.23);
		expect(resumen?.compromisosBillones).toBe(473.17);
		expect(resumen?.pagosBillones).toBe(425.28);
		expect(resumen?.filasIncluidas).toBe(1);
		expect(resumen?.pagadoPct).toBeCloseTo(78.3, 1);
	});

	test('suma múltiples sectores dentro del mismo último mes pero no mezcla otros meses', () => {
		const filas = [
			{
				anio: '2026',
				nombremes: 'Mayo',
				vigencia: 'VigenciaActual',
				apropiacionvigente: '100000000000000',
				compromisos: '50000000000000',
				obligaciones: '40000000000000',
				pagos: '30000000000000',
			},
			{
				anio: '2026',
				nombremes: 'Octubre\u00a0',
				vigencia: 'VigenciaActual',
				apropiacionvigente: '300000000000000',
				compromisos: '240000000000000',
				obligaciones: '200000000000000',
				pagos: '190000000000000',
			},
			{
				anio: '2026',
				nombremes: 'Octubre',
				vigencia: 'VigenciaActual',
				apropiacionvigente: '200000000000000',
				compromisos: '160000000000000',
				obligaciones: '150000000000000',
				pagos: '110000000000000',
			},
		];

		const resumen = seleccionarUltimoMesPgn(filas);
		expect(resumen?.nombreMes).toBe('Octubre');
		expect(resumen?.apropiacionVigenteBillones).toBe(500);
		expect(resumen?.pagosBillones).toBe(300);
		expect(resumen?.pagadoPct).toBe(60);
		expect(resumen?.filasIncluidas).toBe(2);
	});

	test('retorna null si no hay filas de VigenciaActual', () => {
		const resumen = seleccionarUltimoMesPgn([
			{
				anio: '2026',
				nombremes: 'Noviembre',
				vigencia: 'Cuentas por Pagar',
				apropiacionvigente: '0',
				pagos: '5000000000000',
			},
		]);
		expect(resumen).toBeNull();
	});
});

describe('fetchSecopContratosCiudad', () => {
	test('consulta SODA2 con X-App-Token opcional y normaliza contratos', async () => {
		let capturedUrl = '';
		let capturedHeaders: Record<string, string> = {};

		const mockFetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
			capturedUrl = String(input);
			capturedHeaders = (init?.headers ?? {}) as Record<string, string>;
			return new Response(
				JSON.stringify([
					{
						id_contrato: 'CO1.PCCNTR.123',
						nombre_entidad: 'ALCALDIA DE MEDELLIN//',
						ciudad: 'Medellín',
						departamento: 'Antioquia',
						objeto_del_contrato: 'Rehabilitación de vía urbana',
						proveedor_adjudicado: 'Consorcio Norte',
						estado_contrato: 'en ejecución',
						tipo_de_contrato: 'Obra',
						modalidad_de_contratacion: 'Licitación pública',
						valor_del_contrato: '12800000000',
						valor_pagado: '0',
						dias_adicionados: '90',
						fecha_de_firma: '2026-02-11T12:00:00.000',
						urlproceso: { url: 'https://community.secop.gov.co/test' },
					},
					{
						// Fila inválida sin id_contrato debe ser ignorada sin romper la lista
						nombre_entidad: 'ENTIDAD ROTA',
					},
				]),
				{ status: 200, headers: { 'Content-Type': 'application/json' } },
			);
		}) as unknown as typeof fetch;

		const contratos = await fetchSecopContratosCiudad('Medellín', {
			limit: 5,
			appToken: 'token-demo',
			fetchFn: mockFetch,
		});

		expect(capturedUrl).toContain(DATASET_SECOP_CONTRATOS);
		expect(capturedUrl).toContain('MEDELL');
		expect(capturedUrl).toContain('%24limit=5');
		expect(capturedHeaders['X-App-Token']).toBe('token-demo');

		expect(contratos).toHaveLength(1);
		expect(contratos[0]?.idContrato).toBe('CO1.PCCNTR.123');
		expect(contratos[0]?.entidad).toBe('ALCALDIA DE MEDELLIN');
		expect(contratos[0]?.estado).toBe('En ejecución');
		expect(contratos[0]?.valorContrato).toBe(12_800_000_000);
		expect(contratos[0]?.valorPagado).toBe(0);
		expect(contratos[0]?.diasAdicionados).toBe(90);
		expect(contratos[0]?.urlProceso).toBe('https://community.secop.gov.co/test');
	});

	test('no envía header X-App-Token cuando no se proporciona', async () => {
		let capturedHeaders: Record<string, string> = {};
		const mockFetch = (async (_input: RequestInfo | URL, init?: RequestInit) => {
			capturedHeaders = (init?.headers ?? {}) as Record<string, string>;
			return new Response(JSON.stringify([]), { status: 200 });
		}) as unknown as typeof fetch;

		const contratos = await fetchSecopContratosCiudad('Bogotá', { fetchFn: mockFetch });
		expect(contratos).toEqual([]);
		expect('X-App-Token' in capturedHeaders).toBe(false);
	});
});
