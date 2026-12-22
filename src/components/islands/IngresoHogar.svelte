<script lang="ts">
	import { onMount } from 'svelte';
	import CifraEditable from './CifraEditable.svelte';
	import { formatCOP } from '../../lib/format';

	import BarraAjustable from './BarraAjustable.svelte';
	import CifraAnimada from './CifraAnimada.svelte';
	let { ingreso = $bindable(), gasto, deficitPct = 0 }: { ingreso: number; gasto?: number; deficitPct?: number } = $props();
	const clave = 'colombobos.ingresoHogar';
	const minimo = 500_000;
	const maximo = 20_000_000;
	const paso = 100_000;
	const escala = $derived(maximo * (1 + deficitPct / 100));
	let listo = $state(false);

	onMount(() => {
		try {
			const guardado = Number(sessionStorage.getItem(clave));
			if (guardado >= minimo && guardado <= maximo && guardado % paso === 0) ingreso = guardado;
		} catch {
			// El navegador puede bloquear el almacenamiento de sesión.
		}
		listo = true;
	});

	$effect(() => {
		if (!listo) return;
		try {
			sessionStorage.setItem(clave, String(ingreso));
		} catch {
			// El simulador sigue funcionando sin persistencia.
		}
	});
</script>

<div class="@container">
	<p class="relato @max-[25rem]:min-h-[2lh]">Imagina que a tu casa entran
		<span class="inline-block"><CifraEditable bind:valor={ingreso} min={minimo} max={maximo} {paso} etiqueta="Ingreso mensual en pesos" /> al mes.</span>
	</p>
	<BarraAjustable valor={ingreso} min={minimo} max={maximo} {paso} inicio={0} fin={escala}
		etiqueta="Ingreso mensual del hogar" texto={formatCOP(ingreso)} cambiar={n => ingreso = n} />
	{#if gasto !== undefined}
		<div class="flex flex-wrap justify-between gap-x-2 text-sm">
			Gasto equivalente <strong><CifraAnimada valor={gasto} formato={formatCOP} /></strong>
		</div>
		<div class="mt-2 flex h-3 rounded-sm bg-border" aria-hidden="true">
			<span class="bg-night" style:width={ingreso / escala * 100 + '%'}></span>
			<span class="bg-coral" style:width={(gasto - ingreso) / escala * 100 + '%'}
				style:background-image="repeating-linear-gradient(-45deg, transparent 0 3px, #ffffff80 3px 5px)"></span>
		</div>
	{/if}
	<div class="relative h-11 text-xs text-ink-muted" role="group" aria-label="Ingresos de ejemplo en millones">
		{#each [2, 4, 8, 12, 16, 20] as millones}
			{const monto = $derived(millones * 1_000_000)}
			<button class="absolute h-full min-w-6 -translate-x-1/2 font-semibold hover:text-accent aria-pressed:text-accent"
				style:left={monto / escala * 100 + '%'} aria-label={millones + ' millones'}
				aria-pressed={ingreso === monto} onclick={() => ingreso = monto}>
				<span class="mx-auto mb-1 block h-1 w-px bg-current"></span>{millones}
			</button>
		{/each}
	</div>
	<p class="text-xs text-ink-muted">Ingreso mensual en millones de pesos</p>
</div>
