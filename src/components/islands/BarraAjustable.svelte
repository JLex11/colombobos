<script lang="ts">
	const { valor, min, max, paso, etiqueta, texto, cambiar, inicio = min, fin = max, dividida = false }:
		{ valor: number; min: number; max: number; paso: number; etiqueta: string; texto: string;
		  cambiar: (n: number) => void; inicio?: number; fin?: number; dividida?: boolean } = $props();
	const posicion = (n: number) => (n - inicio) / (fin - inicio) * 100;
</script>

<div class="barra relative flex h-11 items-center">
	<div class={['relative h-3 w-full rounded-sm', { 'bg-night': dividida, 'bg-border': !dividida }]}>
		<span class={['absolute inset-y-0 rounded-sm', { 'bg-alert': valor < 0, 'bg-accent': valor >= 0 }]}
			style:left={posicion(Math.min(0, valor)) + '%'} style:width={Math.abs(posicion(valor) - posicion(0)) + '%'}></span>
		{#if inicio < 0}<span class="absolute -inset-y-1 border-l border-ink" style:left={posicion(0) + '%'}></span>{/if}
		<span class="punto" style:left={posicion(valor) + '%'}></span>
	</div>
	<input type="range" {min} {max} step={paso} value={valor} aria-label={etiqueta} aria-valuetext={texto}
		oninput={e => cambiar(e.currentTarget.valueAsNumber)}
		style:left={'calc(' + posicion(min) + '% - 12px)'}
		style:width={'calc(' + (posicion(max) - posicion(min)) + '% + 24px)'}
		class="absolute inset-y-0 h-full cursor-ew-resize touch-pan-y appearance-none opacity-0" />
</div>

<style>
	input::-webkit-slider-thumb { appearance: none; width: 24px; height: 44px; }
	input::-moz-range-thumb { width: 24px; border: 0; }
	.punto {
		position: absolute; top: 50%; translate: -50% -50%;
		width: 18px; height: 18px; border-radius: 50%;
		background: white; border: 3px solid var(--color-accent);
		box-shadow: 0 0 0 5px #1d4ed820;
		transition: scale var(--duration-quick);
	}
	.barra:is(:hover, :active) .punto { scale: 1.12; }
	.barra:has(:focus-visible) .punto { outline: 2px solid var(--color-night); outline-offset: 4px; }
</style>
