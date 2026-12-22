import { expect, test } from 'bun:test';
import { strToU8, zipSync } from 'fflate';
import { recaudoDian, referenciaPara } from './actualizar';
import { columnasDian } from './dian';
import { respaldo, validarDatos } from './cifras';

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

function consultaDian(cambio: (filas: Record<string, string | number>[]) => void = () => {}) {
	const ceros = Object.fromEntries(columnasDian.map(([col]) => [col, 0]));
	const encabezado = Object.fromEntries(columnasDian.map(([col, titulo]) => [col, titulo]));
	const filas: Record<string, string | number>[] = [
		{}, {}, { B: 'RECAUDO BRUTO' }, { B: 'Enero a octubre 2026 en millones de pesos' },
		{}, { ...encabezado, B: 'DIRECCIÓN SECCIONAL', D: 'IVA DECLARACIONES 2/', Z: 'TOTAL' },
		{ ...ceros, A: '2026(p)', B: 'CALI', C: 1.499999, D: 0.000001, Z: 1.5 },
		...Array.from({ length: 34 }, (_,i) => ({ ...ceros, B: 'Seccional ' + i, D: 2, Z: 2 })),
		{ ...ceros, B: 'TOTAL AÑO 2026', C: 1.499999, D: 68.000001, Z: 69.5 },
	];
	cambio(filas);
	return (async () => libro(filas, 1)) as typeof fetch;
}

test('DIAN convierte millones a pesos y conserva cada cruce, incluidos ceros', async () => {
	const dian = await recaudoDian(consultaDian());
	expect(dian).toMatchObject({ fecha: '2026-10-31', pesos: 69500000 });
	expect(dian.detalle.seccionales[0].porImpuesto.slice(0, 3)).toEqual([1499999, 1, 0]);
	expect(dian.detalle.impuestos[1]).toEqual({ nombre: 'IVA en declaraciones', pesos: 68000001 });
});

test('DIAN rechaza cambios de esquema, valores ausentes, seccionales repetidas y descuadres', async () => {
	await expect(recaudoDian(consultaDian(f => { f[5].E = 'OTRO'; }))).rejects.toThrow('columna');
	await expect(recaudoDian(consultaDian(f => { delete f[6].Y; }))).rejects.toThrow();
	await expect(recaudoDian(consultaDian(f => { f[7].B = 'CALI'; }))).rejects.toThrow('duplicada');
	await expect(recaudoDian(consultaDian(f => { f[6].Z = 2; }))).rejects.toThrow('seccional');
	await expect(recaudoDian(consultaDian(f => { f.at(-1)!.D = 68; }))).rejects.toThrow('columna');
	await expect(recaudoDian(consultaDian(f => { f.at(-1)!.Z = 70; }))).rejects.toThrow('no concilia');
});

test('KV acepta el total histórico y rechaza cruces alterados aunque la seccional cuadre', () => {
	const { fecha, pesos } = respaldo.dian;
	expect(validarDatos({ ...respaldo, dian: { fecha, pesos } }).dian.pesos).toBe(pesos);
	const dian = structuredClone(respaldo.dian);
	const fila = dian.detalle!.seccionales.find(s => s.porImpuesto[0] > 0)!;
	fila.porImpuesto[0]--;
	fila.porImpuesto[1]++;
	expect(() => validarDatos({ ...respaldo, dian })).toThrow('columna');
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
