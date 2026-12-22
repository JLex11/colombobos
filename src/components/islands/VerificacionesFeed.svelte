<script lang="ts">
	import { untrack } from 'svelte';
	import { formatFechaCorte, formatPorcentaje } from '../../lib/format';
	import type { TemaVerificacion, TipoCalculoVerificacion } from '../../lib/schemas';
	import type { LenteSugerida, VerificacionCalculada } from '../../lib/verificaciones';

	interface Props {
		verificaciones: VerificacionCalculada[];
	}

	interface PayloadCargarVerificacion {
		titulo: string;
		nominalPct: number;
		inflacionPct: number;
		lente: LenteSugerida;
	}

	type FiltroTema = 'todos' | TemaVerificacion;

	const { verificaciones }: Props = $props();

	const filtros: { id: FiltroTema; etiqueta: string }[] = [
		{ id: 'todos', etiqueta: 'Todos' },
		{ id: 'presupuesto', etiqueta: 'Presupuesto' },
		{ id: 'ejecucion', etiqueta: 'Ejecución' },
		{ id: 'deuda', etiqueta: 'Deuda' },
		{ id: 'impuestos', etiqueta: 'Impuestos' },
		{ id: 'regiones', etiqueta: 'Regiones' },
	];

	let temaActivo = $state<FiltroTema>('todos');
	let todas = $state(false);
	let items = $state<VerificacionCalculada[]>(untrack(() => verificaciones));
	let origenDatos = $state<'snapshot' | 'kv'>('snapshot');

	$effect(() => {
		if (typeof window === 'undefined' || typeof fetch === 'undefined') return;
		const controller = new AbortController();

		fetch('/api/verificaciones', { signal: controller.signal })
			.then((res) => (res.ok ? res.json() : null))
			.then((payload: { source?: string; items?: VerificacionCalculada[] } | null) => {
				if (payload?.source === 'kv' && Array.isArray(payload.items) && payload.items.length > 0) {
					items = payload.items;
					origenDatos = 'kv';
				}
			})
			.catch(() => {
				// Silencioso: conserva el snapshot SSG inicial.
			});

		return () => {
			controller.abort();
		};
	});

	const conteoPorTema = $derived.by(() => {
		const counts: Record<FiltroTema, number> = {
			todos: items.length,
			presupuesto: 0,
			ejecucion: 0,
			deuda: 0,
			impuestos: 0,
			regiones: 0,
		};
		for (const item of items) {
			counts[item.tema] += 1;
		}
		return counts;
	});

	const verificacionesFiltradas = $derived(
		temaActivo === 'todos'
			? items
			: items.filter((item) => item.tema === temaActivo),
	);

	function formatearFechaDiaMes(iso: string): string {
		const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso.trim());
		if (!match) return formatFechaCorte(iso);
		const dia = Number(match[3]);
		const base = formatFechaCorte(iso);
		return `${dia} ${base}`;
	}

	function clasesEtiqueta(tipo: TipoCalculoVerificacion): string {
		if (tipo === 'ejecucion') return 'text-ok';
		if (tipo === 'pib') return 'text-ink';
		return 'text-warn';
	}

	function posicionEscalaPib(valor: number, min: number, max: number): number {
		const rango = max - min;
		if (rango <= 0) return 50;
		return Math.min(96, Math.max(4, Math.round(((valor - min) / rango) * 100)));
	}

	function ajustarEnComprobador(card: VerificacionCalculada) {
		if (typeof window === 'undefined' || typeof document === 'undefined') return;

		const detail: PayloadCargarVerificacion = {
			titulo: card.titular,
			nominalPct: card.nominalPct,
			inflacionPct: card.inflacionPct,
			lente: card.lenteSugerida,
		};

		(window as Window & { __ccUltimaVerificacion?: PayloadCargarVerificacion }).__ccUltimaVerificacion =
			detail;

		window.dispatchEvent(new CustomEvent('cc:cargar-verificacion', { detail }));
		const seccion = document.getElementById('comprobador-libre');
		seccion?.focus({ preventScroll: true });
		seccion?.scrollIntoView({ block: 'start' });
	}
</script>

<div class="space-y-5">
	<div
		role="group"
		aria-label="Filtrar verificaciones por tema"
		class="segments items-center"
	>
		{#each filtros as filtro (filtro.id)}
			{const cantidad = $derived(conteoPorTema[filtro.id])}
			{#if filtro.id === 'todos' || cantidad > 0}
				{const activo = $derived(temaActivo === filtro.id)}
				<button
					type="button"
					onclick={() => { temaActivo = filtro.id; todas = false; }}
					aria-pressed={activo}
					class="gap-1.5"
				>
					{filtro.etiqueta} · {cantidad}
				</button>
			{/if}
		{/each}

		{#if origenDatos === 'kv'}
			<span
				class="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-ok"
			>
				<span aria-hidden="true" class="h-1.5 w-1.5 rounded-full bg-ok"></span>
				Actualizado en vivo
			</span>
		{/if}
	</div>

	<div class="grid items-start gap-x-10 gap-y-9 pt-3 md:grid-cols-2 xl:grid-cols-3">
		{#each verificacionesFiltradas.slice(0, todas ? undefined : 3) as card (card.id)}
			<article
				class="anim-fade-in flex min-w-0 flex-col justify-between gap-5"
			>
				<div class="space-y-4">
					<div class="flex flex-wrap items-center justify-between gap-2">
						<div class="flex flex-wrap items-center gap-2">
							<span
								class="text-sm font-semibold {clasesEtiqueta(
									card.tipoCalculo,
								)}"
							>
								{card.etiquetaOjo}
							</span>
							<span class="text-sm text-ink-muted">·
								{card.origen === 'oficial' ? 'Dato oficial analizado' : 'Debate reciente'}
							</span>
						</div>
						<span class="num text-[11px] font-medium text-ink-subtle">
							{formatearFechaDiaMes(card.fechaCorte)}
						</span>
					</div>

					<div class="space-y-1">
						<h3 class="font-display text-2xl font-semibold leading-snug text-ink">
							{card.origen === 'noticia' ? `«${card.titular}»` : card.titular}
						</h3>
						<p class="text-xs text-ink-subtle">{card.dondeSono}</p>
					</div>

					{#if card.tipoCalculo === 'inflacion'}
						<!-- Variante 1: Efecto inflación (titular → plata de hoy + barra dividida) -->
						<div class="space-y-3">
							<div class="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
								<p class="text-xs text-ink-subtle">
									En titulares
									<span class="num ml-1 text-base font-bold text-ink">
										{card.cifraDiceLabel}
									</span>
								</p>
								<span aria-hidden="true" class="text-ink-subtle">→</span>
								<p class="text-xs text-ink-subtle">
									A plata de hoy
									<span
										class="num ml-1 text-lg font-bold tracking-tight {card.realPct < 0
											? 'text-alert'
											: 'text-accent'}"
									>
										{card.cifraContextoLabel}
									</span>
								</p>
							</div>

							<div
								role="img"
								aria-label={card.realPct > 0
									? `${card.barraRealPct}% crecimiento real y ${card.barraInflacionPct}% absorbido por inflación`
									: 'La inflación absorbió todo el crecimiento nominal'}
								class="flex h-2.5 w-full overflow-hidden rounded-full bg-border/60"
							>
								{#if card.barraRealPct > 0}
									<div
										class="anim-bar-smooth h-full bg-accent"
										style="width: {card.barraRealPct}%"
									></div>
								{/if}
								<div
									class="anim-bar-smooth h-full {card.realPct < 0 ? 'bg-alert/70' : 'bg-warn/70'}"
									style="width: {card.barraInflacionPct}%"
								></div>
							</div>

							<div class="flex flex-wrap items-center justify-between gap-2 text-[11px]">
								<span
									class="num inline-flex items-center rounded-full border px-2 py-0.5 font-semibold {card.realPct <
									0
										? 'border-rose-200 bg-rose-50 text-alert'
										: 'border-amber-200 bg-amber-50 text-warn'}"
								>
									{card.brechaLabel}
								</span>
								<span class="num text-ink-subtle">
									IPC base: {formatPorcentaje(card.inflacionPct, { decimales: 2 })}
								</span>
							</div>
						</div>
					{:else if card.tipoCalculo === 'ejecucion'}
						<!-- Variante 2: Papel vs. Caja / Meta (barra de progreso con hitos) -->
						{const pagado = $derived(Math.min(100, Math.max(0, card.pagadoPct ?? 0)))}
						{const comprometido = $derived(Math.min(100, Math.max(pagado, card.comprometidoPct ?? pagado)))}
						{const mostrarMarcaContratado = $derived(comprometido < 100 && comprometido > pagado)}
						<div class="space-y-3">
							<div class="flex flex-wrap items-baseline justify-between gap-2">
								<p class="num text-lg font-bold tracking-tight text-ink">
									{card.cifraContextoLabel}
								</p>
								<p class="num text-xs font-medium text-ink-subtle">
									de {card.cifraDiceLabel}
								</p>
							</div>

							<div class="relative h-3 w-full overflow-hidden rounded-full bg-border/60">
								{#if mostrarMarcaContratado}
									<div
										class="anim-bar-smooth absolute inset-y-0 left-0 rounded-full bg-accent/25"
										style="width: {comprometido}%"
									></div>
								{/if}
								<div
									class="anim-bar-smooth absolute inset-y-0 left-0 rounded-full {mostrarMarcaContratado
										? 'bg-accent'
										: 'bg-ok'}"
									style="width: {pagado}%"
								></div>
							</div>

							<div class="flex flex-wrap items-center justify-between gap-2 text-[11px]">
								<span
									class="num inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-semibold text-ok"
								>
									{card.brechaLabel}
								</span>
								{#if mostrarMarcaContratado}
									<span class="num text-ink-subtle">
										{formatPorcentaje(comprometido)} contratado
									</span>
								{:else}
									<span class="num text-ink-subtle">
										{formatPorcentaje(pagado)} de la meta
									</span>
								{/if}
							</div>
						</div>
					{:else}
						<!-- Variante 3: En perspectiva (escala horizontal de 3 puntos) -->
						{const antes = $derived(card.pibAntesPct ?? 0)}
						{const antesAnio = $derived(card.pibAntesAnio ?? 2022)}
						{const actual = $derived(card.pibActualPct ?? 0)}
						{const pico = $derived(card.pibPicoPct ?? Math.max(antes, actual))}
						{const picoAnio = $derived(card.pibPicoAnio ?? Number(card.fechaCorte.slice(0,4)))}
						{const minEscala = $derived(Math.min(antes, actual, pico) - 1.2)}
						{const maxEscala = $derived(Math.max(antes, actual, pico) + 1.2)}
						{const posAntes = $derived(posicionEscalaPib(antes, minEscala, maxEscala))}
						{const posActual = $derived(posicionEscalaPib(actual, minEscala, maxEscala))}
						{const posPico = $derived(posicionEscalaPib(pico, minEscala, maxEscala))}
						<div class="space-y-3">
							<div class="flex flex-wrap items-baseline justify-between gap-2">
								<p class="num text-lg font-bold tracking-tight text-ink">
									{card.fechaCorte.slice(0,4)}: {card.cifraDiceLabel}
								</p>
								<span
									class="num inline-flex items-center rounded-full border border-slate-300 bg-bg px-2 py-0.5 text-[11px] font-semibold text-ink"
								>
									{card.cifraContextoLabel}
								</span>
							</div>

							<div class="px-1 pt-2 pb-1">
								<div class="relative h-2 w-full rounded-full bg-border/70">
									<div
										class="absolute inset-y-0 rounded-full bg-accent/35"
										style="left: {Math.min(posAntes, posActual)}%; width: {Math.abs(posActual - posAntes)}%"
									></div>
									<span
										aria-hidden="true"
										class="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-bg bg-ink-subtle"
										style="left: {posAntes}%"
									></span>
									<span
										aria-hidden="true"
										class="anim-dot-pop absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-bg bg-accent shadow-xs"
										style="left: {posActual}%"
									></span>
									<span
										aria-hidden="true"
										class="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-bg bg-warn"
										style="left: {posPico}%"
									></span>
								</div>

								<div class="mt-2.5 grid grid-cols-3 gap-1 text-[11px]">
									<div class="text-left">
										<p class="text-ink-subtle">{antesAnio}</p>
										<p class="num font-semibold text-ink-muted">{formatPorcentaje(antes)}</p>
									</div>
									<div class="text-center">
										<p class="text-accent">{card.fechaCorte.slice(0,4)}</p>
										<p class="num font-bold text-ink">{formatPorcentaje(actual)}</p>
									</div>
									<div class="text-right">
										<p class="text-warn">Pico {picoAnio}</p>
										<p class="num font-semibold text-ink-muted">{formatPorcentaje(pico)}</p>
									</div>
								</div>
							</div>
						</div>
					{/if}

					<details>
						<summary class="vinculo py-2 text-sm">¿Qué falta por contar?</summary>
						<p class="relato">{card.loQueNoTeCuentan}</p>
					</details>
				</div>

				<div class="space-y-3 border-t border-border pt-3.5">
					<div class="flex flex-wrap items-center justify-between gap-2">
						<a
							href={card.enlaceTarjeta}
						class="inline-flex items-center gap-1.5 min-h-11 text-sm font-semibold text-accent hover:underline"
						>
							<svg
								class="h-3.5 w-3.5"
								viewBox="0 0 24 24"
								fill="none"
								stroke="currentColor"
								stroke-width="2"
								stroke-linecap="round"
								stroke-linejoin="round"
								aria-hidden="true"
							>
								<path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"></path>
								<polyline points="16 6 12 2 8 6"></polyline>
								<line x1="12" x2="12" y1="2" y2="15"></line>
							</svg>
							<span>Crear tarjeta</span>
						</a>

						{#if card.tipoCalculo === 'inflacion'}
							<button
								type="button"
								onclick={() => ajustarEnComprobador(card)}
								class="inline-flex cursor-pointer items-center gap-1 min-h-11 text-sm font-medium text-accent hover:underline"
							>
								<span>Comprobar con mis cifras</span>
								<svg
									class="h-3.5 w-3.5 text-ink-subtle"
									viewBox="0 0 24 24"
									fill="none"
									stroke="currentColor"
									stroke-width="2"
									stroke-linecap="round"
									stroke-linejoin="round"
									aria-hidden="true"
								>
									<path d="M5 12h14"></path>
									<path d="m12 5 7 7-7 7"></path>
								</svg>
							</button>
						{:else if card.tipoCalculo === 'pib'}
							<a
								href="#serie-historica"
								class="inline-flex items-center gap-1 min-h-11 text-sm font-medium text-accent hover:underline"
							>
								<span>Ver serie anual</span>
								<span aria-hidden="true" class="text-ink-subtle">↓</span>
							</a>
						{:else}
							<a
								href="/"
								class="inline-flex items-center gap-1 min-h-11 text-sm font-medium text-accent hover:underline"
							>
								<span>Ver en inicio</span>
								<span aria-hidden="true" class="text-ink-subtle">→</span>
							</a>
						{/if}
					</div>

					<p class="flex flex-wrap items-center justify-between gap-2 text-[11px] text-ink-subtle">
						<a
							href={card.urlOficial}
							target="_blank"
							rel="noopener noreferrer"
							class="underline decoration-border underline-offset-2 transition-colors hover:text-ink"
						>
							Fuente: {card.fuente}
						</a>
						<span class="num">Corte {formatFechaCorte(card.fechaCorte)}</span>
					</p>
				</div>
			</article>
		{/each}
	</div>
	{#if verificacionesFiltradas.length > 3}
		<button class="vinculo min-h-11" aria-expanded={todas} onclick={() => todas = !todas}>
			{todas ? 'Mostrar solo tres' : 'Ver ' + (verificacionesFiltradas.length - 3) + ' más ↓'}
		</button>
	{/if}
</div>
