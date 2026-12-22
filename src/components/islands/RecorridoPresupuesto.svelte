<script lang="ts">
	import type { FlujoGastoItem, MacroSnapshot } from '../../lib/schemas';
	import { formatBillones, formatCOP, formatPorcentaje } from '../../lib/format';
	import CifraAnimada from './CifraAnimada.svelte';

	const { flujo }: { flujo: MacroSnapshot['flujoGasto'] } = $props();
	const lados = $derived([flujo.porOrigen, flujo.porSector]);
	let unidad = $state('porcentaje');
	let fijo = $state('');
	let vista = $state('');
	const destacado = $derived(vista || fijo);
	const rubro = $derived(lados.flat().find(r => r.id === destacado) ?? flujo.porSector[1]);
	const origen = $derived(flujo.porOrigen.includes(rubro));
	const monto = (valor: number) => formatBillones(valor, { decimales: 2 });

	function cifra(r: FlujoGastoItem) {
		if (unidad === 'billete') return formatCOP(r.porcentaje * 1000);
		if (unidad === 'pesos') return formatBillones(r.billones, { corto: true, decimales: 2 });
		return formatPorcentaje(r.porcentaje);
	}

	function fijar(id: string) {
		vista = '';
		fijo = fijo === id ? '' : id;
	}

	// Cada mitad llega al mismo fondo. Los extremos no trazan asignaciones fuente-sector.
	function cinta(lista: FlujoGastoItem[], i: number) {
		const alto = lista[i].porcentaje * .42;
		const inicio = 29 + lista.slice(0,i).reduce((s,r) => s + r.porcentaje * .42, 0);
		const y = (i + .5) * 100 / lista.length - alto / 2;
		return `M0 ${y} C48 ${y} 52 ${inicio} 100 ${inicio} v${alto} C52 ${inicio+alto} 48 ${y+alto} 0 ${y+alto}Z`;
	}
</script>

<div class="mt-3 leading-relaxed">
	Ver en
	<select class="editable" aria-label="Unidad del presupuesto" bind:value={unidad}>
		<option value="porcentaje">porcentajes</option>
		<option value="pesos">billones de pesos</option>
		<option value="billete">pesos de cada $100.000</option>
	</select>.
	<span class="block text-sm text-ink-muted md:ml-3 md:inline-block">Toca un rubro para fijar el dato.</span>
</div>
<div class={['mt-6 grid md:grid-cols-2', { explorando: !!destacado }]}>
	{#each lados as lista, lado}
		<section class={{ sectores: lado === 1 }}>
			<h3 class="mb-2 text-lg font-semibold">{lado ? 'A qué se destina' : 'De dónde viene'}</h3>
			<div class="mitad">
				<ul>
					{#each lista as r}
						<li>
							<button class={{ activo: destacado === r.id }} aria-pressed={fijo === r.id}
								onpointerenter={e=>{if(e.pointerType==='mouse') vista=r.id}}
								onpointerleave={()=>vista=''} onfocus={e=>{if(e.currentTarget.matches(':focus-visible')) vista=r.id}}
								onblur={()=>vista=''} onkeydown={e=>{if(e.key==='Escape') fijo=vista=''}}
								onclick={()=>fijar(r.id)}>
								<span>{r.etiqueta}</span>
								<strong class="num">{cifra(r)}</strong>
								{#if lado}
									<span class="track md:hidden" aria-hidden="true"><span class="bg-accent" style:width={r.porcentaje+'%'}></span></span>
								{/if}
							</button>
						</li>
					{/each}
				</ul>
				<svg class="cintas" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
					{#each lista as r,i}
						<path d={cinta(lista,i)} class={{ activo: destacado===r.id }}
							role="presentation" onpointerenter={e=>{if(e.pointerType==='mouse') vista=r.id}}
							onpointerleave={()=>vista=''} onclick={()=>fijar(r.id)}/>
					{/each}
				</svg>
			</div>
			{#if !lado}
				<p class="total text-center font-display text-xl font-bold text-night">
					<span class="block text-xs font-medium text-ink-muted">Presupuesto vigente</span>
					{formatBillones(flujo.totalBillones)}
				</p>
			{/if}
		</section>
	{/each}
</div>
<p class="mt-5 leading-relaxed min-h-[4lh] max-[24rem]:min-h-[5lh] sm:min-h-[3lh] md:min-h-[2lh] lg:min-h-[1lh]" aria-live="polite" aria-atomic="true">
	De cada $100.000, <strong class="dato"><CifraAnimada valor={rubro.porcentaje * 1000} formato={formatCOP} /></strong>
	{origen ? 'provienen de' : 'se destinan a'} <strong class="subrayado">{rubro.etiqueta[0].toLowerCase()+rubro.etiqueta.slice(1)}</strong>.
	Equivale a <strong class="num"><CifraAnimada valor={rubro.billones} formato={monto} /></strong> del presupuesto.
</p>
<p class="mt-2 mb-4 text-sm text-ink-muted">Ambos lados suman el mismo presupuesto. Las franjas muestran proporciones, sin atribuir una fuente específica a cada gasto.</p>

<style>
	section { position:relative; min-width:0; }
	.mitad { display:flex; flex-direction:column; }
	ul { display:grid; grid-template-columns:1fr 1fr; }
	button { display:flex; width:100%; min-height:44px; flex-direction:column; align-items:center; justify-content:space-between; gap:.25rem; text-align:center; font-size:.875rem; }
	select.editable { field-sizing:fixed; }
	strong.num { white-space:nowrap; }
	button.activo, button[aria-pressed=true] { color:var(--color-accent); }
	button.activo span:first-child { background:var(--curva) center bottom / 100% .25em no-repeat; }
	.cintas { width:100%; height:72px; transform:scaleX(-1); overflow:visible; }
	path { cursor:pointer; fill:var(--color-night); opacity:.86; transition:opacity .18s; }
	path:nth-child(even) { opacity:.48; }
	.explorando path { opacity:.24; }
	.explorando path.activo { opacity:1; }
	.total { padding:.6rem 0 1.1rem; }
	.sectores .cintas { display:none; }
	.sectores ul { grid-template-columns:1fr; }
	.sectores button { flex-direction:row; flex-wrap:wrap; text-align:left; padding:.4rem 0; }
	.track { width:100%; }
	.explorando button:not(.activo) .track span { opacity:.42; }
	@media(width < 48rem) {
		section:not(.sectores) button { height:100%; padding:0 .35rem .375rem; }
		.sectores button { display:grid; grid-template-columns:1fr minmax(6rem,auto); }
		.sectores strong { text-align:right; }
		.track { grid-column:1 / -1; }
		.cintas { transform:none; }
		path { transform:matrix(0,1,1,0,0,0); }
	}
	@media(width >= 48rem) {
		h3 { height:3rem; }
		.mitad { flex-direction:row; height:25rem; }
		ul { width:65%; grid-template-columns:1fr; grid-auto-rows:1fr; }
		button,.sectores button { flex-direction:row; flex-wrap:nowrap; text-align:left; height:100%; gap:.5rem; padding:0 .75rem 0 0; }
		.cintas { display:block; height:100%; width:35%; transform:none; border-right:3px solid var(--color-night); }
		.sectores .cintas { display:block; transform:scaleX(-1); }
		.sectores .mitad,.sectores button { flex-direction:row-reverse; }
		.sectores button { padding:0 0 0 .75rem; }
		.sectores h3,.sectores button { text-align:right; }
		.sectores path { fill:var(--color-accent); }
		.total { position:absolute; z-index:1; top:0; right:0; transform:translateX(50%); padding:0; }
	}
	@media(prefers-reduced-motion:no-preference) {
		@supports (animation-timeline: view()) {
			.cintas { animation:entrada linear both; animation-timeline:view(); animation-range:entry 0% entry 60%; }
		}
		@keyframes entrada { from { clip-path:inset(0 50%); opacity:0; } to { clip-path:inset(0); opacity:1; } }
	}
</style>
