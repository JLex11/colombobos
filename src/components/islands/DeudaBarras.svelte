<script lang="ts">
	import { SITE_ORIGIN } from '../../consts';
	import { onMount } from 'svelte';
	import CifraAnimada from './CifraAnimada.svelte';
	import { etiquetaHito, periodosPresidenciales } from '../../lib/hitos';
	import type { SerieHistorica } from '../../lib/schemas';
	import { formatPorcentaje, formatFechaCorte, formatPP } from '../../lib/format';

	const { serie, children }: { serie: SerieHistorica; children: import('svelte').Snippet } = $props();
	let editarBase = $state(false);
	let arrastre = $state<number | null>(null);
	const puntos = $derived(serie.puntos);
	const ultimo = $derived(puntos.length - 1);
	const pico = $derived(puntos.reduce((a, b) => a.deudaPctPib >= b.deudaPctPib ? a : b));
	let elegido = $state<number | null>(null);
	let sobre = $state<number | null>(null);
	const indice = $derived(sobre ?? elegido ?? ultimo);
	const actual = $derived(puntos[indice]);
	let referencia = $state<number | null>(null);
	const base = $derived(puntos[referencia ?? (indice === ultimo ? Math.max(0, ultimo - 4) : indice - 1)]);
	const diferencia = $derived(base ? Math.round((actual.deudaPctPib - base.deudaPctPib) * 10) / 10 : 0);
	const indiceBase = $derived(puntos.indexOf(base));
	const comparar = $derived(referencia !== null);
	let ampliada = $state(false);
	let dialogo: HTMLDialogElement;
	let enlace = $state('');
	let copiado = $state(false);

	onMount(() => {
		const params = new URLSearchParams(location.search);
		const buscar = (clave: string) => puntos.findIndex(p => String(p.anio) === params.get(clave));
		const anio = buscar('deuda');
		const otro = buscar('comparar');
		if (anio >= 0) {
			elegido = anio;
			if (otro >= 0 && otro !== anio) {
				referencia = otro;
				editarBase = true;
			}
		}
	});

	function seleccionar(i: number, moverBase = editarBase) {
		sobre = null;
		if (moverBase && comparar) {
			if (i === indice) return;
			referencia = i;
		} else {
			if (i === referencia) return;
			elegido = i;
		}
		enlace = '';
		copiado = false;
	}

	function alternarComparacion() {
		const anio = elegido ?? ultimo;
		const anterior = anio === ultimo ? Math.max(0, ultimo - 4) : Math.abs(anio - 1);
		referencia = comparar ? null : anterior;
		editarBase = comparar;
		seleccionar(anio, false);
	}

	function iniciar(e: PointerEvent & { currentTarget: HTMLDivElement }) {
		if (!e.isPrimary || e.button !== 0) return;
		const grupo = e.currentTarget;
		grupo.setPointerCapture(e.pointerId);
		const { left, width } = grupo.getBoundingClientRect();
		arrastre = Math.min(ultimo, Math.max(0, Math.floor((e.clientX - left) * puntos.length / width)));
		if (comparar && (arrastre === indice || arrastre === referencia)) editarBase = arrastre === referencia;
	}

	function recorrer(e: PointerEvent & { currentTarget: HTMLDivElement }) {
		if (arrastre === null || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
		const { left, width } = e.currentTarget.getBoundingClientRect();
		const i = Math.floor((e.clientX - left) * puntos.length / width);
		seleccionar(Math.min(ultimo, Math.max(0, i)));
	}

	async function compartir() {
		const url = new URL(location.pathname, SITE_ORIGIN);
		url.searchParams.set('deuda', String(actual.anio));
		if (referencia !== null) url.searchParams.set('comparar', String(base.anio));
		url.hash = 'deuda';
		try {
			await navigator.clipboard.writeText(url.href);
			copiado = true;
		} catch {
			enlace = url.href;
		}
	}

	function mover(event: KeyboardEvent, i: number) {
		if (ampliada && event.key === 'Escape') return;
		const destino: Record<string, number> = {
			ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: ultimo, Escape: ultimo,
		};
		if (!Object.hasOwn(destino, event.key)) return;
		event.preventDefault();
		if (event.key === 'Escape' && comparar) {
			alternarComparacion();
			return;
		}
		let siguiente = Math.max(0, Math.min(ultimo, destino[event.key]));
		const fijo = editarBase ? indice : referencia;
		if (siguiente === fijo) {
			siguiente += event.key === 'Home' || event.key === 'ArrowRight' ? 1 : -1;
			if (siguiente < 0 || siguiente > ultimo) return;
		}
		seleccionar(siguiente);
		const grupo = (event.currentTarget as HTMLButtonElement).parentElement;
		(grupo?.children[siguiente] as HTMLButtonElement)?.focus();
	}
</script>

{#snippet grafico(grande: boolean)}
<div class="editorial grid items-center gap-6 lg:grid-cols-[34%_1fr] lg:gap-12">
	<div class="max-sm:contents sm:space-y-3" aria-live="polite" aria-atomic="true">
		<h2 class="section-title">Deuda bruta del Gobierno Nacional Central</h2>
		<p class="hidden text-sm font-semibold sm:block"><span class={indice === ultimo ? 'hallazgo' : 'text-accent'}>{indice === ultimo ? 'Cierre preliminar ' : 'Año '}{actual.anio}</span></p>
		<label class="col-start-2 row-start-2 justify-self-end text-right text-sm text-ink-muted sm:hidden">
			<span class={{ hallazgo: indice === ultimo }}>{indice === ultimo ? 'Preliminar' : 'Año'}</span>
			<select aria-label="Año de la deuda" class="editable block text-base"
				value={indice} onchange={(e) => seleccionar(Number(e.currentTarget.value), false)}>
				{#each puntos as punto, i}
					<option value={i} disabled={referencia === i}>{punto.anio}</option>
				{/each}
			</select>
		</label>
		<p class="valor col-start-1 row-start-2 font-display text-5xl leading-none font-bold tracking-tighter sm:text-7xl">
			<CifraAnimada valor={actual.deudaPctPib} formato={formatPorcentaje} /><span class="ml-2 text-sm font-medium tracking-normal sm:hidden">del <abbr title="producto interno bruto" class="no-underline">PIB</abbr></span>
		</p>
		<p class="relato max-sm:row-start-4 max-w-[38ch] min-h-[calc(5lh+1.5rem)] max-[22rem]:min-h-[calc(6lh+1.5rem)] sm:max-lg:min-h-[calc(3lh+1.5rem)]">
			<span class="float-left mr-3 mt-1 grid size-[60px] grid-rows-10 gap-px" aria-hidden="true">
				{#each Array(10) as _, fila}
					<span class="bg-border" style="mask: repeating-linear-gradient(to right, black 0 5px, transparent 5px 6px)">
						<span class="block h-full bg-accent transition-[width]" style:width={Math.min(100, Math.max(0, actual.deudaPctPib * 10 - fila * 100)) + '%'}></span>
					</span>
				{/each}
			</span>
			Por cada $100 de producción anual ({#if grande}PIB{:else}{@render children()}{/if}), la deuda acumulada equivalía a
			<strong class="dato">${actual.deudaPctPib.toFixed(2).replace('.', ',')}</strong>.
			{#if base && base.anio !== actual.anio}
				{#if diferencia}
					{Math.abs(diferencia) === 1 ? 'Es' : 'Son'}
					<button class={['vinculo', { alerta: diferencia > 0 }]} aria-pressed={comparar} onclick={alternarComparacion}>
						{Math.abs(diferencia) === 1 ? '1 punto porcentual' : Math.abs(diferencia).toFixed(1).replace('.', ',') + ' puntos porcentuales'}
						{diferencia > 0 ? 'más' : 'menos'}</button>
					<span class="whitespace-nowrap">que en <button class="vinculo" aria-pressed={comparar} onclick={alternarComparacion}>{base.anio}</button></span>{comparar ? ' (' + formatPorcentaje(base.deudaPctPib) + ')' : ''}.
				{:else}
					Es la misma proporción que en {base.anio}.
				{/if}
			{:else if referencia !== null}
				Elige otro año en la gráfica para comparar.
			{/if}
			{#if actual.hito && indice !== ultimo}<strong class="block text-sm text-accent">{actual.anio} · {actual.hito}</strong>{/if}
		</p>
	</div>
	<div class="min-w-0 max-sm:contents">
		<div class="flex flex-wrap max-sm:hidden justify-between gap-1 text-sm">
			<strong>Deuda sobre el PIB</strong>
			<span>{puntos[0].anio} – {puntos[ultimo].anio}</span>
		</div>
		<div class="bars touch-pan-y select-none" role="group" aria-label="Deuda por año. Usa las flechas para recorrer la serie."
			onpointerleave={() => sobre = null}
			onpointerdown={iniciar} onpointermove={recorrer}
			onpointerup={e => { recorrer(e); arrastre = null; }}
			onlostpointercapture={() => arrastre = null}>
			{#each puntos as punto, i (punto.anio)}
				<button
					type="button"
					aria-label={punto.anio + ' · ' + formatPorcentaje(punto.deudaPctPib) + ' del PIB · ' + punto.gobierno}
					aria-pressed={indice === i || referencia === i}
					tabindex={i === (editarBase ? referencia : elegido ?? ultimo) ? 0 : -1}
					onpointerenter={(e) => { if (!comparar && arrastre === null && e.pointerType === 'mouse') sobre = i; }}
					onclick={e => { if (e.detail === 0) seleccionar(i); }}
					onkeydown={(e) => mover(e, i)}
				>
					<span class={['column', { peak: punto === pico, referencia: referencia === i, proyectada: i === ultimo }]}
						style:--demora={i * 9 + 'ms'} style:height={punto.deudaPctPib / pico.deudaPctPib * 78 + '%'}>
						{#if punto.hito && i !== ultimo}<span class="marca" aria-hidden="true"></span>{/if}
						{#if i === indice || (Math.abs(indice - i) > 1 && (comparar ? i === referencia : i === 0 || punto === pico))}
							<b>{punto.deudaPctPib.toFixed(1).replace('.', ',')}</b>
						{/if}
					</span>
					{#if (i % 4 === 0 && i < ultimo - 1) || i === ultimo}
						<small>{punto.anio}</small>
					{/if}
				</button>
			{/each}
			{#each periodosPresidenciales as periodo, i}
				<span aria-hidden="true" class={['periodo', { alterno: i % 2 === 1, activo: actual.anio >= periodo.inicio && actual.anio < periodo.fin }]}
					style:left={(periodo.inicio - puntos[0].anio) * 100 / puntos.length + '%'}
					style:width={(periodo.fin - periodo.inicio) * 100 / puntos.length + '%'}>
					{periodo.etiqueta}
				</span>
			{/each}
			{#if comparar}
				<svg class="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true">
					<line x1={(indiceBase + .5) * 100 / puntos.length + '%'} y1={100 - base.deudaPctPib * 78 / pico.deudaPctPib + '%'}
						x2={(indice + .5) * 100 / puntos.length + '%'} y2={100 - actual.deudaPctPib * 78 / pico.deudaPctPib + '%'}
						stroke={diferencia > 0 ? 'var(--color-alert)' : 'var(--color-night)'} stroke-width="2.5" stroke-dasharray="5 3" />
				</svg>
			{/if}
		</div>
		{#if comparar}
			<div class="hitos">
				<div class="opciones items-center justify-between text-sm" role="group" aria-label="Elige el año que quieres mover">
					<button aria-pressed={editarBase} onclick={() => editarBase = true}>Base {base.anio}</button>
					<button aria-pressed={!editarBase} onclick={() => editarBase = false}>Año {actual.anio}</button>
					<strong class={['num', { alerta: diferencia > 0 }]}>{formatPP(diferencia)}</strong>
				</div>
				<p class="mb-2 text-sm text-ink-muted">Toca una barra o arrastra un extremo.</p>
			</div>
		{:else}
		<div class="hitos flex flex-wrap items-center gap-x-4 text-sm text-ink-muted">
			{#each puntos as punto, i}
				{#if punto.hito && i !== ultimo}
					<button class={['min-h-11 hover:text-accent aria-pressed:text-accent', { trazo: indice === i }]} aria-pressed={indice === i}
						aria-label={punto.anio + ' · ' + punto.hito}
						onclick={() => seleccionar(i)}>{punto.anio} · {etiquetaHito(punto.hito)}</button>
				{/if}
			{/each}
		</div>
		{/if}
		<a class="block text-[13px] underline underline-offset-3 text-ink-muted hover:text-accent" href={serie.urlOficial} target="_blank" rel="noreferrer">
			{serie.fuente} · {formatFechaCorte(serie.fechaCorte)} · Máximo anual {pico.anio} · {formatPorcentaje(pico.deudaPctPib)} ↗
		</a>
	</div>
</div>
<div class="mt-3 flex flex-wrap items-center gap-x-5 text-sm font-semibold text-accent">
	<button class="grid min-h-11 items-center text-left" aria-pressed={comparar} onclick={alternarComparacion}>
		<span class={['vinculo col-start-1 row-start-1 w-fit', { invisible: comparar }]}>Comparar años</span>
		<span class={['vinculo col-start-1 row-start-1 w-fit', { invisible: !comparar }]}>Salir de comparación</span>
	</button>
	{#if !grande}
		<button class="min-h-11 hover:underline" onclick={() => { ampliada = true; dialogo.showModal(); }}>Ampliar ↗</button>
	{/if}
	<button class="grid min-h-11 items-center text-left hover:underline" onclick={compartir} aria-live="polite">
		<span class={['col-start-1 row-start-1', { invisible: copiado }]}>Copiar enlace</span>
		<span class={['col-start-1 row-start-1', { invisible: !copiado }]}>Enlace copiado</span>
	</button>
	<a class={['inline-flex min-h-11 items-center hover:underline', { invisible: !base || base.anio === actual.anio }]}
		href={base ? '/tarjeta?dato=deuda-publica&deuda=' + actual.anio + '&comparar=' + base.anio + '&casa=0' : undefined}>Crear tarjeta →</a>
	{#if enlace}
		<input class="w-full border-b py-2 text-base" aria-label="Enlace de la comparación" readonly value={enlace} onfocus={(e) => e.currentTarget.select()} />
	{/if}
</div>
{/snippet}

{@render grafico(false)}
<dialog bind:this={dialogo} onclose={() => { ampliada = false; sobre = null; }} aria-label="Deuda pública ampliada"
	class="m-auto max-h-dvh w-screen max-w-none bg-white px-[5vw] py-6 text-ink backdrop:bg-ink/50">
	<form method="dialog" class="mb-4 text-right"><button class="min-h-11 font-semibold text-accent">Cerrar ×</button></form>
	{#if ampliada}{@render grafico(true)}{/if}
</dialog>

<style>
	.bars { position: relative; isolation: isolate; display: flex; height: clamp(11rem, 21vw, 16rem); margin: 2.5rem .5rem 2.4rem; }
	.periodo { position: absolute; inset-block: -1.6rem 0; pointer-events: none; z-index: -1; text-align: center; font-size: .75rem; font-weight: 600; line-height: 1.6rem; color: var(--color-ink-muted); }
	.alterno { background: #eff4fb; }
	.activo { background: #dbeafe; color: var(--color-accent); }
	.bars button { position: relative; display: flex; align-items: end; justify-content: center; flex: 1; min-width: 0; }
	.marca { position: absolute; top: .35rem; left: 50%; translate: -50%; width: 6px; height: 6px; background: white; border-radius: 50%; }
	.hitos { min-height: 4.5rem; }
	.hitos button::before { content: ''; display: inline-block; width: 6px; height: 6px; border-radius: 50%; margin: 0 .4rem .15rem 0; background: var(--color-accent); }
	.editorial .bars button .column.referencia { background: var(--color-night); color: var(--color-night); }
	.editorial .bars .column.proyectada { background-image: repeating-linear-gradient(-45deg, transparent 0 4px, #ffffff70 4px 6px); }
	dialog .bars { height: clamp(13rem, 45dvh, 36rem); }
	dialog { height: 100dvh; }
	dialog[open] { overscroll-behavior: contain; }
	.column { position: relative; transition: background .15s; }
	.periodo { transition: background-color var(--duration-quick), color var(--duration-quick); }
	@media (prefers-reduced-motion: no-preference) {
		.column {
			transform-origin: bottom;
			animation: entrada var(--duration-fast) var(--ease-smooth-out) var(--demora) backwards;
		}
		@keyframes entrada {
			from { transform: scaleY(.92); opacity: .6; }
		}
	}
	.editorial .valor { font-size: clamp(3.75rem, 7vw, 5.5rem); font-weight: 600; }
	.editorial .column { background: #a5bbea; width: 74%; border-radius: 1px; }
	.editorial .peak { background: #6684cd; }
	.editorial button[aria-pressed=true] .column { background: var(--color-accent); color: var(--color-accent); }
	.editorial button[aria-pressed=true] b { background: var(--doble) center bottom / 100% .34em no-repeat; padding-bottom: .14em; }
	.editorial small { color: var(--color-ink-muted); }
	b, small { position: absolute; left: 50%; transform: translateX(-50%); font-size: .75rem; }
	b { bottom: calc(100% + .35rem); }
	small { top: calc(100% + .4rem); }
	@media (width < 40rem) {
		.editorial { grid-template-columns: 1fr auto; gap: .75rem; }
		h2, .bars, .hitos, a, p:not(.valor) { grid-column: 1 / -1; }
		.hitos { column-gap: .5rem; justify-content: space-between; }
		@media (width < 24rem) { .hitos { min-height: 5.5rem; } }
		.hitos button { font-size: .8125rem; }
		.bars { grid-row: 3; height: clamp(9rem, 41vw, 13rem); margin-block: 1.6rem 2rem; }
		.periodo { font-size: .6875rem; }
		.editorial .valor { font-size: clamp(2.6rem, 12vw, 3.75rem); white-space: nowrap; }
		button[aria-pressed=true] small { color: var(--color-accent); font-weight: 700; }
		button[aria-pressed=false] b { display: none; }
		small { font-size: .75rem; }
	}
</style>
