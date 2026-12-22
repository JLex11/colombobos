# Arquitectura — Colombobos

Este documento define el mapa de rutas reales, la estrategia de renderizado (prerender vs. SSR en Cloudflare Workers), los endpoints ligeros respaldados por **Cloudflare KV + GitHub Actions**, las islas interactivas Svelte 5 y la organización del código en `src/`.

## Flujo de extremo a extremo

```mermaid
sequenceDiagram
    participant Cron as GitHub Actions
    participant Gov as APIs Oficiales (datos.gov.co / BanRep / DANE / DNP)
    participant KV as Cloudflare KV (caché normalizada)
    participant Data as Snapshots + MDX (src/data + src/content)
    participant Astro as Astro 7 + Cloudflare Worker (SSR / Prerender)
    participant Island as Islas Svelte 5 (client:visible / client:idle)
    participant User as Ciudadano (Desktop / Móvil / WhatsApp)

    Cron->>Gov: Consulta periódica y normalización (fechaCorte, fuente, fórmula)
    Gov-->>Cron: Datos oficiales
    Cron->>Astro: PUT /api/sincronizar?clave=… (OIDC y JSON validado)
    Astro->>KV: Escritura sin vencimiento
    User->>Astro: GET /, /sin-cuento, /reformas/[slug]
    Astro->>Data: Lee Content Collections (MDX) y snapshots versionados
    Astro-->>User: HTML semántico completo (0 KB JS base + Tailwind v4)
    User->>Astro: GET /tu-ciudad/[municipio] o /api/*
    Astro->>KV: Lee datos cacheados (fallback seguro + Cache-Control)
    Astro-->>User: HTML SSR o JSON ligero validado
    User->>Island: Interactúa o hace scroll hasta control interactivo
    Island-->>User: Hidrata isla mínima (slider, toggle IPC/PIB, Modo Casa, tooltip)
    User->>Astro: GET /api/tarjeta.png (astro-og-canvas)
    Astro-->>User: PNG verificable con marca Colombobos, fuente y fecha de corte
```

## Mapa de rutas reales (`src/pages/`)

No existe routing condicional en cliente ni vistas tipo SPA. Cada sección del producto es una ruta real indexable y compartible por enlace.

| Ruta | Vista / Propósito | Renderizado | Justificación |
| --- | --- | --- | --- |
| `/` | **Tu bolsillo** — Portada editorial: caja del país, presets Modo Casa, flujo del gasto y accesos destacados | `prerender = false` | Lee el último corte validado desde KV con respaldo local. |
| `/sin-cuento` | **Lo que no te dicen** — Comprobador de cifras, toggles (`Sin inflación`, `A plata de hoy`, `% del PIB`, `Por persona`, `En papel vs. Ya pagado`), serie multi-gobierno y los 5 trucos | `prerender = false` | Lee el último corte validado desde KV con respaldo local. |
| `/reformas` | Índice de reformas en trámite y archivadas | `prerender = true` | Generado desde Content Collection (`src/content/reformas/`). |
| `/reformas/[slug]` | **¿Qué cambia con esta ley?** — Stepper legislativo, filtros por perfil/impacto, slider de ingreso y bloque simétrico `¿Qué dice cada lado?` | `prerender = true` | Una página real por reforma para SEO y enlaces directos desde WhatsApp/redes. |
| `/tarjeta` | **Arma tu tarjeta para WhatsApp** — Estudio de previsualización (1:1, 9:16, 16:9, Claro/Oscuro) y descarga | `prerender = false` | Lee el último corte validado desde KV con respaldo local. |
| `/api/tarjeta.png` | Endpoint generador de imagen PNG verificable con `astro-og-canvas` + `sharp` | `prerender = false` (SSR) | Permite compartir imágenes con fuente oficial y fecha de corte no recortables. |
| `/tu-ciudad` | **¿Y en mi municipio qué?** — Buscador por departamento/municipio y accesos a capitales principales | `prerender = false` | Lee el último corte validado desde KV con respaldo local. |
| `/tu-ciudad/[departamento]/` | 32 fichas con mapa, distribución municipal, indicadores comparables e histórico | `prerender = true` | Agregados del directorio. Bogotá D.C. conserva su ficha distrital. |
| `/tu-ciudad/[departamento]/[municipio]/` | 1.104 fichas anuales con proyectos, pagos, contratos históricos y serie de gasto de capital | `prerender = true` | HTML estático generado con el corte municipal versionado. Las rutas anteriores `/tu-ciudad/ficha/[codigo]` responden con 301. |
| `/tu-ciudad/[municipio]/` | Contratos recientes de seis ciudades | `prerender = false` (SSR + KV) | SECOP II actualizado desde GitHub Actions. |
| `/api/macro` | Endpoint JSON ligero de indicadores macro unificados | `prerender = false` (SSR + KV) | Sirve snapshots refrescados por Cron sin golpear APIs oficiales por usuario. |
| `/api/municipio/[codigo]` | Endpoint JSON ligero de cuentas locales y obras del municipio | `prerender = false` (SSR + KV) | Consulta KV (y refresca bajo demanda solo si expira o falta). |
| `/api/secop` | Endpoint JSON ligero de contratos recientes filtrables (`?municipio=&categoria=`) | `prerender = false` (SSR + KV) | Evita exponer llamadas directas lentas a `datos.gov.co` desde el navegador. |
| `/metodologia` | Metodología abierta, fórmulas, límites de analogías y catálogo de fuentes | `prerender = false` | Lee el último corte validado desde KV con respaldo local. |

> **Nota de configuración Astro + Cloudflare:** `astro.config.mjs` usa `@astrojs/cloudflare`. En rutas estáticas declara explícitamente `export const prerender = true;` y en rutas dinámicas/API `export const prerender = false;`. La programación está en `.github/workflows/datos.yml` y el binding de KV en `cloudflare.config.ts`. Consulta [el proceso de actualización](FUENTES_DE_DATOS.md#actualización-y-recuperación).

## Estrategia de islas Svelte 5 (`src/components/islands/`)

Mantener cada isla pequeña, aislada y con el nivel de hidratación más tardío posible.

| Componente | Ubicación | Directiva | Responsabilidad | Por qué necesita JS |
| --- | --- | --- | --- | --- |
| `ModoCasaToggle.svelte` | `/` | `client:load` *(única excepción above-the-fold)* | Toggle Modo Casa + presets `$2M / $4M / $8M` que actualizan las equivalencias visibles | Feedback inmediato en el hero al cambiar presupuesto del hogar. |
| `PerfilResumenChips.svelte` | `/` | `client:visible` o `<a href="?perfil=...">` | Píldoras de perfil (`Empleado`, `Independiente`, `Familia / Hogar`, `Comprador online`) y franja resumen | Filtra la franja de impacto sin recargar; fallback seguro con links reales. |
| `FlujoGastoToggle.svelte` | `/` | `client:visible` | Selector `Por sector` / `Origen del ingreso` en barras proporcionales | Cambia la vista de la misma estructura SVG/HTML sin duplicar DOM pesado. |
| `ComprobadorCifras.svelte` | `/sin-cuento` | `client:visible` | Selector de afirmación, input libre de cifra y toggles (`Sin inflación`, `A plata de hoy`, `% del PIB`, `Por persona`, `En papel vs. Ya pagado`) | Recalcula el veredicto (`OJO AL DATO`) y actualiza el enlace hacia `/tarjeta`. |
| `SerieHistoricaChart.svelte` | `/sin-cuento` | `client:visible` | Gráfica SVG multi-gobierno (2010–2026) con crosshair y tooltip flotante por año/hito | Posicionamiento dinámico de tooltip al pasar el mouse o tocar un año. |
| `IngresoSliderReforma.svelte` | `/reformas/[slug]` | `client:visible` | Slider mensual (`$1,5M`–`$15M`) que recalcula el impacto estimado en pesos por artículo | Cálculo reactivo continuo mientras el usuario arrastra el slider. |
| `ReformaFiltros.svelte` | `/reformas/[slug]` | `client:visible` | Filtros combinados por perfil e impacto (`Te sube`, `Te alivia`, `En debate`, `Se cayó`) | Oculta/muestra artículos existentes con `data-*` sin re-renderizar texto editorial. |
| `TarjetaStudio.svelte` | `/tarjeta` | `client:load` | Selector de formato (`1:1`, `9:16`, `16:9`), tema (`Claro` / `Oscuro`), dato y toggle Modo Casa; enlace a `/api/tarjeta.png` | Vista previa en vivo antes de descargar PNG o compartir en WhatsApp. |
| `MapaObras.svelte` | `/tu-ciudad/[municipio]` | `client:visible` | Puntos interactivos sobre mapa geométrico con tooltip flotante de `Lo construido` vs. `Lo pagado` | Selección rápida de obra atrasada directamente sobre el mapa. |
| Acordeones de reforma | `/reformas/[slug]` | **HTML nativo** | `<details>` / `<summary>` con animación CSS | 0 KB JS; accesibilidad y progressive disclosure nativos. |
| Glosario inline básico | Global | **HTML / CSS nativo** | Popover API (`popovertarget`) o `<details>` | 0 KB JS; se mejora progresivamente solo si hace falta posicionamiento avanzado. |
| Drawer de contrato / artículo oficial | `/reformas/[slug]`, `/tu-ciudad/[municipio]` | **HTML nativo + JS mínimo** | `<dialog>` disparado por `button[data-dialog]` | 0 dependencias; cierre con `Esc` y foco accesible nativos. |

## Estado compartido ligero

- **Sin librerías de estado global** (no Redux, no Zustand).
- Cuando dos islas de la misma página necesiten coordinarse (ej. `ModoCasaToggle` y tarjetas del Pulso, o `IngresoSliderReforma` y montos en artículos), usa:
  1. **URL search params** (`?casa=4000000&perfil=empleado`) para que el estado sea compartible por enlace.
  2. **Eventos DOM nativos** (`window.dispatchEvent(new CustomEvent('cc:modo-casa', { detail }))`) o un módulo de estado ultra pequeño en `src/lib/events.ts`.
  3. **Atributos `data-*`** en el HTML renderizado por Astro para evitar duplicar datos grandes dentro del bundle JS.

## Estructura recomendada de `src/`

```text
src/
├── components/
│   ├── islands/        # Islas Svelte 5 pequeñas y específicas (.svelte)
│   ├── sections/       # Bloques editoriales completos en Astro (0 KB JS)
│   └── ui/             # Primitivas reutilizables en Astro (Badge, Card, Glosario, FuentePie)
├── content/
│   └── reformas/       # Colección MDX curada (una ley por archivo)
├── data/
│   ├── macro.json      # Snapshot unificado de caja del país y ejecución PGN
│   ├── series.json     # Series históricas multi-gobierno (2010–2026)
│   ├── trucos.json     # Los 5 trucos con cifras más usados
│   └── glosario.json   # Definiciones de 1 línea para términos oficiales
├── layouts/
│   └── BaseLayout.astro
├── lib/
│   ├── format.ts       # Formato COP, porcentajes, pp, tabular-nums
│   ├── calculo.ts      # Funciones puras: ajuste IPC, % PIB, per cápita, UVT, Modo Casa
│   ├── schemas.ts      # Validación de snapshots, KV y respuestas externas
│   ├── kv.ts           # Lectura/escritura segura en Cloudflare KV
│   ├── fuentes.ts      # Clientes API (datos.gov.co / SECOP II)
│   └── *.test.ts       # Tests unitarios ejecutados con `bun test`
├── pages/
│   ├── index.astro
│   ├── sin-cuento.astro
│   ├── tarjeta.astro
│   ├── metodologia.astro
│   ├── api/
│   │   ├── macro.ts
│   │   ├── secop.ts
│   │   ├── municipio/
│   │   │   └── [codigo].ts
│   │   └── tarjeta.png.ts
│   ├── reformas/
│   │   ├── index.astro
│   │   └── [slug].astro
│   └── tu-ciudad/
│       ├── index.astro
│       └── [municipio].astro
├── styles/
│   └── global.css      # @import "tailwindcss"; + @theme con tokens Stitch
└── content.config.ts   # Esquema de Content Collections (reformas)
```

## Roadmap por hitos

1. **Hito 1 — Fundación + Portada (`/`):** limpiar starter (`Atkinson`, blog de ejemplo y placeholders), configurar **`Inter` + `Geist`** y tokens Tailwind v4, `BaseLayout` (Header desktop + Bottom Nav móvil), componente `Glosario`, tests base (`bun test`) y portada **Tu bolsillo** con `ModoCasaToggle.svelte`.
2. **Hito 2 — Core viral (`/sin-cuento`, `/tarjeta`, `/api/tarjeta.png`):** comprobador de cifras, gráfica histórica multi-gobierno y generador PNG con `astro-og-canvas`.
3. **Hito 3 — Capa editorial (`/reformas`, `/reformas/[slug]`):** Content Collection en MDX, slider de ingreso y acordeones nativos `<details>`.
4. **Hito 4 — Endpoints API + KV + Cron + Territorial (`/tu-ciudad`):** endpoints ligeros en `src/pages/api/`, binding **Cloudflare KV**, **GitHub Actions** de refresco periódico y conexión real a `datos.gov.co` (PGN y SECOP II).
