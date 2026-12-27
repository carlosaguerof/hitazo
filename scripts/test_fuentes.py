#!/usr/bin/env python3
"""Pruebas de fuentes.py, sin red: python3 scripts/test_fuentes.py"""
import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import fuentes as f  # noqa: E402


class Fuentes(unittest.TestCase):
    def test_fecha_y_album_de_la_ficha(self):
        texto = ("{{Infobox song\n| name = X\n| album = [[Disco (album)|Disco]]\n"
                 "| released = {{Start date|1985|3|11}}<ref>nota 1999</ref>\n| genre = pop\n}}")
        self.assertEqual(f.fecha_de_ficha(texto), "Start date|1985|3|11")
        self.assertEqual(f.album_de_ficha(texto), "Disco (album)")
        self.assertEqual(f.fecha_de_ficha("sin ficha"), "")

    def test_titulos_de_spotify(self):
        self.assertIsNone(f.revisar_titulo("Yellow", "Yellow"))
        self.assertIsNone(f.revisar_titulo("Imagine", "Imagine - Remastered 2010"))
        self.assertIsNone(f.revisar_titulo("Suerte", "Suerte (Whenever, Wherever)"))
        self.assertEqual(f.revisar_titulo("Yellow", "Yellow - Live in Madrid"), "parece otra versión")
        self.assertEqual(f.revisar_titulo("Yellow", "Yellow (Karaoke Version)"), "parece otra versión")
        self.assertEqual(f.revisar_titulo("Yellow", "Clocks"), "otro título")
        self.assertIsNone(f.revisar_titulo("Live Is Life", "Live Is Life"))
        self.assertIsNone(f.revisar_titulo("The House of the Rising Sun", "House of the Rising Sun"))
        self.assertIsNone(f.revisar_titulo("Aserejé (The Ketchup Song)",
                                           "The Ketchup Song (Aserejé) - Spanish Version"))

    def test_un_titulo_que_solo_empieza_igual_es_otro(self):
        self.assertEqual(f.revisar_titulo("Numb", "Numb / Encore"), "otro título")

    def test_ediciones_de_musicbrainz(self):
        def grabacion(titulo, *discos, artista="ABBA", **k):
            return dict(k, id=titulo, title=titulo, **{"artist-credit": [dict(name=artista, artist=dict(name=artista))]},
                        releases=[{"title": "Disco", "date": fecha, "status": estado, "media": [{"track": [{"length": 200400}]}],
                                   "release-group": {"primary-type": "Album", "secondary-types": tipos}}
                                  for fecha, estado, tipos in discos])
        datos = dict(recordings=[
            grabacion("Waterloo", ("1974-03-04", "Official", []), ("1973", "Official", ["Compilation"]),
                      ("1972", "Bootleg", []), ("", "Official", [])),
            grabacion("Waterloo", ("1970", "Official", []), artista="Mocedades"),
            grabacion("Waterloo", ("1971", "Official", []), disambiguation="live"),
            grabacion("Honey, Honey", ("1969", "Official", []))])
        e = f.ediciones(datos, dict(titulo="Waterloo", artista="ABBA"))
        self.assertEqual([x[0] for x in e], ["1972", "1973", "1974-03-04"])
        self.assertEqual([x[0] for x in e if f.es_original(x)], ["1974-03-04"])
        self.assertEqual(e[2][5], 200)

    def test_artista(self):
        self.assertTrue(f.mismo_artista("Los Fabulosos Cadillacs", "Fabulosos Cadillacs"))
        self.assertTrue(f.mismo_artista("Banda MS", "Banda MS de Sergio Lizárraga"))
        self.assertFalse(f.mismo_artista("ABBA", "Mocedades"))


if __name__ == "__main__":
    unittest.main()
