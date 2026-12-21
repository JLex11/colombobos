import type { APIRoute } from 'astro';
import { construirPayloadTarjeta, construirTarjetaSvg } from '../../lib/tarjeta-svg';

export const prerender = false;

export const GET: APIRoute = ({ url }) => {
	const dato = url.searchParams.get('dato');
	const formato = url.searchParams.get('formato');
	const tema = url.searchParams.get('tema');
	const casaParam = url.searchParams.get('casa');

	const incluirCasa = casaParam !== '0' && casaParam !== 'false';

	const payload = construirPayloadTarjeta({
		dato,
		formato,
		tema,
		incluirCasa,
	});
	const svg = construirTarjetaSvg(payload);

	return new Response(svg, {
		status: 200,
		headers: {
			'Content-Type': 'image/svg+xml; charset=utf-8',
			'Cache-Control': 'public, max-age=300, s-maxage=3600',
			'X-Content-Type-Options': 'nosniff',
		},
	});
};
