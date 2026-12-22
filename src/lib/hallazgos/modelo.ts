export const temas = {
	presupuesto: 'Presupuesto',
	ejecucion: 'Ejecución',
	impuestos: 'Impuestos',
	contratacion: 'Contratación',
	deuda: 'Deuda y déficit',
	regiones: 'Regiones',
};

export interface Fuente {
	fuente: string;
	urlOficial: string;
	fechaCorte: string;
}

export interface Fila { nombre: string; valor: number }
export type Grafico =
	| { tipo: 'mapa'; indicador: 'inversion' | 'pago' | 'propios'; filas: (Fila & { id: string; cobertura: number; total: number })[] }
	| { tipo: 'divergentes'; filas: { nombre: string; nominal: number; real: number }[] }
	| { tipo: 'ranking' | 'etapas'; filas: Fila[]; unidad: 'porcentaje' | 'puntos' }
	| { tipo: 'waffle'; porcentaje: number; nombre: string }
	| { tipo: 'puntos'; gobierno: number; carf: number }
	| { tipo: 'serie'; puntos: { anio: number; deudaPctPib: number }[] };

export interface Hallazgo {
	id: string;
	tema: keyof typeof temas;
	titulos: [string, string];
	resumen: string;
	contexto: string;
	fuentes: Fuente[];
	enlace: string;
	accion: string;
	pie: string;
	grafico: Grafico;
	// Intensidad de la señal dentro de su propia regla, de 0 a 1.
	magnitud: number;
}
