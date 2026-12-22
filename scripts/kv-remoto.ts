const destino = 'https://colombobos.anime-api.workers.dev/api/sincronizar';

export async function identidad(audiencia = destino) {
	const url = new URL(process.env.ACTIONS_ID_TOKEN_REQUEST_URL!);
	url.searchParams.set('audience', audiencia);
	const r = await fetch(url, {
		headers: { Authorization: 'Bearer ' + process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN },
		redirect: 'error', signal: AbortSignal.timeout(15000),
	});
	if (!r.ok) throw Error('GitHub OIDC HTTP ' + r.status);
	const { value } = await r.json() as { value?: unknown };
	if (typeof value !== 'string' || !value) throw Error('Falta la identidad de GitHub');
	console.log('::add-mask::' + value);
	return value;
}

export async function remoto(clave: string, jwt: string, body?: string) {
	const method = body === undefined ? 'GET' : 'PUT';
	const r = await fetch(destino + '?clave=' + encodeURIComponent(clave), {
		method, body, redirect: 'error', signal: AbortSignal.timeout(30000),
		headers: { Authorization: 'Bearer ' + jwt, 'Content-Type': 'application/json' },
	});
	if (r.status !== (body === undefined ? 200 : 204)) throw Error(method + ' ' + clave + ' HTTP ' + r.status);
	return r;
}
