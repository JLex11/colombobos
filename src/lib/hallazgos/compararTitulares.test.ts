import { expect, test } from 'bun:test';
import { agruparTitulares, fragmentos } from './compararTitulares';
import type { Borrador } from './debate';

const hoy = new Date('2026-12-23T12:00:00Z');
function nota(fuente: string, cambios: Partial<Borrador> = {}): Borrador {
	return {
		fuente, fechaISO:'2026-12-22', enlace:'https://news.google.com/rss/articles/' + fuente,
		titulo: 'Las nóminas de 2027 cambian con salud al 6,5%', porcentaje:'6,5%',
		lectura:'¿Es la tarifa o el aumento del aporte?', hallazgo:null, ...cambios,
	};
}
const a = nota('Diario');
const b = nota('Radio',{titulo:'Subirían hasta en 6,5 % los aportes a salud', porcentaje:'6,5 %'});
const agrupar = (...notas: Borrador[]) => agruparTitulares(notas,hoy);

test('se conserva cada cita y se destaca la expresión que acompaña la cifra', () => {
	const grupos = agrupar(a,b);
	expect(grupos).toEqual([{tema:'Aportes a salud',notas:[a,b]}]);
	expect(fragmentos(a).destacado).toBe('al 6,5%');
	expect(fragmentos(b).destacado).toBe('hasta en 6,5 %');
	for (const n of [a,b]) {
		const {antes, destacado, despues} = fragmentos(n);
		expect(antes + destacado + despues).toBe(n.titulo);
	}
});

test('separar fuentes repetidas, vigencias incompatibles, contextos distintos y cifras con otro signo', () => {
	for(const cambios of [
		{fuente:'DIARIO.com.co'}, {enlace:a.enlace}, {fechaISO:'2026-12-14'},
		{titulo:b.titulo+' en 2028'}, {lectura:'¿Qué pasa con la base de cotización?'},
		{hallazgo:'etapas-2026-11'}, {titulo:'Los aportes a salud caen −6,5%',porcentaje:'−6,5%'},
		{titulo:'Salud recibe un aumento de presupuesto de 6,5 %'},
	]) expect(agrupar(a,{...b,...cambios})).toHaveLength(2);
	expect(agrupar(a,{...b,fechaISO:'2026-12-15'})).toHaveLength(1);
	expect(agrupar(a,{...b,fechaISO:'2026-11-23'})[0].notas).toEqual([a]);
});

test('el IVA se separa por producto aunque coincidan la pregunta y el porcentaje', () => {
	const iva = nota('Economía',{titulo:'IVA del 19% en celulares',porcentaje:'19%'});
	const panel = nota('Prensa',{titulo:'IVA del 19% en paneles solares',porcentaje:'19%'});
	const otro = nota('Capital',{titulo:'Un panel solar pagaría IVA del 19%',porcentaje:'19%'});
	expect(agrupar(iva,panel,otro).map(g=>g.notas.length)).toEqual([1,2]);
});

test('un tema puede completarse con otra tanda aprobada y nunca une vigencias por una nota sin año', () => {
	const tercera = nota('Semanal',{titulo:'Aportes a salud del 6.5% en 2028',porcentaje:'6.5%'});
	expect(agrupar(b,a,tercera).map(g=>g.notas.length)).toEqual([2,1]);
	const otras = ['Uno','Dos','Tres'].map(f => nota(f,{titulo:f+' reporta 6,5%'}));
	const grupos = agrupar({...b,fechaISO:'2026-12-17'},a,...otras);
	expect(grupos).toHaveLength(3);
	expect(grupos[0].notas.map(n=>n.fuente)).toEqual(['Diario','Radio']);
	expect(agrupar(a,b,{...tercera,titulo:'Aportes a salud del 6.5%'})[0].notas).toHaveLength(3);
});
