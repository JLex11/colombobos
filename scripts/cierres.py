"""Verifica el cuadro fiscal de BanRep sin mezclar trimestres y cierres anuales."""
import argparse
import json
from pathlib import Path
from urllib.request import urlopen

import xlrd

FUENTE = 'https://www.banrep.gov.co/sites/default/files/paginas/bie.xls'


def leer_cierres(hoja):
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
    if not cierres:
        raise ValueError('El cuadro 6 no contiene cierres')
    return cierres


def comparar(datos, cierres, actualizar=False):
    macro = json.loads((datos / 'macro.json').read_text())
    serie = json.loads((datos / 'series.json').read_text())
    ultimo = serie['puntos'][-1]['anio']
    if max(cierres) != ultimo or serie['fechaCorte'] != f'{ultimo}-12-31':
        raise ValueError(f'Último cierre BanRep {max(cierres)}. Revisar PGN inicial, IPC de diciembre y periodo de gobierno.')
    f = cierres[ultimo]
    if not (-30 < f[4] < 30 and 0 < f[6] < 60 and 0 < f[8] < 60):
        raise ValueError('Revisar porcentajes del GNC')

    filas = []

    def revisar(registro, campo, valor, indicador, anio=ultimo):
        antes = registro[campo]
        if antes != valor:
            filas.append(f'| {anio} | {indicador} | {antes} | {valor} |'.replace('.', ','))
            registro[campo] = valor

    for punto in serie['puntos']:
        anio = punto['anio']
        revisar(punto, 'deudaPctPib', cierres[anio][12], 'Deuda bruta', anio)
    deficit = macro['deficitFiscal']
    revisar(deficit, 'valor', f[4], 'Balance fiscal')
    revisar(deficit, 'ingresosPctPib', f[6], 'Ingresos')
    revisar(deficit, 'gastosPctPib', f[8], 'Gastos')
    deficit.update(modoCasaBasePct=abs(f[4]), fechaCorte=serie['fechaCorte'])
    macro['deudaPublica'].update(valor=f[12], fechaCorte=serie['fechaCorte'])

    informe = [f"## {len(serie['puntos'])} cierres del Gobierno Nacional Central hasta {ultimo}",
               '', f'[Cuadro 6 del Banco de la República]({FUENTE})', '']
    if filas:
        informe.extend(['| Año | Indicador | Antes (% del PIB) | Propuesta (% del PIB) |',
                        '| --- | --- | ---: | ---: |', *filas])
    archivos = []
    for archivo, contenido in [('series.json', serie), ('macro.json', macro)]:
        ruta = datos / archivo
        if contenido != json.loads(ruta.read_text()):
            if not actualizar:
                raise ValueError('BanRep revisó las cifras de ' + archivo)
            ruta.write_text(json.dumps(contenido, ensure_ascii=False, allow_nan=False, indent='\t') + '\n')
            archivos.append(f'`{archivo}`')
    if archivos:
        informe.extend(['', 'Cambios en ' + ' y '.join(archivos) + '.'])
    else:
        informe.append('Sin revisiones pendientes.')
    return '\n'.join(informe) + '\n'


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--actualizar', action='store_true')
    parser.add_argument('--informe', type=Path)
    opciones = parser.parse_args()
    with urlopen(FUENTE, timeout=40) as r:
        libro = xlrd.open_workbook(file_contents=r.read(), on_demand=True)
    cierres = leer_cierres(libro.sheet_by_name('Pag_14'))
    informe = comparar(Path(__file__).resolve().parents[1] / 'src/data', cierres, opciones.actualizar)
    print(informe)
    if opciones.informe:
        opciones.informe.write_text(informe)
