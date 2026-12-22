<script lang="ts">
	import { crearNumeroAnimado } from '../../lib/tween.svelte';

	const { valor, formato }: { valor: number; formato: (n: number) => string } = $props();
	const cifra = crearNumeroAnimado(() => valor, 180);
</script>

<span class="num" aria-hidden="true">{formato(cifra.valor)}</span><span class="sr-only">{formato(valor)}</span>
