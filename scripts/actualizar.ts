import { ejecutarSincronizacionCron } from '../src/lib/cron';
import { validarDatos, type Datos } from '../src/lib/cifras';
import type { ContratoSecop } from '../src/lib/schemas';
import { leerCifras } from '../src/lib/actualizar';

const store=new Map<string,unknown>();
const kv={get:async(k:string)=>store.get(k),put:async(k:string,v:string)=>{store.set(k,JSON.parse(v))}};
const resultado=await ejecutarSincronizacionCron({DATA_KV:kv,SOCRATA_APP_TOKEN:process.env.SOCRATA_APP_TOKEN});
if(resultado.errores.length || !resultado.pgnActualizado) throw Error(resultado.errores.join(', '));
const datos:Datos=validarDatos(await leerCifras(kv));
const guardar=async(nombre:string,data:unknown)=>Bun.write('src/data/'+nombre+'.json',JSON.stringify(data,null,'\t')+'\n');
const secop:Record<string,{consulta:string,contratos:ContratoSecop[]}>={};
for(const slug of resultado.ciudadesActualizadas){
	const lote=store.get('secop:v2:'+slug) as typeof secop[string];
	secop[slug]={consulta:lote.consulta.slice(0,10),contratos:lote.contratos.slice(0,5)};
}
await guardar('secop',Object.fromEntries(Object.entries(secop).sort()));
await guardar('dian',datos.dian);
await guardar('pgn',datos.pgn);
await guardar('referencias',datos.referencia);
console.log(resultado);
