<script lang="ts">
	import { calcularEscenario, escenarios, type Categoria } from '../../lib/escenarios';
	import { formatCOP } from '../../lib/format';
	import BarraAjustable from './BarraAjustable.svelte';
	import CifraAnimada from './CifraAnimada.svelte';
	import CifraEditable from './CifraEditable.svelte';

	const categorias = Object.keys(escenarios) as Categoria[];
	let activa = $state<Categoria>('transporte');
	let datos = $state(structuredClone(escenarios));
	let incluidas = $state<Categoria[]>([]);
	const gasto = $derived(datos[activa]);
	const porcentaje = $derived(activa === 'mercado');
	const resultado = (id: Categoria) => {
		const { precio, consumo, cambio } = datos[id];
		return calcularEscenario(id, precio, consumo, cambio);
	};
	const mes = $derived(resultado(activa));
	const unidadCambio = (n: number) => porcentaje ? n + '%' : formatCOP(n);
	const escala = $derived(Math.max(1, mes.total));
</script>

<div class="segments my-4 max-sm:grid! max-sm:grid-cols-2 max-sm:text-sm" role="group" aria-label="Gasto que quieres explorar">
	{#each categorias as id}
		<button aria-pressed={activa === id} onclick={() => activa = id}>{datos[id].nombre}</button>
	{/each}
</div>

<div class="grid items-start gap-6 lg:grid-cols-2 lg:gap-14">
	{#key activa}
		<div class="min-w-0">
			<p class="relato">
				{#if porcentaje}En cada compra gasto{:else}Pago{/if}
				<CifraEditable bind:valor={gasto.precio} min={1} max={10000000} paso={1} etiqueta={'Precio por ' + gasto.unidad + ' en pesos'} />
				{#if porcentaje}en productos gravados.{:else}por {gasto.unidad}.{/if}
			</p>
			<label class="my-2 flex items-center justify-between gap-2">
				{gasto.cantidad}
				<input class="editable min-h-11 w-20 text-right" type="number" min="0" max="10000" step="1" required
					value={gasto.consumo} onfocus={e => e.currentTarget.select()}
					oninput={e => {
						if (e.currentTarget.validity.valid) gasto.consumo = e.currentTarget.valueAsNumber;
					}}
					onblur={e => { e.currentTarget.value = String(gasto.consumo); }} />
			</label>
			<p class="text-sm text-alert only-invalid">Usa un entero de 0 a 10.000. El cálculo conserva el último valor válido.</p>
			<div class="flex flex-wrap justify-between gap-1">
				<span>¿Y si sube {porcentaje ? 'el precio' : 'el valor por ' + gasto.unidad}?</span>
				<strong class="num text-accent">{unidadCambio(gasto.cambio)}</strong>
			</div>
			<BarraAjustable min={0} max={gasto.limite} paso={gasto.paso} valor={gasto.cambio}
				etiqueta={'Aumento supuesto por ' + gasto.unidad} texto={unidadCambio(gasto.cambio)}
				cambiar={n => gasto.cambio = n} />
			<div class="flex justify-between text-sm text-ink-muted">
				<button class="vinculo" onclick={() => gasto.cambio = 0}>Sin aumento</button>
				<span>{unidadCambio(gasto.limite)}</span>
			</div>
			<button class="mt-3 min-h-11 text-sm font-medium text-accent hover:underline"
				onclick={() => datos[activa] = { ...escenarios[activa] }}>Restablecer ejemplo</button>
		</div>
	{/key}
	<div class="min-w-0">
		<div aria-live="polite" aria-atomic="true">
			<p class="text-sm text-ink-muted">{gasto.nombre} · Gasto adicional al mes</p>
			<p class="my-1 font-display text-4xl font-semibold tracking-tight text-accent">
				<CifraAnimada valor={mes.adicional} formato={formatCOP} />
			</p>
			<p>En un año serían <strong class="hallazgo">{formatCOP(mes.anual)}</strong> de más si mantienes ese consumo y ese precio.</p>
		</div>
		<div class="mt-4 flex justify-between text-sm">Gasto mensual base <strong>{formatCOP(mes.base)}</strong></div>
		<div class="track mt-2"><span class="bg-night" style:width={mes.base / escala * 100 + '%'}></span></div>
		<div class="mt-3 flex justify-between text-sm">Con el aumento <strong>{formatCOP(mes.total)}</strong></div>
		<div class="track mt-2 flex">
			<span class="bg-night" style:width={mes.base / escala * 100 + '%'}></span>
			<span class="bg-amber-500" style:width={mes.adicional / escala * 100 + '%'}></span>
		</div>
		<label class="mt-2 flex min-h-11 items-center gap-2 text-sm font-medium">
			<input type="checkbox" class="size-4 accent-accent" checked={incluidas.includes(activa)}
				onchange={e => incluidas = e.currentTarget.checked ? [...incluidas, activa] : incluidas.filter(id => id !== activa)} />
			Incluir {gasto.nombre.toLowerCase()} en mi resumen
		</label>
	</div>
</div>

	<ol aria-label="Posible recorrido del cambio" class="mt-5 flex flex-col gap-2 text-sm font-semibold sm:flex-row sm:flex-wrap">
		{#each gasto.cadena as paso, i}
			<li>{#if i}<span aria-hidden="true" class="mr-2 inline-block text-accent max-sm:rotate-90">→</span>{/if}{paso}</li>
		{/each}
	</ol>
<details class="mt-1">
	<summary class="vinculo py-2">¿Por qué podría cambiar?</summary>
	<p class="max-w-2xl">{gasto.contexto}</p>
	<p class="mt-2 text-sm text-ink-muted">
		{#if porcentaje}
			Aplicamos el porcentaje que elijas al gasto mensual en esos productos y redondeamos al peso.
		{:else}
			Multiplicamos {gasto.consumo} × {formatCOP(gasto.cambio)} por {gasto.unidad}.
		{/if}
		El aumento lo eliges tú. Si el precio no cambia, el gasto adicional es cero.
	</p>
</details>

{#if incluidas.length}
	<h3 class="mt-6 text-xl font-semibold">Mi resumen de gastos adicionales</h3>
	<p class="mt-1 text-sm text-ink-muted">Cada fila es un escenario independiente. Puedes volver a cada gasto para ajustarlo.</p>
	<table class="num mt-3 w-full text-right text-sm">
		<thead><tr><th class="text-left">Gasto</th><th>Al mes</th><th>Al año</th></tr></thead>
		<tbody>
			{#each incluidas as id}
				{const extra = $derived(resultado(id))}
				<tr class="border-t border-border">
					<th scope="row" class="py-3 text-left">{datos[id].nombre}</th>
					<td>{formatCOP(extra.adicional)}</td><td>{formatCOP(extra.anual)}</td>
				</tr>
			{/each}
		</tbody>
	</table>
{/if}

<style>
	.only-invalid { display: none; }
	label:has(input:invalid) + .only-invalid { display: block; }
	td { overflow-wrap: anywhere; }
	strong, .font-display { overflow-wrap: anywhere; }
</style>
