# Sistema de diseño, referencias Stitch y guía de contenido

Este documento recoge las decisiones visuales, los IDs finales de las pantallas diseñadas en Stitch y la guía oficial de **naming y microcopy coloquial** de **Colombobos**.

## Referencia en Stitch

- **Nombre público oficial del producto:** **`Colombobos`** (en las maquetas de Stitch aparece el nombre provisional *"Cuentas Claras Colombia"*; al implementar usar siempre **`Colombobos`** en header, `<title>`, meta OG y tarjetas PNG).
- **Proyecto Stitch:** ID `15641327125566166132`
- **Design System:** `assets/b59afdbeb9ea4689b8d888845371e399`
- **Acceso:** https://stitch.withgoogle.com

### Pantallas finales de referencia (10 vistas: 5 Escritorio + 5 Móvil)

| Vista / Ruta | ID Escritorio (`1440px`) | ID Móvil (`390px`) |
| --- | --- | --- |
| **Tu bolsillo** (`/`) | `9b0f01f04fce4b88b143e69f0e39a8ff` | `9849a87c39ea4e7fb96908eb03a2a809` |
| **Lo que no te dicen** (`/sin-cuento`) | `9b40090756324d059bdc912457e6946f` | `3edc43e230544bf199d3892fdac3ef63` |
| **¿Qué cambia con esta ley?** (`/reformas/[slug]`) | `5354ecd3336948ee84ca28378b71877d` | `d2ab0926505341e09bf323cc0552dfa5` |
| **Arma tu tarjeta** (`/tarjeta`) | `a2e1b01517dd48e18bf7c090513e6329` | `7060d99562824782838cd90202a8aa13` |
| **¿Y en mi municipio qué?** (`/tu-ciudad/[municipio]`) | `afab6b265db046f18a7d58ae2de34803` | `729827330c914f0aab8972662046da82` |

## Tokens visuales (Tailwind CSS v4)

Estética **Minimalista contemporáneo** (medio editorial técnico moderno, mucho aire, sin fondo crema ni fuentes serif de periódico).

| Token | Hex | Uso |
| --- | --- | --- |
| `--color-bg` | `#FFFFFF` | Fondo principal de página y tarjetas. |
| `--color-surface` | `#F8FAFC` | Superficies sutiles (franjas de resumen, recuadros de impacto, lienzo de tarjeta). |
| `--color-border` | `#E4E4E7` | Bordes finos de `1px` y separadores horizontales. |
| `--color-ink` | `#0F172A` | Títulos, cifras héroe y texto principal. |
| `--color-ink-muted` | `#475569` | Párrafos, explicaciones y subtítulos. |
| `--color-ink-subtle` | `#64748B` | Metadatos, etiquetas de corte y términos oficiales discretos. |
| `--color-accent` | `#1D4ED8` | Azul cobalto — acciones primarias, pestaña activa, enlaces y sliders. |
| `--color-ok` | `#047857` | Esmeralda — alivio al bolsillo, en línea, verificado, paso completado. |
| `--color-warn` | `#B45309` | Ámbar — **`OJO AL DATO`**, contexto faltante, en debate, pidió más plazo. |
| `--color-alert` | `#BE123C` | Carmesí — impacto negativo, te sube, obra atrasada, presión alta. |

### Tipografía y números

- **Familias:** **`Inter` + `Geist`** (reemplazan `Atkinson` del starter de Astro en `astro.config.mjs`). Sin serif.
- **Cifras:** **siempre** `tabular-nums` en montos COP, porcentajes, variaciones (`pp`) y tablas de contratos.
- **Formato colombiano:** separador de miles con punto (`.`), decimal con coma (`,`), moneda `$264,5 billones` / `$5.500.000/mes` y signo menos tipográfico `−` (`−5,1%`, `−7,2 pp`).

## Guía de naming y microcopy coloquial

Regla de oro: **título cercano y escaneable en grande, término oficial verificable en pequeño o en tooltip**.

### Navegación y badges globales

- **Desktop:** `Tu bolsillo` · `Sin cuento` · `Reformas` · `Tu ciudad` + badge `Cifras oficiales · Dic 2026`.
- **Móvil (bottom nav):** `Bolsillo` · `Sin cuento` · `Reformas` · `Tu ciudad`.
- **Badge principal de verificación:** **`OJO AL DATO`** (no usar `FALTA CONTEXTO`).

### Equivalencias oficiales de vocabulario

| Usar en UI (principal) | Término oficial (discreto / tooltip) | No usar como título principal |
| --- | --- | --- |
| `¿Cómo va la caja del país?` | — | `Pulso del País` |
| `¿Alcanza la plata?` | `Déficit fiscal` | `Balance fiscal` |
| `Lo que debemos (y los intereses)` | `Deuda pública` | `Servicio de la deuda` |
| `Lo prometido vs. lo gastado` | `Ejecución PGN` | `Ejecución presupuestal` |
| `¿Está entrando la plata esperada?` | `Recaudo DIAN` | `Recaudo tributario vs. meta` |
| `En papel` / `Con contrato` / `Ya pagado` | `Apropiado` / `Comprometido` / `Pagado` | Usar solo los términos técnicos sin traducción |
| `Lo que no te dicen` (menú: `Sin cuento`) | Verificación de cifras con contexto | `Detector de Medias Verdades` |
| `¿Escuchaste un dato? Compruébalo` | — | `Comprueba una afirmación` |
| `Sin inflación` / `A plata de hoy` / `Por persona` | `Nominal` / `Real (IPC)` / `Per cápita` | Dejar los términos técnicos solos |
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

## Patrones UX obligatorios para claridad financiera

1. **Glosario inline (subrayado punteado + icono `info`):** obligatorio en `PIB`, `PGN`, `IPC`, `pp`, `UVT`, `SGP`, `base gravable`, `Régimen Simple`, `CIFFIT`, `TerriData` y etapas del gasto. Cada definición cabe en 1 línea con ejemplo concreto (ej. `95 UVT ≈ $4,9M/mes en 2026`).
2. **Tooltips activos en gráficas y mapas:** crosshair vertical + tarjeta flotante en series `2010–2026` (mostrando periodo presidencial y eventos clave como pandemia 2020) y tarjeta anclada sobre obras atrasadas en el mapa territorial.
3. **Sliders y presets de bolsillo:** Modo Casa con presets `$2M / $4M / $8M` (recordando siempre dónde termina la analogía del hogar) y slider `$1,5M–$15M` en reformas.
4. **Progressive disclosure:** tarjetas de portada y carrusel móvil sin cifras duplicadas en el título; acordeones de reforma con solo 1 artículo abierto y los demás mostrando su impacto resumido en la cabecera cerrada (`~−$85k/mes`, `IVA <USD 200`, `Retirado`).
5. **Drawers / bottom sheets auditables:** leer el artículo oficial o el detalle de un contrato sin abandonar la página ni perder el filtro actual.
6. **Tarjetas compartibles integras:** la fuente oficial y la fecha de corte **no se pueden ocultar ni recortar** en `/tarjeta` ni en `/api/tarjeta.png`. Los mensajes tipo `"Acción completada"` nunca aparecen fijos en estado inicial.
