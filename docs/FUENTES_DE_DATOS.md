# Fuentes de datos oficiales y contratos

Este proyecto se sostiene en **neutralidad auditable**: cada cifra publicada debe rastrearse en dos clics hasta una fuente estatal oficial, mostrando su metodología y fecha de corte.

## Fuentes oficiales prioritarias

| Dominio | Fuente / Entidad | Acceso / ID de dataset | Qué datos aporta | Frecuencia típica |
| --- | --- | --- | --- | --- |
| Presupuesto nacional (PGN) | MinHacienda en `datos.gov.co` (SODA API) | Dataset `5phs-yqfw` — [Gastos del PGN](https://www.datos.gov.co/Hacienda-y-Cr-dito-P-blico/Informaci-n-de-Gastos-del-Presupuesto-General-de-l/5phs-yqfw) | Año, mes, entidad, fuente de financiación, rubro, apropiado, comprometido y pagado | Mensual (con rezago de 1–3 meses) |
| Contratos públicos | Colombia Compra Eficiente (`datos.gov.co`) | Dataset `jbjy-vk9h` — [SECOP II Contratos](https://www.datos.gov.co/Estad-sticas-Nacionales/SECOP-II-Contratos-Electr-nicos/jbjy-vk9h) | Objeto, contratista, valor, estado, fechas, prórrogas y adiciones | Semanal |
| Procesos de compra | Colombia Compra Eficiente (`datos.gov.co`) | Dataset `p6dx-8zbt` — [SECOP II Procesos](https://www.datos.gov.co/Estad-sticas-Nacionales/SECOP-II-Procesos-de-Contrataci-n/p6dx-8zbt) | Licitaciones, convocatorias y adjudicaciones | Semanal |
| Ejecución ciudadana y deuda | Portal de Transparencia Económica (PTE) / MinHacienda | [pte.gov.co](https://www.pte.gov.co/) · [minhacienda.gov.co](https://www.minhacienda.gov.co/) | PGN, SGR, deuda pública (TES), déficit fiscal | Mensual / trimestral |
| Series macro multi-gobierno | Banco de la República (SUAMECA) | [Sector público no financiero](https://suameca.banrep.gov.co/estadisticas-economicas/informacionSerie/6100/sector_publico_no_financiero) | Balance fiscal, deuda/PIB y series macro históricas | Trimestral / anual |
| Inflación, PIB y población | DANE | IPC, PIB, proyecciones de población | Deflactores para `A plata de hoy`, `% del PIB` y `Por persona` | Mensual (IPC) / trimestral (PIB) |
| Obras y regalías | DNP — MapaInversiones | [mapainversiones.dnp.gov.co](https://mapainversiones.dnp.gov.co/) | Avance físico (`Lo construido`) vs. financiero (`Lo pagado`) | Mensual |
| Finanzas territoriales | DNP — TerriData y CIFFIT | [terridata.dnp.gov.co](https://terridata.dnp.gov.co/) · [CIFFIT](https://ciffit.dnp.gov.co/CIFFIT/FichasTerritoriales) | Ingresos propios, transferencias SGP, inversión per cápita | Anual / semestral |
| Contabilidad pública | Contaduría General de la Nación (CHIP) | [chip.gov.co](https://www.chip.gov.co/inicio/consulta/ciudadano) | Reportes contables y presupuestales consolidados | Trimestral |

## Separación entre datos automatizables y capa editorial

Para evitar que el sitio se quede desactualizado o mezcle opinión con datos:

1. **Capa automatizable (80% — `src/data/`, Cloudflare KV y Cron Trigger):**
   - **Macro / Series / PGN (`/` y `/sin-cuento`):** snapshots JSON versionados en `src/data/` para prerendering limpio (0 latencia, 100% auditable en Git).
   - **Endpoints API ligeros (`/api/macro`, `/api/municipio/[codigo]`, `/api/secop`):** servidos desde **Cloudflare KV**, con refresco periódico mediante un **Cron Trigger** en Cloudflare Workers para no golpear `datos.gov.co` en cada visita y absorber rezagos o caídas temporales.
   - **Prueba en vivo ejecutada (`2026-12-21`):** los endpoints `5phs-yqfw` (PGN), `jbjy-vk9h` (SECOP II Contratos) y `p6dx-8zbt` (SECOP II Procesos) responden `HTTP 200` sin token obligatorio. En producción conviene enviar un `X-App-Token` gratuito de Socrata para cuota dedicada y respetar los encabezados `ETag` / `Last-Modified` en el Cron Trigger.
2. **Capa editorial curada (20% — `src/content/reformas/` y `src/data/glosario.json`):** fichas estructuradas de reformas grandes en trámite, explicaciones de 1 línea *"¿En qué te afecta?"*, límites de la analogía del hogar y argumentos simétricos `Lo que defienden` / `Lo que critican`.

## Esquemas verificados en vivo (`datos.gov.co` — SODA2)

Verificación ejecutada el `2026-12-21` contra la API pública de Socrata (`https://www.datos.gov.co/resource/<id>.json` y `/api/views/<id>.json`).

### 1. `5phs-yqfw` — MinHacienda (Gastos del PGN)

- **Estado:** `HTTP 200`, `27` columnas, `rowsUpdatedAt: 2026-12-04`, cobertura `2019–2026`.
- **Último corte `2026` disponible:** **Noviembre 2026** (`vigencia = 'VigenciaActual'`: apropiación vigente `$543,23 B`, compromisos `$473,17 B`, obligaciones `$426,25 B`, pagos `$425,28 B`).
- **Columnas clave exactas:** `anio`, `nombremes`, `fuente`, `sector`, `situacion`, `codigoentidad`, `nombreentidad`, `codigotipogasto`, `nombretipogasto`, `vigencia`, `apropiacioninicial`, `adiciones`, `reducciones`, `apropiacionvigente`, `compromisos`, `obligaciones`, `pagos`.
- **Reglas críticas de consulta y parsing:**
  - **Acumulado YTD por mes:** nunca sumar meses entre sí; elegir el último `nombremes` mediante un mapa ordenado `Enero..Diciembre` (es texto, no número; además en `2026` faltan meses intermedios como Febrero y Marzo).
  - **Filtro de `vigencia`:** filtrar `vigencia = 'VigenciaActual'` para el PGN del año y separar `Reservas Presupuestales` y `Cuentas por Pagar` (donde `apropiacionvigente = 0`).
  - **Números como `string` y espacios no rompibles:** convertir explícitamente los montos a `number` en runtime y limpiar `\u00a0` en textos como `recursospresupuestales`.

### 2. `jbjy-vk9h` — Colombia Compra Eficiente (SECOP II Contratos Electrónicos)

- **Estado:** `HTTP 200`, `~87` columnas, `rowsUpdatedAt: 2026-12-21`. Soporta filtros SoQL por `ciudad`, `departamento`, `fecha_de_firma` y ordenamiento por `valor_del_contrato DESC`.
- **Columnas clave exactas:** `id_contrato`, `proceso_de_compra`, `referencia_del_contrato`, `nombre_entidad`, `nit_entidad`, `codigo_entidad`, `departamento`, `ciudad`, `localizaci_n`, `orden`, `sector`, `estado_contrato`, `tipo_de_contrato`, `modalidad_de_contratacion`, `objeto_del_contrato`, `proveedor_adjudicado`, `documento_proveedor`, `es_pyme`, `valor_del_contrato`, `valor_facturado`, `valor_pagado`, `valor_pendiente_de_pago`, `valor_pendiente_de_ejecucion`, `fecha_de_firma`, `fecha_de_inicio_del_contrato`, `fecha_de_fin_del_contrato`, `ultima_actualizacion`, `duraci_n_del_contrato`, `dias_adicionados`, `urlproceso` (`{ url: string }`), y desglose por fuente (`presupuesto_general_de_la_nacion_pgn`, `sistema_general_de_participaciones`, `sistema_general_de_regal_as`, `recursos_propios_alcald_as_gobernaciones_y_resguardos_ind_genas_`, `recursos_de_credito`, `recursos_propios`).
- **Reglas críticas de consulta y parsing:**
  - **Llaves omitidas cuando son nulas** (ej. `ultima_actualizacion`): tratar campos no garantizados como opcionales en `schemas.ts`.
  - **`urlproceso` es un objeto `{ url: string }`**, no un string plano.
  - **Inconsistencias de texto:** `estado_contrato` mezcla capitalizaciones (`"En ejecución"`, `"Modificado"`, `"terminado"`, `"cedido"`); los faltantes llegan como `"No Definido"`, `"No definido"` o `"Sin Descripcion"`; `nombre_entidad` puede incluir sufijos sucios (ej. `"//"`). Normalizar en `src/lib/fuentes.ts`.
  - **Prórrogas vs. sobrecostos:** `dias_adicionados` (string numérico) alimenta directamente el badge `Pidió más plazo`. `jbjy-vk9h` no expone valor inicial vs. adición monetaria, por lo que no se debe calcular ni inventar `% de sobrecosto` usando solo este dataset.
  - **`valor_pagado = "0"` frecuente en contratos en ejecución:** mostrar una nota aclaratoria indicando que los pagos efectivos suelen reportarse en SIIF/CHIP y no siempre se actualizan en SECOP II.

### 3. `p6dx-8zbt` — Colombia Compra Eficiente (SECOP II Procesos de Contratación)

- **Estado:** `HTTP 200`, `60` columnas, `rowsUpdatedAt: 2026-12-21` (confirmado disponible para licitaciones y adjudicaciones).

## Contrato mínimo TypeScript para toda cifra fiscal

Todo indicador renderizado en el sitio debe venir acompañado de metadatos auditables (definidos en `src/lib/schemas.ts`):

```ts
export interface DatoFiscal<T = number> {
  id: string;
  valor: T;
  unidad: 'cop_billones' | 'cop_mes' | 'porcentaje' | 'pct_pib' | 'pp';
  etiqueta: string;
  terminoOficial?: string;
  fuente: string;
  urlOficial: string;
  fechaCorte: string;        // ISO YYYY-MM-DD (ej. '2026-12-01')
  metodologia?: string;
  formula?: string;          // Ej. 'nominal / (ipcBase2026 / 100)'
  notaNeutralidad?: string;
}
```

### Reglas de validación de bordes externos

- **Rezagos de publicación:** nunca inventar el dato del mes faltante; mostrar explícitamente la `fechaCorte` real.
- **Esquemas cambiantes y nulos:** validar en runtime cualquier respuesta de `datos.gov.co` (valores numéricos pueden venir como `string`, campos nulos o rubros renombrados entre vigencias).
- **Diferencias metodológicas:** cuando cifras de MinHacienda (PGN/SIIF), BanRep (SPNF) y DNP no coincidan, mostrar una nota breve aclarando qué metodología se está usando.
- **Límite de Modo Casa:** incluir siempre una nota honesta aclarando que un Estado emite deuda soberana y recauda sobre su propia economía (no funciona exactamente igual que un hogar).

## Cifras base unificadas para prototipo UI (referencia Stitch)

Mientras se conecta el ETL en vivo con `datos.gov.co`, **todas las vistas deben compartir exactamente estas cifras de muestra** (corte `Dic 2026`) para evitar contradicciones visuales:

| Indicador | Valor unificado | Detalle de referencia |
| --- | --- | --- |
| Déficit fiscal (`¿Alcanza la plata?`) | `−5,1% del PIB` | Ingresos `16,2% PIB` · Gastos `21,3% PIB` · Modo Casa `$4M`: gastas `$4,2M` |
| Deuda pública (`Lo que debemos`) | `58,4% del PIB` | `21% del PGN` solo a intereses · Tendencia 2022–2026: `+4,2 pp` · Pico 2020: `61,4%` |
| Ejecución PGN (`Lo prometido vs. lo gastado`) | `68,2% pagado` | `100%` En papel · `81,0%` Con contrato · `68,2%` Ya pagado · `31,8%` rezago |
| Recaudo DIAN (`¿Está entrando la plata esperada?`) | `$264,5 billones` | `96,0%` de la meta (`$275,5 B`) · Faltante: `$11,0 B` |
| Presupuesto sin inflación vs. a plata de hoy | `+8,4%` vs. `+1,2%` | Brecha: `−7,2 pp se los comió la inflación` · Modo Casa `$4M`: `$48.000` reales vs. `$336.000` |
| Ejemplo Reforma (`Art. 14` / `95 UVT`) | `95 UVT ≈ $4,9M/mes` | Ingreso `$5,5M/mes`: impacto `+$42.000` a `+$68.000/mes` |
| Ejemplo Territorial (`Medellín, Antioquia`) | `64%` propios / `36%` Nación | Inversión/hab `$1.840.000/año` · Ejecución `71,4%` · Obra rezagada: `42%` construido / `78%` pagado (`9 meses`, `36 pp`) |
