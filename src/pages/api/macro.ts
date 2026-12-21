export const prerender = false;

import type { APIRoute } from 'astro';
import macroFallback from '../../data/macro.json';
import { getKvJson } from '../../lib/kv';
import type { MacroSnapshot } from '../../lib/schemas';

const CACHE_HEADERS = {
	'Content-Type': 'application/json; charset=utf-8',
	'Cache-Control': 'public, max-age=60, s-maxage=300, stale-while-revalidate=600',
};

export const GET: APIRoute = async ({ locals }) => {
	const desdeKv = await getKvJson<MacroSnapshot>('macro:latest', locals);
	const data = desdeKv ?? macroFallback;

	return new Response(JSON.stringify(data), {
		status: 200,
		headers: {
			...CACHE_HEADERS,
			'X-Colombobos-Source': desdeKv ? 'kv' : 'snapshot',
		},
	});
};
