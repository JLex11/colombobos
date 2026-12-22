<script lang="ts">
	import { untrack } from 'svelte';
	import BarraAjustable from './BarraAjustable.svelte';
	import { calcularModoCasa } from '../../lib/calculo';
	import { formatCOP, formatPorcentaje } from '../../lib/format';
	import IngresoHogar from './IngresoHogar.svelte';
	import CifraAnimada from './CifraAnimada.svelte';

	interface ModoCasaDetail {
		activo: boolean;
		ingreso: number;
		gasto: number;
		deficitMensual: number;
		deficitPct: number;
	}

	interface Props {
		ingresoInicial?: number;
		activoInicial?: boolean;
		ingresosPctPib: number;
		gastosPctPib: number;
	}

	const {
		ingresoInicial = 4_000_000,
		activoInicial = true,
		ingresosPctPib,
		gastosPctPib,
	}: Props = $props();

	let activo = $state(untrack(() => activoInicial));
	let ingreso = $state(untrack(() => ingresoInicial));
	let recorte = $state(50);
	const ahorro = $derived(Math.round(ingreso * resultado.deficitPct * recorte / 10_000));

	const resultado = $derived(calcularModoCasa(ingreso, { ingresosPctPib, gastosPctPib }));
	const deficitPct = $derived(gastosPctPib - ingresosPctPib);
	const anchoPaisIngresoPct = $derived(
		gastosPctPib > 0 ? Math.round((ingresosPctPib / gastosPctPib) * 1000) / 10 : 0,
	);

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

<section class="@container" aria-label="Ingresos y gastos">
	<div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
		<h2 class="section-title grid">
			<span class={['col-start-1 row-start-1', { invisible: !activo }]}>¿Y si fuera tu casa?</span>
			<span class={['col-start-1 row-start-1', { invisible: activo }]}>Las cuentas del país</span>
		</h2>
		<button role="switch" aria-checked={activo} onclick={() => activo = !activo}
			class="flex min-h-11 items-center gap-2 text-sm font-medium">
			Usar mi ingreso
			<span class="w-10 rounded-full p-1 transition-colors {activo ? 'bg-accent' : 'bg-ink-muted'}">
				<span class={['block size-4 rounded-full bg-white transition-transform', { 'translate-x-4': activo }]}></span>
			</span>
		</button>
	</div>
	{#if activo}
		<div class="mt-7 space-y-5">
			<IngresoHogar bind:ingreso gasto={resultado.gasto} deficitPct={resultado.deficitPct} />
			<p class="text-sm leading-relaxed text-ink-muted">Por cada $100 que entran, saldrían ${(100 + resultado.deficitPct).toFixed(2).replace('.', ',')}.</p>
		</div>
	{:else}
		<div class="mt-7 space-y-5">
			<div class="flex justify-between">Ingreso <strong>{formatPorcentaje(ingresosPctPib)} del PIB</strong></div>
			<div class="track -mt-3"><span class="bg-accent" style:width={anchoPaisIngresoPct + '%'}></span></div>
			<div class="flex justify-between">Gasto <strong>{formatPorcentaje(gastosPctPib)} del PIB</strong></div>
			<div class="track -mt-3 flex" aria-hidden="true">
				<span class="bg-night" style:width={anchoPaisIngresoPct + '%'}></span>
				<span class="grow bg-coral"></span>
			</div>
		</div>
	{/if}
	<div class="mt-7 border-t border-border pt-6">
		<p class="font-display text-2xl font-semibold tracking-tight text-alert @max-[21rem]:min-h-[2lh]" aria-live="polite">
			{#if activo}Faltarían <CifraAnimada valor={resultado.deficitMensual} formato={formatCOP} /> al mes.{:else}Déficit de {formatPorcentaje(deficitPct)} del PIB.{/if}
		</p>
		{#if activo}
			<p class="relato mt-3 @max-[25rem]:min-h-[2lh]">En doce meses, el faltante sumaría <strong class="alerta">{formatCOP(ingreso * 12 * resultado.deficitPct / 100)}</strong>.</p>
		{/if}
	</div>
	{#if activo}
		<div class="mt-8 border-t border-border pt-6">
			<h3 class="text-lg font-semibold">¿Cómo podrías cuadrar las cuentas?</h3>
			<div class="mt-5 flex justify-between gap-3 text-sm font-medium">
				<span class="text-accent">Gastar menos · {recorte}%</span>
				<span>Ganar más · {100 - recorte}%</span>
			</div>
			<BarraAjustable dividida valor={recorte} min={0} max={100} paso={5}
				etiqueta="Porcentaje del faltante que cubres recortando gastos"
				texto={recorte + '% recortando gastos y ' + (100 - recorte) + '% ganando más'}
				cambiar={n => recorte = n} />
			<div class="opciones -mt-3 justify-between text-xs">
				{#each [0, 50, 100] as porcentaje}
					<button aria-pressed={recorte === porcentaje} onclick={() => recorte = porcentaje}>
						{porcentaje === 0 ? 'Solo ingresos' : porcentaje === 50 ? 'Mitad y mitad' : 'Solo recortes'}
					</button>
				{/each}
			</div>
			<p class="relato mt-4 @max-[38rem]:min-h-[2lh] @max-[20rem]:min-h-[3lh]" aria-live="polite">Cada mes tendrías que {#if ahorro}gastar <strong class="dato">{formatCOP(ahorro)} menos</strong>{/if}{#if recorte > 0 && recorte < 100}{' y '}{/if}{#if recorte < 100}ganar <strong class="dato">{formatCOP(resultado.deficitMensual - ahorro)} más</strong>{/if}.</p>
		</div>
		<details class="mt-7 text-sm leading-relaxed text-ink-muted">
			<summary class="cursor-pointer py-2">Es una analogía. <span class="vinculo">¿Qué cambia en un país?</span></summary>
			<p>El faltante equivale al {formatPorcentaje(deficitPct)} del PIB y al {formatPorcentaje(resultado.deficitPct)} de los ingresos. Multiplicamos tu ingreso por {formatPorcentaje(gastosPctPib)} ÷ {formatPorcentaje(ingresosPctPib)}. {resultado.notaLimite}</p>
		</details>
	{/if}
</section>
