export const prerender = false;

import type { APIRoute } from 'astro';
import verificacionesFallback from '../../data/verificaciones.json';
import { getKvJson } from '../../lib/kv';
import { parseVerificaciones, type VerificacionDebate } from '../../lib/schemas';
import { calcularVerificacionCard } from '../../lib/verificaciones';

const CACHE_HEADERS = {
	'Content-Type': 'application/json; charset=utf-8',
	'Cache-Control': 'public, max-age=60, s-maxage=300, stale-while-revalidate=600',
};

export const GET: APIRoute = async ({ locals }) => {
	const desdeKv = await getKvJson<unknown>('verificaciones:latest', locals);
	let source: 'kv' | 'snapshot' = 'snapshot';
	let base: VerificacionDebate[];

	if (desdeKv !== null) {
		try {
			base = parseVerificaciones(desdeKv);
			source = 'kv';
		} catch {
			base = parseVerificaciones(verificacionesFallback);
		}
	} else {
		base = parseVerificaciones(verificacionesFallback);
	}

	const items = base.map(calcularVerificacionCard);

	return new Response(JSON.stringify({ source, items }), {
		status: 200,
		headers: {
			...CACHE_HEADERS,
			'X-Colombobos-Source': source,
		},
	});
};
