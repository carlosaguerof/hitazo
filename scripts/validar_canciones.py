#!/usr/bin/env python3
"""Valida una lista de canciones de Hitazo. Solo usa la biblioteca estándar.

Uso:
  python3 scripts/validar_canciones.py [data/catalogo.csv] [--cartas 400]
      [--excluir otra-lista.csv] [--anio-min 1960] [--anio-max 2026]
  python3 scripts/validar_canciones.py data/catalogo.csv --excluir otra-lista.csv --parecidos
      No valida: lista los títulos parecidos, para leerlos a mano.

Si junto al CSV está <csv>-fuentes.csv, también revisa de dónde salió cada dato, el idioma y los topes.

Termina con código 1 si hay errores. Los avisos no lo hacen fallar.
Las reglas de selección (géneros, dificultad, reparto) están en specs/canciones.md.
"""
import argparse
import csv
import difflib
import os
import re
import sys
import unicodedata
from collections import Counter, defaultdict

COLUMNAS = ["lista", "carta", "titulo", "artista", "anio", "spotify_url"]
# El mismo patrón que usa la app: acepta /intl-es/ y ?si=..., pero no álbumes ni playlists.
ENLACE = re.compile(
    r"^https://open\.spotify\.com/(?:intl-[a-z]{2}(?:-[a-z]{2})?/)?track/([A-Za-z0-9]{22})(?:[?#].*)?$"
)
NOTA_MAX = 60  # Letras de la nota que se lee en voz alta después de revelar.
IDIOMAS = {"español", "inglés"}
COLUMNAS_FUENTES = ["lista", "carta", "lote", "titulo", "idioma", "fuente_anio", "fuente_anio_2", "album", "estado",
                    "otro_anio", "cancion_distinta", "conector_id", "conector_titulo", "conector_artistas",
                    "conector_disco", "conector_segundos", "segundos_referencia", "fuente_duracion", "excepcion_enlace"]
# Topes para 1,000 canciones (specs/canciones.md).
TOTAL_POR_ARTISTA, TOTAL_POR_ANIO = 6, 25
LOTE_POR_ARTISTA, LOTE_POR_ANIO = 3, 8
DIFERENCIA_MAX = 5  # Segundos entre el enlace y la duración de referencia, que no viene de Spotify.
SIN_DURACION = "sin dato"  # Así se declara en «fuente_duracion» que no se encontró.
# Lo que hace dudar de la grabación, sin acentos. Marca de más a propósito: cada caso se lee y se justifica.
OTRA_VERSION = re.compile(
    r"\b(en vivo|vivo|live|unplugged|acustic[ao]s?|acoustic|sinfonic[ao]|symphonic|duetos?|duets?|karaoke|tribut[eo]|"
    r"homenaje|cover|remix|demo|regrabad[ao]s?|regrabacion(?:es)?|re-?record(?:ed|ing)|nuevas? version(?:es)?|"
    r"\w+['’´]s version|version (?:19|20)\d\d|en directo|extended|desenchufad[ao]s?)\b"
)
OTRO_DISCO = re.compile(
    OTRA_VERSION.pattern + r"|\b(concierto|concert|primera fila|aniversario|anniversary|\d+ (?:anos|years)|exitos?|exitazos|"
    r"hits?|best|mejor(?:es)?|greatest|coleccion|collection|complet[ao]s?|complete|antologia|anthology|esencial(?:es)?|"
    r"essentials?|definitiv[ao]|definitive|platin[oa]|platinum|oro|gold|diamante|originales|autentic[ao]s|recuerdos?|"
    r"clasic[ao]s|classics?|oldies|grandes|favorit[ao]s|cumbres|historia|serie|series|vol(?:umen|ume)?|vari[ao]s|various|"
    r"soundtrack|banda sonora|motion picture|sencillos|singles|\d0.?s|100|super lujo|para siempre)\b"
)
SUFIJO = re.compile(
    r"\s+-\s+.*\b(remaster\w*|remasterizad\w*|version|version original|edit|mix|remix|live|vivo|"
    r"mono|stereo|soundtrack|from|theme|single|album)\b.*$"
)


def sin_acentos(texto):
    texto = unicodedata.normalize("NFKD", texto.casefold())
    return "".join(c for c in texto if not unicodedata.combining(c))


def normalizar(texto):
    """Quita acentos, mayúsculas, paréntesis, «feat.», «remaster» y signos."""
    texto = sin_acentos(texto)
    sin_parentesis = re.sub(r"\([^)]*\)|\[[^\]]*\]", " ", texto)
    if re.search(r"\w", sin_parentesis):
        texto = sin_parentesis
    texto = SUFIJO.sub("", texto)
    texto = re.sub(r"\b(feat|ft|featuring)\b.*$", "", texto)
    texto = re.sub(r"['’`´]", "", texto).replace("&", " and ")
    texto = re.sub(r"\b(?:part|parte)\b", "pt", texto)
    return " ".join(re.sub(r"[\W_]+", " ", texto).split())


def sin_articulo(titulo):
    """El título normalizado, sin el artículo inicial: «El matador» y «Matador» son la misma."""
    return re.sub(r"^(the|an?|el|la|los|las|una?) (?=\w)", "", normalizar(titulo))


ARTICULOS = {"the", "a", "an", "el", "la", "los", "las", "un", "una", "unos", "unas"}


def claves(titulo):
    """Con qué se busca una canción repetida: sin artículos, espacios, signos, acentos ni paréntesis.

    «The Loco-Motion» y «The Locomotion» son la misma. Son varias claves cuando hay paréntesis: el título
    sin ellos, con ellos, y lo que va adentro.
    """
    dentro = re.findall(r"[(\[]([^)\]]*)[)\]]", titulo)
    salida = set()
    for texto in [titulo, re.sub(r"[()\[\]]", " ", titulo)] + dentro:
        palabras = normalizar(texto).split()
        salida.add("".join([p for p in palabras if p not in ARTICULOS] or palabras))
    return salida - {""}


def partes(titulo):
    """El título sin paréntesis, y cada paréntesis aparte: «Aserejé (The Ketchup Song)» son dos."""
    dentro = re.findall(r"[(\[]([^)\]]*)[)\]]", titulo)
    completo = re.sub(r"[()\[\]]", " ", re.split(r"\s+-\s+", titulo)[0])
    return {sin_articulo(x) for x in [titulo, completo] + dentro} - {""}


def artistas(texto):
    """Conjunto de artistas de un campo como «Shakira; Wyclef Jean»."""
    partes = re.split(r";|,|&|\s+(?:feat|ft|featuring|con|with|x|y|and)\b\.?\s+", sin_acentos(texto))
    nombres = {re.sub(r"^(the|los|las|la|el) ", "", normalizar(p)) for p in partes + [texto]}
    return {n for n in nombres if n}


def nombres_exactos(texto):
    """Los artistas de un campo separado con «;», sin acentos, mayúsculas ni artículo inicial."""
    return {re.sub(r"^(the|los|las|la|el) ", "", normalizar(a)) for a in texto.split(";") if a.strip()}


def revisar_enlace(fila, f):
    """Compara lo que dijo el conector de Spotify con la carta. Regresa los errores, sin el lugar.

    Una excepción se escribe en «excepcion_enlace» con su tipo y su motivo, por ejemplo
    «disco: recopilación; dura 3:15, como el sencillo de 1960». Si hay varias, se separan con « | ».
    """
    motivos = {}
    for parte in f.get("excepcion_enlace", "").split(" | "):
        tipo, _, motivo = parte.partition(":")
        motivos[tipo.strip()] = motivo.strip()
    errores = [f"excepción sin motivo: «{t}»" for t, m in motivos.items() if t and len(m) < 10]
    raros = set(motivos) - {"", "artistas", "disco", "version", "titulo", "duracion", "oculta"}
    if raros:
        errores.append(f"excepción desconocida: {', '.join(sorted(raros))}")
    referencia, fuente = f.get("segundos_referencia", ""), f.get("fuente_duracion", "")
    if not referencia and fuente != SIN_DURACION:
        errores.append(f"falta la duración de referencia, o «{SIN_DURACION}» en «fuente_duracion»")
    elif referencia and (not re.fullmatch(r"[1-9][0-9]*", referencia) or not re.match(r"https?://", fuente)
                         or "spotify.com" in fuente):
        errores.append("duración de referencia inválida: van los segundos y la liga de una fuente que no sea Spotify")
    if not f.get("conector_artistas"):
        if not motivos.get("oculta"):
            errores.append("enlace sin comparar: faltan los datos del conector, o la excepción «oculta»")
        return errores
    if f.get("conector_id") != id_spotify(fila.get("spotify_url", "")):
        errores.append("los datos del conector son de otro enlace")
    if nombres_exactos(f["conector_artistas"]) != nombres_exactos(fila.get("artista", "")) and "artistas" not in motivos:
        errores.append(f"otros artistas en el enlace: «{f['conector_artistas']}»; la carta dice «{fila.get('artista')}»")
    if not partes(fila.get("titulo", "")) & partes(f.get("conector_titulo", "")) and "titulo" not in motivos:
        errores.append(f"otro título en el enlace: «{f.get('conector_titulo')}»; la carta dice «{fila.get('titulo')}»")
    if OTRA_VERSION.search(sin_acentos(f.get("conector_titulo", ""))) and "version" not in motivos:
        errores.append(f"el enlace parece otra versión: «{f['conector_titulo']}»")
    if not f.get("conector_disco") or not re.fullmatch(r"[1-9][0-9]*", f.get("conector_segundos", "")):
        errores.append("enlace sin comparar: falta el disco o la duración que da el conector")
        return errores
    if (re.fullmatch(r"[1-9][0-9]*", referencia) and "duracion" not in motivos
            and abs(int(f["conector_segundos"]) - int(referencia)) > DIFERENCIA_MAX):
        errores.append(f"otra duración en el enlace: {f['conector_segundos']} segundos, y {referencia} en la referencia")
    if OTRO_DISCO.search(sin_acentos(f["conector_disco"])) and "disco" not in motivos:
        errores.append(f"disco dudoso en el enlace: «{f['conector_disco']}»")
    return errores


def id_spotify(url):
    m = ENLACE.match((url or "").strip())
    return m.group(1) if m else None


def familia(liga):
    """De qué familia es una fuente del año, o None si no cuenta para el año."""
    liga = (liga or "").strip().lower()
    if not re.match(r"https?://", liga):
        return None
    if re.search(r"number[-_]one|n%c3%bameros?_uno|números?_uno", liga):
        return None  # Las listas de números uno respaldan que se oyó, no el año.
    sitio = re.split(r"[/?#]", liga.split("://", 1)[1])[0]
    if re.search(r"(^|\.)(wikipedia|wikidata)\.org$", sitio):
        return "Wikipedia"
    if re.search(r"(^|\.)musicbrainz\.org$", sitio):
        return "MusicBrainz"
    if re.search(r"(^|\.)(itunes|music)\.apple\.com$", sitio):
        return None  # iTunes salió del proyecto: sus fechas fallan.
    return "Discogs, prensa o sitio oficial"


def leer(ruta):
    with open(ruta, encoding="utf-8-sig", newline="") as f:
        lector, filas = csv.DictReader(f), []
        for fila in lector:
            if None in fila:
                sys.exit(f"{ruta}, renglón {lector.line_num}: trae texto de más; si hay una coma, el texto va entre comillas")
            filas.append({k: (v or "").strip() for k, v in fila.items()})
        return [c.strip() for c in lector.fieldnames or []], filas


def validar(filas, cartas=None, anio_min=1960, anio_max=2026, excluir=None, distintas=()):
    """Regresa (errores, avisos). Cada uno es una lista de textos.

    `distintas`: cartas (lista, carta) declaradas como otra canción que se llama igual que una excluida.
    """
    errores, avisos = [], []
    por_carta = defaultdict(list)  # (lista, número) -> renglones
    por_id = defaultdict(list)
    por_titulo = defaultdict(list)  # (lista, clave del título) -> cartas
    listas = {}
    for n, fila in enumerate(filas, start=2):
        lista, carta = fila.get("lista", ""), fila.get("carta", "")
        donde = f"renglón {n} (lista «{lista}», carta {carta or '?'})"
        for campo in COLUMNAS:
            if not fila.get(campo):
                errores.append(f"campo vacío: {donde}, falta «{campo}»")
        listas.setdefault(lista, set())
        if re.fullmatch(r"[0-9]+", carta) and int(carta) >= 1:
            listas[lista].add(int(carta))
            por_carta[(lista, int(carta))].append(n)
        elif carta:
            errores.append(f"carta inválida: {donde}, debe ser un entero desde 1")
        anio = fila.get("anio", "")
        if anio:
            if not re.fullmatch(r"[0-9]{4}", anio):
                errores.append(f"año inválido: {donde}, «{anio}» no tiene 4 dígitos")
            elif not anio_min <= int(anio) <= anio_max:
                errores.append(f"año fuera de rango: {donde}, {anio} no está entre {anio_min} y {anio_max}")
        if len(fila.get("nota", "")) > NOTA_MAX:
            errores.append(f"nota larga: {donde}, tiene {len(fila['nota'])} letras y el máximo es {NOTA_MAX}")
        url = fila.get("spotify_url", "")
        ident = id_spotify(url)
        if url and not ident:
            errores.append(f"enlace inválido: {donde}, «{url}» no es una canción de Spotify")
        if ident:
            por_id[(lista, ident)].append(carta)
        if fila.get("artista"):
            for clave in claves(fila.get("titulo", "")):
                por_titulo[(lista, clave)].append((carta, fila["titulo"], artistas(fila["artista"])))

    for (lista, carta), renglones in sorted(por_carta.items()):
        if len(renglones) > 1:
            errores.append(f"carta repetida: lista «{lista}», carta {carta}, renglones {renglones}")
    for lista, vistas in sorted(listas.items()):
        ultima = cartas or max(vistas, default=0)
        faltan = sorted(set(range(1, ultima + 1)) - vistas)
        if faltan:
            errores.append(f"cartas faltantes: lista «{lista}», {', '.join(map(str, faltan))}")
        sobran = sorted(c for c in vistas if c > ultima)
        if sobran:
            errores.append(f"cartas de más: lista «{lista}», {', '.join(map(str, sobran))}")
    for (lista, ident), quienes in sorted(por_id.items()):
        if len(quienes) > 1:
            errores.append(f"ID de Spotify repetido: lista «{lista}», cartas {', '.join(quienes)} ({ident})")
    repetidas = set()
    for (lista, _), quienes in sorted(por_titulo.items()):
        for i, (carta_a, titulo_a, art_a) in enumerate(quienes):
            for carta_b, titulo_b, art_b in quienes[i + 1:]:
                if art_a & art_b and (lista, carta_a, carta_b) not in repetidas:
                    repetidas.add((lista, carta_a, carta_b))
                    errores.append(f"canción repetida: lista «{lista}», cartas {carta_a} y {carta_b} "
                                   f"(«{titulo_a}» y «{titulo_b}»)")

    if excluir:
        ids = {id_spotify(e.get("spotify_url", "")) for e in excluir} - {None}
        titulos = defaultdict(list)
        for e in excluir:
            for clave in claves(e.get("titulo", "")):
                titulos[clave].append(e.get("artista", ""))
        for fila in filas:
            donde = f"lista «{fila.get('lista')}», carta {fila.get('carta')}, «{fila.get('titulo')}»"
            otros = sorted({o for clave in claves(fila.get("titulo", "")) for o in titulos.get(clave, [])})
            if id_spotify(fila.get("spotify_url", "")) in ids:
                errores.append(f"canción excluida: {donde}, mismo ID de Spotify")
            elif any(artistas(o) & artistas(fila.get("artista", "")) for o in otros):
                errores.append(f"canción excluida: {donde}, mismo título y artista")
            elif otros and (fila.get("lista", ""), fila.get("carta", "")) not in distintas:
                errores.append(f"posible versión de una excluida: {donde}, el mismo título con otro artista "
                               f"({' / '.join(otros)}). Si es otra canción, pon «sí» en «cancion_distinta»")
    return errores, avisos


def se_parecen(claves_a, claves_b, mismo_artista=False):
    """Si dos títulos (sus `claves`) se parecen tanto que alguien debe leerlos. Marca de más a propósito."""
    corte = 0.6 if mismo_artista else 0.8
    for a in claves_a:
        for b in claves_b:
            corto, largo = sorted((a, b), key=len)
            if len(corto) >= 5 and corto in largo:
                return True
            if 2 * len(corto) < corte * (len(corto) + len(largo)):
                continue  # Con esa diferencia de largo ya no alcanza.
            comparador = difflib.SequenceMatcher(None, a, b, autojunk=False)
            if comparador.quick_ratio() >= corte and comparador.ratio() >= corte:
                return True
    return False


def parecidos(filas, excluir=()):
    """Pares de títulos parecidos o iguales, con cualquier artista: contra la lista excluida y dentro de la lista.

    Cada par es (fila, la otra, si comparten artista).
    """
    def leidas(lista):
        return [(f, claves(f.get("titulo", "")), artistas(f.get("artista", ""))) for f in lista]

    def pares(una, otras):
        return [(una[0], o[0], bool(una[2] & o[2])) for o in otras if se_parecen(una[1], o[1], bool(una[2] & o[2]))]

    propias, ajenas = leidas(filas), leidas(excluir)
    return ([p for f in propias for p in pares(f, ajenas)],
            [p for i, f in enumerate(propias) for p in pares(f, propias[i + 1:])])


def imprimir_parecidos(filas, excluir):
    dicho = lambda f: f"«{f.get('titulo')}», {f.get('artista')}"  # noqa: E731
    contra, dentro = parecidos(filas, excluir or [])
    for nombre, lista in (("Contra la lista excluida", contra), ("Dentro de la lista", dentro)):
        print(f"{nombre}: {len(lista)}")
        for a, b, mismo in lista:
            otra = f"carta {b['carta']} " if b.get("carta") and nombre.startswith("Dentro") else ""
            print(f"  carta {a.get('carta')} {dicho(a)}  ~  {otra}{dicho(b)}{'  (MISMO ARTISTA)' if mismo else ''}")


def validar_fuentes(filas, fuentes):
    """Regresa los errores entre las cartas y el archivo que dice de dónde salió cada dato."""
    errores = []
    llave = lambda f: (f.get("lista", ""), f.get("carta", ""))  # noqa: E731
    datos = {}
    for f in fuentes:
        if llave(f) in datos:
            errores.append(f"los dos CSV no coinciden: la carta {f.get('carta')} está repetida en las fuentes")
        datos[llave(f)] = f
    cartas = {llave(f) for f in filas}
    for lista, carta in sorted(set(datos) - cartas):
        errores.append(f"los dos CSV no coinciden: la carta {carta} de «{lista}» solo está en las fuentes")
    totales, lotes = Counter(), Counter()
    for fila in filas:
        donde = f"lista «{fila.get('lista')}», carta {fila.get('carta')}, «{fila.get('titulo')}»"
        f = datos.get(llave(fila))
        if f is None:
            errores.append(f"los dos CSV no coinciden: {donde} no está en las fuentes")
            continue
        if f.get("titulo") != fila.get("titulo"):
            errores.append(f"los dos CSV no coinciden: {donde} se llama «{f.get('titulo')}» en las fuentes")
        if f.get("estado") != "verificada":
            errores.append(f"canción sin verificar: {donde}, estado «{f.get('estado')}»")
        if f.get("album") in ("", "no confirmado"):
            errores.append(f"enlace sin confirmar: {donde}")
        if len({familia(f.get("fuente_anio")), familia(f.get("fuente_anio_2"))} - {None}) < 2:
            errores.append(f"faltan fuentes: {donde}, el año necesita dos familias distintas")
        if f.get("idioma") not in IDIOMAS:
            errores.append(f"idioma fuera: {donde}, «{f.get('idioma')}» no es español ni inglés")
        otro = f.get("otro_anio", "")
        if otro != "no" and not re.fullmatch(r"[0-9]{4}", otro):
            errores.append(f"año sin comparar: {donde}, «otro_anio» debe ser «no» o el otro año que da una fuente")
        elif otro == fila.get("anio"):
            errores.append(f"año sin comparar: {donde}, «otro_anio» es igual al año de la carta")
        elif otro != "no" and not fila.get("nota"):
            errores.append(f"falta la nota: {donde}, una fuente da {otro} y la carta dice {fila.get('anio')}")
        if f.get("cancion_distinta") not in ("", "sí"):
            errores.append(f"canción distinta: {donde}, «cancion_distinta» solo puede ser «sí» o quedar vacía")
        errores += [f"{e} ({donde})" for e in revisar_enlace(fila, f)]
        if not f.get("lote"):
            errores.append(f"falta el lote: {donde}")
        # Todos los artistas del campo cuentan, también los invitados.
        nombres = {normalizar(a): a.strip() for a in fila.get("artista", "").split(";") if a.strip()}
        for que in [("artista", n) for n in nombres] + [("año", fila.get("anio", ""))]:
            totales[(fila.get("lista"), *que)] += 1
            lotes[(fila.get("lista"), f.get("lote"), *que)] += 1
    for (lista, que, quien), n in sorted(totales.items()):
        tope = TOTAL_POR_ARTISTA if que == "artista" else TOTAL_POR_ANIO
        if n > tope:
            errores.append(f"tope rebasado: lista «{lista}», {que} {quien} tiene {n} y el máximo es {tope}")
    for (lista, lote, que, quien), n in sorted(lotes.items()):
        tope = LOTE_POR_ARTISTA if que == "artista" else LOTE_POR_ANIO
        if n > tope:
            errores.append(f"tope rebasado: lista «{lista}», lote {lote}, {que} {quien} tiene {n} y el máximo es {tope}")
    return errores


def resumen(filas, fuentes=None):
    """Conteo por década y, si hay archivo de fuentes, por idioma."""
    idioma = {(f.get("lista") or "", f.get("carta", "")): f.get("idioma", "") for f in fuentes or []}
    tabla, idiomas = defaultdict(Counter), Counter()
    for fila in filas:
        anio = fila.get("anio", "")
        decada = f"{anio[:3]}0s" if re.fullmatch(r"[0-9]{4}", anio) else "sin año"
        carta = fila.get("carta", "")
        lengua = idioma.get((fila.get("lista", ""), carta)) or idioma.get(("", carta)) or "sin idioma"
        tabla[decada][lengua] += 1
        idiomas[lengua] += 1
    lenguas = [l for l, _ in idiomas.most_common()]
    lineas = ["década    total  " + "  ".join(f"{l:>10}" for l in lenguas)]
    for decada in sorted(tabla):
        c = tabla[decada]
        lineas.append(f"{decada:<8} {sum(c.values()):>6}  " + "  ".join(f"{c[l]:>10}" for l in lenguas))
    lineas.append(f"{'total':<8} {len(filas):>6}  " + "  ".join(f"{idiomas[l]:>10}" for l in lenguas))
    return "\n".join(lineas)


def main(argv=None):
    p = argparse.ArgumentParser(description="Valida una lista de canciones de Hitazo.")
    p.add_argument("csv", nargs="?", default="data/catalogo.csv")
    p.add_argument("--cartas", type=int, help="cuántas cartas debe tener cada lista (si no se da, hasta la más alta)")
    p.add_argument("--excluir", help="CSV con canciones que no deben estar (titulo, artista, anio, spotify_url)")
    p.add_argument("--anio-min", type=int, default=1960)
    p.add_argument("--anio-max", type=int, default=2026)
    p.add_argument("--parecidos", action="store_true", help="solo lista los títulos parecidos, para leerlos a mano")
    p.add_argument("--fuentes", help="CSV con el origen de cada dato (si no se da, <csv>-fuentes.csv si existe)")
    a = p.parse_args(argv)
    try:
        columnas, filas = leer(a.csv)
        excluir = None
        if a.excluir:
            col_exc, excluir = leer(a.excluir)
            if not {"titulo", "artista", "spotify_url"} <= set(col_exc) or not excluir:
                print(f"ERROR  {a.excluir} está vacío o no trae titulo, artista y spotify_url")
                return 1
        ruta_fuentes = a.fuentes or re.sub(r"\.csv$", "", a.csv) + "-fuentes.csv"
        col_fuentes, fuentes = leer(ruta_fuentes) if a.fuentes or os.path.exists(ruta_fuentes) else ([], None)
    except (OSError, UnicodeDecodeError) as e:
        print(f"ERROR  no se pudo leer: {e}")
        return 1
    faltan = [c for c in COLUMNAS if c not in columnas]
    if faltan or not filas:
        print("ERROR  " + (f"faltan columnas: {', '.join(faltan)}" if faltan else "el archivo no tiene canciones"))
        return 1
    if a.parecidos:
        imprimir_parecidos(filas, excluir)
        return 0
    distintas = {(f.get("lista", ""), f.get("carta", "")) for f in fuentes or [] if f.get("cancion_distinta") == "sí"}
    errores, avisos = validar(filas, a.cartas, a.anio_min, a.anio_max, excluir, distintas)
    if "nota" in columnas and columnas[-1] != "nota":
        errores.append("la columna «nota» va al final")
    if fuentes is None:
        avisos.append(f"no está {ruta_fuentes}: no se revisaron fuentes, idioma ni topes")
    elif set(COLUMNAS_FUENTES) - set(col_fuentes):
        errores.append(f"a {ruta_fuentes} le faltan columnas: "
                       + ", ".join(c for c in COLUMNAS_FUENTES if c not in col_fuentes))
    else:
        errores += validar_fuentes(filas, fuentes)
    for e in errores:
        print("ERROR  " + e)
    for v in avisos:
        print("AVISO  " + v)
    print(("\n" if errores or avisos else "") + resumen(filas, fuentes))
    if excluir is not None:
        print(f"\nComparada con {len(excluir)} canciones excluidas.")
    print(f"\n{len(filas)} canciones, {len(errores)} errores, {len(avisos)} avisos.")
    return 1 if errores else 0


if __name__ == "__main__":
    sys.exit(main())
