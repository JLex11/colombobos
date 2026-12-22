import { describe, expect, test } from 'bun:test';
import {
	aPlataDeHoy,
	calcularEjecucionPGN,
	calcularModoCasa,
	ejemploRetencion, impuestoBebida2026,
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

	test('95 UVT de 2026 en pesos', () => {
		expect(uvtAPesos(95)).toBe(4_975_530);
		expect(ejemploRetencion(4_975_530).retencion).toBe(0);
		expect(ejemploRetencion(5_500_000)).toEqual({ excedente: 524470, fijo:0, tarifa:19, retencion:99649 });
		expect(ejemploRetencion(150*52374).tarifa).toBe(19);
		expect(ejemploRetencion(150*52374+1).retencion).toBe(523740);
		expect(ejemploRetencion(8_000_000).retencion).toBe(564032);
		expect(()=>ejemploRetencion(361*52374)).toThrow();
		expect(()=>ejemploRetencion(NaN)).toThrow();
	});

	test('la tarifa por 100 ml cambia al alcanzar 5 y 9 gramos',()=>{
		expect(impuestoBebida2026(400,4.99).impuesto).toBe(0);
		expect(impuestoBebida2026(400,5).impuesto).toBe(160);
		expect(impuestoBebida2026(600,8.99).impuesto).toBe(240);
		expect(impuestoBebida2026(1500,9).impuesto).toBe(1020);
		expect(()=>impuestoBebida2026(-1,0)).toThrow();
	});

	test('el hogar conserva la relación de gastos a ingresos del país', () => {
		const base = { ingresosPctPib: 16.2, gastosPctPib: 21.3 };
		const res = calcularModoCasa(4_000_000, base);
		expect(res.ingreso).toBe(4_000_000);
		expect(res.deficitMensual).toBe(1_259_259);
		expect(res.gasto).toBe(5_259_259);
		expect(res.deficitPct).toBeCloseTo(31.48148);
		expect(() => calcularModoCasa(10, { ...base, ingresosPctPib: 0 })).toThrow();
		expect(res.notaLimite.length).toBeGreaterThan(20);
		expect(() => calcularModoCasa(0, base)).toThrow();
	});

	test('calcularEjecucionPGN calcula comprometido, pagado y rezago', () => {
		const res = calcularEjecucionPGN(100, 81, 68.2);
		expect(res.pctComprometido).toBe(81);
		expect(res.pctPagado).toBe(68.2);
		expect(res.pctRezago).toBe(31.8);
		expect(() => calcularEjecucionPGN(0, 0, 0)).toThrow();
	});
});
