export const prerender = false;

import type { APIRoute } from 'astro';
import { ciudadesPara, leerContratos } from '../../../lib/ciudades';
import { leerCorteMunicipal } from '../../../lib/corteMunicipal';
import { porCodigo } from '../../../lib/territorios';
import type { MunicipioResumen } from '../../../lib/schemas';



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
	const corte = await leerCorteMunicipal(locals);
	const municipios = ciudadesPara(corte?.zonas);

	const local = municipios.find(
		(m) =>
			m.slug === clave ||
			m.codigoDane === clave ||
			normalizarClave(m.nombre) === clave,
	);

	const lote = local ? await leerContratos(local.slug,locals) : null;
	const resultado = local && {...local,contratosDestacados:lote?.contratos??[],consultaSecop:lote?.consulta};

	if (!resultado) {
		const zona = corte?.zonas.find(m=>m.id===clave) ?? porCodigo.get(clave);
		if (zona) return Response.json({ ...zona, codigoDane:zona.id, fechaCorte:'2025-12-31',
			consulta:corte?.consulta, fuente:'DNP · MapaInversiones, OEC, DANE y SECOP II',
			urlOficial:'https://www.datos.gov.co/d/u3qu-swda' },
			{headers:{...CACHE_HEADERS,'X-Colombobos-Source':corte?'kv':'snapshot'}});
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
			'X-Colombobos-Source': corte ? 'kv' : 'snapshot',
			'X-Colombobos-SECOP': lote?.origen ?? 'snapshot',
		},
	});
};
