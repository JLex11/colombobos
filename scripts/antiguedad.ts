import { appendFile } from 'node:fs/promises';
import ciudades from '../src/data/municipios.json';
import { origenPublico } from '../src/site.mjs';

export const limites = { pgnDias: 90, dianDias: 75, ipcDias: 45, secopHoras: 48, municipiosHoras: 72 };
const hora = 3600000;
const dia = 24 * hora;
type Revision = { fuente: string; fecha: string; edad: string; limite: string; alerta: string };

function revisar(fuente: string, fecha: unknown, ahora: number, maximo: number | null, unidad: 'días' | 'horas'): Revision {
	const corte = unidad === 'días';
	const limite = maximo === null ? 'Mismo corte que el PGN' : maximo + ' ' + unidad;
	const invalida = { fuente, fecha: '—', edad: '—', limite, alerta: 'Fecha ausente o inválida' };
	if (typeof fecha !== 'string') return invalida;
	const instante = Date.parse(fecha);
	if (!Number.isFinite(instante)) return invalida;
	const iso = new Date(instante).toISOString();
	if (fecha !== (corte ? iso.slice(0, 10) : iso)) return invalida;
	// Los cortes son fechas civiles de Colombia. Las consultas son instantes UTC.
	const edad = corte ? Math.floor((ahora - 5 * hora) / dia) - instante / dia : (ahora - instante) / hora;
	const alerta = edad < 0 ? 'Fecha futura' : maximo !== null && edad > maximo ? 'Superó el límite' : '';
	return { fuente, fecha, edad: edad.toFixed(corte ? 0 : 1) + ' ' + unidad, limite, alerta };
}

export async function revisarAntiguedad(solicitar = fetch, ahora = Date.now(), umbrales = limites) {
	const origen = origenPublico(process.env.PUBLIC_SITE_URL);
	async function consultar(fuente: string, ruta: string, evaluar: (datos: Record<string, unknown>) => Revision[]) {
		const fallo = (alerta: string) => [{ fuente, fecha: '—', edad: '—', limite: '—', alerta }];
		let respuesta: Response;
		try {
			respuesta = await solicitar(origen + ruta, { signal: AbortSignal.timeout(20000) });
		} catch {
			return fallo('La API no respondió');
		}
		if (!respuesta.ok) return fallo('HTTP ' + respuesta.status);
		const procedencia = respuesta.headers.get('X-Colombobos-Source');
		if (procedencia !== 'kv') return fallo(procedencia === 'snapshot'
			? 'La API usa el respaldo local. Revisar KV' : 'Origen de datos desconocido');
		const datos = await respuesta.json().catch(() => null);
		if (!datos || typeof datos !== 'object' || Array.isArray(datos)) return fallo('Respuesta inválida');
		return evaluar(datos);
	}

	const nacional = consultar('Datos nacionales', '/api/macro', datos => {
		function fecha(clave: string) {
			const bloque = datos[clave];
			return bloque && typeof bloque === 'object' && 'fecha' in bloque ? bloque.fecha : undefined;
		}
		const pgn = revisar('Presupuesto nacional', fecha('pgn'), ahora, umbrales.pgnDias, 'días');
		const dian = revisar('Recaudo DIAN', fecha('dian'), ahora, umbrales.dianDias, 'días');
		const referencia = fecha('referencia');
		const ipc = revisar('IPC comparable', referencia, ahora,
			referencia === pgn.fecha ? null : umbrales.ipcDias, 'días');
		if (ipc.fecha !== '—' && pgn.fecha !== '—' && ipc.fecha > pgn.fecha)
			ipc.alerta = 'El IPC es posterior al presupuesto';
		return [pgn, dian, ipc];
	});
	// Una ficha fuera de las seis capitales expone la consulta del lote municipal completo.
	const municipal = consultar('Municipios', '/api/municipio/05002', datos =>
		[revisar('Municipios', datos.consulta, ahora, umbrales.municipiosHoras, 'horas')]);
	const secop = [{ nombre: 'Resumen', slug: '' }, ...ciudades].map(({ nombre, slug }) => {
		const fuente = 'SECOP · ' + nombre;
		return consultar(fuente, '/api/secop?limit=1' + (slug ? '&municipio=' + slug : ''), datos =>
			[revisar(fuente, datos.consulta, ahora, umbrales.secopHoras, 'horas')]);
	});
	return (await Promise.all([nacional, municipal, ...secop])).flat();
}

if (import.meta.main) {
	const filas = await revisarAntiguedad();
	const resumen = [
		'## Antigüedad de los datos publicados',
		'| Fuente | Corte o consulta | Antigüedad | Límite | Estado |',
		'| --- | --- | --- | --- | --- |',
		...filas.map(f => `| ${f.fuente} | ${f.fecha} | ${f.edad} | ${f.limite} | ${f.alerta || 'Al día'} |`),
		'',
	].join('\n');
	console.log(resumen);
	if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, resumen);
	for (const f of filas.filter(f => f.alerta)) {
		console.error(`::error title=${f.fuente}::${f.alerta}. Fecha ${f.fecha} · Antigüedad ${f.edad} · Límite ${f.limite}`);
		process.exitCode = 1;
	}
}
