import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from 'jose';
import ciudades from '../data/municipios.json';
import { claveMunicipal } from './corteMunicipal';
import { validarDatos, type Datos } from './cifras';
interface Almacen {
	get(key: string, type: 'text'): Promise<string | null>;
	put(key: string, value: string): Promise<void>;
}

const emisor = 'https://token.actions.githubusercontent.com';
const llaves = createRemoteJWKSet(new URL(emisor + '/.well-known/jwks'));
const claves = new Set(['cifras:v2', claveMunicipal, 'secop:v2:latest',
	...ciudades.map(m => 'secop:v2:' + m.slug)]);

export async function publicar(request: Request, kv: Almacen, resolver: JWTVerifyGetKey = llaves) {
	const url = new URL(request.url);
	const clave = url.searchParams.get('clave') ?? '';
	const respuesta = (status: number, cuerpo?: string) =>
		new Response(cuerpo, { status, headers: { 'Cache-Control': 'no-store' } });
	if (!claves.has(clave)) return respuesta(404);
	const token = request.headers.get('Authorization')?.match(/^Bearer ([\w.-]+)$/)?.[1];
	if (!token) return respuesta(401);
	try {
		const { payload } = await jwtVerify(token, resolver, {
			issuer: emisor, audience: 'https://colombobos.anime-api.workers.dev/api/sincronizar',
			algorithms: ['RS256'], maxTokenAge: '5m', requiredClaims: ['exp'],
		});
		if (url.origin !== 'https://colombobos.anime-api.workers.dev' ||
			payload.repository_id !== '1506285583' || payload.ref !== 'refs/heads/main' ||
			payload.workflow_ref !== 'JLex11/colombobos/.github/workflows/datos.yml@refs/heads/main' ||
			!['schedule', 'workflow_dispatch'].includes(String(payload.event_name))) return respuesta(403);
	} catch {
		return respuesta(401);
	}
	if (request.method === 'GET') {
		const previo = await kv.get(clave, 'text');
		return respuesta(200, previo ?? 'null');
	}
	if (request.method !== 'PUT') return respuesta(405);
	const tamano = Number(request.headers.get('content-length'));
	if (!tamano || tamano > (clave === claveMunicipal ? 4_000_000 : 200_000)) return respuesta(413);
	const texto = await request.text();
	try {
		// Actions ya concilió los proyectos. Aquí se comprueba solo el contenedor recibido.
		const lote = JSON.parse(texto);
		if (clave === 'cifras:v2') validarDatos(lote as Datos);
		else if (new Date(lote.consulta).toISOString() !== lote.consulta ||
			(clave === claveMunicipal
				? !Array.isArray(lote.zonas) || !lote.zonas.length || Object.keys(lote.detalles).length !== lote.zonas.length
				: !Array.isArray(lote.contratos) || !lote.contratos.length)) return respuesta(422);
	} catch {
		return respuesta(422);
	}
	await kv.put(clave, texto);
	return respuesta(204);
}
