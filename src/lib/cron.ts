import ciudades from '../data/municipios.json';
import { leerCifras, sincronizar } from './actualizar';
import { verificacionesPara } from './cifras';
import { fetchSecopContratosCiudad } from './fuentes';
import { type KvStoreLike, putKvJson } from './kv';
import type { WorkersAiLike } from './noticias-ia';
import type { ContratoSecop } from './schemas';

export interface CronEnv {
	DATA_KV?: KvStoreLike;
	SOCRATA_APP_TOKEN?: string;
	AI?: WorkersAiLike;
}

export interface CronCiudadRef {
	slug: string;
	nombre: string;
}

export interface CronSyncOptions {
	fetchFn?: typeof fetch;
	ciudades?: CronCiudadRef[];
	limitPorCiudad?: number;
}

export interface CronSyncResult {
	ok: boolean;
	pgnActualizado: boolean;
	ciudadesActualizadas: string[];
	verificacionesActualizadas: boolean;
	totalVerificaciones: number;
	errores: string[];
	ejecutadoEn: string;
}


export async function ejecutarSincronizacionCron(env:CronEnv,opciones:CronSyncOptions={}):Promise<CronSyncResult>{
	const ejecutadoEn=new Date().toISOString();
	const errores:string[]=[];
	const ciudadesActualizadas:string[]=[];
	const kv=env.DATA_KV;
	if(!kv) return {ok:false,pgnActualizado:false,ciudadesActualizadas,verificacionesActualizadas:false,
		totalVerificaciones:0,errores:['DATA_KV no disponible'],ejecutadoEn};
	const appToken=env.SOCRATA_APP_TOKEN;
	const fetchFn=opciones.fetchFn??fetch;
	let pgnActualizado=false;
	try {
		await sincronizar(kv,{appToken,fetchFn},errores);
		pgnActualizado=true;
	} catch(e){errores.push('PGN: '+String(e));}

	const recientes:ContratoSecop[]=[];
	await Promise.all((opciones.ciudades??ciudades).map(async m=>{
		try{
			const ciudad=m.slug==='bogota'?'Bogotá':m.nombre;
			const contratos=await fetchSecopContratosCiudad(ciudad,{appToken,fetchFn,limit:opciones.limitPorCiudad??10});
			if(!contratos.length) throw Error('Sin registros trazables');
			if(!await putKvJson('secop:v2:'+m.slug,{consulta:ejecutadoEn,contratos},{kv})) throw Error('Fallo de escritura');
			ciudadesActualizadas.push(m.slug);
			recientes.push(...contratos);
		}catch(e){errores.push('SECOP '+m.slug+': '+String(e));}
	}));
	if(recientes.length && ciudadesActualizadas.length===(opciones.ciudades??ciudades).length) {
		const contratos=recientes.sort((a,b)=>b.fechaFirma.localeCompare(a.fechaFirma)).slice(0,20);
		if(!await putKvJson('secop:v2:latest',{consulta:ejecutadoEn,contratos},{kv})) errores.push('Fallo del resumen SECOP');
	}
	// El feed público se calcula desde el mismo registro que la página. RSS requiere revisión editorial.
	const totalVerificaciones=verificacionesPara(await leerCifras(kv)).length;
	return {ok:pgnActualizado||!!ciudadesActualizadas.length,pgnActualizado,ciudadesActualizadas,
		verificacionesActualizadas:pgnActualizado,totalVerificaciones,errores,ejecutadoEn};
}
