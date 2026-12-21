<script lang="ts">
	import type { SerieHistorica, PuntoSerieHistorica } from '../../lib/schemas';
	import { formatPorcentaje, formatPP } from '../../lib/format';

	type ModoSerie = 'deuda' | 'variacion';

	interface Props {
		serie: SerieHistorica;
	}

	const { serie } = $props();

	let modo = $state<ModoSerie>('deuda');
	let indiceActivo = $state(10); // 2020 · Pandemia COVID-19

	const W = 920;
	const H = 300;
	const PAD_LEFT = 54;
	const PAD_RIGHT = 28;
	const PAD_TOP = 38;
	const PAD_BOTTOM = 46;
	const PLOT_W = W - PAD_LEFT - PAD_RIGHT;
	const PLOT_H = H - PAD_TOP - PAD_BOTTOM;

	const puntos = $derived(serie.puntos);
	const total = $derived(puntos.length);

	const puntoActivo = $derived<PuntoSerieHistorica>(
		puntos[Math.min(Math.max(indiceActivo, 0), Math.max(0, total - 1))],
	);

	const bandasGobierno = $derived.by(() => {
		const definicion = [
			{ inicio: 2010, fin: 2014, etiqueta: 'Santos I', rango: '2010–2014', fill: '#FFFFFF' },
			{ inicio: 2014, fin: 2018, etiqueta: 'Santos II', rango: '2014–2018', fill: '#F8FAFC' },
			{ inicio: 2018, fin: 2022, etiqueta: 'Duque', rango: '2018–2022', fill: '#FFFFFF' },
			{ inicio: 2022, fin: 2026, etiqueta: 'Petro', rango: '2022–2026', fill: '#F8FAFC' },
		];
		return definicion.map((b) => {
			const x1 = xPorAnio(b.inicio);
			const x2 = xPorAnio(b.fin);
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
		return { min: -5, max: 20, ticks: [-5, 0, 5, 10, 15, 20] };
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

	const hitos = $derived(
		puntos
			.map((p, i) => ({ punto: p, index: i, x: xPorIndice(i) }))
			.filter((item) => item.punto.hito && item.punto.anio !== 2026),
	);

	const activoX = $derived(xPorIndice(indiceActivo));
	const activoXPct = $derived((activoX / W) * 100);
	const tooltipEnIzquierda = $derived(activoXPct > 58);

	const deuda2022 = $derived(puntos.find((p) => p.anio === 2022)?.deudaPctPib ?? 54.2);
	const deuda2026 = $derived(puntos.find((p) => p.anio === 2026)?.deudaPctPib ?? 58.4);
	const delta2022_2026 = $derived(Math.round((deuda2026 - deuda2022) * 10) / 10);
	const punto2026 = $derived(puntos.find((p) => p.anio === 2026) ?? puntoActivo);
</script>

<div class="rounded-2xl border border-border bg-bg p-5 sm:p-7">
	<!-- Header y toggle de serie -->
	<div class="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
		<div class="space-y-1">
			<h2 class="font-display text-xl font-semibold text-ink sm:text-2xl">
				Serie histórica 2010–2026
			</h2>
			<p class="text-sm text-ink-muted">
				Cuatro gobiernos en la misma regla para evitar recortar el calendario a conveniencia.
			</p>
		</div>

		<div
			role="tablist"
			aria-label="Indicador de la serie histórica"
			class="inline-flex rounded-lg border border-border bg-surface p-1"
		>
			<button
				type="button"
				role="tab"
				aria-selected={modo === 'deuda'}
				onclick={() => (modo = 'deuda')}
				class={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
					modo === 'deuda'
						? 'bg-bg text-accent shadow-sm ring-1 ring-border'
						: 'text-ink-muted hover:text-ink'
				}`}
			>
				Deuda (% del PIB)
			</button>
			<button
				type="button"
				role="tab"
				aria-selected={modo === 'variacion'}
				onclick={() => (modo = 'variacion')}
				class={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
					modo === 'variacion'
						? 'bg-bg text-accent shadow-sm ring-1 ring-border'
						: 'text-ink-muted hover:text-ink'
				}`}
			>
				Sin inflación vs. A plata de hoy
			</button>
		</div>
	</div>

	<!-- Franja de lectura rápida -->
	<div class="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface px-4 py-2.5 text-xs">
		{#if modo === 'deuda'}
			<div class="flex flex-wrap items-center gap-x-4 gap-y-1">
				<span class="text-ink-muted">
					2022 → 2026:
					<strong class="num font-semibold text-warn">{formatPP(delta2022_2026)}</strong>
					<span class="num text-ink-subtle">({formatPorcentaje(deuda2022)} → {formatPorcentaje(deuda2026)})</span>
				</span>
				<span class="text-ink-muted">
					Pico 2020: <strong class="num font-semibold text-ink">61,4%</strong>
					<span class="text-ink-subtle">(Pandemia COVID-19)</span>
				</span>
			</div>
			<div class="flex items-center gap-3 text-ink-subtle">
				<span class="inline-flex items-center gap-1.5">
					<span class="h-0.5 w-3 bg-accent"></span>Deuda/PIB
				</span>
				<span class="inline-flex items-center gap-1.5">
					<span class="h-2 w-2 rounded-full bg-warn"></span>Hito
				</span>
			</div>
		{:else}
			<div class="flex flex-wrap items-center gap-x-4 gap-y-1">
				<span class="text-ink-muted">
					2026: <strong class="num font-semibold text-ink">{formatPorcentaje(punto2026.variacionNominalPct, { conSigno: true })}</strong> sin inflación
					vs. <strong class="num font-semibold text-accent">{formatPorcentaje(punto2026.variacionRealPct, { conSigno: true })}</strong> a plata de hoy
				</span>
			</div>
			<div class="flex items-center gap-3 text-ink-subtle">
				<span class="inline-flex items-center gap-1.5">
					<span class="h-0.5 w-3 border-t-2 border-dashed border-ink-subtle"></span>Sin inflación
				</span>
				<span class="inline-flex items-center gap-1.5">
					<span class="h-0.5 w-3 bg-accent"></span>A plata de hoy
				</span>
			</div>
		{/if}
	</div>

	<!-- Gráfica SVG con tooltip interactivo -->
	<div class="relative mt-4 overflow-x-auto">
		<div class="relative min-w-[620px]">
			<svg
				viewBox={`0 0 ${W} ${H}`}
				role="img"
				aria-label={modo === 'deuda'
					? 'Gráfica de deuda pública como porcentaje del PIB entre 2010 y 2026 por gobierno'
					: 'Gráfica comparando variación nominal sin inflación y variación real a plata de hoy entre 2010 y 2026'}
				class="h-auto w-full select-none"
			>
				<!-- Bandas por periodo presidencial -->
				{#each bandasGobierno as b (b.etiqueta)}
					<rect
						x={b.x}
						y={PAD_TOP}
						width={b.width}
						height={PLOT_H}
						fill={b.fill}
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
						y={PAD_TOP - 18}
						text-anchor="middle"
						fill="#475569"
						font-size="11"
						font-weight="600"
					>
						{b.etiqueta}
					</text>
					<text
						x={b.cx}
						y={PAD_TOP - 6}
						text-anchor="middle"
						fill="#64748B"
						font-size="9.5"
						class="num"
					>
						{b.rango}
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
					{@const y = yPorValor(tick)}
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
				{#if modo === 'deuda'}
					<path d={areaDeuda} fill="#1D4ED8" fill-opacity="0.09" />
					<path
						d={pathDeuda}
						fill="none"
						stroke="#1D4ED8"
						stroke-width="2.5"
						stroke-linecap="round"
						stroke-linejoin="round"
					/>
					{#each hitos as h (h.punto.anio)}
						<circle
							cx={h.x}
							cy={yPorValor(h.punto.deudaPctPib)}
							r="4"
							fill="#B45309"
							stroke="#FFFFFF"
							stroke-width="1.5"
						/>
					{/each}
				{:else}
					<path
						d={pathNominal}
						fill="none"
						stroke="#64748B"
						stroke-width="2"
						stroke-dasharray="5 4"
						stroke-linecap="round"
						stroke-linejoin="round"
					/>
					<path
						d={pathReal}
						fill="none"
						stroke="#1D4ED8"
						stroke-width="2.5"
						stroke-linecap="round"
						stroke-linejoin="round"
					/>
				{/if}

				<!-- Crosshair vertical del año activo -->
				<line
					x1={activoX}
					x2={activoX}
					y1={PAD_TOP}
					y2={PAD_TOP + PLOT_H}
					stroke="#1D4ED8"
					stroke-width="1.5"
					stroke-dasharray="4 3"
				/>

				{#if modo === 'deuda'}
					<circle
						cx={activoX}
						cy={yPorValor(puntoActivo.deudaPctPib)}
						r="6"
						fill="#FFFFFF"
						stroke="#1D4ED8"
						stroke-width="2.5"
					/>
				{:else}
					<circle
						cx={activoX}
						cy={yPorValor(puntoActivo.variacionNominalPct)}
						r="5"
						fill="#FFFFFF"
						stroke="#64748B"
						stroke-width="2"
					/>
					<circle
						cx={activoX}
						cy={yPorValor(puntoActivo.variacionRealPct)}
						r="6"
						fill="#FFFFFF"
						stroke="#1D4ED8"
						stroke-width="2.5"
					/>
				{/if}

				<!-- Etiquetas eje X -->
				{#each puntos as p, i (p.anio)}
					{#if p.anio % 2 === 0 || p.anio === 2026}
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
					{@const paso = PLOT_W / Math.max(1, total - 1)}
					<rect
						x={xPorIndice(i) - paso / 2}
						y={PAD_TOP}
						width={paso}
						height={PLOT_H + 26}
						fill="transparent"
						role="button"
						tabindex="0"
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
								indiceActivo = Math.min(total - 1, i + 1);
							} else if (e.key === 'ArrowLeft') {
								e.preventDefault();
								indiceActivo = Math.max(0, i - 1);
							}
						}}
						class="cursor-pointer focus:outline-none"
					/>
				{/each}
			</svg>

			<!-- Tooltip flotante HTML -->
			<div
				class="pointer-events-none absolute top-12 z-10 w-56 rounded-xl border border-border bg-bg p-3 shadow-lg shadow-slate-900/5 transition-all duration-150"
				style={tooltipEnIzquierda
					? `left: calc(${activoXPct.toFixed(1)}% - 15rem);`
					: `left: calc(${activoXPct.toFixed(1)}% + 0.85rem);`}
			>
				<div class="flex items-start justify-between gap-2">
					<span class="num font-display text-sm font-bold text-ink">{puntoActivo.anio}</span>
					{#if puntoActivo.hito}
						<span class="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-warn">
							{puntoActivo.hito}
						</span>
					{/if}
				</div>
				<p class="mt-0.5 text-[11px] font-medium text-ink-subtle">{puntoActivo.gobierno}</p>

				{#if modo === 'deuda'}
					<div class="mt-2 space-y-1 border-t border-border pt-2 text-xs">
						<div class="flex items-center justify-between">
							<span class="text-ink-muted">Deuda / PIB</span>
							<span class="num font-bold text-accent">{formatPorcentaje(puntoActivo.deudaPctPib)}</span>
						</div>
						<div class="flex items-center justify-between">
							<span class="text-ink-muted">Inflación (IPC)</span>
							<span class="num font-medium text-ink">{formatPorcentaje(puntoActivo.inflacionPct, { decimales: puntoActivo.anio === 2026 ? 2 : 1 })}</span>
						</div>
					</div>
				{:else}
					<div class="mt-2 space-y-1 border-t border-border pt-2 text-xs">
						<div class="flex items-center justify-between">
							<span class="text-ink-muted">Sin inflación</span>
							<span class="num font-semibold text-ink">{formatPorcentaje(puntoActivo.variacionNominalPct, { conSigno: true })}</span>
						</div>
						<div class="flex items-center justify-between">
							<span class="text-ink-muted">A plata de hoy</span>
							<span class={`num font-bold ${puntoActivo.variacionRealPct < 0 ? 'text-alert' : 'text-accent'}`}>
								{formatPorcentaje(puntoActivo.variacionRealPct, { conSigno: true })}
							</span>
						</div>
						<div class="flex items-center justify-between">
							<span class="text-ink-muted">Inflación (IPC)</span>
							<span class="num font-medium text-warn">{formatPorcentaje(puntoActivo.inflacionPct, { decimales: puntoActivo.anio === 2026 ? 2 : 1 })}</span>
						</div>
					</div>
				{/if}
			</div>
		</div>
	</div>

	<!-- Hint interactivo para móvil/teclado -->
	<p class="mt-2 text-[11px] text-ink-subtle">
		Pasa el cursor, toca cualquier año o usa las flechas del teclado para mover la línea guía entre 2010 y 2026.
		Hitos clave: <strong class="font-medium text-ink-muted">2015</strong> Choque petrolero ·
		<strong class="font-medium text-ink-muted">2020</strong> Pandemia COVID-19 ·
		<strong class="font-medium text-ink-muted">2023</strong> Alza tasas de interés.
	</p>
</div>
