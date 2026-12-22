/** @param {string} [valor] */
export function origenPublico(valor = 'https://colombobos.anime-api.workers.dev') {
	const url = new URL(valor);
	if (url.protocol !== 'https:' || url.username || url.password || url.href !== url.origin + '/') {
		throw new Error('PUBLIC_SITE_URL debe ser un origen HTTPS sin ruta, credenciales, parámetros ni fragmento.');
	}
	return url.origin;
}
