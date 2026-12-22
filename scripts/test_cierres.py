import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import Mock

from cierres import comparar, leer_cierres


class RevisionBanRep(unittest.TestCase):
    def setUp(self):
        temporal = TemporaryDirectory()
        self.addCleanup(temporal.cleanup)
        self.datos = Path(temporal.name)
        self.serie = self.datos / 'series.json'
        self.macro = self.datos / 'macro.json'
        self.serie.write_text(json.dumps({
            'fechaCorte': '2025-12-31',
            'puntos': [{'anio': 2024, 'deudaPctPib': 50}, {'anio': 2025, 'deudaPctPib': 60}],
        }))
        self.macro.write_text(json.dumps({
            'deficitFiscal': {'valor': -5, 'ingresosPctPib': 15, 'gastosPctPib': 20,
                              'modoCasaBasePct': 5, 'fechaCorte': '2025-12-31'},
            'deudaPublica': {'valor': 60, 'fechaCorte': '2025-12-31'},
            'recaudoDIAN': {'metaBillones': 300},
        }))
        self.cierres = {2024: [0] * 12 + [50], 2025: [2025, 0, 0, 0, -5, 0, 15, 0, 20, 0, 0, 0, 60]}

    def test_sin_cambios_conserva_archivos(self):
        antes = self.serie.read_bytes(), self.macro.read_bytes()
        self.assertIn('Sin revisiones', comparar(self.datos, self.cierres, True))
        self.assertEqual(antes, (self.serie.read_bytes(), self.macro.read_bytes()))

    def test_revision_historica_solo_cambia_serie(self):
        self.cierres[2024][12] = 51.25
        antes = self.macro.read_bytes()
        with self.assertRaisesRegex(ValueError, 'series.json'):
            comparar(self.datos, self.cierres)
        informe = comparar(self.datos, self.cierres, True)
        self.assertIn('| 2024 | Deuda bruta | 50 | 51,25 |', informe)
        self.assertEqual(self.macro.read_bytes(), antes)
        self.assertIn('Sin revisiones', comparar(self.datos, self.cierres, True))

    def test_ultimo_cierre_actualiza_ambos_archivos(self):
        self.cierres[2025][4::2] = [-6, 16, 22, 0, 61]
        informe = comparar(self.datos, self.cierres, True)
        self.assertIn('| 2025 | Balance fiscal | -5 | -6 |', informe)
        macro = json.loads(self.macro.read_text())
        self.assertEqual(macro['deficitFiscal']['modoCasaBasePct'], 6)
        self.assertEqual(macro['deudaPublica']['valor'], 61)
        self.assertEqual(json.loads(self.serie.read_text())['puntos'][-1]['deudaPctPib'], 61)
        self.assertEqual(macro['recaudoDIAN'], {'metaBillones': 300})

    def test_bloquea_otra_vigencia_y_valores_invalidos(self):
        antes = self.serie.read_bytes(), self.macro.read_bytes()
        with self.assertRaisesRegex(ValueError, 'PGN inicial'):
            comparar(self.datos, {**self.cierres, 2026: []}, True)
        self.cierres[2025][6] = 100
        with self.assertRaisesRegex(ValueError, 'porcentajes'):
            comparar(self.datos, self.cierres, True)
        self.assertEqual(antes, (self.serie.read_bytes(), self.macro.read_bytes()))

    def test_rechaza_cambio_de_columnas(self):
        hoja = Mock()
        hoja.row_values.return_value = ['Otra estructura']
        with self.assertRaisesRegex(ValueError, 'estructura'):
            leer_cierres(hoja)
