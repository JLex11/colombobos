import { identidad } from './kv-remoto';
import { RSS_FISCAL_COLOMBIA_URL } from '../src/lib/noticias-ia';
import { debate, seleccionarNoticias, prepararDebate } from '../src/lib/hallazgos/debate';
import { leerRespaldo } from './hallazgos';

const destino = 'https://colombobos.anime-api.workers.dev/api/debate';
const ruta = 'src/data/debate.json';
const anteriores = debate.parse(await Bun.file(ruta).json());
const rss = await fetch(RSS_FISCAL_COLOMBIA_URL, { signal: AbortSignal.timeout(20000) });
if (!rss.ok) throw Error('RSS HTTP ' + rss.status);
const rechazadas = process.env.DEBATE_RECHAZADAS?.split('\n') ?? [];
const noticias = seleccionarNoticias(await rss.text(), anteriores, new Date(), rechazadas);
console.log('Titulares nuevos con porcentajes:', noticias.length);

if (noticias.length && process.argv.includes('--proponer')) {
	const jwt = await identidad(destino);
	const respuesta = await fetch(destino, {
		method: 'POST', redirect: 'error', signal: AbortSignal.timeout(45000),
		headers: { Authorization: 'Bearer ' + jwt, 'Content-Type': 'application/json' },
		body: JSON.stringify(noticias),
	});
	if (!respuesta.ok) throw Error('Clasificación HTTP ' + respuesta.status);
	const seleccion = await respuesta.json();
	if (!Array.isArray(seleccion)) throw Error('Respuesta de IA inválida');
	console.log('Clasificaciones recibidas:', seleccion.length);
	for (const [i,n] of noticias.entries()) console.log('Candidata',i+1,JSON.stringify(n.titulo));
	for (const fila of seleccion) {
		const campos = fila && typeof fila === 'object' && !Array.isArray(fila)
			? Object.fromEntries(Object.entries(fila).slice(0,6).map(([k,v]) => [k.slice(0,32),String(v).slice(0,64)]))
			: typeof fila;
		console.log('Clasificación:', JSON.stringify(campos));
	}
	const { indice, cortes } = await leerRespaldo();
	const archivo = indice.anios.flatMap(anio => [...cortes[anio].historias].reverse());
	const nuevas = prepararDebate(noticias, seleccion, indice,
		(fila, motivo) => console.log('Resultado de clasificación', fila, motivo), archivo);
	console.log('Propuestas pendientes de revisión:', nuevas.length);
	if (nuevas.length) {
		const registros = debate.parse([...nuevas, ...anteriores].slice(0,30));
		await Bun.write(ruta, JSON.stringify(registros, null, '\t') + '\n');
	}
}
