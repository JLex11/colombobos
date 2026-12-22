import { z } from 'astro/zod';
import { temas, type Hallazgo } from './modelo';
import { formatFechaCorte, formatPP } from '../format';

export const clavePortada = 'hallazgos:v1';
export const claveAnual = (anio: string) => 'hallazgos:archivo:v1:' + anio;
export const esAnual = (clave: string) => /^hallazgos:archivo:v1:20\d\d$/.test(clave);
const texto = z.string().trim().min(1).max(1200);
const positivo = z.number().positive();
const fila = z.object({ nombre: texto, valor: z.number().nonnegative() });
const barras = z.object({
	tipo: z.enum(['ranking','etapas']), unidad: z.enum(['porcentaje','puntos']),
	filas: z.array(fila).min(1).max(10),
}).refine(g => g.tipo !== 'etapas' || g.filas.every((f,i) => f.valor <= (i ? g.filas[i-1].valor : 100)));
const grafico = z.union([
	barras,
	z.object({ tipo: z.literal('mapa'), indicador: z.enum(['inversion','pago','propios']),
		filas: z.array(fila.extend({
			id: z.string().regex(/^\d{2}$/), cobertura: z.int().positive(), total: z.int().positive(),
		})).min(2).max(32),
	}).refine(g => new Set(g.filas.map(f => f.id)).size === g.filas.length &&
		g.filas.every(f => f.cobertura <= f.total && (g.indicador === 'inversion' || f.valor <= 100))),
	z.object({ tipo: z.literal('divergentes'), filas: z.array(z.object({
		nombre: texto, nominal: positivo, real: z.number().negative(),
	})).min(1) }),
	z.object({ tipo: z.literal('waffle'), porcentaje: z.number().min(0).max(100), nombre: texto }),
	z.object({ tipo: z.literal('puntos'), gobierno: positivo, carf: positivo }).refine(g => g.gobierno !== g.carf),
	z.object({ tipo: z.literal('serie'), puntos: z.array(z.object({
		anio: z.int().min(1900).max(2100), deudaPctPib: positivo,
	})).min(2) }).refine(g => g.puntos.every((p,i) => !i || p.anio === g.puntos[i-1].anio + 1)),
]);
const fuente = z.object({
	fuente: texto, fechaCorte: z.iso.date(),
	urlOficial: z.url({ protocol: /^https$/, hostname: /^(?:www\.(datos|dane|dian|carf|banrep)|ciffit\.dnp)\.gov\.co$/ }),
});
export const historia = z.object({
	id: z.string().regex(/^[a-z]+(?:-[a-z]+)*$/), tema: z.enum(Object.keys(temas) as (keyof typeof temas)[]),
	titulos: z.tuple([texto, texto]), resumen: texto, contexto: texto, fuentes: z.tuple([fuente], fuente),
	enlace: z.string().regex(/^(?:\/[a-z-]*)?(?:#[a-z-]+)?$/).min(1), accion: texto, pie: texto,
	grafico, magnitud: z.number().min(0).max(1),
});

export function slugDe(h: Hallazgo, revision: number) {
	return h.id + '-' + h.fuentes[0].fechaCorte.slice(0,7) + (revision > 1 ? '-r' + revision : '');
}
export function anioDe(slug: string) {
	return /^[a-z]+(?:-[a-z]+)*-(20\d\d)-(?:0[1-9]|1[0-2])(?:-r[1-9]\d*)?$/.exec(slug)?.[1];
}
export const rutaHistoria = (slug: string) => '/sin-cuento/' + slug + '/';

const publicacion = historia.extend({
	desdeVersion: z.int().positive().optional(),
	cambio: texto.optional(),
	slug: texto, revision: z.int().positive(), publicada: z.iso.date(),
}).refine(h => h.slug === slugDe(h,h.revision) && h.fuentes[0].fechaCorte <= h.publicada);
export type Publicacion = z.infer<typeof publicacion>;

const lote = z.object({ version: z.int().positive(), historias: z.array(publicacion).min(1) });
export const portada = lote.extend({
	anios: z.array(z.string().regex(/^20\d\d$/)).min(1),
}).refine(p => p.historias.every(h => (h.desdeVersion ?? 1) <= p.version) &&
	new Set(p.historias.map(h => h.id)).size === p.historias.length &&
	p.historias.every(h => p.anios.includes(anioDe(h.slug)!)) &&
	p.anios.every((a,i) => !i || a < p.anios[i-1]));
export type Portada = z.infer<typeof portada>;

export const anual = (anio: string) => lote.refine(l => {
	const revisiones = new Map<string, number>();
	return l.historias.every(h => {
		const clave = slugDe(h,1);
		revisiones.set(clave, (revisiones.get(clave) ?? 0) + 1);
		return (h.desdeVersion ?? 1) <= l.version && anioDe(h.slug) === anio && revisiones.get(clave) === h.revision;
	});
});
export type Anual = z.infer<typeof lote>;
export interface Archivo { indice: Portada; cortes: Record<string, Anual> }

function cambioAnterior(h: Hallazgo, anteriores: Publicacion[]) {
	const fecha = h.fuentes[0].fechaCorte;
	const previo = anteriores.findLast(p => p.id === h.id && p.fuentes[0].fechaCorte.slice(0,7) < fecha.slice(0,7));
	if (!previo) return;
	function porcentaje(p: Hallazgo) {
		const g = p.grafico;
		if (p.id === 'etapas' && g.tipo === 'etapas') return g.filas.find(f => f.nombre === 'Pagado')?.valor;
		if (['directa','directa-ofertas','entidades-directa'].includes(p.id) && g.tipo === 'waffle') return g.porcentaje;
	}
	const actual = porcentaje(h), antes = porcentaje(previo);
	if (actual === undefined || antes === undefined || Math.abs(actual - antes) < 0.05) return;
	return 'Frente a ' + formatFechaCorte(previo.fuentes[0].fechaCorte) + ', la proporción acumulada cambió ' +
		formatPP(actual - antes, { completo: true }) + '.';
}

// Los registros anteriores a la versión 3 ya estaban incluidos en el respaldo inicial.
export function combinarAnio(indice: Portada, anio: string, local?: Anual, remoto?: Anual) {
	const base = local?.historias.filter(h => (h.desdeVersion ?? 1) <= indice.version) ?? [];
	const adicionales = remoto?.historias.filter((h,i) => h.desdeVersion
		? h.desdeVersion <= indice.version : remoto.version <= indice.version || base[i]?.slug === h.slug) ?? [];
	const coinciden = (!local || (remoto?.version ?? 0) > local.version) &&
		base.every((h,i) => JSON.stringify(h) === JSON.stringify(adicionales[i]));
	const registros = new Map((coinciden ? adicionales : base).map(h => [h.slug,h]));
	for (const h of indice.historias) if (anioDe(h.slug) === anio) registros.set(h.slug,h);
	return [...registros.values()].reverse();
}

export function archivar(datos: Hallazgo[], publicada: string, previo?: Archivo): Archivo {
	const version = (previo?.indice.version ?? 0) + 1;
	const cortes = { ...previo?.cortes };
	const ultimos = new Map<string,string>();
	for (const lote of Object.values(cortes)) for (const h of lote.historias) {
		const fecha = h.fuentes[0].fechaCorte;
		if (fecha > (ultimos.get(h.id) ?? '')) ultimos.set(h.id, fecha);
	}
	const historias = datos.map(dato => {
		// Persistir solo los campos editoriales, sin arrastrar anexos completos en las fuentes.
		const h = historia.parse(dato);
		const fecha = h.fuentes[0].fechaCorte;
		const anio = fecha.slice(0,4);
		const anteriores = cortes[anio]?.historias ?? [];
		const ultima = anteriores.findLast(p => slugDe(p,1) === slugDe(h,1));
		if (fecha < (ultimos.get(h.id) ?? '')) throw Error('Retroceso de corte en ' + h.id);
		if (ultima && JSON.stringify(historia.parse(ultima)) === JSON.stringify(h)) return ultima;
		const revision = (ultima?.revision ?? 0) + 1;
		const nueva = publicacion.parse({ ...h, publicada, revision, desdeVersion: version,
			cambio: cambioAnterior(h, anteriores), slug: slugDe(h, revision) });
		cortes[anio] = { version, historias: [...anteriores, nueva] };
		return nueva;
	});
	const anios = Object.keys(cortes).sort().reverse();
	if (previo && JSON.stringify(previo.indice.historias) === JSON.stringify(historias)) return previo;
	return { indice: portada.parse({ version, historias, anios }), cortes };
}
