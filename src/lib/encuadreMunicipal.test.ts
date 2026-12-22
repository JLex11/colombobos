import { expect, test } from 'bun:test';
import { capa, encuadrar, proyectar } from './encuadreMunicipal';
import antioquia from '../../public/territorios/05.json';
import risaralda from '../../public/territorios/66.json';
import islas from '../../public/territorios/88.json';

function punto([,x,y]:(string|number)[]) {
	return { x:Number(x), y:Number(y) };
}

test('Pereira queda al sur de Medellín en el plano de Antioquia y la conversión es reversible', () => {
	const pereira = punto(risaralda['66001']);
	const local = proyectar(capa('05','66'), pereira);
	expect(local.y).toBeGreaterThan(punto(antioquia['05001']).y);
	const vuelta = proyectar(capa('66','05'), local);
	expect(vuelta.x).toBeCloseTo(pereira.x);
	expect(vuelta.y).toBeCloseTo(pereira.y);
});

test('el encuadre reserva espacio para los rótulos y el detalle centra cada municipio', () => {
	const a = punto(antioquia['05001']);
	for (const [id, municipio] of [
		['05', antioquia['05088']], ['66', risaralda['66001']], ['88', islas['88001']]
	] as const) {
		const region = capa('05',id);
		const b = proyectar(region,punto(municipio));
		const general = encuadrar(a,b,-1,region);
		for (const [i,p] of [a,b].entries()) {
			const { x,y } = proyectar(general,p);
			expect(Math.abs(x-240)).toBeLessThanOrEqual(160.001);
			expect(Math.abs(y-215)).toBeLessThanOrEqual(125.001);
			const detalle = encuadrar(a,b,i,region);
			expect(detalle.escala).toBeGreaterThan(general.escala);
			expect(proyectar(detalle,p).x).toBeCloseTo(240);
			expect(proyectar(detalle,p).y).toBeCloseTo(215);
		}
	}
});
