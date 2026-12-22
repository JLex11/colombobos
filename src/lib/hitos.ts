export const periodosPresidenciales = [
	{ inicio: 2010, fin: 2014, etiqueta: 'Santos I' },
	{ inicio: 2014, fin: 2018, etiqueta: 'Santos II' },
	{ inicio: 2018, fin: 2022, etiqueta: 'Duque' },
	{ inicio: 2022, fin: 2026, etiqueta: 'Petro' },
];

const etiquetas = new Map([
	['Choque petrolero', 'Petróleo'],
	['Pandemia COVID-19', 'Pandemia'],
	['Alza tasas de interés', 'Tasas'],
]);

export function etiquetaHito(hito: string) {
	return etiquetas.get(hito) ?? hito;
}
