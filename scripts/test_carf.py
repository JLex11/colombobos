import json
import unittest
from unittest.mock import patch

import carf

URL = "https://www.carf.gov.co/documents/d/guest/seguimiento-fiscal-noviembre"
TEXTO = """Seguimiento fiscal Dirección Técnica CARF Noviembre de 2026
\fRecaudo tributario bruto y neto A septiembre 2026 Meta DIAN
alineada con el PF agosto, según el cual la meta de recaudo pasó de COP 317,5 a COP 316,2 billones en términos brutos y de COP 290,0 a COP 289,9 billones en términos netos.
\fBalance total GNC Septiembre 2026
Déficit total acumulado a septiembre fue 4,8% del PIB.
Meta anual establecida por el Gobierno en el Plan Financiero de agosto es -7,2% del PIB
\fDeuda y el financiamiento del GNC Septiembre 2026
En septiembre, la deuda bruta total aumentó 0,8% del PIB hasta 60,5% del PIB.
No incluye cuentas por pagar."""
GRAFICO = '<text font="1">-7,2</text><text font="2"><b>-7,8</b></text><text font="3">Proy CARF</text>'
XML = f"""<pdf2xml><page>
<fontspec id="1" color="#6f2f9f"/><fontspec id="2" color="#f88ae3"/><fontspec id="3" color="#000000"/>
{GRAFICO * 2}</page></pdf2xml>"""


def leer(texto=TEXTO, xml=XML):
    with patch("carf.subprocess.check_output", side_effect=[texto.encode(), xml.encode()]):
        return carf.extraer(b"", "2026-11", URL)


class Seguimiento(unittest.TestCase):
    def test_catalogo(self):
        def fila(mes):
            titulo = f"Seguimiento fiscal {mes} 2026"
            item = {"data": {"analytics-file-entry-title": titulo}, "icon": "download",
                    "href": URL.replace("noviembre", mes) + "?download=true"}
            return f'<tr data-title="{titulo}">' + json.dumps(item, separators=(",", ":"))

        html = fila("octubre") + fila("noviembre")
        self.assertEqual(carf.ultimo(html), ("2026-11", URL))
        with self.assertRaises(ValueError):
            carf.ultimo(html.replace("www.carf.gov.co", "otro.example"))

    def test_corte_y_paginas(self):
        datos, meta = leer()
        self.assertEqual(datos["fechaCorte"], "2026-09-30")
        self.assertEqual(datos["paginaBalance"], 3)
        self.assertEqual(datos["paginaDeuda"], 4)
        self.assertEqual(datos["deudaBrutaSinCuentasPctPib"], 60.5)
        self.assertEqual(datos["deficitAcumuladoPctPib"], 4.8)
        self.assertEqual(datos["metaDeficitPctPib"], 7.2)
        self.assertEqual(datos["proyeccionDeficitPctPib"], 7.8)
        self.assertEqual(meta["metaBillones"], 316.2)
        self.assertEqual(meta["urlOficial"], URL + "#page=2")
        self.assertEqual(meta["fechaCorte"], "2026-08-31")

    def test_formato_y_cortes(self):
        for antes, despues in [("Noviembre", "Octubre"), ("No incluye", "Incluye"),
                                ("brutos", "netos"), ("60,5", "605,0"), ("A septiembre", "A agosto")]:
            with self.subTest(antes=antes), self.assertRaises(ValueError):
                leer(TEXTO.replace(antes, despues))
        with self.assertRaises(ValueError):
            leer(TEXTO + "\f" + TEXTO.split("\f")[2])

    def test_graficos_incompatibles(self):
        for valor in ["7,8", "7,2", "#f88ae3", "Proy CARF"]:
            with self.subTest(valor=valor), self.assertRaises(ValueError):
                leer(xml=XML.replace(valor, "otro", 1))

    def test_protege_cierre_y_vigencia(self):
        datos, meta = leer()
        macro = {"deficitFiscal": {"valor": -6}, "recaudoDIAN": {"fechaCorte": "2026-08-31"}}
        carf.incorporar(macro, datos, meta)
        self.assertEqual(macro["deficitFiscal"], {"valor": -6})
        for cambio, plan in [({"fechaCorte": "2026-08-31"}, {}), ({"informe": "2026-10"}, {}),
                             ({}, {"fechaCorte": "2027-01-31"})]:
            with self.assertRaises(ValueError):
                carf.incorporar(macro, datos | cambio, meta | plan)
        self.assertEqual(macro["carf"], datos)
        self.assertEqual(macro["recaudoDIAN"], meta)
