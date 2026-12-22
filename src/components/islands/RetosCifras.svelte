<script lang="ts">
	import { tick } from 'svelte';
	import type { TrucoCifra } from '../../lib/schemas';
	import { formatCOP, formatPorcentaje } from '../../lib/format';

	const { trucos }: { trucos: TrucoCifra[] } = $props();
	const retos = [
		['¿Qué aumento da más poder de compra?', '10% con inflación del 9%', '6% con inflación del 2%', 1, 'El segundo deja un crecimiento real de 3,9%, frente a 0,9% del primero.'],
		['Se aprueban $100 y se pagan $60. ¿Cuánto salió de caja?', '$60', '$100', 0, 'La aprobación permite gastar. Solo el pago indica que salió la plata.'],
		['¿Dónde pesa más una deuda de $20?', 'En una economía de $200', 'En una economía de $100', 1, 'Representa el 20% de $100 y el 10% de $200.'],
		['¿Qué ciudad invierte más por habitante?', '$600 para 3 personas', '$800 para 8 personas', 0, 'La primera invierte $200 por persona y la segunda, $100.'],
		['¿Qué ayuda a detectar un año atípico?', 'Revisar varios periodos', 'Mirar solo el último año', 0, 'Una serie larga permite distinguir los cambios puntuales de una tendencia.'],
	] as const;
	let indice = $state(0);
	let respuestas = $state<number[]>([]);
	let pregunta: HTMLHeadingElement;
	const reto = $derived(retos[indice]);
	const respuesta = $derived(respuestas[indice]);
	const acierto = $derived(respuesta === reto[3]);
	const comparaciones = [
		{ titulo: 'Aumento real', valores: [0.9, 3.9], formato: formatPorcentaje },
		{ titulo: 'Pago frente a lo aprobado', valores: [60, 100], formato: formatCOP },
		{ titulo: 'Deuda como parte de la economía', valores: [10, 20], formato: formatPorcentaje },
		{ titulo: 'Inversión por persona', valores: [200, 100], formato: formatCOP },
	];
	const comparacion = $derived(comparaciones[indice]);

	async function ir(i: number) {
		indice = i;
		await tick();
		pregunta.focus({ preventScroll: true });
		pregunta.scrollIntoView({ block: 'nearest' });
	}
</script>

<div class="mt-6 flex items-center gap-5">
	<span class="num text-sm font-semibold text-ink-muted">Reto {indice + 1} de {retos.length}</span>
	<div class="flex grow gap-1" aria-hidden="true">
		{#each retos as _, i}
			<span class={['h-1 grow', { 'bg-accent': i <= indice, 'bg-border': i > indice }]}></span>
		{/each}
	</div>
</div>
<h3 class="my-4 scroll-mt-32 text-xl font-semibold" bind:this={pregunta} tabindex="-1">{reto[0]}</h3>
<div class="grid gap-x-6 sm:grid-cols-2" role="group" aria-label="Elige una respuesta">
	{#each [0, 1] as n}
		<button class="min-h-14 border-y border-border text-left font-medium hover:text-accent aria-pressed:text-accent"
			aria-pressed={respuesta === n} onclick={() => respuestas[indice] = n}>
			<span class="mr-2 text-accent">{n ? 'B' : 'A'}</span>
			<span class={{ subrayado: respuesta === n }}>{reto[n + 1]}</span>
		</button>
	{/each}
</div>
<div aria-live="polite">
	{#if respuesta !== undefined}
		<p class="relato mt-4"><strong class={{ hallazgo: !acierto, 'text-ok': acierto }}>
			{acierto ? '¡Así es!' : 'La clave está en la otra opción.'}
		</strong> {reto[4]}</p>
		{#if comparacion}
			<div class="my-4 space-y-2 text-sm">
				<p class="font-medium">{comparacion.titulo}</p>
				{#each comparacion.valores as valor, i}
					<div class="grid grid-cols-[1rem_1fr_4rem] items-center gap-2">
						<span>{i ? 'B' : 'A'}</span>
						<span class="track"><span class={i === reto[3] ? 'bg-accent' : 'bg-night'}
							style:width={valor / Math.max(...comparacion.valores) * 100 + '%'}></span></span>
						<strong class="num text-right">{comparacion.formato(valor)}</strong>
					</div>
				{/each}
			</div>
		{/if}
		<p class="mt-2 text-sm text-ink-muted">{trucos[indice].comoVerificar}</p>
	{/if}
</div>
<div class="my-3 flex justify-between text-sm">
	<button class="min-h-11 font-semibold text-accent disabled:invisible" disabled={!indice} onclick={() => ir(indice - 1)}>← Anterior</button>
	{#if indice < retos.length - 1}
		<button class="vinculo min-h-11" onclick={() => ir(indice + 1)}>Siguiente reto →</button>
	{:else}
		<button class="vinculo min-h-11" onclick={() => { respuestas = []; ir(0); }}>Volver a empezar</button>
	{/if}
</div>
<details>
	<summary class="vinculo py-2">Leer los cinco trucos y sus ejemplos</summary>
	{#each trucos as truco}
		<section class="mt-6 space-y-2 leading-relaxed">
			<h3 class="text-xl font-semibold">{truco.numero}. {truco.titulo}</h3>
			<blockquote>{truco.loQueDicen}</blockquote>
			<p>{truco.loQueNoTeCuentan}</p>
			<p class="num font-semibold">{truco.ejemploCifra}</p>
			<p class="text-sm text-ink-muted">{truco.comoVerificar}</p>
		</section>
	{/each}
</details>
