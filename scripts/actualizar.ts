import { ejecutarSincronizacionCron } from '../src/lib/cron';
import { respaldo, validarDatos, type Datos } from '../src/lib/cifras';
import type { ContratoSecop } from '../src/lib/schemas';
import ciudades from '../src/data/municipios.json';
import secopLocal from '../src/data/secop.json';

type Lote = { consulta: string; contratos: ContratoSecop[] };

export function archivosNacionales(store: Map<string, unknown>) {
	const datos = validarDatos(store.get('cifras:v2') as Datos);
	if (datos.pgn.fecha !== datos.referencia.fecha || datos.pgn.fecha < respaldo.pgn.fecha
		|| datos.dian.fecha < respaldo.dian.fecha) throw Error('Corte nacional atrasado o sin IPC del mismo mes');

	const secop: Record<string, Lote> = {};
	for (const { slug } of ciudades) {
		const lote = store.get('secop:v2:' + slug) as Lote | undefined;
		const previo = secopLocal[slug as keyof typeof secopLocal];
		if (!lote || lote.contratos.length < 5 || lote.consulta.slice(0, 10) < previo.consulta)
			throw Error('Respaldo SECOP incompleto o atrasado para ' + slug);
		const contratos = lote.contratos.slice(0, 5);
		// Conservar la fecha de cada ciudad mientras sus cinco contratos sigan iguales.
		secop[slug] = Bun.deepEquals(contratos, previo.contratos)
			? previo : { consulta: lote.consulta.slice(0, 10), contratos };
	}

	const archivos = new Map<string, string>();
	function agregar(nombre: string, nuevo: unknown, previo: unknown) {
		if (!Bun.deepEquals(nuevo, previo))
			archivos.set('src/data/' + nombre + '.json', JSON.stringify(nuevo, null, '\t') + '\n');
	}
	agregar('secop', Object.fromEntries(Object.entries(secop).sort()), secopLocal);
	agregar('dian', datos.dian, respaldo.dian);
	agregar('pgn', datos.pgn, respaldo.pgn);
	agregar('referencias', datos.referencia, respaldo.referencia);
	return archivos;
}

if (import.meta.main) {
	const store = new Map<string, unknown>();
	const kv = {
		get: async (k: string) => store.get(k),
		put: async (k: string, v: string) => { store.set(k, JSON.parse(v)); },
	};
	const resultado = await ejecutarSincronizacionCron({ DATA_KV: kv, SOCRATA_APP_TOKEN: process.env.SOCRATA_APP_TOKEN });
	if (resultado.errores.length || !resultado.pgnActualizado) throw Error(resultado.errores.join('\n') || 'Falta el PGN');
	const archivos = archivosNacionales(store);
	for (const [ruta, contenido] of archivos) await Bun.write(ruta, contenido);
	console.log('Respaldos nacionales con cambios:', [...archivos.keys()]);
}
