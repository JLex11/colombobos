"""Verifica el cuadro fiscal de BanRep sin mezclar trimestres y cierres anuales."""
import json
from pathlib import Path
import sys
from urllib.request import urlopen

import xlrd

datos = Path(__file__).resolve().parents[1] / 'src/data'
macro = json.loads((datos / 'macro.json').read_text())
serie = json.loads((datos / 'series.json').read_text())
with urlopen('https://www.banrep.gov.co/sites/default/files/paginas/bie.xls', timeout=40) as r:
    libro = xlrd.open_workbook(file_contents=r.read(), on_demand=True)
hoja = libro.sheet_by_name('Pag_14')
columnas = [v.strip() for v in hoja.row_values(6) if v]
if columnas[4:] != ['Ingresos', '% PIB', 'Gastos', '% PIB', 'SPNF', '% PIB', 'GNC', '% PIB'] or 'Déficit' not in columnas[2]:
    raise ValueError('Revisar estructura de cuadro 6')

cierres = {}
for i in range(9, hoja.nrows):
    fila = [v for v in hoja.row_values(i) if isinstance(v, float)]
    if not fila:
        break
    if len(fila) != 13 or fila[0] != 2000 + i - 9 or not 0 < fila[12] < 200:
        raise ValueError(f'Cierre inválido en fila {i+1}')
    cierres[int(fila[0])] = fila

ultimo = serie['puntos'][-1]['anio']
if max(cierres) != ultimo or serie['fechaCorte'] != f'{ultimo}-12-31':
    raise ValueError(f'Último cierre BanRep {max(cierres)}. Revisar PGN inicial, IPC de diciembre y periodo de gobierno.')
for p in serie['puntos']:
    p['deudaPctPib'] = cierres[p['anio']][12]
f = cierres[ultimo]
if not (-30 < f[4] < 30 and 0 < f[6] < 60 and 0 < f[8] < 60):
    raise ValueError('Revisar porcentajes del GNC')
macro['deficitFiscal'].update(valor=f[4], ingresosPctPib=f[6], gastosPctPib=f[8],
                             modoCasaBasePct=abs(f[4]), fechaCorte=serie['fechaCorte'])
macro['deudaPublica'].update(valor=f[12], fechaCorte=serie['fechaCorte'])
for archivo, contenido in [('series.json', serie), ('macro.json', macro)]:
    ruta = datos / archivo
    if contenido != json.loads(ruta.read_text()):
        if '--actualizar' not in sys.argv:
            raise ValueError('BanRep revisó las cifras de ' + archivo)
        ruta.write_text(json.dumps(contenido, ensure_ascii=False, allow_nan=False, indent='\t') + '\n')
print(f"{len(serie['puntos'])} cierres verificados hasta {ultimo}.")
