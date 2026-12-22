import { recientes, type Borrador } from './debate';

const simple = (s: string) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'');
const medio = (s: string) => simple(s).replace(/^www\.|\.(?:com\.co|com|co)$/g,'').replace(/[^a-z0-9]/g,'');
const cifra = (s: string) => s.replace(/\s/g,'').replace(',','.').replace('−','-');

function asunto(titulo: string) {
	const t = simple(titulo);
	const temas: string[] = [];
	if (/\bsalud\b/.test(t) && /\b(aportes?|cotizaciones|cotizacion|cotizar|nominas?)\b/.test(t))
		temas.push('Aportes a salud');
	if (/\biva\b/.test(t)) {
		if (/\b(celular(?:es)?|computador(?:es)?|portatil(?:es)?|telefonos?)\b/.test(t)) temas.push('IVA en tecnología');
		if (/\bpanel(?:es)? solar(?:es)?\b/.test(t)) temas.push('IVA en paneles solares');
	}
	if (/\b(colombia|nacional|gobierno nacional|gnc)\b/.test(t)) {
		if (/\bdeficit fiscal\b/.test(t)) temas.push('Déficit fiscal');
		if (/\bdeuda (bruta|neta|publica)\b/.test(t)) temas.push('Deuda pública');
		if (/\bcontratacion directa\b/.test(t)) temas.push('Contratación directa');
	}
	if (/\b(pgn|presupuesto (general de la nacion|nacional))\b/.test(t))
		temas.push(/\b(ejecucion|ejecutado|pagos)\b/.test(t) ? 'Ejecución del presupuesto nacional' : 'Presupuesto nacional');
	if (/\bdian\b/.test(t) && /\brecaud\w*/.test(t) && !/\b(iva|renta|aduanas)\b/.test(t))
		temas.push('Recaudo de la DIAN');
	return temas.length === 1 ? temas[0] : null;
}

function periodo(titulo: string) {
	return titulo.match(/\b20\d{2}\b/g) ?? [];
}

function compatibles(a: Borrador, b: Borrador) {
	const anios = new Set([...periodo(a.titulo), ...periodo(b.titulo)]);
	return anios.size <= 1 && Math.abs(Date.parse(a.fechaISO) - Date.parse(b.fechaISO)) <= 7 * 86400000 &&
		a.lectura === b.lectura && a.hallazgo === b.hallazgo &&
		cifra(a.porcentaje) === cifra(b.porcentaje) && medio(a.fuente) !== medio(b.fuente) &&
		a.enlace !== b.enlace && simple(a.titulo) !== simple(b.titulo);
}

export function fragmentos(n: Borrador) {
	const inicio = n.titulo.indexOf(n.porcentaje);
	const antes = n.titulo.slice(0,inicio);
	const giro = antes.match(/\b(?:hasta (?:en |el )?|al |en |del |de |el )$/i)?.[0] ?? '';
	return { antes: antes.slice(0,antes.length-giro.length), destacado: giro + n.porcentaje,
		despues: n.titulo.slice(inicio+n.porcentaje.length) };
}

export function agruparTitulares(registros: Borrador[], ahora = new Date()) {
	const grupos: { tema: string | null; notas: Borrador[] }[] = [];
	// El límite se aplica a los temas. Una nota anterior puede completar una comparación visible.
	for (const nota of recientes(registros, ahora)) {
		const tema = asunto(nota.titulo);
		const grupo = tema && grupos.find(g => g.tema === tema && g.notas.length < 3 &&
			g.notas.every(otra => compatibles(otra,nota)));
		if (grupo) grupo.notas.push(nota);
		else if (grupos.length < 3) grupos.push({ tema, notas: [nota] });
	}
	return grupos;
}
