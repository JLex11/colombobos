<script lang="ts">
	import { untrack } from 'svelte';
	import CifraEditable from './CifraEditable.svelte';
	import type { TarjetaFormato, TarjetaTema } from '../../lib/schemas';
	import {
		construirPayloadPersonalizado,
		construirPayloadTarjeta,
		serieTarjeta, ingresoTarjeta,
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
		datos: import('../../lib/cifras').Datos;
		datoInicial?: string;
		nominalInicial?: string;
		realInicial?: string;
		brechaInicial?: string;
		formatoInicial?: TarjetaFormato;
		temaInicial?: TarjetaTema;
		incluirCasaInicial?: boolean;
	}

	const {
		datos,
		datoInicial = TARJETAS_PRESET[0].id,
		nominalInicial = '',
		realInicial = '',
		brechaInicial = '',
		formatoInicial = '1:1',
		temaInicial = 'claro',
		incluirCasaInicial = true,
	}: Props = $props();

	const iniciaPersonalizado = untrack(() => tieneParamsPersonalizados({
		dato: datoInicial,
		nominal: nominalInicial,
		real: realInicial,
		brecha: brechaInicial,
	}));

	let datoId = $state(untrack(() => iniciaPersonalizado ? TARJETAS_PRESET[0].id : obtenerPresetTarjeta(datoInicial).id));
	let modoPersonalizado = $state(iniciaPersonalizado);
	let datoCustom = $state(untrack(() => iniciaPersonalizado ? datoInicial : ''));
	let nominalCustom = $state(untrack(() => nominalInicial));
	let realCustom = $state(untrack(() => realInicial));
	let ipcCustom = $state('');
	let brechaCustom = $state(untrack(() => brechaInicial));
	let formato = $state<TarjetaFormato>(untrack(() => normalizarFormato(formatoInicial)));
	let tema = $state<TarjetaTema>(untrack(() => normalizarTema(temaInicial)));
	let incluirCasa = $state(untrack(() => incluirCasaInicial));
	let ingreso = $state(4_000_000);
	let deuda = $state('');
	let comparar = $state('');
	const historica = $derived(!modoPersonalizado && datoId === 'deuda-publica' && !!deuda && !!comparar && deuda !== comparar);
	let textoCopiado = $state('');
	let descargandoPng = $state(false);
	let copiaManual = $state(false);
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
			? construirPayloadPersonalizado({ datos,
					ipc: ipcCustom,
					ingreso,
					dato: datoCustom,
					nominal: nominalCustom,
					real: realCustom,
					brecha: brechaCustom,
					formato,
					tema,
					incluirCasa,
				})
			: construirPayloadTarjeta({ datos,
					ingreso, deuda, comparar,
					dato: datoId,
					formato,
					tema,
					incluirCasa,
				}),
	);

	const svgActual = $derived(construirTarjetaSvg(payloadActual));
	const explicacion = $derived([payloadActual.titulo, payloadActual.cifraPrincipal, payloadActual.contexto,
		payloadActual.modoCasaLabel, payloadActual.fuente, payloadActual.fechaCorte].filter(Boolean).join(' · '));

	const svgPreviewSrc = $derived(
		`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgActual)}`,
	);

	const queryParams = $derived.by(() => {
		const params = new URLSearchParams();
		if (modoPersonalizado) {
			params.set('dato', datoCustom.trim() || TARJETA_PERSONALIZADA_ID);
			if (nominalCustom.trim()) params.set('nominal', nominalCustom.trim());
			if (realCustom.trim()) params.set('real', realCustom.trim());
			if (ipcCustom) params.set('ipc', ipcCustom);
			if (brechaCustom.trim()) params.set('brecha', brechaCustom.trim());
		} else {
			params.set('dato', datoId);
		}
		params.set('formato', formato);
		params.set('tema', tema);
		params.set('casa', incluirCasa && !historica ? '1' : '0');
		if (historica) {
			params.set('deuda', deuda);
			params.set('comparar', comparar);
		} else if (incluirCasa && ingreso !== 4_000_000) params.set('ingreso', String(ingreso));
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
				: 'max-w-[568px]',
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
		ingreso = ingresoTarjeta(params.get('ingreso'));
		const valido = (key: string) => serieTarjeta.puntos.find(p => String(p.anio) === params.get(key))?.anio.toString() ?? '';
		deuda = valido('deuda');
		comparar = valido('comparar');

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
			ipcCustom = params.get('ipc') ?? '';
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
		copiaManual = false;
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
			copiaManual = true;
		}
	}
</script>

<div class="grid grid-cols-1 items-start gap-6 lg:grid-cols-12 lg:gap-8">
	<!-- Columna izquierda: Controles -->
	<aside
		aria-label="Opciones de la tarjeta"
		class="min-w-0 max-lg:contents lg:space-y-8 lg:col-span-5"
	>
		<div class="space-y-3 max-lg:order-first">
			<label for="tarjeta-dato-select" class="block text-lg font-semibold">Quiero compartir</label>
			<select
				id="tarjeta-dato-select"
				value={selectValor}
				onchange={manejarCambioSelect}
				class="editable w-full"
			>
				{#if hayDatoPersonalizado}
					<option value={TARJETA_PERSONALIZADA_ID}>
						Dato de Sin cuento
					</option>
				{/if}
				{#each TARJETAS_PRESET as preset (preset.id)}
					<option value={preset.id}>{preset.id === 'deuda-publica' ? 'Deuda pública' : preset.etiquetaCorta}</option>
				{/each}
			</select>

			{#if !modoPersonalizado && datoId === 'deuda-publica'}
				<div class="relato">
					<select class="editable" aria-label="Año de la tarjeta" bind:value={deuda}>
						<option value="">Vista general</option>
						{#each serieTarjeta.puntos as p}<option value={String(p.anio)}>{p.anio}</option>{/each}
					</select>
					{#if deuda}
						frente a
						<select class="editable" aria-label="Año de referencia" bind:value={comparar}>
							<option value="">Elige un año</option>
							{#each serieTarjeta.puntos as p}<option disabled={String(p.anio) === deuda} value={String(p.anio)}>{p.anio}</option>{/each}
						</select>
						{#if !historica}<p class="text-sm">Selecciona otro año para reemplazar la vista general.</p>{/if}
					{/if}
				</div>
			{/if}
			{#if modoPersonalizado}
				<div class="space-y-1.5 rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs">
					<p class="font-semibold text-warn">{payloadActual.fuente}</p>
					<p class="leading-snug text-ink">{payloadActual.titulo}</p>
					<p class="num text-ink-muted">
						<strong class="font-semibold text-ink">{payloadActual.cifraPrincipal}</strong>
						{#if payloadActual.cifraComparada}
							· <strong class="font-semibold text-ink">{payloadActual.cifraComparada}</strong>
						{/if}
					</p>
					{#if payloadActual.brechaLabel}
						<p class="num font-medium text-warn">{payloadActual.brechaLabel}</p>
					{/if}
				</div>
			{/if}
		</div>

		<hr class="hidden border-border lg:block" />
		<!-- Formato -->
		<fieldset class="space-y-3">
			<legend class="text-lg font-semibold">En formato</legend>
			<div class="grid grid-cols-3 gap-2.5" role="radiogroup" aria-label="Formato de salida">
				{#each formatos as item (item.valor)}
					{const activo = $derived(formato === item.valor)}
					<button
						type="button"
						role="radio"
						aria-checked={activo}
						onclick={() => (formato = item.valor)}
						class="flex flex-col items-center justify-center gap-1.5 border-b-2 py-3 text-center transition-colors {activo ? 'border-accent text-accent' : 'border-transparent text-ink-muted hover:text-ink'}"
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

		<hr class="hidden border-border lg:block" />

		<!-- Tema -->
		<fieldset class="space-y-3">
			<legend class="text-lg font-semibold">Con fondo</legend>
			<div
				class="flex flex-wrap gap-7"
				role="radiogroup"
				aria-label="Estilo de tarjeta"
			>
				{#each temas as item (item.valor)}
					{const activo = $derived(tema === item.valor)}
					<button
						type="button"
						role="radio"
						aria-checked={activo}
						onclick={() => (tema = item.valor)}
						class="inline-flex min-h-11 items-center gap-2 border-b-2 text-sm font-semibold {activo ? 'border-accent text-accent' : 'border-transparent text-ink-muted hover:text-ink'}"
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

		<hr class="hidden border-border lg:block" />

		<!-- Contenido visible -->
		<div class="space-y-3.5">
			<p class="font-display text-lg font-semibold text-ink">Contenido visible</p>
			{#if !historica}

			<div class="flex items-center justify-between gap-3">
				<div class="space-y-0.5">
					<label id="etiqueta-modo-casa" for="toggle-modo-casa" class="block cursor-pointer text-sm font-medium text-ink">
						Incluir ejemplo con mi ingreso
					</label>
					<p class="text-xs text-ink-subtle">
						El monto elegido será público en la imagen y en el enlace.
					</p>
				</div>
				<button
					id="toggle-modo-casa"
					type="button"
					role="switch"
					aria-labelledby="etiqueta-modo-casa"
					aria-checked={incluirCasa}
					onclick={() => (incluirCasa = !incluirCasa)}
					class={`relative before:absolute before:-inset-y-2.5 before:inset-x-0 inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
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

			{#if incluirCasa}
				<p class="relato">Usar un ejemplo con
					<CifraEditable bind:valor={ingreso} min={500000} max={20000000} paso={100000} etiqueta="Ingreso para compartir en pesos" /> al mes.
				</p>
			{/if}
			{:else}
				<p>Se comparan dos años de deuda sobre el PIB. La tarjeta conserva la referencia de ambos periodos.</p>
			{/if}
			<div class="hidden lg:flex items-center justify-between gap-3 opacity-80">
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
					<span>Fuente y fecha de corte</span>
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
		<div class="hidden lg:flex items-start gap-2.5">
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
				La fuente y el corte siempre van en la imagen para evitar recortes fuera de
				contexto.
			</p>
		</div>
	</aside>

	<!-- Columna derecha: Vista previa en vivo -->
	<section aria-label="Vista previa de la tarjeta" class="max-lg:contents lg:flex lg:flex-col lg:gap-4 lg:col-span-7">
		<div
			class="max-lg:row-start-2 flex min-w-0 flex-col items-center justify-center"
		>
			<div
				class={`w-full overflow-hidden border border-border ${previewMaxClass}`}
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
		<div class="space-y-2">
			<h2 class="text-lg font-semibold">Texto para compartir</h2>
			<p class="relato text-sm" aria-live="polite">{explicacion}</p>
			<button class="vinculo min-h-11" onclick={async () => {
				const texto = explicacion;
				try { await navigator.clipboard.writeText(texto); textoCopiado = texto; }
				catch { mostrarAviso('Selecciona el texto para copiarlo.', 'error'); }
			}}>{textoCopiado === explicacion ? 'Texto copiado' : 'Copiar explicación'}</button>
		</div>
		<div class="flex flex-wrap items-center gap-2.5 max-lg:[&_button]:min-h-11">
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
				class="ml-auto min-h-11 inline-flex items-center gap-1 text-xs font-medium text-ink-subtle hover:text-accent hover:underline"
			>
				<span>Abrir SVG</span>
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
		{#if copiaManual}
			<label class="text-sm text-ink-muted">
				Copia este enlace para compartir tu tarjeta
				<input readonly class="mt-2 w-full rounded-lg bg-panel p-3" value={window.location.origin + '/tarjeta?' + queryParams} onfocus={(e) => e.currentTarget.select()} />
			</label>
		{/if}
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
	fieldset { min-width: 0; }
	button:not([role=switch]) { min-height: 44px; }
</style>
