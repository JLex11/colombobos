import { expect, test } from 'bun:test';
import { indicador, mediana, municipios, porCodigo, porDepartamento, resumenAtlas, similares } from './territorios';
import colombia from '../data/colombia.json';

test('directorio, polígonos y series se enlazan por DIVIPOLA', async () => {
	expect(municipios.length).toBe(1104);
	expect(porCodigo.size).toBe(municipios.length);
	expect(Object.keys(colombia).sort()).toEqual(porDepartamento.map(d => d.id));
	for (const d of porDepartamento) {
		const mapa = await Bun.file('public/territorios/'+d.id+'.json').json();
		const fichas = await Bun.file('src/data/territorios/serie-'+d.id+'.json').json();
		for (const m of d.ciudades) {
			expect(m.id).toMatch(/^\d{5}$/);
			expect(fichas[m.id].proyectos.length).toBeLessThanOrEqual(3);
			if (m.id !== '27493') expect(mapa[m.id][0]).toStartWith('M');
		}
	}
});

test('el resumen nacional respeta el corte recibido y calcula con las bases disponibles', () => {
	const a = { ...porCodigo.get('41001')!, inversion: 100, pagos: 80, habitantes: 10, propios: null };
	const b = { ...porCodigo.get('41006')!, inversion: 300, pagos: 0, habitantes: 90, propios: 1, ingresos: 4 };
	const huila = resumenAtlas([b, a]).find(d => d.id === '41');
	expect(huila).toMatchObject({
		total: 2,
		inversion: { valor: 4, cobertura: 2 },
		pago: { valor: 20, cobertura: 2 },
		propios: { valor: 25, cobertura: 1 },
		poblacion: { valor: 100, cobertura: 2 },
	});
});

test('proporciones ponderadas, ceros y datos no comparables', () => {
	const a = {...municipios[0], inversion:100, pagos:90, habitantes:10};
	const b = {...a, inversion:300, pagos:0, habitantes:90};
	expect(indicador([a,b],'inversion').valor).toBe(4);
	expect(indicador([a,b,{...a,pagos:101},{...a,pagos:null}],'pago')).toEqual({valor:22.5,cobertura:2});
	expect(indicador([{...a,habitantes:0}],'inversion').valor).toBeNull();
	expect(indicador([porCodigo.get('86757')!],'inversion').valor).toBeNull();
	expect(indicador([porCodigo.get('88001')!],'propios').valor).toBeNull();
	expect(mediana([null,4,0])).toBe(2);
	expect(mediana([null])).toBeNull();
	expect(similares(a).some(m => m.id === a.id)).toBe(false);
});
