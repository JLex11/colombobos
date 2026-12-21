export const prerender = false;

import type { APIRoute } from 'astro';
import municipiosRaw from '../../data/municipios.json';
import { DATASET_SECOP_CONTRATOS, NOTA_PAGOS_SECOP } from '../../lib/fuentes';
import { getKvJson } from '../../lib/kv';
import type { ContratoSecop, MunicipioResumen } from '../../lib/schemas';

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

function buscarMunicipio(query: string): MunicipioResumen | undefined {
	const q = normalizarClave(query);
	return municipios.find(
		(m) =>
			m.slug === q ||
			m.codigoDane === q ||
			normalizarClave(m.nombre) === q ||
			normalizarClave(m.nombre).includes(q),
	);
}

export const GET: APIRoute = async ({ url, locals }) => {
	const municipioParam = (url.searchParams.get('municipio') ?? '').trim();
	const limitRaw = Number(url.searchParams.get('limit') ?? '10');
	const limit = Number.isFinite(limitRaw) ? Math.min(Math.max(Math.round(limitRaw), 1), 50) : 10;

	if (!municipioParam) {
		const desdeKv = await getKvJson<ContratoSecop[]>('secop:latest', locals);
		const contratosBase =
			desdeKv ??
			municipios
				.flatMap((m) => m.contratosDestacados)
				.sort((a, b) => b.valorContrato - a.valorContrato);

		return new Response(
			JSON.stringify({
				municipio: null,
				fuente: `SECOP II · datos.gov.co (${DATASET_SECOP_CONTRATOS})`,
				notaPagos: NOTA_PAGOS_SECOP,
				contratos: contratosBase.slice(0, limit),
			}),
			{
				status: 200,
				headers: {
					...CACHE_HEADERS,
					'X-Colombobos-Source': desdeKv ? 'kv' : 'snapshot',
				},
			},
		);
	}

	const encontrado = buscarMunicipio(municipioParam);
	if (!encontrado) {
		return new Response(
			JSON.stringify({
				error: 'Municipio no encontrado en el snapshot actual.',
				municipio: municipioParam,
				disponibles: municipios.map((m) => ({ slug: m.slug, nombre: m.nombre, codigoDane: m.codigoDane })),
			}),
			{
				status: 404,
				headers: { 'Content-Type': 'application/json; charset=utf-8' },
			},
		);
	}

	const desdeKv = await getKvJson<ContratoSecop[]>(`secop:${encontrado.slug}`, locals);
	const contratos = (desdeKv ?? encontrado.contratosDestacados).slice(0, limit);

	return new Response(
		JSON.stringify({
			municipio: {
				slug: encontrado.slug,
				codigoDane: encontrado.codigoDane,
				nombre: encontrado.nombre,
				departamento: encontrado.departamento,
			},
			fuente: `SECOP II · datos.gov.co (${DATASET_SECOP_CONTRATOS})`,
			notaPagos: NOTA_PAGOS_SECOP,
			contratos,
		}),
		{
			status: 200,
			headers: {
				...CACHE_HEADERS,
				'X-Colombobos-Source': desdeKv ? 'kv' : 'snapshot',
			},
		},
	);
};
