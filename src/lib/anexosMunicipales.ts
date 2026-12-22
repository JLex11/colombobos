import { Unzip, UnzipInflate, strFromU8, unzipSync } from 'fflate';
import { porCodigo } from './territorios';

export const urlPoblacion = 'https://www.dane.gov.co/files/censo2018/proyecciones-de-poblacion/Municipal/PPED-AreaMun-2018-2042_VP.xlsx';
export const urlOec = 'https://colaboracion.dnp.gov.co/CDT/Desarrollo%20Territorial/CIFFIT_ArchivosConsolidados/HistoricoOEC_Con_SGR_Para_Municipios_Periodo_2000_2025.xlsx';

// Las hojas descomprimidas ocupan decenas de MB. Retener solo la fila en curso.
function filas(bytes: Uint8Array, hoja: number, columnas: string[], procesar: (fila: Record<string,string>) => void) {
	const tabla = 'xl/sharedStrings.xml';
	const xml = unzipSync(bytes,{filter: f => f.name === tabla && f.originalSize < 2e6})[tabla];
	if (!xml) throw Error('Falta el diccionario del anexo');
	const textos = Array.from(strFromU8(xml).matchAll(/<si>([\s\S]*?)<\/si>/g),m=>m[1].replace(/<[^>]+>/g,'').trim());
	const decoder = new TextDecoder();
	let pendiente = '', total = 0, completa = false;
	const zip = new Unzip(archivo => {
		if (archivo.name !== 'xl/worksheets/sheet'+hoja+'.xml') return;
		archivo.ondata = (error, chunk, fin) => {
			if (error) throw error;
			total += chunk.length;
			if (total > 65e6) throw Error('Hoja demasiado grande');
			const partes = (pendiente + decoder.decode(chunk,{stream:!fin})).split('</row>');
			pendiente = partes.pop()!;
			if (pendiente.length > 1e6) throw Error('Estructura de filas inválida');
			for (const parte of partes) {
				const fila: Record<string,string> = {};
				for (const m of parte.matchAll(/<c r="([A-Z]+)\d+"([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
					if (!columnas.includes(m[1])) continue;
					const v = m[3]?.match(/<v>([^<]+)<\/v>/)?.[1];
					if (v) fila[m[1]] = m[2].includes('t="s"') ? textos[Number(v)] : v;
				}
				procesar(fila);
			}
			completa = fin;
		};
		archivo.start();
	});
	zip.register(UnzipInflate);
	for (let i=0;i<bytes.length;i+=16384) zip.push(bytes.subarray(i,i+16384),i+16384>=bytes.length);
	if (!completa || !pendiente.includes('</worksheet>')) throw Error('Anexo incompleto');
}

export async function anexosMunicipales(solicitar: typeof fetch) {
	async function libro(url: string) {
		const r = await solicitar(url,{signal:AbortSignal.timeout(60000)});
		if (!r.ok || Number(r.headers.get('content-length'))>15e6) throw Error('Anexo HTTP '+r.status);
		const archivo = new Uint8Array(await r.arrayBuffer());
		if (archivo.length>15e6) throw Error('Anexo demasiado grande');
		return archivo;
	}
	const habitantes = new Map<string,number>();
	let cabecera = false;
	filas(await libro(urlPoblacion),3,['C','E','F','G'], f=>{
		if (f.C==='MPIO' && f.E==='AÑO' && f.G==='TOTAL') cabecera = true;
		if (f.F!=='Total' || !porCodigo.has(f.C) || !(+f.E>=2018 && +f.E<=2025)) return;
		const clave = f.C+f.E;
		if (f.E !== '2025' && (!f.G || +f.G === 0)) return;
		if (!cabecera || habitantes.has(clave) || !Number.isSafeInteger(+f.G) || +f.G<=0) throw Error('Población inválida '+clave);
		habitantes.set(clave,+f.G);
	});
	const cuentas = new Map<string,{capital:number;propios:number;ingresos:number}>();
	const series: Record<string,Record<string,number>> = {};
	cabecera = false;
	let millones = false;
	filas(await libro(urlOec),1,['B','D','E','G','L','AC'],f=>{
		if (f.B==='Cifras en millones de pesos') millones = true;
		if (f.AC==='Gastos de Capital' && f.G==='Ingresos tributarios' && f.E==='INGRESOS TOTALES' && f.L==='Ingresos No Tributarios') cabecera=true;
		if (!porCodigo.has(f.B) || !(+f.D>=2018 && +f.D<=2025)) return;
		const pob = habitantes.get(f.B+f.D);
		if (!pob) return;
		const serie = series[f.B] ??= {};
		if (!millones || !cabecera || f.D in serie || !Number.isFinite(+f.AC)) throw Error('OEC inválida '+f.B);
		const capital = Math.round(+f.AC*1e6);
		if (capital>=0) serie[f.D] = Math.round(capital/pob);
		if (f.D==='2025') cuentas.set(f.B,{capital, propios:Math.round((+f.G + +f.L)*1e6), ingresos:Math.round(+f.E*1e6)});
	});
	return {habitantes,cuentas,series};
}
