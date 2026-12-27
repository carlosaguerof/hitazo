# Hitazo

Juego casero de música para jugar con amigos: la app elige una canción al azar, suena en Spotify y tu equipo decide en qué lugar de su línea del tiempo va. Al revelarla, toma la tarjeta impresa de ese año. Las canciones se pueden cambiar sin volver a imprimir.

- `index.html`: la app. Las pantallas están en `app.js`, el sorteo en `sorteo.js`, lo que se guarda en `turno.js`, el historial en `historial.js` y la lectura de canciones en `canciones.js`.
- `styles.css`: el estilo «Cartel de baile». `decadas.js` trae el color y la banderita de cada década, como en las tarjetas impresas.
- `data/frases.csv`: las dos frases de cada año, una por tarjeta, con su explicación. Es la única fuente para la app y las tarjetas. La app las lee con `frases.js`.
- `reglamento.js`: el texto de «Cómo se juega», separado de la app.
- `config.js`: los niveles y de qué archivo u hoja salen las canciones. El nivel de cada canción es su columna `lista`: `hitazos`, `me-suena` o `joyitas`. Si el archivo no trajera ninguno, se juega completa la lista que diga `config.js`. La columna `nota` es opcional: hasta 60 letras que se leen al revelar, cuando el año se presta a discusión. Una nota con coma va entre comillas: `"El álbum salió en 1982; el sencillo, en 1983."`.
- El plan está en `context/proyecto-juego-musical.md`; `specs/decisiones.md` lo actualiza.

**Para jugar:** https://carlosaguerof.github.io/hitazo/. GitHub Pages publica lo que esté en `main`.

Para verla en la computadora: `python3 -m http.server` en esta carpeta y abrir `http://localhost:8000`.

## Pruebas

Con Node 26 y Google Chrome, sin instalar nada: `node --test "pruebas/*.test.mjs"` (menos de un minuto). Ninguna abre Spotify ni sale a internet.

- `node pruebas/sabotear.mjs` (cerca de un minuto) descompone la app a propósito y exige que las pruebas lo noten.
- `node pruebas/capturas.mjs <carpeta>` fotografía cada pantalla en cuatro tamaños de celular, con canciones inventadas (unos tres minutos).

## Tarjetas de año

- Para generar los PDF de `impresion/`: `python3 scripts/generar_tarjetas.py`. Requiere macOS y Google Chrome.
- Cada año lleva dos tarjetas con frases distintas. Están en `data/frases.csv`, con dos renglones por año. Para cambiar una, edita ese archivo y vuelve a generar los PDF.
- El rango de años, 1960 a 2026, está en `INICIO` y `FIN`, al principio del script, y debe coincidir con `data/frases.csv`: si falta o sobra un año, o no trae justo dos frases distintas, el script se detiene. Define el rango antes de imprimir. Si después agregas o quitas una década, las tarjetas ya impresas dejan de coincidir con las nuevas y hay que reimprimir todo.
- Imprime al 100 %, sin ajustar a la página y por una sola cara. Empieza con `hoja-de-prueba.pdf`: mide sus reglas (100 mm la grande, 50 mm las de las orillas) y revisa que salgan completas las marcas de corte de los cuatro lados.
- Papel, laminado y corte recomendados: `iterations/v1/tarjetas.md`.

## Canciones

- `data/canciones.csv`: lo que lee la app. No se edita a mano: `python3 scripts/armar_canciones.py` lo arma con el catálogo y los niveles.
- `data/catalogo.csv`: las 1,000 canciones. `data/niveles.csv`: el nivel de cada una. `data/catalogo-fuentes.csv` dice de dónde salió cada año y qué grabación abre cada enlace, y `data/candidatas.csv`, las que quedaron fuera.
- Cómo se eligen y se comprueban: `specs/canciones.md`. Para validarlas: `python3 scripts/validar_canciones.py data/catalogo.csv`.
