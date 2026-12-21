<script lang="ts">
	type OrdenContratos = 'monto' | 'dias' | 'reciente';

	interface Props {
		totalInicial: number;
	}

	const { totalInicial }: Props = $props();

	let soloProrroga = $state(false);
	let conPago = $state(false);
	let orden = $state<OrdenContratos>('monto');
	let totalDetectado = $state<number | null>(null);
	let visibles = $state<number | null>(null);

	const totalMostrar = $derived(totalDetectado ?? totalInicial);
	const visiblesMostrar = $derived(visibles ?? totalInicial);
	const hayFiltrosActivos = $derived(soloProrroga || conPago || orden !== 'monto');

	function leerNumero(el: HTMLElement, attr: string): number {
		const raw = el.dataset[attr];
		const num = Number(raw ?? '0');
		return Number.isFinite(num) ? num : 0;
	}

	function compararNodos(a: HTMLElement, b: HTMLElement, criterio: OrdenContratos): number {
		if (criterio === 'dias') {
			const diffDias = leerNumero(b, 'diasAdicionados') - leerNumero(a, 'diasAdicionados');
			if (diffDias !== 0) return diffDias;
			return leerNumero(b, 'valorContrato') - leerNumero(a, 'valorContrato');
		}
		if (criterio === 'reciente') {
			const fa = a.dataset.fechaFirma ?? '';
			const fb = b.dataset.fechaFirma ?? '';
			const cmp = fb.localeCompare(fa);
			if (cmp !== 0) return cmp;
			return leerNumero(b, 'valorContrato') - leerNumero(a, 'valorContrato');
		}
		return leerNumero(b, 'valorContrato') - leerNumero(a, 'valorContrato');
	}

	function aplicarFiltrosYOrden(
		prorroga: boolean,
		pago: boolean,
		criterio: OrdenContratos,
	) {
		const listas = Array.from(
			document.querySelectorAll<HTMLElement>('[data-contratos-lista]'),
		);
		if (listas.length === 0) return;

		let primerTotal = 0;
		let primerVisibles = 0;

		listas.forEach((lista, index) => {
			const items = Array.from(
				lista.querySelectorAll<HTMLElement>('[data-contrato-item]'),
			);
			items.sort((a, b) => compararNodos(a, b, criterio));

			let visiblesEnLista = 0;
			for (const item of items) {
				const dias = leerNumero(item, 'diasAdicionados');
				const pagado = leerNumero(item, 'valorPagado');
				const pasaProrroga = !prorroga || dias > 0;
				const pasaPago = !pago || pagado > 0;
				const visible = pasaProrroga && pasaPago;

				item.classList.toggle('hidden', !visible);
				// appendChild reordena sin destruir listeners ni dialogs del DOM SSR
				lista.appendChild(item);

				if (visible) visiblesEnLista += 1;
			}

			if (index === 0) {
				primerTotal = items.length;
				primerVisibles = visiblesEnLista;
			}
		});

		totalDetectado = primerTotal;
		visibles = primerVisibles;
	}

	function limpiar() {
		soloProrroga = false;
		conPago = false;
		orden = 'monto';
	}

	$effect(() => {
		aplicarFiltrosYOrden(soloProrroga, conPago, orden);
	});
</script>

<div class="space-y-2.5">
	<div
		class="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-surface px-4 py-3"
		role="region"
		aria-label="Filtros y orden de contratos"
	>
		<div class="flex flex-wrap items-center gap-2">
			<button
				type="button"
				aria-pressed={soloProrroga}
				onclick={() => (soloProrroga = !soloProrroga)}
				class={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
					soloProrroga
						? 'border-accent bg-accent text-bg'
						: 'border-border bg-bg text-ink-muted hover:border-ink-subtle hover:text-ink'
				}`}
			>
				<span
					class={`h-1.5 w-1.5 rounded-full ${soloProrroga ? 'bg-bg' : 'bg-warn'}`}
					aria-hidden="true"
				></span>
				<span>Solo con prórroga</span>
			</button>

			<button
				type="button"
				aria-pressed={conPago}
				onclick={() => (conPago = !conPago)}
				class={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
					conPago
						? 'border-accent bg-accent text-bg'
						: 'border-border bg-bg text-ink-muted hover:border-ink-subtle hover:text-ink'
				}`}
			>
				<span
					class={`h-1.5 w-1.5 rounded-full ${conPago ? 'bg-bg' : 'bg-ok'}`}
					aria-hidden="true"
				></span>
				<span>Con pago reportado (&gt;$0)</span>
			</button>

			{#if hayFiltrosActivos}
				<button
					type="button"
					onclick={limpiar}
					class="cursor-pointer rounded-full px-2.5 py-1 text-xs font-medium text-ink-subtle underline decoration-border underline-offset-2 transition-colors hover:text-accent hover:decoration-accent"
				>
					Limpiar
				</button>
			{/if}
		</div>

		<div class="flex flex-wrap items-center gap-3">
			<label class="inline-flex items-center gap-2 text-xs text-ink-muted">
				<span class="whitespace-nowrap font-medium">Ordenar</span>
				<select
					bind:value={orden}
					aria-label="Ordenar contratos"
					class="cursor-pointer rounded-lg border border-border bg-bg px-2.5 py-1 text-xs font-semibold text-ink focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
				>
					<option value="monto">Mayor monto</option>
					<option value="dias">Más días adicionados</option>
					<option value="reciente">Más reciente</option>
				</select>
			</label>

			<p class="num whitespace-nowrap text-xs font-medium text-ink-subtle" aria-live="polite">
				Mostrando <strong class="font-semibold text-ink">{visiblesMostrar}</strong> de{' '}
				<strong class="font-semibold text-ink">{totalMostrar}</strong>{' '}
				{totalMostrar === 1 ? 'contrato' : 'contratos'}
			</p>
		</div>
	</div>

	{#if totalMostrar > 0 && visiblesMostrar === 0}
		<div
			class="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-bg px-4 py-3 text-xs text-ink-muted"
			role="status"
		>
			<span>Ningún contrato coincide con los filtros activos.</span>
			<button
				type="button"
				onclick={limpiar}
				class="cursor-pointer font-semibold text-accent hover:underline"
			>
				Limpiar filtros
			</button>
		</div>
	{/if}
</div>
