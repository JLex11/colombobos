import { formatPorcentaje, formatPP } from '../format';
import type { Publicacion } from './archivo';
import type { Borrador } from './debate';

type Cita = Pick<Borrador,'titulo'|'porcentaje'|'fechaISO'>;
const mes = new Intl.DateTimeFormat('es-CO', { month:'long', timeZone:'UTC' });

// Solo se admiten frases completas. Una palabra suelta como «ejecución» no identifica una etapa.
function referencia(n: Cita, h: Publicacion) {
	const corte = h.fuentes[0].fechaCorte;
	if (h.fuentes.some(f => f.fechaCorte > n.fechaISO)) return;
	const anio = corte.slice(0,4);
	const g = h.grafico;
	const texto = n.titulo.replace(n.porcentaje,'#').normalize('NFD').replace(/\p{M}/gu,'')
		.toLowerCase().replace(/\s+/g,' ').trim().replace(/\.$/,'').replace('gobierno nacional central','gnc');
	if (h.id === 'deuda-historica' && g.tipo === 'serie') {
		const cierre = /^(?:la )?deuda bruta del gnc cerro (?:el |en )?(20\d{2}) en (?:el )?# del pib$/.exec(texto)
			?? /^(?:la )?deuda bruta del gnc (?:fue|se ubico en) (?:de |del |el )?# del pib al cierre de (20\d{2})$/.exec(texto);
		const punto = g.puntos.find(p => String(p.anio) === cierre?.[1] && p.anio <= Number(anio));
		if (punto) return { nombre:'Deuda bruta del Gobierno Nacional Central al cierre de ' + punto.anio + ' sobre el PIB', valor:punto.deudaPctPib };
		return;
	}
	if (h.id === 'deficit' && g.tipo === 'puntos') {
		const frase = texto.replace(anio,'@');
		if (/^(?:el )?carf (?:proyecta|estima|preve) (?:un )?deficit (?:fiscal )?del gnc (?:de|del) # del pib para @$/.test(frase))
			return { nombre:'Proyección del CARF para el déficit del GNC en ' + anio + ' sobre el PIB', valor:g.carf };
		if (/^(?:la )?meta de deficit (?:fiscal )?del gnc para @ es (?:de |del )?# del pib$/.test(frase))
			return { nombre:'Meta del Gobierno para el déficit del GNC en ' + anio + ' sobre el PIB', valor:g.gobierno };
		return;
	}

	const periodo = new RegExp('(?:a|hasta|con corte a|al cierre de|entre enero y|de enero a) ' +
		mes.format(new Date(corte)) + ' (?:de |del )?' + anio + '\\b');
	const frase = texto.replace(periodo,'@');
	if (!frase.startsWith('@ ') && !frase.startsWith('@, ') && !frase.startsWith('@: ') && !frase.endsWith(' @')) return;
	const dato = frase.replace(/^@[,:]? |,? @$/g,'');
	if (h.id === 'etapas' && g.tipo === 'etapas' && g.unidad === 'porcentaje') {
		const pgn = dato.replace(/\b(?:presupuesto general de la nacion|presupuesto nacional|pgn)(?: vigente)?\b/,'pgn');
		const etapa = /^(?:el gobierno (?:nacional )?|(?:ya )?se )(?:ha )?(pago|pagado|comprometio|comprometido|obligo|obligado) (?:el )?# del pgn$/.exec(pgn)?.[1]
			?? /^(?:el )?# del pgn (?:ya )?(?:esta|fue|ha sido) (pagado|comprometido|obligado)$/.exec(pgn)?.[1]
			?? /^(?:los |las )?(pagos|compromisos|obligaciones) del pgn (?:alcanzaron|llegaron al|van en) (?:el )?#$/.exec(pgn)?.[1];
		if (!etapa) return;
		const nombre = etapa.startsWith('pag') ? 'Pagado' : etapa.startsWith('comp') ? 'Comprometido' : 'Obligado';
		const fila = g.filas.find(f => f.nombre === nombre);
		if (fila) return { nombre:nombre + ' sobre el presupuesto nacional vigente', valor:fila.valor };
	}
	if (h.id === 'meta-dian' && g.tipo === 'ranking' && g.unidad === 'porcentaje' &&
		/^(?:el )?recaudo bruto (?:acumulado )?de la dian (?:alcanzo|llego al|equivale al|representa|cumplio|va en) (?:el )?# de (?:la|su) meta anual$/.test(dato)) {
		const fila = g.filas.find(f => f.nombre === 'Recaudo');
		if (fila) return { nombre:'Recaudo bruto de la DIAN sobre la meta anual', valor:fila.valor };
	}
	if (h.id === 'directa' && g.tipo === 'waffle' &&
		/^(?:el )?# de los contratos (?:firmados |registrados )?(?:en|de) secop ii (?:con|de) valor positivo (?:fueron directos|se firmaron por contratacion directa)$/.test(dato))
		return { nombre:'Contratos directos sobre contratos de valor positivo en SECOP II', valor:g.porcentaje };
}

export function contraste(n: Cita, h: Publicacion) {
	if (!/^\d{1,3}(?:[,.]\d{1,3})?\s*%$/.test(n.porcentaje) || !n.titulo.includes(n.porcentaje) || /[#@]/.test(n.titulo)) return;
	const dato = referencia(n,h);
	if (!dato || !Number.isFinite(dato.valor)) return;
	const literal = n.porcentaje.replace(/\s*%$/,'').replace(',','.');
	const precision = literal.split('.')[1]?.length ?? 0;
	const decimales = Math.max(1, precision);
	const coincide = Number(literal) === Number(dato.valor.toFixed(precision));
	const diferencia = Number(literal) - Number(dato.valor.toFixed(decimales));
	return {
		nombre:dato.nombre, oficial:formatPorcentaje(dato.valor,{decimales}),
		titular:n.porcentaje, fuentes:h.fuentes, slug:h.slug,
		resultado: coincide ? 'Coincide al redondear como el titular.' :
			'El titular está ' + formatPP(Math.abs(diferencia),{conSigno:false, completo:true, decimales}) +
			(diferencia > 0 ? ' por encima' : ' por debajo') + ' del dato mostrado.',
	};
}

export function contrastarNota(n: Borrador, historias: Publicacion[]) {
	const h = historias.find(p => p.slug === n.hallazgo);
	if (h) {
		const comparacion = contraste(n,h);
		if (comparacion) return { comparacion };
	}
	if (/\bsalud\b/i.test(n.titulo) && /aportes?|nóminas?|cotiza/i.test(n.titulo))
		return { motivo:'Las fuentes consultadas no indican qué tarifa de salud pagaría cada trabajador.' };
	if (/\bIVA\b/i.test(n.titulo))
		return { motivo:'El recaudo de la DIAN no indica qué tarifa de IVA pagaría cada producto.' };
	if (n.hallazgo && !h) return { motivo:'El corte de referencia no está disponible.' };
	return { motivo:'No pudimos confirmar que coincidan el indicador, la base de cálculo y el periodo.' };
}
