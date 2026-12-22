import { getKvJson } from './kv';
import { municipios, porCodigo, type Zona } from './territorios';
import destacadas from '../data/municipios.json';

export type Proyecto = [string, string, number, number];
export type Detalle = { serie: Record<string, number>; proyectos: Proyecto[] };
export type CorteMunicipal = {
	consulta: string;
	zonas: Zona[];
	detalles: Record<string, Detalle>;
};

export const claveMunicipal = 'territorios:2025:v1';

function monto(n: unknown) {
	return typeof n === 'number' && Number.isFinite(n) && n >= 0;
}

export function validarCorte(corte: CorteMunicipal) {
	if (new Date(corte.consulta).toISOString() !== corte.consulta ||
		!Array.isArray(corte.zonas) || corte.zonas.length !== municipios.length ||
		new Set(corte.zonas.map(z => z.id)).size !== municipios.length) throw Error('Directorio incompleto');
	let historicos = 0;
	for (const z of corte.zonas) {
		const original = porCodigo.get(z.id);
		const ficha = corte.detalles[z.id];
		if (!original || z.nombre !== original.nombre || z.depto !== original.depto ||
			!monto(z.habitantes) || !z.habitantes || !monto(z.inversion) || !monto(z.pagos) ||
			(z.contratos !== null && (!monto(z.contratos) || !Number.isSafeInteger(z.contratos))) ||
			['capital','propios','ingresos'].some(k => {
				const campo = k as 'capital'|'propios'|'ingresos';
				return !(z[campo] === null && original[campo] === null) && !monto(z[campo]);
			}) ||
			!Array.isArray(ficha?.proyectos) || !ficha.proyectos.length || ficha.proyectos.length > 3 ||
			!ficha.proyectos.every(p => Array.isArray(p) && p.length === 4 && typeof p[0] === 'string' &&
				p[0] && typeof p[1] === 'string' && p[1] && monto(p[2]) && monto(p[3])) ||
			!ficha.serie || typeof ficha.serie !== 'object' || Array.isArray(ficha.serie) ||
			Object.entries(ficha.serie).some(([y,n]) => !/^(201[89]|202[0-5])$/.test(y) || !monto(n)) ||
			(z.capital !== null && !monto(ficha.serie[2025]))) throw Error('Ficha municipal inválida: '+z.id);
		historicos += Object.keys(ficha.serie).length;
	}
	if (historicos < 1101*8 + 7) throw Error('Serie de gasto de capital incompleta');
	for (const m of destacadas) {
		const z = corte.zonas.find(z=>z.id===m.codigoDane)!;
		if (!z.inversion || z.pagos! > z.inversion || !z.ingresos || z.propios === null)
			throw Error('Falta base comparable para '+m.nombre);
	}
	if (corte.zonas.filter(z => z.contratos !== null).length < municipios.filter(z => z.contratos !== null).length)
		throw Error('Cobertura SECOP incompleta');
	return corte;
}

export async function leerCorteMunicipal(locals: unknown) {
	const corte = await getKvJson<CorteMunicipal>(claveMunicipal, locals);
	if (corte) {
		try { return validarCorte(corte); }
		catch { console.warn('Corte municipal inválido en KV, se usa el respaldo local'); }
	}
	return null;
}
