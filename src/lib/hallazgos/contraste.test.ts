import { expect, test } from 'bun:test';
import { contraste, contrastarNota } from './contraste';
import { prepararDebate } from './debate';
import { portada, type Publicacion } from './archivo';
import respaldo from '../../data/hallazgos/portada.json';

const medio = { fuente:'Medio de prueba', fechaISO:'2026-12-22', enlace:'https://news.google.com/rss/articles/prueba' };
const cita = (titulo: string) => ({...medio,titulo,porcentaje:titulo.match(/[-−+]?\d+(?:[.,]\d+)?\s*%/)![0]});
const indice = portada.parse(respaldo);
function ejemplo(id: string, fechaCorte: string, grafico: Publicacion['grafico']): Publicacion {
	const h = indice.historias[0];
	return { ...h, id, slug:id+'-'+fechaCorte.slice(0,7), grafico, fuentes:[{...h.fuentes[0],fechaCorte}] };
}
const pgn = ejemplo('etapas','2026-11-30',{tipo:'etapas',unidad:'porcentaje',filas:[
	{nombre:'Vigente',valor:100},{nombre:'Comprometido',valor:87.1},{nombre:'Obligado',valor:80},{nombre:'Pagado',valor:78.286},
]});
const dian = ejemplo('meta-dian','2026-10-31',{tipo:'ranking',unidad:'porcentaje',filas:[{nombre:'Recaudo',valor:82.8}]});
dian.fuentes.push({...dian.fuentes[0],fuente:'Meta anual'});
const deficit = ejemplo('deficit','2026-09-30',{tipo:'puntos',gobierno:7.2,carf:7.8});
const deuda = ejemplo('deuda-historica','2025-12-31',{tipo:'serie',puntos:[{anio:2024,deudaPctPib:61},{anio:2025,deudaPctPib:62}]});
const secop = ejemplo('directa','2026-11-30',{tipo:'waffle',porcentaje:79.7,nombre:'Directos'});
const pago = 'A noviembre de 2026, se pagó el 78,3% del presupuesto nacional';

test('distingue etapas, admite redondeo y calcula diferencias en puntos porcentuales', () => {
	expect(contraste(cita(pago),pgn)?.resultado).toContain('Coincide');
	expect(contraste(cita(pago.replace('78,3%', '78 %')),pgn)?.resultado).toContain('Coincide');
	expect(contraste(cita(pago.replace('78,3', '80')),pgn)?.resultado).toContain('1,7 puntos porcentuales por encima');
	expect(contraste(cita(pago.replace('78,3', '78.10')),pgn)?.resultado).toContain('0,19 puntos porcentuales por debajo');
	expect(contraste(cita(pago.replace('pagó','comprometió')),pgn)?.oficial).toBe('87,1%');
	expect(contraste(cita('Las obligaciones del PGN alcanzaron el 80% a noviembre de 2026'),pgn)?.oficial).toBe('80,0%');
});

test('cada medida usa su denominador, su corte y todas sus fuentes', () => {
	const bruto = cita('A octubre de 2026, el recaudo bruto de la DIAN alcanzó el 83% de la meta anual');
	expect(contraste(bruto,dian)?.fuentes).toHaveLength(2);
	expect(contraste(cita('El CARF proyecta un déficit fiscal del GNC de 7,8% del PIB para 2026'),deficit)?.oficial).toBe('7,8%');
	expect(contraste(cita('La meta de déficit del GNC para 2026 es del 7,2% del PIB'),deficit)?.oficial).toBe('7,2%');
	expect(contraste(cita('La deuda bruta del Gobierno Nacional Central cerró 2024 en 61% del PIB'),deuda)?.oficial).toBe('61,0%');
	expect(contraste(cita('A noviembre de 2026, el 79,7% de los contratos de SECOP II con valor positivo fueron directos'),secop)?.oficial).toBe('79,7%');
	expect(contraste({...bruto,titulo:bruto.titulo.replace('bruto','neto')},dian)).toBeUndefined();
});

test('sin periodo, con otra unidad, tarifa, ámbito o enlace retirado se evita el veredicto', () => {
	for (const titulo of [pago.replace('noviembre','octubre'),pago.replace('2026','2025'),pago.split(', ')[1],
		pago.replace('pagó','ejecutó'),pago.replace('78,3','−78,3'),pago+' en educación',pago+' según una proyección',
		'El IVA subirá al 19%', 'El déficit cerró en 7,8% del PIB en 2026','La deuda neta del GNC cerró 2025 en 62% del PIB',
		'A noviembre de 2026, el 79% del valor de los contratos de SECOP II fue directo'])
		expect([pgn,dian,secop,deficit,deuda].some(h => contraste(cita(titulo),h))).toBeFalse();
	expect(contraste({...cita(pago),fechaISO:'2026-11-01'},pgn)).toBeUndefined();
	expect(contrastarNota({...cita(pago),lectura:'Pregunta de contexto',hallazgo:null},[pgn]).comparacion).toBeUndefined();
});

test('el borrador enlaza la revisión del mes citado y la comparación conserva ese enlace', () => {
	const noviembre = {...pgn,revision:2,slug:pgn.slug+'-r2'};
	const vigente = {...indice,historias:[{...pgn,slug:'etapas-2026-12',fuentes:[{...pgn.fuentes[0],fechaCorte:'2026-12-31'}] as Publicacion['fuentes']}]};
	const [nota] = prepararDebate([cita(pago)],[{indice:1,indicador:'presupuesto',porcentaje:'78,3%'}],vigente,undefined,[noviembre,pgn]);
	expect(nota.hallazgo).toBe(noviembre.slug);
	expect(contrastarNota(nota,[pgn]).motivo).toContain('no está disponible');
	expect(contrastarNota(nota,[noviembre]).comparacion?.slug).toBe(noviembre.slug);
});
