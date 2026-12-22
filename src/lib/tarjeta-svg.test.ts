import { SITE_ORIGIN, SITE_HOST } from '../consts';
import { describe, expect, test } from 'bun:test';
import { parseVerificaciones } from './schemas';
import { calcularVerificacionCard } from './verificaciones';
import { respaldo, serie, verificacionesPara } from './cifras';
import { deficitFiscal, deudaPublica } from '../data/macro.json';
import { noviembre2026 } from '../../tests/corteNacional';
import { formatCOP, formatFechaCorte, formatPorcentaje, formatPP } from './format';
const verificaciones=verificacionesPara(respaldo);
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

test('conserva la fuente de cada verificación y descarta la atribución al modificar el enlace', () => {
	for (const v of parseVerificaciones(verificaciones)) {
		const enlace = new URL(calcularVerificacionCard(v).enlaceTarjeta, SITE_ORIGIN);
		const params = Object.fromEntries(enlace.searchParams);
		const tarjeta = construirPayloadPersonalizado(params);
		expect(tarjeta.fuente).toBe(v.fuente);
		expect(tarjeta.fechaCorte).toBe(formatFechaCorte(v.fechaCorte));
		if (v.tipoCalculo !== 'inflacion') expect(tarjeta.contexto).not.toContain('cambio real');
		expect(construirPayloadPersonalizado({ ...params, real: '99%' }).fuente).toBe(TARJETA_FUENTE_PERSONALIZADA);
	}
});

test('compara los dos años oficiales sin inferir una equivalencia doméstica', () => {
	const dato = 'deuda-publica';
	const resultado = construirPayloadTarjeta({dato, deuda: '2025', comparar: '2020', ingreso: 8000000});
	expect(resultado.titulo).toContain('2025');
	const deuda = (anio: number) => serie.puntos.find(p => p.anio === anio)!.deudaPctPib;
	expect(resultado.cifraComparada).toBe(formatPorcentaje(deuda(2020)) + ' en 2020');
	expect(resultado.brechaLabel).toBe(formatPP(deuda(2025) - deuda(2020)) + ' frente a 2020');
	expect(resultado.modoCasaLabel).toBeUndefined();
	for (const comparar of ['2026','1999','', '2010.5']) {
		expect(construirPayloadTarjeta({dato, deuda: '2026', comparar})).toEqual(construirPayloadTarjeta({dato}));
	}
});

test('solo usa ingresos explícitos válidos en tarjetas', () => {
	const dato = 'deficit-fiscal';
	const gasto = Math.round(8000000 * (deficitFiscal.gastosPctPib / deficitFiscal.ingresosPctPib));
	expect(construirPayloadTarjeta({dato, ingreso: '8000000'}).modoCasaLabel).toContain(formatCOP(gasto - 8000000));
	expect(construirPayloadTarjeta({dato: 'inflacion-presupuesto', datos: noviembre2026}).modoCasaLabel).toContain('−$130.701');
	expect(construirPayloadPersonalizado({nominal:'8,4%', real:'1,2%', ipc:'7.11'}).modoCasaLabel).toContain('$48.175');
	expect(construirPayloadPersonalizado({nominal:'8,4%', real:'1,2%', ipc:'-100'}).modoCasaLabel).toContain('$48.000');
	expect(construirPayloadTarjeta({dato, ingreso: 8000000, incluirCasa: false}).modoCasaLabel).toBeUndefined();
	for (const ingreso of ['Infinity','-1','500001','20500000']) {
		expect(construirPayloadTarjeta({dato, ingreso})).toEqual(construirPayloadTarjeta({dato}));
	}
});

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
		expect(svg).toContain('fill="#102052"');
		expect(svg).toContain('fill="#1B3069"');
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
				expect(svg).toContain('>' + SITE_HOST + (preset.id === 'inflacion-presupuesto' ? '/sin-cuento' : '') + '</text>');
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
		expect(conCasa).toContain('EJEMPLO CON UN INGRESO MENSUAL');
		expect(sinCasa).not.toContain('EJEMPLO CON UN INGRESO MENSUAL');
		expect(sinCasa).toContain('Colombobos');
		expect(sinCasa).toContain('Fuente:');
		expect(sinCasa).toContain('Corte: Dic 2025');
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

describe('TARJETAS_PRESET — cortes por indicador', () => {
	test('contiene los 5 presets con las cifras base unificadas', () => {
		const ids = TARJETAS_PRESET.map((p) => p.id);
		expect(ids).toEqual([
			'inflacion-presupuesto',
			'deficit-fiscal',
			'deuda-publica',
			'ejecucion-pgn',
			'recaudo-dian',
		]);

		const byId = Object.fromEntries(ids.map(dato => [dato, construirPayloadTarjeta({ dato, datos: noviembre2026 })]));
		expect(byId['inflacion-presupuesto'].cifraPrincipal).toBe('+3,14%');
		expect(byId['inflacion-presupuesto'].cifraComparada).toBe('−3,27%');
		expect(byId['inflacion-presupuesto'].brechaLabel).toContain('−6,4 pp');
		expect(byId['deficit-fiscal'].cifraPrincipal).toBe(formatPorcentaje(deficitFiscal.valor) + ' del PIB');
		expect(byId['deuda-publica'].cifraPrincipal).toBe(formatPorcentaje(deudaPublica.valor) + ' del PIB');
		expect(byId['ejecucion-pgn'].cifraPrincipal).toBe('78,3% ya pagado');
		expect(byId['recaudo-dian'].cifraPrincipal).toBe('$261,8 billones');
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
		expect(payload.badge).toBe('SIMULACIÓN');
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

	test('identifica las simulaciones sin atribuir cifras personales a entidades oficiales', () => {
		expect(TARJETA_FUENTE_PERSONALIZADA).toContain('Simulación');
		expect(TARJETA_CORTE_PERSONALIZADA).toBe('Sin corte oficial');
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
