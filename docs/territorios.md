# Directorio territorial de 2025

## Actualización programada en GitHub Actions

La tarea municipal de [datos.yml](../.github/workflows/datos.yml) consulta el corte de KV cada seis horas. Al primer disparo sin un corte válido o después de 23 horas desde la última consulta exitosa, descarga DIVIPOLA, las proyecciones municipales, OEC, SECOP II y los proyectos regionalizados. El token opcional `SOCRATA_APP_TOKEN` se envía solo a datos.gov.co. La sincronización municipal se ejecuta independientemente de la actualización del PGN.

El proceso contrasta los proyectos paginados con los totales municipales del DNP y valida la cobertura del directorio, la serie histórica y SECOP II. Publica el lote completo en `territorios:2025:v1` con una sola escritura sin vencimiento. Si falla, queda la versión anterior y se reintenta en el siguiente disparo. El registro de errores se consulta en Actions. La propagación entre ubicaciones de KV es eventual.

El mapa, el comparador y la API municipal leen el lote desde el servidor. Si KV no está disponible o el lote es inválido, usan la copia local. La última consulta indica cuándo se descargó la información y no cambia el año de referencia. La entrada en producción requiere publicar el Worker con KV y el flujo de Actions configurados. Comprueba después del primer ciclo que `/api/municipio/05001` devuelve `X-Colombobos-Source: kv`.

## Fichas estáticas y buscadores

Tras validar y publicar el corte municipal, Actions compara los registros y detalles con el respaldo del repositorio. Si cambian, ejecuta las pruebas y publica únicamente el directorio, las series afectadas y las fechas de modificación en main. El build conectado de Cloudflare regenera las 1.104 fichas de 2025. Si el push falla, el siguiente ciclo vuelve a comparar el corte vigente de KV. Una nueva fecha de consulta por sí sola no activa el build.

Las 32 fichas departamentales se generan en el mismo build. Su fecha es la última modificación de sus municipios. Se agregan los presupuestos regionalizados y las cuentas municipales con los mismos criterios de cobertura del atlas. Cada mediana anual usa los valores municipales disponibles. Se excluyen las áreas no municipalizadas. Bogotá D.C. conserva su página distrital. En Cundinamarca se selecciona inicialmente el municipio más poblado del directorio.

El sitemap incluye las fichas, las seis páginas de contratos recientes y las páginas generales. Las fichas usan la fecha de publicación inicial o la última modificación de sus datos en `src/data/fechas-fichas.json`. Cada URL anterior con código DANE redirige a su ficha por departamento y municipio. Las tarjetas PNG se generan bajo demanda desde el mismo respaldo que el HTML.

## Respaldo local y cambios de vigencia

Las geometrías y los cambios del catálogo territorial requieren regenerar los recursos. Para reproducir la copia local, usa una carpeta de trabajo externa al repositorio y ejecuta desde la raíz del proyecto

```sh
uv run --no-project --with pyshp --with shapely --with openpyxl python scripts/territorios.py /tmp/colombobos-dane --descargar
bun test src/lib/territorios.test.ts src/lib/sincronizarMunicipios.test.ts
```

Sin `--descargar`, se reutilizan los archivos de la carpeta indicada. Las herramientas de preparación no se distribuyen al navegador. Revisa los cambios antes de publicar. El proceso mantiene fija la vigencia y se detiene si cambian la cobertura esperada o las columnas utilizadas de OEC. Para una nueva vigencia revisa consultas, umbrales de calidad, fechas y textos antes de regenerar.

- [DANE, DIVIPOLA](https://www.datos.gov.co/d/gdxc-w37w). Se conservan códigos de cinco dígitos, incluidos los ceros iniciales. Se excluyen áreas no municipalizadas.
- [DANE, límites administrativos vía OCHA ROLAC, CC BY-IGO](https://data.humdata.org/dataset/cod-ab-col). Versión 01 de 2019, simplificada y escalada para SVG. Nuevo Belén de Bajirá aparece en la lista sin geometría propia. El mapa no sirve para delimitar predios.
- [DANE, proyecciones](https://www.dane.gov.co/index.php/estadisticas-por-tema/demografia-y-poblacion/proyecciones-de-poblacion). Población total municipal para cada año.
- [MapaInversiones del DNP](https://www.datos.gov.co/d/u3qu-swda). Suma de presupuestos vigentes y pagos por municipio, proyecto y vigencia. Se excluyen asignaciones sin municipio identificable. La ficha muestra los tres proyectos con mayor presupuesto. Los gastos de capital históricos se calculan por separado sobre [OEC con regalías](https://ciffit.dnp.gov.co/ciffit/OEC) y se convierten de millones de pesos a pesos por habitante.
- [SECOP II](https://www.datos.gov.co/d/jbjy-vk9h). Conteo de contratos firmados en 2025 por departamento y ciudad de la entidad contratante, con coincidencia normalizada de ambos nombres. Sin coincidencia no se infiere cero.

La portada del directorio carga la tabla nacional y los límites departamentales. Las geometrías municipales se solicitan por departamento en `/territorios/{código}.json`. Cada ficha departamental enlaza todas sus fichas municipales en el HTML. El mapa solicita únicamente los límites del departamento seleccionado.
