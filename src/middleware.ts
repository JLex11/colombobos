import { defineMiddleware } from 'astro:middleware';
import { versionAtlas } from './lib/atlas';
import { claveMunicipal, validarCorte } from './lib/corteMunicipal';
import { municipios, type Zona } from './lib/territorios';

declare global {
	namespace App {
		interface Locals {
			atlas: { zonas: Zona[]; consulta?: string; version: string };
		}
	}
}

export const onRequest = defineMiddleware(async ({ request, url, locals, isPrerendered }, next) => {
	const pagina = url.pathname === '/tu-ciudad' || url.pathname === '/tu-ciudad/';
	const datos = url.pathname.startsWith('/api/atlas/') && url.pathname !== '/api/atlas/indice.json';
	if (isPrerendered || (!pagina && !datos)) return next();

	// Una sola lectura. La clave del HTML cambia en cuanto KV sirve otro corte,
	// incluso si la corrección conserva la misma fecha de consulta.
	const { env } = await import('cloudflare:workers');
	let disponible = true;
	const raw = await env.DATA_KV.get(claveMunicipal, 'arrayBuffer').catch(() => {
		disponible = false;
		return null;
	});
	const version = await versionAtlas(import.meta.env.ATLAS_BUILD, raw);
	locals.atlas = { zonas:municipios, version };
	const publico = disponible && import.meta.env.PROD && request.method === 'GET' &&
		!request.headers.has('authorization') && !request.headers.has('cookie') &&
		(pagina ? !url.search : url.search === '?v=' + version);
	const cache = publico ? await caches.open('atlas').catch(() => null) : null;
	const clave = url.origin + url.pathname + '?v=' + version;
	const hit = await cache?.match(clave).catch(() => undefined);
	if (hit) return entregar(hit, 'HIT');

	if (raw) {
		try {
			const { zonas, consulta } = validarCorte(JSON.parse(new TextDecoder().decode(raw)));
			locals.atlas = { zonas, consulta, version };
		} catch {
			console.warn('Corte municipal inválido en KV, se usa el respaldo local');
			locals.atlas.version = await versionAtlas(import.meta.env.ATLAS_BUILD, null);
			disponible = false;
		}
	}
	const res = await next();
	if (!cache || !disponible || res.status !== 200 || res.headers.has('set-cookie')) return res;
	const copia = res.clone();
	copia.headers.set('Cache-Control','public, max-age=86400');
	locals.cfContext.waitUntil(cache.put(clave, copia).catch(() => console.warn('No se pudo guardar el atlas')));
	return entregar(res, 'MISS');

	function entregar(res: Response, estado: string) {
		const salida = new Response(res.body, res);
		salida.headers.set('X-Atlas-Cache', estado);
		if (pagina) salida.headers.set('Cache-Control','no-store');
		return salida;
	}
});
