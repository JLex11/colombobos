import { expect, test } from 'bun:test';
import { origenPublico } from '../site.mjs';

test('dominio público por defecto y cambio de dominio sin barra duplicada', () => {
	expect(origenPublico()).toBe('https://colombobos.anime-api.workers.dev');
	expect(origenPublico('https://ejemplo.test/')).toBe('https://ejemplo.test');
});

test('rechaza valores que romperían las URLs públicas', () => {
	for (const valor of ['ejemplo.test', 'http://ejemplo.test', 'https://ejemplo.test/subruta',
		'https://ejemplo.test/?dato=1', 'https://ejemplo.test/#inicio', 'https://persona@ejemplo.test']) {
		expect(() => origenPublico(valor)).toThrow();
	}
});
