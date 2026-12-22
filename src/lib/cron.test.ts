import { describe, expect, test } from 'bun:test';
import { ejecutarSincronizacionCron } from './cron';
import type { KvStoreLike } from './kv';
import { respaldo, ejecucionPorSector, serie, validarDatos, verificacionesPara, macroPara } from './cifras';
import { leerCifras } from './actualizar';
import { construirPayloadTarjeta } from './tarjeta-svg';
import { variacionRealPct } from './calculo';
import historico from '../data/series.json';
import { leerContratos } from './ciudades';
import { formatPorcentaje } from './format';

function crearKvMock() {
	const store = new Map<string, { value: string; ttl?: number }>();
	const kv: KvStoreLike = {
		async get(key, _type) {
			const entry = store.get(key);
			return entry ? JSON.parse(entry.value) : null;
		},
		async put(key, value, options) {
			store.set(key, { value, ttl: options?.expirationTtl });
		},
	};
	return { kv, store };
}

describe('ejecutarSincronizacionCron', () => {
	test('degrada limpiamente cuando no existe DATA_KV', async () => {
		const res = await ejecutarSincronizacionCron({});
		expect(res.ok).toBe(false);
		expect(res.pgnActualizado).toBe(false);
		expect(res.verificacionesActualizadas).toBe(false);
		expect(res.totalVerificaciones).toBe(0);
		expect(res.ciudadesActualizadas).toHaveLength(0);
		expect(res.errores[0]).toContain('DATA_KV');
	});


	test('actualiza PGN sin publicar noticias ni perder IPC, soporta una ciudad caída',async()=>{
		const {kv,store}=crearKvMock();
		const p=respaldo.pgn;
		const anio=p.fecha.slice(0,4);
		const anterior=String(Number(anio)-1);
		const nombremes=new Date(p.fecha).toLocaleString('es-CO',{month:'long',timeZone:'UTC'});
		const filas=p.detalleSectores!.map(f=>({...f,anio,fuente:'Nación',inicial:0}));
		const salud=filas.find(f=>f.sector==='SALUD Y PROTECCION SOCIAL')!;
		const ajuste=Math.floor(salud.pagos/2);
		const total={anio,nombremes,vigencia:'VigenciaActual',inicial:p.inicial,vigente:p.vigente,compromisos:p.compromisos,obligaciones:p.obligaciones,pagos:p.pagos-ajuste};
		salud.pagos-=ajuste;
		salud.vigente-=100;
		const previas=filas.filter(f=>f.anterior!==null).map(f=>({anio:anterior,sector:f.sector,vigente:f.anterior!}));
		const faltante=p.anterior-previas.reduce((s,f)=>s+f.vigente,0);
		if(faltante) previas.push({anio:anterior,sector:'Sector anterior',vigente:faltante});
		const detalle=[...filas,{...total,sector:salud.sector,fuente:'Propios',vigente:100,pagos:0,obligaciones:0,compromisos:0},
			...previas];
		const opciones={ciudades:[{nombre:'Cali',slug:'cali'},{nombre:'Medellín',slug:'medellin'}],fetchFn:(async(input:RequestInfo|URL)=>{
			const url=new URL(String(input));
			if(url.pathname.includes('5phs-yqfw'))return Response.json(url.searchParams.get('$group')?.includes('sector')?detalle:[total,{...total,anio:anterior,vigente:p.anterior}]);
			if(!url.href.includes('MEDELL'))return new Response(null,{status:503});
			return Response.json([{id_contrato:'CO1.PCCNTR.123',ciudad:'Medellín',valor_del_contrato:'12345',valor_pagado:'0',fecha_de_firma:'2026-10-30',urlproceso:{url:'https://community.secop.gov.co/test'}}]);
		}) as typeof fetch};
		const resultado=await ejecutarSincronizacionCron({DATA_KV:kv},opciones);
		expect(resultado.pgnActualizado).toBe(true);
		expect(resultado.errores.join()).toContain('IPC');
		expect(resultado.ciudadesActualizadas).toEqual(['medellin']);
		expect(store.get('secop:v2:medellin')?.ttl).toBeUndefined();
		expect((await leerContratos('medellin',kv))?.contratos[0].valorContrato).toBe(12345);
		expect((await leerContratos('cali',kv))?.origen).toBe('snapshot');
		const datos=await leerCifras(kv);
		expect(datos.pgn.pagos).toBe(total.pagos);
		const sector=ejecucionPorSector(datos.pgn).find(f=>f.sector===salud.sector)!;
		expect(sector.vigente).toBe(salud.vigente+100);
		expect(sector.pagadoPct).toBeCloseTo(100*salud.pagos/sector.vigente);
		expect(sector.variacionPct).toBeCloseTo(100*(sector.vigente/salud.anterior!-1));
		expect(datos.referencia).toEqual(respaldo.referencia);
		expect(verificacionesPara(datos).every(v=>v.origen==='oficial')).toBe(true);
		expect(verificacionesPara(datos)[1].pagadoPct).toBe(macroPara(datos).ejecucionPGN.pagadoPct);
		expect(construirPayloadTarjeta({datos,dato:'ejecucion-pgn'}).cifraPrincipal).toBe(formatPorcentaje(100*total.pagos/p.vigente)+' ya pagado');
		detalle.pop();
		expect((await ejecutarSincronizacionCron({DATA_KV:kv},opciones)).pgnActualizado).toBe(false);
		expect(await leerCifras(kv)).toEqual(datos);
	});

	test('acepta cortes anteriores y evita porcentajes sin base',()=>{
		const {detalleSectores,...antiguo}=respaldo.pgn;
		expect(validarDatos({...respaldo,pgn:antiguo}).pgn).toEqual(antiguo);
		expect(ejecucionPorSector(antiguo)).toEqual([]);
		const filas=ejecucionPorSector({...antiguo,detalleSectores:[null,0].map(anterior=>({
			...detalleSectores![0],anterior,vigente:0,pagos:0
		}))});
		expect(filas.every(f=>f.pagadoPct===null && f.variacionPct===null)).toBe(true);
	});

	test('rechaza etapas imposibles, sectores duplicados y descuadres aunque el total nacional sea válido',()=>{
		const [primero,...resto]=respaldo.pgn.detalleSectores!;
		for(const cambio of [{pagos:primero.pagos-1},{sector:resto[0].sector},{obligaciones:-1},{anterior:NaN}]){
			const pgn={...respaldo.pgn,detalleSectores:[{...primero,...cambio},...resto]};
			expect(()=>validarDatos({...respaldo,pgn})).toThrow('Detalle sectorial');
		}
	});

	test('descarta KV malformado, datos imposibles y cortes no comparables',async()=>{
		const {kv}=crearKvMock();
		await kv.put('cifras:v2','{"pgn":{}}');
		expect(await leerCifras(kv)).toEqual(respaldo);
		for(const cambio of [{pagos:1e15},{vigente:null},{sectores:[]},{fecha:'2099-01-31'},{compromisos:-1}]){
			expect(()=>validarDatos({...respaldo,pgn:{...respaldo.pgn,...cambio} as typeof respaldo.pgn})).toThrow();
		}
		expect(()=>validarDatos({...respaldo,referencia:{...respaldo.referencia,fecha:'2025-12-31'}})).toThrow();
	});

	test('los cierres históricos se reproducen a partir de montos y del IPC',()=>{
		const montos=historico.presupuestoInicial;
		for(const [i,p] of serie.puntos.entries()){
			expect(p.anio).toBe(2010+i);
			expect(p.variacionNominalPct).toBeCloseTo(100*(montos[i+1]/montos[i]-1),8);
			expect(p.variacionRealPct).toBeCloseTo(variacionRealPct(p.variacionNominalPct,p.inflacionPct),8);
		}
		expect(Math.max(...serie.puntos.map(p=>p.deudaPctPib))).toBe(verificacionesPara(respaldo)[3].pibPicoPct!);
		expect(serie.puntos.at(-1)?.deudaPctPib).toBe(macroPara(respaldo).deudaPublica.valor);
	});
});
