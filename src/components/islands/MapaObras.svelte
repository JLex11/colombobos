<script lang="ts">
	import { formatCOP, formatPorcentaje, formatPP, formatPresupuesto } from '../../lib/format';
	import type { ObraPublica } from '../../lib/schemas';
	import { crearNumeroAnimado } from '../../lib/tween.svelte';

	interface Props {
		ciudad: string;
		obras: ObraPublica[];
	}

	const { ciudad, obras }: Props = $props();

	const idInicial = () =>
		obras.find((o) => o.estado === 'atrasada')?.id ?? obras[0]?.id ?? '';

	let seleccionadaId = $state(idInicial());
	let vista = $state<'lista' | 'cuadrante' | 'mapa'>('lista');
	let zona = $state(false);
	let enfasis = $state('');
	let avisoCopia = $state('');

	async function copiarPresupuesto(monto: number) {
		try {
			await navigator.clipboard.writeText(String(monto));
			avisoCopia = 'Valor copiado en pesos';
		} catch {
			avisoCopia = 'Selecciona la cifra para copiarla.';
		}
	}

	const obraActiva = $derived(
		obras.find((o) => o.id === seleccionadaId) ??
			obras.find((o) => o.estado === 'atrasada') ??
			obras[0] ??
			null,
	);

	const brechaPp = $derived(
		obraActiva ? obraActiva.avanceFinancieroPct - obraActiva.avanceFisicoPct : 0,
	);
	const fisicoAnim = crearNumeroAnimado(() => obraActiva?.avanceFisicoPct ?? 0, 320);
	const financieroAnim = crearNumeroAnimado(() => obraActiva?.avanceFinancieroPct ?? 0, 320);

	// Obras ordenadas para dibujar la activa encima y evitar oclusión
	const obrasOrdenadasPlot = $derived.by(() => {
		const idActiva = obraActiva?.id;
		const resto = obras.filter((o) => o.id !== idActiva);
		return obraActiva ? [...resto, obraActiva] : resto;
	});

	// Dimensiones del scatter plot SVG (Cuadrante de riesgo)
	const SCATTER_W = 360;
	const SCATTER_H = 270;
	const PAD_LEFT = 46;
	const PAD_RIGHT = 24;
	const PAD_TOP = 20;
	const PAD_BOTTOM = 44;
	const PLOT_W = SCATTER_W - PAD_LEFT - PAD_RIGHT;
	const PLOT_H = SCATTER_H - PAD_TOP - PAD_BOTTOM;
	const TICKS = [0, 25, 50, 75, 100] as const;

	function sx(pct: number): number {
		const clamped = Math.max(0, Math.min(100, pct));
		return PAD_LEFT + (clamped / 100) * PLOT_W;
	}

	function sy(pct: number): number {
		const clamped = Math.max(0, Math.min(100, pct));
		return PAD_TOP + PLOT_H - (clamped / 100) * PLOT_H;
	}

	const colorBrechaActiva = $derived(
		brechaPp >= 15 ? '#BE123C' : brechaPp > 0 ? '#B45309' : '#047857',
	);

	const etiquetaBrecha = $derived.by(() => {
		if (!obraActiva) return null;
		const x = sx(obraActiva.avanceFisicoPct);
		const yFin = sy(obraActiva.avanceFinancieroPct);
		const yFis = sy(obraActiva.avanceFisicoPct);
		const midY = (yFin + yFis) / 2;
		const texto = formatPP(brechaPp, { decimales: 0 });
		const ancho = Math.max(40, texto.length * 6.2 + 12);
		const aLaIzquierda = obraActiva.avanceFisicoPct > 68;
		const rx = aLaIzquierda ? x - ancho - 8 : x + 8;
		const ry = Math.max(PAD_TOP + 2, Math.min(PAD_TOP + PLOT_H - 18, midY - 9));
		return { x, yFin, yFis, rx, ry, ancho, texto };
	});

	function colorEstado(estado: ObraPublica['estado']) {
		if (estado === 'atrasada') {
			return {
				label: 'Obra atrasada',
				fill: '#BE123C',
				badge: 'border-rose-200 bg-rose-50 text-alert',
				barFisico: 'bg-alert',
				textFisico: 'text-alert',
				ring: 'rgba(190, 18, 60, 0.22)',
			};
		}
		if (estado === 'entregada') {
			return {
				label: 'Entregada',
				fill: '#047857',
				badge: 'border-emerald-200 bg-emerald-50 text-ok',
				barFisico: 'bg-ok',
				textFisico: 'text-ok',
				ring: 'rgba(4, 120, 87, 0.22)',
			};
		}
		return {
			label: 'En curso',
			fill: '#1D4ED8',
			badge: 'border-blue-200 bg-blue-50 text-accent',
			barFisico: 'bg-accent',
			textFisico: 'text-accent',
			ring: 'rgba(29, 78, 216, 0.22)',
		};
	}

	function mapX(x: number): number {
		const clamped = Math.max(0, Math.min(100, x));
		return 36 + (clamped / 100) * 248;
	}

	function mapY(y: number): number {
		const clamped = Math.max(0, Math.min(100, y));
		return 28 + (clamped / 100) * 184;
	}

	function seleccionarConTeclado(event: KeyboardEvent, id: string) {
		if (event.key === 'Enter' || event.key === ' ') {
			event.preventDefault();
			seleccionadaId = id;
		}
	}

	$effect(() => {
		if (obras.length > 0 && !obras.some((o) => o.id === seleccionadaId)) {
			seleccionadaId = idInicial();
		}
	});
</script>

{#if obras.length === 0}
	<div class="text-ink-muted">
		No hay obras georreferenciadas disponibles para {ciudad} en este corte.
	</div>
{:else}
	<div class="segments mb-4 max-sm:text-sm" role="group" aria-label="Modo de visualización de obras">
		<button aria-pressed={vista === 'lista'} onclick={() => vista = 'lista'}>Lista</button>
		<button aria-pressed={vista === 'cuadrante'} onclick={() => vista = 'cuadrante'}>Riesgo</button>
		<button aria-pressed={vista === 'mapa'} onclick={() => vista = 'mapa'}>Mapa esquemático</button>
	</div>
	<div class="grid gap-10 lg:grid-cols-12 lg:items-start">
		<!-- Lista interactiva de obras -->
		<div class="space-y-5 lg:col-span-6 {vista !== 'lista' ? 'max-lg:hidden' : ''}">
			{#each obras as obra (obra.id)}
				{const activa = $derived(obraActiva?.id === obra.id)}
				{const meta = $derived(colorEstado(obra.estado))}
				{const brecha = $derived(obra.avanceFinancieroPct - obra.avanceFisicoPct)}
				<button
					type="button"
					onclick={() => (seleccionadaId = obra.id)}
					aria-pressed={activa}
					class="block w-full border-l-2 py-3 pl-4 text-left transition-colors {activa ? 'border-accent' : 'border-border hover:border-ink-muted'}"
				>
					<div class="flex flex-col items-start justify-between gap-2 sm:flex-row">
						<div class="space-y-0.5">
							<h3 class="font-display text-base font-semibold text-ink">
								{obra.nombre}
							</h3>
							<p class="text-xs text-ink-subtle">
								{obra.sector} · <span class="num">{formatPresupuesto(obra.presupuestoCOP)}</span>
							</p>
						</div>
						<span
							class={`inline-flex shrink-0 items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${meta.badge}`}
						>
							{meta.label}
						</span>
					</div>

					<div class="mt-3.5 grid gap-3 sm:grid-cols-2">
						<div class="space-y-1">
							<div class="flex items-baseline justify-between text-sm">
								<span class="text-ink-muted">Lo construido</span>
								<span class={`num font-semibold ${meta.textFisico}`}>
									{formatPorcentaje(obra.avanceFisicoPct, { decimales: 0 })}
								</span>
							</div>
							<div class="h-2 overflow-hidden bg-panel">
								<div
									class={`h-full ${meta.barFisico}`}
									style={`width: ${Math.max(0, Math.min(100, obra.avanceFisicoPct))}%`}
								></div>
							</div>
						</div>

						<div class="space-y-1">
							<div class="flex items-baseline justify-between text-sm">
								<span class="text-ink-muted">Lo pagado</span>
								<span class="num font-semibold text-ink">
									{formatPorcentaje(obra.avanceFinancieroPct, { decimales: 0 })}
								</span>
							</div>
							<div class="h-2 overflow-hidden bg-panel">
								<div
									class="h-full bg-ink"
									style={`width: ${Math.max(0, Math.min(100, obra.avanceFinancieroPct))}%`}
								></div>
							</div>
						</div>
					</div>

					<div class="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2.5 text-xs text-ink-subtle">
						<span class="num">
							{brecha > 0 ? 'Pagos por delante' : brecha < 0 ? 'Obra por delante' : 'Avances iguales'}
							{#if brecha !== 0} · <strong class={brecha >= 15 ? 'text-alert' : 'text-ink-muted'}>{formatPP(Math.abs(brecha), { conSigno: false, completo: true, decimales: Number.isInteger(brecha) ? 0 : 1 })}</strong>{/if}
						</span>
						{#if obra.retrasoMeses > 0}
							<span class="num font-medium text-warn">
								Retraso: {obra.retrasoMeses} {obra.retrasoMeses === 1 ? 'mes' : 'meses'}
							</span>
						{:else}
							<span class="text-ok">Sin retraso reportado</span>
						{/if}
					</div>
				</button>
				{#if activa}
					<a class="inline-flex min-h-11 items-center pl-4 text-sm font-semibold text-accent lg:hidden" href="#obra-activa">Ver detalles de la obra ↓</a>
				{/if}
			{/each}
		</div>

		<!-- Cuadrante de riesgo / Mapa SVG esquemático + ficha activa -->
		<aside class="min-w-0 space-y-4 lg:col-span-6">
			{#if vista !== 'lista'}
			<div class="flex flex-wrap items-start justify-between gap-3">
				<div>
					<h3 class="font-display text-sm font-semibold text-ink">
						{vista === 'cuadrante' ? 'Cuadrante de riesgo' : 'Mapa esquemático de obras'}
					</h3>
					<p class="text-xs text-ink-subtle">
						{vista === 'cuadrante'
							? 'Compara lo construido (eje X) frente a lo pagado (eje Y).'
							: 'Toca un punto para comparar lo construido vs. lo pagado.'}
					</p>
				</div>
				<span class="shrink-0 rounded-full border border-border bg-bg px-2.5 py-0.5 text-xs font-medium text-ink-muted">
					{ciudad}
				</span>
			</div>
			{#if vista === 'cuadrante' && obraActiva}
				<p class="relato">Cada punto es una obra. <button class="vinculo hallazgo" aria-pressed={zona} onclick={() => zona = !zona}>Por encima de la diagonal</button> el porcentaje pagado supera el avance físico. Puede haber anticipos.</p>
				<p class="relato">
					En <strong>{obraActiva.nombre}</strong> se ha pagado el
					<button class="vinculo" aria-pressed={enfasis === 'pago'} onclick={() => enfasis = enfasis === 'pago' ? '' : 'pago'}>{formatPorcentaje(obraActiva.avanceFinancieroPct)}</button>
					y se ha construido el
					<button class="vinculo" aria-pressed={enfasis === 'fisico'} onclick={() => enfasis = enfasis === 'fisico' ? '' : 'fisico'}>{formatPorcentaje(obraActiva.avanceFisicoPct)}</button>.
					{#if brechaPp}
						La diferencia es de <button class={['vinculo', { alerta: brechaPp >= 15 }]} aria-pressed={enfasis === 'brecha'} onclick={() => enfasis = enfasis === 'brecha' ? '' : 'brecha'}>{Math.abs(brechaPp).toLocaleString('es-CO')} puntos porcentuales</button>.
					{:else}Ambos porcentajes coinciden.{/if}
				</p>
			{/if}

			<div class="overflow-hidden">
				{#if vista === 'cuadrante'}
					<svg
						viewBox={`0 0 ${SCATTER_W} ${SCATTER_H}`}
						class="aspect-[4/3] h-auto w-full"
						role="img"
						aria-label={`Cuadrante de riesgo de obras en ${ciudad}: eje X lo construido, eje Y lo pagado`}
					>
						<!-- Triángulo superior izquierdo: pagado por encima de lo construido -->
						<polygon
							points={`${sx(0)},${sy(0)} ${sx(0)},${sy(100)} ${sx(100)},${sy(100)}`}
							fill="#BE123C"
							fill-opacity={zona ? .25 : .06}
						/>

						<!-- Rejilla de porcentaje -->
						{#each TICKS as tick (tick)}
							<line
								x1={sx(tick)}
								y1={sy(0)}
								x2={sx(tick)}
								y2={sy(100)}
								stroke="#E4E4E7"
								stroke-width={tick === 0 ? 1 : 0.75}
								stroke-dasharray={tick === 0 ? undefined : '2 3'}
							/>
							<line
								x1={sx(0)}
								y1={sy(tick)}
								x2={sx(100)}
								y2={sy(tick)}
								stroke="#E4E4E7"
								stroke-width={tick === 0 ? 1 : 0.75}
								stroke-dasharray={tick === 0 ? undefined : '2 3'}
							/>
						{/each}

						<!-- Ejes principales -->
						<line
							x1={sx(0)}
							y1={sy(0)}
							x2={sx(100)}
							y2={sy(0)}
							stroke="#CBD5E1"
							stroke-width="1.2"
						/>
						<line
							x1={sx(0)}
							y1={sy(0)}
							x2={sx(0)}
							y2={sy(100)}
							stroke="#CBD5E1"
							stroke-width="1.2"
						/>

						<!-- Diagonal de equilibrio 45° (pagado = construido) -->
						<line
							x1={sx(0)}
							y1={sy(0)}
							x2={sx(100)}
							y2={sy(100)}
							stroke="#64748B"
							stroke-width="1.25"
							stroke-dasharray="4 4"
						/>

						<!-- Etiqueta discreta del cuadrante superior izquierdo -->
						<text
							x={sx(4)}
							y={sy(91)}
							fill="#BE123C"
							fill-opacity="0.82"
							font-size="9"
							font-weight="600"
						>
							Pagado por encima
						</text>
						<text
							x={sx(4)}
							y={sy(85)}
							fill="#BE123C"
							fill-opacity="0.82"
							font-size="9"
							font-weight="600"
						>
							de lo construido
						</text>

						<text
							x={sx(97)}
							y={sy(6)}
							text-anchor="end"
							fill="#64748B"
							font-size="8.5"
						>
							Diagonal: pagado = construido
						</text>

						<!-- Marcas de eje X -->
						{#each TICKS as tick (tick)}
							<text
								x={sx(tick)}
								y={sy(0) + 14}
								text-anchor="middle"
								fill="#64748B"
								font-size="9"
								style="font-variant-numeric: tabular-nums;"
							>
								{tick}%
							</text>
						{/each}

						<!-- Marcas de eje Y -->
						{#each TICKS as tick (tick)}
							<text
								x={sx(0) - 7}
								y={sy(tick) + 3}
								text-anchor="end"
								fill="#64748B"
								font-size="9"
								style="font-variant-numeric: tabular-nums;"
							>
								{tick}%
							</text>
						{/each}

						<!-- Títulos de ejes -->
						<text
							x={PAD_LEFT + PLOT_W / 2}
							y={SCATTER_H - 10}
							text-anchor="middle"
							fill="#475569"
							font-size="10"
							font-weight="600"
						>
							Lo construido (%)
						</text>
						<text
							x={13}
							y={PAD_TOP + PLOT_H / 2}
							text-anchor="middle"
							fill="#475569"
							font-size="10"
							font-weight="600"
							transform={`rotate(-90 13 ${PAD_TOP + PLOT_H / 2})`}
						>
							Lo pagado (%)
						</text>

						{#if obraActiva && enfasis === 'fisico'}
							<line x1={sx(obraActiva.avanceFisicoPct)} x2={sx(obraActiva.avanceFisicoPct)} y1={sy(0)} y2={sy(obraActiva.avanceFinancieroPct)} stroke="currentColor" stroke-width="2" />
						{:else if obraActiva && enfasis === 'pago'}
							<line x1={sx(0)} x2={sx(obraActiva.avanceFisicoPct)} y1={sy(obraActiva.avanceFinancieroPct)} y2={sy(obraActiva.avanceFinancieroPct)} stroke="currentColor" stroke-width="2" />
						{/if}
						<!-- Línea vertical punteada de brecha para la obra seleccionada -->
						{#if obraActiva && etiquetaBrecha && Math.abs(brechaPp) > 0}
							{#key obraActiva.id}
								<g class="anim-fade-in">
									<line
										x1={etiquetaBrecha.x}
										y1={etiquetaBrecha.yFin}
										x2={etiquetaBrecha.x}
										y2={etiquetaBrecha.yFis}
										stroke={colorBrechaActiva}
										stroke-width={enfasis === 'brecha' ? 4 : 1.75}
										stroke-dasharray="3 3"
									/>
									<circle
										cx={etiquetaBrecha.x}
										cy={etiquetaBrecha.yFis}
										r="2.8"
										fill="#FFFFFF"
										stroke={colorBrechaActiva}
										stroke-width="1.5"
									/>
									<g aria-hidden="true">
										<rect
											x={etiquetaBrecha.rx}
											y={etiquetaBrecha.ry}
											width={etiquetaBrecha.ancho}
											height="17"
											rx="5"
											fill="#FFFFFF"
											stroke={colorBrechaActiva}
											stroke-width="1"
										/>
										<text
											x={etiquetaBrecha.rx + etiquetaBrecha.ancho / 2}
											y={etiquetaBrecha.ry + 11.5}
											text-anchor="middle"
											fill={colorBrechaActiva}
											font-size="9.2"
											font-weight="700"
											style="font-variant-numeric: tabular-nums;"
										>
											{etiquetaBrecha.texto}
										</text>
									</g>
								</g>
							{/key}
						{/if}

						<!-- Puntos interactivos -->
						{#each obrasOrdenadasPlot as obra (obra.id)}
							{const cx = $derived(sx(obra.avanceFisicoPct))}
							{const cy = $derived(sy(obra.avanceFinancieroPct))}
							{const meta = $derived(colorEstado(obra.estado))}
							{const activa = $derived(obraActiva?.id === obra.id)}
							<g
								role="button"
								tabindex="0"
								aria-pressed={activa}
								aria-label={`${obra.nombre}: ${obra.avanceFisicoPct}% construido, ${obra.avanceFinancieroPct}% pagado (${meta.label})`}
								class="cursor-pointer"
								onclick={() => (seleccionadaId = obra.id)}
								onkeydown={(e) => seleccionarConTeclado(e, obra.id)}
							>
								<circle {cx} {cy} r="17" fill="transparent" />
								<title>{obra.nombre} — Construido {obra.avanceFisicoPct}% · Pagado {obra.avanceFinancieroPct}%</title>
								{#if activa}
									<circle {cx} {cy} r="13" fill={meta.ring} class="anim-dot-pop" style="--dot-delay: 0ms;" />
									<circle {cx} {cy} r="9.5" fill="none" stroke={meta.fill} stroke-width="1.4" class="anim-dot-pop" style="--dot-delay: 0ms;" />
								{/if}
								<circle
									{cx}
									{cy}
									r={activa ? 6.8 : 5.6}
									fill={meta.fill}
									stroke="#FFFFFF"
									stroke-width="1.8"
									style="transition: r var(--duration-quick) var(--ease-smooth-out);"
								/>
							</g>
						{/each}
					</svg>
				{:else}
					<svg
						viewBox="0 0 320 240"
						class="aspect-[4/3] h-auto w-full"
						role="img"
						aria-label={`Mapa geométrico de obras públicas en ${ciudad}`}
					>
						<defs>
							<pattern id="grid-urbana" width="24" height="24" patternUnits="userSpaceOnUse">
								<path d="M 24 0 L 0 0 0 24" fill="none" stroke="#E4E4E7" stroke-width="0.6" />
							</pattern>
						</defs>

						<!-- Cuadrícula urbana abstracta -->
						<rect x="0" y="0" width="320" height="240" fill="url(#grid-urbana)" opacity="0.65" />

						<!-- Perímetro municipal estilizado -->
						<polygon
							points="88,20 192,16 254,54 282,126 244,198 164,224 84,204 42,138 56,66"
							fill="#F8FAFC"
							stroke="#CBD5E1"
							stroke-width="1.5"
						/>

						<!-- Divisiones internas de sectores -->
						<polyline points="88,20 156,118 282,126" fill="none" stroke="#E4E4E7" stroke-width="1" />
						<polyline points="56,66 156,118 164,224" fill="none" stroke="#E4E4E7" stroke-width="1" />
						<polyline points="192,16 156,118 84,204" fill="none" stroke="#E4E4E7" stroke-width="1" />

						<!-- Eje vial / río esquemático -->
						<path
							d="M 148,18 Q 166,116 138,220"
							fill="none"
							stroke="#CBD5E1"
							stroke-width="2"
							stroke-dasharray="4 3"
						/>

						<!-- Marcadores interactivos -->
						{#each obras as obra (obra.id)}
							{const cx = $derived(mapX(obra.x))}
							{const cy = $derived(mapY(obra.y))}
							{const meta = $derived(colorEstado(obra.estado))}
							{const activa = $derived(obraActiva?.id === obra.id)}
							<g
								role="button"
								tabindex="0"
								aria-pressed={activa}
								aria-label={`${obra.nombre} (${meta.label})`}
								class="cursor-pointer"
								onclick={() => (seleccionadaId = obra.id)}
								onkeydown={(e) => seleccionarConTeclado(e, obra.id)}
							>
								<circle {cx} {cy} r="17" fill="transparent" />
								<title>{obra.nombre} — {meta.label}</title>
								{#if activa}
									<circle {cx} {cy} r="15" fill={meta.ring} class="anim-dot-pop" style="--dot-delay: 0ms;" />
									<circle {cx} {cy} r="11" fill="none" stroke={meta.fill} stroke-width="1.5" class="anim-dot-pop" style="--dot-delay: 0ms;" />
								{/if}
								<circle
									{cx}
									{cy}
									r={activa ? 8 : 6.5}
									fill={meta.fill}
									stroke="#FFFFFF"
									stroke-width="2"
									style="transition: r var(--duration-quick) var(--ease-smooth-out);"
								/>
							</g>
						{/each}
					</svg>
				{/if}
			</div>
			<label class="block text-sm text-ink-muted lg:hidden">
				Obra seleccionada
				<select class="block min-h-11 w-full border-b border-border text-base font-medium text-ink"
					value={obraActiva?.id} onchange={(e) => seleccionadaId = e.currentTarget.value}>
					{#each obras as obra}
						<option value={obra.id}>{obra.nombre}</option>
					{/each}
				</select>
			</label>
			{/if}

			{#if obraActiva}
				{const meta = $derived(colorEstado(obraActiva.estado))}
				<article id="obra-activa" tabindex="-1"
					class="space-y-4"
					aria-live="polite"
				>
					<div class="flex flex-wrap items-center justify-between gap-2">
						<span
							class={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${meta.badge}`}
						>
							{meta.label}
						</span>
						<span class="num text-xs text-ink-subtle">
							Presupuesto · <strong class="font-medium text-ink">{formatPresupuesto(obraActiva.presupuestoCOP)}</strong>
						</span>
					</div>

					<div>
						<h4 class="font-display text-base font-semibold leading-snug text-ink">
							{obraActiva.nombre}
						</h4>
						<p class="mt-0.5 text-xs text-ink-subtle">
							{obraActiva.entidad} · {obraActiva.sector}
						</p>
					</div>

					<div class="grid gap-3 sm:grid-cols-2">
						<div class="space-y-1.5">
							<div class="flex items-baseline justify-between text-xs">
								<span class="text-ink-muted">Lo construido</span>
								<span class={`num text-sm font-bold ${meta.textFisico}`}>
									{formatPorcentaje(fisicoAnim.valor, { decimales: 0 })}
								</span>
							</div>
							<div class="h-2 overflow-hidden rounded-full bg-bg ring-1 ring-border">
								<div
									class={`anim-bar-smooth h-full rounded-full ${meta.barFisico}`}
									style={`width: ${Math.max(0, Math.min(100, obraActiva.avanceFisicoPct))}%`}
								></div>
							</div>
						</div>

						<div class="space-y-1.5">
							<div class="flex items-baseline justify-between text-xs">
								<span class="text-ink-muted">Lo pagado</span>
								<span class="num text-sm font-bold text-ink">
									{formatPorcentaje(financieroAnim.valor, { decimales: 0 })}
								</span>
							</div>
							<div class="h-2 overflow-hidden rounded-full bg-bg ring-1 ring-border">
								<div
									class="anim-bar-smooth h-full rounded-full bg-ink"
									style={`width: ${Math.max(0, Math.min(100, obraActiva.avanceFinancieroPct))}%`}
								></div>
							</div>
						</div>
					</div>

					{#key obraActiva.id}
						<details ontoggle={() => avisoCopia = ''} class="text-sm">
							<summary class="vinculo py-2">Ver presupuesto en pesos</summary>
							<strong class="num select-all">{formatCOP(obraActiva.presupuestoCOP)}</strong>
							<button class="vinculo ml-3 min-h-11" onclick={() => copiarPresupuesto(obraActiva.presupuestoCOP)}>Copiar valor</button>
							<span role="status" class="block">{avisoCopia}</span>
						</details>
					{/key}
					<div class="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2.5 text-xs">
						<p class="num text-ink-muted">
							Pagado menos construido ·
							<strong class={brechaPp >= 15 ? 'font-semibold text-alert' : 'font-semibold text-ink'}>
								{formatPP(brechaPp, { completo: true, decimales: Number.isInteger(brechaPp) ? 0 : 1 })}
							</strong>
							{#if obraActiva.retrasoMeses > 0}
								<span class="text-border"> · </span>
								<span class="font-medium text-warn">
									Retraso estimado: {obraActiva.retrasoMeses} {obraActiva.retrasoMeses === 1 ? 'mes' : 'meses'}
								</span>
							{/if}
						</p>

						<a
							href={obraActiva.urlOficial}
							target="_blank"
							rel="noopener noreferrer"
							class="inline-flex items-center gap-1 font-medium text-accent hover:underline"
						>
							<span>MapaInversiones</span>
							<span aria-hidden="true">↗</span>
						</a>
					</div>
				</article>
			{/if}

			{#if vista !== 'lista'}
			<!-- Leyenda -->
			<div class="flex flex-wrap items-center gap-4 pt-1 text-xs text-ink-muted">
				<span class="inline-flex items-center gap-1.5">
					<span class="h-2.5 w-2.5 rounded-full bg-alert" aria-hidden="true"></span>
					Obra atrasada
				</span>
				<span class="inline-flex items-center gap-1.5">
					<span class="h-2.5 w-2.5 rounded-full bg-accent" aria-hidden="true"></span>
					En curso
				</span>
				<span class="inline-flex items-center gap-1.5">
					<span class="h-2.5 w-2.5 rounded-full bg-ok" aria-hidden="true"></span>
					Entregada
				</span>
			</div>
			{/if}
		</aside>
	</div>
{/if}
