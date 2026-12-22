export const escenarios = {
	transporte: {
		nombre: 'Transporte público', unidad: 'pasaje', cantidad: 'Pasajes al mes',
		precio: 3200, consumo: 44, cambio: 200, limite: 1000, paso: 10,
		cadena: ['Impuesto al carbono', 'Costo del combustible', 'Tarifa del pasaje'],
		contexto: 'Si el operador usa un combustible gravado, sus costos podrían cambiar. La tarifa depende también de decisiones locales y subsidios. Puede quedarse igual.',
	},
	combustible: {
		nombre: 'Gasolina', unidad: 'galón', cantidad: 'Galones al mes',
		precio: 16000, consumo: 10, cambio: 300, limite: 2000, paso: 10,
		cadena: ['Impuesto al carbono', 'Costo de la gasolina', 'Precio en la estación'],
		contexto: 'El impuesto es uno de los componentes del costo. El precio que ves en la estación también depende de la mezcla, la distribución y otros factores.',
	},
	mercado: {
		nombre: 'Mercado', unidad: 'compra', cantidad: 'Compras al mes',
		precio: 25000, consumo: 4, cambio: 5, limite: 30, paso: 1,
		cadena: ['Impuestos saludables', 'Costo para productores o importadores', 'Precio en la tienda'],
		contexto: 'Incluye solo las bebidas azucaradas y los alimentos ultraprocesados gravados que compras. Cada impuesto tiene sus propias reglas y la tienda puede absorber parte del costo.',
	},
	energia: {
		nombre: 'Energía', unidad: 'kWh', cantidad: 'kWh al mes',
		precio: 900, consumo: 150, cambio: 20, limite: 200, paso: 1,
		cadena: ['Impuesto al carbono', 'Generación con carbón', 'Costo por kWh'],
		contexto: 'Si se usa carbón gravado, podría cambiar el costo de generación. La tarifa depende de varias fuentes y componentes. Aquí solo varía el precio por kWh, con el mismo consumo y sin modificar cargos fijos.',
	},
};

export type Categoria = keyof typeof escenarios;

export function calcularEscenario(categoria: Categoria, precio: number, consumo: number, cambio: number) {
	const base = precio * consumo;
	const adicional = Math.round(categoria === 'mercado' ? base * cambio / 100 : consumo * cambio);
	return { base, adicional, total: base + adicional, anual: adicional * 12 };
}
