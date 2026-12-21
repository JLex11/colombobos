import { describe, expect, test } from 'bun:test';
import {
	aPlataDeHoy,
	calcularEjecucionPGN,
	calcularModoCasa,
	perCapita,
	porcentajeDelPIB,
	uvtAPesos,
	variacionRealPct,
} from './calculo';

describe('calculo', () => {
	test('variacionRealPct aplica fórmula de Fisher', () => {
		// (1.084 / 1.0711 - 1) * 100 ≈ 1.2%
		const real = variacionRealPct(8.4, 7.11);
		expect(real).toBeCloseTo(1.2, 1);
		expect(() => variacionRealPct(5, -100)).toThrow();
	});

	test('aPlataDeHoy ajusta por índices IPC', () => {
		expect(aPlataDeHoy(100, 100, 150)).toBeCloseTo(150, 5);
		expect(() => aPlataDeHoy(100, 0, 150)).toThrow();
	});

	test('porcentajeDelPIB y perCapita validan divisores', () => {
		expect(porcentajeDelPIB(58.4, 100)).toBeCloseTo(58.4, 5);
		expect(perCapita(18_400_000, 10)).toBe(1_840_000);
		expect(() => porcentajeDelPIB(10, 0)).toThrow();
		expect(() => perCapita(10, -1)).toThrow();
	});

	test('uvtAPesos reproduce 95 UVT ≈ $4,9M en 2026', () => {
		expect(uvtAPesos(95)).toBeCloseTo(4_900_005, 0);
	});

	test('calcularModoCasa para $4M produce gasto ~$4,2M y nota de límite', () => {
		const res = calcularModoCasa(4_000_000);
		expect(res.ingreso).toBe(4_000_000);
		expect(res.deficitMensual).toBe(204_000);
		expect(res.gasto).toBe(4_204_000);
		expect(res.notaLimite.length).toBeGreaterThan(20);
		expect(() => calcularModoCasa(0)).toThrow();
	});

	test('calcularEjecucionPGN calcula comprometido, pagado y rezago', () => {
		const res = calcularEjecucionPGN(100, 81, 68.2);
		expect(res.pctComprometido).toBe(81);
		expect(res.pctPagado).toBe(68.2);
		expect(res.pctRezago).toBe(31.8);
		expect(() => calcularEjecucionPGN(0, 0, 0)).toThrow();
	});
});
