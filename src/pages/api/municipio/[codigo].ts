export const prerender = false;

import type { APIRoute } from 'astro';
import municipiosRaw from '../../../data/municipios.json';
import { getKvJson } from '../../../lib/kv';
import type { MunicipioResumen } from '../../../lib/schemas';

const municipios = municipiosRaw as MunicipioResumen[];

const CACHE_HEADERS = {
	'Content-Type': 'application/json; charset=utf-8',
	'Cache-Control': 'public, max-age=60, s-maxage=300, stale-while-revalidate=600',
};

function normalizarClave(valor: string): string {
	return valor
		.normalize('NFD')
		.replace(/[\u0300-\u036f]/g, '')
		.trim()
		.toLowerCase();
}

export const GET: APIRoute = async ({ params, locals }) => {
	const raw = params.codigo ?? '';
	const clave = normalizarClave(decodeURIComponent(raw));

	const local = municipios.find(
		(m) =>
			m.slug === clave ||
			m.codigoDane === clave ||
			normalizarClave(m.nombre) === clave,
	);

	const desdeKv =
		(await getKvJson<MunicipioResumen>(`municipio:${clave}`, locals)) ??
		(local ? await getKvJson<MunicipioResumen>(`municipio:${local.codigoDane}`, locals) : null);

	const resultado = desdeKv ?? local;

	if (!resultado) {
		return new Response(
			JSON.stringify({
				error: 'Municipio no encontrado.',
				codigo: raw,
				disponibles: municipios.map((m) => ({
					slug: m.slug,
					codigoDane: m.codigoDane,
					nombre: m.nombre,
				})),
			}),
			{
				status: 404,
				headers: { 'Content-Type': 'application/json; charset=utf-8' },
			},
		);
	}

	return new Response(JSON.stringify(resultado), {
		status: 200,
		headers: {
			...CACHE_HEADERS,
			'X-Colombobos-Source': desdeKv ? 'kv' : 'snapshot',
		},
	});
};
