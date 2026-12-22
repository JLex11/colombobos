import { describe, expect, test } from 'bun:test';
import {
	formatBillones,
	formatCOP,
	formatFechaCorte,
	formatPorcentaje,
	formatPP,
	formatPresupuesto,
} from './format';

describe('formatCOP', () => {
	test('distingue millones, pesos, redondeo y puntos porcentuales', () => {
		expect(formatPresupuesto(142_800_000_000)).toBe('$142.800 millones');
		expect(formatPresupuesto(1_000_000)).toBe('$1 millón');
		expect(formatPresupuesto(1_020_000)).toBe('≈ $1 millón');
		expect(formatPresupuesto(1_234_567)).toBe('≈ $1,2 millones');
		expect(formatPresupuesto(9000)).toBe('$9.000');
		expect(formatPP(-1, { completo: true })).toBe('−1,0 punto porcentual');
		expect(formatPP(4.2, { completo: true })).toBe('+4,2 puntos porcentuales');
	});
	test('formatea pesos completos con puntos de miles', () => {
		expect(formatCOP(5_500_000, { sufijo: '/mes' })).toBe('$5.500.000/mes');
		expect(formatCOP(1_840_000)).toBe('$1.840.000');
		expect(formatCOP(48_000)).toBe('$48.000');
	});

	test('formatea compacto en millones y miles', () => {
		expect(formatCOP(4_000_000, { compacto: true })).toBe('$4M');
		expect(formatCOP(4_204_000, { compacto: true })).toBe('$4,2M');
		expect(formatCOP(48_000, { compacto: true })).toBe('$48k');
		expect(formatCOP(-85_000, { compacto: true, sufijo: '/mes' })).toBe('−$85k/mes');
	});

	test('maneja signo positivo opcional y no finitos', () => {
		expect(formatCOP(42_000, { conSigno: true })).toBe('+$42.000');
		expect(formatCOP(Number.NaN)).toBe('—');
	});
});

describe('formatBillones', () => {
	test('formatea largo y corto con coma decimal', () => {
		expect(formatBillones(264.5)).toBe('$264,5 billones');
		expect(formatBillones(275.5, { corto: true })).toBe('$275,5 B');
		expect(formatBillones(11, { corto: true })).toBe('$11,0 B');
	});
});

describe('formatPorcentaje y formatPP', () => {
	test('usa signo menos tipográfico y coma decimal', () => {
		expect(formatPorcentaje(-5.1)).toBe('−5,1%');
		expect(formatPorcentaje(8.4, { conSigno: true })).toBe('+8,4%');
		expect(formatPorcentaje(68.2)).toBe('68,2%');
		expect(formatPP(4.2)).toBe('+4,2 pp');
		expect(formatPP(-7.2)).toBe('−7,2 pp');
	});
});

describe('formatFechaCorte', () => {
	test('convierte ISO YYYY-MM-DD a mes corto colombiano', () => {
		expect(formatFechaCorte('2026-12-01')).toBe('Dic 2026');
		expect(formatFechaCorte('2026-11-30')).toBe('Nov 2026');
		expect(formatFechaCorte('invalida')).toBe('invalida');
	});
});
