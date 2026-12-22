import { describe, expect, test } from 'bun:test';
import { macroPara, respaldo, verificacionesPara } from './cifras';
import { noviembre2026 } from '../../tests/corteNacional';
const macroRaw=macroPara(noviembre2026);
const verificacionesRaw=verificacionesPara(respaldo);
import {
	combinarVerificaciones,
	extraerVerificacionesConWorkersAi,
	generarVerificacionesOficiales,
	parsearRssItems,
	type WorkersAiLike,
} from './noticias-ia';
import { parseMacroSnapshot, parseVerificaciones } from './schemas';

const RSS_SAMPLE = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>Finanzas públicas Colombia</title>
    <item>
      <title><![CDATA[Presupuesto de salud subiría 12,5% en 2027 - Portafolio]]></title>
      <link>https://www.portafolio.co/demo-salud?a=1&amp;b=2</link>
      <pubDate>Mon, 21 Dec 2026 12:00:00 GMT</pubDate>
      <source url="https://www.portafolio.co">Portafolio</source>
    </item>
    <item>
      <title>Deuda &amp; gasto en debate del Congreso - La República</title>
      <link>https://www.larepublica.co/demo-deuda</link>
      <pubDate>Sun, 20 Dec 2026 09:30:00 GMT</pubDate>
    </item>
    <item>
      <title>Tercer titular que supera el límite - El Tiempo</title>
      <link>https://www.eltiempo.com/demo-3</link>
      <pubDate>Sat, 19 Dec 2026 08:00:00 GMT</pubDate>
    </item>
  </channel>
</rss>`;

describe('noticias-ia', () => {
	test('parsearRssItems limpia CDATA, entidades XML, separa fuente y respeta límite', () => {
		const items = parsearRssItems(RSS_SAMPLE, 2);
		expect(items).toHaveLength(2);

		expect(items[0]?.titulo).toBe('Presupuesto de salud subiría 12,5% en 2027');
		expect(items[0]?.fuente).toBe('Portafolio');
		expect(items[0]?.enlace).toBe('https://www.portafolio.co/demo-salud?a=1&b=2');
		expect(items[0]?.fechaISO).toBe('2026-12-21');

		expect(items[1]?.titulo).toBe('Deuda & gasto en debate del Congreso');
		expect(items[1]?.fuente).toBe('La República');
		expect(items[1]?.fechaISO).toBe('2026-12-20');
	});

	test('generarVerificacionesOficiales produce cards deterministas desde macro', () => {
		const macro = parseMacroSnapshot(macroRaw);
		const oficiales = generarVerificacionesOficiales(macro);
		expect(oficiales).toHaveLength(2);
		expect(oficiales[0]?.id).toBe('ejecucion-pgn-caja');
		expect(oficiales[0]?.origen).toBe('oficial');
		expect(oficiales[0]?.pagadoPct).toBe(macro.ejecucionPGN.pagadoPct);
		expect(oficiales[1]?.id).toBe('recaudo-dian-meta');
		expect(oficiales[1]?.faltanteLabel).toBe('Faltan $54,4 B');
	});

	test('extraerVerificacionesConWorkersAi parsea JSON envuelto en markdown y filtra fuera de rango', async () => {
		const noticias = parsearRssItems(RSS_SAMPLE, 2);
		const aiMock: WorkersAiLike = {
			async run() {
				return {
					response: `Aquí tienes el resultado:
\`\`\`json
[
  {
    "indice": 1,
    "titular": "Presupuesto de salud subiría 12,5% en 2027",
    "nominalPct": 12.5,
    "tema": "presupuesto",
    "montoRefLabel": "+12,5% proyectado",
    "loQueNoTeCuentan": "Falta descontar inflación proyectada para medir el aumento real."
  },
  {
    "indice": 2,
    "titular": "Cifra absurda del modelo",
    "nominalPct": 999,
    "tema": "deuda",
    "montoRefLabel": "999%",
    "loQueNoTeCuentan": "Debe descartarse."
  }
]
\`\`\``,
				};
			},
		};

		const extraidas = await extraerVerificacionesConWorkersAi(noticias, aiMock, {
			fechaCorte: '2026-12-21',
			inflacionPct: 7.11,
		});

		expect(extraidas).toHaveLength(1);
		expect(extraidas[0]?.origen).toBe('noticia');
		expect(extraidas[0]?.nominalPct).toBe(12.5);
		expect(extraidas[0]?.inflacionPct).toBe(7.11);
		expect(extraidas[0]?.fuente).toBe('Portafolio');
		expect(extraidas[0]?.fechaCorte).toBe('2026-12-21');
	});

	test('extraerVerificacionesConWorkersAi tolera errores de Workers AI', async () => {
		const noticias = parsearRssItems(RSS_SAMPLE, 1);
		const aiFallo: WorkersAiLike = {
			async run() {
				throw new Error('Quota exceeded');
			},
		};

		const res = await extraerVerificacionesConWorkersAi(noticias, aiFallo);
		expect(res).toEqual([]);
	});

	test('combinarVerificaciones deduplica por id y rellena con fallback', () => {
		const macro = parseMacroSnapshot(macroRaw);
		const oficiales = generarVerificacionesOficiales(macro);
		const fallback = parseVerificaciones(verificacionesRaw);
		const noticia = {
			...fallback[0],
			id: 'rss-salud-2027',
			titular: 'Salud sube 12,5%',
		};

		const combinadas = combinarVerificaciones(oficiales, [noticia], fallback);
		const ids = combinadas.map((c) => c.id);
		expect(new Set(ids).size).toBe(ids.length);
		expect(combinadas[0]?.id).toBe('ejecucion-pgn-caja');
		expect(combinadas[1]?.id).toBe('recaudo-dian-meta');
		expect(combinadas[2]?.id).toBe('rss-salud-2027');
		expect(combinadas.length).toBe(6);
	});
});
