import dian from '../data/dian.json';
import { validarDetalleDian, type RecaudoDian } from './dian';
import base from '../data/macro.json';
import pgnLocal from '../data/pgn.json';
import ipc from '../data/referencias.json';
import historia from '../data/series.json';
import { parseMacroSnapshot, parseSeriesHistoricas, parseVerificaciones } from './schemas';
import { formatBillones, formatFechaCorte, formatPorcentaje } from './format';
import { variacionRealPct } from './calculo';
import { generarVerificacionesOficiales } from './noticias-ia';

export const serie = parseSeriesHistoricas(historia);
export interface SectorPGN {
	sector: string;
	vigente: number;
	compromisos: number;
	obligaciones: number;
	pagos: number;
	anterior: number | null;
}
export type Presupuesto = Omit<typeof pgnLocal, 'detalleSectores'> & { detalleSectores?: SectorPGN[] };
export type Datos = { dian: RecaudoDian; pgn: Presupuesto; referencia: typeof ipc; comparable: Presupuesto };
export const respaldo: Datos = { dian, pgn: pgnLocal, referencia: ipc, comparable: pgnLocal };
export const urlPGN = 'https://www.datos.gov.co/d/5phs-yqfw';
export const sectores = [
	['SERVICIO DE LA DEUDA PUBLICA NACIONAL','Servicio de la deuda'],
	['EDUCACION','Educación'],
	['SALUD Y PROTECCION SOCIAL','Salud y protección social'],
	['DEFENSA Y POLICIA','Defensa y Policía'],
	['TRABAJO','Trabajo'],
	['HACIENDA','Hacienda'],
	['TRANSPORTE','Transporte'],
];

const nombres = new Map<string, string>([
	...sectores.map(([clave, nombre]) => [clave, nombre] as const),
	['CONGRESO DE LA REPUBLICA', 'Congreso de la República'],
	['DEPORTE Y RECREACION', 'Deporte y recreación'],
	['EMPLEO PUBLICO', 'Empleo público'],
	['FISCALIA', 'Fiscalía'],
	['INCLUSION SOCIAL Y RECONCILIACION', 'Inclusión social y reconciliación'],
	['INFORMACION ESTADISTICA', 'Información estadística'],
	['MINAS Y ENERGIA', 'Minas y energía'],
	['PLANEACION', 'Planeación'],
	['PRESIDENCIA DE LA REPUBLICA', 'Presidencia de la República'],
	['REGISTRADURIA', 'Registraduría'],
]);
export function nombreSector(sector: string) {
	return nombres.get(sector) ?? sector[0] + sector.slice(1).toLowerCase();
}

function fecha(v: string) {
	return typeof v === "string" && /^20\d\d-\d\d-\d\d$/.test(v) && Number.isFinite(Date.parse(v)) && new Date(v).toISOString().slice(0,10) === v && v <= new Date().toISOString().slice(0,10);
}

function validarSectores(p: Presupuesto, filas: SectorPGN[]) {
	const fallo = 'Detalle sectorial del PGN inconsistente';
	if (!Array.isArray(filas)) throw Error(fallo);
	const porSector = new Map<string, SectorPGN>();
	for (const f of filas) {
		const etapas = [f.vigente, f.compromisos, f.obligaciones, f.pagos];
		if (typeof f.sector !== 'string' || !f.sector.trim() || porSector.has(f.sector)
			|| etapas.some((n,i) => !Number.isSafeInteger(n) || n < 0 || (i > 0 && n > etapas[i-1]))
			|| (f.anterior !== null && (!Number.isSafeInteger(f.anterior) || f.anterior < 0))) throw Error(fallo);
		porSector.set(f.sector, f);
	}
	for (const campo of ['vigente','compromisos','obligaciones','pagos'] as const) {
		if (filas.reduce((total,f) => total + f[campo], 0) !== p[campo]) throw Error(fallo);
	}
	const educacion = porSector.get('EDUCACION');
	if (sectores.some(([s],i) => porSector.get(s)?.vigente !== p.sectores[i])
		|| educacion?.pagos !== p.educacionPagos || educacion.compromisos !== p.educacionCompromisos
		|| educacion.anterior !== p.educacionAnterior
		|| filas.reduce((total,f) => total + (f.anterior ?? 0), 0) > p.anterior) throw Error(fallo);
}

export function ejecucionPorSector(p: Presupuesto) {
	return (p.detalleSectores ?? []).map(f => ({
		...f,
		pagadoPct: f.vigente ? 100 * f.pagos / f.vigente : null,
		variacionPct: f.anterior ? 100 * (f.vigente - f.anterior) / f.anterior : null,
	})).sort((a,b) => b.vigente - a.vigente);
}

export function validarPGN(p: Presupuesto) {
	const orden = [p.vigente,p.compromisos,p.obligaciones,p.pagos];
	const montos = [...orden,p.inicial,p.anterior,p.propios,p.educacionAnterior,p.educacionPagos,p.educacionCompromisos,...p.sectores];
	if (!Array.isArray(p.sectores) || !fecha(p.fecha) || !montos.every(n => Number.isSafeInteger(n) && n >= 0)
		|| !p.inicial || !p.anterior || !p.educacionAnterior || !p.propios || p.propios >= p.vigente
		|| orden.some((n,i) => i && n > orden[i-1]) || p.sectores.length !== sectores.length
		|| p.sectores.some(n => !n) || p.sectores.reduce((s,n)=>s+n,0) >= p.vigente
		|| p.educacionPagos > p.educacionCompromisos || p.educacionCompromisos > p.sectores[1]
		|| p.educacionPagos > p.pagos || p.educacionCompromisos > p.compromisos)
		throw Error('PGN incompleto o inconsistente');
	if (p.detalleSectores !== undefined) validarSectores(p, p.detalleSectores);
	return p;
}

export function validarDatos(d: Datos) {
	if (!Number.isSafeInteger(d.dian.pesos) || d.dian.pesos <= 0 || !fecha(d.dian.fecha)
		|| d.dian.fecha.slice(0,4)!==base.recaudoDIAN.fechaCorte.slice(0,4)) throw Error('Recaudo sin meta del mismo año');
	if (d.dian.detalle !== undefined) validarDetalleDian(d.dian.detalle, d.dian.pesos);
	const r = d.referencia;
	if (validarPGN(d.comparable).fecha !== r.fecha || validarPGN(d.pgn).fecha < r.fecha
		|| !Number.isFinite(r.ipc) || Math.abs(r.ipc) > 100 || r.ipc <= -100
		|| ![r.poblacion,r.anterior].every(n=>Number.isSafeInteger(n) && n>40e6 && n<100e6)
		|| typeof r.urlIpc !== 'string' || !/^https:\/\/www\.dane\.gov\.co\/files\/operaciones\/IPC\//.test(r.urlIpc))
		throw Error('Referencia de comparación inválida');
	return d;
}

export const urlDian='https://www.dian.gov.co/dian/cifras/EstadisticasRecaudo/Recaudo-bruto-por-seccionales-y-tipo-de-impuesto-2005-2026.xlsx';
export function macroPara({pgn:p,dian}: Datos) {
	const bruto=dian.pesos/1e12;
	const meta=base.recaudoDIAN.metaBillones;
	const pct = (n:number)=>100*n/p.vigente;
	const rubro = (id:string, etiqueta:string, pesos:number)=>({id,etiqueta,billones:pesos/1e12,porcentaje:pct(pesos)});
	const comun = {fechaCorte:p.fecha,fuente:'MinHacienda · PGN',urlOficial:urlPGN,totalBillones:p.vigente/1e12};
	return parseMacroSnapshot({
		...base,recaudoDIAN:{...base.recaudoDIAN,fechaCorte:dian.fecha,valor:bruto,fuente:'DIAN · Bruto preliminar',urlOficial:urlDian,
			cumplimientoPct:bruto/meta*100,faltanteBillones:meta-bruto},
		fechaCorte:p.fecha,notaCorte:'Cada indicador lleva su propio corte.',
		ejecucionPGN:{...comun,id:'ejecucion-pgn',valor:pct(p.pagos),unidad:'porcentaje',etiqueta:'Presupuesto pagado',
			terminoOficial:'Ejecución PGN',metodologia:'Pagos acumulados divididos por la apropiación vigente del mismo mes.',
			formula:'pagos / vigente × 100',apropiadoPct:100,comprometidoPct:pct(p.compromisos),pagadoPct:pct(p.pagos),rezagoPct:100-pct(p.pagos)},
		flujoGasto:{...comun,metodologia:'Apropiación vigente por sector y fuente presupuestal. La fuente identifica los recursos de la Nación y los propios de las entidades.',
			porSector:[...sectores.map(([,nombre],i)=>rubro('sector-'+i,nombre,p.sectores[i])),
				rubro('otros','Otros sectores',p.vigente-p.sectores.reduce((a,b)=>a+b,0))],
			porOrigen:[rubro('nacion','Recursos de la Nación',p.vigente-p.propios),rubro('propios','Recursos propios de entidades',p.propios)]}
	});
}

export function comparaciones({comparable:p,referencia:r}: Datos) {
	return [false,true].map(educacion=>{
		const monto = educacion ? p.sectores[1] : p.vigente;
		const anterior = educacion ? p.educacionAnterior : p.anterior;
		const nominalPct = (monto/anterior-1)*100;
		return {
			id:educacion?'educacion':'presupuesto', etiqueta:educacion?'Presupuesto de educación':'Presupuesto nacional vigente',
			nominalPct,inflacionPct:r.ipc,montoRefLabel:formatBillones(monto/1e12,{decimales:2}),
			perCapitaVariacionPct:variacionRealPct((monto/anterior*r.anterior/r.poblacion-1)*100,r.ipc),
			comprometidoPct:100*(educacion?p.educacionCompromisos:p.compromisos)/monto,
			pagadoPct:100*(educacion?p.educacionPagos:p.pagos)/monto,
			monto,anterior,fechaCorte:p.fecha,
		};
	});
}

export function verificacionesPara(d: Datos) {
	const [ejecucion,recaudo] = generarVerificacionesOficiales(macroPara(d));
	const [total,educacion] = comparaciones(d).map(c=>({
		id:c.id+'-real',tema:'presupuesto',origen:'oficial',titular:c.etiqueta+' · '+c.montoRefLabel,
		dondeSono:'Comparación interanual de apropiaciones vigentes',fechaPublicacion:c.fechaCorte,
		etiquetaOjo:'Con inflación',tipoCalculo:'inflacion',nominalPct:c.nominalPct,inflacionPct:c.inflacionPct,
		montoRefLabel:c.montoRefLabel,loQueNoTeCuentan:'Frente al mismo mes del año anterior, la variación en poder de compra fue de '+formatPorcentaje(variacionRealPct(c.nominalPct,c.inflacionPct),{decimales:2})+'.',
		fuente:'MinHacienda · DANE',urlOficial:urlPGN,fechaCorte:c.fechaCorte,
	}));
	const pico = serie.puntos.reduce((a,b)=>a.deudaPctPib>b.deudaPctPib?a:b);
	const ultimo = serie.puntos.at(-1)!;
	const antes = serie.puntos.find(p=>p.anio===2022)!;
	return parseVerificaciones([total,ejecucion,educacion,{
		id:'deuda-publica-pib',tema:'deuda',origen:'oficial',tipoCalculo:'pib',titular:'Deuda bruta del Gobierno Nacional Central',
		dondeSono:'Banco de la República · Cuadro 6',fechaPublicacion:serie.fechaCorte,fechaCorte:serie.fechaCorte,
		nominalPct:0,inflacionPct:0,etiquetaOjo:'Serie anual',montoRefLabel:formatPorcentaje(ultimo.deudaPctPib)+' del PIB',
		pibAntesPct:antes.deudaPctPib,pibAntesAnio:antes.anio,pibActualPct:ultimo.deudaPctPib,pibPicoPct:pico.deudaPctPib,pibPicoAnio:pico.anio,
		loQueNoTeCuentan:'Entre 2010 y '+ultimo.anio+' el máximo anual fue en '+pico.anio+'. Último cierre preliminar de '+formatFechaCorte(serie.fechaCorte)+'.',
		fuente:serie.fuente,urlOficial:serie.urlOficial,
	},recaudo]);
}
