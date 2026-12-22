import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { initWasm, Resvg } from '@resvg/resvg-wasm';
import wasm from '@resvg/resvg-wasm/index_bg.wasm';
import { leerCorteMunicipal } from '../../lib/corteMunicipal';
import { comparacionMunicipal } from '../../lib/comparacionMunicipal';
import { municipios } from '../../lib/territorios';
import { imagenComparacion, type Limites } from '../../lib/mapaSocial';

export const prerender = false;
let motor:Promise<void> | undefined;

export const GET:APIRoute = async ({url,locals}) => {
	const corte = await leerCorteMunicipal(locals);
	const par = comparacionMunicipal(url.searchParams,corte?.zonas ?? municipios);
	if (!par) return new Response('Comparación no válida',{status:400});

	async function recurso(ruta:string) {
		const r = await env.ASSETS.fetch(new URL(ruta,url).href);
		if (!r.ok) throw Error('No se pudo leer '+ruta);
		return r;
	}
	async function limites(id:string) {
		const r = await recurso('/territorios/'+id+'.json');
		return r.json<Limites>();
	}
	const a = limites(par.primero.depto);
	const b = par.segundo.depto === par.primero.depto ? a : limites(par.segundo.depto);
	const [primera,segunda,fuente] = await Promise.all([
		a,b,recurso('/Geist-Bold.ttf').then(r=>r.arrayBuffer()),motor ??= initWasm(wasm)
	]);
	const svg = new Resvg(imagenComparacion(par,primera,segunda),{
		font:{fontBuffers:[new Uint8Array(fuente)],defaultFontFamily:'Geist'}
	});
	try {
		const imagen = svg.render();
		try {
			return new Response(new Uint8Array(imagen.asPng()),{headers:{
				'Content-Type':'image/png',
				'Cache-Control':'public, max-age=3600, s-maxage=21600',
			}});
		} finally { imagen.free(); }
	} finally { svg.free(); }
};
