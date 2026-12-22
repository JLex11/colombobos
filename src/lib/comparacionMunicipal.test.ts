import { expect, test } from 'bun:test';
import { comparacionMunicipal } from './comparacionMunicipal';
import { municipios } from './territorios';

function comparar(query:string) {
	return comparacionMunicipal(new URLSearchParams(query),municipios);
}

test('la URL social identifica la pareja y el indicador y descarta parámetros ajenos', () => {
	const par = comparar('municipio=05001&con=66001&indicador=poblacion&extra=1')!;
	expect(par.consulta).toBe('municipio=05001&con=66001&indicador=poblacion');
	expect(par.titulo).toContain('Medellín y Pereira · Población');
	expect(par.descripcion).toContain(par.primero.cifra);
	expect(par.descripcion).toContain(par.segundo.cifra);
	expect(comparar('municipio=05001&con=66001')?.tipo).toBe('inversion');
	expect(comparar('municipio=05001&con=66001&indicador=constructor')?.tipo).toBe('inversion');
});

test('no hay vista previa para selecciones inválidas o incompletas', () => {
	for (const query of ['','municipio=05001','municipio=05001&con=05001','municipio=00000&con=66001']) {
		expect(comparar(query)).toBeUndefined();
	}
});
