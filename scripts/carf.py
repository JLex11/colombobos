"""Extrae el seguimiento fiscal mensual del CARF con Poppler."""
import argparse
import calendar
import json
import re
import subprocess
import xml.etree.ElementTree as ET
from datetime import date
from pathlib import Path
from urllib.request import urlopen

CATALOGO = "https://www.carf.gov.co/documentos-tecnicos/seguimiento-fiscal"
MACRO = Path(__file__).resolve().parents[1] / "src/data/macro.json"
MESES = "enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre".split()


def periodo(mes, anio):
    n = MESES.index(mes.lower()) + 1
    return date(int(anio), n, calendar.monthrange(int(anio), n)[1]).isoformat()


def ultimo(html):
    # Liferay incluye el título y la descarga en el menú JSON de cada fila.
    enlaces = {}
    for objeto in re.findall(r'\{"data":\{[^{}]*"analytics-file-entry-title"[^{}]*\}[^{}]*\}', html):
        item = json.loads(objeto)
        if item.get("icon") == "download":
            enlaces[item["data"]["analytics-file-entry-title"]] = item["href"].split("?")[0]
    informes = []
    for titulo in re.findall(r'data-title="([^"]+)"', html):
        if titulo.lower().startswith("seguimiento fiscal"):
            if informes and not re.search(r"20\d\d$", titulo):
                continue  # Hay entradas antiguas sin año.
            mes, anio = unico(r"^seguimiento fiscal (\w+) (20\d\d)$", titulo.lower())
            url = enlaces.get(titulo, "")
            if not re.fullmatch(r"https://www\.carf\.gov\.co/documents/d/guest/[\w-]+", url):
                raise ValueError("Descarga oficial ausente o inesperada")
            informes.append((periodo(mes, anio)[:7], url))
    if informes:
        return max(informes)
    raise ValueError("Catálogo del CARF sin informes")


def unico(patron, texto):
    resultados = re.findall(patron, texto)
    if len(resultados) != 1:
        raise ValueError(f"Se esperaba una coincidencia para {patron}, hay {len(resultados)}")
    return resultados[0]


def numero(texto, limite=20):
    valor = float(texto.replace(",", "."))
    if not 0 < valor < limite:
        raise ValueError(f"Cifra fuera de rango: {texto}")
    return valor


def proyeccion(xml, meta):
    # Los dos gráficos (con y sin pandemia) repiten los rótulos de diciembre.
    pagina = ET.fromstring(xml).find("page")
    colores = {f.get("id"): f.get("color") for f in pagina.findall("fontspec")}
    valores = {"#6f2f9f": [], "#f88ae3": []}
    leyendas = 0
    for nodo in pagina.findall("text"):
        texto = "".join(nodo.itertext()).strip()
        leyendas += texto == "Proy CARF"
        color = colores[nodo.get("font")]
        if color in valores and re.fullmatch(r"-\d+,\d+", texto):
            valores[color].append(numero(texto[1:]))
    carf = valores["#f88ae3"]
    if leyendas != 2 or valores["#6f2f9f"] != [meta, meta] or len(carf) != 2 or carf[0] != carf[1]:
        raise ValueError("Revisar los gráficos del balance del GNC")
    return carf[0]


def extraer(pdf, informe, url):
    def poppler(*args):
        return subprocess.check_output([*args, "-", "-"], input=pdf, timeout=45).decode()

    paginas = [" ".join(p.lower().split()) for p in poppler("pdftotext", "-layout").split("\f")]
    if not re.fullmatch(r"seguimiento fiscal dirección técnica carf \w+ de 20\d\d", paginas[0]) or (
        periodo(*unico(r"(\w+) de (20\d\d)", paginas[0]))[:7] != informe
    ):
        raise ValueError("La portada no coincide con el catálogo")

    def buscar(titulo, clave):
        filas = [(i, p) for i, p in enumerate(paginas, 1) if titulo in p and clave in p]
        if len(filas) != 1:
            raise ValueError(f"Página ausente o ambigua: {titulo}")
        return filas[0]

    b, balance = buscar("balance total gnc", "déficit total acumulado")
    d, deuda = buscar("deuda y el financiamiento del gnc", "no incluye cuentas por pagar")
    r, recaudo = buscar("recaudo tributario bruto y neto", "meta dian")
    mes, anio = unico(r"balance total gnc (\w+) (20\d\d)", balance)
    corte = periodo(mes, anio)
    if (corte[:7] > informe or f"financiamiento del gnc {mes} {anio}" not in deuda
            or f"a {mes} {anio}" not in recaudo):
        raise ValueError("Cortes incompatibles entre las secciones")
    deficit = unico(rf"déficit total acumulado a {mes} fue (\d+,\d+)% del pib", balance)
    plan, meta = unico(r"meta anual establecida por el gobierno en el plan financiero de (\w+) es -(\d+,\d+)% del pib", balance)
    saldo = unico(rf"en {mes}, la deuda bruta total [^.]*?hasta (\d+,\d+)% del pib", deuda)
    bruto = unico(rf"alineada con el pf {plan}, según el cual la meta de recaudo pasó de cop \d+,\d+ a cop (\d{{3}},\d+) billones en términos brutos", recaudo)
    xml = poppler("pdftohtml", "-f", str(b), "-l", str(b), "-xml", "-i", "-stdout")
    return {
        "fuente": "CARF · Seguimiento fiscal", "urlOficial": url, "informe": informe,
        "fechaCorte": corte, "paginaBalance": b, "paginaDeuda": d,
        "deudaBrutaSinCuentasPctPib": numero(saldo, 150),
        "deficitAcumuladoPctPib": numero(deficit), "metaDeficitPctPib": numero(meta),
        "proyeccionDeficitPctPib": proyeccion(xml, numero(meta)),
    }, {
        "urlOficial": f"{url}#page={r}", "fechaCorte": periodo(plan, anio),
        "metodologia": f"Recaudo bruto acumulado dividido por la meta anual del Plan Financiero de {plan}.",
        "metaBillones": numero(bruto, 1000),
    }


def incorporar(macro, carf, meta):
    anterior = macro.get("carf", {})
    base = macro["recaudoDIAN"]["fechaCorte"]
    if (carf["informe"] < anterior.get("informe", "") or carf["fechaCorte"] < anterior.get("fechaCorte", "")
            or meta["fechaCorte"] < base or meta["fechaCorte"][:4] != base[:4]
            or meta["fechaCorte"][:7] > carf["informe"] or carf["informe"] > date.today().isoformat()[:7]):
        raise ValueError("Revisar vigencia, plan o retroceso de corte")
    macro["carf"] = carf
    macro["recaudoDIAN"].update(meta)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--actualizar", action="store_true")
    args = parser.parse_args()
    with urlopen(CATALOGO, timeout=45) as respuesta:
        informe, url = ultimo(respuesta.read().decode())
    with urlopen(url, timeout=45) as respuesta:
        pdf = respuesta.read(25_000_000)
        if not pdf.startswith(b"%PDF-") or len(pdf) == 25_000_000:
            raise ValueError("Descarga inválida o demasiado grande")
    macro = json.loads(MACRO.read_text())
    carf, meta = extraer(pdf, informe, url)
    incorporar(macro, carf, meta)
    print(f"### [Seguimiento fiscal de {informe}]({url})\n")
    print(f"Corte {carf['fechaCorte']} · Porcentajes del PIB\n")
    print(f"- [Deuda bruta sin cuentas por pagar]({url}#page={carf['paginaDeuda']}) {carf['deudaBrutaSinCuentasPctPib']}%")
    print(f"- [Déficit acumulado]({url}#page={carf['paginaBalance']}) {carf['deficitAcumuladoPctPib']}%. "
          f"Meta anual {carf['metaDeficitPctPib']}%. Proyección CARF {carf['proyeccionDeficitPctPib']}%.")
    print(f"- [Meta anual de recaudo bruto]({meta['urlOficial']}) COP {meta['metaBillones']} billones.")
    if args.actualizar:
        MACRO.write_text(json.dumps(macro, ensure_ascii=False, indent="\t") + "\n")


if __name__ == "__main__":
    main()
