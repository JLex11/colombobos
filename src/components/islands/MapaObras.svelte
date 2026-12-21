<script lang="ts">
	import { formatCOP, formatPorcentaje, formatPP } from '../../lib/format';
	import type { ObraPublica } from '../../lib/schemas';

	interface Props {
		ciudad: string;
		obras: ObraPublica[];
	}

	const { ciudad, obras }: Props = $props();

	const idInicial = () =>
		obras.find((o) => o.estado === 'atrasada')?.id ?? obras[0]?.id ?? '';

	let seleccionadaId = $state(idInicial());

	const obraActiva = $derived(
		obras.find((o) => o.id === seleccionadaId) ??
			obras.find((o) => o.estado === 'atrasada') ??
			obras[0] ??
			null,
	);

	const brechaPp = $derived(
		obraActiva ? obraActiva.avanceFinancieroPct - obraActiva.avanceFisicoPct : 0,
	);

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
	<div class="rounded-2xl border border-border bg-surface p-6 text-sm text-ink-muted">
		No hay obras georreferenciadas disponibles para {ciudad} en este corte.
	</div>
{:else}
	<div class="grid gap-6 lg:grid-cols-12 lg:items-start">
		<!-- Lista interactiva de obras -->
		<div class="space-y-3 lg:col-span-6">
			{#each obras as obra (obra.id)}
				{@const activa = obraActiva?.id === obra.id}
				{@const meta = colorEstado(obra.estado)}
				{@const brecha = obra.avanceFinancieroPct - obra.avanceFisicoPct}
				<button
					type="button"
					onclick={() => (seleccionadaId = obra.id)}
					aria-pressed={activa}
					class={`block w-full cursor-pointer rounded-2xl border p-4 text-left transition-colors sm:p-5 ${
						activa
							? 'border-accent bg-surface ring-1 ring-accent/20'
							: 'border-border bg-bg hover:border-ink-subtle hover:bg-surface/60'
					}`}
				>
					<div class="flex items-start justify-between gap-3">
						<div class="space-y-0.5">
							<h3 class="font-display text-sm font-semibold text-ink sm:text-[15px]">
								{obra.nombre}
							</h3>
							<p class="text-xs text-ink-subtle">
								{obra.sector} · <span class="num">{formatCOP(obra.presupuestoCOP, { compacto: true })}</span>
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
							<div class="flex items-baseline justify-between text-xs">
								<span class="text-ink-muted">Lo construido</span>
								<span class={`num font-semibold ${meta.textFisico}`}>
									{formatPorcentaje(obra.avanceFisicoPct, { decimales: 0 })}
								</span>
							</div>
							<div class="h-2 overflow-hidden rounded-full bg-bg ring-1 ring-border">
								<div
									class={`h-full rounded-full ${meta.barFisico}`}
									style={`width: ${Math.max(0, Math.min(100, obra.avanceFisicoPct))}%`}
								></div>
							</div>
						</div>

						<div class="space-y-1">
							<div class="flex items-baseline justify-between text-xs">
								<span class="text-ink-muted">Lo pagado</span>
								<span class="num font-semibold text-ink">
									{formatPorcentaje(obra.avanceFinancieroPct, { decimales: 0 })}
								</span>
							</div>
							<div class="h-2 overflow-hidden rounded-full bg-bg ring-1 ring-border">
								<div
									class="h-full rounded-full bg-ink"
									style={`width: ${Math.max(0, Math.min(100, obra.avanceFinancieroPct))}%`}
								></div>
							</div>
						</div>
					</div>

					<div class="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2.5 text-[11px] text-ink-subtle">
						<span class="num">
							Brecha: <strong class={brecha >= 15 ? 'text-alert' : 'text-ink-muted'}>{formatPP(brecha, { decimales: 0 })}</strong>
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
			{/each}
		</div>

		<!-- Mapa SVG esquemático minimalista + ficha activa -->
		<aside class="space-y-4 rounded-2xl border border-border bg-surface p-4 sm:p-5 lg:col-span-6">
			<div class="flex items-center justify-between gap-2">
				<div>
					<h3 class="font-display text-sm font-semibold text-ink">
						Mapa esquemático de obras
					</h3>
					<p class="text-xs text-ink-subtle">Toca un punto para comparar lo construido vs. lo pagado.</p>
				</div>
				<span class="shrink-0 rounded-full border border-border bg-bg px-2.5 py-0.5 text-xs font-medium text-ink-muted">
					{ciudad}
				</span>
			</div>

			<div class="overflow-hidden rounded-xl border border-border bg-bg p-3">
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
						{@const cx = mapX(obra.x)}
						{@const cy = mapY(obra.y)}
						{@const meta = colorEstado(obra.estado)}
						{@const activa = obraActiva?.id === obra.id}
						<g
							role="button"
							tabindex="0"
							aria-pressed={activa}
							aria-label={`${obra.nombre} (${meta.label})`}
							class="cursor-pointer outline-none"
							onclick={() => (seleccionadaId = obra.id)}
							onkeydown={(e) => seleccionarConTeclado(e, obra.id)}
						>
							{#if activa}
								<circle {cx} {cy} r="15" fill={meta.ring} />
								<circle {cx} {cy} r="11" fill="none" stroke={meta.fill} stroke-width="1.5" />
							{/if}
							<circle
								{cx}
								{cy}
								r={activa ? 8 : 6.5}
								fill={meta.fill}
								stroke="#FFFFFF"
								stroke-width="2"
							/>
						</g>
					{/each}
				</svg>
			</div>

			{#if obraActiva}
				{@const meta = colorEstado(obraActiva.estado)}
				<article
					class="space-y-3 rounded-xl border border-border bg-bg p-4"
					aria-live="polite"
				>
					<div class="flex flex-wrap items-center justify-between gap-2">
						<span
							class={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${meta.badge}`}
						>
							{meta.label}
						</span>
						<span class="num text-xs text-ink-subtle">
							Presupuesto: <strong class="font-medium text-ink">{formatCOP(obraActiva.presupuestoCOP, { compacto: true })}</strong>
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
						<div class="space-y-1.5 rounded-lg border border-border bg-surface p-3">
							<div class="flex items-baseline justify-between text-xs">
								<span class="text-ink-muted">Lo construido</span>
								<span class={`num text-sm font-bold ${meta.textFisico}`}>
									{formatPorcentaje(obraActiva.avanceFisicoPct, { decimales: 0 })}
								</span>
							</div>
							<div class="h-2 overflow-hidden rounded-full bg-bg ring-1 ring-border">
								<div
									class={`h-full rounded-full ${meta.barFisico}`}
									style={`width: ${Math.max(0, Math.min(100, obraActiva.avanceFisicoPct))}%`}
								></div>
							</div>
						</div>

						<div class="space-y-1.5 rounded-lg border border-border bg-surface p-3">
							<div class="flex items-baseline justify-between text-xs">
								<span class="text-ink-muted">Lo pagado</span>
								<span class="num text-sm font-bold text-ink">
									{formatPorcentaje(obraActiva.avanceFinancieroPct, { decimales: 0 })}
								</span>
							</div>
							<div class="h-2 overflow-hidden rounded-full bg-bg ring-1 ring-border">
								<div
									class="h-full rounded-full bg-ink"
									style={`width: ${Math.max(0, Math.min(100, obraActiva.avanceFinancieroPct))}%`}
								></div>
							</div>
						</div>
					</div>

					<div class="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2.5 text-xs">
						<p class="num text-ink-muted">
							Brecha financiero vs. físico:
							<strong class={brechaPp >= 15 ? 'font-semibold text-alert' : 'font-semibold text-ink'}>
								{formatPP(brechaPp, { decimales: 0 })}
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
		</aside>
	</div>
{/if}
