<script lang="ts">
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
	let items = $state<VerificacionCalculada[]>(verificaciones);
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
		if (tipo === 'ejecucion') return 'border-emerald-200 bg-emerald-50 text-ok';
		if (tipo === 'pib') return 'border-slate-300 bg-slate-100 text-ink';
		return 'border-amber-200 bg-amber-50 text-warn';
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

		const detalles = document.getElementById('comprobador-detalles');
		if (detalles instanceof HTMLDetailsElement) {
			detalles.open = true;
		}

		window.dispatchEvent(new CustomEvent('cc:cargar-verificacion', { detail }));

		const seccion = document.getElementById('comprobador-libre');
		if (seccion) {
			seccion.scrollIntoView({ behavior: 'smooth', block: 'start' });
		}
	}
</script>

<div class="space-y-5">
	<div
		role="group"
		aria-label="Filtrar verificaciones por tema"
		class="flex flex-wrap items-center gap-2"
	>
		{#each filtros as filtro (filtro.id)}
			{@const cantidad = conteoPorTema[filtro.id]}
			{#if filtro.id === 'todos' || cantidad > 0}
				{@const activo = temaActivo === filtro.id}
				<button
					type="button"
					onclick={() => (temaActivo = filtro.id)}
					aria-pressed={activo}
					class="inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors {activo
						? 'border-ink bg-ink text-bg'
						: 'border-border bg-bg text-ink-muted hover:border-ink/40 hover:text-ink'}"
				>
					<span>{filtro.etiqueta}</span>
					<span
						class="num rounded-full px-1.5 py-0.5 text-[10px] font-semibold {activo
							? 'bg-bg/20 text-bg'
							: 'bg-surface text-ink-subtle'}"
					>
						{cantidad}
					</span>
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

	<div class="grid gap-4 md:grid-cols-2">
		{#each verificacionesFiltradas as card (card.id)}
			<article
				class="anim-fade-in flex flex-col justify-between gap-4 rounded-2xl border border-border bg-bg p-5 transition-colors hover:border-ink/25"
			>
				<div class="space-y-4">
					<div class="flex flex-wrap items-center justify-between gap-2">
						<div class="flex flex-wrap items-center gap-2">
							<span
								class="inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide {clasesEtiqueta(
									card.tipoCalculo,
								)}"
							>
								{card.etiquetaOjo}
							</span>
							<span
								class="inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10px] font-semibold {card.origen ===
								'oficial'
									? 'border-emerald-200 bg-emerald-50 text-ok'
									: 'border-blue-200 bg-blue-50 text-accent'}"
							>
								{card.origen === 'oficial' ? 'Radar oficial' : 'Debate reciente'}
							</span>
						</div>
						<span class="num text-[11px] font-medium text-ink-subtle">
							{formatearFechaDiaMes(card.fechaPublicacion)}
						</span>
					</div>

					<div class="space-y-1">
						<h3 class="font-display text-lg font-semibold leading-snug text-ink">
							{card.origen === 'noticia' ? `«${card.titular}»` : card.titular}
						</h3>
						<p class="text-xs text-ink-subtle">{card.dondeSono}</p>
					</div>

					{#if card.tipoCalculo === 'inflacion'}
						<!-- Variante 1: Efecto inflación (titular → plata de hoy + barra dividida) -->
						<div class="space-y-3 rounded-xl border border-border bg-surface p-3.5">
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
						{@const pagado = Math.min(100, Math.max(0, card.pagadoPct ?? 0))}
						{@const comprometido = Math.min(100, Math.max(pagado, card.comprometidoPct ?? pagado))}
						{@const mostrarMarcaContratado = comprometido < 100 && comprometido > pagado}
						<div class="space-y-3 rounded-xl border border-border bg-surface p-3.5">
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
						{@const antes = card.pibAntesPct ?? 0}
						{@const antesAnio = card.pibAntesAnio ?? 2022}
						{@const actual = card.pibActualPct ?? 0}
						{@const pico = card.pibPicoPct ?? 61.4}
						{@const picoAnio = card.pibPicoAnio ?? 2020}
						{@const minEscala = Math.min(antes, actual, pico) - 1.2}
						{@const maxEscala = Math.max(antes, actual, pico) + 1.2}
						{@const posAntes = posicionEscalaPib(antes, minEscala, maxEscala)}
						{@const posActual = posicionEscalaPib(actual, minEscala, maxEscala)}
						{@const posPico = posicionEscalaPib(pico, minEscala, maxEscala)}
						<div class="space-y-3 rounded-xl border border-border bg-surface p-3.5">
							<div class="flex flex-wrap items-baseline justify-between gap-2">
								<p class="num text-lg font-bold tracking-tight text-ink">
									Hoy: {card.cifraDiceLabel}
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
										<p class="text-accent">Hoy</p>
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

					<p class="text-sm leading-relaxed text-ink-muted">
						{card.loQueNoTeCuentan}
					</p>
				</div>

				<div class="space-y-3 border-t border-border pt-3.5">
					<div class="flex flex-wrap items-center justify-between gap-2">
						<a
							href={card.enlaceTarjeta}
							class="inline-flex items-center gap-1.5 rounded-lg bg-ink px-3 py-1.5 text-xs font-semibold text-bg transition-colors hover:bg-ink/90"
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
								class="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-ink transition-colors hover:border-ink/40 hover:bg-bg"
							>
								<span>Ajustar en calculadora</span>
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
								class="inline-flex items-center gap-1 rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-ink transition-colors hover:border-ink/40 hover:bg-bg"
							>
								<span>Ver serie 2010–2026</span>
								<span aria-hidden="true" class="text-ink-subtle">↓</span>
							</a>
						{:else}
							<a
								href="/"
								class="inline-flex items-center gap-1 rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-ink transition-colors hover:border-ink/40 hover:bg-bg"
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
</div>
