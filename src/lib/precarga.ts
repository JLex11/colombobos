import { manifest } from 'virtual:astro:manifest';

// Astro genera nombres con hash. Una isla puede tener tanto una entrada como un módulo compartido.
const modulos = import.meta.env.PROD
	? [...manifest.assets].filter(ruta => ruta.startsWith('/_astro/') && ruta.endsWith('.js'))
	: [];

export function precarga(...islas: string[]) {
	const nombres = new Set(['client', 'svelte', 'cifras-ui', ...islas]);
	return modulos.filter(ruta => nombres.has(ruta.slice('/_astro/'.length).split('.')[0]));
}
