// @ts-check

import { origenPublico } from './src/site.mjs';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import { defineConfig, fontProviders } from 'astro/config';

import cloudflare from '@astrojs/cloudflare';
import tailwindcss from '@tailwindcss/vite';
import svelte from '@astrojs/svelte';

// https://astro.build/config
export default defineConfig({
	site: origenPublico(process.env.PUBLIC_SITE_URL),
	integrations: [mdx(), sitemap(), svelte()],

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
