import { expect, test } from 'bun:test';
import { strToU8, zipSync } from 'fflate';
import { recaudoDian, referenciaPara } from './actualizar';

function libro(filas: Record<string, string | number>[], hoja: 1 | 3) {
	const textos: string[] = [];
	const datos = filas.map((fila, i) => '<row>' + Object.entries(fila).map(([col, valor]) => {
		const cadena = typeof valor === 'string';
		const v = cadena ? textos.push(valor) - 1 : valor;
		return `<c r="${col}${i+1}"${cadena ? ' t="s"' : ''}><v>${v}</v></c>`;
	}).join('') + '</row>').join('');
	return new Response(zipSync({
		'xl/sharedStrings.xml': strToU8(textos.map(t => '<si><t>' + t + '</t></si>').join('')),
		['xl/worksheets/sheet' + hoja + '.xml']: strToU8(datos),
	}));
}

test('DIAN convierte millones a pesos y rechaza un total que no cuadra', async () => {
	const consulta = (total: number) => (async () => libro([
		{}, {}, { B: 'RECAUDO BRUTO' }, { B: 'Enero a octubre 2026 en millones de pesos' },
		{}, { Z: 'TOTAL' }, { A: '2026(p)', Z: 1.5 },
		...Array.from({ length: 34 }, () => ({ Z: 2 })),
		{ B: 'TOTAL AÑO 2026', Z: total },
	], 1)) as typeof fetch;
	expect(await recaudoDian(consulta(69.5))).toEqual({ fecha: '2026-10-31', pesos: 69500000 });
	await expect(recaudoDian(consulta(70))).rejects.toThrow('no concilia');
});

test('DANE exige mes, columna anual y dos años de población', async () => {
	const consultar = (mes: string) => (async (url: string) => url.includes('IPC')
		? libro([{ A: '(' + mes + ')' }, { B: 'Mensual', D: 'Anual' }, { A: 2026, B: 0.2, D: 6.62 }], 3)
		: libro([2025, 2026].map(B => ({ A: 'Total Nacional', B, C: 'Total', D: 50000000 + B })), 3)
	) as typeof fetch;
	expect(await referenciaPara('2026-11-30', consultar('noviembre'))).toMatchObject({
		ipc: 6.62, poblacion: 50002026, anterior: 50002025,
	});
	await expect(referenciaPara('2026-11-30', consultar('octubre'))).rejects.toThrow('anexo');
});
