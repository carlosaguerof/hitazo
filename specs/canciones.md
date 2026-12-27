# Canciones: criterios y método

Cómo se eligen y se comprueban las canciones de `data/catalogo.csv`. La meta era llegar a 1,000 en lotes de 200 (Carlos, 26-dic-2026); el quinto y último lote la completó ese mismo día.

## Para quién

Adultos de edades variadas en México. La canción tiene que haber sonado aquí: un éxito que solo lo fue en Estados Unidos no basta.

## Qué canciones

- **La mayoría, conocidas; pocas de las más obvias; una que otra, menos conocida.** Carlos, 26-dic-2026: «si una que otra se siente como rareza, también es parte de lo divertido del juego. El hecho de que sean canciones demasiado conocidas justo tampoco está divertido». Reemplaza la regla anterior, «nunca rarezas», con la que se eligió casi todo el primer lote. Una parte de cada lote son «menos obvias»: conocidas en México, pero que hacen pensar. Se marcan en `popularidad` y, desde el lote 3, no pasan de 15 %.
- **Dificultad por época.** Hasta 1989, las que casi todos reconocen. De 1990 a 2009, éxitos grandes, sin quedarse en los obvios. Desde 2010, éxitos conocidos que no sean los más evidentes de su año.
- **Años:** de 1960 a 2026.
- **Idioma:** cerca de mitad español y mitad inglés. Otros idiomas no entran, aunque la canción haya sido éxito aquí.
- **Géneros variados:** pop, balada, rock, rock en español, regional mexicano (mariachi, norteño, banda, grupera, corridos), cumbia, salsa, bachata, disco, soul, hip hop, reguetón y electrónica. Desde el lote 2, al menos una de cada cuatro es regional mexicano, cumbia, salsa o bachata.
- **Topes para 1,000:** 6 canciones por artista y 25 por año. En cada lote de 200, 3 por artista y 8 por año. Los invitados también cuentan.
- **De preferencia,** canciones con una sola versión famosa y con el álbum y el sencillo del mismo año: no dan pie a discutir.

| Década | 60s | 70s | 80s | 90s | 00s | 10s | 20s |
|---|---|---|---|---|---|---|---|
| Por cada 200 | 20 | 25 | 35 | 40 | 35 | 30 | 15 |

El reparto es aproximado. Si una década no junta canciones buenas, se baja su número; no se rellena.

**No entran:** letras o títulos que dicen el año («Freedom! '90»), títulos sexuales o groseros y canciones que Spotify marca como explícitas (es un juego familiar; las que ya están en la lista se quedan, por decisión de Carlos del 26-dic-2026), canciones con una versión anterior muy conocida, grabaciones en vivo (tampoco si MusicBrainz las da como la misma grabación: se lee el nombre del disco del enlace), karaoke, remixes ajenos al éxito original y regrabaciones. Un cover famoso sí entra, con el año de esa grabación y una nota.

**Tampoco entra una canción que la tarjeta de su año delate.** Cada año tiene dos frases, como «El año de El Rey León» y «El año de los Tazos» (1994). Si la canción es de ese mismo año y su relación con una de las dos es conocida, la frase regala la respuesta: el tema de la película o de la telenovela, o la canción oficial del evento (Carlos, 26-dic-2026). Se revisa en cada lote, también contra las candidatas. Hasta ahora quedaron fuera:

- «Recuérdame» (2017), en cualquier versión: la tarjeta es la de la película Coco.
- «María», de Ricky Martin (1995): no es el tema de «María la del Barrio», pero la tarjeta dice su título.
- «Space Oddity» (1969): la canción del astronauta, con la tarjeta de la llegada a la Luna.
- «Bad Moon Rising» (1969): por lo mismo, trae la Luna en el título.

**Tampoco entran** las canciones de la edición México del Hitster original, aunque sea otra versión. Esa lista no se guarda en este repo, que es público. Su artista sí puede entrar con otra canción. Se comprueba con `--excluir`: el mismo título con otro artista también es error. Si de verdad es otra canción que se llama igual, se declara con «sí» en `cancion_distinta`.

**Lo que se observó en esa edición, como criterio:** mezcla boleros, rancheras y rocanrol en español con balada, pop y rock anglosajón muy conocidos, y algo de regional, reguetón y corridos recientes. Casi todos sus artistas aparecen una sola vez y ninguno pasa de 3. Coincidió con una de cada cinco candidatas nuestras: conviene cruzar la lista antes de investigar, no después.

## El año

Es el del primer lanzamiento de esa grabación, en sencillo o en álbum. Sale siempre de una fuente consultada, nunca de la memoria ni de la fecha de Spotify.

- **Tres familias de fuentes:** Wikipedia y Wikidata son una; MusicBrainz, otra; y Discogs, AllMusic, la prensa o el sitio oficial, otra. Las listas de números uno respaldan que la canción se oyó, no el año.
- **`verificada`:** dos familias distintas dan el mismo año y ninguna contradicción queda sin explicar.
- **`revisar`:** una sola familia, o dos que se contradicen. El motivo va en `nota`, y la canción no entra al catálogo.
- **No es contradicción** que el álbum sea de un año y el sencillo del siguiente: cuenta lo primero y se anota.
- **La nota es obligatoria si una fuente citada da otro año.** Ese año se escribe en `otro_anio`; si todas coinciden, se escribe «no». El validador marca error si `otro_anio` está vacía o si trae un año y la carta no lleva nota.
- **La ficha del artículo se lee, no solo se cita.** Puede ser la de otra versión, la de una reedición o la de la canción original: así falló la carta 173, citada con una ficha de 1997.
- **La ficha de una edición no prueba la primera publicación** (cierre, 26-dic-2026). Una página de MusicBrainz o Discogs da el año de ese disco, y puede haber uno anterior: «Pégame tu vicio» (830) tenía el año de una recopilación, y tres canciones de Banda Machos, el del LP y no el del casete. Si las dos fuentes son fichas de una edición, se busca además un artículo de la canción, del disco o de la discografía, o una lista de éxitos con fecha.
- **Una tienda no basta como segunda familia** si Discogs o AllMusic tienen el disco: en el lote 3, una lista de Qobuz decía 1965 y el sencillo de Discogs era de 1966; la canción se quedó en candidatas.
- **iTunes no se usa** (desde el 26-dic-2026): sus fechas fallan, como 1966 para «Billie Jean».
- **Las entradas anteriores de MusicBrainz** que son promoción, recopilatorio, ensayo o en vivo se anotan y no cuentan.

## El enlace

- El ID sale de Wikidata (propiedad P2207) o del conector de Spotify, y se anota cuál. Nunca se escribe de memoria.
- El conector da el artista, el álbum y la duración. Hay que leer el artista completo: «Creedence Clearwater Revival Experience» es un grupo tributo. Cuando oculta la canción por licencias (casi todo lo de Universal), se ve la portada que da oEmbed y se compara con la del disco.
- **Se prefiere el álbum original.** Si solo está en recopilaciones, la duración tiene que coincidir con la de la edición original, o la canción se queda en candidatas.
- Una recopilación «de aniversario» de una banda suele traer regrabaciones: si la duración no coincide, la canción no entra.
- Una regrabación puede estar en un disco con un nombre cualquiera: el único enlace visible de «Wind of Change» es de «Comeblack», donde Scorpions volvió a grabar sus éxitos, y el de «Bette Davis Eyes» dice «Kim's Version». Ninguna de las dos entró.
- La duración se compara con las ediciones del año original, no con cualquiera. Así se descubrió que un enlace que parecía bueno era un sencillo de 2021, con el mismo título y artista pero otra duración.
- **La duración no basta con los artistas de los años 60 a los 80:** muchos volvieron a grabar sus éxitos, y la copia puede durar casi igual. Se lee el nombre y el año del disco de cada enlace, y se busca en la lista de abajo.
- `album` dice «no confirmado» cuando nada de esto se pudo comprobar. Así no entra al catálogo.
- Nadie ha oído los enlaces: la comprobación es por título, artistas, disco, portada y duración.

**El control del enlace** (26-dic-2026). «17 años» y «Fuiste mía» pasaron dos revisiones del año, pero su enlace abría otra grabación: un dueto de otra época. El conector lo decía y nadie lo comparó con la carta. Desde entonces, lo que contesta el conector se guarda en `catalogo-fuentes.csv` (`conector_id`, `conector_titulo`, `conector_artistas`, `conector_disco` y `conector_segundos`) y el validador marca error si:

- los artistas del enlace no son exactamente los de la carta: si sobra uno, puede ser un dueto; si falta, otra versión;
- el título dice que es otra versión (en vivo, en directo, acústica, desenchufado, remix, «Extended Mix», regrabada, «Versión 2001»);
- el título del enlace no es el de la carta, sin contar paréntesis, remasterización ni artículo inicial;
- la duración se aparta más de 5 segundos de la de referencia, o no hay referencia ni se declaró que falta;
- el disco parece en vivo, de duetos, de aniversario, regrabado, de homenaje o una recopilación;
- los datos son de otro enlace, o faltan.

El control marca de más a propósito. Lo marcado se lee, y si está bien se escribe el motivo en `excepcion_enlace`, con su tipo: `artistas:`, `disco:`, `version:`, `titulo:` o `duracion:`; si hay varios, separados con « | ». Una excepción de un tipo no tapa otro. Las que el conector no muestra por licencias llevan `oculta:` con la evidencia que sí hay. El control no reconoce una recopilación con un nombre cualquiera, como «Latin Pulse 2000»: el disco se lee carta por carta de todos modos.

**La duración de referencia** (26-dic-2026). `segundos_referencia` trae la duración de la edición original y `fuente_duracion`, la liga. Se busca antes de compararla con el enlace, y se toma la primera que exista, en este orden:

1. la que da el artículo de Wikipedia de la canción o del disco original, para la edición que abre el enlace (sencillo o álbum);
2. la edición más antigua de MusicBrainz, del año de la carta y, si se puede, del país del artista;
3. la del disco o el sencillo original en Discogs.

Nunca es la de Spotify ni la de la edición que más se parece al enlace. Así se hacía hasta el lote 5, y el control se aprobaba solo: con muchas ediciones, casi siempre hay una que coincide. Si la original se aparta más de 5 segundos, primero se busca otro enlace; si no hay, se escribe la excepción `duracion:`. Si no se halló en ninguna fuente, `fuente_duracion` dice «sin dato». En el cierre se revisaron así las 41 cartas que diferían 4 o 5 segundos. Las que difieren 3 o menos conservan la referencia que se eligió con el método anterior.

**Repetidas.** «Matador» entró dos veces, una como «El matador» (carta 136, lote 1, y 631, lote 4), y «The Loco-Motion» (carta 727) pasó el control aunque la lista excluida la tenía como «The Locomotion». Desde entonces, el validador compara los títulos sin artículos, espacios, signos, acentos ni paréntesis, dentro del catálogo y contra la lista excluida.

Eso encuentra los iguales. Los parecidos se listan aparte y se leen todos a mano, porque una lista así marca de más:

`python3 scripts/validar_canciones.py data/catalogo.csv --excluir <lista> --parecidos`

El control no reconoce una traducción: «El rock de la cárcel» es «Jailhouse Rock». Eso se busca leyendo.

### Discos regrabados que ya nos engañaron

No se usan. La lista crece cuando aparece otro.

| Disco | Artista | Cómo se notó |
|---|---|---|
| «Para Soñar» (2012) | Daniela Romo | «De mí enamórate» dura 14 segundos más que el sencillo de 1986 |
| «Comeblack» (2011) | Scorpions | regrabó sus éxitos |
| «Kim's Version» | Kim Carnes | lo dice el título |
| «Both Sides Now» | The Tokens | «The Lion Sleeps Tonight» dura 7 segundos menos que el sencillo |
| «Close Enough for Love» | Andy Williams | «Moon River», décadas después |
| Con la London Metropolitan Orchestra | Ricardo Montaner | nuevas versiones con orquesta |
| «Wings» (2005) | Bonnie Tyler | «It's a Heartache»: el artículo del disco dice que es regrabación; dura solo 3 segundos menos que en una recopilación de 1981 |
| «Cómo Te Voy a Olvidar» (2013), «De Plaza en Plaza» y «De Buenos Aires para el Mundo» | Los Ángeles Azules | sus éxitos de los 90, con invitados |
| Recopilaciones «de aniversario» | varios | suelen traer regrabaciones |

## Los lotes

| Lote | Cartas | Español / inglés | Regional, cumbia, salsa y bachata | Menos obvias | Muestra de 20 |
|---|---|---|---|---|---|
| 1 | 1 a 200 | 107 / 93 | sin meta | sin marcar | corregido completo el 26-dic-2026 |
| 2 | 201 a 400 | 106 / 94 | 51 | 43 | en 20, otra página dio el mismo año |
| 3 | 401 a 600 | 108 / 92 | 50 | 27 | en 20, otra página dio el mismo año; no se revisó la grabación, y dos enlaces abrían otra (cartas 462 y 530, ya cambiadas) |
| 4 | 601 a 800 | 107 / 93 | 51 | 30 | ningún año mal: 18 confirmados en otra fuente y 2 (cartas 653 y 766) solo en las citadas. La duración, confirmada en otra fuente en 13; en las otras 7 (612, 641, 653, 677, 706, 766 y 800) no se halló o no coincide entre fuentes |
| 5 | 801 a 1,000 | 101 / 99 | 50 | 24 | en 20, otra página dio el mismo año, casi siempre otra edición u otro artículo de Wikipedia, no otra familia. La revisión independiente, con 30, halló un año mal, y otro fuera de su muestra (830 y 943). En la muestra de 20, una (919) abría una regrabación de 2005 y se cambió el enlace. Por eso se leyó el disco de las 200, y otras tres (Air Supply, King Clave y Ricchi e Poveri) pasaron a un disco más claro |

La muestra se tomó antes de las correcciones de cada lote, y ninguna prueba que las otras 180 estén bien.

**El cierre** (26-dic-2026). Se cambiaron dos canciones: 727, que estaba en la lista excluida, y 943, porque sus fuentes no se ponían de acuerdo en el año. De las 185 cartas cuyas dos fuentes eran fichas de una edición se revisaron 183 (442 y 593 esperaban una decisión de Carlos; se quedaron y se revisaron ese mismo día: 593 es de 2026, y 442 es de 2002, con nota porque Wikipedia en inglés dice 2003). Cuatro cambiaron de año: 556, 649, 786 y 927. Con 830, que ya venía señalada, son cinco. A otras ocho se les agregó la nota de que hay dos años (201, 406, 525, 716, 756, 808, 873 y 938).

Desde el lote 2, «cumbia y tropical» incluye merengue y vallenato. La revisión independiente del lote 4 no halló años mal, pero sí una repetida y enlaces dudosos: se reemplazaron cinco cartas (631, 648, 653, 675 y 725), cambió el enlace de otras seis (136, 173, 202, 616, 686 y 693) y nueve pasaron a «menos obvia». La muestra de la tabla es anterior a esos cambios. La revisión independiente del lote 2 cambió dos canciones (cartas 222 y 373), agregó notas y pasó 12 de «conocida» a «menos obvia»; por eso ese lote queda en 21 %. Qué canción es «menos obvia» es una decisión de criterio: no hay lista que lo diga.

## Archivos

- `data/catalogo.csv`: las cartas. Están revueltas a propósito, para que el número no dé pistas del año. La última columna, `nota`, se lee después de revelar y solo está cuando el año se presta a discusión: «El álbum salió en 1982; el sencillo, en 1983.» Máximo 60 letras.
- `data/catalogo-fuentes.csv`: de dónde salió cada dato, con el lote de cada carta. `fuente_popularidad` es una liga cuando hay lista o certificación de México, y «criterio» cuando la elección es de juicio. `otro_anio`, `cancion_distinta`, las columnas `conector_`, `segundos_referencia`, `fuente_duracion` y `excepcion_enlace` se explican arriba.
- `data/candidatas.csv`: las que sobraron, ya investigadas, para el siguiente lote. No son parte del juego. Las que dicen `revisar` no pasan al catálogo sin resolverse.

## Cómo hacer el siguiente lote

1. Escribe las candidatas en un CSV con `titulo` y `artista`. Prepara de más: para 200 hacen falta unas 500, porque el conector no muestra casi nada de Universal.
2. Quita las repetidas y las excluidas antes de consultar nada.
3. Compara la selección final otra vez con la lista excluida, justo antes de armar las cartas, y lee la lista de `--parecidos`: en el lote 2 así salió una canción agregada a última hora.
4. Pide primero los enlaces al conector de Spotify, hasta 10 canciones por llamada y una llamada a la vez. Lo que sale negado por licencias no se insiste: se cambia de canción.
5. Busca el año de las que ya tienen enlace, y después la duración de la edición original, en el orden de arriba. Wikipedia, por el título exacto del artículo con `?action=raw`, leyendo el renglón `released` o `publicación`: es rápido y no confunde versiones. Si el sencillo y el álbum son de años distintos, abre también el artículo del álbum. Si la canción no tiene artículo, sirve el del disco o la discografía del artista. La segunda familia, con una búsqueda en la web limitada a discogs.com y allmusic.com: el resultado trae el disco, su año y muchas veces la duración, sin abrir las páginas.
6. Elige el año con las reglas de arriba y llena los dos CSV. Compara el año de la carta con el de la ficha del artículo citado y llena `otro_anio`. Si el artículo trae una lista o certificación de México, cítalo en `fuente_popularidad`.
7. Lee cada canción junto a las dos frases de su año. No basta comparar palabras: hay que pensar en temas de películas, series, telenovelas y eventos.
8. Si el sencillo y el álbum son de años seguidos, escribe la nota aunque las dos fuentes citadas coincidan. En el lote 4, la muestra encontró tres cartas sin esa nota; al revisar las 200 salieron cinco más.
9. `python3 scripts/validar_canciones.py data/catalogo.csv --cartas <total> --excluir <lista>` y `python3 scripts/fuentes.py enlaces data/catalogo.csv`.
10. Toma 20 al azar y vuelve a comprobar el año y la grabación (artistas, disco y duración del enlace) en otra fuente. Si falla más de una, revisa todas las del mismo origen.

**Límites de los servicios.** Se respeta el `robots.txt` de cada uno:

- **Wikipedia y Wikidata:** `/wiki/…` (también con `?action=raw`). `/w/api.php` y `/sparql`, solo con `buscar` (abajo).
- **MusicBrainz:** `/ws`, solo con `buscar`. Para el año, el filtro `date:` pierde canciones con muchas ediciones; `firstreleasedate:[1990 TO 1992]` sí las encuentra. Las páginas normales piden una prueba al navegador y no se le da la vuelta.
- **Discogs y AllMusic:** no dejan abrir sus páginas desde un programa; se cita lo que muestra la búsqueda.
- **Agente de usuario:** genérico, sin el nombre del proyecto ni datos de nadie.
- **Spotify:** solo el conector y oEmbed, uno cada 0.7 segundos. No se abren páginas de canción ni `/embed/`.

**Excepción, 26-dic-2026:** `scripts/fuentes.py buscar` consulta los servicios de datos de Wikipedia, Wikidata y MusicBrainz (`/w/api.php`, `/sparql` y `/ws`), que esos sitios ofrecen para programas aunque su `robots.txt` los excluya. La excepción vale solo para esos tres, al ritmo que pide cada uno y con agente genérico. Si un servicio bloquea o pide una prueba de navegador, no se le da la vuelta: se sigue con otra fuente.
