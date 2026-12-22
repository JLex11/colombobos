/** @param {string} nombre */
export function segmento(nombre) {
	return nombre.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
		.replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

/** @param {string} departamento @param {string} municipio */
export function partesFicha(departamento, municipio) {
	return { departamento: segmento(departamento), municipio: segmento(municipio) };
}

/** @param {string} departamento @param {string} municipio */
export function rutaMunicipal(departamento, municipio) {
	const partes = partesFicha(departamento, municipio);
	return '/tu-ciudad/' + partes.departamento + '/' + partes.municipio + '/';
}

/** @param {string} departamento */
export function rutaDepartamento(departamento) {
	return '/tu-ciudad/' + segmento(departamento) + '/';
}
