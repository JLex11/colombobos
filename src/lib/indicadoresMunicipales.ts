import { formatCOP, formatPorcentaje } from './format';

export const normalizar = (v: string) => v.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z0-9]/g,'');

export const indicadores = {
	inversion: 'Inversión por habitante',
	pago: 'Porcentaje pagado',
	propios: 'Ingresos propios',
	poblacion: 'Población',
};
export type Indicador = keyof typeof indicadores;
export type Zona = {
	id: string; nombre: string; depto: string; habitantes: number | null;
	capital: number | null; propios: number | null; ingresos: number | null;
	inversion: number | null; pagos: number | null; contratos: number | null;
};

// BPIN 202500000002103. Conservar el dato original hasta contrastar el presupuesto reportado.
export const enRevision = (m: Zona) => m.id === '86757' && (m.inversion ?? 0) > 28e12;

export function indicador(filas: Zona[], tipo: Indicador) {
	let suma = 0, base = 0, cobertura = 0;
	for (const m of filas) {
		if (enRevision(m) && (tipo === 'inversion' || tipo === 'pago')) continue;
		const [n,d] = tipo === 'inversion' ? [m.inversion,m.habitantes] :
			tipo === 'pago' ? [m.pagos,m.inversion] : tipo === 'propios' ? [m.propios,m.ingresos] : [m.habitantes,1];
		if (n == null || n < 0 || !d || d < 0 || (tipo === 'pago' && n > d)) continue;
		suma += n;
		base += d;
		cobertura++;
	}
	const valor = !cobertura ? null : tipo === 'poblacion' ? suma :
		tipo === 'inversion' ? Math.round(suma/base) : suma/base*100;
	return { valor,cobertura };
}

export function mostrar(n: number | null, tipo: Indicador) {
	if (n == null) return 'Sin dato';
	if (tipo === 'poblacion') return n.toLocaleString('es-CO');
	return tipo === 'inversion' ? formatCOP(n) : formatPorcentaje(n);
}
export function mediana(valores: (number|null)[]) {
	const v = valores.filter(n => n !== null).sort((a,b)=>a-b);
	return v.length ? (v[Math.floor(v.length/2)] + v[Math.floor((v.length-1)/2)]) / 2 : null;
}
