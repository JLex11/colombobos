<script lang="ts">
	import { UVT_2026_COP, uvtAPesos } from '../../lib/calculo';
	import { formatCOP } from '../../lib/format';

	interface Props {
		uvtReferencia?: number;
		umbralUvt?: number;
		ingresoInicial?: number;
	}

	const {
		uvtReferencia = UVT_2026_COP,
		umbralUvt = 95,
		ingresoInicial = 5_500_000,
	}: Props = $props();

	const MIN_INGRESO = 1_500_000;
	const MAX_INGRESO = 15_000_000;
	const PASO_INGRESO = 100_000;

	// Tasas efectivas marginales de referencia calibradas al rango de Art. 14:
	// Con 95 UVT ≈ $4.900.005 y salario de $5.500.000, el excedente (~$600k) da +$42k a +$68k/mes.
	const TASA_BAJA = 0.07;
	const TASA_ALTA = 0.113333;

	let ingreso = $state(ingresoInicial);

	const umbralPesos = $derived(Math.round(uvtAPesos(umbralUvt, uvtReferencia)));
	const excedente = $derived(Math.max(0, ingreso - umbralPesos));
	const bajoImpacto = $derived(
		excedente > 0 ? Math.round((excedente * TASA_BAJA) / 1000) * 1000 : 0,
	);
	const altoImpacto = $derived(
		excedente > 0 ? Math.round((excedente * TASA_ALTA) / 1000) * 1000 : 0,
	);
	const superaUmbral = $derived(ingreso > umbralPesos);

	const pctProgreso = $derived(
		Math.round(((ingreso - MIN_INGRESO) / (MAX_INGRESO - MIN_INGRESO)) * 1000) / 10,
	);
	const pctUmbral = $derived(
		Math.round(((umbralPesos - MIN_INGRESO) / (MAX_INGRESO - MIN_INGRESO)) * 1000) / 10,
	);

	// Geometría de la mini curva marginal (SVG sin librerías externas)
	const CHART_W = 560;
	const CHART_H = 122;
	const PAD_L = 48;
	const PAD_R = 16;
	const PAD_T = 22;
	const PAD_B = 26;
	const PLOT_W = CHART_W - PAD_L - PAD_R;
	const PLOT_H = CHART_H - PAD_T - PAD_B;

	const umbralClamped = $derived(Math.min(MAX_INGRESO, Math.max(MIN_INGRESO, umbralPesos)));
	const maxExcedente = $derived(Math.max(0, MAX_INGRESO - umbralClamped));
	const maxAltoReal = $derived(Math.round((maxExcedente * TASA_ALTA) / 1000) * 1000);
	const maxBajoReal = $derived(Math.round((maxExcedente * TASA_BAJA) / 1000) * 1000);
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
	const yActualBajo = $derived(yPorImpacto(bajoImpacto));
	const yActualAlto = $derived(yPorImpacto(altoImpacto));
	const yMaxBajo = $derived(yPorImpacto(maxBajoReal));
	const yMaxAlto = $derived(yPorImpacto(maxAltoReal));

	const bandaMargenPath = $derived(
		`M${xUmbral.toFixed(1)},${yCero.toFixed(1)} L${xMax.toFixed(1)},${yMaxAlto.toFixed(1)} L${xMax.toFixed(1)},${yMaxBajo.toFixed(1)} Z`,
	);

	$effect(() => {
		if (typeof window === 'undefined') return;
		window.dispatchEvent(
			new CustomEvent('cc:ingreso-reforma', {
				detail: {
					ingreso,
					umbralPesos,
					excedente,
					bajoImpacto,
					altoImpacto,
				},
			}),
		);
	});
</script>

<section
	aria-label="Simulador de impacto mensual según tu ingreso"
	class="rounded-2xl border border-border bg-surface p-5 sm:p-6"
>
	<div class="flex flex-col gap-2 sm:flex-row sm:items-baseline sm:justify-between">
		<div>
			<label for="ingreso-slider-reforma" class="font-display text-base font-semibold text-ink">
				Pon cuánto te entra al mes
			</label>
			<p class="text-xs text-ink-subtle">
				Estimación frente al umbral de Art. 14: <span class="num font-medium text-ink-muted">{umbralUvt} UVT</span>
				(<span class="num">≈ {formatCOP(umbralPesos, { compacto: true })}/mes</span>).
			</p>
		</div>
		<p class="num font-display text-2xl font-bold tracking-tight text-accent sm:text-right">
			{formatCOP(ingreso)}
			<span class="text-xs font-medium text-ink-subtle">/ mes</span>
		</p>
	</div>

	<div class="mt-4">
		<div class="relative flex items-center">
			<input
				id="ingreso-slider-reforma"
				type="range"
				min={MIN_INGRESO}
				max={MAX_INGRESO}
				step={PASO_INGRESO}
				bind:value={ingreso}
				aria-describedby="resumen-impacto-art14"
				class="h-2 w-full cursor-pointer appearance-none rounded-lg bg-border accent-accent focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent"
				style={`background: linear-gradient(to right, var(--color-accent) ${pctProgreso}%, var(--color-border) ${pctProgreso}%);`}
			/>
		</div>
		<div class="relative mt-2 flex justify-between text-[11px] font-medium text-ink-subtle">
			<span class="num">{formatCOP(MIN_INGRESO, { compacto: true })}</span>
			<span
				class="num hidden -translate-x-1/2 sm:inline"
				style={`position: absolute; left: ${pctUmbral}%;`}
			>
				<span class="text-ink-muted">95 UVT</span> ({formatCOP(umbralPesos, { compacto: true })})
			</span>
			<span class="num">{formatCOP(MAX_INGRESO, { compacto: true })}</span>
		</div>
	</div>

	<!-- Mini gráfica SVG de curva marginal sincronizada con el slider -->
	<div class="mt-4 rounded-xl border border-border bg-bg px-3.5 pt-3 pb-2.5 sm:px-4">
		<div class="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
			<span class="font-medium text-ink">
				Solo pagas sobre lo que pasa de
				<strong class="num font-semibold text-ink">{formatCOP(umbralPesos, { compacto: true })}</strong>
			</span>
			<div class="flex items-center gap-3 text-ink-subtle">
				<span class="inline-flex items-center gap-1">
					<span class="h-0.5 w-2.5 rounded-full bg-ok"></span>$0
				</span>
				<span class="inline-flex items-center gap-1">
					<span class="h-2.5 w-3 rounded-[2px] border border-alert/35 bg-alert/15"></span>Rango estimado
				</span>
			</div>
		</div>

		<svg
			viewBox={`0 0 ${CHART_W} ${CHART_H}`}
			role="img"
			aria-label={`Curva marginal estimada: $0 hasta ${formatCOP(umbralPesos, { compacto: true })} y rango progresivo hasta ${formatCOP(maxAltoReal, { compacto: true })} al mes en ${formatCOP(MAX_INGRESO, { compacto: true })}`}
			class="h-auto w-full select-none"
		>
			<!-- Grilla Y -->
			{#each yTicks as tick (tick)}
				{@const y = yPorImpacto(tick)}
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
					font-size="9.5"
					style="font-variant-numeric: tabular-nums;"
				>
					{tick === 0 ? '$0' : formatCOP(tick, { compacto: true })}
				</text>
			{/each}

			<!-- Banda sombreada progresiva entre bajoImpacto y altoImpacto -->
			<path d={bandaMargenPath} fill="#BE123C" fill-opacity="0.14" />

			<!-- Límite inferior (bajoImpacto) -->
			<line
				x1={xUmbral}
				y1={yCero}
				x2={xMax}
				y2={yMaxBajo}
				stroke="#BE123C"
				stroke-opacity="0.5"
				stroke-width="1.5"
				stroke-dasharray="3 2"
			/>

			<!-- Límite superior (altoImpacto) -->
			<line
				x1={xUmbral}
				y1={yCero}
				x2={xMax}
				y2={yMaxAlto}
				stroke="#BE123C"
				stroke-width="2"
				stroke-linecap="round"
			/>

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
				font-size="9.5"
				font-weight="600"
				style="font-variant-numeric: tabular-nums;"
			>
				{umbralUvt} UVT ({formatCOP(umbralPesos, { compacto: true })})
			</text>

			<!-- Crosshair vertical sincronizado con el ingreso actual -->
			<line
				x1="0"
				x2="0"
				y1={PAD_T}
				y2={yCero}
				stroke={superaUmbral ? '#BE123C' : '#047857'}
				stroke-opacity="0.35"
				stroke-width="1.2"
				stroke-dasharray="2 2"
				style={`transform: translateX(${xActual}px); transition: transform 120ms var(--ease-smooth-out), stroke var(--duration-quick) var(--ease-smooth-out);`}
			/>

			{#if superaUmbral}
				<!-- Rango vertical del ingreso actual -->
				<line
					x1="0"
					x2="0"
					y1={yActualBajo}
					y2={yActualAlto}
					stroke="#BE123C"
					stroke-width="2.5"
					stroke-linecap="round"
					style={`transform: translateX(${xActual}px); transition: transform 120ms var(--ease-smooth-out), stroke var(--duration-quick) var(--ease-smooth-out);`}
				/>
				<circle
					cx="0"
					cy="0"
					r="3.2"
					fill="#FFFFFF"
					stroke="#BE123C"
					stroke-width="1.75"
					style={`transform: translate(${xActual}px, ${yActualBajo}px); transition: transform 120ms var(--ease-smooth-out), stroke var(--duration-quick) var(--ease-smooth-out);`}
				/>
				<circle
					cx="0"
					cy="0"
					r="5"
					fill="#FFFFFF"
					stroke="#BE123C"
					stroke-width="2.5"
					style={`transform: translate(${xActual}px, ${yActualAlto}px); transition: transform 120ms var(--ease-smooth-out), stroke var(--duration-quick) var(--ease-smooth-out);`}
				/>
			{:else}
				<circle
					cx="0"
					cy="0"
					r="5"
					fill="#FFFFFF"
					stroke="#047857"
					stroke-width="2.5"
					style={`transform: translate(${xActual}px, ${yCero}px); transition: transform 120ms var(--ease-smooth-out), stroke var(--duration-quick) var(--ease-smooth-out);`}
				/>
			{/if}

			<!-- Etiquetas eje X -->
			<text
				x={PAD_L}
				y={CHART_H - 6}
				text-anchor="start"
				fill="#64748B"
				font-size="9.5"
				style="font-variant-numeric: tabular-nums;"
			>
				{formatCOP(MIN_INGRESO, { compacto: true })}
			</text>
			<text
				x={xUmbral}
				y={CHART_H - 6}
				text-anchor="middle"
				fill="#475569"
				font-size="9.5"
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
				font-size="9.5"
				style="font-variant-numeric: tabular-nums;"
			>
				{formatCOP(MAX_INGRESO, { compacto: true })}
			</text>
		</svg>
	</div>

	<div
		id="resumen-impacto-art14"
		aria-live="polite"
		class={`mt-4 flex flex-col gap-2 rounded-xl border p-4 sm:flex-row sm:items-center sm:justify-between ${
			superaUmbral
				? 'border-rose-200 bg-bg'
				: 'border-emerald-200 bg-bg'
		}`}
	>
		<div class="space-y-0.5">
			<p class="text-xs font-semibold uppercase tracking-wide text-ink-subtle">
				Impacto estimado · Art. 14
			</p>
			{#if superaUmbral}
				<p class="text-sm text-ink-muted">
					Excedes el tope en
					<strong class="num font-semibold text-ink">{formatCOP(excedente)}</strong>/mes.
					El descuento mensual estimado estaría en ese rango.
				</p>
			{:else}
				<p class="text-sm text-ink-muted">
					Tu ingreso está en o por debajo de <strong class="num font-semibold text-ink">{umbralUvt} UVT</strong>
					(<span class="num">{formatCOP(umbralPesos)}/mes</span>): sin impacto directo por Art. 14.
				</p>
			{/if}
		</div>

		<div class="shrink-0 sm:text-right">
			{#if superaUmbral}
				<span class="num block font-display text-lg font-bold text-alert sm:text-xl">
					{formatCOP(bajoImpacto, { conSigno: true })} a {formatCOP(altoImpacto, { conSigno: true })}
				</span>
				<span class="block text-[11px] font-medium text-ink-subtle">al mes (estimado)</span>
			{:else}
				<span class="num block font-display text-lg font-bold text-ok sm:text-xl">$0</span>
				<span class="block text-[11px] font-medium text-ink-subtle">sin impacto en Art. 14</span>
			{/if}
		</div>
	</div>

	<p class="mt-2.5 text-[11px] leading-snug text-ink-subtle">
		Cálculo ilustrativo de retención mensual antes de deducciones particulares (dependientes, aportes voluntarios o medicina prepagada). No es asesoría tributaria.
	</p>
</section>
