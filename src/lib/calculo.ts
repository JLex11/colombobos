export const UVT_2026_COP = 52_374;
export const SALARIO_MINIMO_2026 = 1_750_905;

/** Art. 383 ET. Base mensual ya depurada, tramos hasta 360 UVT. */
export function ejemploRetencion(base: number) {
	const uvt = UVT_2026_COP;
	if (!Number.isFinite(base) || base < 0 || base > 360 * uvt) throw Error('Base fuera del simulador');
	const segundo = base > 150 * uvt;
	const excedente = Math.max(0,base - (segundo ? 150 : 95)*uvt);
	const tarifa = segundo ? 28 : 19;
	const fijo = segundo ? 10 * uvt : 0;
	return {excedente,tarifa,fijo,retencion:Math.round(fijo + excedente * tarifa / 100)};
}

export function impuestoBebida2026(ml:number, gramosPor100:number) {
	if (![ml,gramosPor100].every(x=>Number.isFinite(x) && x>=0)) throw Error('Cantidad inválida');
	const tarifa = gramosPor100 < 5 ? 0 : gramosPor100 < 9 ? 40 : 68;
	return {tarifa,impuesto:Math.round(ml*tarifa/100)};
}

export const NOTA_LIMITE_MODO_CASA =
	'Ojo: un país no funciona idéntico a una casa. El Estado puede emitir deuda propia y cobra impuestos sobre toda la economía; esta analogía solo ayuda a dimensionar el tamaño del hueco.';

export interface ResultadoModoCasa {
	ingreso: number;
	gasto: number;
	deficitMensual: number;
	deficitPct: number;
	notaLimite: string;
}

export interface ResultadoEjecucionPGN {
	pctComprometido: number;
	pctPagado: number;
	pctRezago: number;
}

/** Fórmula de Fisher para convertir variación nominal (%) a real (%) descontando inflación (%). */
export function variacionRealPct(variacionNominalPct: number, inflacionPct: number): number {
	const factorInflacion = 1 + inflacionPct / 100;
	if (factorInflacion <= 0) {
		throw new Error('La inflación no puede ser menor o igual a -100%.');
	}
	return ((1 + variacionNominalPct / 100) / factorInflacion - 1) * 100;
}

/** Trae un monto histórico en pesos nominales a pesos de hoy usando índices IPC. */
export function aPlataDeHoy(valorNominal: number, ipcOrigen: number, ipcActual: number): number {
	if (ipcOrigen <= 0 || ipcActual <= 0) {
		throw new Error('Los índices IPC deben ser mayores que cero.');
	}
	return valorNominal * (ipcActual / ipcOrigen);
}

/** Expresa un valor monetario como porcentaje del PIB (misma unidad monetaria). */
export function porcentajeDelPIB(valor: number, pib: number): number {
	if (pib <= 0) {
		throw new Error('El PIB debe ser mayor que cero.');
	}
	return (valor / pib) * 100;
}

/** Divide un monto total entre la población para obtener el valor por persona. */
export function perCapita(valorTotal: number, poblacion: number): number {
	if (poblacion <= 0) {
		throw new Error('La población debe ser mayor que cero.');
	}
	return valorTotal / poblacion;
}

/** Convierte UVT a pesos colombianos (valor UVT por defecto: referencia 2026). */
export function uvtAPesos(uvt: number, valorUvt = UVT_2026_COP): number {
	if (valorUvt <= 0) {
		throw new Error('El valor de la UVT debe ser mayor que cero.');
	}
	return uvt * valorUvt;
}

/** Ambos porcentajes tienen el mismo denominador (PIB), que se cancela en el cociente. */
export function calcularModoCasa(
	ingresoHogarMensual: number,
	{ ingresosPctPib, gastosPctPib }: { ingresosPctPib: number; gastosPctPib: number },
): ResultadoModoCasa {
	if (!Number.isFinite(ingresoHogarMensual) || ingresoHogarMensual <= 0) {
		throw new Error('El ingreso del hogar debe ser mayor que cero.');
	}
	if (!Number.isFinite(ingresosPctPib) || ingresosPctPib <= 0 || !Number.isFinite(gastosPctPib) || gastosPctPib < 0) {
		throw new Error('Revisa los ingresos y gastos del país.');
	}
	const proporcion = gastosPctPib / ingresosPctPib;
	const gasto = Math.round(ingresoHogarMensual * proporcion);
	const deficitMensual = gasto - Math.round(ingresoHogarMensual);
	return {
		ingreso: Math.round(ingresoHogarMensual),
		gasto,
		deficitMensual,
		deficitPct: (proporcion - 1) * 100,
		notaLimite: NOTA_LIMITE_MODO_CASA,
	};
}

/** Calcula porcentajes de ejecución del PGN (Con contrato, Ya pagado y rezago frente a lo aprobado). */
export function calcularEjecucionPGN(
	apropiado: number,
	comprometido: number,
	pagado: number,
): ResultadoEjecucionPGN {
	if (apropiado <= 0) {
		throw new Error('La apropiación vigente debe ser mayor que cero.');
	}
	const pctComprometido = Math.round((comprometido / apropiado) * 1000) / 10;
	const pctPagado = Math.round((pagado / apropiado) * 1000) / 10;
	const pctRezago = Math.round(Math.max(0, 100 - pctPagado) * 10) / 10;
	return {
		pctComprometido,
		pctPagado,
		pctRezago,
	};
}
