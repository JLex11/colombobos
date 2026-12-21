import { describe, expect, test } from 'bun:test';
import {
	construirPayloadPersonalizado,
	construirPayloadTarjeta,
	construirTarjetaSvg,
	envolverTexto,
	escaparXml,
	normalizarFormato,
	normalizarTema,
	TARJETA_CORTE_PERSONALIZADA,
	TARJETA_FUENTE_PERSONALIZADA,
	TARJETA_PERSONALIZADA_ID,
	TARJETAS_PRESET,
	tieneParamsPersonalizados,
} from './tarjeta-svg';

describe('construirTarjetaSvg — dimensiones', () => {
	test('genera 1080x1080 para formato 1:1', () => {
		const svg = construirTarjetaSvg(
			construirPayloadTarjeta({ dato: 'inflacion-presupuesto', formato: '1:1', tema: 'claro' }),
		);
		expect(svg).toContain('width="1080"');
		expect(svg).toContain('height="1080"');
		expect(svg).toContain('viewBox="0 0 1080 1080"');
	});

	test('genera 1080x1920 para formato 9:16', () => {
		const svg = construirTarjetaSvg(
			construirPayloadTarjeta({ dato: 'deficit-fiscal', formato: '9:16', tema: 'claro' }),
		);
		expect(svg).toContain('width="1080"');
		expect(svg).toContain('height="1920"');
		expect(svg).toContain('viewBox="0 0 1080 1920"');
	});

	test('genera 1200x630 para formato 16:9', () => {
		const svg = construirTarjetaSvg(
			construirPayloadTarjeta({ dato: 'deuda-publica', formato: '16:9', tema: 'claro' }),
		);
		expect(svg).toContain('width="1200"');
		expect(svg).toContain('height="630"');
		expect(svg).toContain('viewBox="0 0 1200 630"');
	});
});

describe('construirTarjetaSvg — temas', () => {
	test('aplica paleta clara exacta', () => {
		const svg = construirTarjetaSvg(
			construirPayloadTarjeta({ dato: 'ejecucion-pgn', formato: '1:1', tema: 'claro' }),
		);
		expect(svg).toContain('fill="#FFFFFF"');
		expect(svg).toContain('fill="#F8FAFC"');
		expect(svg).toContain('fill="#0F172A"');
		expect(svg).toContain('stroke="#E4E4E7"');
	});

	test('aplica paleta oscura exacta', () => {
		const svg = construirTarjetaSvg(
			construirPayloadTarjeta({ dato: 'ejecucion-pgn', formato: '1:1', tema: 'oscuro' }),
		);
		expect(svg).toContain('fill="#0F172A"');
		expect(svg).toContain('fill="#1E293B"');
		expect(svg).toContain('fill="#FFFFFF"');
		expect(svg).toContain('stroke="#334155"');
	});
});

describe('construirTarjetaSvg — integridad auditable obligatoria', () => {
	test('siempre incluye Colombobos, fuente oficial y fecha de corte en todos los presets y formatos', () => {
		for (const preset of TARJETAS_PRESET) {
			for (const formato of ['1:1', '9:16', '16:9'] as const) {
				const svg = construirTarjetaSvg(
					construirPayloadTarjeta({ dato: preset.id, formato, tema: 'claro', incluirCasa: false }),
				);
				expect(svg).toContain('Colombobos');
				expect(svg).toContain(`Fuente: ${escaparXml(preset.fuente)}`);
				expect(svg).toContain(`Corte: ${escaparXml(preset.fechaCorte)}`);
				expect(svg).not.toContain('Cuentas Claras Colombia');
			}
		}
	});

	test('oculta bloque Modo Casa solo cuando incluirCasa es false', () => {
		const conCasa = construirTarjetaSvg(
			construirPayloadTarjeta({ dato: 'deficit-fiscal', incluirCasa: true }),
		);
		const sinCasa = construirTarjetaSvg(
			construirPayloadTarjeta({ dato: 'deficit-fiscal', incluirCasa: false }),
		);
		expect(conCasa).toContain('MODO CASA');
		expect(sinCasa).not.toContain('MODO CASA');
		expect(sinCasa).toContain('Colombobos');
		expect(sinCasa).toContain('Fuente:');
		expect(sinCasa).toContain('Corte: Dic 2026');
	});
});

describe('escapado XML y seguridad', () => {
	test('escapa etiquetas <script> y caracteres especiales XML', () => {
		const svg = construirTarjetaSvg({
			id: 'custom-xss',
			badge: 'OJO <script>',
			titulo: 'Prueba <script>alert("xss")</script> & \'comillas\'',
			cifraPrincipal: '+10% < 20%',
			contexto: 'Contexto con <b>HTML</b> & "dobles"',
			modoCasaLabel: 'Casa <img src=x onerror=alert(1)>',
			fuente: 'Fuente & Co <oficial>',
			fechaCorte: 'Dic 2026',
			formato: '1:1',
			tema: 'claro',
		});

		expect(svg).not.toContain('<script>');
		expect(svg).not.toContain('</script>');
		expect(svg).not.toContain('<img ');
		expect(svg).not.toContain('<b>');
		expect(svg).toContain('&lt;script&gt;');
		expect(svg).toContain('&amp;');
		expect(svg).toContain('&quot;xss&quot;');
		expect(svg).toContain('&#39;comillas&#39;');
	});

	test('fallbacks seguros ante parámetros inválidos', () => {
		expect(normalizarFormato('raro')).toBe('1:1');
		expect(normalizarTema('neon')).toBe('claro');

		const payload = construirPayloadTarjeta({ dato: 'no-existe', formato: 'otro', tema: 'gris' });
		expect(payload.id).toBe('inflacion-presupuesto');
		expect(payload.formato).toBe('1:1');
		expect(payload.tema).toBe('claro');
	});
});

describe('TARJETAS_PRESET — catálogo unificado Dic 2026', () => {
	test('contiene los 5 presets con las cifras base unificadas', () => {
		const ids = TARJETAS_PRESET.map((p) => p.id);
		expect(ids).toEqual([
			'inflacion-presupuesto',
			'deficit-fiscal',
			'deuda-publica',
			'ejecucion-pgn',
			'recaudo-dian',
		]);

		const byId = Object.fromEntries(TARJETAS_PRESET.map((p) => [p.id, p]));
		expect(byId['inflacion-presupuesto'].cifraPrincipal).toBe('+8,4%');
		expect(byId['inflacion-presupuesto'].cifraComparada).toBe('+1,2%');
		expect(byId['inflacion-presupuesto'].brechaLabel).toContain('−7,2 pp');
		expect(byId['deficit-fiscal'].cifraPrincipal).toBe('−5,1% del PIB');
		expect(byId['deuda-publica'].cifraPrincipal).toBe('58,4% del PIB');
		expect(byId['ejecucion-pgn'].cifraPrincipal).toBe('68,2% ya pagado');
		expect(byId['recaudo-dian'].cifraPrincipal).toBe('$264,5 billones');
	});

	test('envolverTexto respeta maxLineas y corta palabras largas', () => {
		const lineas = envolverTexto('Unafraseextremadamentelargasinningunespacioparaelwrap', 12, 3);
		expect(lineas.length).toBe(3);
		expect(lineas[2].endsWith('…')).toBe(true);
	});
});

describe('construirPayloadPersonalizado — loop /sin-cuento → /tarjeta', () => {
	test('detecta parámetros personalizados vs. presets conocidos', () => {
		expect(tieneParamsPersonalizados({ dato: 'deficit-fiscal' })).toBe(false);
		expect(tieneParamsPersonalizados({})).toBe(false);
		expect(tieneParamsPersonalizados({ dato: 'Mi presupuesto local' })).toBe(true);
		expect(tieneParamsPersonalizados({ dato: 'deficit-fiscal', nominal: '+8,4%' })).toBe(true);
		expect(tieneParamsPersonalizados({ real: '+1,2%' })).toBe(true);
		expect(tieneParamsPersonalizados({ brecha: '−7,2 pp' })).toBe(true);
	});

	test('genera payload con id, badge, tono, fuente fija y barras proporcionales', () => {
		const payload = construirPayloadPersonalizado({
			dato: 'Presupuesto educación 2026',
			nominal: '+8,4%',
			real: '+1,2%',
			brecha: '−7,2 pp se los comió la inflación',
			formato: '1:1',
			tema: 'claro',
			incluirCasa: true,
		});

		expect(payload.id).toBe(TARJETA_PERSONALIZADA_ID);
		expect(payload.badge).toBe('OJO AL DATO');
		expect(payload.tonoBadge).toBe('warn');
		expect(payload.titulo).toBe('Presupuesto educación 2026');
		expect(payload.cifraPrincipal).toBe('+1,2%');
		expect(payload.cifraComparada).toBe('+8,4%');
		expect(payload.brechaLabel).toBe('−7,2 pp se los comió la inflación');
		expect(payload.fuente).toBe(TARJETA_FUENTE_PERSONALIZADA);
		expect(payload.fechaCorte).toBe(TARJETA_CORTE_PERSONALIZADA);
		expect(payload.barras?.length).toBe(2);
		expect(payload.barras?.[0].porcentaje).toBe(100);
		expect(payload.barras?.[1].porcentaje).toBe(14);
		expect(payload.barras?.[1].tono).toBe('accent');
		expect(payload.modoCasaLabel).toContain('$48.000');
		expect(payload.modoCasaLabel).toContain('$336.000');
	});

	test('usa tono alert cuando la cifra real es negativa y omite Modo Casa si incluirCasa es false', () => {
		const payload = construirPayloadPersonalizado({
			dato: 'Subsidio regional',
			nominal: '+2,0%',
			real: '−4,8%',
			incluirCasa: false,
		});

		expect(payload.barras?.[1].tono).toBe('alert');
		expect(payload.brechaLabel).toContain('−6,8 pp');
		expect(payload.modoCasaLabel).toBeUndefined();
	});

	test('siempre mantiene Colombobos, fuente oficial Fisher y corte Dic 2026 en los tres formatos', () => {
		for (const formato of ['1:1', '9:16', '16:9'] as const) {
			const svg = construirTarjetaSvg(
				construirPayloadPersonalizado({
					dato: 'Inversión vial',
					nominal: '+9,0%',
					real: '+1,8%',
					brecha: '−7,2 pp',
					formato,
				}),
			);
			expect(svg).toContain('Colombobos');
			expect(svg).toContain(`Fuente: ${escaparXml(TARJETA_FUENTE_PERSONALIZADA)}`);
			expect(svg).toContain(`Corte: ${TARJETA_CORTE_PERSONALIZADA}`);
		}
	});

	test('escapa XML peligroso en parámetros personalizados', () => {
		const svg = construirTarjetaSvg(
			construirPayloadPersonalizado({
				dato: '<script>alert("xss")</script> & \'dato\'',
				nominal: '+8% <img src=x>',
				real: '+1% "real"',
				brecha: '<b>−7 pp</b> & más',
			}),
		);

		expect(svg).not.toContain('<script>');
		expect(svg).not.toContain('<img ');
		expect(svg).not.toContain('<b>');
		expect(svg).toContain('&lt;script&gt;');
		expect(svg).toContain('&quot;xss&quot;');
		expect(svg).toContain('&#39;dato&#39;');
		expect(svg).toContain('&lt;img src=x&gt;');
		expect(svg).toContain('&lt;b&gt;−7 pp&lt;/b&gt; &amp; más');
	});

	test('maneja valores no numéricos sin romper ni generar NaN en el SVG', () => {
		const payload = construirPayloadPersonalizado({
			dato: 'Afirmación sin porcentaje exacto',
			nominal: 'subida histórica',
			real: 'casi igual',
		});
		expect(payload.barras).toBeUndefined();
		const svg = construirTarjetaSvg(payload);
		expect(svg).not.toContain('NaN');
		expect(svg).toContain('Colombobos');
	});
});
