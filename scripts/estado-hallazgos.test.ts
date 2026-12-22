import { expect, test } from 'bun:test';
import { archivar, combinarAnio, clavePortada } from '../src/lib/hallazgos/archivo';
import { detectar } from '../src/lib/hallazgos/motor';
import { respaldo } from '../src/lib/cifras';
import { seleccionar } from '../src/lib/hallazgos/seleccion';
import { leerAprobadas, prepararDebate, seleccionarNoticias } from '../src/lib/hallazgos/debate';
import { regionales } from '../src/lib/hallazgos/regiones';
import { regiones } from '../src/lib/territorios';
import { publicarArchivo } from './hallazgos';
import { revisarCortes, revisarPasos } from './estado-hallazgos';

const datos = detectar(respaldo);
const [x,y] = datos;
const corte = (fechaCorte: string) => ({ ...x, fuentes: [{ ...x.fuentes[0], fechaCorte }] });
const fecha = '2099-12-01';
const a = archivar([corte('2099-10-31'),y], fecha);
const b = archivar([{...corte('2099-10-31'), resumen:'Corrección'},y], fecha,a);

test('un hallazgo retirado no puede volver con un corte anterior, incluso de otro año', () => {
	const sin = archivar([y], fecha, a);
	expect(() => archivar([corte('2098-11-30')], fecha,sin)).toThrow('Retroceso');
});

test('la portada delimita el año visible al propagar KV en cualquier orden', () => {
	const viejo = combinarAnio(a.indice,'2099',a.cortes[2099],b.cortes[2099]);
	expect(viejo.map(h=>h.revision)).toEqual([1]);
	const nuevo = combinarAnio(b.indice,'2099',a.cortes[2099],a.cortes[2099]);
	expect(nuevo.map(h=>h.revision)).toEqual([2,1]);
	expect(combinarAnio(b.indice,'2099',b.cortes[2099])[0].resumen).toBe('Corrección');
});

test('un conflicto de portada aborta antes de cualquier escritura', async () => {
	const otra = structuredClone(a.indice);
	otra.historias[0].resumen = 'Otra revisión';
	let escrituras = 0;
	await expect(publicarArchivo(a,async (k,v) => {
		if (v) escrituras++;
		return k === clavePortada ? otra : null;
	})).rejects.toThrow('Conflicto');
	expect(escrituras).toBe(0);
});

test('cambio de pagos frente al mes anterior solo dentro de la misma vigencia', () => {
	const h = corte('2099-11-30');
	if (h.grafico.tipo !== 'etapas') throw Error('Se esperaba el PGN');
	const g = structuredClone(h.grafico);
	g.filas[3].valor = g.filas[3].valor > 1 ? 0 : 2;
	const nuevo = archivar([{...h,grafico:g}],fecha,a);
	expect(nuevo.indice.historias[0].cambio).toContain('Oct 2099');
	expect(archivar([corte('2099-01-31')],fecha).indice.historias[0].cambio).toBeUndefined();
});

test('ambos titulares pasan por el destacado y se prioriza un corte nuevo por tres días de Bogotá', () => {
	const vistas = new Set<string>();
	for(let i=0;i<2*6*datos.length;i++){
		const h = seleccionar(datos,null,new Date(Date.UTC(2098,0,i+1,12))).seleccion[0];
		vistas.add(h.id + h.titular);
	}
	expect(vistas.size).toBe(2*datos.length);
	const principal = (iso:string) => seleccionar(b.indice.historias,null,new Date(iso)).seleccion[0];
	expect(principal('2099-12-04T04:59:59Z').etiqueta).toBe('Actualizado');
	expect(principal('2099-12-04T05:00:00Z').etiqueta).not.toBe('Actualizado');
});

test('prensa conserva el signo, descarta rangos y duplicados y aísla entradas dañadas', () => {
	const item = (titulo:string,id='abc') => '<item><title>'+titulo+' - Diario</title><pubDate>2099-11-30</pubDate><link>https://news.google.com/rss/articles/'+id+'</link></item>';
	const rss = (s:string) => '<rss><channel>'+s+'</channel></rss>';
	const titulo = 'El recaudo cambió − 7,2% en 2098';
	const ahora = new Date(fecha);
	const n = seleccionarNoticias(rss(item(titulo)+item(titulo.toUpperCase()+'!','def')),[],ahora);
	expect(n.length).toBe(1);
	for (const texto of ['Cambia entre 5 y 7%', 'Subió 1% y luego 2%', 'Es 1% o 2 puntos porcentuales'])
		expect(seleccionarNoticias(rss(item(texto)),[],ahora)).toEqual([]);
	expect(seleccionarNoticias(rss(item(titulo)),[],ahora,[titulo])).toEqual([]);
	const proponer = (porcentaje:string) => prepararDebate(n,[{indice:1,porcentaje,indicador:'ejecucion'}],a.indice);
	expect(proponer('7,2%')).toEqual([]);
	const ok = proponer('− 7,2%');
	expect(ok[0].hallazgo).toBeNull();
	expect(leerAprobadas([null,...ok,{}])).toEqual(ok);
});

test('mapas uniformes se omiten y se advierte sobre cobertura baja', () => {
	const grupos = structuredClone(regiones.slice(0,2));
	const ciudad = {...grupos[0].ciudades[0], habitantes:10, inversion:100, pagos:50};
	for (const g of grupos) g.ciudades = [{...ciudad}];
	expect(regionales(grupos)).toEqual([]);
	grupos[0].ciudades.push({...ciudad,habitantes:null});
	grupos[1].ciudades[0].inversion = 50;
	expect(regionales(grupos).find(h=>h.id==='regiones-inversion')?.resumen).toContain('1 de 2');
});

test('monitoreo detecta atrasos, fallos repetidos y diferencias con el corte oficial', () => {
	const indice = archivar(datos,fecha).indice;
	expect(revisarCortes(indice,respaldo)).toEqual([]);
	indice.historias.shift();
	expect(revisarCortes(indice,respaldo)).toHaveLength(1);
	const pasos = ['Generar hallazgos','Publicar hallazgos'].map(name=>({ name, conclusion:'success',completed_at:fecha }));
	expect(revisarPasos(pasos,undefined,Date.parse(fecha))).toEqual([]);
	const fallo = {name:'Identificar afirmaciones y comprobar las cifras literales',conclusion:'failure',completed_at:fecha};
	expect(revisarPasos([...pasos,fallo,fallo],fecha,Date.parse('2099-12-10'))).toHaveLength(4);
});
