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

1. **Datos oficiales**. GitHub Actions valida los datos y los envía al Worker para guardarlos en KV. Las páginas dinámicas y los endpoints usan el mismo corte validado. El repositorio incluye una copia de respaldo.
2. **Revisión editorial**. fichas estructuradas de reformas grandes en trámite, explicaciones de 1 línea *"¿En qué te afecta?"*, límites de la analogía del hogar y argumentos simétricos `Lo que defienden` / `Lo que critican`.

## Esquemas verificados en vivo (`datos.gov.co` — SODA2)

Verificación ejecutada el `2026-12-21` contra la API pública de Socrata (`https://www.datos.gov.co/resource/<id>.json` y `/api/views/<id>.json`).

### 1. `5phs-yqfw` — MinHacienda (Gastos del PGN)

El campo `pgn.detalleSectores` de `/api/macro` agrupa las fuentes de cada sector del mes actual. Conserva en pesos el presupuesto vigente, compromisos, obligaciones, pagos y el presupuesto vigente del mismo mes del año anterior. El cruce usa el nombre oficial exacto. La ejecución es pagos / vigente y la variación nominal es (vigente − anterior) / anterior, ambas en porcentaje. Si falta el sector en el año anterior o el denominador es cero, se muestra «Sin base». Los cortes antiguos sin detalle siguen siendo válidos y la sección aparece tras la siguiente sincronización nacional exitosa.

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

#### Contratación directa por entidad

La ruta `/contratacion-directa` usa el corte nacional de `src/data/directa.json`. El [flujo semanal](../.github/workflows/directa.yml) ejecuta `bun scripts/directa.ts` los miércoles a las 04:17 de Colombia o manualmente en `main`. Publica el archivo solo si concilian los datos y pasan las pruebas. El buscador usa parámetros GET y no consulta SECOP II al recibir visitas.

Se cuentan los registros de contratos firmados desde enero hasta el último mes completo de Colombia con valor mayor a cero, en todos los estados. En enero se usa el año anterior completo. Las modalidades «Contratación directa» y «Contratación Directa (con ofertas)» forman el numerador. Todas las modalidades forman el denominador. Los porcentajes son por cantidad. El régimen especial no se incluye entre los directos.

Cada código de entidad conserva su NIT y sus nombres históricos, con el más frecuente como principal. Se concilian cantidades y valores contra una segunda consulta agrupada por modalidad. Los valores se redondean a pesos después de sumar. Un contrato de 100 billones de pesos o más activa un aviso editorial de valor atípico. Este umbral no es una regla de SECOP ni una acusación de irregularidad. El enlace por entidad reproduce la consulta oficial.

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

## Actualización y recuperación

El flujo [datos.yml](../.github/workflows/datos.yml) se ejecuta cada seis horas (00:23, 06:23, 12:23 y 18:23 UTC) y permite ejecución manual en main. Las tareas nacional y municipal son independientes. El Worker conserva el binding `DATA_KV`, sin disparadores programados. El único secreto opcional de Actions es `SOCRATA_APP_TOKEN`.

La ruta `/api/sincronizar?clave=…` acepta GET y PUT autenticados mediante [OIDC de GitHub](https://docs.github.com/en/actions/reference/security/oidc). El Worker verifica emisor, audiencia, firma, vigencia, repositorio, rama, archivo de flujo y evento. Admite las nueve claves de datos, la portada y los archivos anuales de hallazgos. Si cambia el dominio del Worker o la ubicación del repositorio, revisar `scripts/kv-remoto.ts` y `src/lib/publicacion.ts`. Nunca enviar credenciales en la URL.

Para probar sin publicar, ejecutar `bun scripts/sincronizar.ts nacional` o `bun scripts/sincronizar.ts municipios`. La ejecución real usa `--publicar` desde Actions. Desplegar primero el Worker y después ejecutar el flujo. Revisar los registros de cada tarea y la cabecera `X-Colombobos-Source` de las API tras la propagación. Los fallos parciales se señalan en rojo aunque las fuentes sanas hayan actualizado sus claves. El flujo programa hasta 33 escrituras habituales por día, más ejecuciones manuales y reintentos.

- `cifras:v2` contiene PGN, PGN comparable, referencias DANE y recaudo DIAN. Los montos se almacenan en pesos. Se comprueban las sumas por sector y origen y el orden de las etapas. Si falta el IPC, se mantiene la última comparación válida. Cada indicador conserva su fecha.
- [DANE](https://www.dane.gov.co/index.php/estadisticas-por-tema/precios-y-costos/indice-de-precios-al-consumidor-ipc) aporta el IPC anual del mismo mes y las proyecciones nacionales de los dos años. El ajuste por habitante se realiza antes de descontar inflación.
- [DIAN](https://www.dian.gov.co/dian/cifras/Paginas/EstadisticasRecaudo.aspx) aporta recaudo bruto por seccionales en millones. La suma debe coincidir con el total anual acumulado. Al cambiar la vigencia, confirmar el archivo en `cifras.ts` y la meta del [Plan Financiero vía CARF](https://www.carf.gov.co/documents/d/guest/seguimiento-fiscal-noviembre#page=9) en `macro.json`. Se rechaza un año sin meta compatible.
- `secop:v2:<slug>` guarda contratos trazables de seis ciudades por sede de la entidad. `secop:v2:latest` reúne hasta veinte cuando todas responden. El [atlas municipal](territorios.md) tiene su propio proceso y año de comparación.
- Si falla una fuente, se conserva el último registro válido sin vencimiento. Si falla KV se usa el respaldo. `/api/macro` indica el origen en `X-Colombobos-Source`. Las verificaciones se calculan a partir de estos datos. Las noticias sin revisión quedan fuera del flujo.

### Publicación de Sin cuento

El trabajo `hallazgos` de `datos.yml` usa el último corte nacional válido, incluso si falla una consulta municipal. `bun scripts/hallazgos.ts` simula la generación desde los respaldos locales. `--local` guarda el resultado en disco. En Actions, `--desde-kv` lee el corte nacional autenticado y guarda los archivos. El flujo prueba y respalda en Git antes de ejecutar `--publicar`, que solo envía diferencias. Para activar, desplegar el Worker con las nuevas claves y ejecutar el flujo o esperar su siguiente turno.

- `src/data/hallazgos/portada.json` y `hallazgos:v1` conservan las historias activas, la versión y los años disponibles. Cada archivo `AAAA.json` se replica en `hallazgos:archivo:v1:AAAA`. Si falla la publicación se puede reintentar desde Git. Una divergencia con una publicación histórica de KV detiene las escrituras.
- El mes pertenece a la primera fuente. Una revisión de contenido para el mismo indicador y mes genera un sufijo `-r2`, `-r3`, etc. Una rotación del titular no cambia el registro. La fecha de publicación se calcula en Bogotá y queda separada de la fecha del dato.
- `historico/AAAA-MM/` guarda los insumos mensuales de PGN, referencia DANE, DIAN y contratación directa fuera del Worker. Las correcciones del mismo mes permanecen en el historial de Git. Los informes del CARF y los cierres de BanRep siguen su revisión habitual en `macro.json` y `series.json`.

### Controles de Sin cuento

La alerta diaria de `antiguedad.yml` compara el corte y los gráficos con `/api/macro` y los respaldos aprobados, revisa la cabecera `X-Hallazgos-Version` y recorre hasta 24 enlaces históricos por día en rotación. Revisa las últimas cuatro ejecuciones completadas por flujo. Avisa si pasan 18 horas sin generación o publicación exitosa, si el archivo anual alcanza el 80% del límite, si fallan dos preparaciones de titulares consecutivas o si un borrador lleva siete días abierto. La primera comprobación requiere que el nuevo flujo de datos ya haya corrido. Las historias retiradas generan advertencias en el trabajo de generación.

La portada señala cortes antiguos al superar 75 días para impuestos, 120 para déficit y 90 para otras cifras de seguimiento. En pagos del PGN y proporciones de contratación directa, entidades con mayoría directa y contratos directos con ofertas, se compara el acumulado con el último mes archivado de la misma vigencia a partir de 0,05 puntos porcentuales. Los mapas uniformes se omiten y se advierte cuando el departamento destacado cubre menos del 80% del directorio.

### Hallazgos regionales y contratación

El mapa usa el [directorio territorial](territorios.md) de la vigencia de `claveMunicipal`. Suma numeradores y denominadores de los municipios comparables antes de dividir. Bogotá se consulta por separado y los registros en revisión se excluyen de inversión y pagos. El porcentaje de ingresos propios no permite deducir cuánto proviene de transferencias. La escala de color va del mínimo al máximo de cada mapa.

Los hallazgos adicionales de contratación usan cantidades de contratos con valor positivo. La concentración compara las cinco entidades con más directos entre las que firmaron al menos 100 contratos y usa como denominador todos los directos del país. La distribución aplica el mismo mínimo y cuenta una vez cada entidad, con intervalos cerrados por arriba en 25%, 50%, 75% y 100%. El porcentaje con ofertas usa todos los contratos directos. Las anomalías monetarias de SECOP II impiden extrapolar estas proporciones al valor contratado.

### Titulares con revisión editorial

`bun scripts/debate.ts` consulta el RSS de Google News Colombia sin usar IA ni escribir archivos. El flujo `debate.yml` corre a las 8:43 a. m. de Colombia y admite ejecución manual. Si ya hay un borrador abierto en `automatizacion/debate`, conserva los cambios del revisor. El modo `--proponer` requiere el Worker desplegado, el binding `AI` y la identidad OIDC del flujo en main. La audiencia de `/api/debate` es distinta de la de sincronización y no da permiso de escritura en KV.

De los primeros 100 registros se toman hasta 12 con fuente, enlace RSS válido, fecha de los últimos 14 días y porcentaje explícito. Se deduplican por título y enlace. Workers AI recibe solo índices y titulares. El código acepta hasta tres propuestas con índice válido, porcentaje literal del titular y categoría conocida. La pregunta y el enlace de contexto provienen de plantillas y hallazgos archivados. Una tarifa no se compara automáticamente con el recaudo.

Antes de integrar el PR, abrir cada medio, confirmar fecha, cifra, unidad y periodo, revisar la pregunta y retirar las referencias que no apliquen. Integrar el cambio publica la selección tras el despliegue. La sección «En el debate» muestra hasta tres bloques de titulares aprobados de los últimos 30 días en la vista sin filtro. Si no hay titulares aprobados recientes, se oculta. Un fallo de IA no afecta la publicación de hallazgos oficiales.

Cada comparación reúne hasta tres medios distintos en un intervalo máximo de siete días. Deben coincidir el asunto específico, el porcentaje con su signo, la pregunta editorial y el enlace de contexto. Se admiten diferencias de espaciado y separador decimal. Se separan las vigencias explícitas en conflicto y los temas ambiguos. Los títulos se muestran íntegros y el resaltado conserva la expresión original de cada medio. Los titulares sin pareja mantienen su pregunta individual.

Se excluyen rangos ambiguos, titulares con varios porcentajes y menciones de puntos porcentuales. Se conserva el signo literal incluso si va separado del número. El enlace automático exige coincidencia del año mencionado o, en su ausencia, del año de publicación. El flujo consulta hasta 20 PR cerrados de la rama editorial para excluir títulos descartados al cerrar sin integrar en los últimos 14 días. La página omite registros inválidos de forma individual.

La clasificación de prensa admite índices numéricos o escritos como dígitos. Para comparar el porcentaje se ignora únicamente el espacio antes de `%` y se guarda el texto original del RSS. Las etiquetas «IVA», «salud» y «aportes a salud» solo se interpretan como tarifas si el titular aporta contexto tributario o de cotización. Estas preguntas quedan sin enlace a un indicador oficial. Actions registra el resultado por fila, incluido el límite de tres propuestas.

### Contraste de titulares con cifras oficiales

El contraste usa las cifras numéricas del gráfico archivado y conserva sus fuentes y fechas de corte. La IA propone el tema y el porcentaje literal. Las reglas requieren una frase reconocida con periodo explícito y una base comparable. La fecha de publicación de la noticia no reemplaza el periodo de la cifra. Se descartan referencias con cortes posteriores al titular.

| Indicador | Comparación admitida |
| --- | --- |
| PGN | Pagos, obligaciones o compromisos acumulados sobre el presupuesto nacional vigente al mismo mes y año. |
| DIAN | Recaudo bruto acumulado frente a la meta anual al mismo mes y año. |
| SECOP II | Proporción de contratos directos por cantidad entre contratos de valor positivo al mismo mes y año. |
| BanRep | Saldo de deuda bruta del Gobierno Nacional Central al cierre del año citado como porcentaje del PIB. |
| CARF | Meta del Gobierno o proyección del CARF para el déficit anual del Gobierno Nacional Central como porcentaje del PIB, cada una con su propia referencia. |

Se compara al nivel de precisión del titular. Si hay diferencia, se expresa en puntos porcentuales a partir de las cifras mostradas. La coincidencia numérica no verifica el resto de la noticia. No se contrastan tarifas con ingresos recaudados, porcentajes con puntos porcentuales, ni proyecciones con cierres observados. El revisor puede dejar `hallazgo` en `null` para retirar la comparación.

### Recaudo por impuesto y seccional

La página `/recaudo` y `/api/macro` usan el mismo corte de la DIAN. En `dian.detalle`, cada posición de `seccionales[].porImpuesto` corresponde al mismo índice de `impuestos`. Los nombres siguen el catálogo de [columnas de la DIAN](../src/lib/dian.ts). Conservamos por separado aduanas, impuestos y Grandes Contribuyentes. La seccional identifica el registro del pago, no su origen económico.

La primera hoja contiene el acumulado de enero al mes de corte. Se convierten las columnas C a Y de millones a pesos y se verifican contra Z en cada fila y contra la fila anual en cada columna. Ante encabezados distintos, valores ausentes o descuadres se conserva el último corte válido. Los cortes anteriores sin `detalle` conservan el total sin mezclar meses.

### Alertas diarias de antigüedad

[Antigüedad de los datos](../.github/workflows/antiguedad.yml) se programa todos los días a las 06:17 de Colombia (11:17 UTC). Se puede ejecutar desde Actions en `main` o con `bun scripts/antiguedad.ts`. Lee las API públicas sin credenciales ni escrituras. El resumen muestra cada fecha, su antigüedad y el límite. Una alerta genera una anotación de error y marca la ejecución como fallida. Los avisos dependen de las preferencias de notificación de GitHub Actions.

Los límites se ajustan en `limites` de [antiguedad.ts](../scripts/antiguedad.ts). Se alerta solo al excederlos.

| Fuente | Qué se revisa | Límite |
| --- | --- | --- |
| PGN y DIAN | Fechas de corte de `/api/macro` en días calendario de Colombia | 90 y 75 días respectivamente |
| IPC comparable | Antigüedad de la referencia cuando su mes es anterior al PGN. Si coinciden se aplica solo el control del PGN | 45 días |
| SECOP II | Última consulta del resumen y de cada ciudad en `/api/secop` | 48 horas |
| Municipios | Última consulta del lote nacional que expone `/api/municipio/05002` | 72 horas |

Una API inaccesible, una fecha ausente o inválida y una respuesta sin origen `kv` también generan alertas. Revisar primero el último flujo de sincronización y la cabecera `X-Colombobos-Source`. Si las consultas funcionan pero el corte sigue vencido, comprobar la publicación oficial. La fecha de firma de un contrato y la vigencia del atlas no indican cuándo se consultó la fuente.

### Detección de nuevas vigencias

El flujo [Antigüedad y vigencias](../.github/workflows/antiguedad.yml) ejecuta dos tareas independientes cada día a las 06:17 de Colombia. La tarea `vigencias` también se puede reproducir con `bun scripts/vigencias.ts`. Solo lee las fuentes y genera un informe en Actions. No modifica el repositorio, KV, las tarifas ni las metas.

| Control | Señal y revisión |
| --- | --- |
| PGN | Compara el año del respaldo con el último de `VigenciaActual`. La sincronización nacional ya busca el año más reciente. Verificar el mes comparable y el IPC. |
| Recaudo y meta | Busca el anexo por seccionales en el [catálogo DIAN](https://www.dian.gov.co/dian/cifras/Paginas/EstadisticasRecaudo.aspx). Comprobar la hoja, el corte y los totales antes de actualizar `urlDian`. Confirmar aparte la meta del Plan Financiero, la fuente y la fecha en `macro.json`. El enlace de la meta identifica la referencia configurada. |
| UVT | Contrasta el valor y el año del [artículo 1.2.1](https://normograma.dian.gov.co/dian/compilacion/docs/resolucion_dian_0227_2025.htm#1.2.1) con el simulador. Revisar la resolución modificatoria, los ejemplos de reformas, la metodología y el glosario. |
| Salario mínimo y bebidas | Avisos de calendario para comprobar el decreto y las tarifas aplicables. No se infiere la publicación de una norma por el cambio de año. Al actualizar los ejemplos y sus pruebas, ajustar también los años e importaciones de `vigentes` en [vigencias.ts](../scripts/vigencias.ts). |
| Atlas municipal | Cruza el último anexo municipal con regalías del [DNP](https://ciffit.dnp.gov.co/CIFFIT/OEC) con las vigencias terminadas que tienen proyectos. Una coincidencia es candidata y requiere validar el año dentro del Excel y la [cobertura territorial](territorios.md) antes de cambiar la clave KV. |

**Preparar** genera una advertencia sin fallar, por ejemplo en diciembre para las referencias del año siguiente. **Revisar** marca la tarea como fallida cuando hay un cambio que requiere intervención o ya empezó el año sin actualizar las referencias anuales. **Error** indica que la fuente no se pudo verificar. Los demás controles conservan sus resultados. Tras ajustar las referencias, ejecutar las pruebas y repetir el control. BanRep mantiene su propia comprobación de cierres y detiene el PR ante una vigencia nueva.

### Respaldos nacionales semanales

[Respaldos nacionales](../.github/workflows/respaldos.yml) se programa los lunes a las 04:47 de Colombia (09:47 UTC). También se puede ejecutar desde Actions en `main`. Comparte el grupo de concurrencia con `datos.yml` para evitar que los dos flujos publiquen al tiempo. Consulta las fuentes en memoria, sin leer ni escribir KV. Reutiliza el secreto opcional `SOCRATA_APP_TOKEN`.

Si hay cambios, ejecuta `bun test` con los respaldos nuevos y usa `GITHUB_TOKEN` con permiso de escritura para subir un único commit a `main`. Solo incluye los archivos modificados entre `pgn.json`, `dian.json`, `referencias.json` y `secop.json` de `src/data/`. SECOP conserva la fecha de cada ciudad mientras sus cinco contratos sigan iguales.

Si falla una fuente, falta el IPC del mes del PGN, alguna ciudad tiene menos de cinco contratos válidos o fallan las pruebas, el repositorio conserva el respaldo anterior. Para reintentar, revisar el registro y ejecutar el flujo manualmente. Si la rama avanzó durante el envío, el push se rechaza sin sobrescribir los cambios.

### Seguimiento fiscal del CARF

Cada martes a las 6:37 a. m. de Colombia, `carf.yml` consulta el [catálogo oficial](https://www.carf.gov.co/documentos-tecnicos/seguimiento-fiscal). También admite ejecución manual. Para revisar sin escribir, instalar `poppler-utils` y ejecutar `python -B scripts/carf.py`. Con `--actualizar` modifica únicamente `carf` y la referencia de la meta bruta de `recaudoDIAN` en `src/data/macro.json`. Los cierres anuales de BanRep y el recaudo observado de la DIAN se mantienen independientes.

El mes del informe, el corte de deuda y déficit y el mes del Plan Financiero se registran por separado. Los déficits se muestran como magnitudes positivas. El extractor localiza cada página por su contenido, exige la exclusión de cuentas por pagar y lee la meta bruta de la nota del plan. En los dos gráficos de balance contrasta la meta del Gobierno en morado con el texto y verifica que las dos proyecciones rosadas coincidan. Antes de aprobar el borrador hay que cotejar la leyenda, el plan y los enlaces del resumen con el PDF.

Si cambia la plantilla, los cortes dejan de coincidir o cambia la vigencia de la meta, falla el flujo y se conserva el último corte. Revisar el PDF, adaptar las reglas y ejecutar `python -B -m unittest discover -s scripts -p 'test_carf.py'` y `bun test`. Una nueva vigencia requiere coordinar también el archivo de recaudo de la DIAN.

### Revisiones de BanRep

[Auditar cierres fiscales](../.github/workflows/cierres.yml) compara el cuadro 6 los días 1 y 15 a las 07:17 de Colombia y también se puede ejecutar manualmente en `main`. El resumen de Actions muestra las diferencias por indicador y año, en porcentaje del PIB. Sin diferencias no se abre un PR.

Para revisiones de años existentes, el flujo ejecuta las pruebas y abre o actualiza un único PR en borrador desde `automatizacion/cierres-banrep`. La rama queda reservada al bot. Solo incluye cambios en `src/data/series.json` y `src/data/macro.json`. Contrastar la tabla del PR con la hoja `Pag_14` antes de aprobar y fusionar. Si el banco retira la revisión, cerrar el borrador pendiente tras comprobar el nuevo informe.

El flujo usa `GITHUB_TOKEN` con permisos de escritura en contenidos y PR. GitHub debe permitir a Actions crear PR. La aprobación y la fusión siguen siendo manuales. Un nuevo año, un cambio de estructura o un fallo de validación detienen la publicación.

### Reproducir el corte

1. Ejecutar `bun scripts/actualizar.ts` desde la raíz. Usa memoria local y regenera los respaldos solo si las consultas terminan sin errores. Para SECOP guarda cinco contratos por ciudad.
2. Ejecutar `uv run --with xlrd python scripts/cierres.py` para cotejar las series de deuda y el balance con el [cuadro 6 de BanRep](https://www.banrep.gov.co/sites/default/files/paginas/bie.xls). El flujo de GitHub Actions lo revisa los días 1 y 15 y muestra diferencias en el registro. Para incorporar revisiones locales usar `--actualizar`. Un nuevo año exige comprobar también el presupuesto inicial, el IPC de diciembre y quién gobernaba al cierre. Las leyes presupuestales y los montos de partida están en `series.json`.
3. Revisar diferencias, ejecutar `bun test` y `bun run build`. Las metas, proyecciones, novedades judiciales, tarifas tributarias y textos legislativos requieren revisión de las publicaciones oficiales antes de cambiar de vigencia.
