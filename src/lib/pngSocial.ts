import { env } from 'cloudflare:workers';
import { initWasm, Resvg } from '@resvg/resvg-wasm';
import wasm from '@resvg/resvg-wasm/index_bg.wasm';

let motor: Promise<void> | undefined;

export async function recurso(url: URL, ruta: string) {
	const r = await env.ASSETS.fetch(new URL(ruta, url).href);
	if (!r.ok) throw Error('No se pudo leer ' + ruta);
	return r;
}

export async function pngSocial(url: URL, contenido: string) {
	const [fuente] = await Promise.all([
		recurso(url, '/Geist-Bold.ttf').then(r => r.arrayBuffer()), motor ??= initWasm(wasm),
	]);
	const svg = new Resvg(contenido,{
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
}
