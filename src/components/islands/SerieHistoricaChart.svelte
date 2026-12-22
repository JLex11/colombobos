<script lang="ts">
	import { untrack } from 'svelte';
	import type { SerieHistorica, PuntoSerieHistorica } from '../../lib/schemas';
	import { formatPorcentaje, formatPP } from '../../lib/format';
	import CifraAnimada from './CifraAnimada.svelte';
	const conSigno = (n: number) => formatPorcentaje(n, { conSigno: true });
	import { etiquetaHito, periodosPresidenciales } from '../../lib/hitos';

	type ModoSerie = 'deuda' | 'variacion';

	interface Props {
		serie: SerieHistorica;
	}

	const { serie }: Props = $props();

	let modo = $state<ModoSerie>('variacion');
	let raiz: HTMLDivElement;
	let destacada = $state('');
	$effect(() => {
		const detalle = raiz.closest<HTMLElement>('#tendencias');
		if (!detalle) return;
		function elegir() {
			modo = 'variacion';
			destacada = detalle?.dataset.serie ?? '';
		}
		elegir();
		detalle.addEventListener('elegir-serie', elegir);
		return () => detalle.removeEventListener('elegir-serie', elegir);
	});
	let indiceActivo = $state(untrack(() => serie.puntos.length - 1));
	let svgEl = $state<SVGSVGElement | null>(null);

	let ancho = $state(920);
	const W = $derived(Math.max(300, ancho || 920));
	const H = $derived(W < 600 ? 232 : 300);
	const PAD_LEFT = $derived(W < 600 ? 38 : 54);
	const PAD_RIGHT = 18;
	const PAD_TOP = 38;
	const PAD_BOTTOM = 46;
	const PLOT_W = $derived(W - PAD_LEFT - PAD_RIGHT);
	const PLOT_H = $derived(H - PAD_TOP - PAD_BOTTOM);

	const puntos = $derived(serie.puntos);
	const total = $derived(puntos.length);

	const puntoActivo = $derived<PuntoSerieHistorica>(
		puntos[Math.min(Math.max(indiceActivo, 0), Math.max(0, total - 1))],
	);

	const bandasGobierno = $derived.by(() => {
		return periodosPresidenciales.map((b) => {
			const x1 = xPorAnio(b.inicio);
			const x2 = xPorAnio(Math.min(b.fin,puntos[total-1].anio));
			return { ...b, x: x1, width: Math.max(0, x2 - x1), cx: (x1 + x2) / 2 };
		});
	});

	function xPorIndice(i: number): number {
		if (total <= 1) return PAD_LEFT;
		return PAD_LEFT + (i / (total - 1)) * PLOT_W;
	}

	function xPorAnio(anio: number): number {
		const minAnio = puntos[0]?.anio ?? 2010;
		const maxAnio = puntos[total - 1]?.anio ?? 2026;
		const span = Math.max(1, maxAnio - minAnio);
		return PAD_LEFT + ((anio - minAnio) / span) * PLOT_W;
	}

	const rangoY = $derived.by(() => {
		if (modo === 'deuda') {
			return { min: 30, max: 66, ticks: [30, 40, 50, 60] };
		}
		return { min: -10, max: 25, ticks: [-10, -5, 0, 5, 10, 15, 20, 25] };
	});

	function yPorValor(v: number): number {
		const { min, max } = rangoY;
		const t = (v - min) / (max - min);
		return PAD_TOP + PLOT_H - t * PLOT_H;
	}

	const pathDeuda = $derived(
		puntos
			.map((p, i) => `${i === 0 ? 'M' : 'L'}${xPorIndice(i).toFixed(1)},${yPorValor(p.deudaPctPib).toFixed(1)}`)
			.join(' '),
	);

	const areaDeuda = $derived(
		total > 0
			? `${pathDeuda} L${xPorIndice(total - 1).toFixed(1)},${(PAD_TOP + PLOT_H).toFixed(1)} L${PAD_LEFT.toFixed(1)},${(PAD_TOP + PLOT_H).toFixed(1)} Z`
			: '',
	);

	const pathNominal = $derived(
		puntos
			.map((p, i) => `${i === 0 ? 'M' : 'L'}${xPorIndice(i).toFixed(1)},${yPorValor(p.variacionNominalPct).toFixed(1)}`)
			.join(' '),
	);

	const pathReal = $derived(
		puntos
			.map((p, i) => `${i === 0 ? 'M' : 'L'}${xPorIndice(i).toFixed(1)},${yPorValor(p.variacionRealPct).toFixed(1)}`)
			.join(' '),
	);

	const areaInflacion = $derived.by(() => {
		if (total === 0) return '';
		const ida = puntos
			.map(
				(p, i) =>
					`${i === 0 ? 'M' : 'L'}${xPorIndice(i).toFixed(1)},${yPorValor(p.variacionNominalPct).toFixed(1)}`,
			)
			.join(' ');
		const vuelta = [...puntos]
			.reverse()
			.map((p, revIdx) => {
				const i = total - 1 - revIdx;
				return `L${xPorIndice(i).toFixed(1)},${yPorValor(p.variacionRealPct).toFixed(1)}`;
			})
			.join(' ');
		return `${ida} ${vuelta} Z`;
	});

	const hitos = $derived(
		puntos
			.map((p, i) => ({ punto: p, index: i, x: xPorIndice(i) }))
			.filter((item) => item.punto.hito && item.index !== total - 1),
	);

	function actualizarIndiceDesdePointer(e: PointerEvent) {
		if (!svgEl || total <= 1) return;
		const rect = svgEl.getBoundingClientRect();
		if (rect.width <= 0) return;
		const xSvg = ((e.clientX - rect.left) / rect.width) * W;
		const t = Math.min(1, Math.max(0, (xSvg - PAD_LEFT) / PLOT_W));
		indiceActivo = Math.round(t * (total - 1));
	}

	const brechaInflacionActiva = $derived(
		Math.round((puntoActivo.variacionNominalPct - puntoActivo.variacionRealPct) * 10) / 10,
	);

	const activoX = $derived(xPorIndice(indiceActivo));
	const activoXPct = $derived((activoX / W) * 100);
	const campo = $derived(modo === 'deuda' ? 'deudaPctPib' :
		destacada === 'inflacionPct' ? 'inflacionPct' :
		destacada === 'variacionNominalPct' ? 'variacionNominalPct' : 'variacionRealPct');
	const valor = $derived(puntoActivo[campo]);
	const activoY = $derived(yPorValor(valor));
	// Reserva espacio para los tramos que pasan bajo el ancho de la etiqueta.
	const vecinos = $derived(Math.ceil(56 * (total - 1) / PLOT_W));
	const alturas = $derived(puntos.slice(Math.max(0, indiceActivo - vecinos), indiceActivo + vecinos + 1)
		.flatMap(p => modo === 'deuda' ? [p.deudaPctPib] :
			[p[campo], p.variacionNominalPct, p.variacionRealPct]).map(yPorValor));
	const debajo = $derived(Math.min(...alturas) - PAD_TOP < 45);
	const etiquetaY = $derived(debajo ? Math.max(...alturas) : Math.min(...alturas));
	const decimales = $derived(indiceActivo === total - 1 ? 2 : 1);
	const leyenda = [
		['variacionNominalPct', 'Anunciado'],
		['variacionRealPct', 'Real'],
		['inflacionPct', 'Inflación'],
	];

	const anterior = $derived(puntos[indiceActivo - 1]);
	const pico = $derived(puntos.reduce((a, b) => a.deudaPctPib >= b.deudaPctPib ? a : b));
</script>

<div id="periodos" class="@container mt-10 grid scroll-mt-6" bind:this={raiz}>
	<div class="flex flex-wrap items-center justify-between gap-4">
		<h3 class="text-xl font-semibold">Por periodo presidencial</h3>
		<div role="group" aria-label="Indicador de la serie histórica" class="segments max-sm:hidden!">
			<button aria-pressed={modo === 'variacion'} onclick={() => { modo = 'variacion'; destacada = ''; }}>Aumento anual</button>
			<button aria-pressed={modo === 'deuda'} onclick={() => modo = 'deuda'}>Deuda (% del PIB)</button>
		</div>
	</div>
	<div class="flex items-center justify-between text-base font-semibold text-accent sm:hidden">
		<select class="min-h-11" aria-label="Indicador de la serie histórica" bind:value={modo} onchange={() => destacada = ''}>
			<option value="variacion">Aumento anual</option>
			<option value="deuda">Deuda (% del PIB)</option>
		</select>
		<select class="min-h-11 num" aria-label="Año de la serie" bind:value={indiceActivo}>
			{#each puntos as punto, i}
				<option value={i}>{punto.anio}</option>
			{/each}
		</select>
	</div>

	<div class="mt-3 text-sm text-ink-muted max-sm:order-1 sm:min-h-24" aria-live="polite" aria-atomic="true">
		<div class="flex flex-wrap items-baseline justify-between gap-x-3">
			<strong class="text-ink">{puntoActivo.anio} · {puntoActivo.gobierno.split(' (')[0].replace(' ' + puntoActivo.anio, '')}</strong>
			{#if indiceActivo === total - 1}
				<span class="hallazgo text-warn">Cierre anual</span>
			{:else if puntoActivo.hito}
				<span class="hallazgo text-warn">{puntoActivo.hito}</span>
			{/if}
		</div>
		<dl class="mt-2 grid grid-cols-3 gap-2 max-sm:[&>div:nth-child(2)]:text-center max-sm:[&>div:last-child]:text-right sm:max-w-md sm:gap-12 max-[360px]:text-xs">
			{#if modo === 'variacion'}
				<div><dt>Anunciado</dt><dd><CifraAnimada valor={puntoActivo.variacionNominalPct} formato={conSigno} /></dd></div>
				<div><dt>Real</dt><dd class={puntoActivo.variacionRealPct < 0 ? 'text-alert' : 'text-accent'}><CifraAnimada valor={puntoActivo.variacionRealPct} formato={conSigno} /></dd></div>
			{:else}
				<div><dt>Deuda / PIB</dt><dd class="text-accent"><CifraAnimada valor={puntoActivo.deudaPctPib} formato={formatPorcentaje} /></dd></div>
				<div><dt>Pico en {pico.anio}</dt><dd>{formatPorcentaje(pico.deudaPctPib)}</dd></div>
			{/if}
			<div><dt>Inflación</dt><dd class="text-warn"><CifraAnimada valor={puntoActivo.inflacionPct} formato={n => formatPorcentaje(n, {decimales})} /></dd></div>
		</dl>
	</div>

	<!-- Gráfica SVG con tooltip interactivo -->
	<div class="relative mt-2 min-w-0 sm:mt-5">
		<div class="relative" bind:clientWidth={ancho}>
			<svg
				bind:this={svgEl}
				viewBox={`0 0 ${W} ${H}`}
				role="group"
				aria-label={modo === 'deuda'
					? 'Gráfica de deuda pública como porcentaje del PIB desde 2010 por gobierno'
					: 'Aumento anunciado y aumento real desde 2010'}
				onpointerdown={actualizarIndiceDesdePointer}
				onpointermove={(e) => {
					if (e.buttons === 1 || e.pointerType === 'touch') {
						actualizarIndiceDesdePointer(e);
					}
				}}
				class="h-auto w-full touch-pan-y select-none"
			>
				<!-- Bandas por periodo presidencial -->
				{#each bandasGobierno as b, i (b.etiqueta)}
					{const activo = $derived(puntoActivo.anio >= b.inicio && puntoActivo.anio < b.fin)}
					<rect
						class="transition-colors"
						x={b.x}
						y={PAD_TOP}
						width={b.width}
						height={PLOT_H}
						fill={activo ? '#DBEAFE' : i % 2 ? '#EFF4FB' : '#FFFFFF'}
					/>
					<line
						x1={b.x}
						y1={PAD_TOP}
						x2={b.x}
						y2={PAD_TOP + PLOT_H}
						stroke="#E4E4E7"
						stroke-width="1"
					/>
					<text
						x={b.cx}
						y={PAD_TOP - 21}
						text-anchor="middle"
						fill={activo ? '#1D4ED8' : '#334155'}
						font-size={W < 420 ? 11 : 13}
						font-weight="600"
					>
						{b.etiqueta}
					</text>
					<text
						x={b.cx}
						y={PAD_TOP - 6}
						text-anchor="middle"
						fill="#64748B"
						font-size={W < 420 ? 10 : 11}
						class="num"
					>
						{b.inicio}–{b.fin}
					</text>
				{/each}
				<line
					x1={PAD_LEFT + PLOT_W}
					y1={PAD_TOP}
					x2={PAD_LEFT + PLOT_W}
					y2={PAD_TOP + PLOT_H}
					stroke="#E4E4E7"
					stroke-width="1"
				/>

				<!-- Grilla horizontal Y -->
				{#each rangoY.ticks as tick (tick)}
					{const y = $derived(yPorValor(tick))}
					<line
						x1={PAD_LEFT}
						x2={PAD_LEFT + PLOT_W}
						y1={y}
						y2={y}
						stroke={tick === 0 && modo === 'variacion' ? '#94A3B8' : '#E4E4E7'}
						stroke-width={tick === 0 && modo === 'variacion' ? 1.2 : 1}
						stroke-dasharray={tick === 0 && modo === 'variacion' ? '4 3' : undefined}
					/>
					<text
						x={PAD_LEFT - 10}
						y={y + 3.5}
						text-anchor="end"
						fill="#64748B"
						font-size="10.5"
						style="font-variant-numeric: tabular-nums;"
					>
						{tick}%
					</text>
				{/each}

				<!-- Líneas de hitos -->
				{#each hitos as h (h.punto.anio)}
					<line
						x1={h.x}
						x2={h.x}
						y1={PAD_TOP}
						y2={PAD_TOP + PLOT_H}
						stroke="#B45309"
						stroke-opacity="0.35"
						stroke-width="1"
						stroke-dasharray="3 3"
					/>
				{/each}

				<!-- Series -->
				{#key modo}
					{#if modo === 'deuda'}
						<path d={areaDeuda} fill="#1D4ED8" fill-opacity="0.09" class="anim-fade-in" />
						<path
							d={pathDeuda}
							pathLength="1"
							fill="none"
							stroke="#1D4ED8"
							stroke-width="2.5"
							stroke-linecap="round"
							stroke-linejoin="round"
							class="anim-line-draw"
						/>
						{#each hitos as h (h.punto.anio)}
							<circle
								cx={h.x}
								cy={yPorValor(h.punto.deudaPctPib)}
								r="4"
								fill="#B45309"
								stroke="#FFFFFF"
								stroke-width="1.5"
								class="anim-dot-pop"
								style="--dot-delay: 260ms;"
							/>
						{/each}
					{:else}
						{#if destacada === 'inflacionPct'}
							<polyline points={puntos.map((p, i) => xPorIndice(i) + ',' + yPorValor(p.inflacionPct)).join(' ')}
								fill="none" stroke="#b45309" stroke-width="3" stroke-linejoin="round" />
						{:else}
							<path d={areaInflacion} fill="#B45309" fill-opacity="0.14" class="anim-fade-in" style="--fade-delay: 120ms;" />
						{/if}
						<path
							d={pathNominal}
							style:opacity={destacada && destacada !== 'variacionNominalPct' ? .3 : 1}
							fill="none"
							stroke="#64748B"
							stroke-width="2"
							stroke-dasharray="5 4"
							stroke-linecap="round"
							stroke-linejoin="round"
						/>
						<path
							d={pathReal}
							style:opacity={destacada && destacada !== 'variacionRealPct' ? .3 : 1}
							pathLength="1"
							fill="none"
							stroke="#1D4ED8"
							stroke-width="2.5"
							stroke-linecap="round"
							stroke-linejoin="round"
							class="anim-line-draw"
							style="--line-delay: 80ms;"
						/>
					{/if}
				{/key}

				<!-- Crosshair vertical del año activo (transform fluido GPU) -->
				<line
					x1="0"
					x2="0"
					y1={PAD_TOP}
					y2={PAD_TOP + PLOT_H}
					stroke="#1D4ED8"
					stroke-width="1.5"
					stroke-dasharray="4 3"
					style={`transform: translateX(${activoX}px); transition: transform var(--duration-fast) var(--ease-smooth-out);`}
				/>

				{#if modo === 'deuda'}
					<circle
						cx="0"
						cy="0"
						r="6"
						fill="#FFFFFF"
						stroke="#1D4ED8"
						stroke-width="2.5"
						style={`transform: translate(${activoX}px, ${yPorValor(puntoActivo.deudaPctPib)}px); transition: transform var(--duration-fast) var(--ease-smooth-out);`}
					/>
				{:else if destacada === 'inflacionPct'}
					<circle cx={activoX} cy={activoY} r="6" fill="white" stroke="#b45309" stroke-width="2.5" />
				{:else}
					<circle
						cx="0"
						cy="0"
						r="5"
						fill="#FFFFFF"
						stroke="#64748B"
						stroke-width="2"
						style={`transform: translate(${activoX}px, ${yPorValor(puntoActivo.variacionNominalPct)}px); transition: transform var(--duration-fast) var(--ease-smooth-out);`}
					/>
					<circle
						cx="0"
						cy="0"
						r="6"
						fill="#FFFFFF"
						stroke="#1D4ED8"
						stroke-width="2.5"
						style={`transform: translate(${activoX}px, ${yPorValor(puntoActivo.variacionRealPct)}px); transition: transform var(--duration-fast) var(--ease-smooth-out);`}
					/>
				{/if}

				<!-- Etiquetas eje X -->
				{#each puntos as p, i (p.anio)}
					{#if (i % (W < 600 ? 4 : 2) === 0 && i < total - 2) || i === total - 1}
						<text
							x={xPorIndice(i)}
							y={H - 20}
							text-anchor="middle"
							fill={i === indiceActivo ? '#1D4ED8' : '#64748B'}
							font-size="10.5"
							font-weight={i === indiceActivo ? '700' : '400'}
							style="font-variant-numeric: tabular-nums;"
						>
							{p.anio}
						</text>
					{/if}
				{/each}

				<!-- Zonas interactivas accesibles para hover / click / teclado -->
				{#each puntos as p, i (p.anio)}
					{const paso = $derived(PLOT_W / Math.max(1, total - 1))}
					<rect
						x={xPorIndice(i) - paso / 2}
						y={PAD_TOP}
						width={paso}
						height={PLOT_H + 26}
						fill="transparent"
						role="button"
						tabindex={i === indiceActivo ? 0 : -1}
						aria-pressed={i === indiceActivo}
						aria-label={`Ver datos del año ${p.anio}, ${p.gobierno}`}
						onmouseenter={() => (indiceActivo = i)}
						onfocus={() => (indiceActivo = i)}
						onclick={() => (indiceActivo = i)}
						onkeydown={(e) => {
							if (e.key === 'Enter' || e.key === ' ') {
								e.preventDefault();
								indiceActivo = i;
							} else if (e.key === 'ArrowRight') {
								e.preventDefault();
								(e.currentTarget.nextElementSibling as SVGRectElement | null)?.focus();
							} else if (e.key === 'ArrowLeft') {
								e.preventDefault();
								if (i > 0) (e.currentTarget.previousElementSibling as SVGRectElement)?.focus();
							}
						}}
						class="cursor-pointer"
					/>
				{/each}
			</svg>
			<span class={['etiqueta num', { debajo }]} aria-hidden="true"
				style:left={'clamp(4rem, ' + activoXPct + '%, 100% - 4rem)'}
				style:top={(etiquetaY / H) * 100 + '%'}>
				{puntoActivo.anio} · {formatPorcentaje(valor, {decimales: campo === 'inflacionPct' ? decimales : 1})}
			</span>
		</div>
	</div>

	{#if modo === 'variacion'}
		<div role="group" aria-label="Destacar una serie" class="opciones -mt-3 justify-between gap-x-1! text-sm max-[360px]:text-xs sm:justify-center sm:gap-x-8!">
			{#each leyenda as opcion}
				<button aria-pressed={destacada === opcion[0]} onclick={() => destacada = destacada === opcion[0] ? '' : opcion[0]}>
					<span class="muestra" aria-hidden="true"></span>{opcion[1]}
				</button>
			{/each}
		</div>
	{:else}
		<div class="-mt-3 flex min-h-11 items-center justify-center gap-6 text-sm text-ink-muted">
			<span class="flex items-center"><span class="muestra" aria-hidden="true"></span>Deuda / PIB</span>
			<span class="flex items-center gap-1.5"><span class="size-2 rounded-full bg-warn" aria-hidden="true"></span>Hitos</span>
		</div>
	{/if}

	<p class="order-2 mt-2 text-sm text-ink-muted @max-[59rem]:min-h-[2lh] @max-[31rem]:min-h-[3lh] @max-[21rem]:min-h-[4lh]">
		{#if modo === 'variacion'}
			{#if destacada === 'inflacionPct'}
				La línea ámbar muestra la inflación anual.
			{:else}
				La franja ámbar separa el aumento anunciado del real.
			{/if}
			En {puntoActivo.anio} la diferencia entre ambos aumentos fue de
			<strong class="hallazgo">{formatPP(brechaInflacionActiva, {conSigno:false, completo:true})}</strong>.
		{:else if anterior}
			La deuda pasó de {formatPorcentaje(anterior.deudaPctPib)} en {anterior.anio} a <strong class="dato">{formatPorcentaje(puntoActivo.deudaPctPib)}</strong> del PIB en {puntoActivo.anio}.
		{:else}
			La serie de deuda empieza en {puntoActivo.anio}.
		{/if}
	</p>

	<div
		role="group"
		aria-label="Saltar a hito histórico"
		class="segments order-3 mt-4 items-center max-sm:grid! max-sm:grid-cols-2 max-sm:text-sm"
	>
		<span class="col-span-2 text-sm text-ink-muted">Momentos clave</span>
		{#each puntos as punto, i (punto.anio)}
			{#if punto.hito || i === total - 1}
				<button type="button" aria-pressed={indiceActivo === i} onclick={() => (indiceActivo = i)} class="num">
					{punto.anio} {i === total - 1 ? 'Cierre' : etiquetaHito(punto.hito ?? '')}
				</button>
			{/if}
		{/each}
	</div>
</div>

<style>
	path { transition: opacity var(--duration-quick); }
	@media (prefers-reduced-motion: no-preference) {
		.etiqueta { animation: cc-fade-in var(--duration-quick) ease-out; }
	}
	dd { font: 600 clamp(1.125rem, 3vw, 1.375rem)/1.3 var(--font-display); font-variant-numeric: tabular-nums; }
	dd:not([class]) { color: var(--color-ink); }
	.muestra { width: 1rem; margin-right: .35rem; border-top: 3px solid var(--color-accent); }
	button:first-child .muestra { border-top: 2px dashed #64748b; }
	button:last-child .muestra { height: .6rem; background: #b4530924; border: 1px solid #b4530999; }
	button:last-child[aria-pressed=true] .muestra { height: 0; border: 0; border-top: 3px solid var(--color-warn); }
	.etiqueta {
		display: none;
		position: absolute;
		pointer-events: none;
		translate: -50% calc(-100% - 12px);
		white-space: nowrap;
		padding: .25rem .55rem;
		font-size: .8125rem;
		font-weight: 600;
		border-radius: .5rem;
		background: rgb(255 255 255 / 78%);
		backdrop-filter: blur(8px);
		border: 1px solid rgb(255 255 255 / 85%);
		box-shadow: 0 2px 10px #0f172a18;
	}
	.debajo { translate: -50% 12px; }
	@media (width >= 40rem) {
		svg:has(rect[role=button]:focus-visible) + .etiqueta { display: block; }
	}
	@media (width >= 40rem) and (hover: hover) {
		svg:has(rect[role=button]:hover) + .etiqueta { display: block; }
	}
</style>
