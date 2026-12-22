import type { APIRoute } from 'astro';
import { pngSocial } from '../../../lib/pngSocial';
import { imagenFicha } from '../../../lib/mapaSocial';
import { porCodigo } from '../../../lib/territorios';

export const prerender = false;

export const GET: APIRoute = ({ params, url }) => {
	const municipio = porCodigo.get(params.codigo ?? '');
	if (!municipio) return new Response('Municipio no encontrado', { status: 404 });
	return pngSocial(url, imagenFicha(municipio));
};
