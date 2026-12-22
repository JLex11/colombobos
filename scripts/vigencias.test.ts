import { expect, test } from 'bun:test';
import { detectarVigencias, leerUVT, type vigentes } from './vigencias';

const base: typeof vigentes = {
	pgn: 2026, dian: 2026, meta: 2026, oec: 2025, atlas: 2025,
	uvt: 2026, valorUVT: 52374, salario: 2026, valorSalario: 1750905, bebidas: 2026,
};
const anexoDian = (anio: number) =>
	`<a href="/dian/cifras/EstadisticasRecaudo/Recaudo-bruto-por-seccionales-y-tipo-de-impuesto-2005-${anio}.xlsx">Excel</a>`;
const anexoOec = (anio: number) =>
	`<a href="https://colaboracion.dnp.gov.co/CDT/HistoricoOEC_Con_SGR_Para_Municipios_Periodo_2000_${anio}.xlsx">OEC</a>`;
const articulo = (anio: number, valor: string) =>
	`<p><a name="1.2.1">UVT</a> Fijar ($${valor}) el valor de la Unidad de Valor Tributario -UVT que regir&aacute; durante el a&ntilde;o ${anio}.</p><p>Otras tarifas para 2029</p>`;
const fuentes = {
	EstadisticasRecaudo: anexoDian(2026),
	'CIFFIT/OEC': anexoOec(2025),
	normograma: articulo(2026, '52.374'),
	'5phs-yqfw': '[{"ultimo":"2026"}]',
	'u3qu-swda': JSON.stringify(['220', '2025', '2026', '2027', '2103'].map(vigencia => ({ vigencia, n: '50' }))),
};

async function simular(fecha: string, cambios: Partial<Record<keyof typeof fuentes, string | null>> = {}) {
	const solicitar = (async (url: string) => {
		const par = Object.entries({ ...fuentes, ...cambios }).find(([clave]) => url.includes(clave));
		if (!par || par[1] === null) return new Response(null, { status: 503 });
		return new Response(par[1]);
	}) as typeof fetch;
	const filas = await detectarVigencias(solicitar, new Date(fecha), base);
	return Object.fromEntries(filas.map(f => [f.fuente, f]));
}

test('el calendario usa medianoche colombiana y separa recordatorios de publicaciones', async () => {
	const antes = await simular('2026-12-01T04:59:59Z');
	expect(Object.keys(antes)).toHaveLength(9);
	expect(Object.values(antes).every(f => f.estado === 'Al día')).toBe(true);
	const diciembre = await simular('2027-01-01T04:59:59Z');
	const enero = await simular('2027-01-01T05:00:00Z');
	for (const nombre of ['Meta DIAN', 'UVT', 'Salario mínimo', 'Bebidas azucaradas']) {
		expect(diciembre[nombre].estado).toBe('Preparar');
		expect(enero[nombre].estado).toBe('Revisar');
	}
	expect(enero['Recaudo DIAN'].estado).toBe('Al día');
});

test('identifica el nuevo Excel y su meta sin confiar en dominios externos o archivos ajenos', async () => {
	const datos = await simular('2027-02-10T12:00:00Z', {
		EstadisticasRecaudo: anexoDian(2027) + anexoDian(2026) + anexoDian(2028).replace('/dian/', 'https://example.org/dian/'),
		'5phs-yqfw': '[{"ultimo":"2027"}]',
		'CIFFIT/OEC': anexoOec(2025) + anexoOec(2026).replace('Con_SGR', 'Sin_SGR'),
	});
	expect(datos['Recaudo DIAN'].url).toEndWith('2005-2027.xlsx');
	expect(datos['Recaudo DIAN'].estado).toBe('Revisar');
	expect(datos['Meta DIAN'].estado).toBe('Revisar');
	expect(datos.PGN.estado).toBe('Preparar');
	expect(datos['Atlas municipal'].estado).toBe('Al día');
});

test('el atlas exige un año terminado con OEC y proyectos del mismo periodo', async () => {
	const cambios = { 'CIFFIT/OEC': anexoOec(2026) };
	const antes = await simular('2026-12-22T12:00:00Z', cambios);
	expect(antes['Anexo OEC'].estado).toBe('Revisar');
	expect(antes['Atlas municipal'].estado).toBe('Al día');
	const despues = await simular('2027-01-10T12:00:00Z', cambios);
	expect(despues['Atlas municipal'].estado).toBe('Revisar');
	expect(despues['Atlas municipal'].detalle).toContain('terminado 2026');
});

test('la UVT se toma del artículo vigente y detecta también una corrección del mismo año', async () => {
	expect(leerUVT(articulo(2027, '55.000'))).toEqual({ anio: 2027, pesos: 55000 });
	expect(() => leerUVT(articulo(2027, '55.000').replace('1.2.1', '1.2.2'))).toThrow();
	const datos = await simular('2026-11-01T12:00:00Z', { normograma: articulo(2026, '52.375') });
	expect(datos.UVT.estado).toBe('Revisar');
});

test('una caída o un esquema desconocido conservan las alertas independientes', async () => {
	const datos = await simular('2026-12-22T12:00:00Z', {
		EstadisticasRecaudo: null, 'CIFFIT/OEC': '<html>Sin datos</html>',
		'5phs-yqfw': '[]', 'u3qu-swda': '[{"vigencia":"2103","n":"1"}]',
		normograma: articulo(2027, '55.000'),
	});
	for (const fuente of ['Recaudo DIAN', 'Anexo OEC', 'PGN', 'MapaInversiones']) expect(datos[fuente].estado).toBe('Error');
	expect(datos['Atlas municipal']).toBeUndefined();
	expect(datos.UVT.estado).toBe('Revisar');
});
