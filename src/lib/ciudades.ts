import local from '../data/secop.json';
import ciudades from '../data/municipios.json';
import { porCodigo, indicador, type Zona } from './territorios';
import { getKvJson } from './kv';
import type { ContratoSecop } from './schemas';

export function ciudadesPara(zonas?: Zona[]) {
	return ciudades.map(m=>{
		const zona = zonas?.find(z=>z.id===m.codigoDane) ?? porCodigo.get(m.codigoDane)!;
		const propios = indicador([zona],'propios').valor;
		const pago = indicador([zona],'pago').valor;
		const inversion = indicador([zona],'inversion').valor;
		if(!zona.habitantes || propios==null || pago==null || inversion==null) throw Error('Falta base municipal para '+m.nombre);
		return {...m,poblacion:zona.habitantes,plataPropiaPct:propios,otrosIngresosPct:100-propios,
			inversionPerCapitaCOP:inversion,ejecucionPct:pago,fechaCorte:'2025-12-31',
			fuente:'DNP · MapaInversiones, OEC y DANE',urlOficial:'https://www.datos.gov.co/d/u3qu-swda',
			obras:[],contratosDestacados:local[m.slug as keyof typeof local].contratos};
	});
}
export const municipios = ciudadesPara();

export async function leerContratos(slug:string,locals:unknown){
	const datos = await getKvJson<{consulta:string,contratos:ContratoSecop[]}>('secop:v2:'+slug,locals);
	const copia = local[slug as keyof typeof local];
	const fallback = copia ? {...copia,origen:'snapshot'} : null;
	if(!datos || typeof datos.consulta!=='string' || !Array.isArray(datos.contratos) || (copia && datos.consulta.slice(0,10)<copia.consulta)) return fallback;
	const contratos = datos.contratos.filter(c=> c && typeof c.idContrato==='string'
		&& ['entidad','ciudad','departamento','objeto','contratista','estado','tipo','modalidad','fechaFirma'].every(k=>typeof c[k as keyof ContratoSecop]==='string')
		&& Number.isFinite(c.valorContrato) && c.valorContrato>0 && Number.isFinite(c.valorPagado) && c.valorPagado>=0
		&& Number.isFinite(c.diasAdicionados) && /^https:\/\/(?:[a-z0-9-]+\.)*secop\.gov\.co\//i.test(c.urlProceso));
	return contratos.length ? {contratos,consulta:datos.consulta,origen:'kv'} : fallback;
}
