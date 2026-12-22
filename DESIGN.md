# DESIGN.md — Colombobos

> **Cómo leer este documento (regla para humanos y modelos de IA):**
> Este design system describe **exclusivamente** lo que está verificado en el código actual de este repositorio (`src/`, `astro.config.mjs`, `package.json`, `public/`) más las guías de microcopy, patrones UX e IDs históricos migrados desde `docs/SISTEMA_DISENO_Y_CONTENIDO.md` (eliminado tras consolidarse aquí) al corte de análisis (`2026-12-21`).
> **No inventa ni cierra decisiones que el proyecto aún no ha estandarizado.**
> Cada regla distingue explícitamente entre:
> - **Confirmado**: token, clase o patrón verificado en el código actual.
> - **Excepción aceptada**: estilo heredado que se mantiene **de momento** por decisión explícita del usuario.
> - **Drift / Híbrido**: conflicto real entre el código actual y el asset histórico en Stitch (`assets/b59afdbeb9ea4689b8d888845371e399`).
> - **Sin definir (no asumir)**: decisiones abiertas donde **ningún modelo debe imponerse una restricción por suposición**.

---

## 0. Desalineación entre el código y Stitch

Antes de diseñar o implementar cualquier pantalla, ten presente que conviven **dos fuentes distintas** (la antigua `docs/SISTEMA_DISENO_Y_CONTENIDO.md` ya se consolidó y eliminó):

| Fuente | Estado real | Estética / tokens |
| --- | --- | --- |
| **1. Árbol de trabajo local (`src/` sin commitear)** | **Fuente primaria de verdad** (`git status` muestra cambios grandes en `global.css`, `BaseLayout.astro`, todas las páginas y 18 islas Svelte + 11 archivos nuevos). | Editorial de lectura interactiva con trazos de rotulador/subrayado SVG (`.relato`, `.vinculo`, `.dato`, `.hallazgo`, `.subrayado`, `.alerta`), sin tarjetas con borde en la mayoría de secciones, acento `#244BE8`, noche `#102052`, mango `#FFD35A`, ámbar `#FFB627`, coral `#F26157`, panel `#F2F5FA`. |
| **2. Stitch (`assets/b59afdbeb9ea4689b8d888845371e399`)** | **Histórico / maqueta inicial** (aún llamado *"Cuentas Claras Colombia"*). | Paleta Material-like lavanda (`surface: #faf8ff`, `primary: #0037b0`, `primary-container: #1d4ed8`, `secondary: #006c4e`, `tertiary: #733100`, `error: #ba1a1a`). No coincide con el `#FFFFFF` ni con la paleta cobalto/noche/ámbar del repo. |

**Regla operativa:** al modificar código existente, toma **`src/styles/global.css` y el árbol de trabajo actual** como referencia primaria — pero confirma con el usuario antes de borrar o imponer decisiones marcadas como **Sin definir** o **Drift**.

---

## 1. Principios verificados en el código

1. **HTML-first y JS mínimo (`AGENTS.md` + `src/`):**
   - Acordeones → `<details>` / `<summary>` nativos.
   - Glosario inline → Popover API (`popover="auto"` + `popovertarget`).
   - Modales de texto oficial / detalle de contrato / gráfica ampliada → `<dialog>` nativo.
   - Interactividad puntual en islas Svelte 5 con runes (`$state`, `$derived`, `$props`).
2. **Prosa interactiva sobre tarjetas encajonadas (en las vistas refactorizadas):**
   - Las secciones principales de `/`, `/sin-cuento`, `/reformas`, `/tu-ciudad`, `/metodologia` y `/tarjeta` se apoyan en **espacio en blanco abierto (`gap-section` / `mt-section`), jerarquía tipográfica y separadores horizontales (`border-t` / `border-b`)**, evitando cajas con borde alrededor de cada bloque.
   - *Excepción aceptada temporalmente:* se mantienen **de momento** los contenedores con borde/fondo, badges pill pastel y botones `rounded-xl` en `<dialog>`, `Glosario.astro`, `reformas/[slug].astro`, `tu-ciudad/[municipio].astro`, `MapaObras.svelte`, `VerificacionesFeed.svelte` y `TarjetaStudio.svelte`. No migrarlos al lenguaje de trazos salvo petición explícita.
3. **Cifras auditables y lenguaje colombiano cercano:**
   - Toda cifra relevante enlaza o muestra `fuente`, `urlOficial` y `fechaCorte` (`FuentePie.astro` o enlace directo con `↗`).
   - Formato numérico obligatorio (`src/lib/format.ts`): miles con punto (`.`), decimales con coma (`,`), menos tipográfico `−` (`U+2212`), `tabular-nums`.
   - Términos técnicos acompañados de `<Glosario id="..." />` o `terminoOficial` secundario.
4. **Neutralidad verificable:**
   - Series históricas comparan múltiples gobiernos (`2010–2026`).
   - Reformas presentan simetría entre `Lo que defienden` y `Lo que critican`.
   - Datos proyectados se distinguen visualmente (tramo punteado o patrón rayado diagonal).

---

## 2. Color y contraste (verificado)

### 2.1 Tokens oficiales activos (`src/styles/global.css` — `@theme`)

Contrastes calculados con fórmula WCAG 2.1 sobre `#FFFFFF` salvo indicación expresa.

| Token Tailwind / CSS | Hex | Rol verificado en código | Contraste | Estado |
| --- | --- | --- | --- | --- |
| `--color-bg` | `#FFFFFF` | Fondo principal de página y popovers | — | Confirmado |
| `--color-surface` | `#F8FAFC` | Fondo sutil en encabezados de tabla, recuadros de ejemplo en `<dialog>` / `<Glosario>`, etiquetas de resumen en reformas | — | Confirmado |
| `--color-panel` | `#F2F5FA` | Fondo de footer, fondo de barras de progreso en `index.astro`, `ComparadorCiudades`, `MapaObras` | — | Confirmado |
| `--color-border` | `#E4E4E7` | Separadores `1px`, bordes de header/bottom-nav/dialog/popover, fondo de `BarraAjustable` | — | Confirmado |
| `--color-ink` | `#0F172A` | Títulos, cifras héroe, texto base | `17,85:1` (AAA) vs `#FFFFFF` | Confirmado |
| `--color-ink-muted` | `#506079` | Subtítulos, metadatos, navegación inactiva, etiquetas de formulario | `6,38:1` (AA) vs `#FFFFFF` · `5,84:1` (AA) vs `#F2F5FA` | Confirmado |
| `--color-ink-subtle` | `#566780` | Metadatos secundarios, fuentes, iconos de glosario, nav móvil inactiva | `5,76:1` (AA) vs `#FFFFFF` · `5,50:1` (AA) vs `#F8FAFC` · `5,27:1` (AA) vs `#F2F5FA` | Confirmado |
| `--color-accent` | `#244BE8` | Acciones primarias (`.action`), enlaces interactivos, pestaña activa, serie principal | `6,47:1` (AA) vs `#FFFFFF` · `5,92:1` (AA) vs `#F2F5FA` · `5,30:1` (AA) vs `#DBEAFE` | Confirmado |
| `--color-night` | `#102052` | Hover de `.action`, hover de `.vinculo`, barra secundaria/comparada, fondo del tema `oscuro` de tarjetas exportadas | `15,55:1` (AAA) vs `#FFFFFF` | Confirmado |
| `--color-mango` | `#FFD35A` | Definido en `@theme`; **solo usado hoy** como acento del tema `oscuro` en `tarjeta-svg.ts` | `12,51:1` (AAA) con `#0F172A` · `10,90:1` (AAA) con `#102052` | Confirmado (uso limitado) |
| `--color-ambar` | `#FFB627` | Definido en `@theme` (y dentro del SVG data-URI de `--doble` y `--rotulador`) | `10,18:1` (AAA) con `#0F172A` | Confirmado |
| `--color-coral` | `#F26157` | Segmento de déficit en `ModoCasaToggle` / `IngresoHogar` (y trazo SVG en `--onda`) | `3,17:1` (solo AA-grande / gráfico) vs `#FFFFFF` — **no usar para texto pequeño** | Confirmado |
| `--color-ok` | `#047857` | Alivio (`Te alivia`), estado en ejecución/entregada, confirmación | `5,48:1` (AA) vs `#FFFFFF` · `5,21:1` (AA) vs `#ECFDF5` | Confirmado |
| `--color-warn` | `#934405` | Advertencias, `OJO AL DATO`, prórrogas, inflación, segunda ciudad en comparador | `6,84:1` (AA) vs `#FFFFFF` · `6,60:1` (AA) vs `#FFFBEB` · `5,37:1` (AA) vs rotulador `#FFE287` | Confirmado |
| `--color-alert` | `#BC343B` | Déficit, impacto negativo (`Te sube`), obra atrasada, errores | `5,69:1` (AA) vs `#FFFFFF` · `5,18:1` (AA) vs `#FFF1F2` | Confirmado |

### 2.2 Trazos y colores ad-hoc en `global.css` (fuera de `@theme`)

| Uso | Valor | Notas |
| --- | --- | --- |
| Anillo `:focus-visible` | `#5286ff` | `outline: 3px solid #5286ff; outline-offset: 3px;` |
| Fondo `.track` | `#e4ebf5` | Distinto de `--color-panel` (`#F2F5FA`) y `--color-border` (`#E4E4E7`) |
| Destello `:target` | `#eef4ff` | Animación `lectura-destino` `0.9s` |
| Hover de `.vinculo.alerta` | texto `#95262d` sobre `#ffe0dc` | `6,54:1` (AA) |
| `--curva` (subrayado de enlace/opción) | SVG `#3F64EF` | Trazo curvo que se estira con el ancho |
| `--doble` (subrayado de énfasis `h1` / activo) | SVG `#FFB627` + `#EF891D` | Doble trazo cálido |
| `--onda` (subrayado de `.alerta`) | SVG `#F26157` | Línea ondulada repetible en X |
| `--rotulador` (`.hallazgo`) | SVG `#FFD452` (0.68) + `#FFB627` (0.34) | Resaltador amarillo cálido |
| `--rotulador-azul` (`.dato` / hover `.vinculo`) | SVG `#B9D4FF` + `#76A2FF` (0.28) | Resaltador azul cielo (`10,31:1` AAA con `#102052`) |

### 2.3 Drift real de colores dentro de `src/` (deuda de consistencia)

Estos valores **existen actualmente en `src/`**, pero **no coinciden** con `@theme`:

- **Hexes antiguos (`docs/` previo) aún hardcodeados en islas y SVGs:**
  - `#1D4ED8` en lugar de `#244BE8` (`FlujoGastoToggle`, `MapaObras`, `SerieHistoricaChart`, sombra de `BarraAjustable`).
  - `#BE123C` en lugar de `#BC343B` (`FlujoGastoToggle`, `IngresoSliderReforma`, `MapaObras`, `tarjeta-svg.ts` claro).
  - `#B45309` en lugar de `#934405` (`FlujoGastoToggle`, `MapaObras`, `SerieHistoricaChart`, `tarjeta-svg.ts` claro).
  - `#475569` / `#64748B` / `#94A3B8` en SVGs (`IngresoSliderReforma`, `MapaObras`, `SerieHistoricaChart`, `FlujoGastoToggle`, `tarjeta-svg.ts`).
  - **Riesgo de contraste detectado:**
    - `#94A3B8` sobre `#FFFFFF` tiene `2,56:1` (**FAIL** para texto normal; evitar para etiquetas legibles).
    - `#64748B` sobre `#DBEAFE` (banda presidencial activa en `SerieHistoricaChart`) tiene `3,90:1` (solo AA-grande, insuficiente para texto `10–11px`).
    - `#64748B` sobre `#EFF4FB` tiene `4,31:1` (por debajo de `4,5:1` para texto pequeño).
- **Rampas Tailwind por defecto sin tokenizar:**
  - `rose-50` / `rose-200`, `emerald-50` / `emerald-200`, `amber-50` / `amber-100` / `amber-200` / `amber-300` / `amber-400` / `amber-500`, `blue-50` / `blue-200` / `blue-300` / `blue-800`, `slate-300`.
  - Concentradas en: `VerificacionesFeed.svelte`, `MapaObras.svelte`, `reformas/[slug].astro`, `tu-ciudad/[municipio].astro`, `TarjetaStudio.svelte`, `ComprobadorCifras.svelte`, `GastosCotidianos.svelte`, `ComparadorCiudades.svelte`, `IngresoSliderReforma.svelte` e `index.astro`.
- **Paletas exclusivas de gráficas/mapas (sin token):**
  - `DeudaBarras.svelte`: `#a5bbea` (barra base), `#6684cd` (pico), `#eff4fb` (banda alterna), `#dbeafe` (banda activa).
  - `MapaMunicipios.astro`: `#e4eaf1` (país), `#b8cffb` (depto disponible), `#91b4fa` (hover), `#385685` (punto inactivo).
  - `FlujoGastoToggle.svelte`: rampas de 3 tonos para el waffle `10×10` (`alert`, `accent`, `ok`, `warn`, `ink`).

---

## 3. Tipografía y formato numérico (confirmado)

### 3.1 Familias cargadas (`astro.config.mjs`)

- Astro precarga los subconjuntos locales en español de `src/assets/fonts/`. Los archivos conservan el rango variable 400–900 para mantener los anchos originales en los pesos usados. Las versiones latinas originales de Google Fonts quedan disponibles para otros caracteres. Para regenerar los subconjuntos después de compilar, usa `uv run scripts/fuentes.py` y vuelve a compilar para publicar los cambios.
- **Body (`--font-sans`):** `Inter`, pesos `[400, 500, 600, 700]`, estilo `normal`, fallback `system-ui, sans-serif`.
- **Display (`--font-display`):** `Geist`, pesos `[500, 600, 700]`, fallback `Inter, system-ui, sans-serif`.
  - *Nota:* en `global.css`, `.section-title` y `.dato`/`.hallazgo`/`.alerta` usan `font-weight: 650` (peso intermedio variable); `Deuda.astro` / `MapaMunicipios.astro` usan `750`. Las fuentes cargadas declaran pesos discretos (`500, 600, 700`); confirmar en navegador si se resuelve como variable font o si se ajusta a `600`/`700`.
- **Monospace (`font-mono`):** usada solo puntualmente para IDs de dataset/contrato y fórmulas (`metodologia.astro`, `tu-ciudad/[municipio].astro`). **No hay fuente monospace custom declarada** (usa fallback del sistema/Tailwind).
- **Sin serif.**

### 3.2 Escala tipográfica verificada (`src/styles/global.css`)

| Clase / elemento | Familia | Tamaño | Peso | Line-height | Tracking |
| --- | --- | --- | --- | --- | --- |
| `main h1` | `--font-display` | `clamp(2.1rem, 5.2vw, 3.65rem)` (~33.6–58.4px) | `700` | `1.06` | `−0.055em` |
| Cifra héroe deuda (`.editorial .valor`) | `--font-display` | `clamp(3.75rem, 7vw, 5.5rem)` (móvil `clamp(2.6rem, 12vw, 3.75rem)`) | `600` | `1` | `tighter` |
| `.section-title` (`h2`) | `--font-display` | `clamp(1.4rem, 3vw, 1.875rem)` (~22.4–30px) | `650` | `1.2` | `−0.035em` |
| `.brand` | `--font-display` | `clamp(1.2rem, 4vw, 1.5625rem)` (~19.2–25px) | `700` | `1.1` | `−0.05em` |
| `.entrada` (lead) | `--font-sans` | `clamp(1.125rem, 1.75vw, 1.375rem)` (18–22px) | heredado | `1.55` | normal (`max-width: 67ch`, `text-wrap: pretty`) |
| `.relato` (prosa interactiva) | `--font-sans` | heredado (`1rem` típico) | heredado | `1.75` | normal (`max-width: 65ch`, `text-wrap: pretty`) |
| `.eyebrow` | `--font-sans` | `0.75rem` (12px) | `700` | heredado | `+0.1em`, `uppercase`, `--color-accent` |
| `.action` | `--font-sans` | `0.875rem` (14px) | `600` | heredado | normal |
| Nav desktop (`header nav a`) | `--font-sans` | `15px` | `500` | heredado | normal |
| Nav móvil (bottom nav) | `--font-sans` | `11px` | `500` | heredado | normal |
| Metadatos / `FuentePie` | `--font-sans` | `13px` / `text-xs` (`12px`) / `text-[11px]` | `400–600` | heredado | normal |
| Base `h1–h4` | `--font-display` | — | — | — | `−0.02em` |

### 3.3 Números y convenciones `es-CO` (`src/lib/format.ts`)

- `html` y `.num` aplican `font-variant-numeric: tabular-nums`.
- Separador de miles: punto (`.`) — ej. `$5.500.000`.
- Separador decimal: coma (`,`) — ej. `58,4%`, `$264,5 billones`.
- Signo negativo: menos tipográfico `−` (`U+2212`), nunca guion ASCII `-`.
- Compactación (`formatCOP(..., { compacto: true })`): `k`, `M`, `B`.
- Puntos porcentuales (`formatPP`): `−7,2 pp` o forma completa `punto porcentual` / `puntos porcentuales`.
- Fecha corta (`formatFechaCorte`): `Dic 2026` (`Ene..Dic` + año).

---

## 4. Layout, contenedor, breakpoints y capas

### 4.1 Confirmado en código

- **Contenedor único (`.wrap`):** `width: min(60rem, 90%)` (`960px` máx.), centrado con `margin-inline: auto`.
- **Ritmo vertical principal:** `--spacing-section: clamp(4rem, 8vw, 6.5rem)` (`64px`–`104px`), usado como `my-section`, `mt-section`, `gap-section`, `space-y-section`.
- **Header (`BaseLayout.astro`):**
  - `sticky top-0 z-40 border-b border-border bg-bg/95 backdrop-blur-sm`
  - Altura: `h-18` (72px) móvil/tablet, `lg:h-21` (84px) escritorio.
  - Contiene: `.brand` (`Colombobos`), nav desktop (`hidden lg:flex`, 5 links: `Tu bolsillo`, `Sin cuento`, `Reformas`, `Tu ciudad`, `Fuentes`), y CTA `.action` (`Crear tarjeta`).
  - *Drift vs `docs/`:* el doc menciona un badge global `Cifras oficiales · Dic 2026` en el header, pero **en el código actual no existe** (el corte aparece en el contenido de cada sección y el footer dice *"Cifras de referencia · Consulta el corte de cada dato"*).
- **Bottom nav móvil (`BaseLayout.astro`):**
  - `fixed inset-x-0 bottom-0 z-40 border-t border-border bg-bg pb-[env(safe-area-inset-bottom)] lg:hidden`
  - 4 columnas (`grid-cols-4 h-16`): `Bolsillo`, `Sin cuento`, `Reformas`, `Tu ciudad`.
  - Footer añade `pb-28 lg:pb-7` para no quedar cubierto.
- **Scroll padding global:** `scroll-padding: 6rem 0` (evita que anclas queden bajo el header sticky).
- **Touch targets:** patrón extendido `min-h-11` (`44px`) en botones, links interactivos, `<select>`, `<summary>`, `.action`, `.segments`, `.opciones`.
- **Breakpoints usados:** mezcla de Tailwind estándar (`sm` `640px`, `md` `768px`, `lg` `1024px`, `xl` `1280px`) y media queries CSS modernas (`width < 40rem`, `width >= 40rem`, `width < 48rem`, `max-width: 639px`).
- **Z-index verificados:** únicamente `z-40` (header + bottom nav), `z-50` (toast temporal en `TarjetaStudio`), `z-60` (`.glosario-popover`). No existe escala completa `z-*`.

---

## 5. Lenguaje de prosa interactiva y primitivos de UI (`global.css`)

Este es el **rasgo más distintivo** del diseño actual y debe preservarse (salvo que el usuario pida cambiarlo):

| Clase | Apariencia verificada | Uso |
| --- | --- | --- |
| `.vinculo` | Texto `--color-accent`, subrayado SVG curvo (`--curva`); al hover/focus/`aria-pressed`/`checked` cambia a `--color-night` con resaltador azul (`--rotulador-azul`). | Enlaces y botones embebidos dentro de párrafos `.relato` o listas. |
| `.editable` | Igual familia visual que `.vinculo`, `min-height: 44px`, `tabular-nums`, `field-sizing: content` en `<select>` y `<input type="number">`. | Selectores e inputs en línea dentro de frases (*"Quiero ver las reformas para..."*, *"Gano `$5.500.000` al mes"*). |
| `.dato` | `font-weight: 650`, texto `--color-ink`, fondo `--rotulador-azul`. | Resalta un dato/cifra clave positiva o neutra dentro del texto. |
| `.hallazgo` | `font-weight: 650`, texto `--color-ink` (o `--color-warn` en `.vinculo.hallazgo`), fondo `--rotulador` (amarillo). | Resalta hallazgos, brechas, proyecciones o escenarios hipotéticos. |
| `.subrayado` | Subrayado doble cálido (`--doble`) en la base. | Énfasis en 1 palabra clave del `<h1>` o en el valor activo de gráficas. |
| `.alerta` | `font-weight: 650`, texto `--color-alert`, onda roja (`--onda`) debajo. | Déficits, pérdidas de poder de compra o faltantes. |
| `.trazo` | Texto `--color-accent`, `font-weight: 600`, subrayado `--curva`. | Estado activo de navegación desktop y hitos seleccionados en `DeudaBarras`. |
| `.segments` / `.opciones` | Flex wrap de botones/enlaces (`min-height: 44px`), sin bordes ni pills; el estado activo (`aria-pressed="true"` / `aria-current="page"`) y hover usan `--color-accent` + `--curva`. | Filtros, selectores de vista, toggles de lentes y comparadores. |
| `.action` | Botón primario sólido (`bg-accent`, texto blanco, `min-h: 44px`, `border-radius: 0.5625rem` / `9px`, hover `bg-night`). | CTA principal (`Crear tarjeta`, `Consultar`, `Comparar`). |
| `.track` | Barra de progreso plana (`height: 0.625rem`, `bg: #e4ebf5`, sin border-radius por defecto). | Barras proporcionales en portada, `FlujoGastoToggle`, `ComprobadorCifras`, `tu-ciudad`, `GastosCotidianos`. |
| `.glosario-popover` | Popover nativo (`popover="auto"`), bottom sheet centrado en móvil (`bottom: 5rem`) y modal centrado en `>= 768px`, `border: 1px solid var(--color-border)`, `rounded: 0.75rem`, `shadow: 0 12px 32px rgba(15,23,42,0.12)`. | Definición de 1 línea + término oficial + ejemplo concreto. |

### Reglas de `forced-colors`

En `@media (forced-colors: active)`, `.vinculo`, `.editable`, `.trazo`, `.alerta` y estados `aria-pressed="true"` en `.segments`/`.opciones` degradan a `text-decoration: underline`.

---

## 6. Movimiento y animaciones (confirmado)

Tokens en `:root` (`src/styles/global.css`):

| Token | Valor | Uso |
| --- | --- | --- |
| `--duration-quick` | `150ms` | Cambios de color, foco/hover, transiciones de punto/halo |
| `--duration-fast` | `240ms` | Entrada de barras, apertura `<dialog>`, `anim-dot-pop` |
| `--duration-medium` | `350ms` | `anim-bar-smooth` (width), `anim-fade-in` |
| `--duration-slow` | `480ms` | `anim-bar` (`scaleX`), `anim-line-draw` (`stroke-dashoffset`) |
| `--ease-smooth-out` | `cubic-bezier(0.22, 1, 0.36, 1)` | Curva estándar para barras, líneas, `<dialog>` y tooltips |

Otras animaciones verificadas:
- **Conteo numérico reactivo (`src/lib/tween.svelte.ts` + `src/lib/countup.ts`):** `easeOutCubic`, SSR-safe (inicia en el valor final sin saltar desde `0`), duración típica `180ms` (`CifraAnimada`) a `340–360ms`.
- **Apertura `<dialog>`:** `@starting-style` + `transition-behavior: allow-discrete` (`opacity` + `translateY(6px) scale(0.98)`), sin JS extra.
- **Accesibilidad:** `@media (prefers-reduced-motion: reduce)` desactiva **todas** las animaciones CSS, transiciones de barras/diálogos y el tween numérico en JS.

---

## 7. Patrones de visualización de datos (verificados en `src/`)

| Componente | Tipo | Paleta / detalles clave |
| --- | --- | --- |
| `DeudaBarras.svelte` | Barras verticales interactivas + vista ampliada en `<dialog>` | Bandas presidenciales alternadas (`#eff4fb` / `#dbeafe`), pico `#6684cd`, barra activa `--color-accent`, barra base de comparación `--color-night`, último año proyectado con rayado diagonal `-45deg`, arrastre táctil + teclado (`ArrowLeft`/`Right`/`Home`/`End`/`Escape`), deep-link `?deuda=&comparar=`. |
| `SerieHistoricaChart.svelte` | Líneas SVG multi-gobierno (`2010–2026`) | Nominal dashed `#64748B`, real sólida `#1D4ED8`, franja/línea de inflación `#B45309`, tooltip `.etiqueta` con glassmorphism (`rgb(255 255 255 / 78%)` + `backdrop-filter: blur(8px)`). |
| `FlujoGastoToggle.svelte` | Barras proporcionales **y** Waffle `10×10` (*Billete de $100.000*) | Toggle `Gastos`/`Ingresos`, selector de unidad (`billete`, `total`, `porcentaje`, `casa`), waffle SVG `1 cuadro = $1.000` con paletas de 3 tonos. |
| `RecorridoPresupuesto.astro` | Diagrama de cintas SVG (0 KB JS) | Fondos `#102052` (orígenes) y `#244be8` (sectores) con opacidad alternada `.85`/`.45`, hover/check vía `:has()` CSS puro. |
| `MapaMunicipios.astro` | Mapa coroplético SVG (`Natural Earth 1:10m`) | Zoom por departamento mediante CSS `transform: translate(...) scale(2.4)`, `#b8cffb` disponible, `#e4eaf1` inactivo, `accent` ciudad A, `warn` ciudad B. |
| `MapaObras.svelte` | 3 vistas: `Lista` / `Riesgo` (scatter 45°) / `Mapa esquemático` | Triángulo superior izquierdo en `#BE123C` (0.06/0.25 opacidad) cuando lo pagado supera lo construido; `atrasada` carmesí, `en-curso` azul, `entregada` esmeralda. |
| `ComparadorCiudades.svelte` | Barras lado a lado + barra de brecha | Ciudad A en `accent`, Ciudad B en `warn`, brecha resaltada en `amber-400`, atrasadas en `alert`/`ok`. |
| `BarraAjustable.svelte` | Slider nativo superpuesto sobre barra custom | Track `h-3` (`rounded-sm`), thumb circular `18px` (`border: 3px solid var(--color-accent)`), soporta modo `dividida` y cruce por cero. |
| `IngresoSliderReforma.svelte` | Curva marginal progresiva SVG + slider nativo | Banda entre tasa baja/alta en `#BE123C` (0.14), tramo $0 en `#047857`, línea vertical de umbral UVT. |

---

## 8. Sub-sistema independiente: Tarjetas exportables (`src/lib/tarjeta-svg.ts`)

Las tarjetas descargables/compartibles en `/tarjeta` y `/api/tarjeta.svg` tienen **su propio sistema visual** (no heredan Tailwind ni los trazos de rotulador de la web):

- **Formatos:** `1:1` (`1080×1080`), `9:16` (`1080×1920`), `16:9` (`1200×630`).
- **Temas (`PALETAS`):**
  - `claro`: `bg #FFFFFF`, `surface #F8FAFC`, `ink #0F172A`, `inkMuted #475569`, `inkSubtle #64748B`, `border #E4E4E7`, `accent #244BE8`, `ok #047857`, `warn #B45309`, `alert #BE123C`.
  - `oscuro`: `bg #102052`, `surface #1B3069`, `ink #FFFFFF`, `inkMuted #CBD5E1`, `inkSubtle #94A3B8`, `border #334155`, `accent #FFD35A`, `ok #34D399`, `warn #FBBF24`, `alert #FB7185`.
  - *Nota:* en `tarjeta-svg.ts`, el tema oscuro sí está contrastado (todos los tokens verificados ≥ `4,89:1` AA, y `ink`/`accent`/`inkMuted`/`ok`/`warn` en AAA sobre `#102052`).
- **Marca en tarjeta:** cuadrado `CB` (`rx: 9–11`) + texto `Colombobos`.
- **Invariante verificada:** la fuente oficial y la fecha de corte siempre se renderizan en el pie del SVG y no pueden ocultarse.

---

## 9. Guía de microcopy coloquial y patrones UX de claridad financiera

> *Migrado desde `docs/SISTEMA_DISENO_Y_CONTENIDO.md` (contenido aún vigente).*

### 9.1 Nombre público y navegación

- **Nombre oficial:** **`Colombobos`** (en maquetas históricas de Stitch aparecía *"Cuentas Claras Colombia"*; usar siempre **`Colombobos`** en header, `<title>`, meta OG y tarjetas SVG/PNG).
- **Badge principal de verificación:** **`OJO AL DATO`** (no usar `FALTA CONTEXTO`).
- **Regla de oro:** título cercano y escaneable en grande, término oficial verificable en pequeño o en tooltip (`<Glosario />`).

### 9.2 Equivalencias de vocabulario

> *Nota de contexto:* el código actual en `src/pages/index.astro` usa algunos títulos más sobrios (`Balance fiscal proyectado`, `Presupuesto pagado`, `Recaudo frente a la meta`). Trata esta tabla como **guía editorial de referencia**, no como reemplazo automático sin confirmar con el usuario.

| Usar en UI (principal) | Término oficial (discreto / tooltip) | Evitar como título principal |
| --- | --- | --- |
| `¿Cómo va la caja del país?` | — | `Pulso del País` |
| `¿Alcanza la plata?` | `Déficit fiscal` | `Balance fiscal` |
| `Lo que debemos (y los intereses)` | `Deuda pública` | `Servicio de la deuda` |
| `Lo prometido vs. lo gastado` | `Ejecución PGN` | `Ejecución presupuestal` |
| `¿Está entrando la plata esperada?` | `Recaudo DIAN` | `Recaudo tributario vs. meta` |
| `En papel` / `Con contrato` / `Ya pagado` | `Apropiado` / `Comprometido` / `Pagado` | Solo términos técnicos sin traducción |
| `Lo que no te dicen` (menú: `Sin cuento`) | Verificación de cifras con contexto | `Detector de Medias Verdades` |
| `¿Escuchaste un dato? Compruébalo` | — | `Comprueba una afirmación` |
| `Sin inflación` / `A plata de hoy` / `Por persona` | `Nominal` / `Real (IPC)` / `Per cápita` | Dejar términos técnicos solos |
| `Los 5 trucos con cifras más usados` | — | `Las 5 trampas estadísticas más comunes` |
| `Lo que dicen` / `Lo que no te cuentan` | — | `Lo que dice el político` / `Lo que suele omitir` |
| `LEY EN TRÁMITE · SIN SESGO` | `Proyecto de ley` | `PROYECTO DE LEY · ANÁLISIS NEUTRAL` |
| `¿Qué cambia con esta ley?` | — | `Ficha de Reforma en Curso` |
| `Pon cuánto te entra al mes` | — | `Simula tu bolsillo · Tu ingreso mensual` |
| `¿Qué dice cada lado?` (`Lo que defienden` / `Lo que critican`) | — | `Las dos caras del debate` (`A favor` / `En contra`) |
| `Arma tu tarjeta para WhatsApp` | — | `Estudio de Tarjeta Compartible` |
| `¿Cómo están las cuentas acá?` | `TerriData / CIFFIT` | `Salud financiera local` |
| `Plata propia vs. plata de Bogotá` | `Predial/ICA vs. SGP` | `Ingresos propios vs. Transferencias` |
| `¿Cómo van las obras?` (`Lo construido` vs. `Lo pagado`) | `MapaInversiones` | `Avance físico vs. financiero` |
| `Obra atrasada` | Rezago físico-financiero | `Alerta de rezago` |
| `Los contratos más grandes` | `SECOP II` | `Contratos grandes recientes` |
| `Pidió más plazo` / `Subió +12%` | `Prórroga` / `Adición presupuestal` | — |

### 9.3 Patrones UX de claridad financiera

1. **Glosario inline (subrayado punteado + icono `info`):** obligatorio en `PIB`, `PGN`, `IPC`, `pp`, `UVT`, `SGP`, `base gravable`, `Régimen Simple`, `CIFFIT`, `TerriData` y etapas del gasto. Definición en 1 línea + ejemplo concreto (ej. `95 UVT ≈ $4.975.530 en 2026`).
2. **Tooltips activos en gráficas y mapas:** crosshair vertical + lectura por año/hito en series `2010–2026` (mostrando periodo presidencial y eventos clave) y detalle anclado sobre obras atrasadas.
3. **Sliders y presets de bolsillo:** Modo Casa con presets e ingreso editable (recordando siempre dónde termina la analogía del hogar) y slider en reformas.
4. **Progressive disclosure:** acordeones de reforma (`<details name="articulos-reforma">`) con solo 1 artículo abierto y los demás resumiendo impacto en la cabecera cerrada.
5. **Drawers / modales auditables (`<dialog>`):** leer texto oficial o detalle de contrato sin perder filtros ni posición de página.
6. **Tarjetas compartibles íntegras:** la fuente oficial y la fecha de corte **no se pueden ocultar ni recortar** en `/tarjeta` ni en `/api/tarjeta.svg`. Los avisos temporales (`"SVG descargado"`, `"Enlace copiado"`) nunca aparecen fijos en estado inicial.

---

## 10. Referencia histórica en Stitch (no vinculante)

> Maquetas iniciales migradas desde el documento eliminado. **No tomar sus colores ni su tipografía como fuente de verdad** (ver §0).

- **Proyecto Stitch:** ID `15641327125566166132` (https://stitch.withgoogle.com)
- **Design System asset:** `assets/b59afdbeb9ea4689b8d888845371e399`

| Vista / Ruta | ID Escritorio (`1440px`) | ID Móvil (`390px`) |
| --- | --- | --- |
| **Tu bolsillo** (`/`) | `9b0f01f04fce4b88b143e69f0e39a8ff` | `9849a87c39ea4e7fb96908eb03a2a809` |
| **Lo que no te dicen** (`/sin-cuento`) | `9b40090756324d059bdc912457e6946f` | `3edc43e230544bf199d3892fdac3ef63` |
| **¿Qué cambia con esta ley?** (`/reformas/[slug]`) | `5354ecd3336948ee84ca28378b71877d` | `d2ab0926505341e09bf323cc0552dfa5` |
| **Arma tu tarjeta** (`/tarjeta`) | `a2e1b01517dd48e18bf7c090513e6329` | `7060d99562824782838cd90202a8aa13` |
| **¿Y en mi municipio qué?** (`/tu-ciudad/[municipio]`) | `afab6b265db046f18a7d58ae2de34803` | `729827330c914f0aab8972662046da82` |

---

## 11. Decisiones cerradas y puntos NO definidos (NO asumir)

### Excepción explícitamente aceptada

- **Pills pastel y botones `rounded-xl`** en `reformas/[slug].astro`, `tu-ciudad/[municipio].astro`, `MapaObras.svelte`, `VerificacionesFeed.svelte` y `TarjetaStudio.svelte`: **se mantienen como excepción de momento** (decisión del usuario, `2026-12-21`). No migrarlos a `.vinculo`/`.segments`/`.action` sin que se pida.

### Sin definir (NO asumir)

Para evitar que otros modelos limiten el diseño por suposiciones falsas, las siguientes áreas **no tienen un estándar definido en el repositorio** y deben tratarse como **abiertas** (preguntar o seguir el contexto de la tarea, nunca imponer como dogma):

| Área | Evidencia actual en el repo | Qué NO debe asumir un modelo |
| --- | --- | --- |
| **Identidad visual / logotipo e isotipo** | `BaseLayout.astro` usa solo texto (`.brand`). `tarjeta-svg.ts` usa monograma cuadrado `CB`. `public/favicon.svg` sigue siendo el **logo por defecto de Astro**. | No existe logo vectorial oficial ni reglas de clearspace o variantes. |
| **Modo oscuro de la web** | Solo existe tema `oscuro` en las tarjetas SVG (`tarjeta-svg.ts`). **No hay** `prefers-color-scheme: dark` ni clases `dark:` en la web. | No asumir que la web deba tener dark mode ni inventar tokens oscuros globales. |
| **Sistema de tarjetas / contenedores (`border-radius` y `box-shadow`)** | Se mezclan `0px` (`.track`), `rounded-sm`, `rounded-md`, `rounded-lg`, `rounded-xl`, `rounded-2xl` y `rounded-full`; solo hay 4 sombras aisladas (`glosario-popover`, toast de `TarjetaStudio`, tooltip de `SerieHistoricaChart`, tooltip de `MapaMunicipios`). | No asumir un único radio global ni una escala de elevación de 4–5 niveles. |
| **Librería de iconos** | `astro-iconify` está en `package.json`, pero **no se importa en ningún archivo de `src/`**. Todos los iconos son SVGs inline escritos a mano (`stroke-width: 1.6–2.2`). | No asumir un set de iconos (Lucide/Heroicons/Iconify) ni tamaño/stroke único global. |
| **Escala de espaciado intermedia** | Solo existe `--spacing-section: clamp(4rem, 8vw, 6.5rem)`. El resto usa utilidades Tailwind estándar ad-hoc. | No imponer una retícula rígida de 4px/8px que el código no exige. |
| **Tipografía monospace** | Se usa `font-mono` en 3 sitios para códigos/fórmulas, sin fuente cargada. | No asumir JetBrains Mono / Geist Mono / Fira Code. |
| **Pesos variables en `Geist`** | El CSS usa `650` y `750`, mientras `astro.config.mjs` solicita `[500, 600, 700]`. | Verificar visualmente antes de depender de pesos intermedios exactos. |
| **Estados vacíos, error de red y skeleton/loading globales** | Existen mensajes ad-hoc por componente (404 de municipio, sin resultados de filtros, aviso de validación inline en `CifraEditable`/`GastosCotidianos`/`ComprobadorCifras`). | No existe un componente o patrón transversal de empty/error/loading state. |
| **Estilos de formularios globales** | Conviven `.editable` (subrayado curvo), inputs `border-b border-ink-muted` (`tu-ciudad`, `metodologia`), `select` con `border-b border-border` y `input` sin estilo unificado. | No asumir inputs con caja completa ni bordes `rounded-lg` por defecto. |
| **Badge de corte en header** | El documento previo pedía `Cifras oficiales · Dic 2026` en header, pero `BaseLayout.astro` no lo renderiza. | No asumir si debe volver al header o quedarse a nivel de sección/footer. |
| **Migración o reemplazo del asset en Stitch** | El asset `assets/b59afdbeb9ea4689b8d888845371e399` sigue con paleta lavanda y nombre provisional *"Cuentas Claras Colombia"*. | No sincronizar ni tomar tokens desde Stitch sin confirmación del usuario. |
| **Tono y microcopy exacto de secciones futuras** | La guía editorial de §9.2 convive con encabezados más sobrios en el working tree (`Balance fiscal proyectado`, `Presupuesto pagado`, `Recaudo frente a la meta`). | Confirmar si se prioriza la tabla literal de §9.2 o el copy sobrio del código actual. |
| **Densidad y diseño de futuras rutas** | Solo existen 8 vistas web (`/`, `/sin-cuento`, `/reformas`, `/reformas/[slug]`, `/tarjeta`, `/tu-ciudad`, `/tu-ciudad/[municipio]`, `/metodologia`). | No asumir plantillas fijas (p. ej. "siempre 2 columnas" o "siempre hero con H1 + `.entrada`") cuando el contenido pida otra estructura. |

---

## 12. Archivos clave de referencia

- Tokens, trazos SVG, animaciones y primitivos: [global.css](file:///home/alexander/Proyectos/colombobos/src/styles/global.css)
- Fuentes (`Inter` + `Geist`) y plugins: [astro.config.mjs](file:///home/alexander/Proyectos/colombobos/astro.config.mjs)
- Shell global, header, footer y bottom nav: [BaseLayout.astro](file:///home/alexander/Proyectos/colombobos/src/layouts/BaseLayout.astro)
- Formato numérico `es-CO`: [format.ts](file:///home/alexander/Proyectos/colombobos/src/lib/format.ts)
- Animación numérica SSR-safe: [tween.svelte.ts](file:///home/alexander/Proyectos/colombobos/src/lib/tween.svelte.ts) · [countup.ts](file:///home/alexander/Proyectos/colombobos/src/lib/countup.ts)
- Sub-sistema de tarjetas exportables: [tarjeta-svg.ts](file:///home/alexander/Proyectos/colombobos/src/lib/tarjeta-svg.ts)
- Glosario inline nativo: [Glosario.astro](file:///home/alexander/Proyectos/colombobos/src/components/ui/Glosario.astro) · [glosario.json](file:///home/alexander/Proyectos/colombobos/src/data/glosario.json)
