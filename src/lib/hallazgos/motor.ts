import base from '../../data/macro.json';
import directa from '../../data/directa.json';
import { serie, urlDian, type Datos } from '../cifras';
import { urlContratos } from '../directa';
import { formatBillones, formatPorcentaje as pct, formatPP } from '../format';
import type { Hallazgo } from './modelo';
import { presupuesto } from './presupuesto';
import { regionales } from './regiones';

const numero = new Intl.NumberFormat('es-CO').format;

function recaudo({ dian }: Datos) {
	const lista: Hallazgo[] = [];
	const comun = {
		tema: 'impuestos' as const, enlace: '/recaudo', accion: 'Explorar el recaudo',
		fuentes: [{ fuente: 'DIAN', urlOficial: urlDian, fechaCorte: dian.fecha }],
	};
	const meta = base.recaudoDIAN;
	if (meta.fechaCorte.slice(0,4) === dian.fecha.slice(0,4) && meta.metaBillones > 0) {
		const avance = 100 * dian.pesos / 1e12 / meta.metaBillones;
		lista.push({
			...comun, id: 'meta-dian', fuentes: [...comun.fuentes, { ...meta, fuente: 'Plan Financiero vía CARF' }],
			titulos: [`El recaudo bruto equivale al ${pct(avance)} de la meta anual`, '¿Cuánto lleva recaudado la DIAN frente a la meta del año?'],
			resumen: `La DIAN registró ${formatBillones(dian.pesos / 1e12)} frente a una meta anual de ${formatBillones(meta.metaBillones)}.`,
			contexto: 'El recaudo es acumulado desde enero, antes de devoluciones. Para evaluar el ritmo haría falta la meta acumulada al mismo mes.',
			pie: 'Recaudo acumulado frente a la meta anual',
			grafico: { tipo: 'ranking', unidad: 'porcentaje', filas: [{ nombre: 'Recaudo', valor: avance }, { nombre: 'Meta', valor: 100 }] },
			magnitud: Math.min(1, avance / 100),
		});
	}
	if (!dian.detalle) return lista;
	const ordenar = (items: { nombre: string; pesos: number }[]) => items.map(i => ({
		nombre: i.nombre, valor: i.pesos * 100 / dian.pesos,
	})).sort((a,b) => b.valor-a.valor).slice(0,5);
	const conceptos = ordenar(dian.detalle.impuestos);
	const seccionales = ordenar(dian.detalle.seccionales);
	const mayor = conceptos[0];
	lista.push({
		...comun, id: 'principal-concepto',
		titulos: [`El ${pct(mayor.valor)} del recaudo corresponde a «${mayor.nombre}»`, '¿Qué concepto pesa más en el recaudo de la DIAN?'],
		resumen: `Por cada $100 de recaudo bruto, unos $${Math.round(mayor.valor)} corresponden a «${mayor.nombre}».`,
		contexto: 'El anexo de la DIAN agrupa impuestos y mecanismos de cobro. Las retenciones, por ejemplo, pueden corresponder a varios impuestos.',
		pie: mayor.nombre, grafico: { tipo: 'waffle', porcentaje: mayor.valor, nombre: 'del recaudo bruto' }, magnitud: mayor.valor / 100,
	});
	const suma = seccionales.reduce((s, f) => s + f.valor, 0);
	lista.push({
		...comun, id: 'seccionales',
		titulos: [`Cinco seccionales registran el ${pct(suma)} del recaudo`, '¿Dónde se registra la mayor parte del recaudo nacional?'],
		resumen: `La DIAN reporta ${dian.detalle.seccionales.length} seccionales. Solo la primera reúne el ${pct(seccionales[0].valor)} del total.`,
		contexto: 'La seccional identifica dónde se registró el pago. El contribuyente y su actividad económica pueden estar en otro lugar.',
		pie: 'Participación en el recaudo bruto nacional',
		grafico: { tipo: 'ranking', filas: seccionales, unidad: 'porcentaje' }, magnitud: suma / 100,
	});
	return lista;
}

export function contratos({ entidades, fechaCorte } = directa): Hallazgo[] {
	const total = entidades.reduce((s, e) => s + e.contratos, 0);
	const cantidad = entidades.reduce((s, e) => s + e.directos, 0);
	if (!total || !entidades.every(e => Number.isSafeInteger(e.contratos) && e.contratos > 0 &&
		Number.isSafeInteger(e.directos) && e.directos >= 0 && e.directos <= e.contratos)) return [];
	const porcentaje = 100 * cantidad / total;
	const comun = {
		tema: 'contratacion' as const, enlace: '/contratacion-directa', accion: 'Consultar una entidad',
		fuentes: [{ fuente: 'SECOP II', urlOficial: urlContratos, fechaCorte }],
		contexto: 'Contamos contratos firmados desde enero con valor positivo, incluidos los directos con ofertas. Una proporción alta no demuestra irregularidades.',
	};
	const lista: Hallazgo[] = [{
		...comun, id: 'directa',
		titulos: [`El ${pct(porcentaje)} de los contratos de SECOP II se firmó por contratación directa`, '¿Cuánto pesa la contratación directa en SECOP II?'],
		resumen: `De ${numero(total)} contratos registrados, ${numero(cantidad)} fueron directos. Cada contrato cuenta una vez, sin importar su valor.`,
		pie: 'Contratos directos sobre el total de contratos',
		grafico: { tipo: 'waffle', porcentaje, nombre: 'por contratación directa' }, magnitud: porcentaje / 100,
	}];
	const grandes = entidades.filter(e => e.contratos >= 100);
	const mayoria = grandes.filter(e => e.directos > e.contratos / 2);
	if (grandes.length) lista.push({
		...comun, id: 'entidades-directa',
		titulos: ['¿En cuántas entidades predominan los contratos directos?', 'La contratación directa vista entidad por entidad'],
		resumen: `En ${numero(mayoria.length)} de ${numero(grandes.length)} entidades con al menos 100 contratos, más de la mitad fueron directos.`,
		contexto: comun.contexto + ' Usamos un mínimo de 100 contratos para evitar porcentajes basados en pocos casos. Cada entidad pesa lo mismo.',
		pie: 'Entidades con al menos 100 contratos',
		grafico: { tipo: 'waffle', porcentaje: 100 * mayoria.length / grandes.length, nombre: 'con mayoría de directos' },
		magnitud: mayoria.length / grandes.length,
	});
	if (grandes.length >= 5 && cantidad > 0) {
		const principales = [...grandes].sort((a,b) => b.directos - a.directos || a.codigo.localeCompare(b.codigo)).slice(0,5);
		const suma = principales.reduce((s,e) => s + e.directos,0);
		lista.push({
			...comun, id: 'directa-concentracion',
			titulos: ['¿Qué entidades firmaron más contratos directos?', 'Cinco entidades concentran el ' + pct(100*suma/cantidad) + ' de los contratos directos'],
			resumen: `Estas cinco entidades firmaron ${numero(suma)} de los ${numero(cantidad)} contratos directos registrados en SECOP II.`,
			contexto: comun.contexto + ' Comparamos entidades con al menos 100 contratos. Dividimos sus contratos directos por todos los directos del país, sin ponderar por monto.',
			pie: 'Participación en el total nacional de contratos directos',
			grafico: { tipo: 'ranking', unidad: 'porcentaje', filas: principales.map(e => ({
				nombre: e.nombre + ' · ' + numero(e.directos), valor: 100 * e.directos / cantidad,
			})) }, magnitud: suma / cantidad,
		});
		const grupos = ['Hasta el 25%', 'Más del 25% al 50%', 'Más del 50% al 75%', 'Más del 75%'].map((nombre,i) => {
			const n = grandes.filter(e => 4*e.directos <= (i+1)*e.contratos && (!i || 4*e.directos > i*e.contratos)).length;
			return { nombre: nombre + ' · ' + numero(n) + ' entidades', valor: 100*n/grandes.length };
		});
		lista.push({
			...comun, id: 'directa-distribucion',
			titulos: ['¿Qué tan frecuente es contratar casi todo directamente?', 'Así se reparten las entidades según su uso de la contratación directa'],
			resumen: `En el ${pct(grupos[3].valor)} de las ${numero(grandes.length)} entidades con al menos 100 contratos, más de tres de cada cuatro fueron directos.`,
			contexto: comun.contexto + ' Agrupamos a las entidades por el porcentaje de sus contratos que fueron directos. Cada barra muestra qué parte de las entidades cayó en ese rango.',
			pie: 'Entidades por proporción de contratos directos',
			grafico: { tipo: 'ranking', unidad: 'porcentaje', filas: grupos }, magnitud: grupos[3].valor/100,
		});
	}
	if (cantidad && entidades.every(e => Number.isSafeInteger(e.conOfertas) && e.conOfertas >= 0 && e.conOfertas <= e.directos)) {
		const ofertas = entidades.reduce((s,e) => s + e.conOfertas,0);
		lista.push({
			...comun, id: 'directa-ofertas',
			titulos: ['¿Cuántos contratos directos figuran con ofertas?', 'La contratación directa también tiene una modalidad con ofertas'],
			resumen: `SECOP II clasifica ${numero(ofertas)} de ${numero(cantidad)} contratos directos como «con ofertas».`,
			contexto: comun.contexto + ' La etiqueta de la modalidad no indica cuántos proponentes participaron.',
			pie: 'Contratación directa con ofertas sobre el total de directos',
			grafico: { tipo: 'waffle', porcentaje: 100*ofertas/cantidad, nombre: 'de los directos con ofertas' }, magnitud: ofertas/cantidad,
		});
	}
	return lista;
}

function fiscales(): Hallazgo[] {
	const lista: Hallazgo[] = [];
	const c = base.carf;
	const gobierno = c.metaDeficitPctPib;
	const carf = c.proyeccionDeficitPctPib;
	const distancia = Math.abs(carf - gobierno);
	if (Number.isFinite(distancia) && distancia >= 0.05 && gobierno > 0 && carf > 0) lista.push({
		id: 'deficit', tema: 'deuda', fuentes: [{ ...c, urlOficial: c.urlOficial + '#page=' + c.paginaBalance }],
		enlace: '/', accion: 'Consultar el balance',
		titulos: [`El CARF proyecta un déficit ${carf > gobierno ? 'mayor' : 'menor'} que la meta del Gobierno`, '¿Qué distancia hay entre la meta de déficit y la proyección del CARF?'],
		resumen: `Para ${c.fechaCorte.slice(0,4)}, la diferencia es de ${formatPP(distancia, { conSigno: false, completo: true })} del PIB.`,
		contexto: 'La meta es el objetivo del Gobierno. La proyección es una estimación del CARF. Ambas se refieren al año completo y pueden cambiar antes del cierre.',
		pie: 'Déficit anual como porcentaje del PIB', grafico: { tipo: 'puntos', gobierno, carf },
		magnitud: Math.min(1, distancia / gobierno),
	});
	const puntos = serie.puntos;
	const fin = puntos.at(-1)!;
	const pico = puntos.reduce((a,b) => a.deudaPctPib >= b.deudaPctPib ? a : b);
	if (new Set(puntos.map(p => p.gobierno)).size >= 2 && puntos.every((p,i) => !i || p.anio === puntos[i-1].anio+1)) lista.push({
		id: 'deuda-historica', tema: 'deuda', fuentes: [serie], enlace: '#serie-historica', accion: 'Comparar los años',
		titulos: [`¿Cuándo pesó más la deuda desde ${puntos[0].anio}?`, `La deuda bruta cerró ${fin.anio} en ${pct(fin.deudaPctPib)} del PIB`],
		resumen: `El máximo de esta serie fue ${pct(pico.deudaPctPib)} del PIB en ${pico.anio}. El último cierre preliminar es de ${fin.anio}.`,
		contexto: 'Comparamos la deuda bruta del Gobierno Nacional Central al cierre de cada año con lo que produjo el país ese año. El porcentaje puede cambiar por cualquiera de las dos cifras.',
		pie: 'Deuda bruta anual como porcentaje del PIB', grafico: { tipo: 'serie', puntos },
		magnitud: fin.deudaPctPib / pico.deudaPctPib,
	});
	return lista;
}

// Los cortes aprobados cambian con el despliegue. Evitamos recorrer SECOP II en cada visita.
const aprobados = [...contratos(), ...fiscales(), ...regionales()];

export function detectar(datos: Datos): Hallazgo[] {
	return [...presupuesto(datos), ...recaudo(datos), ...aprobados];
}
