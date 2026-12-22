import { regiones, indicador, mostrar } from '../territorios';
import { claveMunicipal } from '../corteMunicipal';
import type { Hallazgo } from './modelo';

const fechaCorte = claveMunicipal.split(':')[1] + '-12-31';
const proyectos = { fuente: 'DNP · MapaInversiones', fechaCorte, urlOficial: 'https://www.datos.gov.co/d/u3qu-swda' };
const poblacion = { fuente: 'DANE', fechaCorte, urlOficial: 'https://www.dane.gov.co/index.php/estadisticas-por-tema/demografia-y-poblacion/proyecciones-de-poblacion' };
const ingresos = { fuente: 'DNP · CIFFIT', fechaCorte, urlOficial: 'https://ciffit.dnp.gov.co/ciffit/OEC' };

export function regionales(grupos = regiones): Hallazgo[] {
	const lista: Hallazgo[] = [];
	for (const tipo of ['inversion', 'pago', 'propios'] as const) {
		const filas = grupos.flatMap(({ id, nombre, ciudades }) => {
			const { valor, cobertura } = indicador(ciudades, tipo);
			if (valor === null || !Number.isFinite(valor) || (tipo !== 'inversion' && valor > 100)) return [];
			return [{ id, nombre, valor, cobertura, total: ciudades.length }];
		}).sort((a,b) => b.valor - a.valor || a.id.localeCompare(b.id));
		if (filas.length < 2) continue;
		const [mayor] = filas;
		if (mayor.valor === filas.at(-1)!.valor) continue;
		const valor = mostrar(mayor.valor, tipo);
		const aviso = mayor.cobertura < mayor.total * 0.8
			? 'La cobertura de ' + mayor.nombre + ' es parcial (' + mayor.cobertura + ' de ' + mayor.total + ' municipios). ' : '';
		const cobertura = filas.reduce((s,f) => s + f.cobertura, 0);
		const comun = {
			id: 'regiones-' + tipo, tema: 'regiones' as const, enlace: '/tu-ciudad', accion: 'Explorar el atlas',
			grafico: { tipo: 'mapa' as const, indicador: tipo, filas },
			magnitud: mayor.valor > 0 ? 1 - filas.at(-1)!.valor / mayor.valor : 0,
		};
		const alcance = ` Incluimos ${cobertura} municipios con datos comparables en ${filas.length} departamentos. Bogotá se consulta por separado.`;
		if (tipo === 'inversion') lista.push({
			...comun, fuentes: [proyectos, poblacion],
			titulos: ['¿Dónde se presupuestó más inversión por habitante?', 'La inversión por habitante cambia de un departamento a otro'],
			resumen: aviso + `En ${mayor.nombre} se presupuestaron ${valor} por persona en proyectos de inversión, la cifra más alta del grupo.`,
			pie: 'Presupuesto de proyectos por habitante',
			contexto: 'Dividimos el presupuesto de proyectos ubicados en los municipios por su población proyectada. Incluye distintas entidades y puede diferir del presupuesto de la gobernación.' + alcance,
		});
		if (tipo === 'pago') lista.push({
			...comun, fuentes: [proyectos],
			titulos: ['¿Qué parte de la inversión ya se pagó en cada departamento?', 'Los pagos de proyectos de inversión en las regiones'],
			resumen: aviso + `En ${mayor.nombre} se pagó el ${valor} del presupuesto de proyectos con datos comparables, el mayor porcentaje del grupo.`,
			pie: 'Pagos sobre el presupuesto de proyectos',
			contexto: 'Sumamos pagos y presupuestos antes de dividir. Excluimos registros en revisión y pagos que superan el presupuesto. El pago por sí solo no mide el avance físico.' + alcance,
		});
		if (tipo === 'propios') lista.push({
			...comun, fuentes: [ingresos],
			titulos: ['¿Dónde pesan más los ingresos propios municipales?', 'La plata que recaudan los municipios por su cuenta'],
			resumen: aviso + `En los municipios de ${mayor.nombre}, el ${valor} de los ingresos provino de tributos y otros ingresos propios.`,
			pie: 'Ingresos propios sobre ingresos totales',
			contexto: 'Sumamos los ingresos tributarios y no tributarios municipales y dividimos por los ingresos totales. El resto puede incluir transferencias y otras fuentes.' + alcance,
		});
	}
	return lista;
}
