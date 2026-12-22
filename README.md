# Colombobos

Medio digital de periodismo de datos fiscales enfocado en el ciudadano de a pie en Colombia: traduce el presupuesto, la deuda, las reformas y los contratos públicos a lenguaje cercano, con fuentes oficiales verificables y sin sesgo partidista.

## Stack

- **Framework:** [Astro 7](https://astro.build) con `@astrojs/cloudflare` (prerender por defecto + SSR donde aplica)
- **Tipografía:** `Inter` + `Geist` con `tabular-nums`
- **Interactividad:** [Svelte 5](https://svelte.dev) en islas pequeñas y quirúrgicas (`client:visible` / `client:idle`)
- **Estilos:** [Tailwind CSS v4](https://tailwindcss.com)
- **Datos y APIs:** snapshots versionados en `src/data/` + endpoints ligeros en `src/pages/api/` con **Cloudflare KV** y **GitHub Actions**
- **Contenido editorial:** MDX (`@astrojs/mdx`) + Content Collections
- **Iconos y tarjetas PNG:** `astro-iconify`, `astro-og-canvas` y `sharp`
- **Runtime y tests:** [Bun](https://bun.sh) (`bun test`)

## Comandos rápidos

```bash
bun install                 # Instalar dependencias
bun run dev                 # Levantar servidor local
bun scripts/sincronizar.ts nacional    # Probar la actualización nacional sin escribir en KV
bun scripts/sincronizar.ts municipios  # Validar el corte territorial en memoria
bun scripts/actualizar.ts   # Regenerar respaldos desde las fuentes oficiales
bun scripts/antiguedad.ts   # Revisar cortes y consultas de producción sin escribir datos
bun scripts/vigencias.ts    # Detectar nuevos años y referencias pendientes de revisión
bun scripts/directa.ts      # Actualizar contratación directa por entidad con SECOP II
bun test                    # Ejecutar tests unitarios (cálculos, formato y esquemas)
bun run build               # Compilar producción (Cloudflare Workers)
bun run preview             # Probar el build localmente
bun run generate-types      # Generar tipos de Cloudflare Workers
```

## Dominio público

El sitio usa `https://colombobos.anime-api.workers.dev` por defecto. Al conectar el dominio propio, configura `PUBLIC_SITE_URL` como variable de **compilación** en Cloudflare Workers Builds y vuelve a desplegar. Usa un origen HTTPS sin ruta. Para probarlo localmente ejecuta `PUBLIC_SITE_URL=https://ejemplo.test bun run build`.

Astro usa ese origen para el sitemap, las canónicas, las vistas previas sociales y los enlaces compartidos. Las tarjetas muestran el dominio sin protocolo. Mantén disponible el endpoint de sincronización en workers.dev, que tiene su propia configuración de autenticación en [Fuentes de datos](docs/FUENTES_DE_DATOS.md).

## Documentación

- [AGENTS.md](AGENTS.md) — Reglas obligatorias para agentes y colaboradores (JS mínimo, islas Svelte 5, rutas reales, `bun test`, rigor editorial).
- [docs/ARQUITECTURA.md](docs/ARQUITECTURA.md) — Mapa de rutas, endpoints API + KV + Cron, islas Svelte 5, estructura de `src/` y roadmap por hitos.
- [DESIGN.md](DESIGN.md) — Design system real verificado en código, tokens Tailwind v4, `Inter` + `Geist`, guía de microcopy coloquial y referencias históricas de Stitch.
- [docs/FUENTES_DE_DATOS.md](docs/FUENTES_DE_DATOS.md) — APIs y portales oficiales (`datos.gov.co`, BanRep, DANE, DNP, SECOP II), validaciones, fechas de corte y actualización programada.

## Roadmap

1. **Hito 1 — Fundación + Portada (`/`):** limpiar starter, configurar `Inter` + `Geist`, tokens Tailwind v4, `BaseLayout`, `Glosario`, tests base (`bun test`) y **Tu bolsillo**.
2. **Hito 2 — Core viral:** `/sin-cuento`, `/tarjeta` y `/api/tarjeta.png`.
3. **Hito 3 — Capa editorial:** `/reformas` y `/reformas/[slug]` en MDX.
4. **Hito 4 — Endpoints API + KV + Cron + Territorial:** `/api/*`, Cloudflare KV, GitHub Actions y `/tu-ciudad/[municipio]` conectado a `datos.gov.co`.
