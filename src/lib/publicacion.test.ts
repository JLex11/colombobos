import { expect, test } from 'bun:test';
import { generateKeyPair, SignJWT } from 'jose';
import { publicar } from './publicacion';
import { respaldo } from './cifras';

const url = 'https://colombobos.anime-api.workers.dev/api/sincronizar';
const { publicKey, privateKey } = await generateKeyPair('RS256');
const resolver = async () => publicKey;

async function solicitud(cambios = {}, clave = 'cifras:v2', body?: string) {
	const token = await new SignJWT({
		repository_id: '1506285583', ref: 'refs/heads/main', event_name: 'schedule',
		workflow_ref: 'JLex11/colombobos/.github/workflows/datos.yml@refs/heads/main',
		...cambios,
	}).setIssuer('https://token.actions.githubusercontent.com').setAudience(url)
		.setIssuedAt().setExpirationTime('5m').setProtectedHeader({ alg:'RS256' }).sign(privateKey);
	const headers = new Headers({ Authorization: 'Bearer ' + token });
	if (body) headers.set('Content-Length', String(Buffer.byteLength(body)));
	return new Request(url + '?clave=' + clave, { headers, method:body ? 'PUT' : 'GET', body });
}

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
