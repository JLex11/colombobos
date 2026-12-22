<script lang="ts">
	import type { FlujoGastoItem } from '../../lib/schemas';
	import { formatBillones, formatCOP, formatPorcentaje } from '../../lib/format';
	import { crearNumeroAnimado } from '../../lib/tween.svelte';

	interface Props {
		porSector: FlujoGastoItem[];
		poblacion: number | null;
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

	const { poblacion, porSector, porOrigen, totalBillones }: Props = $props();

	let vista = $state<'sector' | 'origen'>('sector');
	let modoCasaActivo = $state(true);
	let ingresoCasa = $state(4_000_000);
	const ingresoCasaAnim = crearNumeroAnimado(() => ingresoCasa, 340, () => modoCasaActivo);

	let rubroHoverId = $state<string | null>(null);
	let rubroFocusId = $state<string | null>(null);
	let rubroFijoId = $state<string | null>(null);

	const colores = ['#244BE8','#047857','#CC620D','#102052','#9356BC','#BC343B','#2286B6','#8798B4'];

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

	const rawItems = $derived(vista === 'sector' ? porSector : porOrigen);

	const items = $derived.by<ItemConCuadros[]>(() => {
		const cuadros = distribuirCienCuadros(rawItems);
		return rawItems.map((item, idx) => ({
			...item,
			cuadros: cuadros[idx] ?? 0,
			pesosBillete: Math.round(item.porcentaje * 1000),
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

	const destacadoId = $derived(rubroHoverId ?? rubroFocusId ?? rubroFijoId);
	const itemDetalle = $derived(
		items.find((i) => i.id === (destacadoId ?? items[0]?.id)) ?? null,
	);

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
		rubroHoverId = rubroFocusId = null;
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

<div class="@container space-y-5">
	<div>
		<div role="group" aria-label="Flujo" class="opciones">
			<button aria-pressed={vista === 'sector'} onclick={() => cambiarVista('sector')}>Destinos</button>
			<button aria-pressed={vista === 'origen'} onclick={() => cambiarVista('origen')}>Fuentes</button>
		</div>
	</div>
	<div class="grid gap-3">
			<!-- Cuadrícula 10×10: cada cuadro vale $1.000 -->
			<div class="flex flex-col items-center gap-2.5">
				<div class="w-full max-w-[236px]">
					<div class="mb-2 flex items-center justify-between text-[11px] text-ink-subtle">
						<span class="font-semibold uppercase tracking-wide">Billete de $100.000</span>
						<span class="num">1 cuadro ≈ $1.000</span>
					</div>
					<svg
						viewBox={`0 0 ${GRID_SIZE} ${GRID_SIZE}`}
						class="block h-auto w-full"
						role="group"
						aria-label={etiquetaResumenWaffle}
					>
						{#each cuadrosWaffle as cuadro (cuadro.index)}
							{const activo = $derived(destacadoId === null || destacadoId === cuadro.itemId)}
							{const resaltado = $derived(destacadoId === cuadro.itemId)}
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
					Toca un cuadro o un nombre para ver su parte.
				</p>
			</div>

			<!-- Detalle activo + leyenda interactiva -->
			<div class="space-y-4">
				{#if itemDetalle}
					<div
						aria-live="polite"
						class="py-2 pl-4"
						style={`border-left: 4px solid ${itemDetalle.colorHex};`}
					>
						<p class="num text-sm font-semibold leading-snug text-ink sm:text-[15px] @max-[34rem]:min-h-[2lh] @max-[20rem]:min-h-[3lh]">
							{fraseDetalleBillete}
						</p>
						<p class="num mt-1 text-xs text-ink-muted {modoCasaActivo ? '@max-[42rem]:min-h-[2lh] @max-[22rem]:min-h-[3lh]' : ''}">
							{formatPorcentaje(itemDetalle.porcentaje)} del total · {itemDetalle.cuadros} de 100 cuadros
							{#if modoCasaActivo}
								· Equivale a <strong class="font-semibold text-ink">{formatCOP(itemDetalle.montoCasa)}</strong>
								con un ingreso de {formatCOP(ingresoCasa)} al mes
							{/if}
						</p>
					</div>
				{/if}

				<ul class="grid gap-x-4 @min-[23rem]:grid-cols-2" aria-label="Leyenda del billete de $100.000">
					{#each items as item (item.id)}
						{const seleccionado = $derived(destacadoId === item.id)}
						{const atenuado = $derived(destacadoId !== null && destacadoId !== item.id)}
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
								class={`flex w-full cursor-pointer items-center gap-2 min-h-11 py-1 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
									seleccionado
										? 'underline underline-offset-4'
										: 'hover:text-accent'
								} ${atenuado ? 'opacity-60' : 'opacity-100'}`}
							>
								<span
									class="h-3 w-3 shrink-0 rounded-[3px]"
									style={`background-color: ${item.colorHex};`}
									aria-hidden="true"
								></span>
								<span class="min-w-0 flex-1">
									<span class="flex items-baseline justify-between gap-2 text-xs">
										<span class="font-semibold text-ink">{item.etiqueta}</span>
										<span class="num shrink-0 font-bold text-ink">
											{formatCOP(item.pesosBillete)}
										</span>
									</span>
									</span>
							</button>
						</li>
					{/each}
				</ul>
			</div>
		</div>
	<details class="text-sm text-ink-muted">
		<summary class="vinculo py-2">¿Cómo se reparte el billete?</summary>
		<p>Los cuadros se redondean para sumar 100. Calculamos los pesos con la proporción completa de cada rubro sobre {formatBillones(totalBillones)}.</p>
		{#if poblacion}<p>Dividido entre {poblacion.toLocaleString('es-CO')} habitantes, el presupuesto equivale a {formatCOP(totalBillones * 1e12 / poblacion)} por persona. Es un promedio. <a class="underline" href="https://www.dane.gov.co/index.php/estadisticas-por-tema/demografia-y-poblacion/proyecciones-de-poblacion">DANE ↗</a></p>{/if}
	</details>
</div>
