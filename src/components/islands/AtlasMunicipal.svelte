<script lang="ts">
	import { rutaDepartamento, rutaMunicipal } from '../../lib/rutasMunicipales.mjs';
	import type { DatosDepartamento } from '../../lib/atlas';
	import { SITE_ORIGIN } from '../../consts';
	import { onMount, tick, untrack } from 'svelte';
	import capitales from '../../data/municipios.json';
	import nacional from '../../data/colombia.json';
	import { capa, encuadrar, proyectar, type Encuadre } from '../../lib/encuadreMunicipal';
	import { indicadores, indicador, mostrar, mediana, normalizar, type Indicador, type Zona } from '../../lib/indicadoresMunicipales';
	import { formatCOP, formatPP } from '../../lib/format';

	type Directorio = typeof import('../../lib/territorios');
	const { inicio, version, codigo, con, indicadorInicial, resumen }: {
		inicio?: DatosDepartamento; version:string; codigo: string; con?: Zona; indicadorInicial: Indicador;
		resumen: ReturnType<Directorio['resumenAtlas']>;
	} = $props();
	let datos = $state.raw<Pick<Zona,'id'|'nombre'>[]>();
	let falloDirectorio = $state(false);
	let pendiente: Promise<void> | undefined;
	function preparar() {
		if (datos) return;
		falloDirectorio = false;
		return pendiente ??= fetch('/api/atlas/indice.json')
			.then(async r => {
				if (!r.ok) throw Error();
				const indice = await r.json();
				if (!Array.isArray(indice) || !indice.every(m => /^\d{5}$/.test(m.id) && typeof m.nombre === 'string')) throw Error();
				datos = indice;
			})
			.catch(() => { falloDirectorio = true; pendiente = undefined; });
	}
	const departamentos = $derived(Object.fromEntries(resumen.map(m => [m.id,m.nombre])));
	const rutaFicha = (m:Zona) => rutaMunicipal(departamentos[m.depto], m.nombre);
	let regionActual = $state.raw(untrack(() => inicio));
	let reintentar = $state<(() => void)>();
	let desactualizado = $state(false);
	async function leerRegion(id:string) {
		const r = await fetch('/api/atlas/'+id+'.json?v='+version);
		if (!r.ok) throw Error(String(r.status));
		const d: DatosDepartamento = await r.json();
		if (d?.id !== id || !Array.isArray(d.ciudades) || d.ciudades.length !== resumen.find(m=>m.id===id)?.total ||
			!d.ciudades.every(m => m.depto === id && m.id.startsWith(id) && m.referencias)) throw Error();
		return d;
	}

	type Mapa = Record<string,[string,number,number]>;
	const inicial = untrack(() => inicio?.ciudades.find(m => m.id === codigo));
	let mapa = $state.raw<Mapa | null>(inicial ? null : nacional as Mapa);
	let anterior = $state.raw<{ region:string; encuadre:Encuadre; trazos:{ id:string; d:string; tono:string }[] }>();
	let error = $state(false);
	let depto = $state(inicial?.depto ?? '');
	let activo = $state.raw(inicial);
	let otra = $state.raw(untrack(() => con));
	let comparando = $state(false);
	let tipo = $state<Indicador>(untrack(() => indicadorInicial));
	let copiado = $state('');
	let manual = $state('');
	const enlace = $derived.by(() => {
		if (!activo || !otra || typeof location === 'undefined') return '';
		const url = new URL('/tu-ciudad', SITE_ORIGIN);
		url.search = new URLSearchParams({ municipio:activo.id, con:otra.id, indicador:tipo }).toString();
		url.hash = 'atlas';
		return url.href;
	});
	async function copiarComparacion() {
		const url = enlace;
		try {
			await navigator.clipboard.writeText(url);
			copiado = url;
			manual = '';
		} catch {
			copiado = '';
			manual = url;
		}
	}
	$effect(() => {
		if (!copiado) return;
		const timer = setTimeout(() => copiado = '', 2500);
		return () => clearTimeout(timer);
	});
	let consulta = $state('');
	let foco = $state('');
	let limite = $state(6);
	let asc = $state(false);
	let entrada: HTMLInputElement;
	let dialogo: HTMLDialogElement;
	let ampliado = $state(false);
	let panel: HTMLDivElement;
	let token = 0;
	const paleta = ['#dbeafe','#afccff','#739ff3','#3864d9','#173580'];
	const opciones = $derived([...resumen,...(datos ?? [])].map(m => ({
		id:m.id, nombre:m.nombre, region:m.id === '11' ? 'Distrito Capital' : m.id.length === 5 ? departamentos[m.id.slice(0,2)] : 'Departamento',
		clave:normalizar(m.nombre + ' ' + m.id)
	})));
	const resultados = $derived.by(()=>{
		const q = datos && normalizar(consulta);
		if (!q) return [];
		return opciones.filter(m => (!comparando || (m.id.length===5 && m.id!==activo?.id)) && m.clave.includes(q))
			.sort((a,b)=>Number(b.id===q)-Number(a.id===q) || Number(b.clave.startsWith(q))-Number(a.clave.startsWith(q))).slice(0,8);
	});
	const grupo = $derived(regionActual && {...regionActual, nombre:departamentos[regionActual.id]});
	const filas = $derived((grupo
		? grupo.ciudades.map(m => ({id:m.id, nombre:m.nombre, total:1, ...indicador([m],tipo)}))
		: resumen.map(z => ({id:z.id, nombre:z.nombre, total:z.total, ...z[tipo]})))
		.sort((a,b) => (b.valor ?? -1) - (a.valor ?? -1)));
	const ordenadas = $derived(asc ? [...filas.filter(f => f.valor !== null).reverse(),...filas.filter(f => f.valor === null)] : filas);
	const porId = $derived(new Map(filas.map((m,i)=>[m.id,{...m,i}])));
	const disponibles = $derived(filas.filter(m => m.valor !== null));
	const referencia = $derived(mediana(filas.map(m=>m.valor)));
	const max = $derived(filas[0]?.valor || 1);
	const vista = $derived(porId.get(foco) ?? porId.get(activo?.id ?? '') ?? filas[0]);
	const base = $derived(activo ? indicador([activo],tipo).valor : null);
	const par = $derived(otra ? indicador([otra],tipo).valor : null);
	const nacionalActual = $derived(activo?.referencias[tipo]);
	const contexto = $derived([
		['Colombia', nacionalActual?.centro ?? null],
		[departamentos[depto], referencia],
		['10 de población similar',nacionalActual?.similar ?? null]
	] as const);

	function color(id:string) {
		const f = porId.get(id);
		if (!f || f.valor === null) return '#e4e4e7';
		const puesto = disponibles.findIndex(m => m.valor === f.valor);
		return paleta[4-Math.floor(5*puesto/disponibles.length)];
	}
	function diferencia(n:number) {
		return tipo === 'inversion' ? formatCOP(Math.abs(n)) : tipo === 'poblacion' ?
			Math.abs(n).toLocaleString('es-CO') + ' habitantes' : formatPP(Math.abs(n),{conSigno:false});
	}
	let detalle = $state(-1);
	let segundo = $state.raw<Mapa>();
	let falloPar = $state(false);
	let intento = $state(0);
	let mapaPar: Promise<Mapa | null> | undefined;
	const externa = $derived(otra && otra.depto !== depto ? otra.depto : '');
	$effect(() => {
		const region = externa;
		intento;
		segundo = undefined;
		falloPar = false;
		if (!region) return;
		const control = new AbortController();
		const carga = mapaPar ?? leerMapa(region, control.signal);
		mapaPar = undefined;
		carga.then(datos => {
			if (!datos) throw Error();
			if (!control.signal.aborted) segundo = datos;
		}).catch(() => { if (!control.signal.aborted) falloPar = true; });
		return () => control.abort();
	});
	const pareja = $derived.by(() => {
		if (!activo || !otra || !mapa) return;
		const a = mapa[activo.id], b = (externa ? segundo : mapa)?.[otra.id];
		if (!a || !b) return;
		const region = capa(depto, otra.depto);
		const uno = { x:a[1], y:a[2] }, dos = proyectar(region, { x:b[1], y:b[2] });
		const camara = encuadrar(uno, dos, detalle, region);
		const puntos = [proyectar(camara,uno), proyectar(camara,dos)];
		const superior = puntos[0].y <= puntos[1].y ? 0 : 1;
		const marcas = [activo,otra].map((ciudad,i) => ({
			ciudad, ...puntos[i],
			dx:Math.min(355, Math.max(125,puntos[i].x)) - puntos[i].x,
			dy:i === superior ? -40 : 31
		}));
		return { region, pais:capa(depto), camara, marcas };
	});
	function cambiarPar(zona?:Zona) {
		seleccion++;
		reintentar = undefined;
		detalle = -1;
		comparando = false;
		consulta = '';
		otra = zona;
	}
	const encuadre = $derived.by(():Encuadre => {
		if (pareja) return pareja.camara;
		if (!depto) return { x:240, y:215, escala:1 };
		const punto = activo && mapa?.[activo.id];
		if (!punto) return { x:240, y:215, escala:0.9 };
		// La proyección deja 15 unidades por lado. Reservamos 8 para el marcador y su borde.
		const desplazar = (distancia:number) => Math.max(-7, Math.min(7, distancia * 0.1));
		return { x:240 + desplazar(240 - punto[1]), y:215 + desplazar(215 - punto[2]), escala:1 };
	});
	function transformar({x,y,escala}:Encuadre) {
		return `translate(${x-240*escala}px, ${y-215*escala}px) scale(${escala})`;
	}
	$effect(() => {
		if (!anterior || !mapa) return;
		const svg = (dialogo.open ? dialogo : panel).querySelector('svg');
		const sale = svg?.querySelector<SVGGElement>('.anterior');
		const entra = svg?.querySelector<SVGGElement>('.actual');
		const acercar = !!depto;
		const pais = acercar ? sale : entra;
		const zona = pais?.querySelector<SVGPathElement>(`[data-zona="${anterior.region}"]`)?.getBBox();
		if (!sale || !entra || !zona?.width || !zona.height) {
			anterior = undefined;
			return;
		}
		// Mismo encuadre y margen que en la proyección de scripts/territorios.py.
		const k = Math.min(450 / zona.width, 400 / zona.height);
		const x = zona.x + zona.width / 2, y = zona.y + zona.height / 2;
		const destino = acercar ? encuadre : anterior.encuadre;
		const zoom = k * destino.escala;
		const ampliar = `translate(${destino.x-zoom*x}px, ${destino.y-zoom*y}px) scale(${zoom})`;
		const reducir = `translate(${x-240/k}px, ${y-215/k}px) scale(${1/k})`;
		const estilo = getComputedStyle(entra);
		const tiempo = {
			duration: parseFloat(estilo.getPropertyValue('--duration-slow')),
			easing: estilo.getPropertyValue('--ease-smooth-out').trim(),
		};
		const salida = sale.animate([
			{ transform:transformar(anterior.encuadre), opacity:1 },
			{ transform:acercar ? ampliar : reducir, opacity:0 },
		], {...tiempo, fill:'forwards'});
		const entradaMapa = entra.animate([
			{ transform:acercar ? reducir : ampliar, opacity:0 },
			{ transform:transformar(encuadre), opacity:1 },
		], tiempo);
		salida.onfinish = () => { anterior = undefined; };
		return () => { salida.cancel(); entradaMapa.cancel(); };
	});
	async function leerMapa(id:string, signal?:AbortSignal):Promise<Mapa> {
		const r = await fetch('/territorios/'+id+'.json', {signal});
		if (!r.ok) throw Error();
		const datos = await r.json();
		if (!datos || !Object.keys(datos).length || !Object.entries(datos).every(([codigo,v]) =>
			codigo.startsWith(id) && Array.isArray(v) && typeof v[0] === 'string' && Number.isFinite(v[1]) && Number.isFinite(v[2])
		)) throw Error('Límites inválidos');
		return datos;
	}
	async function cargar(id:string, anticipado?: Promise<Mapa | null>) {
		const turno = ++token;
		error = false;
		mapa = null;
		if (!id) { mapa = nacional as Mapa; return; }
		try {
			const datos = await (anticipado ?? leerMapa(id));
			if (!datos) throw Error('No se pudieron cargar los límites');
			if (turno === token) mapa = datos;
		} catch {
			if (turno === token) { anterior = undefined; error = true; }
		}
	}
	let seleccion = 0;
	async function elegir(id:string, comoPar = comparando) {
		const turno = ++seleccion;
		const region = id.slice(0,2);
		reintentar = undefined;
		desactualizado = false;
		let datosRegion = regionActual;
		let anticipado: Promise<Mapa | null> | undefined;
		if (id && region !== depto) {
			if (!comoPar || region !== externa) anticipado = leerMapa(region).catch(() => null);
			try {
				datosRegion = await leerRegion(region);
			} catch (e) {
				if (turno === seleccion) {
					desactualizado = e instanceof Error && e.message === '409';
					reintentar = () => elegir(id, comoPar);
				}
				return;
			}
			if (turno !== seleccion) return;
		}
		foco = consulta = '';
		const ciudad = datosRegion?.ciudades.find(m => m.id === id);
		if (comoPar && ciudad && activo) {
			mapaPar = anticipado;
			if (ciudad.id !== activo.id) { cambiarPar(ciudad); entrada.blur(); }
			return;
		}
		if (ciudad && dialogo.open) dialogo.close();
		if (region !== depto) {
			anterior = mapa && (!region || !depto) && matchMedia('(prefers-reduced-motion: no-preference)').matches
				? { region:region || depto, encuadre, trazos:Object.entries(mapa).map(([id,[d]]) => ({id,d,tono:color(id)})) }
				: undefined;
			regionActual = region ? datosRegion : undefined;
			depto = region;
			cargar(region, anticipado);
			limite = 6;
		} else if (mapa && ciudad) {
			anterior = undefined;
		}
		activo = ciudad;
		cambiarPar();
	}
	function comparar() {
		seleccion++;
		reintentar = undefined;
		comparando = !comparando;
		consulta = '';
		if (comparando) {
			entrada.focus({preventScroll:true});
			entrada.scrollIntoView({block:'center'});
		}
	}
	async function desdeRanking(id: string) {
		await elegir(id);
		await tick();
		if (panel.getBoundingClientRect().top < 60) panel.scrollIntoView({block:'start'});
	}
	onMount(() => {
		if (inicial) cargar(inicial.depto);
	});
	// Atrás debe reconstruir la selección antes de pintar, incluso sin caché de navegación.
	$effect(() => {
		const url = new URL(location.href);
		if (url.hash.startsWith('#municipio-') && url.hash !== '#municipio-' + activo?.id) url.hash = '';
		const valores = { municipio: activo?.id, con: otra?.id, indicador: tipo === 'inversion' ? undefined : tipo };
		for (const [clave, valor] of Object.entries(valores)) {
			if (valor) url.searchParams.set(clave, valor);
			else url.searchParams.delete(clave);
		}
		if (url.href !== location.href) history.replaceState(history.state, '', url);
	});
</script>

{#snippet dibujo()}
	<div class="relative">
		{#if mapa || anterior}
			<svg viewBox="0 0 480 430" class="w-full" aria-label={pareja ? activo?.nombre+' y '+otra?.nombre : grupo?.nombre ?? 'Colombia'} role="group" aria-busy={!mapa}>
				{#if anterior}
					<g class="anterior" aria-hidden="true" pointer-events="none" fill-rule="evenodd" stroke="white" stroke-width=".95">
						{#each anterior.trazos as trazo}
							<path data-zona={trazo.id} d={trazo.d} fill={trazo.tono}/>
						{/each}
					</g>
				{/if}
				{#if mapa}
				<g class={['actual', { municipal: depto && !anterior }]} style:transform={transformar(encuadre)}>
				{#if pareja && activo && otra}
					<g class="contexto" fill-rule="evenodd" stroke="white" aria-hidden="true">
						<g style:transform={transformar(pareja.pais)} fill="#edf1f7">
							{#each Object.entries(nacional) as [id,[d]]}
								{#if id !== depto && id !== externa}<path d={String(d)}/>{/if}
							{/each}
						</g>
						<g fill="#cbdcf7">
							{#each Object.entries(mapa) as [id,[d]]}
								<path {d} class={{primero:id === activo.id, segundo:id === otra.id}}/>
							{/each}
						</g>
						{#if externa && segundo}
							<g style:transform={transformar(pareja.region)} fill="#f6e2c6">
								{#each Object.entries(segundo) as [id,[d]]}
									<path {d} class={{segundo:id === otra.id}}/>
								{/each}
							</g>
						{/if}
					</g>
				{:else}
				{#each Object.entries(mapa) as [id,[d,x,y]] (id)}
					{const fila = $derived(porId.get(id))}
					<path {d} data-zona={id} fill={color(id)} fill-rule="evenodd" stroke="white" stroke-width=".95"
						role="button" tabindex={fila ? 0 : -1} aria-disabled={!fila} aria-label={fila?.nombre ?? 'Área sin datos'}
						class={{ destino: vista?.id===id, seleccion: activo?.id===id, par: otra?.id===id }}
						onmouseenter={()=>foco=id} onmouseleave={()=>foco=''} onfocus={()=>foco=id} onblur={()=>foco=''}
						onclick={()=>fila && elegir(id)} onkeydown={e=>{if (fila && ['Enter',' '].includes(e.key)){e.preventDefault();elegir(id)}}}/>
				{/each}
				{#if !depto}
					<g role="button" aria-label="Ampliar San Andrés y Providencia" tabindex="0" class="cursor-pointer"
						onclick={()=>elegir('88')} onkeydown={e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();elegir('88')}}}>
						<rect width="108" height="64" fill="transparent"/>
						<circle cx={mapa['88'][1]} cy={mapa['88'][2]} r="6" fill={color('88')} stroke="#244be8"/>
						<text x="4" y="53" font-size="13" fill="#475569">San Andrés</text>
					</g>
				{/if}
				{#each [vista?.id,otra?.id] as id,i}
					{#if id && mapa[id]}
						<circle cx={mapa[id][1]} cy={mapa[id][2]} r="6" fill={i ? '#b45309' : '#102052'} stroke="white" stroke-width="2" pointer-events="none"/>
					{/if}
				{/each}
				{/if}
				</g>
				{#if pareja && activo && otra}
					{#each pareja.marcas as {ciudad,x,y,dx,dy},i (ciudad.id)}
						{#if detalle < 0 || detalle === i}
							<g class={['marca',i ? 'segundo' : 'primero']}
								style:transform={`translate(${x}px,${y}px)`}
								role="button" tabindex="0" aria-label={detalle===i ? 'Ver ambos municipios' : 'Acercar a '+ciudad.nombre}
								onclick={()=>detalle=detalle===i ? -1 : i}
								onkeydown={e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();detalle=detalle===i ? -1 : i}}}>
								<circle r="22" fill="transparent"/>
								<circle r="9" stroke="white" stroke-width="3"/>
								<text class="rotulo" x={dx} y={dy} text-anchor="middle">
									<tspan textLength={ciudad.nombre.length>23 ? 230 : undefined} lengthAdjust="spacingAndGlyphs">{ciudad.nombre}</tspan>
									<tspan x={dx} dy="19">{mostrar(i ? par : base,tipo)}</tspan>
								</text>
							</g>
						{/if}
					{/each}
				{/if}
				{/if}
			</svg>
			{#if !mapa}<span class="absolute inset-x-0 bottom-0 text-sm" role="status">Cargando límites…</span>{/if}
		{:else}
			<div class="reserva-mapa grid aspect-[48/43] place-items-center text-sm" role="status">
				{#if error}<button class="vinculo" onclick={()=>cargar(depto)}>No cargó el mapa. Reintentar</button>{:else}Cargando límites…{/if}
			</div>
		{/if}
		{#if activo && otra}
			<div class="leyenda mt-2 grid gap-1 text-sm" aria-label="Municipios comparados">
				{#each [activo,otra] as ciudad,i}
					<button class={['flex min-h-12 items-center gap-2 text-left', i ? 'text-warn' : 'text-accent']}
						disabled={!pareja} aria-pressed={detalle===i} onclick={()=>detalle=detalle===i ? -1 : i}>
						<span class="size-3 shrink-0 rounded-full bg-current"></span>
						<span class="min-w-0 grow font-semibold [overflow-wrap:anywhere]">{ciudad.nombre}
							<small class="block font-normal text-ink-muted">{departamentos[ciudad.depto]}</small>
						</span>
						<span class="num font-semibold">{mostrar(i ? par : base,tipo)}</span>
					</button>
				{/each}
			</div>
			{#if falloPar}
				<button class="vinculo min-h-11 text-sm" onclick={()=>intento++}>No cargó el segundo mapa. Reintentar</button>
			{:else if mapa && !pareja}
				<p class="text-sm text-ink-muted" role="status">{externa && !segundo ? 'Cargando límites…' : 'Faltan límites municipales para mostrar ambos puntos.'}</p>
			{/if}
			<div class="flex flex-wrap items-center justify-between gap-x-3">
				{#if pareja && detalle >= 0}
					<button class="vinculo min-h-11 text-sm" onclick={()=>detalle=-1}>Ver ambos municipios</button>
				{:else if pareja}
					<p class="text-xs text-ink-muted">Toca un nombre para acercarte.</p>
				{/if}
				<button class="vinculo min-h-11 text-sm" onclick={copiarComparacion} aria-live="polite">
					{copiado && copiado === enlace ? 'Enlace copiado' : 'Copiar enlace'}
				</button>
			</div>
			{#if manual && manual === enlace}
				<label class="block text-sm">Selecciona y copia el enlace de la comparación
					<input class="w-full border-b border-border py-2" readonly value={enlace} onfocus={e=>e.currentTarget.select()} onclick={e=>e.currentTarget.select()}/>
				</label>
			{/if}
		{:else if vista}
			<div class="flex flex-wrap items-baseline justify-between gap-x-2 text-sm">
				<strong>{vista.nombre}</strong>
				<span class="num block font-semibold text-accent">{mostrar(vista.valor,tipo)}</span>
				{#if !depto}<small class="basis-full text-ink-muted">{vista.cobertura} de {vista.total} con datos</small>{/if}
			</div>
		{/if}
	</div>
{/snippet}

<section id="atlas" class="scroll-mt-20">
	{#if falloDirectorio}
		<p role="alert">No se pudo cargar el directorio. <button class="vinculo" onclick={preparar}>Reintentar</button></p>
	{/if}
	{#if reintentar}
		{#if desactualizado}
			<p role="alert">Hay otro corte del atlas. <button class="vinculo" onclick={()=>location.reload()}>Actualizar</button></p>
		{:else}
			<p role="alert">No se pudo cargar el departamento. <button class="vinculo" onclick={reintentar}>Reintentar</button></p>
		{/if}
	{/if}
	<form class="relative flex items-center gap-2" onsubmit={async e=>{e.preventDefault();await preparar();if(resultados[0]) elegir(resultados[0].id)}}>
		<input bind:this={entrada} onfocus={preparar} oninput={preparar} type="search" bind:value={consulta} class="h-12 w-full min-w-0 border-b border-ink-muted"
			aria-label="Buscar municipio, departamento o código DANE"
			placeholder={comparando ? 'Comparar con otro municipio…' : 'Municipio, departamento o código DANE'}
			onkeydown={e=>{if(e.key==='Escape') consulta=''}}/>
		{#if comparando}<button type="button" class="vinculo" onclick={comparar}>Cancelar</button>{/if}
		{#if consulta.trim()}
			<div class="absolute inset-x-0 top-full z-20 max-h-72 overflow-auto bg-white shadow-lg">
				{#each resultados as r}
					<button type="button" class="block min-h-11 w-full px-3 py-2 text-left hover:bg-panel" onclick={()=>elegir(r.id)}>
						{r.nombre} <small class="text-ink-muted">{r.region} · {r.id}</small>
					</button>
				{:else}<p class="p-3" role="status">{datos ? 'Sin coincidencias. Prueba con el código DANE.' : falloDirectorio ? 'Directorio no disponible.' : 'Buscando…'}</p>{/each}
			</div>
		{/if}
	</form>
	<nav class="mt-2 flex flex-wrap items-center gap-x-4 text-sm" aria-label="Accesos rápidos al mapa">
		<span class="text-ink-muted">{comparando ? 'Comparar con' : 'Explora'}</span>
		{#each capitales as ciudad}
			<button class="vinculo min-h-11 disabled:opacity-50" disabled={comparando && activo?.id===ciudad.codigoDane}
				aria-pressed={activo?.id===ciudad.codigoDane || otra?.id===ciudad.codigoDane}
				onclick={()=>elegir(ciudad.codigoDane)}>{ciudad.nombre}</button>
		{/each}
	</nav>
	<div class="mt-5 flex flex-wrap items-center justify-between gap-x-2">
		<nav class="flex flex-wrap items-center gap-2 font-semibold">
			<button class={['min-h-11', { vinculo: !!depto }]} onclick={()=>elegir('')}>Colombia</button>
			{#if grupo} / <button class={{ vinculo: !!activo }} onclick={()=>elegir(depto)}>{grupo.nombre}</button>{/if}
		</nav>
		<select class="editable max-w-full" aria-label="Indicador territorial" bind:value={tipo}>
			{#each Object.entries(indicadores) as [id,nombre]}<option value={id}>{nombre}</option>{/each}
		</select>
	</div>
	{#if grupo && !otra}
		<a class="vinculo inline-block py-2" href={grupo.id === '11' ? rutaFicha(grupo.ciudades[0]) : rutaDepartamento(grupo.nombre)}>Ver ficha de {grupo.nombre} →</a>
	{/if}
	<div class="mt-3 grid items-start gap-6 md:grid-cols-2 lg:gap-12">
		<div class="min-w-0 scroll-mt-20 md:col-start-1" bind:this={panel}>
			{@render dibujo()}
			<div class="flex items-center justify-between text-xs text-ink-muted">
				{#if otra}
					<button class="vinculo min-h-11 text-sm" onclick={()=>cambiarPar()}>Quitar comparación</button>
				{:else}
					<span class="flex items-center gap-1">Menor {#each paleta as tono}<i class="h-2.5 w-4" style:background={tono}></i>{/each} Mayor</span>
				{/if}
				<button class="vinculo min-h-11 text-sm" onclick={() => { ampliado = true; dialogo.showModal(); }}>Ampliar ↗</button>
			</div>
			{#if !otra}<p class="text-sm text-ink-muted">Gris · Sin dato comparable. {depto ? 'Elige un municipio.' : 'Elige un departamento para ver sus municipios.'}</p>{/if}
		</div>
		<div class="min-w-0 md:col-start-2 md:row-start-1 md:row-span-2">
			<div class="flex flex-wrap items-center justify-between gap-1">
				<h2 class="text-xl font-semibold">{depto ? grupo?.nombre : 'Departamentos y Bogotá'}</h2>
				<button class="vinculo min-h-11 text-sm" onclick={()=>asc=!asc}>{asc ? 'Menor a mayor ↑' : 'Mayor a menor ↓'}</button>
			</div>
			<p class="text-sm text-ink-muted">Mediana · <strong class="dato">{mostrar(referencia,tipo)}</strong> · {disponibles.length} de {filas.length} con datos</p>
			<ol class="mt-3">
				{#each ordenadas.slice(0,limite) as f (f.id)}
					<li>
						<button class={['block w-full py-2.5 text-left', { 'text-accent': vista?.id === f.id }]}
							onmouseenter={()=>foco=f.id} onmouseleave={()=>foco=''} onfocus={()=>foco=f.id} onblur={()=>foco=''} onclick={()=>desdeRanking(f.id)}>
							<span class="flex justify-between gap-2 text-sm font-semibold">{f.nombre}<span class="num shrink-0">{mostrar(f.valor,tipo)}</span></span>
							<span class="track relative mt-2 block"><span style:background={color(f.id)} style:width={(f.valor??0)/max*100+'%'}></span>
								{#if referencia !== null}<i class="absolute -inset-y-1 border-l border-dashed border-ink" style:left={referencia/max*100+'%'}></i>{/if}
							</span>
						</button>
					</li>
				{/each}
			</ol>
			{#if limite < filas.length}<button class="vinculo min-h-11" onclick={()=>limite+=10}>Ver más ↓</button>{/if}
		</div>
	{#if activo}
		<div class="row-start-2 space-y-3 border-t border-border pt-4" aria-live="polite">
			<h2 class="section-title"><span class="inline-block" id={'municipio-' + activo.id}>{activo.nombre}</span> <span class="text-sm text-ink-muted">{departamentos[depto]} · {activo.id}</span></h2>
			<p class="relato">{indicadores[tipo]} · <strong class="dato">{mostrar(base,tipo)}</strong>
				{#if base !== null} · Puesto {nacionalActual.puesto} entre {nacionalActual.total} con datos en Colombia.{/if}
			</p>
			{#if activo.id==='27493'}<p class="text-sm">Nuevo Belén de Bajirá aún no tiene límite propio en esta cartografía.</p>{/if}
			<div class="grid gap-2 text-sm">
				{#each contexto as [nombre,n]}<p>Mediana · {nombre} <strong class="num block text-base">{mostrar(n,tipo)}</strong></p>{/each}
			</div>
			{#if otra}
				<div class="grid grid-cols-3 gap-2 text-xs [overflow-wrap:anywhere]">
					<span>2025</span><strong class="text-right text-accent">{activo.nombre}</strong><strong class="text-right text-warn">{otra.nombre}</strong>
					{#each Object.entries(indicadores) as [k,etiqueta]}
						<span>{etiqueta}</span>
						{#each [activo,otra] as m}
							<span class="num text-right">{mostrar(indicador([m],k as Indicador).valor,k as Indicador)}</span>
						{/each}
					{/each}
					<span>Contratos firmados</span>
					{#each [activo,otra] as m}
						<span class="num text-right">{m.contratos?.toLocaleString('es-CO') ?? 'Sin dato'}</span>
					{/each}
				</div>
				<p class="text-xs text-ink-muted">Contratos por sede de la entidad · <a class="underline" href="https://www.datos.gov.co/d/jbjy-vk9h">SECOP II, 2025 ↗</a></p>
				<p class="relato"><span class="inline-block" id={'municipio-' + otra.id}>{otra.nombre}</span>, {departamentos[otra.depto]} · <strong class="hallazgo">{mostrar(par,tipo)}</strong>.
					{#if par !== null && base !== null}{activo.nombre} {base===par ? 'registra el mismo valor' : 'registra '+diferencia(base-par)+(base>par?' más':' menos')}.{/if}
				</p>
			{/if}
			<div class="flex flex-wrap items-center gap-x-6 text-sm font-semibold text-accent">
				<a class="py-3" id={'ficha-' + activo.id} href={rutaFicha(activo)}>Ver ficha e historia de <span class="inline-block">{activo.nombre}</span> ↗</a>
				{#if otra}<a id={'ficha-' + otra.id} href={rutaFicha(otra)}>Ficha de <span class="inline-block">{otra.nombre}</span> ↗</a>{/if}
				{#each [activo,otra] as m}
					{const ciudad = $derived(capitales.find(c=>c.codigoDane===m?.id))}
					{#if ciudad}<a id={'contratos-' + ciudad.codigoDane} href={'/tu-ciudad/'+ciudad.slug}>Contratos recientes de <span class="inline-block">{ciudad.nombre}</span> ↗</a>{/if}
				{/each}
				<button class="min-h-11" onclick={comparar}>Comparar con…</button>
				{#if activo.vecino}<button class="min-h-11" onclick={()=>{elegir(activo!.vecino!.id,true);panel.scrollIntoView({block:'start'})}}>Población similar · {activo.vecino.nombre}</button>{/if}
			</div>
		</div>
	{/if}
	</div>
	<dialog aria-label="Mapa ampliado" bind:this={dialogo} onclose={() => ampliado = false} class="m-auto max-h-[95dvh] w-[min(100%,90dvh)] p-4 backdrop:bg-black/30">
		<div class="flex items-center justify-between gap-2">
			{#if depto}<button class="vinculo min-h-11 shrink-0" onclick={()=>elegir('')}>← Colombia</button>{/if}
			<strong>{otra ? indicadores[tipo] : grupo?.nombre ?? 'Colombia'}</strong>
			<button class="vinculo min-h-11" onclick={()=>dialogo.close()}>Cerrar</button>
		</div>
		{#if ampliado}{@render dibujo()}{/if}
	</dialog>
</section>

<style>
	svg, .reserva-mapa { max-height: 420px; }
	dialog svg, dialog .reserva-mapa { max-height: 72dvh; }
	@media (prefers-reduced-motion: no-preference) {
		.municipal, .marca { transition: transform var(--duration-medium) var(--ease-smooth-out); }
		.marca { animation: aparecer var(--duration-quick) var(--duration-fast) backwards; }
		@keyframes aparecer { from { opacity: 0; } }
	}
	.contexto path { vector-effect: non-scaling-stroke; stroke-width: .75px; }
	.primero { fill: var(--color-accent); }
	.segundo { fill: var(--color-warn); }
	.marca { cursor: pointer; outline: none; }
	.marca:focus-visible circle:last-of-type { stroke: var(--color-night); }
	.rotulo { font-size: 16px; font-weight: 650; stroke: white; stroke-width: 5; stroke-linejoin: round; paint-order: stroke; font-variant-numeric: tabular-nums; }
	.leyenda [aria-pressed=true] { text-decoration: underline; text-underline-offset: 3px; }
	@media (width < 48rem) { .rotulo { display:none; } }
	.actual path[aria-disabled=false] { cursor: pointer; transition: fill .18s; }
	.anterior path { vector-effect: non-scaling-stroke; }
	path.destino, path:focus, path.seleccion, path.par {
		outline: none;
		stroke: var(--color-night);
		stroke-width: 2px;
		stroke-linejoin: round;
		vector-effect: non-scaling-stroke;
	}
	path:focus-visible { stroke-width: 3px; }
	@media (forced-colors: active) {
		path:focus { stroke: Highlight; }
	}
	path.seleccion { fill: var(--color-accent); }
	path.par { fill: var(--color-warn); }
	@media (width < 48rem) { section > div :is(svg, .reserva-mapa) { max-height: 302px; } }
</style>
