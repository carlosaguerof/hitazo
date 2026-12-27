#!/usr/bin/env python3
"""Consulta fuentes para el año y el enlace de una lista de canciones. Solo biblioteca estándar.

  python3 scripts/fuentes.py buscar candidatas.csv --carpeta /tmp/algo
      candidatas.csv necesita las columnas titulo y artista. Pregunta a la vez a Wikidata y
      Wikipedia, y a MusicBrainz, cada una a su ritmo, y deja resumen.csv en la carpeta.
      Si se interrumpe, al repetir el comando sigue donde se quedó.
  python3 scripts/fuentes.py enlaces data/catalogo.csv
      Comprueba cada enlace con oEmbed de Spotify y compara el título. Código 1 si algo falla.

No decide el año: junta lo que dice cada fuente. Cómo elegirlo está en specs/canciones.md.
"""
import argparse
import csv
import json
import os
import re
import sys
import threading
import time
import urllib.error
import urllib.parse
import urllib.request

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from validar_canciones import id_spotify, leer, normalizar, partes  # noqa: E402

AGENTE = "catalogo-musical/0.2"  # Genérico: no lleva el nombre del proyecto.
# No son la grabación de estudio original.
OTRA_VERSION = re.compile(
    r"\b(live|en vivo|vivo|directo|karaoke|remix|cover|tribut\w*|homenaje|instrumental|ac[oó]?ustic\w*|"
    r"acústic\w*|concert|concierto|demo|sinf[oó]nic\w*)\b", re.I)


class Servicio:
    """Un sitio con su pausa entre consultas. Si pide esperar (429 o 503), espera lo que diga."""

    def __init__(self, nombre, pausa, intentos=8):
        self.nombre, self.pausa, self.intentos, self.ultima = nombre, pausa, intentos, 0.0

    def json(self, url, datos=None):
        """Regresa el JSON, o {"_error": …}. Con `datos`, los manda por POST."""
        cuerpo = urllib.parse.urlencode(datos).encode() if datos else None
        for _ in range(self.intentos):
            time.sleep(max(0.0, self.pausa - (time.time() - self.ultima)))
            self.ultima = time.time()
            try:
                pedido = urllib.request.Request(url, cuerpo, {"User-Agent": AGENTE, "Accept": "application/json"})
                with urllib.request.urlopen(pedido, timeout=70) as r:
                    respuesta = json.load(r)
                if isinstance(respuesta, dict) and "error" in respuesta and "query" not in respuesta:
                    time.sleep(10)  # Wikipedia avisa así cuando va retrasada (maxlag).
                    continue
                return respuesta
            except urllib.error.HTTPError as e:
                if e.code not in (429, 500, 502, 503, 504):
                    return {"_error": e.code}
                espera = e.headers.get("Retry-After") or ""
                time.sleep(int(espera) + 1 if espera.isdigit() else 20)
            except (OSError, ValueError):
                time.sleep(8)
        print(f"{self.nombre}: sin respuesta tras {self.intentos} intentos", file=sys.stderr, flush=True)
        return {"_error": "sin respuesta"}


def mismo_artista(a, b):
    a, b = (re.sub(r"^(the|los|las|la|el) ", "", normalizar(x)) for x in (a, b))
    return bool(a and b) and (a in b or b in a)


def clave(c):
    return f"{c['titulo']}|{c['artista']}"


class Cache(dict):
    """Resultados de una fuente, guardados en disco para poder retomar."""

    def __init__(self, ruta):
        super().__init__()
        self.ruta = ruta
        if os.path.exists(ruta):
            with open(ruta, encoding="utf-8") as f:
                self.update(json.load(f))

    def guardar(self):
        with open(self.ruta + ".tmp", "w", encoding="utf-8") as f:
            json.dump(self, f, ensure_ascii=False)
        os.replace(self.ruta + ".tmp", self.ruta)


# --- Wikidata y Wikipedia ---------------------------------------------------------------------

def variantes(titulo):
    v = {titulo, titulo.replace("'", "’"), titulo.split(" (")[0], titulo.lower().capitalize(),
         titulo.title(), titulo.strip("¡!¿?")}
    return {x for x in v if x}


def fecha_de_ficha(texto):
    """La fecha de lanzamiento de la ficha (infobox) de un artículo, sin limpiar del todo."""
    m = re.search(r"\|\s*(?:released|lanzamiento|publicaci[oó]n|publicado|fecha)\s*=\s*(.*?)(?=\n\s*\||\n\}\})",
                  texto, re.S | re.I)
    if not m:
        return ""
    limpio = re.sub(r"<ref.*?(</ref>|/>)|<!--.*?-->", "", m.group(1), flags=re.S)
    return re.sub(r"\s+", " ", re.sub(r"[\[\]{}]", "", limpio))[:90]


def album_de_ficha(texto):
    m = re.search(r"\|\s*(?:album|álbum)\s*=\s*[^\n]*?\[\[([^\]|#]+)", texto, re.I)
    return m.group(1).strip() if m else None


def articulos(servicio, idioma, titulos):
    """Texto de varios artículos, por título pedido (sigue las redirecciones)."""
    salida, titulos = {}, sorted(set(titulos))
    for i in range(0, len(titulos), 20):
        datos = servicio.json(f"https://{idioma}.wikipedia.org/w/api.php?" + urllib.parse.urlencode(dict(
            action="query", prop="revisions", rvprop="content", rvslots="main", redirects=1, maxlag=5,
            titles="|".join(titulos[i:i + 20]), format="json", formatversion=2))).get("query", {})
        origen = {}
        for x in datos.get("normalized", []) + datos.get("redirects", []):
            origen.setdefault(x["to"], []).append(x["from"])
        for p in datos.get("pages", []):
            if "revisions" not in p:
                continue
            pendientes = [p["title"]]
            while pendientes:
                t = pendientes.pop()
                if t not in salida:
                    salida[t] = p["revisions"][0]["slots"]["main"]["content"]
                    pendientes += origen.get(t, [])
    return salida


def wikidata(canciones, cache):
    sparql, wiki = Servicio("Wikidata", 1.5), Servicio("Wikipedia", 5)
    nuevas = [c for c in canciones if clave(c) not in cache]
    for i in range(0, len(nuevas), 25):
        lote = nuevas[i:i + 25]
        valores = " ".join(json.dumps(v, ensure_ascii=False) + "@" + l
                           for c in lote for v in sorted(variantes(c["titulo"])) for l in ("en", "es", "mul"))
        datos = sparql.json("https://query.wikidata.org/sparql", dict(format="json", query=(
            "SELECT ?t ?i ?a ?sp ?d ?en ?es WHERE { VALUES ?t { " + valores + " } ?i rdfs:label ?t ; wdt:P175 ?p . "
            '?p rdfs:label ?a . FILTER(LANG(?a) IN ("en","es","mul")) OPTIONAL{?i wdt:P2207 ?sp} '
            "OPTIONAL{?i wdt:P577 ?d} OPTIONAL{?en schema:about ?i; schema:isPartOf <https://en.wikipedia.org/>} "
            "OPTIONAL{?es schema:about ?i; schema:isPartOf <https://es.wikipedia.org/>} }")))
        if "_error" in datos:
            continue
        filas = [{k: v["value"] for k, v in b.items()} for b in datos["results"]["bindings"]]
        textos, ligas = {}, {}
        for c in lote:
            suyas = [f for f in filas if normalizar(f["t"]) == normalizar(c["titulo"])
                     and mismo_artista(c["artista"], f["a"])]
            ligas[clave(c)] = (suyas, {l: next((f[l] for f in suyas if l in f), None) for l in ("en", "es")})
        nombre = lambda url: urllib.parse.unquote(url.split("/wiki/")[1]).replace("_", " ")  # noqa: E731
        for l in ("en", "es"):
            pedidos = [nombre(x[1][l]) for x in ligas.values() if x[1][l]]
            textos[l] = articulos(wiki, l, pedidos) if pedidos else {}
            albumes = {album_de_ficha(t) for t in textos[l].values()} - {None}
            textos[l + "_album"] = articulos(wiki, l, albumes) if albumes else {}
        for k, (suyas, urls) in ligas.items():
            r = dict(items=sorted({(f["i"].split("/")[-1], f.get("d", "")[:10]) for f in suyas}),
                     spotify=sorted({f["sp"] for f in suyas if "sp" in f}))
            for l in ("en", "es"):
                texto = textos[l].get(nombre(urls[l]), "") if urls[l] else ""
                album = album_de_ficha(texto) if texto else None
                r[l] = dict(url=urls[l], fecha=fecha_de_ficha(texto), album=album,
                            fecha_album=fecha_de_ficha(textos[l + "_album"].get(album, "")) if album else "")
            cache[k] = r
        cache.guardar()


# --- MusicBrainz ------------------------------------------------------------------------------

def ediciones(datos, cancion):
    """De la respuesta de MusicBrainz, las ediciones de esa canción, de la más antigua a la más nueva.

    Cada una: [fecha, liga de la grabación, disco, tipo, país, duración en segundos]. El tipo dice si es
    recopilatorio o en vivo; esas no dan el año. Sirve también para comparar la duración del enlace.
    """
    salida = []
    for r in datos.get("recordings", []):
        credito = " ".join(a["name"] + " " + a["artist"]["name"] for a in r.get("artist-credit", []))
        if (normalizar(r["title"]) != normalizar(cancion["titulo"])
                or not mismo_artista(re.split(";", cancion["artista"])[0], credito)
                or OTRA_VERSION.search(r["title"] + " " + (r.get("disambiguation") or ""))):
            continue
        for e in r.get("releases") or []:
            grupo = e.get("release-group") or {}
            tipo = " ".join([grupo.get("primary-type") or "?"] + (grupo.get("secondary-types") or []))
            if e.get("status") not in (None, "Official"):
                tipo += " " + e["status"]
            pistas = [t for m in e.get("media", []) for t in m.get("track", [])]
            largo = next((t["length"] for t in pistas if t.get("length")), None) or r.get("length") or 0
            if e.get("date"):
                salida.append([e["date"], f"https://musicbrainz.org/recording/{r['id']}", e.get("title", ""),
                               tipo, e.get("country") or "", round(largo / 1000)])
    return sorted(salida)


def es_original(edicion):
    return not re.search(r"Compilation|Live|Remix|Bootleg|Promotion|Pseudo|DJ-mix|Demo|Withdrawn|Cancelled", edicion[3])


def musicbrainz(canciones, cache):
    """Pregunta por varias canciones a la vez, para cargar menos al servicio, que suele estar saturado.

    Si el CSV trae la columna `hasta`, solo pide ediciones hasta ese año: basta para confirmar el original.
    """
    s = Servicio("MusicBrainz", 2, intentos=200)  # Pide máximo una consulta por segundo.

    def frase(texto):
        return '"' + re.sub(r'(["\\])', r"\\\1", texto) + '"'

    def consulta(c):
        titulo = c["titulo"] if c["titulo"].startswith("(") else c["titulo"].split(" (")[0]
        artista = re.split(r";| y (?:su|sus|los) ", c["artista"])[0].strip()
        fecha = f" AND date:[1900 TO {c['hasta']}]" if c.get("hasta") else ""
        return f"(recording:{frase(titulo)} AND artist:{frase(artista)}{fecha})"

    lotes = [[c for c in canciones if clave(c) not in cache]]
    lotes = [lotes[0][i:i + 6] for i in range(0, len(lotes[0]), 6)]
    while lotes:
        lote = lotes.pop(0)
        datos = s.json("https://musicbrainz.org/ws/2/recording?" + urllib.parse.urlencode(dict(
            query=" OR ".join(map(consulta, lote)), fmt="json", limit=100)))
        if "_error" in datos:
            continue
        if datos.get("count", 0) > 100 and len(lote) > 1:  # No cupieron todas: por mitades.
            medio = len(lote) // 2
            lotes[:0] = [lote[:medio], lote[medio:]]
            continue
        for c in lote:
            cache[clave(c)] = ediciones(datos, c)
        cache.guardar()


def buscar(ruta, carpeta):
    canciones = leer(ruta)[1]
    os.makedirs(carpeta, exist_ok=True)
    fuentes = {f.__name__: (f, Cache(os.path.join(carpeta, f.__name__ + ".json"))) for f in (wikidata, musicbrainz)}
    hilos = [threading.Thread(target=f, args=(canciones, cache)) for f, cache in fuentes.values()]
    for h in hilos:
        h.start()
    for h in hilos:
        h.join()
    destino = os.path.join(carpeta, "resumen.csv")
    with open(destino, "w", encoding="utf-8", newline="") as f:
        w = csv.writer(f)
        w.writerow(["titulo", "artista", "ids_spotify_wikidata", "wikidata", "wikipedia_en", "url_en", "album_en",
                    "wikipedia_es", "url_es", "album_es", "musicbrainz", "disco_musicbrainz", "url_musicbrainz"])
        for c in canciones:
            wd, mb = (fuentes[n][1].get(clave(c)) for n in ("wikidata", "musicbrainz"))
            en, es = (wd or {}).get("en") or {}, (wd or {}).get("es") or {}
            primera = next((e for e in mb or [] if es_original(e)), ["", "", ""])
            w.writerow([c["titulo"], c["artista"], " ".join((wd or {}).get("spotify", [])),
                        " ".join(f"{i}:{d}" for i, d in (wd or {}).get("items", [])),
                        en.get("fecha"), en.get("url"), f"{en.get('album') or ''} {en.get('fecha_album') or ''}".strip(),
                        es.get("fecha"), es.get("url"), f"{es.get('album') or ''} {es.get('fecha_album') or ''}".strip(),
                        primera[0], primera[2], primera[1]])
    faltan = {n: sum(clave(c) not in cache for c in canciones) for n, (_, cache) in fuentes.items()}
    print(f"{len(canciones)} canciones en {destino}. Sin respuesta: "
          + ", ".join(f"{n} {k}" for n, k in faltan.items()))
    return 1 if any(faltan.values()) else 0


# --- Enlaces ----------------------------------------------------------------------------------

def revisar_titulo(esperado, recibido):
    """Regresa el problema entre el título de la lista y el de Spotify, o None.

    Compara títulos enteros: «Numb» no acepta «Numb / Encore».
    """
    if OTRA_VERSION.search(recibido) and not OTRA_VERSION.search(esperado):
        return "parece otra versión"
    return None if partes(esperado) & partes(recibido) else "otro título"


def enlaces(ruta):
    s, fallas = Servicio("Spotify oEmbed", 0.7), 0
    filas = leer(ruta)[1]
    for fila in filas:
        ident = id_spotify(fila.get("spotify_url", ""))
        datos = {} if ident else {"_error": "enlace inválido"}
        for _ in range(3):  # A veces responde sin título; al repetir, lo da.
            if datos.get("title") or datos.get("_error"):
                break
            datos = s.json("https://open.spotify.com/oembed?" + urllib.parse.urlencode(dict(
                url=f"https://open.spotify.com/track/{ident}")))
        problema = datos.get("_error") or revisar_titulo(fila["titulo"], datos.get("title") or "")
        if problema:
            fallas += 1
            print(f"REVISAR  carta {fila.get('carta')}, «{fila['titulo']}»: {problema} ({datos.get('title', '')})")
    print(f"{len(filas)} enlaces, {fallas} por revisar.")
    return 1 if fallas else 0


def main(argv=None):
    p = argparse.ArgumentParser(description="Consulta fuentes para el año y el enlace de una lista de canciones.")
    sub = p.add_subparsers(dest="orden", required=True)
    b = sub.add_parser("buscar", help="año y enlace en Wikidata, Wikipedia y MusicBrainz")
    b.add_argument("csv")
    b.add_argument("--carpeta", required=True, help="dónde guardar lo consultado (fuera del repo)")
    e = sub.add_parser("enlaces", help="comprueba los enlaces con oEmbed")
    e.add_argument("csv")
    a = p.parse_args(argv)
    return buscar(a.csv, a.carpeta) if a.orden == "buscar" else enlaces(a.csv)


if __name__ == "__main__":
    sys.exit(main())
