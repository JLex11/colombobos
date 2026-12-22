import { ejecucionPorSector, nombreSector, urlPGN, type Datos } from '../cifras';
import { variacionRealPct } from '../calculo';
import { formatPorcentaje as pct, formatPP, formatBillones, formatCOP } from '../format';
import type { Hallazgo } from './modelo';

const pgn = (fechaCorte: string) => ({ fuente: 'MinHacienda', urlOficial: urlPGN, fechaCorte });
const sectores = { enlace: '/#ejecucion-por-sector', accion: 'Ver los sectores' };

export function presupuesto({ pgn: p, referencia: ipc, comparable }: Datos) {
	const lista: Hallazgo[] = [];
	const fuentes = [pgn(p.fecha)];
	const etapas = [
		{ nombre: 'Vigente', valor: 100 },
		{ nombre: 'Comprometido', valor: 100 * p.compromisos / p.vigente },
		{ nombre: 'Obligado', valor: 100 * p.obligaciones / p.vigente },
		{ nombre: 'Pagado', valor: 100 * p.pagos / p.vigente },
	];
	const pagado = pct(etapas[3].valor);
	lista.push({
		id: 'etapas', tema: 'ejecucion', fuentes, enlace: '/', accion: 'Ver las cuentas del país',
		titulos: [`Ya se pagó el ${pagado} del presupuesto nacional`, `Del presupuesto al pago hay varios pasos`],
		resumen: `De ${formatBillones(p.vigente / 1e12)} vigentes, salieron de caja ${formatBillones(p.pagos / 1e12)}.`,
		contexto: 'El compromiso reserva recursos. La obligación reconoce lo que ya se debe pagar. Cada etapa incluye la siguiente, así que las barras no se suman.',
		pie: 'Porcentaje del presupuesto vigente', grafico: { tipo: 'etapas', filas: etapas, unidad: 'porcentaje' },
		magnitud: (p.compromisos - p.pagos) / p.vigente,
	});

	const filas = ejecucionPorSector(p).filter(f => f.vigente > 0);
	if (filas.length >= 5) {
		const mayores = filas.slice(0, 3);
		const monto = mayores.reduce((s, f) => s + f.vigente, 0);
		const parte = monto * 100 / p.vigente;
		lista.push({
			...sectores, id: 'concentracion', tema: 'presupuesto', fuentes,
			titulos: [`Tres sectores reúnen el ${pct(parte)} del presupuesto`, '¿Dónde se concentra la plata del presupuesto?'],
			resumen: mayores.map(f => nombreSector(f.sector)).join(' · ') + `. Juntos suman ${formatBillones(monto / 1e12)}.`,
			contexto: 'La participación se calcula sobre todo el presupuesto vigente. Es plata autorizada para gastar, incluso si todavía no se ha pagado.',
			pie: 'Participación de los tres sectores más grandes',
			grafico: { tipo: 'waffle', porcentaje: parte, nombre: 'del presupuesto' }, magnitud: parte / 100,
		});
		const pagos = filas.map(f => ({ nombre: nombreSector(f.sector), valor: f.pagadoPct! })).sort((a,b) => a.valor-b.valor);
		const brechas = filas.map(f => ({ nombre: nombreSector(f.sector), valor: 100 * (f.compromisos-f.pagos) / f.vigente })).sort((a,b) => b.valor-a.valor);
		if (pct(pagos[0].valor) !== pct(pagos.at(-1)!.valor)) lista.push({
			...sectores, id: 'menor-pago', tema: 'ejecucion', fuentes,
			titulos: ['Los cinco sectores con menor porcentaje pagado', '¿En qué sectores se ha pagado menos de lo previsto para el año?'],
			resumen: `En ${pagos[0].nombre} se ha pagado el ${pct(pagos[0].valor)} del presupuesto del sector. En el país, el ${pagado}.`,
			contexto: 'Cada sector tiene su propio calendario de pagos. Esta comparación por sí sola no determina si hay retrasos.',
			pie: 'Pagos sobre presupuesto vigente por sector', grafico: { tipo: 'ranking', filas: pagos.slice(0,5), unidad: 'porcentaje' },
			magnitud: (pagos.at(-1)!.valor - pagos[0].valor) / 100,
		});
		if (brechas[0].valor >= 1) lista.push({
			...sectores, id: 'brecha-pagos', tema: 'ejecucion', fuentes,
			titulos: ['¿Dónde hay más distancia entre compromisos y pagos?', 'Cinco sectores con la mayor brecha entre compromisos y pagos'],
			resumen: `En ${brechas[0].nombre} la diferencia llega a ${formatPP(brechas[0].valor, { conSigno: false, completo: true })}.`,
			contexto: 'Restamos los pagos de los compromisos y dividimos por el presupuesto vigente de cada sector. Un compromiso puede tener pagos programados para más adelante.',
			pie: 'Diferencia en puntos porcentuales', grafico: { tipo: 'ranking', filas: brechas.slice(0,5), unidad: 'puntos' },
			magnitud: brechas[0].valor / 100,
		});
	}

	if (comparable.fecha !== ipc.fecha) return lista;
	const cambios = ejecucionPorSector(comparable).flatMap(f => f.variacionPct === null ? [] : [{
		nombre: nombreSector(f.sector), nominal: f.variacionPct, real: variacionRealPct(f.variacionPct, ipc.ipc),
		anterior: f.anterior!, vigente: f.vigente,
	}]).sort((a,b) => a.real-b.real);
	const ajuste = {
		...sectores, tema: 'presupuesto' as const,
		fuentes: [pgn(comparable.fecha), { fuente: 'DANE', fechaCorte: ipc.fecha, urlOficial: ipc.urlIpc }],
		contexto: `Comparamos el presupuesto vigente con el mismo mes del año anterior. Dividimos el factor de crecimiento por el de los precios. Hay ${cambios.length} sectores con base comparable.`,
	};
	const caen = cambios.filter(c => c.nominal >= 0.005 && c.real <= -0.005);
	if (caen.length) {
		const cuantos = caen.length === 1 ? 'Un sector perdió' : `${caen.length} sectores perdieron`;
		lista.push({
			...ajuste, id: 'poder-de-compra',
			titulos: [`${cuantos} poder de compra pese al aumento de presupuesto`, `${cuantos} terreno frente a la inflación`],
			resumen: `Los precios subieron ${pct(ipc.ipc, { decimales: 2 })} en un año. En ${caen[0].nombre}, el presupuesto subió ${pct(caen[0].nominal, { decimales: 2 })}, pero alcanzó para menos.`,
			pie: 'Cambio anual antes y después de descontar la inflación',
			grafico: { tipo: 'divergentes', filas: caen }, magnitud: caen.length / cambios.length,
		});
	}
	const suben = cambios.filter(c => c.real >= 0.05).reverse().slice(0,5);
	if (suben.length) lista.push({
		...ajuste, id: 'crecimiento-real',
		titulos: ['¿Dónde creció más el presupuesto en términos reales?', 'Los mayores aumentos una vez descontada la inflación'],
		resumen: `El presupuesto de ${suben[0].nombre} ganó ${pct(suben[0].real)} de poder de compra en un año.`,
		contexto: ajuste.contexto + ' En ' + suben[0].nombre + ' pasó de ' + formatCOP(suben[0].anterior) +
			' a ' + formatCOP(suben[0].vigente) + ' en pesos corrientes. Representa el ' +
			pct(100 * suben[0].vigente / comparable.vigente, { decimales: 2 }) + ' del presupuesto. Una base pequeña puede amplificar el aumento.' +
			(ipc.ipc < 0 ? ' Los precios bajaron ' + pct(-ipc.ipc, { decimales: 2 }) + ' en un año.' : ''),
		pie: 'Aumento anual ajustado por inflación',
		grafico: { tipo: 'ranking', filas: suben.map(f => ({ nombre: f.nombre, valor: f.real })), unidad: 'porcentaje' },
		magnitud: Math.min(1, suben[0].real / 100),
	});
	return lista;
}
