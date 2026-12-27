# Decisiones

Solo se agrega. Actualiza al documento de `context/`.

## 2026-12-26: Arranque

- **Nombre del juego y del repo:** `hitazo` (Carlos). Reemplaza la propuesta `musica`, que le pareció demasiado genérica.
- **Escalones propuestos, sin objeción de Carlos hasta ahora:** 1, comprobar que Spotify abre bien; 2, un turno completo con 5 cartas y una lista; 3, 100 canciones, impresión y partida de prueba; 4, selector de listas y tarjetas de año.
- **El PDF de 5 cartas** se hace cuando haya una variante ganadora, no junto con la página de prueba (propuesta).
- **Pendiente, antes de imprimir las 100:** la dirección de los QR. Propuesta: un subdominio de Carlos sobre GitHub Pages, para poder cambiar de hospedaje o de repo sin reimprimir.

## 2026-12-26: Sin QR, canción al azar

**Decisión de Carlos:** «Avancemos Sin QR: botón al azar y tarjetas de año». Lo físico son solo las tarjetas de año y unas tarjetas «?» que marcan el lugar mientras se adivina. Reemplaza esto del documento de `context/`:

- **Decisión 4** (varias listas para las mismas 100 cartas): ya no hay cartas. La lista se elige en `config.js`.
- **Decisión 6** (plumón o tarjetas de año): quedan las tarjetas de año.
- **Secciones 4 a 8 y 10,** en lo que toca al QR: el escáner, `?c=`, la dirección impresa, el límite de 100 y las cartas con QR. «Carta lista» pasa a «Canción lista».
- También cierra el pendiente de la dirección de los QR, anotado en el arranque.

**Reglas del sorteo** (prompt del orchestrator):

- Primero sale una década, todas con la misma probabilidad entre las que tienen canciones disponibles; después, una canción de esa década.
- Cada año sale máximo 2 veces por partida, porque hay 2 tarjetas de cada uno. Cuentan las reveladas y las tarjetas sacadas sin adivinar; una canción saltada no cuenta.
- Las canciones no se repiten, ni entre partidas, hasta que salen todas. «Nueva partida» reinicia la cuenta por año, no el historial.

## 2026-12-26: Cómo se abre Spotify

- **Un toque directo sobre un enlace nativo** a `https://open.spotify.com/track/ID` (Carlos: «Quiero solo aplicación de Spotify»). En su iPhone es lo único que abrió la app sin pedir permiso (`iterations/v1/manifest.md`). Reemplaza la cuenta regresiva de las secciones 4 y 8 de `context/`, y las variantes de la 9: A y B salieron de la app.
- **«Canción lista» se toca sin ver el celular:** el enlace ocupa casi toda la pantalla, y «Saltar canción» y «Volver» quedan aparte, arriba.
- **«Volver a reproducir»** es el mismo enlace. Sirve también si Spotify no se abrió.
- **Límite:** es un solo iPhone. Falta Android.
- **Ya no se pausa Spotify antes de la siguiente canción** (Carlos). Reemplaza la primera regla propia de la sección 4 de `context/`: la canción nueva empieza sola aunque otra esté sonando. Comprobado solo en ese iPhone.

## 2026-12-26: Decisiones del worker al construir la app

Ninguna la ha confirmado Carlos. Todas se pueden cambiar.

- **La canción se guarda con el turno,** no solo su número. Se revela la que sonó aunque cambie la hoja o no haya internet.
- **La tarjeta sin adivinar no gasta una canción,** porque nadie la oyó. Solo cuenta su año.
- **«Volver» desde «Canción lista» no gasta la canción:** Inicio ofrece seguir con ella y le reserva la tarjeta de su año.
- **Una canción cuenta como usada desde que se sortea,** aunque se salte sin haberla reproducido.
- **Si quedan canciones sin salir pero sus años ya no tienen tarjetas,** la app pide una partida nueva en lugar de repetir.
- **«Saltar canción» también se mantiene presionado un segundo,** porque no se puede deshacer.
- **Doble toque:** al cambiar de pantalla, los toques se ignoran 0.4 segundos, para que el segundo no caiga en «Reproducir».
- **Si falla al actualizar,** siguen las canciones que ya estaban cargadas, vengan de la hoja o del respaldo.
- **El año de Billie Jean es 1982,** el del álbum. El sencillo salió en 1983.

## 2026-12-26: Correcciones de la revisión independiente

- **Agotar una lista no borra lo oído en otras,** ni las canciones que hoy no están en el catálogo.
- **La última canción no se repite de inmediato** si hay otra, tampoco después de «Nueva partida».
- **Solo se usan canciones de 1960 a 2026,** los años de las tarjetas impresas (`config.js`). Las demás se reportan como filas con error.
- **El enlace de «Canción lista» llega a las orillas** también con los márgenes de seguridad del celular y en horizontal.

## 2026-12-26: El historial entre partidas

**Lo que pidió Carlos:** «Imagina que jugamos una partida en el nivel 2, se acaba y luego queremos volver a jugar otra. Idealmente no quisiéramos escuchar las canciones que acabamos de oír», y «Me gusta lo del botón de exportación del historial para poder guardarlo por si se borra o si cambiamos de celular».

**Cómo funciona** (prompt del orchestrator):

- El historial es una lista ordenada por la última vez que salió cada canción. Nada se vacía solo.
- Al agotarse las que nadie ha oído, se repite del tercio más antiguo de las disponibles, por década. Así, la última canción nunca sale de inmediato si hay otra.
- «Recuperar historial» suma, no reemplaza. «Olvidar las que ya oímos» solo borra las de la lista actual.
- La cuenta y el olvido van por lista, para que los niveles entren sin rehacerlo.

**Decisiones del worker,** sin confirmar por Carlos:

- **La canción que nadie ha visto revelada no va en el texto guardado,** y «Olvidar» no la toca.
- **Lo que se recupera entra como lo más antiguo,** porque no se sabe cuándo se oyó.
- **El texto lleva una clave de control** para detectar si se cortó o cambió al copiarlo.
- **En una dirección `http`,** «Copiar» usa `execCommand`, una función vieja del navegador: es la única que copia ahí. Si falla, la app dice cómo copiarlo a mano.

## 2026-12-26: Pantalla «Cómo se juega»

- **Carlos:** «Haz una sección del reglamento del juego». El texto está en `reglamento.js`, y vale sobre las secciones 3 y 4 de `context/`.
- **Se abre desde Inicio y desde «¿Ya decidieron todos?»,** y al cerrarla el turno sigue igual. No se abre desde «Canción lista», porque ahí la pantalla es el enlace de Spotify.
- **Si la página se recarga con el reglamento abierto,** aparece cerrado y el turno sigue donde estaba (worker).

## 2026-12-26: Últimas correcciones antes de la interfaz nueva

**La partida ya no se detiene mientras haya una canción con tarjeta disponible.** Reemplaza la decisión del worker que pedía partida nueva. El sorteo usa el primer grupo que no esté vacío, siempre entre años con tarjeta disponible:

1. Las que nadie ha oído.
2. Las oídas en partidas anteriores, del tercio más antiguo.
3. Las de esta partida, del tercio más antiguo.

**Un nombre por cosa:** «ficha» es la moneda del juego y «tarjeta «?»» es la impresa.

**Historial** (prompt del orchestrator):

- **«Olvidar» conserva la última canción oída,** para que no salga enseguida.
- **Una repetida que espera en Inicio cuenta como oída.** La que nadie ha oído sigue fuera del texto guardado.
- **Varios historiales pegados juntos se suman todos.** Si uno está dañado, la app lo dice y suma los buenos solo después de confirmar.
- **Inicio recuerda guardar con 20 canciones sin guardar.** Se quita al guardar o al descartarlo, y regresa con otras 20.

**Decisiones del worker,** sin confirmar por Carlos:

- **Una canción olvidada a media partida** espera a que salgan las que no han salido en esa partida.
- **Lo recuperado de un texto cuenta como guardado,** porque ya existe fuera del celular.
- **Si se copia a mano,** el recordatorio se quita solo cuando se copió el texto completo.

## 2026-12-26: Interfaz «Cartel de baile» y niveles

**Decisión de Carlos:** «La interfase no me gusta para nada», y de tres direcciones eligió «Cartel de baile». Es el estilo de todo el juego: la app y las tarjetas impresas comparten letra (Anton, en `fuentes/`), colores por década, banderitas de papel picado y gritos.

**Niveles** (Carlos: «Sí, me gustan los 3 niveles separados»): Hitazos, Me suena y Joyitas. Reemplaza que la lista se elija en `config.js`.

- Son separados, no acumulados, y cada uno es un valor de la columna `lista`: `hitazos`, `me-suena` y `joyitas`.
- Un nivel sin canciones no se ofrece. Con una sola lista no hay selector.
- La partida y el historial son los mismos en todos los niveles, así que cambiar a media partida no pierde nada.

**Decisiones del worker,** sin confirmar por Carlos:

- **La canción lista espera aunque se cambie de nivel.** Suena primero, y la app avisa que el nivel cambia en la siguiente.
- **Si a un nivel se le acaban los años con tarjeta** y otro todavía tiene, la app ofrece cambiar de nivel o empezar partida.
- **«Olvidar» solo toca el nivel elegido,** y el botón dice cuál.
- **Al revelar, el año sale con el color de su tarjeta impresa,** no siempre en rojo como en el dibujo, para encontrarla en la mesa. Cuatro colores son un poco más oscuros que en la impresión, para que contrasten 4.5 a 1 con el blanco. Por lo mismo cambiaron el rojo y el verde del dibujo.
- **Un solo aspecto:** el cartel no cambia con el modo oscuro del celular.
- **«Canción lista» ya no muestra ese nombre:** dice «Voltea y toca». Los lectores de pantalla sí lo leen.
- **Con «reducir movimiento»,** el botón que se mantiene presionado cambia de color de golpe, en lugar de llenarse.

## 2026-12-26: Inicio se entiende sin explicación

**Lo que dijo Carlos al verlo:** «en general me gusta bastante. Solamente que a nivel de experiencia del usuario no me queda claro qué hace cada botón». De los niveles: «yo mismo tardé en captar que era eso».

- **Niveles:** llevan la pregunta «¿Qué tan difícil?», número y dificultad. Las frases con humor de cada nivel salieron.
- **Ya no hay tarjetas sin adivinar en la app,** ni la inicial ni la comprada (Carlos: «realmente es divertido que no solo te den el año, sino también una canción, aunque esa canción ya no valga»). Inicio queda con un solo botón grande, «¡Que suene!». Reemplaza el botón de la sección 4 de `context/`, la decisión del worker de que esa tarjeta no gasta canción, y la reserva del año para la canción que espera.
- **La primera canción de cada equipo es de regalo,** y comprar una tarjeta es oír una canción solo por diversión. Las dos reglas viven solo en el reglamento.
- **Después de la primera ronda** sigue el equipo del año más antiguo (Carlos: «quien haya tenido el año más antiguo inicia con su segunda canción»).

## 2026-12-26: Correcciones de la revisión de la interfaz

- **Una fila con un nivel desconocido** cuenta en «Filas con errores» cuando el archivo sí trae niveles. Inicio enseña las primeras 8 filas y cuántas más hay (worker).
- **«Sin internet»** sale solo en Inicio, Canción lista y «¿Ya decidieron todos?».
- **«¡Otra, otra!» mientras cargan las canciones** espera y sigue sola, en lugar de regresar a Inicio (worker).
- **«Guardar historial»** acepta otro toque al volver a la página o a los 4 segundos, si el menú de compartir no contesta.
- **Partida nueva a medio juego:** si sale un año cuya tarjeta ya está en una línea y no queda otra, se salta sin pagar.

## 2026-12-26: La nota del año

**Carlos la aprobó** («Me gusta»): una nota corta al revelar, solo cuando el año se presta a discusión, como «El álbum salió en 1982; el sencillo, en 1983.» Viene en la columna opcional `nota` del catálogo y nunca se ve antes de revelar.

- **Máximo 60 letras.** Si una se pasa, la canción se juega sin su nota, e Inicio dice en qué fila está (worker).

## 2026-12-26: Correcciones de la segunda revisión

- **El aviso de «Nueva partida»** sirve a quienes empiezan y a quienes siguen con sus líneas: «La primera canción de un equipo sin tarjetas es de regalo.»
- **Las filas de la lista general (`prueba`)** no son errores cuando hay niveles; solo no se juegan.
- **Si la app no carga,** sale «No cargó bien. Revisa el internet.» con «Reintentar», en lugar de una pantalla vacía. Sale de inmediato si un archivo falla, o a los 5 segundos si nada se ha pintado (worker), y se quita solo si la app llega tarde. Vive en `index.html`, sin módulos, y no toca lo guardado.
- **Una fila con texto de más,** después de la última columna, cuenta como fila con error y no se juega. Casi siempre es una nota con coma y sin comillas.

## 2026-12-26: Una frase por año, en lugar de los gritos

**Decisión de Carlos, 2026-12-26:** no le convencieron los gritos por década («¡Puro copete!»). Los reemplaza una frase por año, la misma en la app y en la tarjeta impresa: «El año del Estadio Azteca». La frase dice directamente de qué es, sin guiños.

- **La única fuente es `data/frases.csv`,** con el año, la frase y su explicación.
- **En la app,** la frase sale arriba del año al revelar. Al tocarla se lee la explicación, y otro toque la cierra. Abre encima de las banderitas, para no tapar el año ni mover los botones (worker).
- **Si el archivo no carga o le falta un año,** la partida sigue igual, sin frase.

## 2026-12-26: Fuera «Sáltala»

**Decisión de Carlos, después de probar la app en su iPhone:** «Rara vez alguien quisiera […] picar a saltársela y quedarse con la duda para siempre de saber cuál era esa canción. Entonces lo más normal sería picarle al botón de que se sepa.»

- **La app ya no tiene «Sáltala».** Saltar sigue siendo una regla y cuesta 1 ficha: se toca «¡Que se sepa!», nadie coloca ni gana esa tarjeta, y «¡Otra, otra!» trae otra para el mismo equipo.
- **Una canción saltada cuenta como cualquiera que se revela:** queda oída y su año cuenta para el máximo de 2 por partida. Reemplaza «una canción saltada no cuenta».

## 2026-12-26: Reglas que faltaban en el reglamento

**Las decidió el orchestrator, no Carlos.** Él las puede cambiar; viven solo en `reglamento.js`.

- **Si se salta una canción que alguien ya había retado,** quien retó recupera su ficha.
- **La canción de regalo de la primera ronda** no se salta.
- **Comprar una tarjeta** es en el turno propio, antes de que suene la canción. Reemplaza el «en cualquier momento» de `context/`, que viene del juego original.

**En la app (worker):** si las frases de los años no cargaron, se piden otra vez al volver el internet, al volver a la página y al tocar «Reintentar» o «Actualizar canciones».

## 2026-12-26: Dos frases por año, una por tarjeta

**Decisión de Carlos, 2026-12-26:** «Y si en cada año le ponemos 2 cosas, uno para un juego y otro para el otro.» Cada año tiene dos tarjetas y ahora cada una trae su propia frase. Reemplaza «una frase por año, la misma en la app y en la tarjeta».

- **`data/frases.csv` trae dos renglones por año.** El primero es la frase que ya estaba; el segundo, la nueva.
- **Al revelar salen las dos,** porque el equipo puede tomar cualquiera de las dos tarjetas. Se abre una explicación a la vez. Si un año trae una sola, sale esa.

**En la app (worker):**

- **Las dos van lado a lado,** arriba del año, y la explicación abre encima de ellas. No tapa la otra frase, el año, el título ni el artista.
- **Si «¡Otra, otra!» no cabe,** se achican el año, el título y el artista, solo lo necesario. Pasa con títulos largos en pantallas chicas; con los demás, el año sale en su tamaño completo. Con el celular acostado no cabe ni así, y se desliza.

## 2026-12-26: Las 1,000 canciones, en tres niveles

**Lo que pidió Carlos:** los niveles se asignan al final, comparando cada canción solo con las de su época.

- **Cómo se asignaron (orchestrator):** dos modelos calificaron de 0 a 100, sin verse, qué tan probable es que una mesa mexicana de 20 a 65 años reconozca cada canción. Se promedió su lugar dentro de la década y cada década se partió en tercios. Con el ajuste de abajo quedaron 329 Hitazos, 345 Me suena y 326 Joyitas.
- **Qué tan firme es:** los dos modelos coincidieron en el tercio en dos de cada tres canciones, y en 17 de las 1,000 quedaron en tercios opuestos. Es criterio, no un dato de cuánto se oye en México, y se ajusta jugando.
- **Excepciones:** cinco canciones de 2026 que los modelos no conocían van a Me suena. A las dos que entraron en el cierre (727 y 943) las calificó el orchestrator.
- **Ajuste de la revisión final:** un tercer lector propuso mover 22, y se movieron un nivel. De Hitazos a Me suena, siete, casi todas corridos recientes; de Joyitas a Me suena, diez, como «Dancing in the Dark»; y de Me suena a Joyitas, cinco, como «Master of Puppets».
- **Para mover una canción:** se cambia su renglón en `data/niveles.csv` y se corre `scripts/armar_canciones.py`.

## 2026-12-26: Lo que faltaba decidir antes de publicar (Carlos: «A a las tres»)

- **«Nalguita y Teta» (593) y «La pelotona» (442) se quedan.** El orchestrator recomendaba cambiarlas por la regla de juego familiar. La lista no se filtró por canciones explícitas: la revisión final halló una (53) y sospecha de otras 15, sin comprobar.
- **Las canciones que se hicieron famosas un año después de salir se quedan, con su nota.** Cuenta el año de lanzamiento.
- **El repo será público,** con GitHub Pages gratis. Se publica cuando Carlos lo pida.

## Parking lot

- Barajar las canciones con un código de partida.
- Modos avanzados.
- Venderlo o distribuirlo.
