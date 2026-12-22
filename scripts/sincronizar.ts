import { ejecutarSincronizacionCron } from '../src/lib/cron';
import { sincronizarMunicipios } from '../src/lib/sincronizarMunicipios';
import { archivosFichas } from './fichas';
import { claveMunicipal, type CorteMunicipal } from '../src/lib/corteMunicipal';
import { validarDatos, type Datos } from '../src/lib/cifras';
import type { KvStoreLike } from '../src/lib/kv';

const destino = 'https://colombobos.anime-api.workers.dev/api/sincronizar';
const tarea = process.argv[2];
if (tarea !== 'nacional' && tarea !== 'municipios') throw Error('Indica nacional o municipios');
const publicar = process.argv.includes('--publicar');
const inicial = tarea === 'nacional' ? 'cifras:v2' : claveMunicipal;
const token = process.env.SOCRATA_APP_TOKEN || undefined;

async function identidad() {
	const url = new URL(process.env.ACTIONS_ID_TOKEN_REQUEST_URL!);
	url.searchParams.set('audience', destino);
	const r = await fetch(url, {
		headers: { Authorization: 'Bearer ' + process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN },
		redirect: 'error', signal: AbortSignal.timeout(15000),
	});
	if (!r.ok) throw Error('GitHub OIDC HTTP ' + r.status);
	const { value } = await r.json();
	if (typeof value !== 'string' || !value) throw Error('Falta la identidad de GitHub');
	console.log('::add-mask::' + value);
	return value;
}

async function remoto(clave: string, jwt: string, body?: string) {
	const method = body === undefined ? 'GET' : 'PUT';
	const r = await fetch(destino + '?clave=' + encodeURIComponent(clave), {
		method, body, redirect: 'error', signal: AbortSignal.timeout(30000),
		headers: { Authorization: 'Bearer ' + jwt, 'Content-Type': 'application/json' },
	});
	if (r.status !== (body === undefined ? 200 : 204)) throw Error(method + ' ' + clave + ' HTTP ' + r.status);
	return r;
}

// Leer antes de procesar. Una falla de acceso nunca se interpreta como un KV vacío.
const previo = publicar ? await (await remoto(inicial, await identidad())).json() : null;
if (previo && tarea === 'nacional') validarDatos(previo as Datos);
const lotes = new Map<string, string>();
const kv: KvStoreLike = {
	async get(k) { return lotes.has(k) ? JSON.parse(lotes.get(k)!) : k === inicial ? previo : null; },
	async put(k, v) { lotes.set(k, v); },
};

const errores: string[] = [];
if (tarea === 'municipios') {
	await sincronizarMunicipios(kv, token);
	if (!lotes.size) console.log('El corte municipal tiene menos de 23 horas.');
} else {
	const resultado = await ejecutarSincronizacionCron({ DATA_KV: kv, SOCRATA_APP_TOKEN: token });
	errores.push(...resultado.errores);
	console.log('Verificaciones:', resultado.totalVerificaciones, 'Ciudades:', resultado.ciudadesActualizadas.length);
}

const jwt = publicar && lotes.size ? await identidad() : '';
for (const [clave, valor] of lotes) {
	try {
		if (publicar) await remoto(clave, jwt, valor);
		console.log(publicar ? 'Publicado' : 'Validado localmente', clave, Buffer.byteLength(valor), 'bytes');
	} catch (error) {
		errores.push(String(error));
	}
}
if (errores.length) throw Error(errores.join('\n'));

// También reintenta el commit si KV se publicó pero el push anterior falló.
if (publicar && tarea === 'municipios' && process.argv.includes('--fichas')) {
	const corte = await kv.get(claveMunicipal, 'json') as CorteMunicipal;
	const archivos = await archivosFichas(corte);
	for (const [ruta, contenido] of archivos) await Bun.write(ruta, contenido);
	console.log('Archivos municipales con cambios:', archivos.size);
}
