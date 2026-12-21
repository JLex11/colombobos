import type { APIRoute } from 'astro';
import {
	construirPayloadPersonalizado,
	construirPayloadTarjeta,
	construirTarjetaSvg,
	tieneParamsPersonalizados,
} from '../../lib/tarjeta-svg';

export const prerender = false;

export const GET: APIRoute = ({ url }) => {
	const dato = url.searchParams.get('dato');
	const nominal = url.searchParams.get('nominal');
	const real = url.searchParams.get('real');
	const brecha = url.searchParams.get('brecha');
	const formato = url.searchParams.get('formato');
	const tema = url.searchParams.get('tema');
	const casaParam = url.searchParams.get('casa');

	const incluirCasa = casaParam !== '0' && casaParam !== 'false';

	const payload = tieneParamsPersonalizados({ dato, nominal, real, brecha })
		? construirPayloadPersonalizado({
				dato,
				nominal,
				real,
				brecha,
				formato,
				tema,
				incluirCasa,
			})
		: construirPayloadTarjeta({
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
