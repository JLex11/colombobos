import { expect, test } from 'bun:test';
import { contratos } from './motor';
import { regionales } from './regiones';
import { clasificar, debate, prepararDebate, seleccionarNoticias, recientes } from './debate';
import { portada, anioDe } from './archivo';
import { leerRespaldo } from '../../../scripts/hallazgos';
import indice from '../../data/hallazgos/portada.json';
import revisadas from '../../data/debate.json';
import directa from '../../data/directa.json';
import { regiones } from '../territorios';

test('cada mapa agrega bases comparables y omite Bogotá y los datos en revisión', () => {
	const zonas = structuredClone(regiones.slice(0,3));
	const ciudad = zonas[0].ciudades[0];
	ciudad.habitantes = null;
	ciudad.inversion = 10;
	ciudad.pagos = 12;
	zonas[1].ciudades = [{ ...ciudad, id:'86757', inversion: 30e12, habitantes: 10 }];
	const mapas = regionales(zonas);
	for (const h of mapas) {
		const g = h.grafico;
		if (g.tipo !== 'mapa') throw Error('Se esperaba un mapa');
		if (g.indicador === 'propios') continue;
		expect(g.filas.some(f => f.id === zonas[1].id)).toBeFalse();
		expect(g.filas.find(f => f.id === zonas[0].id)!.cobertura).toBeLessThan(zonas[0].ciudades.length);
	}
	expect(mapas.length).toBe(3);
	expect(regionales([])).toEqual([]);
});

test('los rangos de contratos tienen límites disjuntos y excluyen muestras pequeñas', () => {
	const entidades = [0,25,50,75,100,98].map((directos,i) => ({
		...directa.entidades[0], codigo:String(i), contratos:i === 5 ? 99 : 100, directos, conOfertas:0,
	}));
	const datos = { entidades, fechaCorte: '2026-11-30' };
	const g = contratos(datos).find(h => h.id === 'directa-distribucion')!.grafico;
	if (g.tipo !== 'ranking') throw Error('Se esperaba una distribución');
	expect(g.filas.map(f => f.valor)).toEqual([40,20,20,20]);
	entidades[0].conOfertas = 1;
	expect(contratos(datos).some(h => h.id === 'directa-ofertas')).toBeFalse();
	entidades[0].directos = 101;
	expect(contratos(datos)).toEqual([]);
});

const ahora = new Date('2026-12-22T15:00:00Z');
const item = '<item><title>El déficit llegaría al 7,2% - Diario</title><pubDate>2026-12-21</pubDate><link>https://news.google.com/rss/articles/abc</link></item>';
const rss = (items: string) => '<rss><channel>' + items + '</channel></rss>';
const noticias = seleccionarNoticias(rss(item),[],ahora);

test('RSS rechaza fechas faltantes, futuras o viejas, titulares repetidos y enlaces ajenos', () => {
	expect(() => seleccionarNoticias('error',[],ahora)).toThrow();
	expect(seleccionarNoticias(rss(item + item),[],ahora)).toHaveLength(1);
	for (const cambio of ['', '2026-11-01','2026-12-23'])
		expect(seleccionarNoticias(rss(item.replace('2026-12-21',cambio)),[],ahora)).toHaveLength(0);
	expect(seleccionarNoticias(rss(item.replace('news.google.com','otro.example')),[],ahora)).toHaveLength(0);
});

test('la IA no puede inventar medios, porcentajes ni referencias ni repetir una afirmación', async () => {
	const ok = { indice:1, porcentaje:'7,2%', indicador:'deficit', fuente:'Inventada', enlace:'https://otro.example' };
	const candidatos = [ {...ok, indice:0}, {...ok, indice:7}, {...ok, porcentaje:'2%'}, {...ok, indicador:'otro'} ];
	const base = portada.parse(indice);
	expect(prepararDebate(noticias,candidatos,base)).toHaveLength(0);
	const extraidas = await clasificar(noticias, { async run() { return {response:JSON.stringify([...candidatos,ok,ok])}; } });
	const seleccion = prepararDebate(noticias,extraidas,base);
	expect(seleccion).toHaveLength(1);
	expect(seleccion[0].fuente).toBe('Diario');
	expect(seleccion[0].enlace).toBe(noticias[0].enlace);
	expect(seleccion[0].hallazgo).toBe(base.historias.find(h=>h.id === 'deficit')?.slug ?? null);
	expect(seleccionarNoticias(rss(item),seleccion,ahora)).toEqual([]);
	expect(recientes(seleccion,ahora)).toHaveLength(1);
	expect(recientes(seleccion,new Date('2027-02-01'))).toHaveLength(0);
	await expect(clasificar(noticias,{ async run(){ return 'sin JSON'; } })).rejects.toThrow();
});

test('las categorías de prensa solo se convierten en tarifas con contexto y se conserva el porcentaje original', () => {
	const lote = [
		'Las nóminas cambian con salud al 6,5%',
		'La reforma elevaría al 6,5 % los aportes a salud',
		'Estos equipos pagarán IVA del 19%',
		'Reforma tributaria con IVA del 19% para paneles',
	].map((titulo,i) => ({ ...noticias[0], titulo, enlace: noticias[0].enlace + i }));
	const filas = ['salud','aportes a salud','IVA','IVA'].map((indicador,i) => ({
		indicador, indice: String(i+1), porcentaje: i < 2 ? '6,5%' : '19%',
	}));
	const base = portada.parse(indice);
	const resultados: string[] = [];
	const propuestas = prepararDebate(lote,filas,base,(_,estado) => resultados.push(estado));
	expect(propuestas.map(p => p.porcentaje)).toEqual(['6,5%','6,5 %','19%']);
	expect(propuestas.every(p => p.hallazgo === null)).toBeTrue();
	expect(propuestas[1].lectura).toContain('aporte a salud');
	expect(propuestas[2].lectura).toContain('IVA');
	expect(resultados[3]).toContain('Cupo');
	expect(prepararDebate(lote,[filas[3]],base)[0].titulo).toBe(lote[3].titulo);
	for (const titulo of ['El presupuesto de salud crece 6,5%', 'Las nóminas cambian con salud al −6,5%', 'Los aportes a salud suben al 7%'])
		expect(prepararDebate([{...lote[0],titulo}],[filas[0]],base)).toEqual([]);
	expect(prepararDebate([{...lote[0],titulo:'El recaudo de IVA crece 19%'}],[{...filas[2],indice:1}],base)).toEqual([]);
});

test('cada enlace editorial corresponde a una publicación archivada', async () => {
	const { cortes } = await leerRespaldo();
	for (const n of debate.parse(revisadas)) {
		if (n.hallazgo) expect(cortes[anioDe(n.hallazgo)!].historias.some(h=>h.slug === n.hallazgo)).toBeTrue();
	}
});
