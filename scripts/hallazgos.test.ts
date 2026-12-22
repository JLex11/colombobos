import { expect, test } from 'bun:test';
import { anioDe, archivar, claveAnual, clavePortada, anual, portada } from '../src/lib/hallazgos/archivo';
import { leerRespaldo, publicarArchivo } from './hallazgos';

const archivo = await leerRespaldo();
const primera = archivo.indice.historias[0];
const fecha = primera.publicada;

test('cada publicación de portada tiene su copia y rotar el día no crea revisiones', () => {
	expect(archivar(archivo.indice.historias, '2099-12-01', archivo)).toBe(archivo);
	for (const h of archivo.indice.historias) {
		expect(anioDe(h.slug)).toBe(h.fuentes[0].fechaCorte.slice(0,4));
	}
});

test('una revisión del mismo corte preserva la página anterior y un nuevo corte recibe URL propia', () => {
	const inicio = archivar([primera], fecha);
	const original = inicio.indice.historias[0];
	const revisado = archivar([{ ...primera, resumen: 'Resumen revisado' }], fecha, inicio);
	const anio = anioDe(original.slug)!;
	expect(revisado.indice.historias[0].slug).toBe(original.slug + '-r2');
	expect(revisado.cortes[anio].historias[0]).toEqual(original);
	expect(inicio.cortes[anio].historias).toHaveLength(1);
	const otro = archivar([{ ...primera, fuentes: [{...primera.fuentes[0], fechaCorte: '2099-01-31'}] }], '2099-02-01', revisado);
	expect(otro.indice.anios).toEqual(['2099',anio]);
	expect(otro.indice.historias[0].revision).toBe(1);
	expect(otro.cortes[anio]).toBe(revisado.cortes[anio]);
	expect(() => archivar([primera], fecha, otro)).toThrow('Retroceso');
});

test('validación de URLs, identificadores, gráficos y año del archivo', () => {
	const lote = archivar([primera],fecha).indice;
	for (const cambio of [
		{ slug: 'inventado' }, { enlace: '//otro.example' }, { revision: 0 }, { publicada: '2020-02-31' },
		{ fuentes: [] }, { fuentes: [{...primera.fuentes[0],urlOficial:'https://otro.example'}] },
		{ grafico: { tipo: 'waffle', porcentaje: 102, nombre: 'Porción' } },
		{ grafico: { tipo: 'ranking', unidad: 'porcentaje', filas: [] } },
	]) expect(portada.safeParse({ ...lote, historias: [{...lote.historias[0],...cambio}] }).success).toBeFalse();
	expect(anual('2001').safeParse(lote).success).toBeFalse();
	expect(anioDe('etapas-2026-13')).toBeUndefined();
});

test('la portada se publica al final y reintentar tras un fallo parcial no duplica escrituras', async () => {
	const kv = new Map<string, unknown>();
	const escrituras: string[] = [];
	let falla = true;
	async function enviar(clave: string, valor?: string) {
		if (valor === undefined) return kv.get(clave) ?? null;
		if (clave === clavePortada && falla) throw Error('sin conexión');
		escrituras.push(clave);
		kv.set(clave, JSON.parse(valor));
	}
	await expect(publicarArchivo(archivo,enviar)).rejects.toThrow('sin conexión');
	expect(kv.has(clavePortada)).toBeFalse();
	falla = false;
	expect(await publicarArchivo(archivo,enviar)).toBe(1);
	expect(escrituras.at(-1)).toBe(clavePortada);
	expect(await publicarArchivo(archivo,enviar)).toBe(0);
	const anio = archivo.indice.anios[0];
	const lote = structuredClone(archivo.cortes[anio]);
	lote.historias[0].resumen += ' Cambio remoto';
	kv.set(claveAnual(anio), lote);
	await expect(publicarArchivo(archivo,enviar)).rejects.toThrow('Conflicto');
});
