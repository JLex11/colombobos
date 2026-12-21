<script lang="ts">
	import { formatCOP, formatPorcentaje } from '../../lib/format';
	import type { MunicipioResumen } from '../../lib/schemas';
	import { crearNumeroAnimado } from '../../lib/tween.svelte';

	interface Props {
		municipios: MunicipioResumen[];
	}

	const { municipios }: Props = $props();

	function slugInicial(preferido: string, fallbackIndex: number): string {
		return municipios.find((m) => m.slug === preferido)?.slug ?? municipios[fallbackIndex]?.slug ?? '';
	}

	let slugA = $state(slugInicial('medellin', 0));
	let slugB = $state(slugInicial('bogota', 1));

	const ciudadA = $derived(
		municipios.find((m) => m.slug === slugA) ?? municipios[0] ?? null,
	);
	const ciudadB = $derived(
		municipios.find((m) => m.slug === slugB) ?? municipios[1] ?? municipios[0] ?? null,
	);

	function contarAtrasadas(m: MunicipioResumen): number {
		return m.obras.filter((o) => o.estado === 'atrasada').length;
	}

	const maxInversionHab = $derived(
		Math.max(1, ...municipios.map((m) => m.inversionPerCapitaCOP)),
	);

	const maxObrasAtrasadas = $derived(
		Math.max(1, ...municipios.map((m) => Math.max(contarAtrasadas(m), m.obras.length))),
	);

	const atrasadasA = $derived(ciudadA ? contarAtrasadas(ciudadA) : 0);
	const atrasadasB = $derived(ciudadB ? contarAtrasadas(ciudadB) : 0);

	const propiaAAnim = crearNumeroAnimado(() => ciudadA?.plataPropiaPct ?? 0, 360);
	const propiaBAnim = crearNumeroAnimado(() => ciudadB?.plataPropiaPct ?? 0, 360);
	const invAAnim = crearNumeroAnimado(() => ciudadA?.inversionPerCapitaCOP ?? 0, 360);
	const invBAnim = crearNumeroAnimado(() => ciudadB?.inversionPerCapitaCOP ?? 0, 360);
	const ejecAAnim = crearNumeroAnimado(() => ciudadA?.ejecucionPct ?? 0, 360);
	const ejecBAnim = crearNumeroAnimado(() => ciudadB?.ejecucionPct ?? 0, 360);

	$effect(() => {
		if (municipios.length >= 2 && slugA === slugB) {
			const alternativa = municipios.find((m) => m.slug !== slugA);
			if (alternativa) slugB = alternativa.slug;
		}
	});
</script>

{#if ciudadA && ciudadB}
	<div class="rounded-2xl border border-border bg-surface p-5 sm:p-6">
		<!-- Selectores de ciudades -->
		<div class="grid gap-3 sm:grid-cols-[1fr_auto_1fr] sm:items-end">
			<div class="space-y-1.5">
				<label for="cmp-ciudad-a" class="flex items-center gap-2 text-xs font-semibold text-ink-muted">
					<span class="h-2 w-2 rounded-full bg-accent" aria-hidden="true"></span>
					<span>Ciudad A</span>
				</label>
				<select
					id="cmp-ciudad-a"
					bind:value={slugA}
					class="w-full cursor-pointer rounded-xl border border-border bg-bg px-3.5 py-2.5 text-sm font-semibold text-ink focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
				>
					{#each municipios as m (m.slug)}
						<option value={m.slug} disabled={m.slug === slugB}>
							{m.nombre} ({m.departamento})
						</option>
					{/each}
				</select>
			</div>

			<span
				class="hidden pb-2.5 text-center text-xs font-semibold uppercase tracking-wider text-ink-subtle sm:block"
				aria-hidden="true"
			>
				vs.
			</span>

			<div class="space-y-1.5">
				<label for="cmp-ciudad-b" class="flex items-center gap-2 text-xs font-semibold text-ink-muted">
					<span class="h-2 w-2 rounded-full bg-ink" aria-hidden="true"></span>
					<span>Ciudad B</span>
				</label>
				<select
					id="cmp-ciudad-b"
					bind:value={slugB}
					class="w-full cursor-pointer rounded-xl border border-border bg-bg px-3.5 py-2.5 text-sm font-semibold text-ink focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
				>
					{#each municipios as m (m.slug)}
						<option value={m.slug} disabled={m.slug === slugA}>
							{m.nombre} ({m.departamento})
						</option>
					{/each}
				</select>
			</div>
		</div>

		<!-- Filas de comparación -->
		<div class="mt-6 divide-y divide-border rounded-xl border border-border bg-bg">
			<!-- 1. Plata propia vs. Nación -->
			<div class="space-y-3 p-4 sm:p-5">
				<div class="flex flex-wrap items-baseline justify-between gap-2">
					<h3 class="font-display text-sm font-semibold text-ink">
						Plata propia vs. Nación
					</h3>
					<span class="text-[11px] text-ink-subtle">Porcentaje de ingresos propios</span>
				</div>

				<div class="grid gap-3 sm:grid-cols-2">
					<div class="space-y-1.5">
						<div class="flex items-baseline justify-between text-xs">
							<span class="font-medium text-ink">{ciudadA.nombre}</span>
							<span class="num font-bold text-accent">
								{formatPorcentaje(propiaAAnim.valor, { decimales: 0 })} propios
							</span>
						</div>
						<div
							class="flex h-2.5 overflow-hidden rounded-full bg-surface ring-1 ring-border"
							role="img"
							aria-label={`${ciudadA.nombre}: ${ciudadA.plataPropiaPct}% plata propia, ${ciudadA.plataNacionPct}% Nación`}
						>
							<div
								class="anim-bar-smooth h-full bg-accent"
								style={`width: ${Math.max(0, Math.min(100, ciudadA.plataPropiaPct))}%`}
							></div>
						</div>
						<p class="num text-[11px] text-ink-subtle">
							{formatPorcentaje(ciudadA.plataNacionPct, { decimales: 0 })} giros de la Nación
						</p>
					</div>

					<div class="space-y-1.5">
						<div class="flex items-baseline justify-between text-xs">
							<span class="font-medium text-ink">{ciudadB.nombre}</span>
							<span class="num font-bold text-ink">
								{formatPorcentaje(propiaBAnim.valor, { decimales: 0 })} propios
							</span>
						</div>
						<div
							class="flex h-2.5 overflow-hidden rounded-full bg-surface ring-1 ring-border"
							role="img"
							aria-label={`${ciudadB.nombre}: ${ciudadB.plataPropiaPct}% plata propia, ${ciudadB.plataNacionPct}% Nación`}
						>
							<div
								class="anim-bar-smooth h-full bg-ink"
								style={`width: ${Math.max(0, Math.min(100, ciudadB.plataPropiaPct))}%`}
							></div>
						</div>
						<p class="num text-[11px] text-ink-subtle">
							{formatPorcentaje(ciudadB.plataNacionPct, { decimales: 0 })} giros de la Nación
						</p>
					</div>
				</div>
			</div>

			<!-- 2. Inversión por habitante -->
			<div class="space-y-3 p-4 sm:p-5">
				<div class="flex flex-wrap items-baseline justify-between gap-2">
					<h3 class="font-display text-sm font-semibold text-ink">
						Inversión por habitante
					</h3>
					<span class="text-[11px] text-ink-subtle">COP / año (escala relativa a las 6 ciudades)</span>
				</div>

				<div class="grid gap-3 sm:grid-cols-2">
					<div class="space-y-1.5">
						<div class="flex items-baseline justify-between text-xs">
							<span class="font-medium text-ink">{ciudadA.nombre}</span>
							<span class="num font-bold text-accent">
								{formatCOP(invAAnim.valor)}/año
							</span>
						</div>
						<div class="h-2.5 overflow-hidden rounded-full bg-surface ring-1 ring-border">
							<div
								class="anim-bar-smooth h-full rounded-full bg-accent"
								style={`width: ${(ciudadA.inversionPerCapitaCOP / maxInversionHab) * 100}%`}
							></div>
						</div>
					</div>

					<div class="space-y-1.5">
						<div class="flex items-baseline justify-between text-xs">
							<span class="font-medium text-ink">{ciudadB.nombre}</span>
							<span class="num font-bold text-ink">
								{formatCOP(invBAnim.valor)}/año
							</span>
						</div>
						<div class="h-2.5 overflow-hidden rounded-full bg-surface ring-1 ring-border">
							<div
								class="anim-bar-smooth h-full rounded-full bg-ink"
								style={`width: ${(ciudadB.inversionPerCapitaCOP / maxInversionHab) * 100}%`}
							></div>
						</div>
					</div>
				</div>
			</div>

			<!-- 3. Ejecución presupuestal -->
			<div class="space-y-3 p-4 sm:p-5">
				<div class="flex flex-wrap items-baseline justify-between gap-2">
					<h3 class="font-display text-sm font-semibold text-ink">
						Ejecución presupuestal
					</h3>
					<span class="text-[11px] text-ink-subtle">Porcentaje ya pagado del presupuesto</span>
				</div>

				<div class="grid gap-3 sm:grid-cols-2">
					<div class="space-y-1.5">
						<div class="flex items-baseline justify-between text-xs">
							<span class="font-medium text-ink">{ciudadA.nombre}</span>
							<span class="num font-bold text-accent">
								{formatPorcentaje(ejecAAnim.valor)}
							</span>
						</div>
						<div class="h-2.5 overflow-hidden rounded-full bg-surface ring-1 ring-border">
							<div
								class="anim-bar-smooth h-full rounded-full bg-accent"
								style={`width: ${Math.max(0, Math.min(100, ciudadA.ejecucionPct))}%`}
							></div>
						</div>
					</div>

					<div class="space-y-1.5">
						<div class="flex items-baseline justify-between text-xs">
							<span class="font-medium text-ink">{ciudadB.nombre}</span>
							<span class="num font-bold text-ink">
								{formatPorcentaje(ejecBAnim.valor)}
							</span>
						</div>
						<div class="h-2.5 overflow-hidden rounded-full bg-surface ring-1 ring-border">
							<div
								class="anim-bar-smooth h-full rounded-full bg-ink"
								style={`width: ${Math.max(0, Math.min(100, ciudadB.ejecucionPct))}%`}
							></div>
						</div>
					</div>
				</div>
			</div>

			<!-- 4. Obras atrasadas -->
			<div class="space-y-3 p-4 sm:p-5">
				<div class="flex flex-wrap items-baseline justify-between gap-2">
					<h3 class="font-display text-sm font-semibold text-ink">
						Obras atrasadas
					</h3>
					<span class="text-[11px] text-ink-subtle">Conteo con rezago físico-financiero</span>
				</div>

				<div class="grid gap-3 sm:grid-cols-2">
					<div class="space-y-1.5">
						<div class="flex items-baseline justify-between text-xs">
							<span class="font-medium text-ink">{ciudadA.nombre}</span>
							<span class={`num font-bold ${atrasadasA > 0 ? 'text-alert' : 'text-ok'}`}>
								{atrasadasA} {atrasadasA === 1 ? 'atrasada' : 'atrasadas'}
								<span class="font-normal text-ink-subtle"> de {ciudadA.obras.length}</span>
							</span>
						</div>
						<div class="h-2.5 overflow-hidden rounded-full bg-surface ring-1 ring-border">
							<div
								class={`anim-bar-smooth h-full rounded-full ${atrasadasA > 0 ? 'bg-alert' : 'bg-ok'}`}
								style={`width: ${Math.max(atrasadasA > 0 ? 8 : 0, (atrasadasA / maxObrasAtrasadas) * 100)}%`}
							></div>
						</div>
					</div>

					<div class="space-y-1.5">
						<div class="flex items-baseline justify-between text-xs">
							<span class="font-medium text-ink">{ciudadB.nombre}</span>
							<span class={`num font-bold ${atrasadasB > 0 ? 'text-alert' : 'text-ok'}`}>
								{atrasadasB} {atrasadasB === 1 ? 'atrasada' : 'atrasadas'}
								<span class="font-normal text-ink-subtle"> de {ciudadB.obras.length}</span>
							</span>
						</div>
						<div class="h-2.5 overflow-hidden rounded-full bg-surface ring-1 ring-border">
							<div
								class={`anim-bar-smooth h-full rounded-full ${atrasadasB > 0 ? 'bg-alert' : 'bg-ok'}`}
								style={`width: ${Math.max(atrasadasB > 0 ? 8 : 0, (atrasadasB / maxObrasAtrasadas) * 100)}%`}
							></div>
						</div>
					</div>
				</div>
			</div>
		</div>

		<!-- Enlaces directos a cada lupa municipal -->
		<div class="mt-4 grid gap-3 sm:grid-cols-2">
			<a
				href={`/tu-ciudad/${ciudadA.slug}`}
				class="inline-flex items-center justify-between rounded-xl border border-border bg-bg px-4 py-2.5 text-xs font-semibold text-accent transition-colors hover:border-accent"
			>
				<span>Ver lupa de {ciudadA.nombre}</span>
				<span aria-hidden="true">→</span>
			</a>
			<a
				href={`/tu-ciudad/${ciudadB.slug}`}
				class="inline-flex items-center justify-between rounded-xl border border-border bg-bg px-4 py-2.5 text-xs font-semibold text-ink transition-colors hover:border-accent hover:text-accent"
			>
				<span>Ver lupa de {ciudadB.nombre}</span>
				<span aria-hidden="true">→</span>
			</a>
		</div>
	</div>
{/if}
