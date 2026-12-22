import { rutaMunicipal } from './rutasMunicipales.mjs';
import datos from '../data/territorios.json';
import { indicador, type Zona } from './indicadoresMunicipales';
export * from './indicadoresMunicipales';

export const departamentos: Record<string,string> = datos.departamentos;
export const municipios: Zona[] = datos.municipios.map(fila => {
	const [id,nombre,habitantes,capital,propios,ingresos,inversion,pagos,contratos] =
		fila as [string,string,...(number | null)[]];
	return {id,nombre,depto:id.slice(0,2),habitantes,capital,propios,ingresos,inversion,pagos,contratos};
});
export const rutaFicha = (m: Zona) => rutaMunicipal(departamentos[m.depto], m.nombre);
export const porCodigo = new Map(municipios.map(m => [m.id,m]));
export const normalizar = (v: string) => v.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z0-9]/g,'');
export function agruparPorDepartamento(zonas: Zona[]) {
	return Object.keys(departamentos).sort().map(id => ({
		id,nombre:departamentos[id],ciudades:zonas.filter(m => m.depto === id)
	}));
}
export const porDepartamento = agruparPorDepartamento(municipios);
export const regiones = porDepartamento.filter(d => d.id !== '11');

export function resumenAtlas(zonas: Zona[]) {
	return agruparPorDepartamento(zonas).map(({ id, nombre, ciudades }) => ({
		id, nombre, total: ciudades.length,
		inversion: indicador(ciudades, 'inversion'),
		pago: indicador(ciudades, 'pago'),
		propios: indicador(ciudades, 'propios'),
		poblacion: indicador(ciudades, 'poblacion'),
	}));
}

export function similares(m: Zona, zonas = municipios) {
	const poblacion = m.habitantes;
	if (!poblacion) return [];
	return zonas.filter(o => o.id !== m.id && o.habitantes)
		.sort((a,b) => Math.abs(a.habitantes! - poblacion) - Math.abs(b.habitantes! - poblacion)).slice(0,10);
}
