export const UVT_2026_COP = 51_579;
export const DEFICIT_BASE_PCT = 5.1;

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

/**
 * Traduce el déficit fiscal (% sobre la base de ingreso) a un presupuesto de hogar mensual.
 * Ej.: $4.000.000 con 5,1% -> gasta $4.204.000 (~$4,2M), hueco mensual de $204.000.
 */
export function calcularModoCasa(
	ingresoHogarMensual: number,
	deficitPctSobreBase = DEFICIT_BASE_PCT,
): ResultadoModoCasa {
	if (!Number.isFinite(ingresoHogarMensual) || ingresoHogarMensual <= 0) {
		throw new Error('El ingreso del hogar debe ser mayor que cero.');
	}
	const deficitMensual = Math.round(ingresoHogarMensual * (deficitPctSobreBase / 100));
	const gasto = Math.round(ingresoHogarMensual + deficitMensual);
	return {
		ingreso: Math.round(ingresoHogarMensual),
		gasto,
		deficitMensual,
		deficitPct: deficitPctSobreBase,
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
