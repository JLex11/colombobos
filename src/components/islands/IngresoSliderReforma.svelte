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
