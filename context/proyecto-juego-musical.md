# Juego musical con QR reprogramables

Documento de traspaso para continuar en Claude Code. Fecha: 26 de diciembre de 2026.

Las etiquetas indican qué tan firme es cada punto:

- **[DECIDIDO]**: lo confirmó el dueño del proyecto. No cambiar sin preguntarle.
- **[PROPUESTA]**: recomendación que el dueño no ha confirmado. Se puede ajustar.
- **[POR PROBAR]**: depende de cómo se comporten los celulares o Spotify.
- **[PENDIENTE]**: falta un dato o una decisión del dueño.

---

## 1. Resumen

Es una versión casera del juego de mesa Hitster. Se escanea el QR de una carta, suena una canción y el equipo la coloca en su línea del tiempo según el año de lanzamiento.

En el juego original, el título, el artista y el año vienen impresos en el reverso, así que las canciones son fijas. Aquí **las 100 cartas se imprimen una sola vez y las canciones se cambian cuando se quiera**.

Se logra así:

- El QR solo contiene una dirección web con el número de carta.
- Una hoja de Google Sheets dice qué canción le toca a cada número.
- La web app abre la canción en Spotify y revela título, artista y año cuando el jugador lo pide.

---

## 2. Decisiones

| # | Tema | Decisión | Estado |
|---|---|---|---|
| 1 | Fuente de música | Enlace a Spotify, con cuenta Premium en el celular que escanea | [DECIDIDO] |
| 2 | Quién cambia las canciones | Solo el dueño, como desarrollador. Los jugadores no editan nada | [DECIDIDO] |
| 3 | Para quién es | Su círculo cercano. Sin venta ni distribución | [DECIDIDO] |
| 4 | Listas | Varias listas para las mismas 100 cartas | [DECIDIDO] |
| 5 | Congelar la lista durante la partida | No se hace. El riesgo de un cambio a media partida es mínimo | [DECIDIDO] |
| 6 | Cómo marcar el año | Mantener las dos opciones: plumón borrable y tarjetas de año | [DECIDIDO] mantener ambas; [PENDIENTE] cuál usar |
| 7 | Hospedaje | GitHub Pages. El dueño lo propuso y se validó que sirve | [DECIDIDO] |
| 8 | Dónde se editan las canciones | Google Sheets, sin panel de administración | [PROPUESTA] |
| 9 | Nombre del repositorio | `musica` | [PROPUESTA] |

### Alternativas descartadas (no retomarlas)

| Alternativa | Motivo |
|---|---|
| Archivos de audio propios | Conseguir cada canción es pesado y choca con la idea de cambiarlas seguido |
| API o SDK de Spotify dentro de la app | La política para desarrolladores prohíbe crear juegos, incluidos los de trivia, y exige mostrar portada y datos al reproducir |
| Fragmentos de 30 s de Apple (iTunes Search API) | Sus términos los limitan a promocionar la tienda, no a entretenimiento |
| Fragmentos de 30 s de Deezer | No aceptan apps nuevas y, según un reporte de terceros, el acceso público termina en enero de 2027 |
| Panel con usuario y contraseña | Innecesario: solo edita una persona |

---

## 3. Reglas del juego original (referencia)

Contenido de la caja: 308 cartas y 37 fichas, de 2 a 10 jugadores, unos 30 minutos.

**Preparación**

1. Se juega en equipos o de forma individual.
2. El mazo va en la mesa con los QR hacia arriba.
3. Cada equipo empieza con 2 fichas y 1 carta con el año a la vista, que inicia su línea del tiempo.
4. Se elige un DJ para escanear. El DJ también puede jugar y el puesto puede rotar.
5. Para decidir quién empieza, cada quien saca una carta: inicia la más antigua. Esas cartas regresan al mazo.

**Turno**

1. El DJ escanea la carta de arriba y suena la canción.
2. El equipo coloca la carta boca abajo en su línea: antes, después o entre las que ya tiene.
3. Se voltea la carta. Si está bien colocada, se queda; si no, se descarta.
4. Si el año es igual al de otra carta de la línea, vale colocarla a cualquiera de los dos lados.

**Fichas** (máximo 5 por equipo)

| Acción | Costo | Cuándo |
|---|---|---|
| Saltar la canción y escanear otra | 1 ficha | En tu turno |
| Gritar "HITSTER" y poner la ficha donde crees que va la carta del rival; si aciertas y él falló, te la quedas | 1 ficha | En el turno del rival |
| Recibir una carta del mazo sin adivinar | 3 fichas | En cualquier momento (reemplazado en Hitazo; ver la sección 4) |
| Decir título y artista correctos | Ganas 1 | En tu turno, aunque coloques mal la carta |

- Si el equipo en turno acertó, conserva la carta y quien lo retó pierde su ficha.
- Dos fichas no pueden ocupar el mismo lugar de una línea.

**Gana** quien junte primero 10 cartas bien colocadas.

**Modos avanzados**

- **PRO:** también hay que decir título y artista. Se empieza con 5 fichas y no se ganan más.
- **EXPERT:** título, artista y año exacto. Se empieza con 3 fichas y no se ganan más.
- **COOPERATIVO:** un solo equipo con 5 fichas y 1 carta; cada error cuesta una ficha. Se gana al llegar a 10 cartas.

**Cómo oculta la canción el original:** el QR trae idioma o región, edición y número de carta, y una base de datos lo relaciona con la canción. Para que nadie vea los datos, el celular se pone boca abajo, con sensor o con una cuenta regresiva de 3 segundos. También piden que el DJ no use reloj inteligente, porque puede mostrar la canción.

---

## 4. Dinámica de esta versión

1. El DJ abre la web app, elige la lista y escanea una carta.
2. Aparece "Carta lista", sin ningún dato de la canción.
3. Toca "Reproducir", empieza una cuenta de 3 segundos y voltea el celular boca abajo.
4. Se abre Spotify y suena la canción.
5. El equipo coloca la carta en su línea y dice título y artista si los sabe. El rival puede retar.
6. **Cuando todos terminaron de decidir**, el DJ toma el celular, pausa Spotify y regresa a la app.
7. Toca "Revelar" y aparecen el año en grande, el título y el artista.
8. Si acertó, el equipo marca el año (sección 5). Si no, la carta se descarta.

Las fichas, los retos y la meta de 10 cartas funcionan igual que en el original.

**Reglas propias de esta versión**

- Hay que pausar Spotify antes de escanear la siguiente carta. Si algo sigue sonando, el enlace solo muestra la canción y hay que darle play a mano.
- Al voltear el celular, Spotify muestra el título. Por eso se revela solo cuando ya nadie puede cambiar su respuesta.
- El DJ no debe usar reloj inteligente conectado al celular.
- ~~La carta inicial y la que se compra con 3 fichas usan un botón que revela el año sin reproducir nada.~~ **Reemplazado el 2026-12-26:** la tarjeta se compra en el turno propio, antes de que suene la canción, y se oye una canción como siempre. Vale el reglamento (`reglamento.js`); la decisión está en `specs/decisiones.md`.

---

## 5. Cómo se marca el año

La app funciona igual con las dos opciones: siempre muestra el año en grande.

**Opción A: plumón borrable (recomendada)**

- El reverso de cada carta tiene un recuadro grande para escribir el año.
- La misma carta se queda en la línea del tiempo, igual que en el original.
- Al terminar se borran todas. No requiere cartas extra.

**Opción B: tarjetas de año impresas**

- Cada año se imprime 2 veces. De 1950 a 2026 son 77 años, es decir, 154 tarjetas en 18 hojas.
- La carta con QR marca el lugar mientras se adivina. Si acertó, se cambia por la tarjeta del año.
- Conviene ordenarlas por década para encontrarlas rápido.
- Límite: si salen más de 2 canciones del mismo año, faltan tarjetas. El validador debe avisar cuando una lista tenga más de 2 canciones por año.
- El rango de años es una **[PROPUESTA]**; se ajusta a las listas reales.

---

## 6. Arquitectura

**[PROPUESTA]** Sitio estático en HTML, CSS y JavaScript, sin framework ni proceso de compilación. Son pocas pantallas y GitHub Pages solo sirve archivos estáticos.

```
Carta con QR
   |  https://USUARIO.github.io/musica/?c=037
   v
Web app en GitHub Pages
   |  lee el CSV publicado
   v
Google Sheets: lista + carta -> canción
   |
   v
Enlace https://open.spotify.com/track/ID -> app de Spotify
```

### Dirección de los QR

`https://USUARIO.github.io/musica/?c=001` hasta `?c=100`

- Se usa el parámetro `?c=` porque GitHub Pages no maneja rutas dinámicas como `/c/037`.
- La app debe aceptar `1`, `01` y `001` como la misma carta.
- **Una vez impresas las cartas no se puede cambiar** el usuario de GitHub, el nombre del repositorio ni el formato de la dirección.
- Con una cuenta gratuita de GitHub, el repositorio tiene que ser público. Este documento también sería público si se sube ahí.
- Si después se agrega un dominio propio, GitHub Pages redirige desde `github.io` mientras el sitio siga ahí. Confirmarlo en su documentación antes de hacerlo.

### Estructura sugerida

```
musica/
  index.html
  styles.css
  app.js
  config.js               # URL del CSV, dirección base, lista predeterminada
  data/canciones.csv      # respaldo si Google Sheets no responde
  scripts/
    validar_canciones.py
    generar_cartas.py     # PDF de cartas con QR
    generar_anios.py      # PDF de tarjetas de año
  impresion/              # PDF generados
```

---

## 7. Datos

Una sola pestaña de Google Sheets, publicada como CSV (Archivo > Compartir > Publicar en la web).

| Columna | Ejemplo | Regla |
|---|---|---|
| `lista` | `90s` | Nombre de la lista |
| `carta` | `37` | Entero de 1 a 100. No se repite dentro de una lista |
| `titulo` | `Título de ejemplo` | Obligatorio |
| `artista` | `Artista de ejemplo` | Obligatorio |
| `anio` | `1998` | Año de lanzamiento original, 4 dígitos |
| `spotify_url` | `https://open.spotify.com/track/ID` | Enlace a una canción, no a un álbum ni a una playlist |

**Detalles que hay que cuidar**

- Google Sheets quita los ceros a la izquierda, así que `carta` se compara como número.
- Títulos y artistas pueden traer comas o comillas. Usar un lector de CSV real, no `split(",")`.
- Los enlaces copiados pueden traer `?si=...` o `/intl-es/`. Extraer el ID con `/track\/([A-Za-z0-9]{22})/` y armar un enlace limpio.
- Los cambios de la hoja publicada pueden tardar unos minutos en verse. **[POR PROBAR]**
- Confirmar que el navegador puede leer el CSV desde GitHub Pages (CORS). Si falla, usar `data/canciones.csv`. **[POR PROBAR]**
- El año debe ser el del lanzamiento original. Spotify suele mostrar la fecha de la remasterización o de la compilación, así que se revisa a mano.
- La hoja publicada la puede ver cualquiera que tenga el enlace. No poner datos personales.

**Validador (`validar_canciones.py`)**: debe reportar cartas repetidas o faltantes por lista, enlaces inválidos, años fuera de rango, canciones repetidas y más de 2 canciones del mismo año.

---

## 8. Pantallas de la app

Diseñada para celular, en español.

| Pantalla | Contenido | Acciones |
|---|---|---|
| Inicio | Lista activa | Elegir lista, "Escanear carta", escribir el número a mano |
| Escáner | Cámara | Cancelar |
| Carta lista | "Carta lista", sin datos de la canción | "Reproducir", "Mostrar año sin reproducir" |
| Cuenta regresiva | 3, 2, 1 y "Voltea el celular" | Cancelar |
| En juego | "¿Ya decidieron todos?" | "Revelar", "Volver a reproducir" |
| Revelada | Año en grande, título y artista | "Escanear siguiente" con aviso "Pausa la canción antes de seguir" |

**Requisitos**

- Escanear **dentro de la app**, para no abrir una pestaña nueva con cada carta. También debe funcionar si alguien escanea con la cámara normal del celular y entra por `?c=037`.
- `BarcodeDetector` no está disponible en todos los navegadores, en especial Safari. Usar una biblioteca de lectura de QR compatible con iPhone y Android.
- Aceptar solo los QR cuya dirección sea la del juego.
- Guardar en `localStorage` la lista activa, la carta actual y su estado. Al regresar de Spotify, el navegador puede recargar la página, y debe volver a "En juego", no empezar de cero.
- No escribir título, artista ni año en la pantalla, en el título de la pestaña ni en la dirección antes de "Revelar".
- "Revelar" debe evitar toques accidentales, por ejemplo manteniéndolo presionado un segundo. **[PROPUESTA]**
- Mensajes claros si la carta no tiene canción en esa lista, si no hay internet o si se niega el permiso de cámara.
- Agregar `noindex` para que no aparezca en buscadores.

**Extra opcional: "Barajar"** **[PROPUESTA]**

Reasigna las canciones de una lista entre las cartas para que nadie las memorice. Se puede hacer con un código corto de partida que genere siempre el mismo orden, para que dos celulares coincidan. No es necesario en la primera versión.

---

## 9. Riesgo principal: abrir Spotify

Todo el juego depende de esto, así que **se prueba antes de construir lo demás**.

**Lo que se sabe**

- Según un moderador de Spotify, una canción abierta por enlace empieza sola solo si no hay nada sonando.
- Según la documentación de Spotify, en iPhone un enlace `spotify:` muestra un aviso de confirmación antes de cambiar de app. Por eso recomiendan el enlace web.
- La página de ayuda de la edición nórdica de Hitster, que también abre Spotify con enlaces, menciona un error intermitente en el que suena otra canción. Dice que afecta a **cualquier usuario** que abra canciones por enlace, y más en Android. La página parece de finales de 2024; hay que ver si sigue pasando.
- Si el enlace abre en el navegador en lugar de la app, esa misma ayuda dice que hay que tocar "abrir" en el aviso superior y permitir que los enlaces abran en Spotify.

**Lo que no se sabe [POR PROBAR]**

- Si la cuenta regresiva puede abrir la app de Spotify. Los celulares suelen exigir un toque directo para saltar a otra app, y a los 3 segundos ese toque ya pudo "caducar".

**Variantes a comparar en la página de prueba**

| Variante | Cómo funciona |
|---|---|
| A | Cuenta de 3 s y después abre `https://open.spotify.com/track/ID` |
| B | Cuenta de 3 s y después abre `spotify:track:ID` |
| C | El toque abre Spotify de inmediato, sin cuenta; el DJ tapa la pantalla o tiene el celular casi volteado |

**Qué anotar en cada celular:** modelo y sistema, si abrió la app o el navegador, si apareció un aviso, si empezó sola, si sonó la canción correcta y si al regresar la página conservó su estado.

Si ninguna variante arranca sola, el plan B es un DJ neutral que no juegue ese turno.

---

## 10. Cartas para imprimir

**[PROPUESTA]**

| Elemento | Especificación |
|---|---|
| Tamaño | 63 × 88 mm (tamaño póker, compatible con fundas estándar) |
| Hoja | Carta, 9 cartas por hoja (3 × 3) |
| Total | 100 cartas en 12 hojas. En la última sobran 8 espacios para repuestos o una carta de reglas |
| Frente | QR de unos 40 mm, negro sobre blanco, con margen blanco alrededor |
| Reverso | Recuadro grande para el año y número de carta pequeño |
| Doble cara | Invertir el orden de las columnas en el reverso para que coincida con el frente |
| Guías | Marcas de corte |

- El número va en el reverso para que no ayude a memorizar las canciones, y sirve para escribirlo a mano si el QR no se lee.
- Imprimir al 100 %, sin "ajustar a la página".

**Materiales**

- 12 hojas carta de cartulina de 250 a 300 g
- 100 fundas transparentes de 63 × 88 mm o laminado brillante (en acabado mate el plumón no se borra bien)
- 2 plumones borrables de punta fina y un paño
- 10 fichas para dos equipos (máximo 5 por equipo)
- Celular con cámara, internet y Spotify Premium
- Bocina Bluetooth (opcional)
- 18 hojas extra si se usan las tarjetas de año

---

## 11. Plan de trabajo

**Fase 0. Prueba manual (la hace el dueño)** [PENDIENTE]

1. Copiar el enlace de una canción en Spotify y mandárselo por WhatsApp o Notas.
2. Pausar todo y cerrar Spotify.
3. Tocar el enlace y ver si la canción empieza sola.

**Fase 1. Prueba técnica con 5 cartas**

- Crear el repositorio y activar GitHub Pages.
- Hacer una página de prueba con las variantes A, B y C.
- Generar un PDF con 5 cartas.
- *Terminada cuando:* hay una variante elegida que funciona en los celulares reales del grupo.

**Fase 2. App completa**

- Escáner, pantallas de la sección 8, lectura de Google Sheets, selección de lista y estado guardado.
- *Terminada cuando:* se juega un turno completo con las 5 cartas sin que se vea la canción antes de "Revelar", y al cambiar una fila de la hoja cambia la canción sin tocar la carta.

**Fase 3. Contenido e impresión**

- Primera lista completa de 100 canciones, validada.
- PDF de 100 cartas y PDF opcional de tarjetas de año.
- Imprimir una hoja de prueba y revisar lectura del QR con funda o laminado, alineación de las dos caras y que el plumón se borre.
- *Terminada cuando:* la hoja de prueba pasa las tres revisiones. Hasta entonces se imprimen las 100.

**Fase 4. Partida de prueba**

- Jugar una partida completa con dos equipos y ajustar textos, tiempos y reglas.

---

## 12. Datos que faltan del dueño

- [ ] Usuario de GitHub
- [ ] Confirmar `musica` como nombre del repositorio
- [ ] Resultado de la prueba manual de la fase 0
- [ ] Modelos de celular que se van a usar (iPhone, Android o ambos)
- [ ] 5 canciones de prueba con su enlace de Spotify
- [ ] Confirmar Google Sheets y crear la hoja
- [ ] Nombres y temas de las primeras listas
- [ ] Nombre del juego
- [ ] Elegir plumón o tarjetas de año (no detiene el desarrollo)

---

## 13. Límites del proyecto

- No integrar la API ni los SDK de Spotify. Solo abrir enlaces públicos a canciones.
- No se encontró una postura explícita de Spotify sobre usar enlaces normales en un juego casero.
- No descargar, copiar ni alojar música.
- No usar el nombre, el logotipo ni el diseño de Hitster. El juego lleva nombre y diseño propios.
- Si algún día se quiere vender o distribuir, hay que revisar antes los permisos de música, las reglas de Spotify y la marca.
- No imprimir las 100 cartas hasta que la dirección sea definitiva y la prueba técnica haya funcionado.

---

## 14. Fuentes

**Hitster**

- Reglas: https://hitstergame.com/en-us/pages/how-to-play-original
- Preguntas frecuentes: https://hitstergame.com/en-us/pages/faq
- Edición nórdica, errores al abrir Spotify: https://nordics.hitstergame.com/sv-en/faq/
- Formato del QR original: https://codeberg.org/mr-gray/webster

**Spotify**

- Política para desarrolladores: https://developer.spotify.com/policy
- Enlaces en iOS: https://developer.spotify.com/documentation/ios/tutorials/content-linking
- Reproducción automática por enlace (foro): https://community.spotify.com/t5/iOS-iPhone-iPad/Spotify-Links-don-t-automatically-start-playing-the-song/m-p/5395149

**GitHub Pages**

- Disponibilidad y dominios: https://docs.github.com/articles/setting-up-a-custom-domain-with-github-pages
- HTTPS: https://docs.github.com/en/pages/getting-started-with-github-pages/securing-your-github-pages-site-with-https

**Alternativas descartadas**

- Apple: https://performance-partners.apple.com/resources/documentation/itunes-store-web-service-search-api/
- Deezer, términos: https://developers.deezer.com/termsofuse
- Deezer, reporte del cierre: https://github.com/zabe40/musicbrainz-userscripts/issues/43

---

## 15. Mensaje para empezar en Claude Code

```
Lee proyecto-juego-musical.md completo antes de hacer nada.
Respeta lo marcado como [DECIDIDO] y no retomes las alternativas descartadas.
Pídeme los datos de la sección 12 que necesites para la fase 1.
Después construye solo la fase 1: la página de prueba con las variantes A, B y C
y el PDF con 5 cartas. No avances a la fase 2 hasta que te dé los resultados.
```
