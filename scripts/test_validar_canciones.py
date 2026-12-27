"""Pruebas del validador: un caso sembrado por regla. Correr: python3 scripts/test_validar_canciones.py"""
import contextlib
import csv
import io
import os
import sys
import tempfile
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import validar_canciones as v


def enlace(n):
    return f"https://open.spotify.com/track/{n:022d}"


def lista_buena(n=6):
    return [dict(lista="general", carta=str(i), titulo=f"Canción {chr(64 + i)}", artista=f"Artista {chr(64 + i)}",
                 anio=str(1969 + i), spotify_url=enlace(i)) for i in range(1, n + 1)]


def fuentes_buenas(filas):
    return [dict(lista=f["lista"], carta=f["carta"], lote="1", titulo=f["titulo"], idioma="español",
                 fuente_anio="https://es.wikipedia.org/wiki/X", fuente_anio_2="https://musicbrainz.org/recording/x",
                 album="Disco", estado="verificada", otro_anio="no", cancion_distinta="",
                 conector_id=f["spotify_url"][-22:], conector_titulo=f["titulo"], conector_artistas=f["artista"],
                 conector_disco="Disco", conector_segundos="200", segundos_referencia="203",
                 fuente_duracion="https://musicbrainz.org/recording/x", excepcion_enlace="") for f in filas]


class Reglas(unittest.TestCase):
    def revisa(self, filas, texto, **k):
        """Exige exactamente un error y que sea el de la regla sembrada."""
        errores, _ = v.validar(filas, **k)
        self.assertEqual(len(errores), 1, errores)
        self.assertIn(texto, errores[0])

    def test_lista_buena_no_da_nada(self):
        self.assertEqual(v.validar(lista_buena(), cartas=6), ([], []))

    def test_carta_repetida(self):
        f = lista_buena() + [dict(lista_buena(7)[6], carta="6")]
        self.revisa(f, "carta repetida")

    def test_carta_repetida_con_ceros(self):
        f = lista_buena() + [dict(lista_buena(7)[6], carta="006")]
        self.revisa(f, "carta repetida")

    def test_carta_faltante_en_medio(self):
        f = lista_buena()
        del f[2]
        self.revisa(f, "cartas faltantes: lista «general», 3")

    def test_carta_faltante_al_final(self):
        self.revisa(lista_buena(), "cartas faltantes: lista «general», 7", cartas=7)

    def test_carta_de_mas(self):
        self.revisa(lista_buena(), "cartas de más", cartas=5)

    def test_carta_no_numerica(self):
        f = lista_buena() + [dict(lista_buena(7)[6], carta="siete")]
        self.revisa(f, "carta inválida")

    def test_enlaces_invalidos(self):
        for malo in ("https://open.spotify.com/album/" + "a" * 22, "https://open.spotify.com/track/corto",
                     "https://ejemplo.com/track/" + "a" * 22, enlace(1) + "9"):
            f = lista_buena()
            f[0]["spotify_url"] = malo
            self.revisa(f, "enlace inválido")

    def test_enlace_copiado_del_celular_es_valido(self):
        f = lista_buena()
        f[0]["spotify_url"] = "https://open.spotify.com/intl-es/track/" + "a" * 22 + "?si=abc"
        self.assertEqual(v.validar(f), ([], []))

    def test_anio_fuera_de_rango(self):
        for malo in ("1959", "2027"):
            f = lista_buena()
            f[0]["anio"] = malo
            self.revisa(f, "año fuera de rango")

    def test_anio_en_los_extremos_y_con_parametros(self):
        f = lista_buena()
        f[0]["anio"], f[1]["anio"] = "1960", "2026"
        self.assertEqual(v.validar(f)[0], [])
        self.assertEqual(len(v.validar(f, anio_min=1961, anio_max=2025)[0]), 2)

    def test_anio_sin_cuatro_digitos(self):
        f = lista_buena()
        f[0]["anio"] = "85"
        self.revisa(f, "año inválido")

    def test_cancion_repetida_con_otro_enlace(self):
        f = lista_buena()
        f[5].update(titulo="CANCION A (Remastered 2009)", artista="Artista A; Otro")
        self.revisa(f, "canción repetida")

    def test_cancion_repetida_sin_el_articulo(self):
        filas = lista_buena()
        filas[0].update(titulo="El matador", artista="Los Fabulosos Cadillacs")
        filas[4].update(titulo="Matador", artista="Los Fabulosos Cadillacs")
        self.revisa(filas, "canción repetida")
        self.assertEqual(v.sin_articulo("The Look"), "look")
        self.assertEqual(v.sin_articulo("La La La"), "la la")  # Quita solo el primero.
        self.assertEqual(v.sin_articulo("Lamento"), "lamento")

    def test_cancion_repetida_escrita_junta_o_con_guion(self):
        for a, b in (("The Loco-Motion", "The Locomotion"), ("(I Can't Get No) Satisfaction", "Satisfaction"),
                     ("Aserejé (The Ketchup Song)", "Ketchup Song"), ("Adiós, amor", "Adios amor")):
            f = lista_buena()
            f[0]["titulo"], f[4]["titulo"], f[4]["artista"] = a, b, f[0]["artista"]
            self.revisa(f, "canción repetida")

    def test_id_repetido(self):
        f = lista_buena()
        f[5]["spotify_url"] = f[0]["spotify_url"] + "?si=1"
        self.revisa(f, "ID de Spotify repetido")

    def test_misma_cancion_en_otra_lista_se_permite(self):
        f = lista_buena() + [dict(x, lista="otra") for x in lista_buena()]
        self.assertEqual(v.validar(f), ([], []))

    def test_campo_vacio(self):
        for campo in ("titulo", "artista", "anio", "spotify_url"):
            f = lista_buena()
            f[0][campo] = ""
            self.revisa(f, f"falta «{campo}»")

    def test_varias_del_mismo_anio_no_avisan(self):
        f = lista_buena()
        f[0]["anio"] = f[1]["anio"] = f[2]["anio"] = "1999"
        self.assertEqual(v.validar(f), ([], []))

    def test_nota_larga(self):
        f = lista_buena()
        f[0]["nota"] = "x" * 60
        self.assertEqual(v.validar(f), ([], []))
        f[0]["nota"] += "x"
        self.revisa(f, "nota larga")

    def test_excluir_por_id(self):
        self.revisa(lista_buena(), "mismo ID", excluir=[dict(titulo="x", artista="y", anio="", spotify_url=enlace(3))])

    def test_excluir_por_titulo_y_artista(self):
        for t, a in (("cancion c - 2011 Remaster", "ARTISTA C"), ("Canción C (feat. Otro)", "Artista C; Otro"),
                     ("Canción C feat. Otro", "The Artista C")):
            self.revisa(lista_buena(), "mismo título y artista",
                        excluir=[dict(titulo=t, artista=a, anio="", spotify_url=enlace(99))])

    def test_excluir_part_y_pt_son_lo_mismo(self):
        filas = lista_buena()
        filas[2]["titulo"] = "Canción C, Part 2"
        self.revisa(filas, "mismo título y artista",
                    excluir=[dict(titulo="Canción C (Pt. 2)", artista="Artista C", anio="", spotify_url=enlace(99)),
                             dict(titulo="Canción C, Pt. 2", artista="Artista C", anio="", spotify_url=enlace(98))])

    def test_excluir_sin_espacios_articulos_ni_parentesis(self):
        f = lista_buena()
        for a, b in (("The Loco-Motion", "Locomotion"), ("Sing (Extended)", "Sing"), ("La Media Vuelta", "Media vuelta")):
            f[0]["titulo"] = a
            self.revisa(f, "mismo título y artista", excluir=[dict(titulo=b, artista="Artista A", spotify_url="")])

    def test_titulo_de_puro_articulo_no_se_queda_vacio(self):
        self.assertEqual(v.claves("La (A)"), {"la", "a", "laa"})

    def test_parecidos(self):
        f = lista_buena(3)
        f[0]["titulo"], f[1]["titulo"], f[2]["titulo"] = "Sabor a mí", "Corazón partío", "Corazón partido"
        excluir = [dict(titulo="Sabor de mí", artista="Otro"), dict(titulo="Lamento boliviano", artista="Artista A")]
        contra, dentro = v.parecidos(f, excluir)
        self.assertEqual([(a["carta"], b["titulo"], mismo) for a, b, mismo in contra], [("1", "Sabor de mí", False)])
        self.assertEqual([(a["carta"], b["carta"]) for a, b, _ in dentro], [("2", "3")])

    def test_excluir_mismo_titulo_otro_artista(self):
        excluir = [dict(titulo="Canción C", artista="Alguien", anio="", spotify_url=enlace(99))]
        self.revisa(lista_buena(), "posible versión", excluir=excluir)
        self.revisa(lista_buena(), "posible versión", excluir=excluir, distintas={("general", "4")})
        self.assertEqual(v.validar(lista_buena(), excluir=excluir, distintas={("general", "3")}), ([], []))

    def test_declararla_distinta_no_salva_a_la_misma_cancion(self):
        for e in (dict(titulo="Canción C", artista="Artista C", anio="", spotify_url=enlace(99)),
                  dict(titulo="x", artista="y", anio="", spotify_url=enlace(3))):
            self.revisa(lista_buena(), "canción excluida", excluir=[e], distintas={("general", "3")})


class Fuentes(unittest.TestCase):
    def siembra(self, texto, n=6, filas=None, **cambios):
        filas = filas or lista_buena(n)
        fuentes = fuentes_buenas(filas)
        fuentes[0].update(cambios)
        errores = v.validar_fuentes(filas, fuentes)
        self.assertEqual(len(errores), 1, errores)
        self.assertIn(texto, errores[0])

    def test_buenas_no_dan_nada(self):
        self.assertEqual(v.validar_fuentes(lista_buena(), fuentes_buenas(lista_buena())), [])

    def test_reglas_por_cancion(self):
        self.siembra("sin verificar", estado="revisar")
        self.siembra("enlace sin confirmar", album="no confirmado")
        self.siembra("idioma fuera", idioma="rumano")
        self.siembra("no coinciden", titulo="Otra")
        self.siembra("falta el lote", lote="")

    def test_otro_anio_pide_nota(self):
        self.siembra("falta la nota", otro_anio="1971")
        filas = lista_buena()
        filas[0]["nota"] = "El álbum es de 1970; el sencillo, de 1971."
        fuentes = fuentes_buenas(filas)
        fuentes[0]["otro_anio"] = "1971"
        self.assertEqual(v.validar_fuentes(filas, fuentes), [])

    def test_otro_anio_sin_revisar(self):
        for valor in ("", "tal vez", "1970"):  # 1970 es el año de la carta 1
            self.siembra("año sin comparar", otro_anio=valor)

    def test_cancion_distinta_solo_si(self):
        self.siembra("canción distinta", cancion_distinta="quizá")

    def test_dos_familias(self):
        for liga in ("", "https://www.wikidata.org/wiki/Q1", "https://music.apple.com/mx/album/x/1?i=2",
                     "https://en.wikipedia.org/wiki/List_of_number-one_songs_of_2010_(Mexico)", "criterio"):
            self.siembra("dos familias", fuente_anio_2=liga)
        fuentes = fuentes_buenas(lista_buena())
        fuentes[0]["fuente_anio"] = "https://www.discogs.com/master/1"
        self.assertEqual(v.validar_fuentes(lista_buena(), fuentes), [])

    def test_los_dos_csv_coinciden(self):
        filas = lista_buena()
        self.assertIn("no está en las fuentes", v.validar_fuentes(filas, fuentes_buenas(filas[:5]))[0])
        self.assertIn("solo está en las fuentes", v.validar_fuentes(filas[:5], fuentes_buenas(filas))[0])
        self.assertIn("repetida", v.validar_fuentes(filas, fuentes_buenas(filas + filas[:1]))[0])

    def test_otros_artistas_en_el_enlace(self):
        self.siembra("otros artistas", conector_artistas="Artista A; Invitada")  # sobra uno: un dueto
        self.siembra("otros artistas", conector_artistas="Grupo Tributo")
        filas = lista_buena()
        filas[0]["artista"] = "Artista A; Invitada"
        self.siembra("otros artistas", filas=filas, conector_artistas="Artista A")  # falta uno

    def test_mismos_artistas_escritos_distinto(self):
        filas = lista_buena()
        filas[0]["artista"] = "Los Ángeles; Simón & Garfunkel"
        fuentes = fuentes_buenas(filas)
        fuentes[0]["conector_artistas"] = "simon and garfunkel; Angeles"
        self.assertEqual(v.validar_fuentes(filas, fuentes), [])

    def test_disco_dudoso(self):
        for disco in ("Gira 2007 (En Vivo)", "MTV Unplugged", "Duetos", "30 Aniversario", "Bad 25th Anniversary",
                      "Nuevas versiones", "Mis canciones regrabadas", "Un homenaje a José José", "15 Éxitos",
                      "Greatest Hits", "The Essential Bangles", "70s HITS - 100 Greatest Songs", "Lo Mejor de Mí",
                      "Edición de Súper Lujo", "México de Mi Corazón, Vol. 2", "Original Motion Picture Soundtrack"):
            self.siembra("disco dudoso", conector_disco=disco)

    def test_titulo_de_otra_version(self):
        for titulo in ("Canción A - En Vivo", "Canción A - Live", "Canción A (Acoustic)", "Canción A - Remix",
                       "Canción A - Re-Recorded", "Canción A (Taylor's Version)", "Canción A - Kim’s Version"):
            self.siembra("parece otra versión", conector_titulo=titulo)

    def test_nombres_que_faltaban(self):
        for titulo in ("Canción A - En Directo", "Canción A (Regrabación)", "Canción A - Versión 2011",
                       "Canción A - Extended Mix", "Canción A (Desenchufado)"):
            self.siembra("parece otra versión", conector_titulo=titulo)

    def test_otro_titulo_en_el_enlace(self):
        self.siembra("otro título", conector_titulo="Canción Zeta")
        fuentes = fuentes_buenas(lista_buena())
        fuentes[0].update(conector_titulo="Song A", excepcion_enlace="titulo: el disco la nombra en inglés")
        self.assertEqual(v.validar_fuentes(lista_buena(), fuentes), [])

    def test_duracion_de_referencia(self):
        self.siembra("otra duración", segundos_referencia="194")
        self.siembra("otra duración", conector_segundos="279", segundos_referencia="219")
        self.siembra("falta la duración", segundos_referencia="", fuente_duracion="")
        self.siembra("referencia inválida", fuente_duracion="https://open.spotify.com/track/x")
        self.siembra("referencia inválida", segundos_referencia="3:15")
        for cambios in (dict(segundos_referencia="205"), dict(segundos_referencia="", fuente_duracion=v.SIN_DURACION),
                        dict(segundos_referencia="150", excepcion_enlace="duracion: es la versión del álbum")):
            fuentes = fuentes_buenas(lista_buena())
            fuentes[0].update(cambios)
            self.assertEqual(v.validar_fuentes(lista_buena(), fuentes), [])

    def test_remasterizada_no_es_otra_version(self):
        fuentes = fuentes_buenas(lista_buena())
        fuentes[0].update(conector_titulo="Canción A - Remasterizado 2007", conector_disco="Disco (Deluxe Edition)")
        self.assertEqual(v.validar_fuentes(lista_buena(), fuentes), [])

    def test_excepcion_escrita(self):
        def errores(excepcion, **cambios):
            fuentes = fuentes_buenas(lista_buena())
            fuentes[0].update(cambios, excepcion_enlace=excepcion)
            return v.validar_fuentes(lista_buena(), fuentes)
        disco = dict(conector_disco="Grandes éxitos")
        self.assertEqual(errores("disco: dura 3:15, como el sencillo de 1970", **disco), [])
        dos = dict(disco, conector_artistas="Artista A; Productor")
        self.assertEqual(errores("disco: dura 3:15, como el sencillo | artistas: es el productor", **dos), [])
        # La excepción de una cosa no tapa otra, y sin motivo no vale.
        self.assertIn("otros artistas", errores("disco: dura 3:15, como el sencillo", **dos)[0])
        self.assertIn("sin motivo", errores("disco: ok", **disco)[0])
        self.assertIn("desconocida", errores("album: dura 3:15, como el sencillo")[0])

    def test_enlace_sin_datos_del_conector(self):
        vacios = dict(conector_id="", conector_titulo="", conector_artistas="", conector_disco="", conector_segundos="")
        self.siembra("enlace sin comparar", **vacios)
        self.siembra("falta el disco o la duración", conector_segundos="")
        fuentes = fuentes_buenas(lista_buena())
        fuentes[0].update(vacios, excepcion_enlace="oculta: título por oEmbed y artículo de Wikidata")
        self.assertEqual(v.validar_fuentes(lista_buena(), fuentes), [])

    def test_datos_de_otro_enlace(self):
        self.siembra("son de otro enlace", conector_id=enlace(99)[-22:])

    def test_topes_del_lote(self):
        filas = lista_buena()
        for f in filas[:4]:
            f["artista"] += "; Invitada"
        self.siembra("lote 1, artista invitada tiene 4", filas=filas)
        self.siembra("lote 1, año 1999 tiene 9", filas=[dict(f, anio="1999") for f in lista_buena(9)])

    def test_topes_del_total(self):
        def errores(filas, por_lote):
            fuentes = fuentes_buenas(filas)
            for i, f in enumerate(fuentes):
                f["lote"] = str(i // por_lote)
            return v.validar_fuentes(filas, fuentes)
        self.assertEqual(errores([dict(f, artista="Una") for f in lista_buena(6)], 3), [])
        self.assertIn("artista una tiene 7", errores([dict(f, artista="Una") for f in lista_buena(7)], 3)[0])
        self.assertEqual(errores([dict(f, anio="1999") for f in lista_buena(25)], 8), [])
        self.assertIn("año 1999 tiene 26", errores([dict(f, anio="1999") for f in lista_buena(26)], 8)[0])


class Comando(unittest.TestCase):
    def corre(self, filas, *extra, columnas=None):
        with tempfile.TemporaryDirectory() as d:
            ruta = os.path.join(d, "lista.csv")
            with open(ruta, "w", encoding="utf-8", newline="") as f:
                w = csv.DictWriter(f, columnas or v.COLUMNAS)
                w.writeheader()
                w.writerows(filas)
            with open(os.path.join(d, "lista-fuentes.csv"), "w", encoding="utf-8", newline="") as f:
                w = csv.DictWriter(f, v.COLUMNAS_FUENTES)
                w.writeheader()
                w.writerows(fuentes_buenas(filas))
            salida = io.StringIO()
            with contextlib.redirect_stdout(salida):
                codigo = v.main([ruta, *extra])
            return codigo, salida.getvalue()

    def test_codigos_de_salida_y_resumen(self):
        codigo, salida = self.corre(lista_buena())
        self.assertEqual(codigo, 0)
        self.assertRegex(salida, r"1970s +6 +6")
        self.assertIn("español", salida)
        self.assertEqual(self.corre(lista_buena(), "--cartas", "7")[0], 1)
        self.assertEqual(self.corre(lista_buena(), "--excluir", "/no/existe.csv")[0], 1)
        self.assertEqual(self.corre([])[0], 1)

    def test_parecidos_lista_y_no_valida(self):
        f = lista_buena(2)
        f[0]["titulo"], f[1]["titulo"], f[1]["anio"] = "The Loco-Motion", "Locomotion", "1900"
        codigo, salida = self.corre(f, "--parecidos")
        self.assertEqual(codigo, 0, salida)
        self.assertIn("Dentro de la lista: 1", salida)

    def test_declarar_una_cancion_distinta(self):
        with tempfile.TemporaryDirectory() as d:
            rutas = [os.path.join(d, n) for n in ("lista.csv", "lista-fuentes.csv", "excluir.csv")]
            for marca, codigo in (("", 1), ("sí", 0)):
                filas = lista_buena()
                fuentes = fuentes_buenas(filas)
                fuentes[2]["cancion_distinta"] = marca
                excluir = [dict(titulo="Canción C", artista="Alguien", spotify_url=enlace(99))]
                for ruta, renglones in zip(rutas, (filas, fuentes, excluir)):
                    with open(ruta, "w", encoding="utf-8", newline="") as f:
                        w = csv.DictWriter(f, renglones[0])
                        w.writeheader()
                        w.writerows(renglones)
                with contextlib.redirect_stdout(io.StringIO()):
                    self.assertEqual(v.main([rutas[0], "--excluir", rutas[2]]), codigo)

    def test_la_nota_va_al_final(self):
        filas = [dict(f, nota="") for f in lista_buena()]
        self.assertEqual(self.corre(filas, columnas=v.COLUMNAS + ["nota"])[0], 0)
        codigo, salida = self.corre(filas, columnas=["nota"] + v.COLUMNAS)
        self.assertEqual(codigo, 1)
        self.assertIn("va al final", salida)


if __name__ == "__main__":
    unittest.main()
