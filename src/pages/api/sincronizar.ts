import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { publicar } from '../../lib/publicacion';

export const prerender = false;
export const GET: APIRoute = ({ request }) => publicar(request, env.DATA_KV);
export const PUT = GET;
