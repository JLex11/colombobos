import { appendFile } from 'node:fs/promises';
import { urlOec } from '../src/lib/anexosMunicipales';
import { urlDian } from '../src/lib/cifras';
import { claveMunicipal } from '../src/lib/corteMunicipal';
import { construirHeadersSoda, DATASET_PGN, SODA_BASE_URL } from '../src/lib/fuentes';
import { UVT_2026_COP, SALARIO_MINIMO_2026 } from '../src/lib/calculo';
import { formatCOP } from '../src/lib/format';
import macro from '../src/data/macro.json';
import pgn from '../src/data/pgn.json';

const catalogoDian = 'https://www.dian.gov.co/dian/cifras/Paginas/EstadisticasRecaudo.aspx';
const catalogoOec = 'https://ciffit.dnp.gov.co/CIFFIT/OEC';
const normaUVT = 'https://normograma.dian.gov.co/dian/compilacion/docs/resolucion_dian_0227_2025.htm';
const dian = /^Recaudo-bruto-por-seccionales-y-tipo-de-impuesto-\d{4}-(20\d{2})\.xlsx$/i;
const oec = /^HistoricoOEC_Con_SGR_Para_Municipios_Periodo_\d{4}_(20\d{2})\.xlsx$/i;
const proyectos = 'u3qu-swda';

export const vigentes = {
	pgn: Number(pgn.fecha.slice(0, 4)),
	meta: Number(macro.recaudoDIAN.fechaCorte.slice(0, 4)),
	dian: Number(urlDian.split('/').pop()!.match(dian)?.[1]),
	oec: Number(urlOec.split('/').pop()!.match(oec)?.[1]),
	atlas: Number(claveMunicipal.split(':')[1]),
	uvt: 2026, valorUVT: UVT_2026_COP,
	salario: 2026, valorSalario: SALARIO_MINIMO_2026,
	bebidas: 2026,
};

type Estado = 'Al día' | 'Preparar' | 'Revisar' | 'Error';
type Resultado = { fuente: string; estado: Estado; detalle: string; url: string };

function anexo(html: string, pagina: string, patron: RegExp, host: string, anio: number) {
	let ultimo = 0;
	let enlace = '';
	new HTMLRewriter().on('a[href]', {
		element(el) {
			const href = el.getAttribute('href');
			if (!href || !URL.canParse(href, pagina)) return;
			const url = new URL(href, pagina);
			if (url.origin !== 'https://' + host || url.username || url.password || /[|<>]/.test(url.pathname)) return;
			const archivo = url.pathname.split('/').pop()!;
			const periodo = Number(archivo.match(patron)?.[1]);
			if (periodo > ultimo && periodo <= anio + 1) {
				ultimo = periodo;
				enlace = url.origin + url.pathname;
			}
		},
	}).transform(html);
	if (!ultimo) throw Error('El catálogo no contiene el anexo esperado');
	return { ultimo, enlace };
}

export function leerUVT(html: string) {
	const articulo = html.match(/<a\b[^>]*\bname=["']1\.2\.1["'][^>]*>([\s\S]*?)<\/p>/i)?.[1]
		.replace(/<[^>]*>/g, '').replace(/&ntilde;/gi, 'ñ').replace(/&aacute;/gi, 'á')
		.replace(/&nbsp;|\s+/gi, ' ');
	const valor = articulo?.match(/\(\$\s*([\d.]+)\)\s*el valor de la Unidad de Valor Tributario\s*-?\s*UVT que regirá durante el año (20\d{2})/i);
	if (!valor || !/^\d{1,3}(\.\d{3})+$/.test(valor[1])) throw Error('Revisar el artículo 1.2.1 de la DIAN');
	return { anio: Number(valor[2]), pesos: Number(valor[1].replaceAll('.', '')) };
}

export async function detectarVigencias(solicitar = fetch, ahora = new Date(), base = vigentes) {
	const colombia = new Date(ahora.getTime() - 5 * 3600000);
	const anio = colombia.getUTCFullYear();
	const siguiente = anio + Number(colombia.getUTCMonth() === 11);
	const resultados: Resultado[] = [];
	const agregar = (fuente: string, estado: Estado, detalle: string, url = '') =>
		resultados.push({ fuente, estado, detalle, url });
	if (!Object.values(base).every(n => Number.isSafeInteger(n) && n > 0))
		throw Error('Revisar las vigencias configuradas en el repositorio');

	async function leer(url: string) {
		const headers = url.startsWith(SODA_BASE_URL + '/') ? construirHeadersSoda(process.env.SOCRATA_APP_TOKEN) : {};
		const respuesta = await solicitar(url, { headers, signal: AbortSignal.timeout(90000) });
		if (!respuesta.ok) throw Error('HTTP ' + respuesta.status);
		return respuesta.text();
	}
	async function verificar(fuente: string, url: string, evaluar: (texto: string) => void) {
		try {
			evaluar(await leer(url));
		} catch (error) {
			const mensaje = error instanceof Error && /^(HTTP \d+|El catálogo|Revisar |Respuesta )/.test(error.message)
				? error.message : 'No se pudo verificar la fuente';
			agregar(fuente, 'Error', mensaje, url);
		}
	}

	const urlPGN = SODA_BASE_URL + '/' + DATASET_PGN + '.json?' + new URLSearchParams({
		$select: 'max(anio) as ultimo', $where: "vigencia='VigenciaActual'",
	});
	const urlProyectos = SODA_BASE_URL + '/' + proyectos + '.json?' + new URLSearchParams({
		$select: 'vigencia,count(*) as n', $group: 'vigencia', $limit: '100',
	});
	let archivoDian: number | undefined;
	let archivoOec: number | undefined;
	let periodos: number[] | undefined;
	await Promise.all([
		verificar('PGN', urlPGN, texto => {
			const filas = JSON.parse(texto);
			const ultimo = Number(filas?.[0]?.ultimo);
			if (!Array.isArray(filas) || filas.length !== 1 || !/^20\d{2}$/.test(filas[0]?.ultimo) || ultimo < base.pgn || ultimo > anio + 1)
				throw Error('Respuesta de vigencia PGN inválida');
			agregar('PGN', ultimo > base.pgn ? 'Preparar' : 'Al día',
				`Respaldo ${base.pgn}, fuente ${ultimo}. Revisar la comparación interanual y el IPC al cambiar el corte.`, urlPGN);
		}),
		verificar('Recaudo DIAN', catalogoDian, texto => {
			const { ultimo, enlace } = anexo(texto, catalogoDian, dian, 'www.dian.gov.co', anio);
			if (ultimo < base.dian) throw Error('El catálogo DIAN retrocedió');
			archivoDian = ultimo;
			agregar('Recaudo DIAN', ultimo > base.dian ? 'Revisar' : 'Al día',
				`Anexo configurado ${base.dian}, publicado ${ultimo}. Verificar URL en cifras.ts, encabezados y totales.`, enlace);
		}),
		verificar('UVT', normaUVT, texto => {
			const uvt = leerUVT(texto);
			if (uvt.anio < base.uvt || uvt.anio > anio + 1) throw Error('Respuesta de vigencia UVT inválida');
			const cambio = uvt.anio !== base.uvt || uvt.pesos !== base.valorUVT || anio > base.uvt;
			agregar('UVT', cambio ? 'Revisar' : siguiente > base.uvt ? 'Preparar' : 'Al día',
				`Configurada ${base.uvt} (${formatCOP(base.valorUVT)}), artículo 1.2.1 de ${uvt.anio} (${formatCOP(uvt.pesos)}). Verificar resolución, calculadoras y glosario.`, normaUVT + '#1.2.1');
		}),
		verificar('Anexo OEC', catalogoOec, texto => {
			const { ultimo, enlace } = anexo(texto, catalogoOec, oec, 'colaboracion.dnp.gov.co', anio);
			if (ultimo < base.oec) throw Error('El catálogo OEC retrocedió');
			archivoOec = ultimo;
			agregar('Anexo OEC', ultimo > base.oec ? 'Revisar' : 'Al día',
				`Archivo municipal con regalías configurado hasta ${base.oec}, publicado hasta ${ultimo}.`, enlace);
		}),
		verificar('MapaInversiones', urlProyectos, texto => {
			const filas = JSON.parse(texto);
			if (!Array.isArray(filas) || filas.length >= 100) throw Error('Respuesta incompleta del DNP');
			// El conjunto también contiene proyecciones y códigos de año incompletos.
			periodos = filas.filter(f => /^20\d{2}$/.test(f?.vigencia) && Number(f.vigencia) < anio &&
				Number.isSafeInteger(Number(f.n)) && Number(f.n) > 0).map(f => Number(f.vigencia));
			if (!periodos.includes(base.atlas)) throw Error('Respuesta sin la vigencia activa del atlas');
			agregar('MapaInversiones', 'Al día', `Hay proyectos hasta ${Math.max(...periodos)} entre los años terminados.`, urlProyectos);
		}),
	]);
	const calendario = (vigencia: number): Estado => vigencia < anio ? 'Revisar' : vigencia < siguiente ? 'Preparar' : 'Al día';
	const objetivo = Math.max(archivoDian ?? base.dian, siguiente);
	agregar('Meta DIAN', base.meta !== base.dian || base.meta < (archivoDian ?? base.dian) ? 'Revisar' : calendario(base.meta),
		`Meta de ${base.meta}. Confirmar el Plan Financiero de ${objetivo} antes de cambiar macro.json.`, macro.recaudoDIAN.urlOficial);
	agregar('Salario mínimo', calendario(base.salario),
		`Calendario. Referencia ${base.salario} (${formatCOP(base.valorSalario)}). Verificar decreto para ${siguiente} y ejemplos pensionales.`);
	agregar('Bebidas azucaradas', calendario(base.bebidas),
		`Calendario. Tarifas de ${base.bebidas}. Revisar tarifas y pruebas de calculo.ts para ${siguiente}.`);
	if (archivoOec && periodos?.includes(base.atlas)) {
		const candidato = Math.max(...periodos.filter(y => y <= archivoOec));
		if (!Number.isFinite(candidato)) {
			agregar('Atlas municipal', 'Error', 'No hay un año cerrado común entre OEC y los proyectos.', catalogoOec);
			return resultados;
		}
		agregar('Atlas municipal', candidato > base.atlas || base.atlas !== base.oec ? 'Revisar' : 'Al día',
			`Atlas ${base.atlas}, último año común terminado ${candidato}. Validar cobertura, población, SECOP, clave KV, fichas y textos.`, catalogoOec);
	}
	return resultados.sort((a,b) => a.fuente.localeCompare(b.fuente, 'es'));
}

if (import.meta.main) {
	const filas = await detectarVigencias();
	const informe = [
		'## Vigencias pendientes de revisión',
		'| Referencia | Estado | Comprobación |', '| --- | --- | --- |',
		...filas.map(f => `| ${f.url ? '[' + f.fuente + '](<' + f.url + '>)' : f.fuente} | ${f.estado} | ${f.detalle} |`),
		'',
	].join('\n');
	console.log(informe);
	if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, informe);
	for (const fila of filas) {
		if (fila.estado === 'Al día') continue;
		const fallo = fila.estado !== 'Preparar';
		console.log(`::${fallo ? 'error' : 'warning'} title=${fila.fuente}::${fila.detalle}`);
		if (fallo) process.exitCode = 1;
	}
}
