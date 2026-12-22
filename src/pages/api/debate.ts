import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { autorizar } from '../../lib/publicacion';
import { candidatas, clasificar } from '../../lib/hallazgos/debate';
import type { WorkersAiLike } from '../../lib/noticias-ia';

export const prerender = false;

export const POST: APIRoute = async ({ request }) => {
	const error = await autorizar(request, 'debate');
	if (error) return error;
	const bytes = Number(request.headers.get('content-length'));
	if (!bytes || bytes > 48000) return new Response(null, { status: 413 });
	const lote = candidatas.safeParse(await request.json().catch(() => null));
	if (!lote.success) return new Response(null, { status: 422 });
	try {
		const propuestas = await clasificar(lote.data, env.AI as unknown as WorkersAiLike);
		return Response.json(propuestas, { headers: { 'Cache-Control': 'no-store' } });
	} catch {
		return new Response('Workers AI no produjo una respuesta válida', { status: 502 });
	}
};
