import { anexosMunicipales } from './anexosMunicipales';
import { claveMunicipal, validarCorte, type CorteMunicipal, type Proyecto } from './corteMunicipal';
import { DATASET_SECOP_CONTRATOS, SODA_BASE_URL } from './fuentes';
import { municipios, normalizar, porCodigo } from './territorios';
import type { KvStoreLike } from './kv';

type Fila = Record<string,string>;
const suma = 'sum(valorvigente::number) as presupuesto,sum(valorpagado::number) as pago';
const vigencia = " where vigencia='2025' ";
const pagina = 5000;

function numero(valor: string) {
	if (typeof valor !== 'string' || !/^-?\d+(\.\d+)?$/.test(valor) || !Number.isFinite(+valor))
		throw Error('Monto ausente o inválido');
	return Number(valor);
}

export async function consultarMunicipios(solicitar: typeof fetch, token?: string): Promise<CorteMunicipal> {
	const consulta = new Date().toISOString();
	async function soda(id: string, query: string): Promise<Fila[]> {
		const url = SODA_BASE_URL+'/'+id+'.json?'+new URLSearchParams({$query:query});
		const r = await solicitar(url, {headers:token?{'X-App-Token':token}:{},signal:AbortSignal.timeout(120000)});
		if (!r.ok) throw Error(id+' HTTP '+r.status);
		const datos = await r.json();
		if (!Array.isArray(datos) || datos.length > pagina || (!datos.length && !query.includes(' offset '))) throw Error(id+' sin datos completos');
		return datos;
	}

	const divipola = await soda('gdxc-w37w','select cod_mpio,dpto,nom_mpio,tipo_municipio limit 2000');
	const codigos = new Map<string,string>();
	for (const d of divipola) {
		if (d.tipo_municipio === 'Área no municipalizada') continue;
		if (!porCodigo.has(d.cod_mpio) || !d.dpto || !d.nom_mpio) throw Error('Cambió DIVIPOLA: revisar cartografía');
		const clave = d.cod_mpio === '11001' ? 'distritocapitaldebogota:bogota' : normalizar(d.dpto)+':'+normalizar(d.nom_mpio);
		codigos.set(clave,d.cod_mpio);
	}
	if (new Set(codigos.values()).size !== municipios.length) throw Error('DIVIPOLA incompleta');

	const contratos = new Map<string,number>();
	const secop = await soda(DATASET_SECOP_CONTRATOS,"select departamento,ciudad,count(*) as contratos where fecha_de_firma between '2025-01-01T00:00:00' and '2025-12-31T23:59:59' group by departamento,ciudad limit 5000");
	if (secop.length === pagina) throw Error('Respuesta SECOP truncada');
	for (const f of secop) {
		const id = codigos.get(normalizar(f.departamento)+':'+normalizar(f.ciudad));
		if (id) contratos.set(id,(contratos.get(id) ?? 0)+numero(f.contratos));
	}

	const {habitantes,cuentas,series} = await anexosMunicipales(solicitar);
	const totales = await soda('u3qu-swda','select codigomunicipio,'+suma+vigencia+'group by codigomunicipio limit 2000');
	const porMunicipio = new Map(totales.map(f=>[f.codigomunicipio,f]));
	if (totales.length>=2000 || porMunicipio.size !== totales.length) throw Error('Totales DNP incompletos');
	const resumen = new Map<string,{inversion:number;pagos:number;proyectos:Proyecto[]}>();
	const consultaProyectos = 'select codigomunicipio,bpin,nombreproyecto,'+suma+vigencia+
		'group by codigomunicipio,bpin,nombreproyecto order by codigomunicipio,bpin,nombreproyecto';
	// Conservar únicamente los tres mayores por municipio, incluso entre páginas.
	for (let offset=0; ;offset+=pagina) {
		if (offset>=150000) throw Error('Demasiadas páginas DNP');
		const filas = await soda('u3qu-swda',consultaProyectos+' limit '+pagina+' offset '+offset);
		for (const f of filas) {
			const id = f.codigomunicipio;
			if (!porCodigo.has(id)) continue;
			const inversion = numero(f.presupuesto), pago = numero(f.pago);
			if (!f.bpin || !f.nombreproyecto) throw Error('Proyecto sin identificar');
			const r = resumen.get(id) ?? {inversion:0,pagos:0,proyectos:[] as Proyecto[]};
			r.inversion += inversion;
			r.pagos += pago;
			if (r.proyectos.length < 3 || r.proyectos[2][2] < inversion) {
				r.proyectos.push([f.bpin,f.nombreproyecto,inversion,pago]);
				r.proyectos.sort((a,b)=>b[2]-a[2]);
				if (r.proyectos.length > 3) r.proyectos.pop();
			}
			resumen.set(id,r);
		}
		if (filas.length < pagina) break;
	}
	const detalles: CorteMunicipal['detalles'] = {};
	const zonas = municipios.map(m=>{
		const r = resumen.get(m.id), total = porMunicipio.get(m.id);
		if (!r || !total || Math.abs(numero(total.presupuesto)-r.inversion)>1 || Math.abs(numero(total.pago)-r.pagos)>1)
			throw Error('Proyectos y totales no concilian: '+m.id);
		detalles[m.id] = {proyectos:r.proyectos,serie:series[m.id] ?? {}};
		return {...m,habitantes:habitantes.get(m.id+'2025') ?? null,
			...(cuentas.get(m.id) ?? {capital:null,propios:null,ingresos:null}),
			inversion:Math.round(numero(total.presupuesto)),pagos:Math.round(numero(total.pago)),
			contratos:contratos.get(m.id) ?? null};
	});
	return validarCorte({consulta,zonas,detalles});
}

export async function sincronizarMunicipios(kv: KvStoreLike, token?: string, solicitar: typeof fetch = fetch) {
	const previo = await kv.get(claveMunicipal,'json') as CorteMunicipal | null;
	if (previo) {
		try {
			validarCorte(previo);
			const edad = Date.now()-Date.parse(previo.consulta);
			if (edad >= 0 && edad < 23*3600000) return;
		} catch { /* Reemplazar un corte ilegible con una descarga completa. */ }
	}
	const corte = await consultarMunicipios(solicitar,token);
	// Una sola escritura sin caducidad: las fichas y el directorio cambian juntos.
	await kv.put(claveMunicipal,JSON.stringify(corte));
}
