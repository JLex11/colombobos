import { indicador, mediana, porDepartamento, type Zona } from './territorios';
import { formatBillones, formatPresupuesto } from './format';

export const regiones = porDepartamento.filter(d => d.id !== '11');
export const anios = Array.from({ length: 8 }, (_, i) => 2018 + i);
export type Series = Record<string, Record<string, number>>;

export function historico(zonas: Zona[], series: Series) {
	return anios.map(y => mediana(zonas.map(m => series[m.id][y] ?? null)));
}

export function resumen(zonas: Zona[]) {
	const comparables = zonas.filter(m => indicador([m], 'inversion').valor !== null);
	const monto = comparables.reduce((s, m) => s + m.inversion!, 0);
	const habitantes = indicador(zonas, 'poblacion').valor!;
	const referencia = indicador(comparables, 'inversion').valor;
	const valores = comparables.map(m => indicador([m], 'inversion').valor!);
	return {
		monto, habitantes, referencia,
		total: monto >= 1e12 ? formatBillones(monto / 1e12, { decimales: 2 }) : formatPresupuesto(monto),
		cobertura: comparables.length,
		mediana: mediana(valores),
		superan: valores.filter(v => referencia !== null && v > referencia).length,
		pago: indicador(zonas, 'pago'),
		propios: indicador(zonas, 'propios'),
	};
}

export function principal(zonas: Zona[]) {
	// Bogotá está fuera del conjunto municipal de Cundinamarca.
	return zonas[0].depto === '25'
		? zonas.reduce((a, b) => (a.habitantes ?? 0) > (b.habitantes ?? 0) ? a : b)
		: zonas.find(m => m.id.endsWith('001'))!;
}
