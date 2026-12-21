import { describe, expect, test } from 'bun:test';
import { easeOutCubic, formatearCountUp, interpolarNumero } from './countup';

describe('countup', () => {
	test('easeOutCubic acota a [0, 1] y frena suave al final', () => {
		expect(easeOutCubic(-1)).toBe(0);
		expect(easeOutCubic(0)).toBe(0);
		expect(easeOutCubic(0.5)).toBeCloseTo(0.875, 5);
		expect(easeOutCubic(1)).toBe(1);
		expect(easeOutCubic(2)).toBe(1);
	});

	test('interpolarNumero recorre desde hasta objetivo con easeOutCubic', () => {
		expect(interpolarNumero(0, 100, 0)).toBe(0);
		expect(interpolarNumero(0, 100, 0.5)).toBeCloseTo(87.5, 5);
		expect(interpolarNumero(20, 60, 1)).toBe(60);
	});

	test('formatearCountUp respeta formato colombiano y signo menos tipográfico', () => {
		expect(formatearCountUp(-5.1, { decimales: 1, sufijo: '%' })).toBe('−5,1%');
		expect(formatearCountUp(264.5, { decimales: 1, prefijo: '$', sufijo: ' billones' })).toBe(
			'$264,5 billones',
		);
		expect(formatearCountUp(1_840_000, { prefijo: '$' })).toBe('$1.840.000');
		expect(formatearCountUp(8.4, { decimales: 1, conSigno: true, sufijo: '%' })).toBe('+8,4%');
		expect(formatearCountUp(-0.001, { decimales: 1, sufijo: '%' })).toBe('0,0%');
		expect(formatearCountUp(0, { prefijo: '$' })).toBe('$0');
		expect(formatearCountUp(Number.NaN)).toBe('—');
	});
});
