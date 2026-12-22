<script lang="ts">
	import { impuestoBebida2026 } from '../../lib/calculo';
	import { formatCOP } from '../../lib/format';
	let ml = $state(400);
	let gramos = $state(7);
	const resultado = $derived(impuestoBebida2026(ml,gramos));
</script>

<section class="mt-section grid gap-6 sm:grid-cols-2">
	<div>
		<h2 class="section-title">¿Cuánto paga tu bebida?</h2>
		<p class="relato mt-3">Impuesto directo en una bebida gravada. Busca los azúcares añadidos por 100 ml en la etiqueta.</p>
		<div class="segments mt-4" role="group" aria-label="Contenido del envase">
			{#each [250,400,600,1500] as n}
				<button aria-pressed={ml===n} onclick={()=>ml=n}>{n} ml</button>
			{/each}
		</div>
	</div>
	<div class="space-y-3">
		<output class="font-display text-4xl font-bold text-accent" aria-live="polite">{formatCOP(resultado.impuesto)}</output>
		<label class="block">Azúcares añadidos · <strong class="dato">{gramos.toLocaleString('es-CO')} g</strong> por 100 ml
			<input class="block min-h-11 w-full accent-accent" type="range" min="0" max="16" step="0.1" bind:value={gramos} />
		</label>
		<p>{formatCOP(resultado.tarifa)} por cada 100 ml. El precio de venta puede incluir el impuesto.</p>
		<a class="vinculo text-sm" href="https://normograma.dian.gov.co/dian/compilacion/docs/resolucion_dian_0247_2025.htm">DIAN · Tarifas 2026 ↗</a>
	</div>
</section>
