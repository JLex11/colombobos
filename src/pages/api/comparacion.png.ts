import type { APIRoute } from 'astro';
import { recurso, pngSocial } from '../../lib/pngSocial';
import { leerCorteMunicipal } from '../../lib/corteMunicipal';
import { comparacionMunicipal } from '../../lib/comparacionMunicipal';
import { municipios } from '../../lib/territorios';
import { imagenComparacion, type Limites } from '../../lib/mapaSocial';

export const prerender = false;

export const GET:APIRoute = async ({url,locals}) => {
	const corte = await leerCorteMunicipal(locals);
	const par = comparacionMunicipal(url.searchParams,corte?.zonas ?? municipios);
	if (!par) return new Response('Comparación no válida',{status:400});

	async function limites(id:string) {
		const r = await recurso(url, '/territorios/'+id+'.json');
		return r.json<Limites>();
	}
	const a = limites(par.primero.depto);
	const b = par.segundo.depto === par.primero.depto ? a : limites(par.segundo.depto);
	const [primera, segunda] = await Promise.all([a, b]);
	return pngSocial(url, imagenComparacion(par, primera, segunda));
};
