import type { APIRoute } from 'astro';
import {
	construirPayloadPersonalizado,
	construirPayloadTarjeta,
	construirTarjetaSvg,
	tieneParamsPersonalizados,
} from '../../lib/tarjeta-svg';

export const prerender = false;

import { leerCifras } from '../../lib/actualizar';
export const GET: APIRoute = async ({ url,locals }) => {
	const datos = await leerCifras(locals);
	const dato = url.searchParams.get('dato');
	const nominal = url.searchParams.get('nominal');
	const real = url.searchParams.get('real');
	const brecha = url.searchParams.get('brecha');
	const formato = url.searchParams.get('formato');
	const tema = url.searchParams.get('tema');
	const casaParam = url.searchParams.get('casa');

	const incluirCasa = casaParam !== '0' && casaParam !== 'false';

	const payload = tieneParamsPersonalizados({ dato, nominal, real, brecha })
		? construirPayloadPersonalizado({ datos,
				ipc: url.searchParams.get('ipc'),
				ingreso: url.searchParams.get('ingreso'),
				dato,
				nominal,
				real,
				brecha,
				formato,
				tema,
				incluirCasa,
			})
		: construirPayloadTarjeta({ datos,
				ingreso: url.searchParams.get('ingreso'),
				deuda: url.searchParams.get('deuda'),
				comparar: url.searchParams.get('comparar'),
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
