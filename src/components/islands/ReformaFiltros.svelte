<script lang="ts">
	interface Props {
		totalInicial: number;
	}

	const { totalInicial }: Props = $props();

	const perfiles = [
		{ valor: 'todos', etiqueta: 'Todos' },
		{ valor: 'empleado', etiqueta: 'Empleado' },
		{ valor: 'independiente', etiqueta: 'Independiente' },
		{ valor: 'familia', etiqueta: 'Familia / Hogar' },
		{ valor: 'pyme', etiqueta: 'Pyme' },
		{ valor: 'comprador-online', etiqueta: 'Comprador online' },
	] as const;

	const impactos = [
		{ valor: 'todos', etiqueta: 'Todos', punto: '' },
		{ valor: 'te-sube', etiqueta: 'Te sube', punto: 'bg-alert' },
		{ valor: 'te-alivia', etiqueta: 'Te alivia', punto: 'bg-ok' },
		{ valor: 'en-debate', etiqueta: 'En debate', punto: 'bg-warn' },
		{ valor: 'se-cayo', etiqueta: 'Se cayó', punto: 'bg-ink-subtle' },
	] as const;

	let perfilActivo = $state('todos');
	let impactoActivo = $state('todos');
	let visibles = $state(totalInicial);
	let total = $state(totalInicial);

	const hayFiltros = $derived(perfilActivo !== 'todos' || impactoActivo !== 'todos');

	function limpiarFiltros() {
		perfilActivo = 'todos';
		impactoActivo = 'todos';
	}

	$effect(() => {
		if (typeof document === 'undefined') return;
		const nodos = document.querySelectorAll<HTMLDetailsElement>('details[data-articulo]');
		let count = 0;

		nodos.forEach((el) => {
			const impacto = el.dataset.impacto ?? '';
			const listaPerfiles = (el.dataset.perfiles ?? '').split(/\s+/).filter(Boolean);

			const coincidePerfil = perfilActivo === 'todos' || listaPerfiles.includes(perfilActivo);
			const coincideImpacto = impactoActivo === 'todos' || impacto === impactoActivo;
			const mostrar = coincidePerfil && coincideImpacto;

			el.hidden = !mostrar;
			if (mostrar) count += 1;
		});

		total = nodos.length;
		visibles = count;
	});
</script>

<section
	aria-label="Filtrar artículos de la reforma"
	class="space-y-3 rounded-2xl border border-border bg-bg p-4 sm:p-5"
>
	<div class="flex flex-wrap items-center gap-2" role="group" aria-label="Filtrar por perfil">
		<span class="mr-1 text-xs font-medium text-ink-subtle">Por perfil:</span>
		{#each perfiles as p (p.valor)}
			{@const activo = perfilActivo === p.valor}
			<button
				type="button"
				aria-pressed={activo}
				onclick={() => (perfilActivo = p.valor)}
				class={`cursor-pointer rounded-full border px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
					activo
						? 'border-accent bg-accent text-bg'
						: 'border-border bg-bg text-ink-muted hover:border-ink-subtle hover:text-ink'
				}`}
			>
				{p.etiqueta}
			</button>
		{/each}
	</div>

	<div class="flex flex-wrap items-center gap-2" role="group" aria-label="Filtrar por impacto">
		<span class="mr-1 text-xs font-medium text-ink-subtle">Por impacto:</span>
		{#each impactos as imp (imp.valor)}
			{@const activo = impactoActivo === imp.valor}
			<button
				type="button"
				aria-pressed={activo}
				onclick={() => (impactoActivo = imp.valor)}
				class={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
					activo
						? 'border-accent bg-surface text-accent'
						: 'border-border bg-bg text-ink-muted hover:border-ink-subtle hover:text-ink'
				}`}
			>
				{#if imp.punto}
					<span class={`h-2 w-2 rounded-full ${imp.punto}`} aria-hidden="true"></span>
				{/if}
				<span>{imp.etiqueta}</span>
			</button>
		{/each}
	</div>

	<div class="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 text-xs">
		<p class="text-ink-muted" aria-live="polite">
			Mostrando <strong class="num font-semibold text-ink">{visibles}</strong> de
			<strong class="num font-semibold text-ink">{total}</strong> artículos
		</p>

		{#if hayFiltros}
			<button
				type="button"
				onclick={limpiarFiltros}
				class="cursor-pointer font-medium text-accent hover:underline"
			>
				Limpiar filtros
			</button>
		{/if}
	</div>

	{#if visibles === 0}
		<div class="rounded-xl border border-dashed border-border bg-surface px-4 py-3 text-xs text-ink-muted">
			No hay artículos que combinen ese perfil con ese tipo de impacto.
			<button
				type="button"
				onclick={limpiarFiltros}
				class="ml-1 cursor-pointer font-semibold text-accent hover:underline"
			>
				Ver todos
			</button>
		</div>
	{/if}
</section>
