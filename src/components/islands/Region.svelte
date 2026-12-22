<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import { principal, resumen, historico, type Series } from '../../lib/departamentos';
	import { indicador, indicadores, mostrar, type Indicador, type Zona } from '../../lib/indicadoresMunicipales';
	import { rutaMunicipal } from '../../lib/rutasMunicipales.mjs';
	import { formatPorcentaje } from '../../lib/format';
	import HistoriaRegional from './HistoriaRegional.svelte';

	const { grupo, series, nacional }: {
		grupo: { id: string; nombre: string; ciudades: Zona[] };
		series: Series; nacional: (number | null)[];
	} = $props();
	const zonas = $derived(grupo.ciudades);
	const r = $derived(resumen(zonas));
	const historia = $derived(historico(zonas, series));
	const inicial = untrack(() => principal(zonas).id);
	let elegido = $state(inicial);
	let tipo = $state<Indicador>('inversion');
	let mapa = $state.raw<Record<string, [string,number,number]>>({});
	let error = $state(false);
	const activo = $derived(zonas.find(m => m.id === elegido)!);
	const tonos = ['#dbeafe','#afccff','#739ff3','#3864d9','#173580'];
	const filas = $derived(zonas.map(m => ({ m, valor: indicador([m], tipo).valor }))
		.filter(f => f.valor !== null).sort((a,b) => b.valor! - a.valor!));
	const puesto = $derived(filas.findIndex(f => f.m === activo));
	const inv = $derived(indicador([activo], 'inversion').valor);
	const cuotas = $derived([
		{ nombre: 'Población', valor: activo.habitantes! / r.habitantes * 100 },
		{ nombre: 'Inversión', valor: inv === null || !r.monto ? null : activo.inversion! / r.monto * 100 },
	]);
	const puntos = $derived.by(() => {
		const lista = zonas.map(m => ({ m, n: indicador([m], 'inversion').valor })).filter(f => f.n !== null);
		const max = Math.max(1,...lista.map(f => f.n!));
		const alturas = new Map<number, number>();
		const marcas = lista.map(f => {
			const x = Math.round(f.n! / max * 36);
			const y = alturas.get(x) ?? 0;
			alturas.set(x, y + 1);
			return { ...f, x, y };
		});
		return { marcas, max, alto: Math.max(6, ...alturas.values()) * 11 + 15 };
	});
	let menores = $state(false);
	const ranking = $derived((['pago','propios'] as const).map(k => {
		const lista = zonas.map(m => ({ m, valor: indicador([m], k).valor }))
			.filter(f => f.valor !== null).sort((a,b) => (a.valor! - b.valor!) * (menores ? 1 : -1));
		const primeras = lista.slice(0, 3);
		const actual = lista.find(f => f.m === activo);
		if (actual && !primeras.includes(actual)) primeras.push(actual);
		return { k, primeras, actual };
	}));

	function seleccionar(codigo: string) {
		elegido = codigo;
		history.replaceState(history.state, '', '#municipio-' + codigo);
	}
	function desdeEnlace() {
		const codigo = location.hash.slice('#municipio-'.length);
		if (location.hash.startsWith('#municipio-') && zonas.some(m => m.id === codigo)) elegido = codigo;
	}
	onMount(() => {
		desdeEnlace();
		const controller = new AbortController();
		fetch('/territorios/' + grupo.id + '.json', { signal: controller.signal })
			.then(res => {
				if (!res.ok) throw Error();
				return res.json();
			}).then(data => mapa = data).catch(() => error = true);
		return () => controller.abort();
	});
</script>
<svelte:window onhashchange={desdeEnlace} />

<section class="num">
	<div class="flex flex-wrap items-center justify-between gap-3">
		<h2 class="section-title">¿Dónde se concentra?</h2>
		<select class="editable max-w-full" bind:value={tipo} aria-label="Indicador del mapa">
			{#each Object.entries(indicadores) as [k, etiqueta]}<option value={k}>{etiqueta}</option>{/each}
		</select>
	</div>
	<div class="mt-4 grid items-center gap-x-10 gap-y-4 md:grid-cols-2">
		<div>
			{#if error}
				<p role="status">No se pudo cargar el mapa. Puedes elegir un municipio en la lista.</p>
			{:else}
				<svg viewBox="0 0 480 430" aria-busy={!Object.keys(mapa).length} role="group" aria-label={'Mapa de ' + grupo.nombre} class="mx-auto w-full max-w-[26rem]">
					{#each zonas as m}
						{#if mapa[m.id]}
							{const i = $derived(filas.findIndex(f => f.m === m))}
							<path d={mapa[m.id][0]} fill-rule="evenodd" stroke="white" fill={i < 0 ? '#e4e4e7' : tonos[4-Math.floor(i*5/filas.length)]}
								role="button" tabindex="-1" aria-pressed={m === activo} aria-label={m.nombre}
								onclick={() => seleccionar(m.id)} onkeydown={e => {if (e.key === 'Enter') seleccionar(m.id)}}>
								<title>{m.nombre} · {mostrar(indicador([m], tipo).valor, tipo)}</title>
							</path>
						{/if}
					{/each}
					{#if mapa[elegido]}
						<circle cx={mapa[elegido][1]} cy={mapa[elegido][2]} r="8" fill="#ffae28" stroke="#102052" stroke-width="3" pointer-events="none"/>
					{/if}
				</svg>
			{/if}
			<p class="flex items-center gap-1 text-xs text-ink-muted">Menor {#each tonos as color}<span class="size-3" style:background={color}></span>{/each} Mayor · Gris sin dato</p>
		</div>
		<div class="min-w-0">
			<select class="editable max-w-full" aria-label="Municipio seleccionado" value={elegido} onchange={e => seleccionar(e.currentTarget.value)}>
				{#each zonas as m}<option value={m.id}>{m.nombre}</option>{/each}
			</select>
			<div aria-live="polite" class="my-3">
				<strong class="block font-display text-3xl text-accent">{mostrar(indicador([activo],tipo).valor,tipo)}</strong>
				{#if puesto >= 0}Puesto {puesto + 1} de {filas.length} con datos comparables{/if}
				{#if elegido === '27493'}<p>Este municipio aún no tiene límites en el mapa.</p>{/if}
			</div>
			<a class="vinculo" href={rutaMunicipal(grupo.nombre, activo.nombre)}>Ver ficha de {activo.nombre} →</a>
			<p class="mt-3 text-sm text-ink-muted">Elige otro municipio en el mapa o la lista para actualizar los gráficos.</p>
		</div>
	</div>
</section>

<section class="mt-section num">
	<h2 class="section-title">¿Qué parte le corresponde a <span class="subrayado">{activo.nombre}</span>?</h2>
	{#each cuotas as c,i}
		<div class="mt-5 flex justify-between"><span>{c.nombre}</span><strong>{c.valor === null ? 'Sin dato comparable' : formatPorcentaje(c.valor, {decimales: c.valor < 1 ? 2 : 1})}</strong></div>
		<div class="track mt-2"><span class={i ? 'bg-accent' : 'bg-night'} style:width={(c.valor ?? 0)+'%'}></span></div>
	{/each}
	<p class="mt-3 text-sm text-ink-muted">Cada barra representa el total con datos disponibles en {grupo.nombre}. El tramo claro corresponde al resto de municipios.</p>
</section>

{#if r.cobertura > 4}
	<section class="mt-section num">
		<h2 class="section-title">¿Cómo se reparte la inversión por habitante?</h2>
		<p class="relato mt-3"><strong class="hallazgo">{r.superan} de {r.cobertura}</strong> municipios superan el promedio de {mostrar(r.referencia,'inversion')}. La mediana es {mostrar(r.mediana,'inversion')}.</p>
		<div class="relative mx-2 mt-6 border-b border-border" style:height={puntos.alto+'px'}>
			<div class="absolute inset-y-0 border-l border-dashed border-ink-muted" style:left={(r.mediana ?? 0)*100/puntos.max+'%'}></div>
			{#each puntos.marcas as p}
				<button class={['absolute size-2.5 -translate-x-1/2 rounded-full bg-accent/60 hover:z-10 hover:bg-night', { seleccion: activo === p.m }]}
					style:left={p.x*100/36+'%'} style:bottom={p.y*11+3+'px'} aria-pressed={activo === p.m} title={p.m.nombre + ' · ' + mostrar(p.n,'inversion')}
					onclick={() => seleccionar(p.m.id)}></button>
			{/each}
		</div>
		<div class="mt-1 flex justify-between text-xs text-ink-muted"><span>$0</span><span>┊ Mediana</span><span>{mostrar(puntos.max,'inversion')}</span></div>
		<p class="mt-3 text-sm">Cada punto es un municipio. <strong class="text-warn">{activo.nombre} · {mostrar(inv,'inversion')}</strong></p>
	</section>
{/if}

<section class="mt-section num">
	<div class="flex flex-wrap items-center justify-between gap-3">
		<h2 class="section-title">Pagos e ingresos propios</h2>
		{#if zonas.length > 3}<button class="vinculo" onclick={() => menores = !menores}>Ver los {menores ? 'mayores' : 'menores'} porcentajes ↓</button>{/if}
	</div>
	{#if zonas.length > 3}<p class="mt-2 text-sm text-ink-muted">Los tres porcentajes {menores ? 'más bajos' : 'más altos'} y la referencia de {activo.nombre}, cuando hay datos.</p>{/if}
	<div class="mt-5 grid gap-8 md:grid-cols-2">
		{#each ranking as { k, primeras, actual }}
			<div>
				<h3 class="font-semibold">{k === 'pago' ? '¿Cuánto se pagó de lo presupuestado?' : '¿Cuánto del ingreso es propio?'}</h3>
				<strong class="my-2 block text-3xl">{mostrar(r[k].valor,k)}</strong>
				<div class="track"><span class="bg-night" style:width={(r[k].valor ?? 0)+'%'}></span></div>
				<p class="my-3 text-sm text-ink-muted">{r[k].cobertura} de {zonas.length} municipios comparables</p>
				{#each primeras as f}
					<button class={['block w-full py-2 text-sm', { 'text-accent': activo === f.m }]} aria-pressed={activo === f.m} onclick={() => seleccionar(f.m.id)}>
						<span class="flex justify-between gap-2 text-left"><span>{f.m.nombre}</span><strong>{mostrar(f.valor,k)}</strong></span>
						<span class="track mt-1 block"><span class={activo === f.m ? 'bg-accent' : 'bg-accent/40'} style:width={f.valor+'%'}></span></span>
					</button>
				{/each}
				{#if !actual}<p class="text-sm text-warn">{activo.nombre} · Sin dato comparable</p>{/if}
			</div>
		{/each}
	</div>
</section>
<HistoriaRegional {activo} {nacional} regional={historia} serie={series[elegido]} />
<style>
	path { cursor: pointer; transition: fill .2s; }
	path:hover { stroke: var(--color-ink); stroke-width: 2; }
	.seleccion { z-index: 2; background: #ffae28; outline: 2px solid var(--color-night); }
</style>
