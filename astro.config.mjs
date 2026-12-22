// @ts-check

import { origenPublico } from './src/site.mjs';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import { defineConfig, fontProviders } from 'astro/config';

import cloudflare from '@astrojs/cloudflare';
import tailwindcss from '@tailwindcss/vite';
import svelte from '@astrojs/svelte';

import ciudades from './src/data/municipios.json' with { type: 'json' };
import territorios from './src/data/territorios.json' with { type: 'json' };
import fechas from './src/data/fechas-fichas.json' with { type: 'json' };
import { rutaDepartamento, rutaMunicipal } from './src/lib/rutasMunicipales.mjs';

const site = origenPublico(process.env.PUBLIC_SITE_URL);
/** @type {Record<string, string>} */
const cambios = fechas.cambios;
const modificacion = new Map(territorios.municipios.map(([codigo, nombre]) => {
	const id = String(codigo);
	const depto = Reflect.get(territorios.departamentos, id.slice(0, 2));
	return [site + rutaMunicipal(depto, String(nombre)), cambios[id] ?? fechas.inicial];
}));
if (modificacion.size !== territorios.municipios.length) throw Error('Hay rutas municipales duplicadas');

for (const [codigo] of territorios.municipios) {
	const id = String(codigo);
	if (id.startsWith('11')) continue;
	const ruta = site + rutaDepartamento(Reflect.get(territorios.departamentos, id.slice(0, 2)));
	const fecha = cambios[id] ?? fechas.inicial;
	if (fecha > (modificacion.get(ruta) ?? '')) modificacion.set(ruta, fecha);
}

export default defineConfig({
	site,
	integrations: [mdx(), sitemap({
		customPages: ciudades.map(m => site + '/tu-ciudad/' + m.slug + '/'),
		serialize(item) {
			const fecha = modificacion.get(item.url);
			if (fecha) item.lastmod = fecha;
			return item;
		},
	}), svelte()],

	fonts: [
		{
			provider: fontProviders.google(),
			name: 'Inter',
			cssVariable: '--font-inter',
			weights: [400, 500, 600, 700],
			styles: ['normal'],
			fallbacks: ['system-ui', 'sans-serif'],
		},
		{
			provider: fontProviders.google(),
			name: 'Geist',
			cssVariable: '--font-geist',
			weights: [500, 600, 700],
			styles: ['normal'],
			fallbacks: ['Inter', 'system-ui', 'sans-serif'],
		},
	],

	adapter: cloudflare(),

	vite: {
		plugins: [tailwindcss(), {
			name: 'exclude-bun-tests-from-dependency-scan',
			// Astro escanea src completo, pero bun:test solo existe en el ejecutor de Bun.
			configEnvironment: {
				order: 'post',
				handler(name) {
					if (['astro', 'ssr', 'prerender'].includes(name)) {
						return { optimizeDeps: { entries: ['!**/*.test.ts'] } };
					}
				},
			},
		}],
	},
});
