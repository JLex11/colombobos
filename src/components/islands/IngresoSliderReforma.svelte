<script lang="ts">
	import { untrack } from 'svelte';
	import CifraEditable from './CifraEditable.svelte';
	import { UVT_2026_COP, ejemploRetencion } from '../../lib/calculo';
	import { formatCOP } from '../../lib/format';

	const {ingresoInicial=5_500_000}: {ingresoInicial?:number} = $props();
	const umbralUvt = 95;
	const umbralPesos = umbralUvt*UVT_2026_COP;
	const segundo = 150*UVT_2026_COP;
	const MIN_INGRESO = 1_500_000;
	const MAX_INGRESO = 15_000_000;
	const PASO_INGRESO = 100_000;

	let ingreso = $state(untrack(() => ingresoInicial));

	const { excedente, tarifa, fijo, retencion } = $derived(ejemploRetencion(ingreso));
	const superaUmbral = $derived(ingreso > umbralPesos);


	// Geometría de la curva marginal
	let ancho = $state(560);
	const CHART_W = $derived(Math.max(288, ancho || 560));
	const CHART_H = 210;
	const PAD_L = 60;
	const PAD_R = 16;
	const PAD_T = 22;
	const PAD_B = 26;
	const PLOT_W = $derived(CHART_W - PAD_L - PAD_R);
	const PLOT_H = CHART_H - PAD_T - PAD_B;

	const umbralClamped = $derived(Math.min(MAX_INGRESO, Math.max(MIN_INGRESO, umbralPesos)));
	const maxAltoReal = ejemploRetencion(MAX_INGRESO).retencion;
	const maxY = $derived(Math.max(200_000, Math.ceil(maxAltoReal / 200_000) * 200_000));
	const yTicks = $derived([0, maxY / 2, maxY]);

	function xPorIngreso(val: number): number {
		return PAD_L + ((val - MIN_INGRESO) / (MAX_INGRESO - MIN_INGRESO)) * PLOT_W;
	}

	function yPorImpacto(val: number): number {
		return PAD_T + PLOT_H - (val / maxY) * PLOT_H;
	}

	const xUmbral = $derived(xPorIngreso(umbralClamped));
	const xMax = $derived(xPorIngreso(MAX_INGRESO));
	const xActual = $derived(xPorIngreso(ingreso));
	const yCero = $derived(yPorImpacto(0));
	const yActualAlto = $derived(yPorImpacto(retencion));
	const segmentos = $derived([[umbralPesos,segundo],[segundo+1,MAX_INGRESO]].map(([a,b])=>({
		x1:xPorIngreso(a),x2:xPorIngreso(b),
		y1:yPorImpacto(ejemploRetencion(a).retencion),y2:yPorImpacto(ejemploRetencion(b).retencion)
	})));
</script>

<section
	aria-label="Retención sobre base laboral depurada"
	class="grid items-start gap-6 lg:grid-cols-[1.2fr_1fr] lg:gap-x-12"
>
	<div class="min-w-0 space-y-5">
		<p class="font-semibold text-accent">Referencia independiente · Art. 383 del Estatuto Tributario</p>
		<label for="ingreso-slider-reforma" class="section-title block">¿Cuál es tu base gravable mensual?</label>
		<p class="relato">Después de depurar mi ingreso, la base es de
			<CifraEditable bind:valor={ingreso} min={MIN_INGRESO} max={MAX_INGRESO} paso={PASO_INGRESO} etiqueta="Base gravable mensual en pesos" />
			al mes. Toca la gráfica o arrastra el punto azul para ajustar la base.</p>
		<p class="text-sm text-ink-muted">Umbral del ejemplo · <strong>{formatCOP(umbralPesos)}</strong> ({umbralUvt} UVT de 2026).</p>
		<div class="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
			<span>Descuento mensual</span>
			<span class="flex items-center gap-1.5"><span class="h-2.5 w-3 border border-alert/35 bg-alert/15"></span>Tabla 2026</span>
		</div>
		<div class="curva relative -mt-3" bind:clientWidth={ancho}>
			<svg
				viewBox={`0 0 ${CHART_W} ${CHART_H}`}
				role="img"
				aria-label={`Curva marginal estimada: $0 hasta ${formatCOP(umbralPesos, { compacto: true })} y rango progresivo hasta ${formatCOP(maxAltoReal, { compacto: true })} al mes en ${formatCOP(MAX_INGRESO, { compacto: true })}`}
				class="h-auto w-full select-none"
			>
				<!-- Grilla Y -->
				{#each yTicks as tick (tick)}
					{const y = $derived(yPorImpacto(tick))}
					<line
						x1={PAD_L}
						x2={CHART_W - PAD_R}
						y1={y}
						y2={y}
						stroke={tick === 0 ? '#CBD5E1' : '#E4E4E7'}
						stroke-width="1"
					/>
					<text
						x={PAD_L - 8}
						y={y + 3.5}
						text-anchor="end"
						fill="#64748B"
						font-size="11"
						style="font-variant-numeric: tabular-nums;"
					>
						{tick === 0 ? '$0' : formatCOP(tick, { compacto: true })}
					</text>
				{/each}

				{#each segmentos as tramo}
					<path d={`M${tramo.x1} ${yCero} V${tramo.y1} L${tramo.x2} ${tramo.y2} V${yCero} Z`} fill="#BE123C" fill-opacity="0.12" />
					<line {...tramo} stroke="#BE123C" stroke-width="2" />
				{/each}
				<!-- Tramo plano en $0 desde $1,5M hasta 95 UVT -->
				<line
					x1={PAD_L}
					y1={yCero}
					x2={xUmbral}
					y2={yCero}
					stroke="#047857"
					stroke-width="2.5"
					stroke-linecap="round"
				/>

				<!-- Línea vertical punteada en 95 UVT -->
				<line
					x1={xUmbral}
					x2={xUmbral}
					y1={PAD_T}
					y2={yCero}
					stroke="#64748B"
					stroke-width="1.2"
					stroke-dasharray="3 3"
				/>
				<text
					x={xUmbral}
					y={PAD_T - 6}
					text-anchor="middle"
					fill="#475569"
					font-size="11"
					font-weight="600"
					style="font-variant-numeric: tabular-nums;"
				>
					{umbralUvt} UVT
				</text>

				<line x1={xActual} x2={xActual} y1={PAD_T} y2={yCero}
					stroke="var(--color-accent)" stroke-dasharray="3 3" />

				<circle class="halo" cx={xActual} cy={yActualAlto} r="13" fill="var(--color-accent)" />
				<circle cx={xActual} cy={yActualAlto} r="6" fill="white" stroke="var(--color-accent)" stroke-width="3" />

				<!-- Etiquetas eje X -->
				<text
					x={CHART_W < 360 ? PAD_L - 16 : PAD_L}
					y={CHART_H - 6}
					text-anchor="start"
					fill="#64748B"
					font-size="11"
					style="font-variant-numeric: tabular-nums;"
				>
					{formatCOP(MIN_INGRESO, { compacto: true })}
				</text>
				<text
					x={xUmbral}
					y={CHART_H - 6}
					text-anchor="middle"
					fill="#475569"
					font-size="11"
					font-weight="500"
					style="font-variant-numeric: tabular-nums;"
				>
					{formatCOP(umbralPesos, { compacto: true })}
				</text>
				<text
					x={xMax}
					y={CHART_H - 6}
					text-anchor="end"
					fill="#64748B"
					font-size="11"
					style="font-variant-numeric: tabular-nums;"
				>
					{formatCOP(MAX_INGRESO, { compacto: true })}
				</text>
			</svg>
			<!-- El recorrido del control nativo coincide con el eje de ingresos del SVG. -->
			<input id="ingreso-slider-reforma" type="range" min={MIN_INGRESO} max={MAX_INGRESO}
				step={PASO_INGRESO} bind:value={ingreso} aria-valuetext={formatCOP(ingreso) + ' al mes'}
				style:left={'calc(' + PAD_L / CHART_W * 100 + '% - 12px)'}
				style:width={'calc(' + PLOT_W / CHART_W * 100 + '% + 24px)'}
				class="absolute inset-y-0 h-full cursor-ew-resize touch-pan-y opacity-0" />
		</div>
	</div>
	<div class="min-w-0 space-y-4" aria-live="polite">
		<p>Retención mensual estimada · tabla de 2026</p>
		<p class="font-display text-4xl font-semibold tracking-tight text-accent">{formatCOP(retencion)}</p>
		<p>{superaUmbral ? formatCOP(excedente)+' × '+tarifa+'%'+(fijo?' + '+formatCOP(fijo):'') : 'La base no supera 95 UVT.'}</p>
		<p class="text-sm text-ink-muted">Usa la base gravable después de deducciones y rentas exentas. El resultado no representa tu sueldo neto ni un aumento atribuible al proyecto.</p>
	</div>
	<details class="lg:col-span-2">
		<summary class="vinculo py-2">¿Cómo se estima el descuento?</summary>
		<p class="mt-2 text-sm">El umbral es de {umbralUvt} UVT ({formatCOP(umbralPesos)}). Hasta 150 UVT se aplica el 19% al excedente sobre 95. Por encima de 150 y hasta 360 UVT se suman 10 UVT al 28% del excedente sobre 150. Mostramos pesos redondeados. <a class="vinculo" href="https://normograma.dian.gov.co/dian/compilacion/docs/oficio_dian_901007_2020.htm">Tabla DIAN ↗</a></p>
	</details>
</section>

<style>
	.curva:has(input:focus-visible) { outline: 3px solid var(--color-accent); outline-offset: 4px; }
	.curva input { appearance: none; scroll-margin-top: 17rem; }
	.curva input::-webkit-slider-thumb { appearance: none; width: 24px; height: 100%; }
	.curva input::-moz-range-thumb { width: 24px; border: 0; }
	.halo { opacity: .14; transition: opacity var(--duration-quick); }
	.curva:is(:hover, :focus-within) .halo { opacity: .28; }
</style>
