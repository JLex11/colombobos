<script lang="ts">
	import { anios } from '../../lib/departamentos';
	import { mostrar, type Zona } from '../../lib/indicadoresMunicipales';
	type Valores = (number | null)[];
	const { activo, serie, regional, nacional }: {
		activo: Zona; serie: Record<string,number>; regional: Valores; nacional: Valores;
	} = $props();
	let indice = $state(7);
	const lineas = $derived([
		{ nombre: activo.nombre, datos: anios.map(y => serie[y] ?? null), color: 'var(--color-accent)' },
		{ nombre: 'Mediana departamental', datos: regional, color: 'var(--color-warn)' },
		{ nombre: 'Mediana nacional', datos: nacional, color: 'var(--color-ok)' },
	]);
	const max = $derived(Math.max(1,...lineas.flatMap(l => l.datos.map(n => n ?? 0))));
	const y = (n: number) => 185 - 170 * n / max;
</script>
<section class="mt-section num">
	<h2 class="section-title">Gasto de capital por habitante</h2>
	<p class="relato mt-3">Compara las cuentas municipales con regalías en pesos de cada año. Este gasto es distinto del presupuesto de proyectos del mapa.</p>
	<div class="mt-6 flex justify-between text-xs text-ink-muted">
		<span>Santos → Duque · 2018</span><span>Duque → Petro · 2022</span>
	</div>
	<svg onpointermove={e => {
			const rect = e.currentTarget.getBoundingClientRect();
			indice = Math.round(((e.clientX - rect.left) / rect.width * 580 - 10) / 80);
		}} viewBox="-10 0 580 198" class="w-full" aria-label="Evolución del gasto de capital de 2018 a 2025" role="img">
		<rect x="48" width="320" height="185" fill="var(--color-surface)"/>
		{#each [48,368] as x}<path d={'M'+x+' 0V185'} stroke="var(--color-border)" stroke-dasharray="4 4"/>{/each}
		<path d={'M'+indice*80+' 0V185'} stroke="var(--color-ink-muted)" stroke-dasharray="2 4"/>
		{#each lineas as l,i}
			<g stroke={l.color}>
				{#each l.datos as n,j}
					{#if n !== null}
						{#if j && l.datos[j-1] != null}
							<line x1={(j-1)*80} x2={j*80} y1={y(l.datos[j-1]!)} y2={y(n)} stroke-width={i ? 2 : 3} stroke-dasharray={i === 2 ? '5 4' : undefined}/>
						{/if}
						<circle cx={j*80} cy={y(n)} r={j === indice ? 5 : 2} fill="white" stroke-width="2"/>
					{/if}
				{/each}
			</g>
		{/each}
	</svg>
	<div class="flex justify-between text-xs sm:text-sm">
		{#each anios as anio,i}
			<button class={['min-h-11', { 'text-accent': indice===i }]} aria-pressed={indice===i} onclick={() => indice=i} onpointerenter={() => indice=i}>{anio}</button>
		{/each}
	</div>
	<div aria-live="polite">
		{#each lineas as l}
			<p class="flex flex-wrap justify-between gap-1 py-1 text-sm">
				<span><span style:color={l.color}>●</span> {l.nombre} · {anios[indice]}</span>
				<strong>{mostrar(l.datos[indice], 'inversion')}</strong>
			</p>
		{/each}
	</div>
</section>
