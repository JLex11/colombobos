<script lang="ts">
	import { untrack } from 'svelte';
	import { variacionRealPct } from '../../lib/calculo';
	import { formatCOP, formatPorcentaje, formatPP } from '../../lib/format';
	import { crearNumeroAnimado } from '../../lib/tween.svelte';
	import IngresoHogar from './IngresoHogar.svelte';
	import BarraAjustable from './BarraAjustable.svelte';

	type LenteId = 'nominal' | 'real' | 'percapita' | 'pagado';

	import { calcularVerificacionCard } from '../../lib/verificaciones';
	import { comparaciones, verificacionesPara, urlPGN, type Datos } from '../../lib/cifras';
	import { formatFechaCorte } from '../../lib/format';
	const {datos}: {datos:Datos} = $props();
	const afirmaciones = $derived(comparaciones(datos).map(c=>({...c,perCapitaLabel:formatCOP(c.monto/datos.referencia.poblacion)})));
	const corte = $derived(formatFechaCorte(datos.comparable.fecha));

	const lentes: { id: LenteId; etiqueta: string; oficial: string }[] = [
		{ id: 'nominal', etiqueta: 'Anunciado', oficial: 'Nominal' },
		{ id: 'real', etiqueta: 'Inflación', oficial: 'Real (IPC)' },
		{ id: 'percapita', etiqueta: 'Por persona', oficial: 'Per cápita' },
		{ id: 'pagado', etiqueta: 'Ejecución', oficial: 'Pagos' },
	];
	const preguntas = {
		nominal: '¿Qué dijeron?', real: '¿Cuánto más puedes comprar?', pib: '¿Qué tanto pesa en la economía?',
		percapita: '¿Cuánto toca por persona?', pagado: '¿Cuánto se ha pagado?',
	};
	const esVariacion = $derived(lenteActiva === 'nominal' || lenteActiva === 'real');

	let escalaAmplia = $state(false);
	const fueraDeEscala = $derived(nominalPct < -20 || nominalPct > 30 || inflacionPct > 30);
	const amplia = $derived(escalaAmplia || fueraDeEscala);
	const inicio = $derived(amplia ? -90 : -20);
	const fin = $derived(amplia ? 300 : 30);

	let claimId = $state('presupuesto');
	let lenteActiva = $state<LenteId>('real');
	let modoPersonalizado = $state(false);
	let tituloPersonalizado = $state<string | null>(null);
	let nominalInput = $state(untrack(() => afirmaciones[0].nominalPct.toFixed(2)));
	let inflacionInput = $state(untrack(() => String(datos.referencia.ipc)));
	let baseHogar = $state(4_000_000);

	interface PayloadCargarVerificacion {
		titulo: string;
		nominalPct: number;
		inflacionPct: number;
		lente: LenteId;
	}

	function aplicarVerificacionExterna(detail: PayloadCargarVerificacion) {
		modoPersonalizado = true;
		tituloPersonalizado = detail.titulo;
		nominalInput = String(detail.nominalPct);
		inflacionInput = String(detail.inflacionPct);
		lenteActiva = 'real';
	}

	$effect(() => {
		if (typeof window === 'undefined') return;
		const win = window as Window & { __ccUltimaVerificacion?: PayloadCargarVerificacion };
		if (win.__ccUltimaVerificacion) {
			aplicarVerificacionExterna(win.__ccUltimaVerificacion);
			win.__ccUltimaVerificacion = undefined;
		}
		const handler = (event: Event) => {
			const custom = event as CustomEvent<PayloadCargarVerificacion>;
			if (custom.detail) {
				aplicarVerificacionExterna(custom.detail);
				win.__ccUltimaVerificacion = undefined;
			}
		};
		window.addEventListener('cc:cargar-verificacion', handler);
		return () => {
			window.removeEventListener('cc:cargar-verificacion', handler);
		};
	});

	const claimActual = $derived(
		afirmaciones.find((a) => a.id === claimId) ?? afirmaciones[0],
	);

	function parsearNumeroSeguro(raw: string, fallback: number): number {
		const limpio = raw.replace(',', '.').trim();
		if (limpio === '' || limpio === '-' || limpio === '−') return fallback;
		const n = Number(limpio.replace('−', '-'));
		return Number.isFinite(n) ? n : fallback;
	}

	const nominalPct = $derived(
		modoPersonalizado
			? Math.max(-90, Math.min(300, parsearNumeroSeguro(nominalInput, claimActual.nominalPct)))
			: claimActual.nominalPct,
	);

	const inflacionPct = $derived(
		modoPersonalizado
			? Math.max(-20, Math.min(150, parsearNumeroSeguro(inflacionInput, datos.referencia.ipc)))
			: claimActual.inflacionPct,
	);

	const entradaValida = $derived(!modoPersonalizado || nominalInput.trim() !== '' && inflacionInput.trim() !== '' &&
		Number(nominalInput) === nominalPct && Number(inflacionInput) === inflacionPct);
	const realExacto = $derived(variacionRealPct(nominalPct, inflacionPct));
	const realPct = $derived(Math.round(realExacto * 100) / 100);
	const realVisible = $derived(Math.min(fin, Math.max(inicio, realPct)));
	const brechaPP = $derived(realExacto - nominalPct);

	const hogarNominal = $derived(Math.round(baseHogar * (nominalPct / 100)));
	const hogarReal = $derived(Math.round(baseHogar * realExacto / 100));
	const hogarComidoInflacion = $derived(Math.round(-brechaPP * baseHogar / 100));
	const costo = $derived(100_000 * (1 + inflacionPct / 100));
	const dinero = $derived(100_000 * (1 + nominalPct / 100));
	const saldo = $derived(Math.round(dinero - costo));

	const hogarRealAnim = crearNumeroAnimado(() => hogarReal, 340);
	const hogarNominalAnim = crearNumeroAnimado(() => hogarNominal, 340);
	const hogarComidoAnim = crearNumeroAnimado(() => hogarComidoInflacion, 340);
	const barras = $derived(
		lenteActiva === 'percapita' ? [realPct, claimActual.perCapitaVariacionPct] : [nominalPct, realPct]);
	const etiquetas = $derived(lenteActiva === 'percapita' ? ['Cambio real total', 'Cambio real por persona'] : ['Anunciado', 'Al descontar la inflación']);
	const minimo = $derived(Math.min(0, ...barras));
	const rango = $derived(Math.max(0, ...barras) - minimo || 1);

	const tituloDato = $derived(
		modoPersonalizado
			? (tituloPersonalizado ??
				`Dato comprobado: ${formatPorcentaje(nominalPct, { conSigno: true })} nominal`)
			: claimActual.etiqueta,
	);

	const veredictoTexto = $derived.by(() => {
		if (lenteActiva === 'percapita') {
			return 'El presupuesto equivale a '+claimActual.perCapitaLabel+' por persona. Usamos las proyecciones del DANE de cada año.';
		}
		if (lenteActiva === 'pagado') {
			const rezago = Math.round((100 - claimActual.pagadoPct) * 10) / 10;
			return `Del 100% anunciado en el papel, ${formatPorcentaje(claimActual.comprometidoPct)} está comprometido y ${formatPorcentaje(claimActual.pagadoPct)} ya está pagado en caja (${formatPorcentaje(rezago)} sigue sin girar).`;
		}
		return '';
	});

	const enlaceTarjeta = $derived.by(() => {
		if (!modoPersonalizado && claimId === 'presupuesto') {
			return '/tarjeta?dato=inflacion-presupuesto&ingreso='+baseHogar;
		}
		if (!modoPersonalizado && claimId === 'educacion') {
			const ficha = verificacionesPara(datos).find(v => v.id === 'educacion-real')!;
			return calcularVerificacionCard(ficha).enlaceTarjeta + '&ingreso=' + baseHogar;
		}
		const datoCorto = `${tituloDato} → ${formatPorcentaje(realPct, { conSigno: true })} real (${formatPP(brechaPP)})`;
		const params = new URLSearchParams({
			dato: datoCorto, ingreso:String(baseHogar),
			tema: 'claro',
			nominal: String(nominalPct).replace('.', ',') + '%',
			ipc: String(inflacionPct),
			real: formatPorcentaje(realPct, { conSigno: true }),
			brecha: `Diferencia de ${formatPP(brechaPP)} al ajustar por inflación`,
		});
		return `/tarjeta?${params.toString()}`;
	});

	function seleccionarAfirmacion(id: string) {
		claimId = id;
		modoPersonalizado = false;
		escalaAmplia = false;
		tituloPersonalizado = null;
		const encontrada = afirmaciones.find((a) => a.id === id);
		if (encontrada) {
			nominalInput = encontrada.nominalPct.toFixed(2);
			inflacionInput = String(encontrada.inflacionPct);
		}
	}

	function alCambiarNominal(valor: string) {
		tituloPersonalizado = null;
		nominalInput = valor;
		modoPersonalizado = true;
		if (!esVariacion) lenteActiva = 'real';
	}

	function alCambiarInflacion(valor: string) {
		tituloPersonalizado = null;
		inflacionInput = valor;
		modoPersonalizado = true;
		if (!esVariacion) lenteActiva = 'real';
	}

	function restablecerEjemplo() {
		modoPersonalizado = false;
		escalaAmplia = false;
		tituloPersonalizado = null;
		nominalInput = String(claimActual.nominalPct);
		inflacionInput = String(claimActual.inflacionPct);
	}
</script>

<section
	aria-labelledby="comprobador-titulo"
	class="grid gap-x-12 gap-y-4 lg:grid-cols-2"
>
	<div class="min-w-0 space-y-3 sm:space-y-5">
		<h2 id="comprobador-titulo" class="section-title">Comprueba una cifra</h2>
		<div class="segments gap-x-4! text-sm!" role="group" aria-label="Forma de comparar">
			{#each lentes as lente}
				<button aria-pressed={lenteActiva === lente.id} disabled={modoPersonalizado && !['nominal', 'real'].includes(lente.id)} class="disabled:opacity-50" title={lente.oficial} onclick={() => lenteActiva = lente.id}>
					{lente.etiqueta}
				</button>
			{/each}
		</div>
		<a class="vinculo text-sm" href="#deuda">Comparar deuda como % del PIB ↓</a>
		<label for="selector-afirmacion" class="block text-sm text-ink-muted">Elige un presupuesto</label>
				<select
					id="selector-afirmacion"
					value={claimId}
					onchange={(e) => seleccionarAfirmacion((e.currentTarget as HTMLSelectElement).value)}
					class="editable w-full"
				>
					{#each afirmaciones as a (a.id)}
						<option value={a.id}>{a.etiqueta}</option>
					{/each}
				</select>
		{#if esVariacion}
			<div>
				<label class="flex items-center justify-between">Variación anunciada
					<span>
					<input
						id="input-nominal"
						type="number"
						step="0.01"
						min="-90"
						max="300"
						value={nominalInput}
						oninput={(e) => alCambiarNominal((e.currentTarget as HTMLInputElement).value)}
						class="editable w-20 text-right"
						placeholder="Cambio %"
					/>%</span>
				</label>
				<BarraAjustable valor={nominalPct} min={inicio} max={fin} paso={0.1}
					etiqueta="Ajustar variación anunciada" texto={formatPorcentaje(nominalPct)}
					cambiar={n => { escalaAmplia = amplia; alCambiarNominal(String(n)); }} />
				<label class="flex items-center justify-between">Inflación anual
					<span>
					<input
						id="input-inflacion"
						type="number"
						step="0.01"
						min="-20"
						max="150"
						value={inflacionInput}
						oninput={(e) => alCambiarInflacion((e.currentTarget as HTMLInputElement).value)}
						class="editable w-20 text-right"
						placeholder="IPC anual"
					/>%</span>
				</label>
				<BarraAjustable valor={inflacionPct} min={-20} max={amplia ? 150 : 30} paso={0.01} {inicio} {fin}
					etiqueta="Ajustar inflación anual" texto={formatPorcentaje(inflacionPct, {decimales:2})}
					cambiar={n => { escalaAmplia = amplia; alCambiarInflacion(String(n)); }} />
				<div class="mt-1 flex justify-between gap-2 font-semibold">
					Cambio real
					<span class={{ alerta: realPct < 0, dato: realPct >= 0 }}>{formatPorcentaje(realPct, {conSigno:true})}</span>
				</div>
				<div class="relative mt-3 h-3 rounded-sm bg-border" aria-hidden="true">
					<span class={['absolute inset-y-0 rounded-sm', { 'bg-alert': realPct < 0, 'bg-night': realPct >= 0 }]}
						style:left={(Math.min(0, realVisible) - inicio) / (fin - inicio) * 100 + '%'}
						style:width={Math.abs(realVisible) / (fin - inicio) * 100 + '%'}></span>
					<span class="absolute -inset-y-1 border-l border-ink" style:left={-inicio / (fin - inicio) * 100 + '%'}></span>
				</div>
				{#if realVisible !== realPct}<p class="mt-2 text-xs text-ink-muted">El cambio real queda fuera de la escala.</p>{/if}
				<div class="flex items-center justify-between text-xs text-ink-muted">
					<span>{inicio}%</span>
					{#if fueraDeEscala}
						<span class="py-3">Escala ampliada</span>
					{:else}
						<button class="vinculo min-h-11" onclick={() => escalaAmplia = !escalaAmplia}>{amplia ? 'Escala corta' : 'Ampliar escala'}</button>
					{/if}
					<span>{fin}%</span>
				</div>
			</div>
		{/if}
		<div class="flex flex-wrap items-center gap-x-2">
			{#if modoPersonalizado}
				<p class="text-sm text-ink-muted">Con tus dos cifras podemos calcular el cambio real. Para ver PIB, población y pagos, vuelve al ejemplo.</p>
				<button
					type="button"
					onclick={restablecerEjemplo}
					class="min-h-11 text-sm font-medium text-accent hover:underline"
				>
					Volver al ejemplo
				</button>
			{:else}
				<span class="flex min-h-11 items-center text-sm text-ink-muted">
					{corte} frente al mismo mes del año anterior
				</span>
			{/if}
		</div>
	</div>
	{#if !entradaValida}
		<p role="alert" class="self-center text-alert">
			Escribe una variación entre −90 % y 300 % y una inflación entre −20 % y 150 %.
		</p>
	{:else}
	<div class="min-w-0 space-y-3 sm:space-y-5 self-center" aria-live="polite">
		<h3 class="text-xl font-semibold">{preguntas[lenteActiva]}</h3>
		{#if tituloPersonalizado}<p class="font-semibold">{tituloPersonalizado}</p>{/if}
		<p class="eyebrow">
			{#if !modoPersonalizado && lenteActiva === 'pagado'}Ya pagado
			{:else if !modoPersonalizado && lenteActiva === 'percapita'}Variación real por persona
			{:else}{lenteActiva === 'nominal' ? 'Variación anunciada' : 'Variación real'}{/if}
		</p>
		<p class="font-display text-5xl font-bold tracking-tight text-accent sm:text-6xl">
			{#if !modoPersonalizado && lenteActiva === 'pagado'}{formatPorcentaje(claimActual.pagadoPct)}
			{:else if !modoPersonalizado && lenteActiva === 'percapita'}{formatPorcentaje(claimActual.perCapitaVariacionPct, { conSigno: true })}
			{:else}{formatPorcentaje(lenteActiva === 'nominal' ? nominalPct : realPct, { decimales:2, conSigno: true })}{/if}
		</p>
		{#if esVariacion}
			<p class="relato">Un cambio de <strong class="dato">{formatPorcentaje(nominalPct,{conSigno:true,decimales:2})}</strong> con una inflación del {formatPorcentaje(inflacionPct,{decimales:2})} significa que el poder de compra
				<strong class={realPct < 0 ? 'alerta' : 'dato'}>{realPct === 0 ? 'se mantiene' : (realPct < 0 ? 'baja ' : 'sube ') + formatPorcentaje(Math.abs(realPct),{decimales:2})}</strong>.</p>
		{:else}
			<p class="relato">{veredictoTexto}</p>
		{/if}
		{#if esVariacion}
			<section class="my-5 space-y-3 text-sm" aria-label="Ejemplo de compra">
				<h3 class="text-base font-semibold">¿Y en una compra de $100.000?</h3>
				{#each [costo,dinero] as valor,i}
					<div>
						<p class="mb-1 flex justify-between gap-2">{i ? 'Con el cambio tendrías' : 'La misma compra costaría'} <strong class="num">{formatCOP(valor)}</strong></p>
						<div class="track" aria-hidden="true"><span class={i ? 'bg-accent' : 'bg-night'} style:width={valor / Math.max(costo,dinero) * 100+'%'}></span></div>
					</div>
				{/each}
				<p class="text-base font-semibold" aria-live="polite"><span class={saldo < 0 ? 'alerta' : 'dato'}>{saldo < 0 ? 'Te faltarían' : saldo ? 'Te sobrarían' : 'La compra te alcanza justo'}{saldo ? ' '+formatCOP(Math.abs(saldo)) : ''}</span></p>
			</section>
			<details class="text-sm">
				<summary class="vinculo py-2">Cómo sale la cuenta</summary>
				{#if !modoPersonalizado}<p class="mt-2 break-words">Presupuesto del mismo mes · {formatCOP(claimActual.anterior)} → {formatCOP(claimActual.monto)}. El cálculo usa los montos completos.</p>{/if}
				<p class="mt-2">Dividimos la diferencia por el nuevo costo para medir el cambio de poder de compra.</p>
			</details>
			<p class="text-sm text-ink-muted">Frente a lo anunciado · <strong class={brechaPP < 0 ? 'alerta' : 'hallazgo'}>{formatPP(brechaPP, {completo:true})}</strong></p>
		{:else if lenteActiva !== 'pagado'}
		{#each barras as valor, i}
			<div class="space-y-2">
				<p class="flex justify-between gap-2">
					{etiquetas[i]}
					<strong>{formatPorcentaje(valor, { decimales: 2, conSigno: true })}</strong>
				</p>
				<div class="track relative" aria-hidden="true">
					<span class={i ? 'bg-accent' : 'bg-night'}
						style:margin-left={(Math.min(0, valor) - minimo) / rango * 100 + '%'}
						style:width={Math.abs(valor) / rango * 100 + '%'}></span>
					{#if minimo < 0}<i class="absolute inset-y-0 border-l" style:left={-minimo / rango * 100 + '%'}></i>{/if}
				</div>
			</div>
		{/each}
		<p class="text-sm font-semibold text-ink-muted">Diferencia · <strong class="hallazgo">{formatPP(barras[1] - barras[0], {completo:true, decimales: 2})}</strong></p>
		{:else}
		<div class="mt-8">
			<div class="mb-2 flex items-center justify-between text-xs font-medium text-ink-muted">
				<span>Ejecución de la cifra ({claimActual.montoRefLabel})</span>
				<span class="num font-semibold text-ok">{formatPorcentaje(claimActual.pagadoPct)} ya pagado</span>
			</div>
			<div class="flex h-3 w-full overflow-hidden rounded-full bg-bg ring-1 ring-border">
				<div class="anim-bar-smooth h-full bg-ok" style={`width: ${claimActual.pagadoPct}%`}></div>
				<div
					class="anim-bar-smooth h-full bg-accent/65"
					style={`width: ${(claimActual.comprometidoPct - claimActual.pagadoPct).toFixed(1)}%`}
				></div>
			</div>
			<div class="mt-2 grid grid-cols-3 text-xs">
				<div>
					<span class="block text-ink-subtle">En papel</span>
					<span class="num font-semibold text-ink">100%</span>
				</div>
				<div class="text-center">
					<span class="block text-ink-subtle">Con contrato</span>
					<span class="num font-semibold text-accent">{formatPorcentaje(claimActual.comprometidoPct)}</span>
				</div>
				<div class="text-right">
					<span class="block text-ink-subtle">Ya pagado</span>
					<span class="num font-semibold text-ok">{formatPorcentaje(claimActual.pagadoPct)}</span>
				</div>
			</div>
		</div>
		{/if}
	</div>
	<div class="lg:col-span-2">
	{#if esVariacion}
	<div class="mt-10">
		<h3 class="font-display text-lg font-semibold">¿Y si tu ingreso cambiara en la misma proporción?</h3>
		<div class="mt-3"><IngresoHogar bind:ingreso={baseHogar} /></div>
		<div class="mt-3 grid sm:gap-3 sm:grid-cols-3">
			<div class="flex items-center justify-between gap-3 py-2 sm:block">
				<span class="block text-sm text-ink-muted">Cambio real</span>
				<span class={`num font-display text-lg font-bold ${hogarReal < 0 ? 'text-alert' : 'text-ok'}`}>
					{formatCOP(hogarRealAnim.valor)}
				</span>
			</div>
			<div class="flex items-center justify-between gap-3 py-2 sm:block">
				<span class="block text-sm text-ink-muted">Cambio antes de inflación</span>
				<span class="num font-display text-lg font-bold text-ink">
					{formatCOP(hogarNominalAnim.valor)}
				</span>
			</div>
			<div class="flex items-center justify-between gap-3 py-2 sm:block">
				<span class="block text-sm text-ink-muted">Diferencia por inflación</span>
				<span class="num font-display text-lg font-bold text-warn">
					{formatCOP(hogarComidoAnim.valor)}
				</span>
			</div>
		</div>
	</div>

	{/if}
	<!-- Fuente y enlace -->
	<div class="mt-5 flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
		<p class="text-xs text-ink-subtle">
			{#if esVariacion}<a class="vinculo" href="/metodologia#fisher">Cómo descontamos la inflación</a>{/if}
			<span class="mx-1 text-border">·</span>
			{#if modoPersonalizado}Simulación personal{:else}<a class="vinculo" href={urlPGN}>PGN ↗</a> · <a class="vinculo" href={datos.referencia.urlIpc}>DANE ↗</a> · {corte}{/if}
			<a href="/metodologia" class="text-accent underline">Ver fuentes</a>
		</p>

			{#if esVariacion}
			<a
			href={enlaceTarjeta}
			class="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-bg transition-colors hover:bg-blue-800 sm:text-sm"
		>
			<svg
				class="h-4 w-4"
				viewBox="0 0 24 24"
				fill="none"
				stroke="currentColor"
				stroke-width="2"
				stroke-linecap="round"
				stroke-linejoin="round"
				aria-hidden="true"
			>
				<circle cx="18" cy="5" r="3"></circle>
				<circle cx="6" cy="12" r="3"></circle>
				<circle cx="18" cy="19" r="3"></circle>
				<path d="m8.59 13.51 6.83 3.98"></path>
				<path d="m15.41 6.51-6.82 3.98"></path>
			</svg>
			Compartir ajuste por inflación
		</a>
		{:else}
			<a class="vinculo" href={'/tarjeta?dato=' + (claimActual.id === 'deuda' ? 'deuda-publica' : 'ejecucion-pgn')}>Ver tarjeta de referencia →</a>
		{/if}
	</div>
	</div>
	{/if}
</section>

<style>
	input, select { min-height: 44px; background: white; font-size: 1rem; }
</style>
