import { DATASET_SECOP_CONTRATOS, SODA_BASE_URL } from './fuentes';
import { normalizar } from './territorios';

export const urlContratos = 'https://www.datos.gov.co/d/' + DATASET_SECOP_CONTRATOS;

export interface Entidad {
	codigo: string;
	nit: string;
	nombre: string;
	otrosNombres: string[];
	contratos: number;
	directos: number;
	conOfertas: number;
	pesos: number;
	pesosDirectos: number;
	mayor: number;
}

export function filtroContratos(fechaCorte: string) {
	const siguiente = new Date(Date.parse(fechaCorte) + 86400000).toISOString().slice(0, 10);
	return `fecha_de_firma >= '${fechaCorte.slice(0, 4)}-01-01T00:00:00' AND fecha_de_firma < '${siguiente}T00:00:00' AND valor_del_contrato > 0`;
}

export function fuenteEntidad(codigo: string, fechaCorte: string) {
	const params = new URLSearchParams({
		$select: 'modalidad_de_contratacion,count(*) as contratos,sum(valor_del_contrato) as valor,max(valor_del_contrato) as mayor',
		$where: filtroContratos(fechaCorte) + ' AND codigo_entidad=' + codigo,
		$group: 'modalidad_de_contratacion',
	});
	return SODA_BASE_URL + '/' + DATASET_SECOP_CONTRATOS + '.json?' + params;
}

export function buscarEntidades(entidades: Entidad[], params: URLSearchParams) {
	const q = (params.get('q') ?? '').trim().slice(0, 150);
	const clave = normalizar(q);
	const porcentaje = params.get('orden') === 'porcentaje';
	const resultado = entidades.filter(e => !q || (clave && (
		e.codigo.includes(clave) || e.nit.includes(clave) ||
		[e.nombre, ...e.otrosNombres].some(n => normalizar(n).includes(clave))
	)));
	resultado.sort((a, b) =>
		(porcentaje ? b.directos / b.contratos - a.directos / a.contratos : 0) ||
		b.directos - a.directos || b.contratos - a.contratos || a.codigo.localeCompare(b.codigo));
	const porPagina = 25;
	const paginas = Math.max(1, Math.ceil(resultado.length / porPagina));
	const pagina = Math.min(paginas, Math.max(1, Math.trunc(Number(params.get('pagina'))) || 1));
	return { q, porcentaje, pagina, paginas, encontrados: resultado.length,
		filas: resultado.slice((pagina - 1) * porPagina, pagina * porPagina) };
}
