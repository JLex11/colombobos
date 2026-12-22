"""Genera recursos estáticos desde las descargas oficiales. Ver docs/territorios.md."""
from collections import defaultdict
from pathlib import Path
from sys import argv
from urllib.parse import urlencode
from subprocess import run
import json
import math
import unicodedata
import shapefile
from shapely.geometry import shape
from openpyxl import load_workbook

base = Path(argv[1])
if "--descargar" in argv:
    base.mkdir(parents=True, exist_ok=True)
    def descargar(nombre, url):
        temporal = base / (nombre + ".tmp")
        run(["curl", "-fsSL", "--retry", "2", "--max-time", "240", url, "-o", temporal], check=True)
        temporal.replace(base / nombre)

    portal = "https://www.datos.gov.co/resource/"
    descargar("div", portal + "gdxc-w37w.json?$limit=2000")
    descargar("pob.xlsx", "https://www.dane.gov.co/files/censo2018/proyecciones-de-poblacion/Municipal/PPED-AreaMun-2018-2042_VP.xlsx")
    descargar("oec.xlsx", "https://colaboracion.dnp.gov.co/CDT/Desarrollo%20Territorial/CIFFIT_ArchivosConsolidados/HistoricoOEC_Con_SGR_Para_Municipios_Periodo_2000_2025.xlsx")
    descargar("col.zip", "https://data.humdata.org/dataset/50ea7fee-f9af-45a7-8a52-abb9c790a0b6/resource/474649c6-58a5-497d-9502-e49adc8d0bb0/download/col_admin_boundaries.shp.zip")
    consulta = "select codigomunicipio,bpin,nombreproyecto,sum(valorvigente::number) as presupuesto,sum(valorpagado::number) as pago where vigencia='2025' group by codigomunicipio,bpin,nombreproyecto order by codigomunicipio,bpin,nombreproyecto limit 50000"
    for parte, inicio in [("proyectos",0), ("proyectos2",50000)]:
        descargar(parte, portal + "u3qu-swda.json?" + urlencode({"$query":consulta + f" offset {inicio}"}))
    descargar("contratos", portal + "jbjy-vk9h.json?" + urlencode({"$query":"select departamento,ciudad,count(*) as contratos where fecha_de_firma between '2025-01-01T00:00:00' and '2025-12-31T23:59:59' group by departamento,ciudad limit 5000"}))

destino = Path("public/territorios")
destino.mkdir(exist_ok=True)
def guardar(nombre, datos):
    carpeta = Path("src/data/territorios") if nombre.startswith("serie-") else destino
    carpeta.mkdir(exist_ok=True)
    (carpeta / (nombre + ".json")).write_text(json.dumps(datos, ensure_ascii=False,
        allow_nan=False, separators=(",", ":")) + "\n")

def libro(nombre, hoja, inicio):
    libro = load_workbook(base / nombre, read_only=True, data_only=True)
    yield from libro.worksheets[hoja].iter_rows(min_row=inicio, values_only=True)
    libro.close()

def numero(v):
    return isinstance(v, (float, int)) and math.isfinite(v) and v >= 0

# Las áreas no municipalizadas quedan solo como contexto geográfico.
catalogo = {m["cod_mpio"]: m for m in json.loads((base / "div").read_text())
            if m["tipo_municipio"] in ("Municipio", "Isla")}
assert len(catalogo) == 1104 and all(len(c) == 5 and c.isdigit() for c in catalogo)
poblacion = {}
nombres = {}
for _, dep, c, nombre, year, zona, cantidad in libro("pob.xlsx", 2, 10):
    if zona == "Total" and c in catalogo and numero(cantidad) and cantidad:
        poblacion[c, year] = cantidad
        nombres[c] = nombre.strip()
datos = defaultdict(dict)
filas = libro("oec.xlsx", 0, 18)
cabecera = next(filas)
assert cabecera[28] == "Gastos de Capital" and cabecera[6] == "Ingresos tributarios"
for r in filas:
    c, year = str(r[1]).strip().zfill(5), r[3]
    if c not in catalogo or not isinstance(year, int) or not 2018 <= year <= 2025:
        continue
    assert year not in datos[c]
    datos[c][year] = [poblacion.get((c, year)),
                      round(r[28]*1e6) if numero(r[28]) else None,
                      round((r[6]+r[11])*1e6) if numero(r[6]) and numero(r[11]) else None,
                      round(r[4]*1e6) if numero(r[4]) and r[4] else None]

def capas(nivel):
    for item in shapefile.Reader(str(base / "col.zip") + f"/col_admin{nivel}.shp").iterShapeRecords():
        codigo = item.record[f"adm{nivel}_srcid"][2:]
        yield codigo, item.record[f"adm{nivel}_name"], shape(item.shape.__geo_interface__)

def proyeccion(poligonos):
    x0 = min(g.bounds[0] for g in poligonos.values())
    y0 = max(g.bounds[3] for g in poligonos.values())
    dx = max(g.bounds[2] for g in poligonos.values()) - x0
    dy = y0 - min(g.bounds[1] for g in poligonos.values())
    escala = min(450/dx, 400/dy)
    return x0+dx/2, y0-dy/2, escala

def mapa(poligonos):
    cx,cy,escala = proyeccion(poligonos)
    def xy(x,y):
        return [round(240+(x-cx)*escala,1),round(215+(cy-y)*escala,1)]
    def geometria(g):
        p = g.representative_point()
        simple = g.simplify(.57/escala)
        trazos = []
        for parte in getattr(simple, "geoms", [simple]):
            for anillo in [parte.exterior, *parte.interiors]:
                trazos.append("M"+" ".join(f"{a:g},{b:g}" for a,b in
                    (xy(x,y) for x,y in list(anillo.coords)[:-1]))+"Z")
        return ["".join(trazos), *xy(p.x,p.y)]
    return {c: geometria(g) for c,g in poligonos.items()}

departamentos = {}
limites = {}
for c,n,g in capas(1):
    departamentos[c] = n if c != "88" else "San Andrés y Providencia"
    limites[c] = g
assert len(limites) == 33
Path("src/data/colombia.json").write_text(json.dumps(mapa(limites),separators=(",",":"))+"\n")
grupos = defaultdict(dict)
for c,n,g in capas(2):
    grupos[c[:2]][c] = g
assert set(catalogo) - set().union(*grupos.values()) == {"27493"}
cx,cy,k = proyeccion(limites)
encuadres = {}
for d,grupo in grupos.items():
    guardar(d, mapa(grupo))
    x,y,escala = proyeccion(grupo)
    encuadres[d] = [240+(x-cx)*k, 215+(cy-y)*k, k/escala]
Path("src/data/encuadres.json").write_text(json.dumps(encuadres,indent=2)+"\n")

def clave(cadena):
    return "".join(c for c in unicodedata.normalize("NFD", cadena.lower()) if c.isalnum())

contratos = {}
for r in json.loads((base / "contratos").read_text()):
    k = clave(r.get("departamento", "")), clave(r.get("ciudad", ""))
    if all(k):
        contratos[k] = contratos.get(k, 0) + int(r["contratos"])

proyectos = defaultdict(list)
for archivo in ["proyectos", "proyectos2"]:
    pagina = json.loads((base / archivo).read_text())
    assert len(pagina) == 50000 if archivo == "proyectos" else 0 < len(pagina) < 50000
    for p in pagina:
        c = p.get("codigomunicipio")
        if c not in catalogo:
            continue
        presupuesto, pago = float(p["presupuesto"]), float(p["pago"])
        assert math.isfinite(presupuesto) and math.isfinite(pago)
        proyectos[c].append([p["bpin"],p["nombreproyecto"],presupuesto,pago])
assert len(proyectos) > 1000
resumen = []
for c,m in sorted(catalogo.items()):
    nombre = nombres.get(c, m["nom_mpio"].title())
    anual = datos[c].get(2025, [poblacion.get((c,2025)), None, None, None])
    partidas = sorted(proyectos[c], key=lambda p: -p[2])
    fondos = round(sum(p[2] for p in partidas)) if partidas else None
    pagado = round(sum(p[3] for p in partidas)) if partidas else None
    llave = ("distritocapitaldebogota","bogota") if c == "11001" else (clave(m["dpto"]), clave(m["nom_mpio"]))
    n = contratos.get(llave)
    resumen.append([c,nombre,*anual,fondos,pagado,n])
assert sum(bool(r[3]) for r in resumen) > 1000
assert sum(r[8] is not None for r in resumen) > 750
Path("src/data/territorios.json").write_text(json.dumps({"departamentos":departamentos,
    "municipios":resumen},ensure_ascii=False,separators=(",",":"))+"\n")
for d in grupos:
    guardar("serie-"+d, {c:{"serie":{y:round(v[1]/v[0]) for y,v in datos[c].items()
        if v[0] and v[1] is not None}, "proyectos":sorted(proyectos[c],key=lambda p:-p[2])[:3]}
        for c in catalogo if c.startswith(d)})
