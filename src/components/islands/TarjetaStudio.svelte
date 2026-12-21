<script lang="ts">
	import type { TarjetaFormato, TarjetaTema } from '../../lib/schemas';
	import {
		construirPayloadPersonalizado,
		construirPayloadTarjeta,
		construirTarjetaSvg,
		normalizarFormato,
		normalizarTema,
		obtenerPresetTarjeta,
		TARJETA_DIMENSIONES,
		TARJETA_PERSONALIZADA_ID,
		TARJETAS_PRESET,
		tieneParamsPersonalizados,
	} from '../../lib/tarjeta-svg';

	interface Props {
		datoInicial?: string;
		nominalInicial?: string;
		realInicial?: string;
		brechaInicial?: string;
		formatoInicial?: TarjetaFormato;
		temaInicial?: TarjetaTema;
		incluirCasaInicial?: boolean;
	}

	const {
		datoInicial = TARJETAS_PRESET[0].id,
		nominalInicial = '',
		realInicial = '',
		brechaInicial = '',
		formatoInicial = '1:1',
		temaInicial = 'claro',
		incluirCasaInicial = true,
	}: Props = $props();

	const iniciaPersonalizado = tieneParamsPersonalizados({
		dato: datoInicial,
		nominal: nominalInicial,
		real: realInicial,
		brecha: brechaInicial,
	});

	let datoId = $state(iniciaPersonalizado ? TARJETAS_PRESET[0].id : obtenerPresetTarjeta(datoInicial).id);
	let modoPersonalizado = $state(iniciaPersonalizado);
	let datoCustom = $state(iniciaPersonalizado ? datoInicial : '');
	let nominalCustom = $state(nominalInicial);
	let realCustom = $state(realInicial);
	let brechaCustom = $state(brechaInicial);
	let formato = $state<TarjetaFormato>(normalizarFormato(formatoInicial));
	let tema = $state<TarjetaTema>(normalizarTema(temaInicial));
	let incluirCasa = $state(incluirCasaInicial);
	let descargandoPng = $state(false);
	let aviso = $state<{ texto: string; tipo: 'ok' | 'error' } | null>(null);
	let urlSincronizada = $state(false);
	let avisoTimer: ReturnType<typeof setTimeout> | undefined;

	const formatos: readonly {
		valor: TarjetaFormato;
		etiqueta: string;
		subtitulo: string;
	}[] = [
		{ valor: '1:1', etiqueta: 'WhatsApp 1:1', subtitulo: '1080×1080' },
		{ valor: '9:16', etiqueta: 'Historia 9:16', subtitulo: '1080×1920' },
		{ valor: '16:9', etiqueta: 'Post X 16:9', subtitulo: '1200×630' },
	];

	const temas: readonly { valor: TarjetaTema; etiqueta: string }[] = [
		{ valor: 'claro', etiqueta: 'Claro' },
		{ valor: 'oscuro', etiqueta: 'Oscuro' },
	];

	const hayDatoPersonalizado = $derived(
		tieneParamsPersonalizados({
			dato: datoCustom,
			nominal: nominalCustom,
			real: realCustom,
			brecha: brechaCustom,
		}),
	);

	const dimensiones = $derived(TARJETA_DIMENSIONES[formato]);

	const payloadActual = $derived(
		modoPersonalizado
			? construirPayloadPersonalizado({
					dato: datoCustom,
					nominal: nominalCustom,
					real: realCustom,
					brecha: brechaCustom,
					formato,
					tema,
					incluirCasa,
				})
			: construirPayloadTarjeta({
					dato: datoId,
					formato,
					tema,
					incluirCasa,
				}),
	);

	const svgActual = $derived(construirTarjetaSvg(payloadActual));

	const svgPreviewSrc = $derived(
		`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgActual)}`,
	);

	const queryParams = $derived.by(() => {
		const params = new URLSearchParams();
		if (modoPersonalizado) {
			params.set('dato', datoCustom.trim() || TARJETA_PERSONALIZADA_ID);
			if (nominalCustom.trim()) params.set('nominal', nominalCustom.trim());
			if (realCustom.trim()) params.set('real', realCustom.trim());
			if (brechaCustom.trim()) params.set('brecha', brechaCustom.trim());
		} else {
			params.set('dato', datoId);
		}
		params.set('formato', formato);
		params.set('tema', tema);
		params.set('casa', incluirCasa ? '1' : '0');
		return params.toString();
	});

	const apiSvgUrl = $derived(`/api/tarjeta.svg?${queryParams}`);

	const archivoBase = $derived(
		`colombobos-${modoPersonalizado ? TARJETA_PERSONALIZADA_ID : datoId}-${formato.replace(':', 'x')}-${tema}`,
	);

	const selectValor = $derived(modoPersonalizado ? TARJETA_PERSONALIZADA_ID : datoId);

	const previewMaxClass = $derived(
		formato === '9:16'
			? 'max-w-[300px] sm:max-w-[330px]'
			: formato === '16:9'
				? 'max-w-[600px]'
				: 'max-w-[460px]',
	);

	const aspectStyle = $derived(
		formato === '9:16' ? '9 / 16' : formato === '16:9' ? '1200 / 630' : '1 / 1',
	);

	// Lee parámetros iniciales de la URL solo una vez al montar en cliente.
	$effect(() => {
		if (typeof window === 'undefined' || urlSincronizada) return;
		const params = new URLSearchParams(window.location.search);
		const datoParam = params.get('dato');
		const nominalParam = params.get('nominal');
		const realParam = params.get('real');
		const brechaParam = params.get('brecha');
		const formatoParam = params.get('formato');
		const temaParam = params.get('tema');
		const casaParam = params.get('casa');

		if (
			tieneParamsPersonalizados({
				dato: datoParam,
				nominal: nominalParam,
				real: realParam,
				brecha: brechaParam,
			})
		) {
			modoPersonalizado = true;
			datoCustom = datoParam ?? '';
			nominalCustom = nominalParam ?? '';
			realCustom = realParam ?? '';
			brechaCustom = brechaParam ?? '';
		} else if (datoParam) {
			modoPersonalizado = false;
			datoId = obtenerPresetTarjeta(datoParam).id;
		}
		if (formatoParam) formato = normalizarFormato(formatoParam);
		if (temaParam) tema = normalizarTema(temaParam);
		if (casaParam === '0' || casaParam === 'false') incluirCasa = false;
		if (casaParam === '1' || casaParam === 'true') incluirCasa = true;

		urlSincronizada = true;
	});

	function seleccionarPreset(id: string) {
		modoPersonalizado = false;
		datoId = obtenerPresetTarjeta(id).id;
	}

	function activarPersonalizado() {
		if (!hayDatoPersonalizado) return;
		modoPersonalizado = true;
	}

	function manejarCambioSelect(event: Event) {
		const target = event.currentTarget as HTMLSelectElement;
		if (target.value === TARJETA_PERSONALIZADA_ID) {
			activarPersonalizado();
		} else {
			seleccionarPreset(target.value);
		}
	}

	// Mantiene la barra de direcciones actualizada para que compartir la URL conserve el estado.
	$effect(() => {
		if (typeof window === 'undefined' || !urlSincronizada) return;
		const nuevaUrl = `${window.location.pathname}?${queryParams}`;
		if (`${window.location.pathname}${window.location.search}` !== nuevaUrl) {
			window.history.replaceState(null, '', nuevaUrl);
		}
	});

	$effect(() => {
		return () => {
			if (avisoTimer) clearTimeout(avisoTimer);
		};
	});

	function mostrarAviso(texto: string, tipo: 'ok' | 'error' = 'ok') {
		aviso = { texto, tipo };
		if (avisoTimer) clearTimeout(avisoTimer);
		avisoTimer = setTimeout(() => {
			aviso = null;
		}, 2800);
	}

	function descargarBlob(blob: Blob, nombreArchivo: string) {
		const url = URL.createObjectURL(blob);
		const link = document.createElement('a');
		link.href = url;
		link.download = nombreArchivo;
		document.body.appendChild(link);
		link.click();
		link.remove();
		setTimeout(() => URL.revokeObjectURL(url), 1000);
	}

	function descargarSvg() {
		try {
			const blob = new Blob([svgActual], { type: 'image/svg+xml;charset=utf-8' });
			descargarBlob(blob, `${archivoBase}.svg`);
			mostrarAviso('SVG descargado');
		} catch {
			mostrarAviso('No se pudo descargar el SVG', 'error');
		}
	}

	async function descargarPng() {
		if (descargandoPng) return;
		descargandoPng = true;

		try {
			const svgBlob = new Blob([svgActual], { type: 'image/svg+xml;charset=utf-8' });
			const svgUrl = URL.createObjectURL(svgBlob);

			try {
				const imagen = new Image();
				imagen.decoding = 'async';

				await new Promise<void>((resolve, reject) => {
					imagen.onload = () => resolve();
					imagen.onerror = () => reject(new Error('No se pudo renderizar el SVG.'));
					imagen.src = svgUrl;
				});

				const canvas = document.createElement('canvas');
				canvas.width = dimensiones.width;
				canvas.height = dimensiones.height;
				const ctx = canvas.getContext('2d');
				if (!ctx) throw new Error('Contexto 2D no disponible.');

				ctx.drawImage(imagen, 0, 0, dimensiones.width, dimensiones.height);

				const pngBlob = await new Promise<Blob | null>((resolve) =>
					canvas.toBlob(resolve, 'image/png', 1),
				);
				if (!pngBlob) throw new Error('No se pudo exportar el PNG.');

				descargarBlob(pngBlob, `${archivoBase}.png`);
				mostrarAviso('PNG descargado');
			} finally {
				URL.revokeObjectURL(svgUrl);
			}
		} catch {
			mostrarAviso('No se pudo generar el PNG', 'error');
		} finally {
			descargandoPng = false;
		}
	}

	async function copiarEnlace() {
		const url = `${window.location.origin}/tarjeta?${queryParams}`;
		try {
			if (navigator.clipboard?.writeText) {
				await navigator.clipboard.writeText(url);
			} else {
				const input = document.createElement('textarea');
				input.value = url;
				input.setAttribute('readonly', '');
				input.style.position = 'fixed';
				input.style.opacity = '0';
				document.body.appendChild(input);
				input.select();
				const ok = document.execCommand('copy');
				input.remove();
				if (!ok) throw new Error('copy-failed');
			}
			mostrarAviso('Enlace copiado');
		} catch {
			mostrarAviso('No se pudo copiar el enlace', 'error');
		}
	}
</script>

<div class="grid grid-cols-1 items-start gap-6 lg:grid-cols-12 lg:gap-8">
	<!-- Columna izquierda: Controles -->
	<aside
		aria-label="Opciones de la tarjeta"
		class="space-y-6 rounded-2xl border border-border bg-bg p-5 sm:p-6 lg:col-span-5"
	>
		<!-- Formato -->
		<fieldset class="space-y-3">
			<legend class="font-display text-sm font-semibold text-ink">Formato de salida</legend>
			<div class="grid grid-cols-3 gap-2.5" role="radiogroup" aria-label="Formato de salida">
				{#each formatos as item (item.valor)}
					{@const activo = formato === item.valor}
					<button
						type="button"
						role="radio"
						aria-checked={activo}
						onclick={() => (formato = item.valor)}
						class={`flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border px-2 py-3 text-center transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
							activo
								? 'border-accent bg-surface text-accent ring-1 ring-accent'
								: 'border-border bg-bg text-ink-muted hover:border-ink-subtle hover:bg-surface hover:text-ink'
						}`}
					>
						<span class="flex h-7 items-center justify-center" aria-hidden="true">
							{#if item.valor === '1:1'}
								<span class="block h-6 w-6 rounded-[4px] border-2 border-current bg-current/10"></span>
							{:else if item.valor === '9:16'}
								<span class="block h-7 w-4 rounded-[4px] border-2 border-current bg-current/10"></span>
							{:else}
								<span class="block h-5 w-8 rounded-[4px] border-2 border-current bg-current/10"></span>
							{/if}
						</span>
						<span class="text-xs font-semibold leading-tight">{item.etiqueta}</span>
						<span class="num text-[11px] text-ink-subtle">{item.subtitulo}</span>
					</button>
				{/each}
			</div>
		</fieldset>

		<hr class="border-border" />

		<!-- Tema -->
		<fieldset class="space-y-3">
			<legend class="font-display text-sm font-semibold text-ink">Estilo de tarjeta</legend>
			<div
				class="grid grid-cols-2 gap-1.5 rounded-xl border border-border bg-surface p-1"
				role="radiogroup"
				aria-label="Estilo de tarjeta"
			>
				{#each temas as item (item.valor)}
					{@const activo = tema === item.valor}
					<button
						type="button"
						role="radio"
						aria-checked={activo}
						onclick={() => (tema = item.valor)}
						class={`inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
							activo
								? 'border border-border bg-bg text-ink shadow-xs'
								: 'border border-transparent text-ink-muted hover:text-ink'
						}`}
					>
						<span
							class={`h-2.5 w-2.5 rounded-full border ${
								item.valor === 'oscuro'
									? 'border-ink bg-ink'
									: 'border-ink-subtle bg-bg'
							}`}
							aria-hidden="true"
						></span>
						<span>{item.etiqueta}</span>
					</button>
				{/each}
			</div>
		</fieldset>

		<hr class="border-border" />

		<!-- Selector de dato -->
		<div class="space-y-3">
			<label for="tarjeta-dato-select" class="block font-display text-sm font-semibold text-ink">
				Dato o verificación
			</label>
			<select
				id="tarjeta-dato-select"
				value={selectValor}
				onchange={manejarCambioSelect}
				class="w-full rounded-xl border border-border bg-bg px-3 py-2.5 text-sm text-ink transition-colors focus:border-accent focus:outline-2 focus:outline-offset-0 focus:outline-accent/25"
			>
				{#if hayDatoPersonalizado}
					<option value={TARJETA_PERSONALIZADA_ID}>
						Tu dato comprobado — {realCustom || nominalCustom || 'personalizado'}
					</option>
				{/if}
				{#each TARJETAS_PRESET as preset (preset.id)}
					<option value={preset.id}>{preset.etiquetaCorta} — {preset.cifraPrincipal}</option>
				{/each}
			</select>

			<div class="flex flex-wrap gap-1.5" role="group" aria-label="Atajos de datos">
				{#if hayDatoPersonalizado}
					<button
						type="button"
						aria-pressed={modoPersonalizado}
						onclick={activarPersonalizado}
						class={`cursor-pointer rounded-full border px-2.5 py-1 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
							modoPersonalizado
								? 'border-warn bg-amber-50 text-warn'
								: 'border-amber-200 bg-surface text-warn hover:border-warn'
						}`}
					>
						Tu dato comprobado
					</button>
				{/if}
				{#each TARJETAS_PRESET as preset (preset.id)}
					{@const activo = !modoPersonalizado && datoId === preset.id}
					<button
						type="button"
						aria-pressed={activo}
						onclick={() => seleccionarPreset(preset.id)}
						class={`cursor-pointer rounded-full border px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
							activo
								? 'border-accent bg-accent/10 text-accent'
								: 'border-border bg-surface text-ink-muted hover:border-ink-subtle hover:text-ink'
						}`}
					>
						{preset.etiquetaCorta}
					</button>
				{/each}
			</div>

			{#if modoPersonalizado}
				<div class="space-y-1.5 rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs">
					<p class="font-semibold text-warn">OJO AL DATO · Dato traído de Sin cuento</p>
					<p class="leading-snug text-ink">{payloadActual.titulo}</p>
					<p class="num text-ink-muted">
						Real: <strong class="font-semibold text-ink">{payloadActual.cifraPrincipal}</strong>
						{#if payloadActual.cifraComparada}
							· Nominal: <strong class="font-semibold text-ink">{payloadActual.cifraComparada}</strong>
						{/if}
					</p>
					{#if payloadActual.brechaLabel}
						<p class="num font-medium text-warn">{payloadActual.brechaLabel}</p>
					{/if}
				</div>
			{/if}
		</div>

		<hr class="border-border" />

		<!-- Contenido visible -->
		<div class="space-y-3.5">
			<p class="font-display text-sm font-semibold text-ink">Contenido visible</p>

			<div class="flex items-center justify-between gap-3">
				<div class="space-y-0.5">
					<label for="toggle-modo-casa" class="block cursor-pointer text-sm font-medium text-ink">
						Modo Casa (<span class="num">$4M</span>/mes)
					</label>
					<p class="text-xs text-ink-subtle">
						Agrega la equivalencia para un hogar mensual de <span class="num">$4.000.000</span>.
					</p>
				</div>
				<button
					id="toggle-modo-casa"
					type="button"
					role="switch"
					aria-checked={incluirCasa}
					onclick={() => (incluirCasa = !incluirCasa)}
					class={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
						incluirCasa ? 'bg-accent' : 'bg-border'
					}`}
				>
					<span
						class={`inline-block h-4 w-4 rounded-full bg-bg shadow-xs transition-transform ${
							incluirCasa ? 'translate-x-6' : 'translate-x-1'
						}`}
					></span>
				</button>
			</div>

			<div class="flex items-center justify-between gap-3 opacity-80">
				<div class="flex items-center gap-1.5 text-sm text-ink-muted">
					<svg
						class="h-4 w-4 shrink-0 text-ink-subtle"
						viewBox="0 0 24 24"
						fill="none"
						stroke="currentColor"
						stroke-width="2"
						stroke-linecap="round"
						stroke-linejoin="round"
						aria-hidden="true"
					>
						<rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect>
						<path d="M7 11V7a5 5 0 0 1 10 0v4"></path>
					</svg>
					<span>Fuente oficial y fecha de corte</span>
				</div>
				<span
					aria-hidden="true"
					class="relative inline-flex h-6 w-11 shrink-0 cursor-not-allowed items-center rounded-full bg-accent/70"
				>
					<span class="inline-block h-4 w-4 translate-x-6 rounded-full bg-bg shadow-xs"></span>
				</span>
			</div>
		</div>

		<!-- Nota obligatoria de integridad -->
		<div class="flex items-start gap-2.5 rounded-xl border border-border bg-surface p-3.5">
			<svg
				class="mt-0.5 h-4 w-4 shrink-0 text-ok"
				viewBox="0 0 24 24"
				fill="none"
				stroke="currentColor"
				stroke-width="2"
				stroke-linecap="round"
				stroke-linejoin="round"
				aria-hidden="true"
			>
				<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path>
				<path d="m9 12 2 2 4-4"></path>
			</svg>
			<p class="text-xs leading-relaxed text-ink-muted">
				La fuente oficial y la fecha de corte siempre van en la imagen para evitar recortes fuera de
				contexto.
			</p>
		</div>
	</aside>

	<!-- Columna derecha: Vista previa en vivo -->
	<section aria-label="Vista previa de la tarjeta" class="flex flex-col gap-4 lg:col-span-7">
		<div
			class="dot-canvas flex min-h-[420px] flex-col items-center justify-center rounded-2xl border border-border bg-surface p-5 sm:min-h-[540px] sm:p-8"
		>
			<div
				class={`w-full overflow-hidden rounded-xl border border-border shadow-md transition-all duration-200 ${previewMaxClass}`}
				style={`aspect-ratio: ${aspectStyle};`}
			>
				<img
					src={svgPreviewSrc}
					alt={`Vista previa de tarjeta Colombobos: ${payloadActual.titulo} (${payloadActual.cifraPrincipal}). Fuente: ${payloadActual.fuente}. Corte: ${payloadActual.fechaCorte}.`}
					width={dimensiones.width}
					height={dimensiones.height}
					class="block h-full w-full object-contain"
				/>
			</div>

			<p class="num mt-4 text-center text-xs text-ink-subtle">
				Tamaño final: {dimensiones.width}×{dimensiones.height} px · {payloadActual.fuente} · Corte
				{payloadActual.fechaCorte}
			</p>
		</div>

		<!-- Acciones -->
		<div class="flex flex-wrap items-center gap-2.5">
			<button
				type="button"
				disabled={descargandoPng}
				onclick={descargarPng}
				class="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-accent px-5 py-2.5 text-sm font-semibold text-bg transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-wait disabled:opacity-60"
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
					<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
					<polyline points="7 10 12 15 17 10"></polyline>
					<line x1="12" y1="15" x2="12" y2="3"></line>
				</svg>
				<span>{descargandoPng ? 'Generando PNG…' : 'Descargar PNG'}</span>
			</button>

			<button
				type="button"
				onclick={descargarSvg}
				class="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-border bg-bg px-4 py-2.5 text-sm font-semibold text-ink transition-colors hover:border-ink-subtle hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
			>
				<svg
					class="h-4 w-4 text-ink-muted"
					viewBox="0 0 24 24"
					fill="none"
					stroke="currentColor"
					stroke-width="2"
					stroke-linecap="round"
					stroke-linejoin="round"
					aria-hidden="true"
				>
					<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
					<polyline points="14 2 14 8 20 8"></polyline>
				</svg>
				<span>Descargar SVG</span>
			</button>

			<button
				type="button"
				onclick={copiarEnlace}
				class="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-border bg-bg px-4 py-2.5 text-sm font-semibold text-ink transition-colors hover:border-ink-subtle hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
			>
				<svg
					class="h-4 w-4 text-ink-muted"
					viewBox="0 0 24 24"
					fill="none"
					stroke="currentColor"
					stroke-width="2"
					stroke-linecap="round"
					stroke-linejoin="round"
					aria-hidden="true"
				>
					<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"></path>
					<path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"></path>
				</svg>
				<span>Copiar enlace</span>
			</button>

			<a
				href={apiSvgUrl}
				target="_blank"
				rel="noopener noreferrer"
				class="ml-auto inline-flex items-center gap-1 text-xs font-medium text-ink-subtle hover:text-accent hover:underline"
			>
				<span>Ver SVG crudo</span>
				<svg
					class="h-3.5 w-3.5"
					viewBox="0 0 24 24"
					fill="none"
					stroke="currentColor"
					stroke-width="2"
					stroke-linecap="round"
					stroke-linejoin="round"
					aria-hidden="true"
				>
					<path d="M7 17 17 7"></path>
					<path d="M8 7h9v9"></path>
				</svg>
			</a>
		</div>
	</section>
</div>

<!-- Aviso temporal: nunca aparece fijo en el estado inicial -->
{#if aviso}
	<div
		role="status"
		aria-live="polite"
		class={`fixed right-5 bottom-20 z-50 inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium shadow-lg md:bottom-6 ${
			aviso.tipo === 'error' ? 'bg-alert text-bg' : 'bg-ink text-bg'
		}`}
	>
		{#if aviso.tipo === 'error'}
			<svg
				class="h-4 w-4 shrink-0"
				viewBox="0 0 24 24"
				fill="none"
				stroke="currentColor"
				stroke-width="2"
				stroke-linecap="round"
				stroke-linejoin="round"
				aria-hidden="true"
			>
				<circle cx="12" cy="12" r="10"></circle>
				<line x1="12" y1="8" x2="12" y2="12"></line>
				<line x1="12" y1="16" x2="12.01" y2="16"></line>
			</svg>
		{:else}
			<svg
				class="h-4 w-4 shrink-0 text-ok"
				viewBox="0 0 24 24"
				fill="none"
				stroke="currentColor"
				stroke-width="2.2"
				stroke-linecap="round"
				stroke-linejoin="round"
				aria-hidden="true"
			>
				<polyline points="20 6 9 17 4 12"></polyline>
			</svg>
		{/if}
		<span>{aviso.texto}</span>
	</div>
{/if}

<style>
	.dot-canvas {
		background-image: radial-gradient(rgba(100, 116, 139, 0.22) 1px, transparent 1px);
		background-size: 18px 18px;
	}
</style>
