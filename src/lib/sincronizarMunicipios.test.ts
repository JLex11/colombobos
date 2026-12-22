import { expect, test } from 'bun:test';
import { zipSync, strToU8 } from 'fflate';
import { claveMunicipal, leerCorteMunicipal, validarCorte, type CorteMunicipal } from './corteMunicipal';
import { sincronizarMunicipios } from './sincronizarMunicipios';
import { municipios } from './territorios';
import type { KvStoreLike } from './kv';

function excel(hoja:number, encabezado: Record<string,string>, filas:Record<string,string|number>[]) {
	const row = (f:Record<string,string|number>)=>'<row>'+Object.entries(f).map(([k,v]) =>
		'<c r="'+k+'1"><v>'+v+'</v></c>').join('')+'</row>';
	return new Response(zipSync({
		'xl/sharedStrings.xml':strToU8('<sst/>'),
		['xl/worksheets/sheet'+hoja+'.xml']:strToU8('<worksheet>'+row(encabezado)+filas.map(row).join('')+'</worksheet>'),
	}));
}

const solicitar = (async (url:string) => {
	if (url.includes('gdxc')) return Response.json(municipios.map(m=>({
		cod_mpio:m.id,dpto:m.depto,nom_mpio:m.nombre,tipo_municipio:'Municipio'
	})));
	if (url.includes('jbjy')) return Response.json(municipios.map(m=>({
		departamento:m.depto,ciudad:m.nombre,contratos:'4'
	})));
	if (url.includes('xlsx')) {
		const dane = url.includes('dane.gov');
		const filas = municipios.flatMap(m=>Array.from({length:8},(_,i): Record<string,string|number> =>dane?
			{C:m.id,E:2018+i,F:'Total',G:2000} :
			{B:m.id,D:2018+i,E:200,G:20,L:30,AC:10}));
		return dane ? excel(3,{C:'MPIO',E:'AÑO',G:'TOTAL'},filas) :
			excel(1,{B:'Cifras en millones de pesos',AC:'Gastos de Capital',E:'INGRESOS TOTALES',G:'Ingresos tributarios',L:'Ingresos No Tributarios'},filas);
	}
	return Response.json(municipios.map(m=>({
		codigomunicipio:m.id,presupuesto:'1000000',pago:'500000',nombreproyecto:'Escuela',bpin:'123'
	})));
}) as typeof fetch;

test('cron municipal publica un lote consistente y evita repetir la descarga el mismo día', async()=>{
	let valor: CorteMunicipal | null = null;
	let escrituras = 0;
	const kv:KvStoreLike = {
		async get(){return valor;},
		async put(k,v,opts){
			expect(k).toBe(claveMunicipal);
			expect(opts).toBeUndefined();
			escrituras++;
			valor=JSON.parse(v);
		},
	};
	await sincronizarMunicipios(kv,undefined,solicitar);
	const corte = (await leerCorteMunicipal(kv))!;
	expect(corte.zonas[0].propios).toBe(50000000);
	expect(corte.detalles['05001'].serie[2025]).toBe(5000);
	expect(corte.detalles['05001'].proyectos[0][1]).toBe('Escuela');
	await sincronizarMunicipios(kv,undefined,solicitar);
	expect(escrituras).toBe(1);
	expect(()=>validarCorte({...corte,zonas:corte.zonas.slice(1)})).toThrow();
	corte.consulta='2025-01-01T00:00:00.000Z';
	const falla = (async ()=>new Response(null,{status:503})) as typeof fetch;
	await expect(sincronizarMunicipios(kv,undefined,falla)).rejects.toThrow('503');
	expect(escrituras).toBe(1);
	expect(await leerCorteMunicipal(kv)).toBe(corte);
	kv.put=async()=>{throw Error('Fallo KV')};
	await expect(sincronizarMunicipios(kv,undefined,solicitar)).rejects.toThrow('Fallo KV');
	expect(await leerCorteMunicipal(kv)).toBe(corte);
});

test('una respuesta parcial no sustituye el respaldo',async()=>{
	let escrituras=0;
	const kv:KvStoreLike = {async get(){return null},async put(){escrituras++}};
	const parcial = (async (url:string)=>url.includes('nombreproyecto') ? Response.json([]) : solicitar(url)) as typeof fetch;
	await expect(sincronizarMunicipios(kv,undefined,parcial)).rejects.toThrow('no concilian');
	expect(escrituras).toBe(0);
	expect(await leerCorteMunicipal(kv)).toBeNull();
});
