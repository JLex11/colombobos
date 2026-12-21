<script lang="ts">
	import { calcularModoCasa, DEFICIT_BASE_PCT } from '../../lib/calculo';
	import { formatCOP, formatPorcentaje } from '../../lib/format';
	import { crearNumeroAnimado } from '../../lib/tween.svelte';

	interface ModoCasaDetail {
		activo: boolean;
		ingreso: number;
		gasto: number;
		deficitMensual: number;
		deficitPct: number;
	}

	interface Props {
		deficitPct?: number;
		ingresoInicial?: number;
		activoInicial?: boolean;
		ingresosPctPib?: number;
		gastosPctPib?: number;
	}

	const {
		deficitPct = DEFICIT_BASE_PCT,
		ingresoInicial = 4_000_000,
		activoInicial = true,
		ingresosPctPib = 16.2,
		gastosPctPib = 21.3,
	}: Props = $props();

	const presets = [
		{ valor: 2_000_000, etiqueta: '$2M' },
		{ valor: 4_000_000, etiqueta: '$4M' },
		{ valor: 8_000_000, etiqueta: '$8M' },
	] as const;

	let activo = $state(activoInicial);
	let ingreso = $state(ingresoInicial);

	const resultado = $derived(calcularModoCasa(ingreso, deficitPct));
	const ingresoAnim = crearNumeroAnimado(() => resultado.ingreso, 320, () => activo);
	const gastoAnim = crearNumeroAnimado(() => resultado.gasto, 320, () => activo);
	const deficitAnim = crearNumeroAnimado(() => resultado.deficitMensual, 320, () => activo);
	const ingresosPaisAnim = crearNumeroAnimado(() => ingresosPctPib, 340, () => activo);
	const gastosPaisAnim = crearNumeroAnimado(() => gastosPctPib, 340, () => activo);
	const deficitPaisAnim = crearNumeroAnimado(() => -deficitPct, 340, () => activo);
	const anchoCasaIngresoPct = $derived(Math.round((resultado.ingreso / resultado.gasto) * 1000) / 10);
	const anchoPaisIngresoPct = $derived(
		gastosPctPib > 0 ? Math.round((ingresosPctPib / gastosPctPib) * 1000) / 10 : 0,
	);
	const anchoIngresoPct = $derived(activo ? anchoCasaIngresoPct : anchoPaisIngresoPct);
	const anchoBrechaPct = $derived(Math.max(0, Number((100 - anchoIngresoPct).toFixed(1))));

	$effect(() => {
		if (typeof window === 'undefined') return;
		const detail: ModoCasaDetail = {
			activo,
			ingreso: resultado.ingreso,
			gasto: resultado.gasto,
			deficitMensual: resultado.deficitMensual,
			deficitPct: resultado.deficitPct,
		};
		(window as Window & { __ccModoCasa?: ModoCasaDetail }).__ccModoCasa = detail;
		window.dispatchEvent(new CustomEvent('cc:modo-casa', { detail }));
	});
</script>

<section
	aria-label="Modo Casa: equivalencia para un presupuesto familiar vs. cifras del país"
	class="rounded-2xl border border-border bg-surface p-4 sm:p-5"
>
	<div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
		<div class="flex items-start gap-3">
			<button
				type="button"
				role="switch"
				aria-checked={activo}
				aria-label="Alternar entre Modo Casa y cifras a escala del país"
				onclick={() => (activo = !activo)}
				class={`relative mt-0.5 inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
					activo ? 'bg-accent' : 'bg-ink/25'
				}`}
			>
				<span
					class={`inline-block h-4 w-4 rounded-full bg-bg shadow-sm transition-transform ${
						activo ? 'translate-x-6' : 'translate-x-1'
					}`}
				></span>
			</button>
			<div>
				<p class="font-display text-sm font-semibold text-ink">
					{#if activo}
						Modo Casa <span class="font-normal text-ink-muted">— tradúcelo a tu bolsillo</span>
					{:else}
						Cifras país <span class="font-normal text-ink-muted">— escala real (% del PIB)</span>
					{/if}
				</p>
				<p class="text-xs text-ink-subtle">
					{#if activo}
						Escala el hueco de {formatPorcentaje(-deficitPct)} del país a un hogar mensual.
					{:else}
						Ingresos vs. gastos del Estado al año. Activa el switch o elige un monto para verlo en modo hogar.
					{/if}
				</p>
			</div>
		</div>

		<div class="flex items-center gap-1.5" role="group" aria-label="Ingreso mensual del hogar">
			{#each presets as preset (preset.valor)}
				{@const seleccionado = activo && ingreso === preset.valor}
				<button
					type="button"
					aria-pressed={seleccionado}
					onclick={() => {
						activo = true;
						ingreso = preset.valor;
					}}
					class={`num cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
						seleccionado
							? 'border-accent bg-accent text-bg'
							: 'border-border bg-bg text-ink-muted hover:border-ink-subtle hover:text-ink'
					}`}
				>
					{preset.etiqueta}
				</button>
			{/each}
		</div>
	</div>

	<div class="mt-4 grid gap-4 border-t border-border pt-4 sm:grid-cols-[1fr_auto] sm:items-center">
		<div class="space-y-2.5">
			<div class="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
				{#if activo}
					<p class="text-sm text-ink-muted">
						Si en tu casa entran
						<strong class="num font-semibold text-ink">
							{formatCOP(ingresoAnim.valor, { compacto: true })}/mes
						</strong>, hoy se gastarían
						<strong class="num font-semibold text-alert">
							{formatCOP(gastoAnim.valor, { compacto: true })}/mes
						</strong>.
					</p>
				{:else}
					<p class="text-sm text-ink-muted">
						A escala del país, el Estado recibe
						<strong class="num font-semibold text-ink">
							{formatPorcentaje(ingresosPaisAnim.valor)} del PIB
						</strong>
						y gasta
						<strong class="num font-semibold text-alert">
							{formatPorcentaje(gastosPaisAnim.valor)} del PIB
						</strong>
						al año.
					</p>
				{/if}
			</div>

			<div class="space-y-1.5" aria-hidden="true">
				<div class="flex items-center gap-2">
					<span class="w-16 text-[11px] font-medium text-ink-subtle">Entra</span>
					<div class="h-2.5 flex-1 overflow-hidden rounded-full bg-bg ring-1 ring-border">
						<div class="anim-bar-smooth h-full rounded-full bg-ok" style={`width: ${anchoIngresoPct}%`}></div>
					</div>
					<span class="num w-20 text-right text-[11px] font-medium text-ink">
						{activo ? formatCOP(ingresoAnim.valor, { compacto: true }) : `${formatPorcentaje(ingresosPaisAnim.valor)} PIB`}
					</span>
				</div>
				<div class="flex items-center gap-2">
					<span class="w-16 text-[11px] font-medium text-ink-subtle">Se gasta</span>
					<div class="flex h-2.5 flex-1 overflow-hidden rounded-full bg-bg ring-1 ring-border">
						<div class="anim-bar-smooth h-full bg-ink" style={`width: ${anchoIngresoPct}%`}></div>
						<div
							class="anim-bar-smooth h-full bg-alert"
							style={`width: ${anchoBrechaPct}%`}
						></div>
					</div>
					<span class="num w-20 text-right text-[11px] font-semibold text-alert">
						{activo ? formatCOP(gastoAnim.valor, { compacto: true }) : `${formatPorcentaje(gastosPaisAnim.valor)} PIB`}
					</span>
				</div>
			</div>
		</div>

		<div class="rounded-xl border border-border bg-bg px-4 py-3 text-left sm:min-w-44 sm:text-right">
			{#if activo}
				<span class="block text-[11px] font-medium uppercase tracking-wide text-ink-subtle">
					Faltante al mes
				</span>
				<span class="num mt-0.5 block font-display text-xl font-bold text-alert">
					−{formatCOP(deficitAnim.valor)}
				</span>
			{:else}
				<span class="block text-[11px] font-medium uppercase tracking-wide text-ink-subtle">
					Déficit anual
				</span>
				<span class="num mt-0.5 block font-display text-xl font-bold text-alert">
					{formatPorcentaje(deficitPaisAnim.valor)} PIB
				</span>
			{/if}
			<span class="block text-[11px] text-ink-subtle">se cubre con deuda</span>
		</div>
	</div>

	<p class="mt-3 text-[11px] leading-snug text-ink-subtle">
		{#if activo}
			{resultado.notaLimite}
		{:else}
			Fuente: MinHacienda · BanRep (SPNF) · Corte Dic 2026. Activa Modo Casa o elige $2M / $4M / $8M para llevarlo a un presupuesto de hogar.
		{/if}
	</p>
</section>
