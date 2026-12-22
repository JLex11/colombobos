import { identidad, remoto } from './kv-remoto';
import { respaldo, validarDatos, type Datos } from '../src/lib/cifras';
import { detectar } from '../src/lib/hallazgos/motor';
import { anual, archivar, claveAnual, clavePortada, portada, type Archivo } from '../src/lib/hallazgos/archivo';
import directa from '../src/data/directa.json';

const carpeta = 'src/data/hallazgos';
const indice = carpeta + '/portada.json';
const ruta = (anio: string) => carpeta + '/' + anio + '.json';

export async function leerRespaldo(): Promise<Archivo> {
	const cabecera = portada.parse(await Bun.file(indice).json());
	const cortes: Archivo['cortes'] = {};
	for (const anio of cabecera.anios) {
		const lote = anual(anio).parse(await Bun.file(ruta(anio)).json());
		if (lote.version > cabecera.version) throw Error('Índice desactualizado');
		cortes[anio] = lote;
	}
	for (const h of cabecera.historias) {
		const registro = cortes[h.fuentes[0].fechaCorte.slice(0,4)].historias.find(p => p.slug === h.slug);
		if (JSON.stringify(registro) !== JSON.stringify(h)) throw Error('Falta el respaldo de ' + h.slug);
	}
	return { indice: cabecera, cortes };
}

type Intercambio = (clave: string, cuerpo?: string) => Promise<unknown>;
export async function publicarArchivo(archivo: Archivo, enviar: Intercambio) {
	// Verificar todos los años antes de escribir. Un reintento puede encontrar el año ya publicado.
	const cambios = new Map<string,string>();
	for (const [anio,lote] of Object.entries(archivo.cortes)) {
		const clave = claveAnual(anio);
		const guardado = await enviar(clave);
		if (guardado !== null) {
			const previo = anual(anio).parse(guardado);
			if (previo.version > lote.version || previo.historias.some((p,i) =>
				JSON.stringify(p) !== JSON.stringify(lote.historias[i]))) throw Error('Conflicto en ' + clave);
			if (JSON.stringify(previo) === JSON.stringify(lote)) continue;
			if (previo.version === lote.version) throw Error('Conflicto de versión en ' + clave);
		}
		cambios.set(clave, JSON.stringify(lote));
	}
	const valor = await enviar(clavePortada);
	const previa = valor === null ? null : portada.parse(valor);
	if (previa && (previa.version > archivo.indice.version || previa.anios.some(a => !archivo.cortes[a])))
		throw Error('La portada remota es más reciente');
	if (JSON.stringify(previa) !== JSON.stringify(archivo.indice)) {
		if (previa?.version === archivo.indice.version) throw Error('Conflicto de portada en la misma versión');
		cambios.set(clavePortada, JSON.stringify(archivo.indice));
	}
	for (const [clave,cuerpo] of cambios) {
		const limite = clave === clavePortada ? 200000 : 4000000;
		const bytes = Buffer.byteLength(cuerpo);
		if (bytes > limite) throw Error('Excede el límite de KV para ' + clave);
		if (bytes >= limite * 0.8) console.warn('::warning::Poco espacio en ' + clave);
	}
	for (const [clave, cuerpo] of cambios) await enviar(clave, cuerpo);
	return cambios.size;
}

async function preparar(datos: Datos, guardar: boolean) {
	validarDatos(datos);
	const previo = await Bun.file(indice).exists() ? await leerRespaldo() : undefined;
	const fecha = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Bogota' }).format(new Date());
	const archivo = archivar(detectar(datos), fecha, previo);
	for (const h of previo?.indice.historias ?? []) {
		if (!archivo.indice.historias.some(n => n.id === h.id))
			console.warn('::warning::Salió de portada ' + h.slug + '. Revisar el corte y la cobertura.');
	}
	console.log(archivo.indice.historias.length, 'vigentes. Versión', archivo.indice.version);
	if (!guardar) return;
	for (const [anio,lote] of Object.entries(archivo.cortes)) {
		if (lote !== previo?.cortes[anio]) await Bun.write(ruta(anio), JSON.stringify(lote, null, '\t') + '\n');
	}
	await Bun.write(indice, JSON.stringify(archivo.indice, null, '\t') + '\n');
	// Los insumos mensuales quedan en Git, fuera del paquete del Worker.
	for (const p of [datos.comparable, datos.pgn])
		await Bun.write(`historico/${p.fecha.slice(0,7)}/pgn.json`, JSON.stringify(p) + '\n');
	await Bun.write(`historico/${datos.referencia.fecha.slice(0,7)}/referencia.json`, JSON.stringify(datos.referencia) + '\n');
	await Bun.write(`historico/${datos.dian.fecha.slice(0,7)}/dian.json`, JSON.stringify(datos.dian) + '\n');
	await Bun.write(`historico/${directa.fechaCorte.slice(0,7)}/directa.json`, Bun.file('src/data/directa.json'));
	await leerRespaldo();
}

if (import.meta.main) {
	const modo = process.argv[2];
	if (modo === '--publicar') {
		const archivo = await leerRespaldo();
		const jwt = await identidad();
		const cambios = await publicarArchivo(archivo, async (clave,cuerpo) => {
			const respuesta = await remoto(clave,jwt,cuerpo);
			return cuerpo === undefined ? respuesta.json() : null;
		});
		console.log('Claves actualizadas:', cambios);
	} else if (modo === '--desde-kv') {
		const datos = await (await remoto('cifras:v2', await identidad())).json();
		if (!datos) throw Error('Falta el corte nacional en KV');
		await preparar(datos as Datos, true);
	} else if (!modo || modo === '--local') {
		await preparar(respaldo, modo === '--local');
	} else throw Error('Usa --local, --desde-kv o --publicar');
}
