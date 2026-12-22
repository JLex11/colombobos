<script lang="ts">
	type OrdenContratos = 'monto' | 'dias' | 'reciente';

	interface Props {
		totalInicial: number;
	}

	const { totalInicial }: Props = $props();

	let soloProrroga = $state(false);
	let conPago = $state(false);
	let sinPago = $state(false);
	let prorrogas = $state(0);
	let sinRegistro = $state(0);
	let orden = $state<OrdenContratos>('monto');
	let totalDetectado = $state<number | null>(null);
	let visibles = $state<number | null>(null);

	const totalMostrar = $derived(totalDetectado ?? totalInicial);
	const visiblesMostrar = $derived(visibles ?? totalInicial);
	const hayFiltrosActivos = $derived(soloProrroga || sinPago || conPago || orden !== 'monto');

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
				const pasaPago = sinPago ? pagado === 0 : !pago || pagado > 0;
				const visible = pasaProrroga && pasaPago;

				item.classList.toggle('hidden', !visible);
				// appendChild reordena sin destruir listeners ni dialogs del DOM SSR
				lista.appendChild(item);

				if (visible) visiblesEnLista += 1;
			}

			if (index === 0) {
				primerTotal = items.length;
				prorrogas = items.filter(item => leerNumero(item, 'diasAdicionados') > 0).length;
				sinRegistro = items.filter(item => leerNumero(item, 'valorPagado') === 0).length;
				primerVisibles = visiblesEnLista;
			}
		});

		totalDetectado = primerTotal;
		visibles = primerVisibles;
	}

	function limpiar() {
		soloProrroga = false;
		conPago = false;
		sinPago = false;
		orden = 'monto';
	}

	$effect(() => {
		aplicarFiltrosYOrden(soloProrroga, conPago, orden);
	});
</script>

<div class="space-y-2.5">
	{#if totalDetectado !== null}
		<p class="relato">En los {totalMostrar} contratos de esta muestra hay
			<button class="vinculo hallazgo" aria-pressed={soloProrroga} onclick={() => soloProrroga = !soloProrroga}>{prorrogas} con prórroga</button> y
			<button class={['vinculo', { alerta: sinRegistro > 0 }]} aria-pressed={sinPago} onclick={() => { sinPago = !sinPago; conPago = false; }}>{sinRegistro} con pago en cero</button>.
			El registro puede estar pendiente de actualización.</p>
	{/if}
	<div
		class="flex flex-wrap items-center justify-between gap-3"
		role="region"
		aria-label="Filtros y orden de contratos"
	>
		<div class="segments items-center">
			<button
				type="button"
				aria-pressed={soloProrroga}
				onclick={() => (soloProrroga = !soloProrroga)}
				class="gap-1.5"
			>
				<span
					class="h-1.5 w-1.5 rounded-full bg-warn"
					aria-hidden="true"
				></span>
				<span>Solo con prórroga</span>
			</button>

			<button
				type="button"
				aria-pressed={conPago}
				onclick={() => { conPago = !conPago; sinPago = false; }}
				class="gap-1.5"
			>
				<span
					class="h-1.5 w-1.5 rounded-full bg-ok"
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
					class="min-h-11 border-b border-border text-sm font-medium"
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
			class="flex flex-wrap items-center justify-between gap-2 py-3 text-xs text-ink-muted"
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
