import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from armar_canciones import armar, leer

CATALOGO = [{"lista": "general", "carta": "1", "titulo": "Una, con coma"}, {"lista": "general", "carta": "2", "titulo": "Otra"}]


class Armar(unittest.TestCase):
    def test_une_el_nivel(self):
        texto = armar(CATALOGO, [{"carta": "2", "nivel": "joyitas"}, {"carta": "1", "nivel": "hitazos"}])
        self.assertEqual(texto, 'lista,carta,titulo\nhitazos,1,"Una, con coma"\njoyitas,2,Otra\n')

    def test_se_detiene_si_no_coinciden(self):
        for niveles in (
            [{"carta": "1", "nivel": "hitazos"}],
            [{"carta": c, "nivel": "hitazos"} for c in "123"],
            [{"carta": "1", "nivel": "hitazos"}, {"carta": "2", "nivel": "otro"}],
            [{"carta": c, "nivel": "hitazos"} for c in "122"],
        ):
            with self.assertRaises(ValueError):
                armar(CATALOGO, niveles)

    def test_lee_lo_que_guarda_excel_y_rechaza_lo_mal_formado(self):
        with tempfile.TemporaryDirectory() as carpeta:
            ruta = Path(carpeta) / "niveles.csv"
            ruta.write_text("carta,nivel\n1,hitazos\n", encoding="utf-8-sig")
            self.assertEqual(leer(ruta, ("carta", "nivel")), [{"carta": "1", "nivel": "hitazos"}])
            for malo in ("carta,otra\n1,hitazos\n", "carta,nivel\n1,hitazos,de más\n"):
                ruta.write_text(malo, encoding="utf-8")
                with self.assertRaises(ValueError):
                    leer(ruta, ("carta", "nivel"))

    def test_el_archivo_de_la_app_esta_al_dia(self):
        script = Path(__file__).resolve().parent / "armar_canciones.py"
        self.assertEqual(subprocess.run([sys.executable, str(script), "--revisar"], capture_output=True).returncode, 0)


if __name__ == "__main__":
    unittest.main()
