#!/usr/bin/env python3
"""Arma data/canciones.csv, el archivo que lee la app: el catálogo con el nivel de cada canción.

Uso: python3 scripts/armar_canciones.py            escribe el archivo
     python3 scripts/armar_canciones.py --revisar  solo dice si está al día

El catálogo es data/catalogo.csv y los niveles, data/niveles.csv (carta,nivel). Solo usa la
biblioteca estándar.
"""
import csv
import io
import sys
from pathlib import Path

DATOS = Path(__file__).resolve().parent.parent / "data"
NIVELES = ("hitazos", "me-suena", "joyitas")


def armar(catalogo, niveles):
    """Une las dos listas y regresa el texto del CSV. Se detiene si no coinciden."""
    nivel = {f["carta"]: f["nivel"] for f in niveles}
    cartas = [f["carta"] for f in catalogo]
    errores = [f"carta {c}: no tiene nivel" for c in cartas if c not in nivel]
    errores += [f"carta {c}: tiene nivel y no está en el catálogo" for c in nivel if c not in set(cartas)]
    errores += [f"carta {c}: nivel desconocido «{n}»" for c, n in nivel.items() if n not in NIVELES]
    if len(nivel) != len(niveles) or len(set(cartas)) != len(cartas):
        errores.append("hay cartas repetidas")
    if errores:
        raise ValueError("\n".join(errores))
    salida = io.StringIO()
    w = csv.DictWriter(salida, list(catalogo[0]), lineterminator="\n")
    w.writeheader()
    w.writerows({**f, "lista": nivel[f["carta"]]} for f in catalogo)
    return salida.getvalue()


def leer(ruta, columnas):
    """Lee un CSV, también si lo guardó Excel, y se detiene si le falta una columna o le sobra texto."""
    with open(ruta, encoding="utf-8-sig", newline="") as f:
        lector = csv.DictReader(f)
        faltan = [c for c in columnas if c not in (lector.fieldnames or [])]
        if faltan:
            raise ValueError(f"{Path(ruta).name}: falta la columna {', '.join(faltan)}")
        filas = []
        for fila in lector:
            if None in fila:
                raise ValueError(f"{Path(ruta).name}, renglón {lector.line_num}: trae texto de más; si hay una coma, el texto va entre comillas")
            filas.append(fila)
        return filas


if __name__ == "__main__":
    try:
        texto = armar(leer(DATOS / "catalogo.csv", ("lista", "carta")), leer(DATOS / "niveles.csv", ("carta", "nivel")))
    except ValueError as e:
        sys.exit(f"No se escribió nada.\n{e}")
    destino = DATOS / "canciones.csv"
    if "--revisar" in sys.argv:
        al_dia = destino.exists() and destino.read_text(encoding="utf-8") == texto
        sys.exit(0 if al_dia else "data/canciones.csv no está al día: corre scripts/armar_canciones.py")
    destino.write_text(texto, encoding="utf-8")
    print(f"{texto.count(chr(10)) - 1} canciones en {destino.name}")
