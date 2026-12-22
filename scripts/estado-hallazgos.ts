import { leerRespaldo } from './hallazgos';
import { z } from 'astro/zod';
import { origenPublico } from '../src/site.mjs';
import { validarDatos } from '../src/lib/cifras';
import { detectar } from '../src/lib/hallazgos/motor';
import { historia, rutaHistoria, type Portada } from '../src/lib/hallazgos/archivo';

type Paso = { name: string; conclusion: string; completed_at: string };
const generar = 'Generar hallazgos';
const publicar = 'Publicar hallazgos';
const clasificar = 'Identificar afirmaciones y comprobar las cifras literales';
const hora = 3600000;

export function revisarPasos(pasos: Paso[], abierto?: string, ahora = Date.now()) {
	const alertas: string[] = [];
	for (const nombre of [generar, publicar]) {
		const ultimo = pasos.find(p => p.name === nombre && p.conclusion === 'success');
		console.log(nombre, ultimo?.completed_at ?? 'sin registro');
		if (!ultimo || !(ahora - Date.parse(ultimo.completed_at) <= 18 * hora))
			alertas.push(nombre + ' lleva más de 18 horas sin éxito o sin registro');
	}
	const intentos = pasos.filter(p => p.name === clasificar && ['failure','success'].includes(p.conclusion));
	if (intentos.length >= 2 && intentos.slice(0,2).every(p => p.conclusion === 'failure'))
		alertas.push('Dos fallos consecutivos al preparar titulares');
	if (abierto && ahora - Date.parse(abierto) >= 7 * 24 * hora) alertas.push('Borrador editorial abierto hace al menos una semana');
	return alertas;
}

export function revisarCortes(indice: Portada, datos: Parameters<typeof detectar>[0]) {
	return detectar(validarDatos(datos)).flatMap(h => {
		const vigente = indice.historias.find(p => p.id === h.id);
		if (!vigente) return ['Falta el hallazgo ' + h.id];
		return vigente.fuentes[0].fechaCorte === h.fuentes[0].fechaCorte &&
			JSON.stringify(vigente.grafico) === JSON.stringify(historia.parse(h).grafico)
			? [] : ['Revisar corte o gráfico de ' + h.id];
	});
}

if (import.meta.main) {
	const { indice, cortes } = await leerRespaldo();
	const origen = origenPublico(process.env.PUBLIC_SITE_URL);
	const consultar = (ruta: string) => fetch(origen + ruta, { signal: AbortSignal.timeout(10000) });
	const alertas: string[] = [];
	const portada = await consultar('/sin-cuento/');
	if (!portada.ok || Number(portada.headers.get('X-Hallazgos-Version')) !== indice.version)
		alertas.push('La versión pública no coincide con Git');
	await portada.body?.cancel();
	const macro = await consultar('/api/macro');
	if (!macro.ok) alertas.push('No se pudo consultar el corte nacional');
	else alertas.push(...revisarCortes(indice, await macro.json()));
	for (const [anio,lote] of Object.entries(cortes)) {
		if (Buffer.byteLength(JSON.stringify(lote)) >= 3200000) alertas.push('Archivo al 80% del límite en ' + anio);
	}
	// Una muestra diaria rotativa mantiene acotado el número de solicitudes al crecer el archivo.
	const todas = Object.values(cortes).flatMap(l => l.historias);
	const inicio = Math.floor(Date.now() / 86400000) * 24;
	for (let i = 0; i < Math.min(24,todas.length); i++) {
		const ruta = rutaHistoria(todas[(inicio+i) % todas.length].slug);
		const pagina = await consultar(ruta).catch(() => null);
		if (!pagina?.ok) alertas.push('Enlace inaccesible ' + ruta);
		await pagina?.body?.cancel();
	}
	async function github(ruta: string) {
		const r = await fetch('https://api.github.com/repos/' + process.env.GITHUB_REPOSITORY + '/' + ruta, {
			headers: { Authorization: 'Bearer ' + process.env.GH_TOKEN, 'User-Agent': 'colombobos' },
			signal: AbortSignal.timeout(15000),
		});
		if (!r.ok) throw Error('GitHub HTTP ' + r.status);
		return r.json();
	}
	const pasos: Paso[] = [];
	const runs = z.object({ workflow_runs: z.array(z.object({ id: z.int().positive() })) });
	const trabajos = z.object({ jobs: z.array(z.object({ steps: z.array(z.object({
		name: z.string(), conclusion: z.string().nullish(), completed_at: z.string().nullish(),
	})).optional() })) });
	for (const flujo of ['datos','debate']) {
		const { workflow_runs } = runs.parse(await github('actions/workflows/' + flujo + '.yml/runs?branch=main&status=completed&per_page=4'));
		for (const run of workflow_runs) {
			const { jobs } = trabajos.parse(await github('actions/runs/' + run.id + '/jobs'));
			for (const job of jobs) for (const { name, conclusion, completed_at } of job.steps ?? [])
				if (conclusion && completed_at) pasos.push({name, conclusion, completed_at});
		}
	}
	const prs = z.array(z.object({created_at: z.iso.datetime()})).parse(await github('pulls?state=open&head=JLex11:automatizacion/debate'));
	alertas.push(...revisarPasos(pasos, prs[0]?.created_at));
	for (const alerta of alertas) console.error('::error::' + alerta);
	if (alertas.length) process.exitCode = 1;
}
