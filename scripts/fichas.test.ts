import { expect, test } from 'bun:test';
import { municipios, porDepartamento, rutaFicha } from '../src/lib/territorios';
import type { CorteMunicipal } from '../src/lib/corteMunicipal';
import { archivosFichas } from './fichas';

test('las rutas municipales son únicas y conservan el departamento', () => {
	const rutas = municipios.map(rutaFicha);
	expect(new Set(rutas).size).toBe(1104);
	expect(rutas).toContain('/tu-ciudad/antioquia/medellin/');
	for (const ruta of rutas) expect(ruta).toMatch(/^\/tu-ciudad\/[a-z0-9-]+\/[a-z0-9-]+\/$/);
});

test('solo una modificación de contenido regenera las fichas', async () => {
	const corte: CorteMunicipal = { zonas: structuredClone(municipios), consulta: new Date().toISOString(), detalles: {} };
	for (const { id } of porDepartamento) {
		Object.assign(corte.detalles, await Bun.file('src/data/territorios/serie-' + id + '.json').json());
	}
	expect((await archivosFichas(corte)).size).toBe(0);
	corte.detalles['05001'].serie[2025]++;
	const cambios = await archivosFichas(corte);
	expect([...cambios.keys()]).toEqual(['src/data/territorios/serie-05.json', 'src/data/fechas-fichas.json']);
	expect(JSON.parse(cambios.get('src/data/fechas-fichas.json')!).cambios['05001']).toBe(corte.consulta.slice(0, 10));
	corte.zonas[0].habitantes!++;
	expect((await archivosFichas(corte)).has('src/data/territorios.json')).toBe(true);
	delete corte.detalles['05001'];
	await expect(archivosFichas(corte)).rejects.toThrow('Ficha municipal inválida');
});
