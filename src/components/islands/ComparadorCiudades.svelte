<script lang="ts">
	import { formatCOP, formatPorcentaje } from '../../lib/format';
	import type { MunicipioResumen } from '../../lib/schemas';
	import { crearNumeroAnimado } from '../../lib/tween.svelte';
	import { seleccionMunicipal } from '../../lib/seleccionMunicipal';

	interface Props {
		municipios: MunicipioResumen[];
	}

	const { municipios }: Props = $props();

	function slugInicial(preferido: string, fallbackIndex: number): string {
		return municipios.find((m) => m.slug === preferido)?.slug ?? municipios[fallbackIndex]?.slug ?? '';
	}

	const slugA = $derived(slugInicial($seleccionMunicipal.a, 0));
	const slugB = $derived(slugInicial($seleccionMunicipal.b, 1));

	const ciudadA = $derived(
		municipios.find((m) => m.slug === slugA) ?? municipios[0] ?? null,
	);
	const ciudadB = $derived(
		municipios.find((m) => m.slug === slugB) ?? municipios[1] ?? municipios[0] ?? null,
	);

	const maxInversionHab = $derived(
		Math.max(1, ...municipios.map((m) => m.inversionPerCapitaCOP)),
	);

	const propiaAAnim = crearNumeroAnimado(() => ciudadA?.plataPropiaPct ?? 0, 360);
	const propiaBAnim = crearNumeroAnimado(() => ciudadB?.plataPropiaPct ?? 0, 360);
	const invAAnim = crearNumeroAnimado(() => ciudadA?.inversionPerCapitaCOP ?? 0, 360);
	const invBAnim = crearNumeroAnimado(() => ciudadB?.inversionPerCapitaCOP ?? 0, 360);
	const ejecAAnim = crearNumeroAnimado(() => ciudadA?.ejecucionPct ?? 0, 360);
	const ejecBAnim = crearNumeroAnimado(() => ciudadB?.ejecucionPct ?? 0, 360);

	$effect(() => {
		if (municipios.length >= 2 && slugA === slugB) {
			const alternativa = municipios.find((m) => m.slug !== slugA);
			if (alternativa) $seleccionMunicipal.b = alternativa.slug;
		}
	});
</script>

{#if ciudadA && ciudadB}
	{#snippet lectura(a: number, b: number, accion: string, unidad: string)}
		<p class="relato" aria-live="polite">
			{#if ciudadA.fechaCorte !== ciudadB.fechaCorte}
				Los cortes son distintos. Revisa las fechas antes de comparar.
			{:else if a === b}
				Ambas ciudades registran el mismo valor.
			{:else}
				{a > b ? ciudadA.nombre : ciudadB.nombre} {accion}
				<strong class="hallazgo">{unidad === 'pesos' ? formatCOP(Math.abs(a-b)) : unidad === 'obras' ? Math.abs(a-b) + (Math.abs(a-b) === 1 ? ' obra atrasada' : ' obras atrasadas') : Math.abs(a-b).toLocaleString('es-CO',{maximumFractionDigits:1}) + ' puntos porcentuales'}</strong>
				más {unidad === 'pesos' ? 'por habitante ' : ''}que {a > b ? ciudadB.nombre : ciudadA.nombre}.
			{/if}
		</p>
	{/snippet}
	<div class="pt-4">
		<!-- Selectores de ciudades -->
		<div class="grid grid-cols-2 gap-3 sm:grid-cols-[1fr_auto_1fr] sm:items-end">
			<div class="space-y-1.5">
				<label for="cmp-ciudad-a" class="flex items-center gap-2 text-xs font-semibold text-ink-muted">
					<span class="h-2 w-2 rounded-full bg-accent" aria-hidden="true"></span>
					<span>Ciudad A</span>
				</label>
				<select
					id="cmp-ciudad-a"
					value={slugA}
					onchange={e => $seleccionMunicipal.a = e.currentTarget.value}
					class="w-full cursor-pointer border-b border-ink-muted min-h-11 py-2.5 sm:text-sm font-semibold text-ink focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
				>
					{#each municipios as m (m.slug)}
						<option title={m.departamento} value={m.slug} disabled={m.slug === slugB}>
							{m.nombre}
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
					<span class="h-2 w-2 rounded-full bg-warn" aria-hidden="true"></span>
					<span>Ciudad B</span>
				</label>
				<select
					id="cmp-ciudad-b"
					value={slugB}
					onchange={e => $seleccionMunicipal.b = e.currentTarget.value}
					class="w-full cursor-pointer border-b border-ink-muted min-h-11 py-2.5 sm:text-sm font-semibold text-ink focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
				>
					{#each municipios as m (m.slug)}
						<option title={m.departamento} value={m.slug} disabled={m.slug === slugA}>
							{m.nombre}
						</option>
					{/each}
				</select>
			</div>
		</div>

		<!-- Filas de comparación -->
		<div class="mt-6 space-y-10">
			<!-- 1. Ingresos propios -->
			<div class="space-y-3">
				<div class="flex flex-wrap items-baseline justify-between gap-2">
					<h3 class="font-display text-sm font-semibold text-ink">
						Ingresos propios
					</h3>
					<span class="text-[11px] text-ink-subtle">Porcentaje de ingresos propios</span>
				</div>

				{@render lectura(ciudadA.plataPropiaPct, ciudadB.plataPropiaPct, 'cubre con recursos propios', 'pp')}
				<div class="grid gap-3 sm:grid-cols-2">
					<div class="space-y-1.5">
						<div class="flex items-baseline justify-between text-sm">
							<span class="font-medium text-ink">{ciudadA.nombre}</span>
							<span class="num font-bold text-accent">
								{formatPorcentaje(propiaAAnim.valor, { decimales: 0 })} propios
							</span>
						</div>
						<div
							class="flex h-2.5 overflow-hidden bg-panel"
							role="img"
							aria-label={`${ciudadA.nombre}: ${ciudadA.plataPropiaPct}% plata propia, ${ciudadA.otrosIngresosPct}% otros ingresos`}
						>
							<div
								class="anim-bar-smooth h-full bg-accent"
								style={`width: ${Math.max(0, Math.min(100, ciudadA.plataPropiaPct))}%`}
							></div>
						</div>
						<p class="num text-[11px] text-ink-subtle">
							{formatPorcentaje(ciudadA.otrosIngresosPct, { decimales: 0 })} otros ingresos
						</p>
					</div>

					<div class="space-y-1.5">
						<div class="flex items-baseline justify-between text-sm">
							<span class="font-medium text-ink">{ciudadB.nombre}</span>
							<span class="num font-bold text-ink">
								{formatPorcentaje(propiaBAnim.valor, { decimales: 0 })} propios
							</span>
						</div>
						<div
							class="flex h-2.5 overflow-hidden bg-panel"
							role="img"
							aria-label={`${ciudadB.nombre}: ${ciudadB.plataPropiaPct}% plata propia, ${ciudadB.otrosIngresosPct}% otros ingresos`}
						>
							<div
								class="anim-bar-smooth h-full bg-warn"
								style={`width: ${Math.max(0, Math.min(100, ciudadB.plataPropiaPct))}%`}
							></div>
						</div>
						<p class="num text-[11px] text-ink-subtle">
							{formatPorcentaje(ciudadB.otrosIngresosPct, { decimales: 0 })} otros ingresos
						</p>
					</div>
				</div>
			</div>

			<!-- 2. Inversión por habitante -->
			<div class="space-y-3">
				<div class="flex flex-wrap items-baseline justify-between gap-2">
					<h3 class="font-display text-sm font-semibold text-ink">
						Inversión por habitante
					</h3>
					<span class="text-[11px] text-ink-subtle">COP / año (escala relativa a las 6 ciudades)</span>
				</div>

				{@render lectura(ciudadA.inversionPerCapitaCOP, ciudadB.inversionPerCapitaCOP, 'invierte', 'pesos')}
				{#if ciudadA.fechaCorte === ciudadB.fechaCorte}
					<div class="relative h-2.5 bg-panel" aria-hidden="true">
						<div class="h-full bg-accent" style:width={Math.min(ciudadA.inversionPerCapitaCOP, ciudadB.inversionPerCapitaCOP) / maxInversionHab * 100 + '%'}></div>
						<div class="absolute inset-y-0 bg-amber-400 transition-all"
							style:left={Math.min(ciudadA.inversionPerCapitaCOP, ciudadB.inversionPerCapitaCOP) / maxInversionHab * 100 + '%'}
							style:width={Math.abs(ciudadA.inversionPerCapitaCOP - ciudadB.inversionPerCapitaCOP) / maxInversionHab * 100 + '%'}></div>
					</div>
				{/if}
				<div class="grid gap-3 sm:grid-cols-2">
					<div class="space-y-1.5">
						<div class="flex items-baseline justify-between text-sm">
							<span class="font-medium text-ink">{ciudadA.nombre}</span>
							<span class="num font-bold text-accent">
								{formatCOP(invAAnim.valor)}/año
							</span>
						</div>
						<div class="h-2.5 overflow-hidden bg-panel">
							<div
								class="anim-bar-smooth h-full bg-accent"
								style={`width: ${(ciudadA.inversionPerCapitaCOP / maxInversionHab) * 100}%`}
							></div>
						</div>
					</div>

					<div class="space-y-1.5">
						<div class="flex items-baseline justify-between text-sm">
							<span class="font-medium text-ink">{ciudadB.nombre}</span>
							<span class="num font-bold text-ink">
								{formatCOP(invBAnim.valor)}/año
							</span>
						</div>
						<div class="h-2.5 overflow-hidden bg-panel">
							<div
								class="anim-bar-smooth h-full bg-warn"
								style={`width: ${(ciudadB.inversionPerCapitaCOP / maxInversionHab) * 100}%`}
							></div>
						</div>
					</div>
				</div>
			</div>

			<!-- 3. Ejecución presupuestal -->
			<div class="space-y-3">
				<div class="flex flex-wrap items-baseline justify-between gap-2">
					<h3 class="font-display text-sm font-semibold text-ink">
						Ejecución presupuestal
					</h3>
					<span class="text-[11px] text-ink-subtle">Porcentaje ya pagado del presupuesto</span>
				</div>

				{@render lectura(ciudadA.ejecucionPct, ciudadB.ejecucionPct, 'ha pagado', 'pp')}
				<div class="grid gap-3 sm:grid-cols-2">
					<div class="space-y-1.5">
						<div class="flex items-baseline justify-between text-sm">
							<span class="font-medium text-ink">{ciudadA.nombre}</span>
							<span class="num font-bold text-accent">
								{formatPorcentaje(ejecAAnim.valor)}
							</span>
						</div>
						<div class="h-2.5 overflow-hidden bg-panel">
							<div
								class="anim-bar-smooth h-full bg-accent"
								style={`width: ${Math.max(0, Math.min(100, ciudadA.ejecucionPct))}%`}
							></div>
						</div>
					</div>

					<div class="space-y-1.5">
						<div class="flex items-baseline justify-between text-sm">
							<span class="font-medium text-ink">{ciudadB.nombre}</span>
							<span class="num font-bold text-ink">
								{formatPorcentaje(ejecBAnim.valor)}
							</span>
						</div>
						<div class="h-2.5 overflow-hidden bg-panel">
							<div
								class="anim-bar-smooth h-full bg-warn"
								style={`width: ${Math.max(0, Math.min(100, ciudadB.ejecucionPct))}%`}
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
				class="py-2 font-semibold text-accent hover:underline"
			>
				<span>Ver lupa de {ciudadA.nombre}</span>
				<span aria-hidden="true">→</span>
			</a>
			<a
				href={`/tu-ciudad/${ciudadB.slug}`}
				class="py-2 font-semibold text-accent hover:underline"
			>
				<span>Ver lupa de {ciudadB.nombre}</span>
				<span aria-hidden="true">→</span>
			</a>
		</div>
	</div>
{/if}
