import { expect, test } from 'bun:test';
import ciudades from '../src/data/municipios.json';
import { limites, revisarAntiguedad } from './antiguedad';

const ahora = Date.parse('2026-12-22T11:17:00Z');
const haceHoras = (n: number) => new Date(ahora - n * 3600000).toISOString();
const haceDias = (n: number) => haceHoras(n * 24).slice(0, 10);
const respuesta = (datos: unknown, origen = 'kv') =>
	Response.json(datos, { headers: { 'X-Colombobos-Source': origen } });

function simular(macro: unknown, cambiar?: (url: URL) => Response | undefined) {
	return (async (entrada: string) => {
		const url = new URL(entrada);
		const otra = cambiar?.(url);
		if (otra) return otra;
		if (url.pathname === '/api/macro') return respuesta(macro);
		return respuesta({ consulta: haceHoras(url.pathname === '/api/secop' ? 48 : 72) });
	}) as typeof fetch;
}

const alLimite = {
	pgn: { fecha: haceDias(90) }, dian: { fecha: haceDias(75) }, referencia: { fecha: haceDias(90) },
};

test('los límites son inclusivos y el IPC del mismo mes sigue al presupuesto', async () => {
	const filas = await revisarAntiguedad(simular(alLimite), ahora);
	expect(filas).toHaveLength(5 + ciudades.length);
	expect(filas.filter(f => f.alerta)).toEqual([]);
	const vencidas = await revisarAntiguedad(simular(alLimite), ahora + 24 * 3600000);
	expect(vencidas.filter(f => !f.alerta).map(f => f.fuente)).toEqual(['IPC comparable']);
});

test('los cortes cambian de día a medianoche de Colombia y las consultas usan horas exactas', async () => {
	const medianoche = Date.parse('2026-12-23T05:00:00Z');
	const antes = await revisarAntiguedad(simular(alLimite), medianoche - 1);
	expect(antes[0].alerta).toBe('');
	expect(antes[3].alerta).toBe('Superó el límite');
	const despues = await revisarAntiguedad(simular(alLimite), medianoche);
	expect(despues[0].alerta).toBe('Superó el límite');
});

test('un IPC rezagado tiene su propio límite ajustable', async () => {
	const macro = { ...alLimite, pgn: { fecha: haceDias(15) }, referencia: { fecha: haceDias(46) } };
	const filas = await revisarAntiguedad(simular(macro), ahora);
	expect(filas.filter(f => f.alerta).map(f => f.fuente)).toEqual(['IPC comparable']);
	const ajustadas = await revisarAntiguedad(simular(macro), ahora, { ...limites, ipcDias: 46 });
	expect(ajustadas[2].alerta).toBe('');
});

test('rechaza fechas ausentes, imposibles, futuras y un IPC posterior al PGN', async () => {
	const filas = await revisarAntiguedad(simular({
		pgn: { fecha: '2026-02-30' }, dian: null, referencia: { fecha: haceDias(-1) },
	}), ahora);
	expect(filas.filter(f => f.alerta)).toHaveLength(3);
	const posterior = await revisarAntiguedad(simular({ ...alLimite, referencia: { fecha: haceDias(10) } }), ahora);
	expect(posterior[2].alerta).toContain('posterior');
});

test('reporta fallos parciales y respaldos sin ocultar las demás ciudades', async () => {
	const filas = await revisarAntiguedad(simular(alLimite, url => {
		if (url.pathname.includes('/municipio/')) return respuesta({}, 'snapshot');
		switch (url.searchParams.get('municipio')) {
			case 'cali': return respuesta({ consulta: haceHoras(49) });
			case 'medellin': return new Response(null, { status: 503 });
			case 'bogota': throw Error('Sin conexión');
			case 'cartagena': return respuesta({ consulta: haceDias(1) });
		}
	}), ahora);
	const alertas = Object.fromEntries(filas.filter(f => f.alerta).map(f => [f.fuente, f.alerta]));
	expect(alertas).toEqual({
		Municipios: expect.stringContaining('respaldo'),
		'SECOP · Cali': 'Superó el límite',
		'SECOP · Medellín': 'HTTP 503',
		'SECOP · Bogotá D.C.': 'La API no respondió',
		'SECOP · Cartagena': 'Fecha ausente o inválida',
	});
});
