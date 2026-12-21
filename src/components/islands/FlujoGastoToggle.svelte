<script lang="ts">
	import type { FlujoGastoItem } from '../../lib/schemas';
	import { formatBillones, formatCOP, formatPorcentaje } from '../../lib/format';
	import { crearNumeroAnimado } from '../../lib/tween.svelte';

	interface Props {
		porSector: FlujoGastoItem[];
		porOrigen: FlujoGastoItem[];
		totalBillones: number;
	}

	interface ModoCasaDetail {
		activo?: boolean;
		ingreso?: number;
		gasto?: number;
		deficitMensual?: number;
		deficitPct?: number;
	}

	interface ItemConCuadros extends FlujoGastoItem {
		cuadros: number;
		pesosBillete: number;
		colorHex: string;
		montoCasa: number;
	}

	interface CuadroWaffle {
		index: number;
		col: number;
		row: number;
		itemId: string;
		colorHex: string;
		etiqueta: string;
		pesosBillete: number;
		porcentaje: number;
	}

	const { porSector, porOrigen, totalBillones }: Props = $props();

	let vista = $state<'sector' | 'origen'>('sector');
	let modoVisual = $state<'barras' | 'billete'>('barras');

	let modoCasaActivo = $state(true);
	let ingresoCasa = $state(4_000_000);
	const ingresoCasaAnim = crearNumeroAnimado(() => ingresoCasa, 340, () => modoCasaActivo);

	let rubroHoverId = $state<string | null>(null);
	let rubroFocusId = $state<string | null>(null);
	let rubroFijoId = $state<string | null>(null);

	const PALETA_POR_COLOR: Record<NonNullable<FlujoGastoItem['color']>, readonly string[]> = {
		alert: ['#BE123C', '#E11D48', '#FB7185'],
		accent: ['#1D4ED8', '#3B82F6', '#60A5FA'],
		ok: ['#047857', '#10B981', '#34D399'],
		warn: ['#B45309', '#D97706', '#F59E0B'],
		ink: ['#0F172A', '#64748B', '#94A3B8'],
	};

	function distribuirCienCuadros(lista: FlujoGastoItem[]): number[] {
		if (lista.length === 0) return [];
		const sumaPct = lista.reduce((acc, item) => acc + Math.max(0, item.porcentaje), 0);
		if (sumaPct <= 0) {
			return lista.map(() => 0);
		}

		const exactos = lista.map((item) => (Math.max(0, item.porcentaje) / sumaPct) * 100);
		const pisos = exactos.map((val) => Math.floor(val));
		const restantes = 100 - pisos.reduce((acc, n) => acc + n, 0);

		const ordenRestos = exactos
			.map((val, idx) => ({ idx, resto: val - pisos[idx], exacto: val }))
			.sort((a, b) => b.resto - a.resto || b.exacto - a.exacto || a.idx - b.idx);

		const resultado = [...pisos];
		for (let i = 0; i < restantes; i++) {
			const objetivo = ordenRestos[i % ordenRestos.length];
			resultado[objetivo.idx] += 1;
		}
		return resultado;
	}

	function asignarColores(lista: FlujoGastoItem[]): string[] {
		const usados: Record<NonNullable<FlujoGastoItem['color']>, number> = {
			alert: 0,
			accent: 0,
			ok: 0,
			warn: 0,
			ink: 0,
		};

		return lista.map((item) => {
			const familia = item.color ?? 'accent';
			const paleta = PALETA_POR_COLOR[familia];
			const idx = usados[familia] % paleta.length;
			usados[familia] += 1;
			return paleta[idx];
		});
	}

	const rawItems = $derived(vista === 'sector' ? porSector : porOrigen);

	const items = $derived.by<ItemConCuadros[]>(() => {
		const cuadros = distribuirCienCuadros(rawItems);
		const colores = asignarColores(rawItems);
		return rawItems.map((item, idx) => ({
			...item,
			cuadros: cuadros[idx] ?? 0,
			pesosBillete: (cuadros[idx] ?? 0) * 1_000,
			colorHex: colores[idx] ?? '#1D4ED8',
			montoCasa: Math.round(ingresoCasaAnim.valor * (item.porcentaje / 100)),
		}));
	});

	const cuadrosWaffle = $derived.by<CuadroWaffle[]>(() => {
		const grid: CuadroWaffle[] = [];
		let cursor = 0;
		for (const item of items) {
			for (let i = 0; i < item.cuadros && cursor < 100; i++) {
				grid.push({
					index: cursor,
					col: cursor % 10,
					row: Math.floor(cursor / 10),
					itemId: item.id,
					colorHex: item.colorHex,
					etiqueta: item.etiqueta,
					pesosBillete: item.pesosBillete,
					porcentaje: item.porcentaje,
				});
				cursor += 1;
			}
		}
		return grid;
	});

	const maxPorcentaje = $derived(Math.max(...items.map((i) => i.porcentaje), 1));
	const destacadoId = $derived(rubroHoverId ?? rubroFocusId ?? rubroFijoId);
	const itemDetalle = $derived(
		items.find((i) => i.id === (destacadoId ?? items[0]?.id)) ?? null,
	);
	const ingresoCasaCorto = $derived(formatCOP(ingresoCasa, { compacto: true }));

	const fraseDetalleBillete = $derived.by(() => {
		if (!itemDetalle) return '';
		const verbo = vista === 'sector' ? 'se van a' : 'provienen de';
		return `De cada $100.000, ${formatCOP(itemDetalle.pesosBillete)} ${verbo} ${itemDetalle.etiqueta.toLowerCase()}`;
	});

	const etiquetaResumenWaffle = $derived.by(() => {
		const resumen = items
			.map((i) => `${i.etiqueta}: ${formatCOP(i.pesosBillete)}`)
			.join(', ');
		return `Billete de $100.000 dividido en 100 cuadros de $1.000. ${resumen}.`;
	});

	$effect(() => {
		if (typeof window === 'undefined') return;

		const aplicarEstado = (detail?: ModoCasaDetail) => {
			if (!detail || typeof detail !== 'object') return;
			if (typeof detail.activo === 'boolean') {
				modoCasaActivo = detail.activo;
			}
			if (typeof detail.ingreso === 'number' && Number.isFinite(detail.ingreso) && detail.ingreso > 0) {
				ingresoCasa = detail.ingreso;
			}
		};

		const inicial = (window as Window & { __ccModoCasa?: ModoCasaDetail }).__ccModoCasa;
		if (inicial) {
			aplicarEstado(inicial);
		}

		const alCambiarModoCasa = (event: Event) => {
			aplicarEstado((event as CustomEvent<ModoCasaDetail>).detail);
		};

		window.addEventListener('cc:modo-casa', alCambiarModoCasa);
		return () => {
			window.removeEventListener('cc:modo-casa', alCambiarModoCasa);
		};
	});

	function cambiarVista(nuevaVista: 'sector' | 'origen') {
		if (vista === nuevaVista) return;
		vista = nuevaVista;
		rubroHoverId = null;
		rubroFocusId = null;
		rubroFijoId = null;
	}

	function toggleFijarRubro(id: string) {
		rubroFijoId = rubroFijoId === id ? null : id;
	}

	function manejarKeydownRubro(event: KeyboardEvent, id: string) {
		if (event.key === 'Escape') {
			rubroFijoId = null;
			rubroFocusId = null;
			return;
		}
		if (event.key === 'Enter' || event.key === ' ') {
			event.preventDefault();
			toggleFijarRubro(id);
		}
	}

	const CELL = 22;
	const GAP = 4;
	const GRID_SIZE = 10 * CELL + 9 * GAP;
</script>

<div class="space-y-5">
	<div class="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
		<div class="flex flex-wrap items-center gap-2.5">
			<div
				role="tablist"
				aria-label="Cambiar vista del flujo del presupuesto"
				class="inline-flex rounded-xl border border-border bg-surface p-1"
			>
				<button
					type="button"
					role="tab"
					aria-selected={vista === 'sector'}
					onclick={() => cambiarVista('sector')}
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
					onclick={() => cambiarVista('origen')}
					class={`cursor-pointer rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors sm:text-sm ${
						vista === 'origen'
							? 'bg-bg text-ink shadow-xs ring-1 ring-border'
							: 'text-ink-muted hover:text-ink'
					}`}
				>
					Origen del ingreso
				</button>
			</div>

			<div
				role="tablist"
				aria-label="Tipo de visualización"
				class="inline-flex rounded-xl border border-border bg-surface p-1"
			>
				<button
					type="button"
					role="tab"
					aria-selected={modoVisual === 'barras'}
					onclick={() => (modoVisual = 'barras')}
					class={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
						modoVisual === 'barras'
							? 'bg-bg text-ink shadow-xs ring-1 ring-border'
							: 'text-ink-muted hover:text-ink'
					}`}
				>
					Barras
				</button>
				<button
					type="button"
					role="tab"
					aria-selected={modoVisual === 'billete'}
					onclick={() => (modoVisual = 'billete')}
					class={`num cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
						modoVisual === 'billete'
							? 'bg-bg text-ink shadow-xs ring-1 ring-border'
							: 'text-ink-muted hover:text-ink'
					}`}
				>
					Billete de $100.000
				</button>
			</div>
		</div>

		<div class="flex flex-wrap items-center gap-2 text-xs text-ink-subtle">
			<span class="num">
				Base de referencia: <strong class="font-semibold text-ink">{formatBillones(totalBillones)}</strong>
			</span>
			{#if modoCasaActivo}
				<span class="num inline-flex items-center rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-[11px] font-medium text-accent">
					Modo Casa: {ingresoCasaCorto}/mes
				</span>
			{/if}
		</div>
	</div>

	{#if modoVisual === 'barras'}
		<ul class="space-y-3" aria-live="polite">
			{#each items as item (item.id)}
				{@const ancho = Math.max(4, (item.porcentaje / maxPorcentaje) * 100)}
				<li class="space-y-1.5">
					<div class="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 text-sm">
						<div class="min-w-0">
							<span class="font-medium text-ink">{item.etiqueta}</span>
							{#if item.terminoOficial}
								<span class="ml-1.5 hidden text-xs text-ink-subtle sm:inline">
									· {item.terminoOficial}
								</span>
							{/if}
						</div>
						<div class="num flex shrink-0 items-baseline gap-2.5">
							<span class="text-xs text-ink-subtle">
								{formatBillones(item.billones, { corto: true })}
							</span>
							<span class="w-12 text-right font-semibold text-ink">
								{formatPorcentaje(item.porcentaje)}
							</span>
						</div>
					</div>
					<div class="h-2.5 w-full overflow-hidden rounded-full bg-surface ring-1 ring-border/70">
						<div
							class="anim-bar-smooth h-full rounded-full"
							style={`width: ${ancho.toFixed(1)}%; background-color: ${item.colorHex};`}
						></div>
					</div>
					{#if modoCasaActivo}
						<p class="num text-[11px] text-ink-subtle">
							Equivale a <strong class="font-semibold text-ink-muted">{formatCOP(item.montoCasa)}</strong>
							en tu casa de {ingresoCasaCorto}/mes
						</p>
					{/if}
				</li>
			{/each}
		</ul>
	{:else}
		<div class="grid gap-6 md:grid-cols-[auto_1fr] md:items-start">
			<!-- Cuadrícula 10×10: cada cuadro vale $1.000 -->
			<div class="flex flex-col items-center gap-2.5 md:items-start">
				<div class="w-full max-w-[288px] rounded-2xl border border-border bg-surface p-3.5">
					<div class="mb-2 flex items-center justify-between text-[11px] text-ink-subtle">
						<span class="font-semibold uppercase tracking-wide">Billete de $100.000</span>
						<span class="num">1 cuadro = $1.000</span>
					</div>
					<svg
						viewBox={`0 0 ${GRID_SIZE} ${GRID_SIZE}`}
						class="block h-auto w-full"
						role="group"
						aria-label={etiquetaResumenWaffle}
					>
						{#each cuadrosWaffle as cuadro (cuadro.index)}
							{@const activo = destacadoId === null || destacadoId === cuadro.itemId}
							{@const resaltado = destacadoId === cuadro.itemId}
							<rect
								x={cuadro.col * (CELL + GAP)}
								y={cuadro.row * (CELL + GAP)}
								width={CELL}
								height={CELL}
								rx="4"
								fill={cuadro.colorHex}
								fill-opacity={activo ? 1 : 0.22}
								stroke={resaltado ? '#0F172A' : 'none'}
								stroke-width={resaltado ? 1.5 : 0}
								class="cursor-pointer transition-[fill-opacity,stroke-width] duration-150 ease-out focus:outline-none"
								role="button"
								tabindex="-1"
								aria-label={`${cuadro.etiqueta}: ${formatCOP(cuadro.pesosBillete)} de cada $100.000`}
								onmouseenter={() => (rubroHoverId = cuadro.itemId)}
								onmouseleave={() => (rubroHoverId = null)}
								onfocus={() => (rubroFocusId = cuadro.itemId)}
								onblur={() => (rubroFocusId = null)}
								onclick={() => toggleFijarRubro(cuadro.itemId)}
								onkeydown={(e) => manejarKeydownRubro(e, cuadro.itemId)}
							/>
						{/each}
					</svg>
				</div>
				<p class="text-[11px] text-ink-subtle">
					Pasa el cursor o toca un cuadro o rubro para fijar el detalle.
				</p>
			</div>

			<!-- Detalle activo + leyenda interactiva -->
			<div class="space-y-4">
				{#if itemDetalle}
					<div
						aria-live="polite"
						class="rounded-xl border border-border bg-surface px-4 py-3.5"
						style={`border-left: 4px solid ${itemDetalle.colorHex};`}
					>
						<p class="num text-sm font-semibold leading-snug text-ink sm:text-[15px]">
							{fraseDetalleBillete}
						</p>
						<p class="num mt-1 text-xs text-ink-muted">
							{formatPorcentaje(itemDetalle.porcentaje)} del total · {itemDetalle.cuadros} cuadros de $1.000
							{#if modoCasaActivo}
								· Equivale a <strong class="font-semibold text-ink">{formatCOP(itemDetalle.montoCasa)}</strong>
								en tu casa de {ingresoCasaCorto}/mes
							{/if}
						</p>
					</div>
				{/if}

				<ul class="grid gap-1.5 sm:grid-cols-2" aria-label="Leyenda del billete de $100.000">
					{#each items as item (item.id)}
						{@const seleccionado = destacadoId === item.id}
						{@const atenuado = destacadoId !== null && destacadoId !== item.id}
						<li>
							<button
								type="button"
								aria-pressed={rubroFijoId === item.id}
								onmouseenter={() => (rubroHoverId = item.id)}
								onmouseleave={() => (rubroHoverId = null)}
								onfocus={() => (rubroFocusId = item.id)}
								onblur={() => (rubroFocusId = null)}
								onclick={() => toggleFijarRubro(item.id)}
								onkeydown={(e) => manejarKeydownRubro(e, item.id)}
								class={`flex w-full cursor-pointer items-start gap-2.5 rounded-xl border px-3 py-2 text-left transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
									seleccionado
										? 'border-ink/30 bg-surface shadow-xs'
										: 'border-border bg-bg hover:border-ink-subtle hover:bg-surface'
								} ${atenuado ? 'opacity-60' : 'opacity-100'}`}
							>
								<span
									class="mt-1 h-3 w-3 shrink-0 rounded-[3px]"
									style={`background-color: ${item.colorHex};`}
									aria-hidden="true"
								></span>
								<span class="min-w-0 flex-1">
									<span class="flex items-baseline justify-between gap-2 text-xs">
										<span class="truncate font-semibold text-ink">{item.etiqueta}</span>
										<span class="num shrink-0 font-bold text-ink">
											{formatCOP(item.pesosBillete)}
										</span>
									</span>
									<span class="num mt-0.5 block text-[11px] text-ink-subtle">
										{formatPorcentaje(item.porcentaje)} · {item.cuadros} cuadros
										{#if modoCasaActivo}
											· {formatCOP(item.montoCasa)}/mes
										{/if}
									</span>
								</span>
							</button>
						</li>
					{/each}
				</ul>
			</div>
		</div>
	{/if}
</div>
