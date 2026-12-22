<script lang="ts">
	import { formatCOP } from '../../lib/format';
	let { valor = $bindable(), min, max, paso, etiqueta }: {
		valor: number; min: number; max: number; paso: number; etiqueta: string;
	} = $props();
	let aviso = $state('');
	function confirmar(campo: HTMLInputElement) {
		if (campo.value && campo.validity.valid) {
			valor = campo.valueAsNumber;
			aviso = '';
		} else {
			aviso = 'Usa un valor entre ' + formatCOP(min) + ' y ' + formatCOP(max) + ' en pasos de ' + formatCOP(paso) + '.';
			campo.value = String(valor);
		}
	}
</script>

<span class="monto">
	<span aria-hidden="true">{formatCOP(valor)}</span>
	<input aria-label={etiqueta} type="number" inputmode="numeric" {min} {max} step={paso} value={valor}
		onfocus={(e) => { aviso = ''; e.currentTarget.select(); }}
		onchange={(e) => confirmar(e.currentTarget)}
		onkeydown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} />
</span>
{#if aviso}<span role="alert" class="block text-sm text-alert">{aviso}</span>{/if}

<style>
	.monto { position: relative; display: inline-block; font-weight: 600; color: var(--color-accent); background: var(--curva) center bottom / 100% .34em no-repeat; }
	.monto input { position: absolute; inset: 0; width: 100%; height: 100%; color: transparent; appearance: textfield; }
	.monto input::-webkit-inner-spin-button { appearance: none; }
	.monto:focus-within span { visibility: hidden; }
	.monto input:focus { color: inherit; background: white; }
</style>
