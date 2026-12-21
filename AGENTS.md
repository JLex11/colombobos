# AGENTS.md — Colombobos

Instrucciones obligatorias para cualquier agente o colaborador que trabaje en este repositorio. Antes de implementar una nueva pantalla, componente o integración de datos, lee los documentos enlazados al final de este archivo.

## Stack y comandos

- **Runtime / Package manager:** `bun` (usa `bun.lock`, no generes `package-lock.json` ni `yarn.lock`).
- **Framework:** Astro 7 (`@astrojs/cloudflare` v15, SSR híbrido por ruta).
- **Interactividad:** Svelte 5 (runes: `$state`, `$derived`, `$props`).
- **Estilos:** Tailwind CSS v4 vía `@tailwindcss/vite`.
- **Contenido editorial:** MDX (`@astrojs/mdx`) + Content Collections.
- **Iconos y tarjetas:** `astro-iconify` (o SVG inline mínimo) y `astro-og-canvas` + `sharp`.

- **Almacenamiento y refresco:** Cloudflare KV (binding en `cloudflare.config.ts`) + Cron Trigger para refrescar snapshots de APIs oficiales.
- **Tests:** `bun test` (sin dependencias extra).

```bash
bun install                 # Instalar dependencias
bun run dev                 # Dev local
bun test                    # Tests unitarios (fórmulas, formato y esquemas)
bun run build               # Compilar para Cloudflare Workers
bun run preview             # Previsualizar build local
bun run generate-types      # Generar tipos de Cloudflare (.cloudflare/types)
```

### Desarrollo en segundo plano

Cuando inicies el servidor de desarrollo desde un agente, usa el modo en segundo plano:

```bash
astro dev --background
```

Gestiónalo con `astro dev stop`, `astro dev status` y `astro dev logs`.

## Principios de arquitectura (obligatorios)

1. **Astro-first y JS mínimo**
   - El layout, la navegación, el contenido editorial, las tarjetas de indicadores, las tablas base, los pies auditables y los `<details>`/`<summary>` deben renderizarse en `.astro` con **0 KB de JavaScript en el cliente**.
   - Prefiere HTML y CSS nativos antes de crear una isla Svelte:
     - Acordeones → `<details>` / `<summary>`
     - Popovers / glosarios simples → Popover API o `<details>` estilizado
     - Modales / drawers / bottom sheets → `<dialog>` (con JS mínimo solo si requiere sincronizar estado)
     - Formularios y filtros de página → `<form method="GET">` y URL search params en rutas SSR cuando aplique

2. **Islas Svelte 5 pequeñas y quirúrgicas (`src/components/islands/`)**
   - Usa exclusivamente **Svelte 5 runes** (`$state`, `$derived`, `$props`). No uses sintaxis heredada (`export let`, `$:`).
   - Cada isla tiene **una sola responsabilidad pequeña** (ej. `ModoCasaToggle.svelte`, `IngresoSlider.svelte`, `SerieHistoricaChart.svelte`). Prohibido envolver páginas enteras o layouts en un único componente Svelte.
   - **Directivas de hidratación:**
     - `client:visible` por defecto para gráficas, sliders, comparadores, mapas y controles bajo el pliegue.
     - `client:idle` para utilidades secundarias no críticas (copiar enlace, mejoras progresivas de tooltip).
     - `client:load` **únicamente** para un control crítico *above the fold* y debidamente justificado.
   - Nunca uses `client:only` salvo que la API dependa estrictamente de `window`/`canvas` y exista un fallback SSR limpio.

3. **Rutas reales y prerendering (sin routing condicional)**
   - **Prohibido** el routing condicional en cliente, pestañas falsas tipo SPA o una sola ruta con `if/switch` para mostrar distintas secciones.
   - Cada vista es una ruta real en `src/pages/`.
   - Usa **prerender por defecto** (`export const prerender = true`) en páginas editoriales, guías de reformas y herramientas alimentadas por snapshots (`/` , `/sin-cuento`, `/reformas`, `/reformas/[slug]`, `/tarjeta`).
   - Reserva **SSR** (`export const prerender = false`) para rutas que realmente dependen de consultas dinámicas en tiempo real o generación bajo demanda (`/tu-ciudad/[municipio]`, `/api/*`).
   - Los endpoints ligeros bajo `src/pages/api/` leen desde **Cloudflare KV** (refrescado periódicamente mediante **Cron Trigger**) en lugar de golpear `datos.gov.co` en cada request del usuario.

4. **Tests unitarios obligatorios (`bun test`)**
   - Cualquier cambio en `src/lib/calculo.ts` (IPC, `% del PIB`, `UVT`, Modo Casa), `src/lib/format.ts` o `src/lib/schemas.ts` **debe** incluir o actualizar pruebas con `bun test`.

5. **Estilos con Tailwind CSS v4 y tipografía**
   - Define y reutiliza los tokens semánticos dentro de `@theme` en `src/styles/global.css`.
   - Tipografía oficial: **`Inter` + `Geist`** (reemplazando `Atkinson` del starter en `astro.config.mjs`).
   - Mantén la estética **Minimalista contemporáneo** (blanco puro `#FFFFFF`, superficies `#F8FAFC`, bordes `#E4E4E7`, tinta `#0F172A`, sin fondo crema ni fuentes serif de periódico).
   - Aplica **`tabular-nums`** (`font-variant-numeric: tabular-nums`) a **todas** las cifras monetarias, porcentajes y columnas numéricas.
   - No añadas librerías de UI o gráficos pesadas si HTML/CSS/SVG ligero resuelve la visualización.

6. **Tono, naming y rigor auditable**
   - Todo el texto visible va en **español coloquial de Colombia**, cercano y sin jerga innecesaria.
   - Mantén el término oficial técnico en pequeño o dentro de un **glosario punteado con explicación en 1 línea**.
   - **Neutralidad verificable:** toda cifra debe acompañarse de `fuente`, `urlOficial` y `fechaCorte`; toda serie histórica comparativa debe cubrir **múltiples periodos presidenciales** (nunca un solo gobierno); las reformas muestran siempre `Lo que defienden` y `Lo que critican` de forma simétrica.
   - Los snapshots y datos externos deben validarse (manejar nulos, rezagos y cambios de esquema).

## Documentación del proyecto (lectura obligatoria)

- [Arquitectura, rutas e islas Svelte 5](docs/ARQUITECTURA.md)
- [Sistema de diseño, referencias Stitch y guía de microcopy](docs/SISTEMA_DISENO_Y_CONTENIDO.md)
- [Fuentes oficiales, contratos de datos y cifras base](docs/FUENTES_DE_DATOS.md)

## Documentación oficial de Astro

- [Adding pages, dynamic routes, or middleware](https://docs.astro.build/en/guides/routing/)
- [Working with Astro components](https://docs.astro.build/en/basics/astro-components/)
- [Using React, Vue, Svelte, or other framework components](https://docs.astro.build/en/guides/framework-components/)
- [Adding or managing content](https://docs.astro.build/en/guides/content-collections/)
- [Adding styles or using Tailwind](https://docs.astro.build/en/guides/styling/)
- [Supporting multiple languages](https://docs.astro.build/en/guides/internationalization/)
