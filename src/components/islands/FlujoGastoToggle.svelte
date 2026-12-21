<script lang="ts">
	import type { FlujoGastoItem } from '../../lib/schemas';
	import { formatBillones, formatPorcentaje } from '../../lib/format';

	interface Props {
		porSector: FlujoGastoItem[];
		porOrigen: FlujoGastoItem[];
		totalBillones: number;
	}

	const { porSector, porOrigen, totalBillones }: Props = $props();

	let vista = $state<'sector' | 'origen'>('sector');

	const items = $derived(vista === 'sector' ? porSector : porOrigen);
	const maxPorcentaje = $derived(Math.max(...items.map((i) => i.porcentaje), 1));

	function claseBarra(color?: FlujoGastoItem['color']): string {
		switch (color) {
			case 'alert':
				return 'bg-alert';
			case 'ok':
				return 'bg-ok';
			case 'warn':
				return 'bg-warn';
			case 'ink':
				return 'bg-ink';
			default:
				return 'bg-accent';
		}
	}
</script>

<div class="space-y-5">
	<div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
		<div
			role="tablist"
			aria-label="Cambiar vista del flujo del presupuesto"
			class="inline-flex rounded-xl border border-border bg-surface p-1"
		>
			<button
				type="button"
				role="tab"
				aria-selected={vista === 'sector'}
				onclick={() => (vista = 'sector')}
				class={`cursor-pointer rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors sm:text-sm ${
					vista === 'sector'
						? 'bg-bg text-ink shadow-xs ring-1 ring-border'
						: 'text-ink-muted hover:text-ink'
				}`}
			>
				Por sector
			</button>
			<button
				type="button"
				role="tab"
				aria-selected={vista === 'origen'}
				onclick={() => (vista = 'origen')}
				class={`cursor-pointer rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors sm:text-sm ${
					vista === 'origen'
						? 'bg-bg text-ink shadow-xs ring-1 ring-border'
						: 'text-ink-muted hover:text-ink'
				}`}
			>
				Origen del ingreso
			</button>
		</div>

		<p class="num text-xs text-ink-subtle">
			Base de referencia: <strong class="font-semibold text-ink">{formatBillones(totalBillones)}</strong>
		</p>
	</div>

	<ul class="space-y-3" aria-live="polite">
		{#each items as item (item.id)}
			{@const ancho = Math.max(4, (item.porcentaje / maxPorcentaje) * 100)}
			<li class="space-y-1.5">
				<div class="flex items-baseline justify-between gap-3 text-sm">
					<div class="min-w-0">
						<span class="font-medium text-ink">{item.etiqueta}</span>
						{#if item.terminoOficial}
							<span class="ml-1.5 hidden text-xs text-ink-subtle sm:inline">
								· {item.terminoOficial}
							</span>
						{/if}
					</div>
					<div class="num flex shrink-0 items-baseline gap-2.5">
						<span class="text-xs text-ink-subtle">{formatBillones(item.billones, { corto: true })}</span>
						<span class="w-12 text-right font-semibold text-ink">
							{formatPorcentaje(item.porcentaje)}
						</span>
					</div>
				</div>
				<div class="h-2.5 w-full overflow-hidden rounded-full bg-surface ring-1 ring-border/70">
					<div
						class={`h-full rounded-full transition-all duration-300 ${claseBarra(item.color)}`}
						style={`width: ${ancho.toFixed(1)}%`}
					></div>
				</div>
			</li>
		{/each}
	</ul>
</div>
