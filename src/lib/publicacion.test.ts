import { expect, test } from 'bun:test';
import { generateKeyPair, SignJWT } from 'jose';
import { autorizar, publicar } from './publicacion';
import { respaldo } from './cifras';
import indice from '../data/hallazgos/portada.json';
import { clavePortada, claveAnual } from './hallazgos/archivo';

const url = 'https://colombobos.anime-api.workers.dev/api/sincronizar';
const { publicKey, privateKey } = await generateKeyPair('RS256');
const resolver = async () => publicKey;

test('el Worker limita la publicación del archivo a claves y lotes compatibles', async () => {
	const kv = { async get() { return null; }, async put() {} };
	const enviar = async (clave: string, contenido: unknown) =>
		(await publicar(await solicitud({}, clave, JSON.stringify(contenido)), kv, resolver)).status;
	const anio = indice.anios[0];
	const lote = await Bun.file('src/data/hallazgos/' + anio + '.json').json();
	expect(await enviar(clavePortada, indice)).toBe(204);
	expect(await enviar(claveAnual(anio), lote)).toBe(204);
	expect(await enviar(claveAnual('2001'), lote)).toBe(422);
	expect(await enviar(claveAnual('otros'), lote)).toBe(404);
	expect(await enviar(clavePortada, {})).toBe(422);
});

async function solicitud(cambios = {}, clave = 'cifras:v2', body?: string, audiencia = url) {
	const token = await new SignJWT({
		repository_id: '1506285583', ref: 'refs/heads/main', event_name: 'schedule',
		workflow_ref: 'JLex11/colombobos/.github/workflows/datos.yml@refs/heads/main',
		...cambios,
	}).setIssuer('https://token.actions.githubusercontent.com').setAudience(audiencia)
		.setIssuedAt().setExpirationTime('5m').setProtectedHeader({ alg:'RS256' }).sign(privateKey);
	const headers = new Headers({ Authorization: 'Bearer ' + token });
	if (body) headers.set('Content-Length', String(Buffer.byteLength(body)));
	return new Request(url + '?clave=' + clave, { headers, method:body ? 'PUT' : 'GET', body });
}

test('el Worker rechaza cambios de la misma versión y admite reintentos sin escribir', async () => {
	const kv = { async get() { return JSON.stringify(indice); }, async put() { throw Error('Escritura inesperada'); } };
	const enviar = async (valor: typeof indice) =>
		(await publicar(await solicitud({}, clavePortada, JSON.stringify(valor)), kv, resolver)).status;
	expect(await enviar(indice)).toBe(204);
	const otra = structuredClone(indice);
	otra.historias[0].resumen += ' Cambio';
	expect(await enviar(otra)).toBe(409);
});

test('el flujo de titulares tiene su propia audiencia y no puede modificar KV', async () => {
	const cambio = { workflow_ref: 'JLex11/colombobos/.github/workflows/debate.yml@refs/heads/main' };
	const destino = url.replace('sincronizar','debate');
	expect(await autorizar(await solicitud(cambio,undefined,undefined,destino),'debate',resolver)).toBeNull();
	expect((await autorizar(await solicitud(cambio),'datos',resolver))?.status).toBe(403);
	expect((await autorizar(await solicitud(cambio),'debate',resolver))?.status).toBe(401);
	expect((await autorizar(await solicitud({},undefined,undefined,destino),'debate',resolver))?.status).toBe(403);
});

test('solo el flujo de datos de main puede publicar cortes válidos en sus claves', async () => {
	let valor: string | null = null;
	const kv = {
		async get() { return valor; },
		async put(_: string, v: string) { valor = v; },
	};
	const datos = JSON.stringify(respaldo);
	expect((await publicar(new Request(url+'?clave=cifras:v2'),kv,resolver)).status).toBe(401);
	for (const cambio of [{ref:'refs/heads/dev'}, {repository_id:'otro'}, {workflow_ref:'otro'}, {event_name:'pull_request'}]) {
		expect((await publicar(await solicitud(cambio,undefined,datos),kv,resolver)).status).toBe(403);
	}
	expect((await publicar(await solicitud({},'otra',datos),kv,resolver)).status).toBe(404);
	expect((await publicar(await solicitud({},undefined,'{}'),kv,resolver)).status).toBe(422);
	expect(valor).toBeNull();
	expect((await publicar(await solicitud({event_name:'workflow_dispatch'},undefined,datos),kv,resolver)).status).toBe(204);
	expect(await (await publicar(await solicitud(),kv,resolver)).json()).toEqual(respaldo);
});
