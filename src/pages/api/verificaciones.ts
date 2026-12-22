export const prerender = false;

import type { APIRoute } from 'astro';
import { verificacionesPara, respaldo } from '../../lib/cifras';
import { leerCifras } from '../../lib/actualizar';
import { calcularVerificacionCard } from '../../lib/verificaciones';

const CACHE_HEADERS = {
	'Content-Type': 'application/json; charset=utf-8',
	'Cache-Control': 'public, max-age=60, s-maxage=300, stale-while-revalidate=600',
};

export const GET: APIRoute = async ({ locals }) => {
	const datos = await leerCifras(locals);
	const source = datos===respaldo?'snapshot':'kv';
	const base = verificacionesPara(datos);
	const items = base.map(calcularVerificacionCard);

	return new Response(JSON.stringify({ source, items }), {
		status: 200,
		headers: {
			...CACHE_HEADERS,
			'X-Colombobos-Source': source,
		},
	});
};
