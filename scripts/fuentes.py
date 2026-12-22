"""Tras bun run build, regenerar con uv run scripts/fuentes.py."""
# /// script
# dependencies = ["fonttools==4.69.1", "brotli==1.2.1"]
# ///
from pathlib import Path
from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

origen = Path(".cloudflare/output/v1/workers/default/assets/_astro/fonts")
destino = Path("src/assets/fonts")
caracteres = "".join(map(chr, range(32, 127))) + (
    "¡¿ÁÉÍÓÚÑÜáéíóúüñºª°«»‹›·©®±×÷½¼¾€£¢¥\u00a0–—‘’“”•…‰−↑↓\u202f\u2009"
    "¨´ÀÌÒò\u200b\ufeff\u2002"
)

destino.mkdir(parents=True, exist_ok=True)
for nombre, archivo in [("Inter", "bf8887ab33ce7a1e"), ("Geist", "502b9851e13aed9b")]:
    fuente = TTFont(origen / f"{archivo}.woff2", recalcTimestamp=False)
    assert fuente["name"].getDebugName(1) == nombre
    opciones = subset.Options()
    opciones.layout_features.append("tnum")
    recorte = subset.Subsetter(opciones)
    recorte.populate(text=caracteres)
    recorte.subset(fuente)
    # Mantener los extremos originales de la interpolación: recortar en 700
    # redondea los anchos de algunos caracteres en los pesos intermedios.
    instantiateVariableFont(fuente, {"wght": (400, 900)}, inplace=True)
    fuente.save(destino / f"{nombre}-es.woff2")
