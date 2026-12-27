# Tarjetas de año: diseño y prueba en papel

Carlos eligió el 26 de diciembre de 2026 jugar sin QR: botón al azar y tarjetas de año. Lo único impreso son estas tarjetas y las tarjetas «?», que marcan el lugar mientras se adivina. Todavía no hay OK para imprimir.

## Decisiones de diseño

- **Tamaño:** 63 × 63 mm, 12 por hoja, 12 hojas. Carlos lo eligió el 26 de diciembre de 2026, después de comparar con 63 × 44 mm (18 por hoja). Antes medían 63 × 88 mm. El año mide 25 mm de alto: la letra está estirada 1.12 veces a lo alto, y la sombra no. Medía 29.3 mm con los gritos; bajó para darle a la frase dos renglones. No llevan el año chico en las esquinas.
- **Rango:** 1960 a 2026, 2 tarjetas por año, cada una con su frase. Son 134, más 10 tarjetas «?»: 9 para jugar y una de repuesto, que llena el último lugar. El rango está en `INICIO` y `FIN`, en `scripts/generar_tarjetas.py`, y debe coincidir con los años de `data/frases.csv`.
- **Estilo:** «Cartel de baile», que Carlos eligió para todo el juego el 26 de diciembre de 2026. El año va inclinado y con sombra negra dura. Reemplaza el primer diseño, de números lisos en DIN Condensed y casillas.
- **Letra:** Anton, de licencia abierta (OFL). Está en `fuentes/` con su licencia, y es la misma para la app. Se comparó con otras seis abiertas. En 53 mm de ancho sus números llegaban a 23 mm de alto, casi lo mismo que Saira Extra Condensed, la más alta (23.5), y es más gruesa y redonda, como la del dibujo. Tiene acentos, «ñ», «¡» y «¿». No se usó Futura Condensed ExtraBold, la del dibujo, porque solo viene en equipos Apple.
- **Banderita por década:** arriba cuelga un hilo con una banderita de papel picado por década, y la llena, con su número, es la de esa tarjeta. Distingue las décadas sin depender del color. Su lugar sale del rango: si se agrega o se quita una década, se reimprime todo.
- **Dos frases por año:** la franja negra trae una frase de su año, como «El año de Mafalda», y las dos tarjetas de cada año llevan frases distintas. Son 134, y Carlos las escogió el 26 de diciembre de 2026. Reemplazan los gritos por década («¡Puro copete!»), que no lo convencieron, y la primera versión, con la misma frase en las dos. Viven solo en `data/frases.csv`, que también lee la app.
- **Tamaño de la frase:** 128 de las 134 van con mayúsculas de 5 mm de alto, y «El año de» de 3.1 mm. Las otras seis son más largas y van de 4.5 a 4.99; la más chica es «Tetris y la primera Macintosh». Son dos renglones. Si el resto cabe en uno, «El año de» va solo arriba; si no, se corta de preferencia en una pausa natural, sin partir palabras y sin dejar una palabra corta («de», «la», «y») colgada al final del corte. Un corte se eligió a mano, el de «Último domingo / de Chabelo»; está en `CORTES`, en el script, que identifica cada frase por su año y su lugar en el archivo.
- **Mínimo:** si llega una frase más larga, el script la achica hasta 4.5 mm de altura de mayúscula («El año de», a 2.8). Si ni así cabe, se detiene y dice cuál es. También se detiene si falta o sobra un año, o si un año no trae justo dos frases distintas.
- **Colores:** uno por década, con contraste contra el papel blanco y contra la sombra negra. En grises los tonos se parecen, así que ahí la década se reconoce por la banderita.
- **Tarjeta «?»:** es amarilla con borde negro, un color que no usa ninguna década, y dice «¿De qué año es?». No se llama «ficha», porque así se llama la moneda del juego.
- **Tinta:** fondo blanco; el color va en el año y la banderita, y el negro en la sombra y la franja. Cubre cerca de un tercio de cada hoja de años (32 a 36 %, medido sobre el PDF; con los gritos era de 28 a 32 %).
- **Hoja:** carta, 3 × 4 tarjetas pegadas entre sí, para que un corte separe dos. Las marcas de corte van solo en los márgenes. La tinta queda a 4.7 mm del corte o más, para que un corte chueco no se coma nada. Medido en las 144 tarjetas a 600 puntos por pulgada, el mínimo es 4.78 mm, en 2024. Con menos resolución la medida sale más chica; es la explicación probable de los 4.57 mm de una revisión anterior (el diseño de entonces, a 600 puntos, daba 4.74).
- **Orillas de la hoja:** cada hoja trae «Imprimir a tamaño real, 100 %», el número de hoja y dos reglas de 50 mm, una a lo ancho y otra a lo alto; quedan fuera de las tarjetas, a 2 mm o más de las marcas de corte y a 8 mm o más del borde del papel.

## Cómo se imprimen

Carlos quiere que se sientan como barajas de póker, más que impermeables. Recomendación, sin probar:

- Imprenta digital, al 100 % y por una sola cara.
- Cartulina couché o sulfatada de 300 a 350 g.
- Laminado mate por los dos lados.
- Corte con guillotina.
- Primero solo la hoja de prueba.

## Falta probar en papel

Primero se imprime `impresion/hoja-de-prueba.pdf`. Trae frases de las más largas y apretadas, las de comillas y signos, y acentos en los dos renglones, con al menos una tarjeta de cada década.

- [ ] La regla grande mide 100 mm exactos, y las dos de las orillas, 50 mm.
- [ ] Las marcas de corte salen completas en los cuatro lados. Quedan a 8 mm del borde de la hoja o más.
- [ ] El año se lee desde el otro lado de la mesa.
- [ ] La frase se lee sentado a la mesa, también «El año de», que es lo más chico.
- [ ] El corte sale derecho y todas las tarjetas quedan del mismo tamaño.
- [ ] El blanco de la franja y de la banderita se lee, sin que la tinta lo tape.
- [ ] Las décadas se distinguen, en color y en blanco y negro.
- [ ] La cartulina laminada se siente como baraja y no se despega en las orillas.

## Falta confirmar antes de imprimir todo

- [ ] El rango y las 2 tarjetas por año alcanzan para la lista real de canciones.
