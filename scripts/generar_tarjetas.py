#!/usr/bin/env python3
"""Genera los PDF de las tarjetas de año de Hitazo.

    python3 scripts/generar_tarjetas.py [--carpeta impresion]

Deja en la carpeta `tarjetas.pdf` (las de año y, al final, las tarjetas «?») y `hoja-de-prueba.pdf`.
Las frases salen de `data/frases.csv`, que debe traer justo dos por año, distintas, de INICIO a FIN:
una para cada tarjeta del año.
Usa Google Chrome sin ventana y la letra de `fuentes/`; no instala nada.
"""
import argparse
import csv
import html
import json
import re
import subprocess
import sys
import tempfile
from pathlib import Path

CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
RAIZ = Path(__file__).resolve().parent.parent
FUENTE, FUENTE_PDF = RAIZ / "fuentes" / "Anton-Regular.ttf", "Anton-Regular"
FRASES = RAIZ / "data" / "frases.csv"

# Primer y último año. Para cambiarlos hay que cambiar también `data/frases.csv`, y si se agrega o
# se quita una década, reimprimir todo.
INICIO, FIN = 1960, 2026
POR_ANIO = 2  # tarjetas de cada año, cada una con su frase

# Medidas en milímetros.
HOJA_W, HOJA_H = 215.9, 279.4
W, H = 63, 63
COLUMNAS, FILAS = 3, 4
X0, Y0 = (HOJA_W - COLUMNAS * W) / 2, (HOJA_H - FILAS * H) / 2
INCOGNITAS = 9  # tarjetas «?», como mínimo; además llenan lo que sobre de la última hoja

# La frase, en milímetros de altura de la mayúscula. Todas van a FRASE_ALTO; una más larga puede
# bajar hasta FRASE_MINIMO, y si ni así cabe, el script se detiene. «El año de» va más chico.
FRASE_ALTO, FRASE_MINIMO = 5.0, 4.5
FRASE_ANCHO, FRASE_ANCHO_TOPE = 50, 51  # el tope es solo para la que no llegue al mínimo por muy poco
INICIO_PROPORCION = 0.62  # tamaño de «El año de» contra el resto
INICIO_ESPACIO = 0.2      # aire entre «El año de» y lo que siga en su renglón, en tamaños de letra
MAYUSCULA = 1760 / 2048   # altura de la mayúscula de Anton, en tamaños de letra
FRANJA_ARRIBA, FRANJA_ABAJO, ENTRE_RENGLONES = 42.1, 57.8, 1.9
# Un renglón no puede terminar en una de estas palabras.
CORTAS = {"A", "AL", "CON", "CONTRA", "DE", "DEL", "EL", "EN", "LA", "LAS", "LOS", "NO", "O", "POR", "SI", "VS", "Y"}
# Cada frase se identifica por su año y su lugar en el archivo: (2015, 1) es la primera de 2015.
# Cortes elegidos a mano: cuántas palabras van arriba, después de «El año de». Se usan si caben a
# FRASE_MINIMO; si no, el corte es automático.
CORTES = {(2015, 1): 2}
# Hoja de prueba: las frases más largas y apretadas, las de comillas y signos, y acentos en los
# dos renglones. Sale al menos una de cada década, para ver los colores.
PRUEBA = ((1968, 1), (1975, 2), (1984, 1), (1985, 2), (1992, 2), (2008, 2), (2015, 1), (2026, 1))

# Color de cada década, según su penúltima cifra. Contrastan con el papel blanco y con la sombra
# negra, también en grises.
COLORES = {5: "#5f6b7a", 6: "#d81324", 7: "#d95b00", 8: "#e0237d", 9: "#1f6fe0",
           0: "#2e8b1e", 1: "#8a48e0", 2: "#0a8a9a", 3: "#a0522d", 4: "#7a7a00"}
NEGRO, AMARILLO = "#141414", "#ffd400"


def texto(x, y, tam, contenido, color, extra=""):
    return f'<text x="{x:.3f}" y="{y:.3f}" font-size="{tam:.3f}" fill="{color}" {extra}>{contenido}</text>'


def rotulo(contenido, color, base, tam, alto=1, extra=""):
    """Letrero inclinado con sombra dura, como en un cartel de baile. `alto` estira la letra, no la sombra."""
    sombra = tam * 0.036

    def letrero(dx, dy, tinta):
        return (f'<g transform="translate({W / 2 + dx:.3f} {base + dy:.3f}) scale(1 {alto})">'
                + texto(0, 0, tam, contenido, tinta, f'text-anchor="middle" {extra}') + "</g>")

    return (f'<g transform="rotate(-2.5 {W / 2} {base - tam * alto * 0.43:.3f})">'
            + letrero(sombra / 2, sombra, NEGRO) + letrero(-sombra / 2, 0, color) + "</g>")


def franja(contenido):
    return (f'<rect x="5" y="49.4" width="{W - 10}" height="8.4" fill="{NEGRO}"/>'
            + texto(W / 2, 56.15, 5.6, contenido.upper(), "#fff", 'text-anchor="middle"'))


def leer_frases(inicio, fin):
    """Devuelve {(año, lugar): frase} y se detiene si no hay justo POR_ANIO frases distintas por año del rango."""
    if not FRASES.exists():
        sys.exit(f"Faltan las frases: {FRASES}")
    por_anio, errores = {anio: [] for anio in range(inicio, fin + 1)}, []
    with FRASES.open(encoding="utf-8-sig", newline="") as archivo:
        lector = csv.DictReader(archivo)
        if not {"anio", "frase"} <= set(lector.fieldnames or ()):
            sys.exit(f"{FRASES.name} debe tener las columnas «anio» y «frase».")
        for fila in lector:
            if None in fila:
                errores.append(f"renglón {lector.line_num}: trae texto de más; si hay una coma, el texto va entre comillas")
                continue
            anio, frase = (fila["anio"] or "").strip(), " ".join((fila["frase"] or "").split())
            if not re.fullmatch(r"[0-9]{4}", anio):
                errores.append(f"renglón {lector.line_num}: «{anio}» no es un año")
            elif int(anio) not in por_anio:
                errores.append(f"renglón {lector.line_num}: {anio} sobra, el rango es de {inicio} a {fin}")
            else:
                por_anio[int(anio)].append(frase)
                if not re.match(r"El año del? \S", frase):
                    errores.append(f"{anio}: la frase debe empezar con «El año de» o «El año del», y dice «{frase}»")
    for anio, frases in por_anio.items():
        if len(frases) != POR_ANIO:
            errores.append(f"{anio} trae {len(frases)} {'frase' if len(frases) == 1 else 'frases'}, y deben ser {POR_ANIO}")
        repetidas = {f for f in frases if sum(f.upper() == otra.upper() for otra in frases) > 1}
        errores += [f"{anio} repite la frase «{f}»" for f in sorted(repetidas)]
    if errores:
        sys.exit(f"{FRASES.name} no está bien. No se generó nada.\n- " + "\n- ".join(errores))
    return {(anio, lugar): f for anio, frases in por_anio.items() for lugar, f in enumerate(frases, 1)}


def cortes(frase, a_mano=None):
    """Las formas de poner la frase en dos renglones: («EL AÑO DE», resto del primero, segundo)."""
    inicio, resto = re.match(r"(EL AÑO DEL?) (.+)", frase.upper()).groups()
    palabras = resto.split()
    formas = [(inicio, "", resto)]
    for k in range(1, len(palabras)):
        arriba, abajo = " ".join(palabras[:k]), " ".join(palabras[k:])
        if k == a_mano or (re.sub(r"\W", "", palabras[k - 1]) not in CORTAS and len(re.sub(r"\W", "", abajo)) > 3):
            formas.append((inicio, arriba, abajo))
    return formas


def medir(textos, temporal):
    """Ancho de cada texto con la letra de las tarjetas, en tamaños de letra. Lo mide Chrome."""
    pagina = temporal / "medir.html"
    lista = json.dumps(textos).replace("<", "\\u003c")
    pagina.write_text(f"""<!doctype html><meta charset="utf-8"><style>
@font-face {{ font-family: Hitazo; src: url("{FUENTE.as_uri()}") }}
span {{ font: 100px Hitazo; white-space: pre }}</style><pre></pre><span></span><script>
const letrero = document.querySelector("span");
document.fonts.load("100px Hitazo").then(cargadas => {{
  if (!cargadas.length) return;
  document.querySelector("pre").textContent = "ANCHOS" + JSON.stringify({lista}.map(t => {{
    letrero.textContent = t; return letrero.getBoundingClientRect().width / 100; }}));
  letrero.textContent = "";
}});</script>""", encoding="utf-8")
    salida = chrome(temporal, pagina, "--virtual-time-budget=10000", "--dump-dom").decode("utf-8")
    anchos = re.search(r"ANCHOS(\[[^\]]*\])</pre>", salida)
    if not anchos:
        sys.exit("Chrome no pudo medir las frases. No se generó nada.")
    return dict(zip(textos, json.loads(anchos[1])))


def acomodar(frases, temporal):
    """Escoge los dos renglones y la altura de cada frase: {(año, lugar): (renglones, altura)}.

    Si cabe a FRASE_ALTO, «El año de» va solo arriba y el resto abajo. Si no, prefiere un corte con
    pausa natural (tras una coma o antes de «de», «en», «la»…) que quepa a FRASE_ALTO, para no partir
    un nombre como «Harry Potter»; y si no hay, el que deja la letra más grande.
    """
    formas = {clave: cortes(frase, CORTES.get(clave)) for clave, frase in frases.items()}
    ancho = medir(sorted({t for f in formas.values() for forma in f for t in forma if t}), temporal)

    def altura(forma):
        inicio, arriba, abajo = forma
        primero = ancho[inicio] * INICIO_PROPORCION + (INICIO_ESPACIO + ancho[arriba] if arriba else 0)
        return FRASE_ANCHO / max(primero, ancho[abajo]) * MAYUSCULA

    def preferencia(forma):
        _, arriba, abajo = forma
        pausa = arriba.endswith(",") or abajo.split()[0] in CORTAS
        return pausa and altura(forma) >= FRASE_ALTO, altura(forma)

    acomodo, errores = {}, []
    for clave, opciones in formas.items():
        forma = opciones[0] if altura(opciones[0]) >= FRASE_ALTO else max(opciones, key=preferencia)
        for opcion in opciones:
            if len(opcion[1].split()) == CORTES.get(clave) and altura(opcion) >= FRASE_MINIMO:
                forma = opcion
        alto = min(FRASE_ALTO, altura(forma))
        if alto < FRASE_MINIMO <= alto * FRASE_ANCHO_TOPE / FRASE_ANCHO:
            alto = FRASE_MINIMO
        if alto < FRASE_MINIMO:
            errores.append(f"{clave[0]}: «{frases[clave]}» cabría a {altura(forma):.1f} mm")
        acomodo[clave] = (forma, alto, ancho)
    if errores:
        sys.exit(f"Hay frases que no caben a {FRASE_MINIMO} mm de altura, el mínimo. No se generó nada.\n- "
                 + "\n- ".join(errores))
    return acomodo


def franja_frase(forma, alto, ancho):
    (inicio, arriba, abajo), tam = forma, alto / MAYUSCULA
    chico = tam * INICIO_PROPORCION
    alto_primero = alto if arriba else alto * INICIO_PROPORCION
    bloque = alto_primero + ENTRE_RENGLONES + alto
    base = (FRANJA_ARRIBA + FRANJA_ABAJO - bloque) / 2 + alto_primero + 0.2  # deja aire para los acentos
    x = (W - ancho[inicio] * chico - (INICIO_ESPACIO + ancho[arriba]) * tam) / 2 if arriba else (
        W - ancho[inicio] * chico) / 2
    partes = [f'<rect x="5" y="{FRANJA_ARRIBA}" width="{W - 10}" height="{FRANJA_ABAJO - FRANJA_ARRIBA:.3f}" '
              f'fill="{NEGRO}"/>', texto(x, base, chico, inicio, "#fff")]
    if arriba:
        partes.append(texto(x + ancho[inicio] * chico + INICIO_ESPACIO * tam, base, tam, html.escape(arriba), "#fff"))
    partes.append(texto(W / 2, base + ENTRE_RENGLONES + alto, tam, html.escape(abajo), "#fff", 'text-anchor="middle"'))
    return "".join(partes)


def banderitas(propia, decadas, color):
    """Una banderita de papel picado por década; la llena, con su número, es la de la tarjeta.

    Su lugar depende del rango: si se agrega o se quita una década, se reimprime el juego completo.
    """
    n = len(decadas)
    paso = min(7.6, (W - 10) / n)
    ancho, izq = paso - 0.8, (W - paso * n) / 2
    diente = ancho / 6

    def cuelga(x):  # el hilo hace una curva suave entre las dos orillas
        return 5 + 0.9 * (1 - ((x - W / 2) / (W / 2 - 5)) ** 2)

    hilo = " ".join(f"{x:.2f},{cuelga(x):.3f}" for x in (5 + (W - 10) * k / 24 for k in range(25)))
    partes = [f'<polyline points="{hilo}" fill="none" stroke="{NEGRO}" stroke-width="0.3"/>']
    for k, decada in enumerate(decadas):
        x = izq + paso * k + 0.4
        y = cuelga(x + ancho / 2)
        picos = "".join(f"l{-diente:.3f} {dy}" for dy in (1.1, -1.1) * 3)
        relleno = color if decada == propia else "none"
        partes.append(f'<path d="M{x:.3f} {y:.3f}h{ancho:.3f}v4.7{picos}z" fill="{relleno}" '
                      f'stroke="{NEGRO}" stroke-width="0.25"/>')
        if decada == propia:
            tam = min(4.6, ancho * 0.85)
            partes.append(texto(x + ancho / 2, y + 2.6 + tam * 0.43, tam, f"{decada % 100:02d}", "#fff",
                                'text-anchor="middle"'))
    return "".join(partes)


def tarjeta(clave, decadas, acomodo):
    anio = clave[0]
    decada = anio // 10 * 10
    color = COLORES[anio // 10 % 10]
    return (banderitas(decada, decadas, color) + rotulo(anio, color, 39, 25.8, 1.12, 'letter-spacing="0.6"')
            + franja_frase(*acomodo[clave]))


def incognita():
    borde = f'stroke="{NEGRO}" stroke-width="1.6" stroke-linejoin="round" paint-order="stroke"'
    return rotulo("?", AMARILLO, 44.9, 44, extra=borde) + franja("¿De qué año es?")


def regla(largo, x, y, giro=0):
    """Regla de `largo` mm desde (x, y). Con giro=-90 va hacia arriba, con las rayitas a la derecha."""
    d = "M0 0h%d" % largo + "".join(
        f"M{mm} 0v{2.5 if mm % 50 == 0 else 1.8 if mm % 10 == 0 else 1}" for mm in range(0, largo + 1, 5))
    return (f'<g transform="translate({x:.3f} {y:.3f}) rotate({giro})"><path d="{d}" fill="none" stroke="#000" '
            f'stroke-width="0.2"/>{texto(largo + 0.8, 2.4, 2.6, f"{largo} mm", "#000")}</g>')


def orillas(aviso):
    """Aviso y reglas de 50 mm en los márgenes, entre las marcas de corte y fuera de las tarjetas."""
    abajo = Y0 + FILAS * H + 2.6
    return (texto(X0 + 4, abajo + 2.4, 2.6, aviso, "#000") + regla(50, X0 + W + 2.5, abajo)
            + regla(50, X0 - 4.6, Y0 + 2 * H - 2.5, -90))


def prueba():
    """Regla de 100 mm e instrucciones, en la última fila de la hoja de prueba."""
    x, y = X0 + 5, Y0 + 3 * H + 13
    d = [f"M{x:.3f} {y:.3f}h100"]
    d += [f"M{x + mm:.3f} {y:.3f}v{4 if mm % 50 == 0 else 3 if mm % 10 == 0 else 1.5}" for mm in range(0, 101, 5)]
    partes = [f'<path d="{"".join(d)}" fill="none" stroke="#000" stroke-width="0.2"/>',
              texto(x, y - 1.5, 4, "0", "#000"), texto(x + 100, y - 1.5, 4, "100 mm", "#000", 'text-anchor="end"')]
    for salto, tam, linea in ((20, 8, "HOJA DE PRUEBA"),
                              (29, 5, "1. La regla de aquí debe medir 100 mm, y las de las orillas, 50 mm."),
                              (37, 5, "2. Si no miden eso, imprime al 100 %, sin ajustar a la página."),
                              (45, 5, "3. Las marcas de corte deben salir completas en los cuatro lados.")):
        partes.append(texto(x, y + salto, tam, linea, NEGRO))
    return "".join(partes)


def hoja(tarjetas, aviso, extra=""):
    abajo, derecha = Y0 + FILAS * H, X0 + COLUMNAS * W
    marcas = []
    for i in range(COLUMNAS + 1):
        x = X0 + i * W
        marcas += [f"M{x:.3f} {Y0 - 1:.3f}v-4", f"M{x:.3f} {abajo + 1:.3f}v4"]
    for i in range(FILAS + 1):
        y = Y0 + i * H
        marcas += [f"M{X0 - 1:.3f} {y:.3f}h-4", f"M{derecha + 1:.3f} {y:.3f}h4"]
    cuerpo = [f'<g transform="translate({X0 + i % COLUMNAS * W:.3f} {Y0 + i // COLUMNAS * H:.3f})">{t}</g>'
              for i, t in enumerate(tarjetas)]
    return (f'<svg viewBox="0 0 {HOJA_W} {HOJA_H}">{"".join(cuerpo)}'
            f'<path d="{"".join(marcas)}" stroke="#000" stroke-width="0.2"/>{orillas(aviso)}{extra}</svg>')


def chrome(temporal, pagina, *opciones):
    return subprocess.run([CHROME, "--headless=new", "--disable-gpu", "--no-first-run", "--disable-extensions",
                           "--disable-background-networking", f"--user-data-dir={temporal / 'perfil'}",
                           *opciones, pagina.as_uri()],
                          check=True, timeout=90, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL).stdout


def hacer_pdf(hojas, destino, temporal):
    pagina, pdf = temporal / "hojas.html", temporal / destino.name
    pagina.write_text(
        f"""<!doctype html><html lang="es"><meta charset="utf-8"><title>Hitazo: {destino.stem}</title><style>
@page {{ size: {HOJA_W}mm {HOJA_H}mm; margin: 0 }}
body {{ margin: 0 }}
@font-face {{ font-family: Hitazo; src: url("{FUENTE.as_uri()}") }}
svg {{ display: block; width: {HOJA_W}mm; height: {HOJA_H}mm; break-inside: avoid; font: 1px Hitazo }}
svg + svg {{ break-before: page }}
</style>{"".join(hojas)}</html>""", encoding="utf-8")
    chrome(temporal, pagina, "--disable-pdf-tagging", "--no-pdf-header-footer", f"--print-to-pdf={pdf}")
    datos = pdf.read_bytes()
    paginas = len(re.findall(rb"/Type\s*/Page\b", datos))
    fuentes = {f.decode() for f in re.findall(rb"/BaseFont\s*/(?:[A-Z]{6}\+)?([\w-]+)", datos)}
    if paginas != len(hojas) or fuentes != {FUENTE_PDF} or b"/FontFile" not in datos:
        sys.exit(f"{destino.name} salió mal: {paginas} páginas de {len(hojas)}, fuentes {fuentes or 'ninguna'}. No se guardó.")
    destino.write_bytes(datos)
    print(f"{destino}: {paginas} {'hoja' if paginas == 1 else 'hojas'}")


def main():
    p = argparse.ArgumentParser(description="Genera los PDF de las tarjetas de año.")
    p.add_argument("--carpeta", type=Path, default=RAIZ / "impresion",
                   help="dónde guardar los PDF (impresion/)")
    a = p.parse_args()
    if not Path(CHROME).exists():
        sys.exit("Falta Google Chrome en /Applications.")
    if not FUENTE.exists():
        sys.exit(f"Falta la letra: {FUENTE}")

    frases = leer_frases(INICIO, FIN)
    decadas = list(range(INICIO // 10 * 10, FIN + 1, 10))
    a.carpeta.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as carpeta:
        temporal = Path(carpeta)
        acomodo = acomodar(frases, temporal)
        tarjetas = [tarjeta(clave, decadas, acomodo) for clave in sorted(frases)]
        por_hoja = COLUMNAS * FILAS
        tarjetas += [incognita()] * INCOGNITAS
        tarjetas += [incognita()] * (-len(tarjetas) % por_hoja)
        total = len(tarjetas) // por_hoja
        hojas = [hoja(tarjetas[i * por_hoja:(i + 1) * por_hoja],
                      f"Imprimir a tamaño real, 100 % · Hoja {i + 1} de {total}") for i in range(total)]
        ejemplos = [tarjeta(clave, decadas, acomodo) for clave in PRUEBA if clave in frases]
        hacer_pdf(hojas, a.carpeta / "tarjetas.pdf", temporal)
        hacer_pdf([hoja(ejemplos + [incognita()], "Imprimir a tamaño real, 100 %", prueba())],
                  a.carpeta / "hoja-de-prueba.pdf", temporal)


if __name__ == "__main__":
    main()
