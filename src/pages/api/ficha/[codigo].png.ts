import type { APIRoute } from 'astro';
import { pngSocial } from '../../../lib/pngSocial';
import { regiones, resumen } from '../../../lib/departamentos';
import { imagenFicha, imagenTerritorial } from '../../../lib/mapaSocial';
import { porCodigo } from '../../../lib/territorios';

export const prerender = false;

export const GET: APIRoute = ({ params, url }) => {
	const grupo = regiones.find(d => d.id === params.codigo);
	if (grupo) {
		const datos = resumen(grupo.ciudades);
		return pngSocial(url, imagenTerritorial(grupo.nombre, grupo.ciudades.length + ' municipios', datos.referencia, datos.pago.valor));
	}
	const municipio = porCodigo.get(params.codigo ?? '');
	if (!municipio) return new Response('Municipio no encontrado', { status: 404 });
	return pngSocial(url, imagenFicha(municipio));
};
