<script lang="ts">
	import { variacionRealPct } from '../../lib/calculo';
	import { formatCOP, formatPorcentaje, formatPP } from '../../lib/format';
	import { crearNumeroAnimado } from '../../lib/tween.svelte';

	type LenteId = 'nominal' | 'real' | 'pib' | 'percapita' | 'pagado';

	interface Afirmacion {
		id: string;
		etiqueta: string;
		nominalPct: number;
		inflacionPct: number;
		montoRefLabel: string;
		pibAntesPct: number;
		pibActualPct: number;
		pibDeltaPP: number;
		perCapitaLabel: string;
		perCapitaVariacionPct: number;
		apropiadoPct: number;
		comprometidoPct: number;
		pagadoPct: number;
		fuenteLabel: string;
	}

	const INFLACION_BASE_2026 = 7.11;
	const POBLACION_2026_MILLONES = 53.1;

	const afirmaciones: Afirmacion[] = [
		{
			id: 'presupuesto',
			etiqueta: 'El presupuesto subió +8,4% este año',
			nominalPct: 8.4,
			inflacionPct: INFLACION_BASE_2026,
			montoRefLabel: '$543,2 billones',
			pibAntesPct: 28.9,
			pibActualPct: 28.5,
			pibDeltaPP: -0.4,
			perCapitaLabel: '$10.230.000/hab.',
			perCapitaVariacionPct: 0.3,
			apropiadoPct: 100.0,
			comprometidoPct: 81.0,
			pagadoPct: 68.2,
			fuenteLabel: 'MinHacienda PGN · DANE IPC · BanRep',
		},
		{
			id: 'educacion',
			etiqueta: 'Destinamos $78,8 billones a educación',
			nominalPct: 11.2,
			inflacionPct: INFLACION_BASE_2026,
			montoRefLabel: '$78,8 billones',
			pibAntesPct: 4.0,
			pibActualPct: 4.1,
			pibDeltaPP: 0.1,
			perCapitaLabel: '$1.484.000/hab.',
			perCapitaVariacionPct: 2.9,
			apropiadoPct: 100.0,
			comprometidoPct: 84.5,
			pagadoPct: 72.4,
			fuenteLabel: 'MinHacienda PGN (5phs-yqfw) · PTE',
		},
		{
			id: 'deuda',
			etiqueta: 'Recibimos la deuda más alta jamás vista',
			nominalPct: 7.7,
			inflacionPct: INFLACION_BASE_2026,
			montoRefLabel: '58,4% del PIB',
			pibAntesPct: 54.2,
			pibActualPct: 58.4,
			pibDeltaPP: 4.2,
			perCapitaLabel: '$18.800.000/hab.',
			perCapitaVariacionPct: -0.3,
			apropiadoPct: 100.0,
			comprometidoPct: 96.4,
			pagadoPct: 94.1,
			fuenteLabel: 'BanRep SUAMECA · Crédito Público',
		},
		{
			id: 'region',
			etiqueta: 'Invertimos $2,4 billones en infraestructura regional',
			nominalPct: 6.5,
			inflacionPct: INFLACION_BASE_2026,
			montoRefLabel: '$2,4 billones',
			pibAntesPct: 0.22,
			pibActualPct: 0.13,
			pibDeltaPP: -0.1,
			perCapitaLabel: '$304.000/hab.',
			perCapitaVariacionPct: -1.4,
			apropiadoPct: 100.0,
			comprometidoPct: 74.8,
			pagadoPct: 59.3,
			fuenteLabel: 'DNP TerriData · DANE Proyecciones',
		},
	];

	const lentes: { id: LenteId; etiqueta: string; oficial: string }[] = [
		{ id: 'nominal', etiqueta: 'Sin inflación', oficial: 'Nominal' },
		{ id: 'real', etiqueta: 'A plata de hoy', oficial: 'Real (IPC)' },
		{ id: 'pib', etiqueta: '% del PIB', oficial: 'Tamaño economía' },
		{ id: 'percapita', etiqueta: 'Por persona', oficial: 'Per cápita' },
		{ id: 'pagado', etiqueta: 'En papel vs. Ya pagado', oficial: 'Ejecución caja' },
	];

	const presetsHogar = [
		{ valor: 2_000_000, etiqueta: '$2M' },
		{ valor: 4_000_000, etiqueta: '$4M' },
		{ valor: 8_000_000, etiqueta: '$8M' },
	] as const;

	let claimId = $state('presupuesto');
	let lenteActiva = $state<LenteId>('real');
	let modoPersonalizado = $state(false);
	let tituloPersonalizado = $state<string | null>(null);
	let nominalInput = $state('8.4');
	let inflacionInput = $state('7.11');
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
		lenteActiva = detail.lente;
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
			? Math.max(-20, Math.min(150, parsearNumeroSeguro(inflacionInput, INFLACION_BASE_2026)))
			: claimActual.inflacionPct,
	);

	const realExacto = $derived(variacionRealPct(nominalPct, inflacionPct));
	const realPct = $derived(Math.round(realExacto * 10) / 10);
	const brechaPP = $derived(Math.round((realPct - nominalPct) * 10) / 10);

	const hogarNominal = $derived(Math.round(baseHogar * (nominalPct / 100)));
	const hogarReal = $derived(Math.round(baseHogar * (realPct / 100)));
	const hogarComidoInflacion = $derived(hogarNominal - hogarReal);

	const nominalAnim = crearNumeroAnimado(() => nominalPct, 340);
	const realAnim = crearNumeroAnimado(() => realPct, 340);
	const brechaAnim = crearNumeroAnimado(() => brechaPP, 340);
	const hogarRealAnim = crearNumeroAnimado(() => hogarReal, 340);
	const hogarNominalAnim = crearNumeroAnimado(() => hogarNominal, 340);
	const hogarComidoAnim = crearNumeroAnimado(() => hogarComidoInflacion, 340);

	const barraRealAncho = $derived.by(() => {
		if (nominalPct <= 0 || realPct <= 0) return 0;
		return Math.min(100, Math.max(4, Math.round((realPct / nominalPct) * 100)));
	});

	const barraInflacionAncho = $derived.by(() => {
		if (nominalPct <= 0) return 0;
		return Math.max(0, 100 - barraRealAncho);
	});

	const tituloDato = $derived(
		modoPersonalizado
			? (tituloPersonalizado ??
				`Dato comprobado: ${formatPorcentaje(nominalPct, { conSigno: true })} nominal`)
			: claimActual.etiqueta,
	);

	const veredictoTexto = $derived.by(() => {
		const nomFmt = formatPorcentaje(nominalPct, { conSigno: true });
		const realFmt = formatPorcentaje(realPct, { conSigno: true });
		const infFmt = formatPorcentaje(inflacionPct, { decimales: 2 });
		const brechaFmt = formatPP(brechaPP);

		if (lenteActiva === 'nominal') {
			return `Sin descontar inflación, el dato marca ${nomFmt}. Pero los precios subieron ${infFmt} este año, así que mirar solo el número nominal infla cuánto creció de verdad.`;
		}
		if (lenteActiva === 'pib') {
			if (modoPersonalizado) {
				return `Con inflación de ${infFmt}, un alza nominal de ${nomFmt} equivale a ${realFmt} real (${brechaFmt}). Para saber si creció como % del PIB, hay que compararla con el crecimiento total de la economía.`;
			}
			const deltaFmt = formatPP(claimActual.pibDeltaPP);
			if (claimId === 'deuda') {
				return `Como % del PIB la deuda pasó de ${formatPorcentaje(claimActual.pibAntesPct)} (2022) a ${formatPorcentaje(claimActual.pibActualPct)} (Dic 2026): ${deltaFmt}, aunque sigue por debajo del pico de pandemia (61,4% en 2020).`;
			}
			return `Comparado con el tamaño de la economía (% del PIB), pasó de ${formatPorcentaje(claimActual.pibAntesPct)} a ${formatPorcentaje(claimActual.pibActualPct)} (${deltaFmt}).`;
		}
		if (lenteActiva === 'percapita') {
			if (modoPersonalizado) {
				return `Si divides ${realFmt} real entre una población que crece cerca de 0,9% anual (${formatPorcentaje(POBLACION_2026_MILLONES, { decimales: 1 }).replace('%', 'M')} hab.), la mejora por persona es todavía menor.`;
			}
			return `Dividido entre la población (${POBLACION_2026_MILLONES.toFixed(1).replace('.', ',')}M hab. DANE), equivale a ${claimActual.perCapitaLabel} con una variación real de ${formatPorcentaje(claimActual.perCapitaVariacionPct, { conSigno: true })} por persona.`;
		}
		if (lenteActiva === 'pagado') {
			if (modoPersonalizado) {
				return `Antes de celebrar un alza de ${nomFmt}, revisa si está solo en el papel (apropiado), con contrato (comprometido) o ya pagado en caja. En el PGN nacional solo el 68,2% ya se pagó.`;
			}
			const rezago = Math.round((100 - claimActual.pagadoPct) * 10) / 10;
			return `Del 100% anunciado en el papel, ${formatPorcentaje(claimActual.comprometidoPct)} tiene contrato y ${formatPorcentaje(claimActual.pagadoPct)} ya está pagado en caja (${formatPorcentaje(rezago)} sigue sin girar).`;
		}
		if (realPct < 0) {
			return `Aunque suene a subida (${nomFmt}), al descontar la inflación de ${infFmt} en realidad cayó ${realFmt} a plata de hoy (${brechaFmt} se los comió la inflación).`;
		}
		return `Sin inflación dice ${nomFmt}, pero a plata de hoy solo creció ${realFmt}: ${brechaFmt} se los comió la inflación (IPC ${infFmt}).`;
	});

	const enlaceTarjeta = $derived.by(() => {
		const datoCorto = `${tituloDato} → ${formatPorcentaje(realPct, { conSigno: true })} real (${formatPP(brechaPP)})`;
		const params = new URLSearchParams({
			dato: datoCorto,
			tema: 'claro',
			nominal: formatPorcentaje(nominalPct, { conSigno: true }),
			real: formatPorcentaje(realPct, { conSigno: true }),
			brecha: `${formatPP(brechaPP)} se los comió la inflación`,
		});
		return `/tarjeta?${params.toString()}`;
	});

	function seleccionarAfirmacion(id: string) {
		claimId = id;
		modoPersonalizado = false;
		tituloPersonalizado = null;
		const encontrada = afirmaciones.find((a) => a.id === id);
		if (encontrada) {
			nominalInput = String(encontrada.nominalPct);
			inflacionInput = String(encontrada.inflacionPct);
		}
	}

	function alCambiarNominal(valor: string) {
		nominalInput = valor;
		modoPersonalizado = true;
	}

	function alCambiarInflacion(valor: string) {
		inflacionInput = valor;
		modoPersonalizado = true;
	}

	function restablecerEjemplo() {
		modoPersonalizado = false;
		tituloPersonalizado = null;
		nominalInput = String(claimActual.nominalPct);
		inflacionInput = String(claimActual.inflacionPct);
	}
</script>

<section
	aria-labelledby="comprobador-titulo"
	class="rounded-2xl border border-border bg-bg p-5 sm:p-7"
>
	<!-- Encabezado y selector -->
	<div class="flex flex-col gap-4 border-b border-border pb-5 lg:flex-row lg:items-end lg:justify-between">
		<div class="space-y-1">
			<h2 id="comprobador-titulo" class="font-display text-xl font-semibold text-ink sm:text-2xl">
				¿Escuchaste un dato? Compruébalo
			</h2>
			<p class="text-sm text-ink-muted">
				Elige una frase frecuente o escribe tu propio porcentaje para ver qué cambia al ajustar el lente.
			</p>
		</div>

		<div class="flex w-full flex-col gap-2 sm:flex-row sm:items-end lg:w-auto">
			<div class="flex-1 sm:w-80">
				<label for="selector-afirmacion" class="mb-1 block text-xs font-medium text-ink-subtle">
					Afirmación del debate público
				</label>
				<select
					id="selector-afirmacion"
					value={claimId}
					onchange={(e) => seleccionarAfirmacion((e.currentTarget as HTMLSelectElement).value)}
					class="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink focus:border-accent focus:bg-bg focus:outline-none focus:ring-2 focus:ring-accent/20"
				>
					{#each afirmaciones as a (a.id)}
						<option value={a.id}>{a.etiqueta}</option>
					{/each}
				</select>
			</div>
		</div>
	</div>

	<!-- Input libre de cifra -->
	<div class="mt-4 grid gap-3 rounded-xl border border-border bg-surface p-3.5 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
		<div>
			<label for="input-nominal" class="mb-1 block text-xs font-medium text-ink-subtle">
				Variación nominal que escuchaste (%)
			</label>
			<input
				id="input-nominal"
				type="number"
				step="0.1"
				min="-90"
				max="300"
				value={nominalInput}
				oninput={(e) => alCambiarNominal((e.currentTarget as HTMLInputElement).value)}
				class="num w-full rounded-lg border border-border bg-bg px-3 py-1.5 text-sm font-semibold text-ink focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
				placeholder="Ej: 8.4"
			/>
		</div>
		<div>
			<label for="input-inflacion" class="mb-1 block text-xs font-medium text-ink-subtle">
				Inflación anual IPC usada (%)
			</label>
			<input
				id="input-inflacion"
				type="number"
				step="0.01"
				min="-20"
				max="150"
				value={inflacionInput}
				oninput={(e) => alCambiarInflacion((e.currentTarget as HTMLInputElement).value)}
				class="num w-full rounded-lg border border-border bg-bg px-3 py-1.5 text-sm font-semibold text-ink focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
				placeholder="7.11"
			/>
		</div>
		<div class="flex items-center gap-2">
			{#if modoPersonalizado}
				<button
					type="button"
					onclick={restablecerEjemplo}
					class="cursor-pointer whitespace-nowrap rounded-lg border border-border bg-bg px-3 py-1.5 text-xs font-semibold text-ink-muted transition-colors hover:border-ink-subtle hover:text-ink"
				>
					Volver al ejemplo
				</button>
			{:else}
				<span class="whitespace-nowrap rounded-lg border border-border bg-bg px-2.5 py-1.5 text-[11px] font-medium text-ink-subtle">
					Dato de referencia
				</span>
			{/if}
		</div>
	</div>

	<!-- Toggles de lente -->
	<div
		role="tablist"
		aria-label="Lente de verificación"
		class="mt-5 flex flex-wrap gap-2"
	>
		{#each lentes as lente (lente.id)}
			{@const activa = lenteActiva === lente.id}
			<button
				type="button"
				role="tab"
				aria-selected={activa}
				onclick={() => (lenteActiva = lente.id)}
				class={`cursor-pointer rounded-lg border px-3.5 py-2 text-left text-xs font-semibold transition-colors sm:text-sm ${
					activa
						? 'border-accent bg-accent text-bg'
						: 'border-border bg-bg text-ink-muted hover:border-ink-subtle hover:text-ink'
				}`}
			>
				<span>{lente.etiqueta}</span>
				<span
					class={`ml-1.5 hidden text-[11px] font-normal sm:inline ${
						activa ? 'text-blue-100' : 'text-ink-subtle'
					}`}
				>
					({lente.oficial})
				</span>
			</button>
		{/each}
	</div>

	<!-- Banner veredicto OJO AL DATO -->
	<div
		class="mt-5 flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 sm:flex-row sm:items-start"
		role="status"
		aria-live="polite"
	>
		<span class="inline-flex w-fit shrink-0 items-center gap-1.5 rounded-full border border-amber-200 bg-bg px-2.5 py-1 text-[11px] font-bold tracking-wide text-warn">
			<svg
				class="h-3.5 w-3.5"
				viewBox="0 0 24 24"
				fill="none"
				stroke="currentColor"
				stroke-width="2.2"
				stroke-linecap="round"
				stroke-linejoin="round"
				aria-hidden="true"
			>
				<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"></path>
				<path d="M12 9v4"></path>
				<path d="M12 17h.01"></path>
			</svg>
			OJO AL DATO
		</span>
		<p class="num text-sm leading-relaxed text-ink sm:text-[15px]">
			{veredictoTexto}
		</p>
	</div>

	<!-- Comparativa principal: Sin inflación vs. A plata de hoy -->
	<div class="mt-5 grid gap-4 md:grid-cols-3">
		<div
			class={`rounded-xl border p-4 transition-colors ${
				lenteActiva === 'nominal'
					? 'border-accent bg-blue-50/40'
					: 'border-border bg-bg'
			}`}
		>
			<p class="text-xs font-medium text-ink-subtle">
				Sin inflación <span class="text-ink-subtle">(Nominal)</span>
			</p>
			<p class="num mt-1 font-display text-3xl font-bold tracking-tight text-ink">
				{formatPorcentaje(nominalAnim.valor, { conSigno: true })}
			</p>
			<p class="mt-1 text-xs text-ink-muted">
				El titular tal como suele anunciarse en pesos corrientes.
			</p>
		</div>

		<div
			class={`rounded-xl border p-4 transition-colors ${
				lenteActiva === 'real'
					? 'border-accent bg-blue-50/40'
					: 'border-border bg-bg'
			}`}
		>
			<p class="text-xs font-medium text-ink-subtle">
				A plata de hoy <span class="text-ink-subtle">(Real IPC)</span>
			</p>
			<p
				class={`num mt-1 font-display text-3xl font-bold tracking-tight ${
					realPct < 0 ? 'text-alert' : 'text-accent'
				}`}
			>
				{formatPorcentaje(realAnim.valor, { conSigno: true })}
			</p>
			<p class="mt-1 text-xs text-ink-muted">
				Descontando la inflación anual de <span class="num font-medium text-ink">{formatPorcentaje(inflacionPct, { decimales: 2 })}</span>.
			</p>
		</div>

		<div class="rounded-xl border border-amber-200/80 bg-surface p-4">
			<p class="text-xs font-medium text-ink-subtle">Brecha por inflación</p>
			<p class="num mt-1 font-display text-3xl font-bold tracking-tight text-warn">
				{formatPP(brechaAnim.valor)}
			</p>
			<p class="mt-1 text-xs text-ink-muted">
				se los comió la inflación
			</p>
		</div>
	</div>

	<!-- Barra visual proporcional cuando la variación nominal es positiva -->
	{#if nominalPct > 0}
		<div class="mt-4 space-y-1.5" aria-hidden="true">
			<div class="flex h-3 w-full overflow-hidden rounded-full bg-surface ring-1 ring-border">
				<div
					class="anim-bar-smooth h-full bg-accent"
					style={`width: ${barraRealAncho}%`}
				></div>
				<div
					class="anim-bar-smooth h-full bg-amber-400"
					style={`width: ${barraInflacionAncho}%`}
				></div>
			</div>
			<div class="flex flex-wrap items-center justify-between gap-2 text-[11px] text-ink-subtle">
				<span class="inline-flex items-center gap-1.5">
					<span class="h-2 w-2 rounded-full bg-accent"></span>
					<span class="num font-medium text-ink">
						{realPct > 0 ? `${formatPorcentaje(realPct, { conSigno: true })} crecimiento real` : 'Sin ganancia real'}
					</span>
				</span>
				<span class="inline-flex items-center gap-1.5">
					<span class="h-2 w-2 rounded-full bg-amber-400"></span>
					<span class="num font-medium text-warn">
						{formatPP(brechaPP)} se los comió la inflación
					</span>
				</span>
			</div>
		</div>
	{/if}

	<!-- Detalle extra según lente secundaria -->
	{#if lenteActiva === 'pagado' && !modoPersonalizado}
		<div class="mt-4 rounded-xl border border-border bg-surface p-4">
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

	<!-- Equivalencia Modo Casa -->
	<div class="mt-5 rounded-xl border border-border bg-surface p-4">
		<div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
			<div>
				<p class="font-display text-sm font-semibold text-ink">
					Modo Casa — ¿cómo se siente en tu bolsillo?
				</p>
				<p class="text-xs text-ink-subtle">
					Traduce {formatPorcentaje(nominalPct, { conSigno: true })} nominal vs. {formatPorcentaje(realPct, { conSigno: true })} real sobre un hogar de:
				</p>
			</div>
			<div class="flex items-center gap-1.5" role="group" aria-label="Base de ingreso mensual para Modo Casa">
				{#each presetsHogar as preset (preset.valor)}
					{@const activo = baseHogar === preset.valor}
					<button
						type="button"
						aria-pressed={activo}
						onclick={() => (baseHogar = preset.valor)}
						class={`num cursor-pointer rounded-lg border px-3 py-1 text-xs font-semibold transition-colors ${
							activo
								? 'border-accent bg-accent text-bg'
								: 'border-border bg-bg text-ink-muted hover:border-ink-subtle hover:text-ink'
						}`}
					>
						{preset.etiqueta}
					</button>
				{/each}
			</div>
		</div>

		<div class="mt-3 grid gap-3 sm:grid-cols-3">
			<div class="rounded-lg border border-border bg-bg px-3.5 py-2.5">
				<span class="block text-[11px] text-ink-subtle">Aumento real</span>
				<span class={`num font-display text-lg font-bold ${hogarReal < 0 ? 'text-alert' : 'text-ok'}`}>
					{formatCOP(hogarRealAnim.valor)}
				</span>
			</div>
			<div class="rounded-lg border border-border bg-bg px-3.5 py-2.5">
				<span class="block text-[11px] text-ink-subtle">Aumento nominal anunciado</span>
				<span class="num font-display text-lg font-bold text-ink">
					{formatCOP(hogarNominalAnim.valor)}
				</span>
			</div>
			<div class="rounded-lg border border-border bg-bg px-3.5 py-2.5">
				<span class="block text-[11px] text-ink-subtle">Lo que se comió la inflación</span>
				<span class="num font-display text-lg font-bold text-warn">
					{formatCOP(hogarComidoAnim.valor)}
				</span>
			</div>
		</div>
	</div>

	<!-- Pie auditable + enlace a tarjeta compartible -->
	<div class="mt-5 flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
		<p class="text-xs text-ink-subtle">
			Fórmula Fisher: <code class="rounded bg-surface px-1.5 py-0.5 text-[11px] text-ink-muted">((1 + nom) / (1 + IPC) − 1) × 100</code>
			<span class="mx-1 text-border">·</span>
			<span>{modoPersonalizado ? 'Simulación con cifras ingresadas por ti' : claimActual.fuenteLabel}</span>
		</p>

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
			Armar tarjeta para WhatsApp
		</a>
	</div>
</section>
