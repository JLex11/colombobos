export const prerender = false;

import type { APIRoute } from 'astro';
import { municipios, leerContratos } from '../../lib/ciudades';
import { DATASET_SECOP_CONTRATOS, NOTA_PAGOS_SECOP } from '../../lib/fuentes';
import type { ContratoSecop, MunicipioResumen } from '../../lib/schemas';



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
		const lote = await leerContratos('latest',locals);
		const desdeKv = lote?.contratos;
		const contratosBase =
			desdeKv ??
			municipios
				.flatMap((m) => m.contratosDestacados)
				.sort((a, b) => b.fechaFirma.localeCompare(a.fechaFirma));

		return new Response(
			JSON.stringify({
				municipio: null,
				fuente: `SECOP II · datos.gov.co (${DATASET_SECOP_CONTRATOS})`,
				notaPagos: NOTA_PAGOS_SECOP, consulta:lote?.consulta,
				contratos: contratosBase.slice(0, limit),
			}),
			{
				status: 200,
				headers: {
					...CACHE_HEADERS,
					'X-Colombobos-Source': lote?.origen ?? 'snapshot',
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

	const lote = await leerContratos(encontrado.slug,locals);
	const desdeKv = lote?.contratos;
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
			notaPagos: NOTA_PAGOS_SECOP, consulta:lote?.consulta,
			contratos,
		}),
		{
			status: 200,
			headers: {
				...CACHE_HEADERS,
				'X-Colombobos-Source': lote?.origen ?? 'snapshot',
			},
		},
	);
};
