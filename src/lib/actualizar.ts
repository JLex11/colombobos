import { strFromU8, unzipSync } from 'fflate';
import { urlDian, sectores, validarPGN, validarDatos, respaldo, type Datos } from './cifras';
import { getKvJson, putKvJson, type KvStoreLike } from './kv';
import { DATASET_PGN, SODA_BASE_URL, seleccionarUltimoMesPgn, type SodaFetchOpciones } from './fuentes';
import { parseNumeroSoda } from './schemas';

const clave = 'cifras:v2';
export async function leerCifras(locals?: unknown) {
	const guardado = await getKvJson<Datos>(clave,locals);
	if (guardado) {
		try {
			validarDatos(guardado);
			if (guardado.dian.fecha >= respaldo.dian.fecha && guardado.pgn.fecha >= respaldo.pgn.fecha && guardado.comparable.fecha >= respaldo.comparable.fecha) return guardado;
		} catch { console.warn('Datos KV inválidos, se usa el corte revisado'); }
	}
	return respaldo;
}

// Los dos anexos DANE usan la tercera hoja y celdas de texto compartido.
export function hojaOficial(bytes: Uint8Array, hoja=3) {
	const files = unzipSync(bytes,{filter: f=> /^(xl\/sharedStrings|xl\/worksheets\/sheet[13])\.xml$/.test(f.name) && f.originalSize < 5e6});
	const strings = Array.from(strFromU8(files['xl/sharedStrings.xml']).matchAll(/<si>([\s\S]*?)<\/si>/g),m=>m[1].replace(/<[^>]+>/g,'').trim());
	return Array.from(strFromU8(files['xl/worksheets/sheet'+hoja+'.xml']).matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g),m=>{
		const fila:Record<string,string>={};
		for(const celda of m[1].matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)){
			const col = celda[1].match(/\br="([A-Z]+)/)?.[1];
			const v = celda[2]?.match(/<v>([^<]+)<\/v>/)?.[1];
			if(col && v) fila[col] = celda[1].includes('t="s"') ? strings[Number(v)] : v;
		}
		return fila;
	});
}

async function dane(url:string, solicitar:typeof fetch){
	const resp = await solicitar(url,{signal:AbortSignal.timeout(20000)});
	if(!resp.ok || Number(resp.headers.get('content-length'))>8e6) throw Error('DANE '+resp.status);
	return hojaOficial(new Uint8Array(await resp.arrayBuffer()));
}

export async function referenciaPara(fecha:string,solicitar:typeof fetch) {
	const mes = new Intl.DateTimeFormat('es-CO',{month:'long',timeZone:'UTC'}).format(new Date(fecha));
	const anio = Number(fecha.slice(0,4));
	const periodo = mes.slice(0,3)+anio;
	const urlIpc = 'https://www.dane.gov.co/files/operaciones/IPC/'+periodo+'/anex-IPC-'+periodo+'.xlsx';
	const filas = await dane(urlIpc,solicitar);
	if (!filas.some(f=>f.D==='Anual' && f.B==='Mensual') || !filas.some(f=>f.A?.toLowerCase().includes('('+mes+')')))
		throw Error('Cambió el anexo de IPC');
	const ipc = parseNumeroSoda(filas.find(f=>f.A===String(anio))?.D);
	const poblaciones = await dane('https://www.dane.gov.co/files/censo2018/proyecciones-de-poblacion/Nacional/PPED-AreaNac-2018-2070.xlsx',solicitar);
	const total = (y:number)=>parseNumeroSoda(poblaciones.find(f=>f.A==='Total Nacional' && f.B===String(y) && f.C==='Total')?.D);
	return {fecha,ipc,urlIpc,poblacion:total(anio),anterior:total(anio-1)};
}

export async function consultarPGN({appToken,fetchFn=fetch}:SodaFetchOpciones={}) {
	const anio = new Date().getUTCFullYear();
	const consulta = async (grupo:string, filtro:string)=>{
		const params=new URLSearchParams({
			$select:grupo+',sum(apropiacioninicial) as inicial,sum(apropiacionvigente) as vigente,sum(compromisos) as compromisos,sum(obligaciones) as obligaciones,sum(pagos) as pagos',
			$where:"vigencia='VigenciaActual' AND "+filtro,$group:grupo,$limit:'1000',
		});
		const r=await fetchFn(SODA_BASE_URL+'/'+DATASET_PGN+'.json?'+params,{
			headers:appToken?{'X-App-Token':appToken}:{},signal:AbortSignal.timeout(30000)
		});
		if(!r.ok) throw Error('PGN HTTP '+r.status);
		const data:Record<string,string>[] = await r.json();
		if(!Array.isArray(data) || !data.length || data.length>=1000) throw Error('PGN incompleto');
		return data;
	};
	const totales=await consulta('anio,nombremes,vigencia',"anio IN ('"+[anio,anio-1,anio-2].join("','")+"')");
	const ultimo=seleccionarUltimoMesPgn(totales);
	if(!ultimo) throw Error('Sin vigencia disponible');
	const {numeroMes,nombreMes,anio:y}=ultimo;
	const fecha=new Date(Date.UTC(y,numeroMes,0)).toISOString().slice(0,10);
	const buscar=(year:number)=>totales.find(f=>Number(f.anio)===year && f.nombremes===nombreMes);
	const t=buscar(y);
	if(!t || !/^[a-z]+$/i.test(nombreMes)) throw Error('Mes PGN inválido');
	const filas=await consulta('anio,sector,fuente',"nombremes='"+nombreMes+"' AND anio IN ('"+y+"','"+(y-1)+"')");
	const actual=filas.filter(f=>Number(f.anio)===y);
	const suma=(lista:typeof actual,k='vigente')=>lista.reduce((s,f)=>s+parseNumeroSoda(f[k]),0);
	const sector=(s:string)=>actual.filter(f=>f.sector===s);
	for(const k of ['vigente','pagos','compromisos','obligaciones','inicial']){
		if(suma(actual,k)!==parseNumeroSoda(t[k])) throw Error('No concilian los totales de '+k);
	}
	const anterior=parseNumeroSoda(buscar(y-1)?.vigente);
	if(actual.some(f=>!['Nación','Propios'].includes(f.fuente)) || suma(filas.filter(f=>Number(f.anio)===y-1))!==anterior)
		throw Error('Cobertura de PGN incompatible');
	return validarPGN({
		fecha,anterior,inicial:parseNumeroSoda(t.inicial),vigente:parseNumeroSoda(t.vigente),
		compromisos:parseNumeroSoda(t.compromisos),pagos:parseNumeroSoda(t.pagos),obligaciones:parseNumeroSoda(t.obligaciones),
		propios:suma(actual.filter(f=>f.fuente==='Propios')),sectores:sectores.map(([s])=>suma(sector(s))),
		educacionAnterior:suma(filas.filter(f=>Number(f.anio)===y-1 && f.sector==='EDUCACION')),
		educacionPagos:suma(sector('EDUCACION'),'pagos'),educacionCompromisos:suma(sector('EDUCACION'),'compromisos')
	});
}

export async function recaudoDian(solicitar:typeof fetch){
	const resp=await solicitar(urlDian,{signal:AbortSignal.timeout(25000)});
	if(!resp.ok || Number(resp.headers.get('content-length'))>8e6) throw Error('DIAN HTTP '+resp.status);
	const filas=hojaOficial(new Uint8Array(await resp.arrayBuffer()),1);
	const periodo=filas[3]?.B?.toLowerCase().match(/a ([a-z]+) (20\d\d).*millones de pesos/);
	if(!periodo || !filas[2]?.B?.includes('RECAUDO BRUTO') || !filas[5]?.Z?.startsWith('TOTAL')) throw Error('Cambió el anexo DIAN');
	const year=Number(periodo[2]);
	const meses='enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre'.split(' ');
	const mes=meses.indexOf(periodo[1])+1;
	const inicio=filas.findIndex(f=>f.A===year+'(p)' || f.A===String(year));
	const fin=filas.findIndex(f=>f.B==='TOTAL AÑO '+year);
	if(!mes || inicio<0 || fin-inicio<35) throw Error('DIAN sin cobertura completa');
	const suma=filas.slice(inicio,fin).reduce((s,f)=>s+parseNumeroSoda(f.Z),0);
	const total=parseNumeroSoda(filas[fin].Z);
	if(Math.abs(total-suma)>0.00001) throw Error('El total DIAN no concilia con las seccionales');
	return {fecha:new Date(Date.UTC(year,mes,0)).toISOString().slice(0,10),pesos:Math.round(total*1e6)};
}

export async function sincronizar(kv:KvStoreLike,opciones:SodaFetchOpciones,errores:string[]){
	const prev=await leerCifras(kv);
	let dian=prev.dian;
	try {
		const nuevo=await recaudoDian(opciones.fetchFn??fetch);
		if(nuevo.fecha>=dian.fecha) dian=validarDatos({...prev,dian:nuevo}).dian;
		else throw Error('Corte anterior al publicado');
	} catch(e){errores.push('DIAN: '+String(e));}
	let pgn;
	try {
		pgn=await consultarPGN(opciones);
		if(pgn.fecha<prev.pgn.fecha) throw Error('El PGN retrocedió de mes');
	}
	catch(e){
		if(dian!==prev.dian && !await putKvJson(clave,{...prev,dian},{kv})) errores.push('Error al guardar DIAN');
		throw e;
	}

	let datos:Datos={...prev,pgn,dian};
	if(pgn.fecha===prev.referencia.fecha) datos.comparable=pgn;
	try {
		const referencia=await referenciaPara(pgn.fecha,opciones.fetchFn??fetch);
		datos=validarDatos({dian,pgn,referencia,comparable:pgn});
	} catch(e){ errores.push('Se conserva el último IPC comparable. '+String(e)); }
	if(!await putKvJson(clave,validarDatos(datos),{kv})) throw Error('Error al guardar el PGN');
	return datos;
}
