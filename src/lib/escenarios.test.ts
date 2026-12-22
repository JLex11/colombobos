import { expect, test } from 'bun:test';
import { calcularEscenario } from './escenarios';

test('multiplica el cambio por pasaje por los viajes del mes', () => {
	expect(calcularEscenario('transporte', 3200, 44, 200)).toEqual({
		base: 140800, adicional: 8800, total: 149600, anual: 105600,
	});
});

test('aplica el porcentaje a las compras seleccionadas y redondea al peso', () => {
	expect(calcularEscenario('mercado', 25000, 4, 5).adicional).toBe(5000);
	expect(calcularEscenario('mercado', 125, 1, 2).adicional).toBe(3);
});

test('sin traslado o sin consumo no hay gasto extra', () => {
	expect(calcularEscenario('energia', 900, 150, 0).total).toBe(135000);
	expect(calcularEscenario('combustible', 16000, 0, 300).anual).toBe(0);
	expect(calcularEscenario('energia', 900, 150, 20).adicional).toBe(3000);
});
