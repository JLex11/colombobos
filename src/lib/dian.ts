import { parseNumeroSoda } from './schemas';

// La DIAN incluye mecanismos de recaudo y partidas sin clasificar junto a los impuestos.
export const columnasDian = [
	['C', 'RENTA CUOTAS', 'Renta por cuotas'],
	['D', 'IVA DECLARACIONES', 'IVA en declaraciones'],
	['E', 'RETENCIONES', 'Retenciones en la fuente'],
	['F', 'EXTERNOS', 'Tributos de comercio exterior'],
	['G', 'SEGURIDAD DEMOCRATICA', 'Seguridad democrática'],
	['H', 'PATRIMONIO', 'Patrimonio'],
	['I', 'RIQUEZA', 'Riqueza'],
	['J', 'PRECIOS DE TRANSFERENCIA', 'Precios de transferencia'],
	['K', 'GMF', '4 por mil (GMF)'],
	['L', 'CONSUMO', 'Consumo'],
	['M', 'GASOLINA Y ACPM', 'Gasolina y ACPM'],
	['N', 'CREE RETENCIONES', 'Retenciones del CREE'],
	['O', 'CREE DECLARACIONES', 'Declaraciones del CREE'],
	['P', 'AL CARBONO', 'Carbono'],
	['Q', 'SIMPLE', 'Régimen simple'],
	['R', 'NORMALIZACION', 'Normalización tributaria'],
	['S', 'CONSUMO BIENES', 'Consumo de bienes inmuebles'],
	['T', 'IVA_EXTERIOR', 'IVA del exterior'],
	['U', 'PRODUCTOS PLÁSTICOS', 'Plásticos de un solo uso'],
	['V', 'BEBIDAS ULTRA PROCESADAS', 'Bebidas azucaradas ultraprocesadas'],
	['W', 'PRODUCTOS COMESTIBLES', 'Comestibles ultraprocesados'],
	['X', 'IMPUESTO ESPECIAL PARA EL CATATUMBO', 'Impuesto especial para el Catatumbo'],
	['Y', 'POR CLASIFICAR', 'Por clasificar'],
] as const;

interface Rubro { nombre: string; pesos: number }
export interface DetalleDian {
	impuestos: Rubro[];
	seccionales: (Rubro & { porImpuesto: number[] })[];
}
export interface RecaudoDian { fecha: string; pesos: number; detalle?: DetalleDian }

const monto = (n: number) => Number.isSafeInteger(n) && n >= 0;
const suma = (valores: number[]) => valores.reduce((a, b) => a + b, 0);

export function validarDetalleDian(detalle: DetalleDian, total: number) {
	const { impuestos, seccionales } = detalle;
	if (!Array.isArray(impuestos) || impuestos.length !== columnasDian.length
		|| !Array.isArray(seccionales) || seccionales.length < 35) throw Error('DIAN sin cobertura completa');
	const nombres = new Set<string>();
	for (const { nombre, pesos, porImpuesto } of seccionales) {
		if (typeof nombre !== 'string' || !nombre.trim() || nombres.has(nombre.trim().toUpperCase()))
			throw Error('Seccional DIAN vacía o duplicada');
		nombres.add(nombre.trim().toUpperCase());
		if (!monto(pesos) || !Array.isArray(porImpuesto) || porImpuesto.length !== impuestos.length
			|| !porImpuesto.every(monto) || suma(porImpuesto) !== pesos)
			throw Error('No concilia el recaudo de la seccional ' + nombre);
	}
	for (const [i, { nombre, pesos }] of impuestos.entries()) {
		if (nombre !== columnasDian[i][2] || !monto(pesos) || suma(seccionales.map(s => s.porImpuesto[i])) !== pesos)
			throw Error('No concilia la columna DIAN ' + columnasDian[i][0]);
	}
	if (suma(seccionales.map(s => s.pesos)) !== total || suma(impuestos.map(i => i.pesos)) !== total)
		throw Error('El total DIAN no concilia con el desglose');
}

type Fila = Record<string, string>;
function pesos(valor: string) {
	return Math.round(parseNumeroSoda(valor, 'millones DIAN') * 1e6);
}

export function desglosarDian(encabezado: Fila, filas: Fila[], anual: Fila) {
	if (encabezado.B !== 'DIRECCIÓN SECCIONAL') throw Error('Cambió el anexo DIAN');
	const impuestos = columnasDian.map(([col, titulo, nombre]) => {
		if (encabezado[col]?.replace(/\s*\d+\/$/, '') !== titulo) throw Error('Cambió la columna DIAN ' + col);
		return { nombre, pesos: pesos(anual[col]) };
	});
	const seccionales = filas.map(f => ({
		nombre: f.B?.trim(), pesos: pesos(f.Z), porImpuesto: columnasDian.map(([col]) => pesos(f[col])),
	}));
	const total = pesos(anual.Z);
	const detalle = { impuestos, seccionales };
	validarDetalleDian(detalle, total);
	return { pesos: total, detalle };
}
