import type { APIRoute } from 'astro';
import { datosDepartamento } from '../../../lib/atlas';
import { departamentos } from '../../../lib/territorios';

export const prerender = false;
export const GET: APIRoute = ({ params, locals, url }) => {
	const id = params.id;
	if (!id || !Object.hasOwn(departamentos, id)) return new Response(null, { status:404 });
	const { zonas, version } = locals.atlas;
	if (url.searchParams.get('v') !== version) {
		return new Response(null, { status:409, headers:{ 'Cache-Control':'no-store' } });
	}
	return Response.json(datosDepartamento(id, zonas), {
		headers:{ 'Cache-Control':'public, max-age=86400' },
	});
};
