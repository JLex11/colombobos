import { expect, test } from 'bun:test';
import { datosDepartamento, versionAtlas } from './atlas';
import { indicador, indicadores, mediana, municipios, porDepartamento, similares, type Indicador } from './territorios';

test('cada departamento conserva puestos y referencias del directorio nacional', () => {
	const grupos = porDepartamento.map(d => datosDepartamento(d.id, municipios));
	for (const tipo of Object.keys(indicadores) as Indicador[]) {
		const valores = municipios.map(m => indicador([m],tipo).valor).filter(n => n !== null);
		const centro = mediana(valores);
		for (const {id,ciudades} of grupos) {
			for (const m of ciudades) {
				const valor = indicador([m],tipo).valor;
				const cerca = similares(m);
				expect(m.depto).toBe(id);
				expect(m.vecino.id).toBe(cerca[0].id);
				expect(m.referencias[tipo]).toEqual({
					puesto: valor === null ? null : 1 + valores.filter(n => n > valor).length,
					total: valores.length, centro,
					similar: mediana(cerca.map(o => indicador([o],tipo).valor)),
				});
			}
		}
	}
});

test('un corte actualizado con empates respeta el orden original y los valores nuevos', () => {
	const zonas = municipios.slice(0,30).map((m,i) => ({ ...m, habitantes:100, inversion:i*100 }));
	const grupo = datosDepartamento('05', zonas);
	const m = grupo.ciudades.at(-1)!;
	expect(m.referencias.poblacion.puesto).toBe(1);
	expect(m.referencias.inversion).toEqual({ puesto:1, total:30, centro:14.5, similar:4.5 });
	expect(m.vecino.id).toBe(zonas[0].id);
});

test('la caché distingue cambios de compilación, respaldo y correcciones de KV con igual fecha', async () => {
	const datos = (pagos:number) => new TextEncoder().encode(JSON.stringify({ consulta:'2026-12-22', pagos })).buffer;
	const version = await versionAtlas('a', datos(10));
	expect(await versionAtlas('a', datos(10))).toBe(version);
	expect(await versionAtlas('a', datos(11))).not.toBe(version);
	expect(await versionAtlas('a', null)).not.toBe(version);
	expect(await versionAtlas('b', datos(10))).not.toBe(version);
});
