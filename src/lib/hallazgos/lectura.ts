import respaldo from '../../data/hallazgos/portada.json';
import { getKvJson } from '../kv';
import { anual, combinarAnio, claveAnual, clavePortada, portada, type Portada } from './archivo';

const local = portada.parse(respaldo);
const archivos = import.meta.glob('../../data/hallazgos/20*.json', { import: 'default' });

export async function leerPortada(locals: unknown) {
	const r = portada.safeParse(await getKvJson(clavePortada, locals));
	return r.success && r.data.version > local.version && local.anios.every(a => r.data.anios.includes(a)) ? r.data : local;
}

export async function leerAnio(locals: unknown, indice: Portada, anio: string) {
	if (!indice.anios.includes(anio)) return [];
	const esquema = anual(anio);
	const remoto = esquema.safeParse(await getKvJson(claveAnual(anio), locals));
	const cargar = archivos[`../../data/hallazgos/${anio}.json`];
	const base = cargar ? esquema.parse(await cargar()) : undefined;
	return combinarAnio(indice, anio, base, remoto.success ? remoto.data : undefined);
}
