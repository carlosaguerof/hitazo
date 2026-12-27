# v1: ¿Spotify abre y suena solo?

- **Qué se prueba:** las variantes A (cuenta de 3 s y enlace web), B (cuenta de 3 s y `spotify:`) y C (enlace web con toque directo).
- **Dónde:** `index.html`, en los celulares del grupo. Esa página ya salió del repo; está en el commit `a6bc2ae`.
- **Termina cuando:** hay una variante elegida que funciona en esos celulares. Si ninguna arranca sola, el plan B es un DJ neutral.
- **Variante elegida:** C. Falta probarla en Android.

## Resultados

Carlos, 26 de diciembre de 2026, en un iPhone 17 Pro con Safari 26.6.1. En todas sonó la canción correcta.

| Ronda | Variante | Carta | Qué se abrió | Pidió permiso | Empezó sola |
|---|---|---|---|---|---|
| 1 | C | 4 | La app | No | Sí |
| 1 | B | 3 | La app | Sin dato claro | Sí |
| 1 | A | 2 | El navegador | Sin dato claro | No |
| 1 | B | 1 | La app | Sin dato claro | Sí |
| 2 | B | 1 y 3 | La app | Sí, las 2 veces | Sí |
| 2 | C | 2 y 4 | La app | No | Sí |

Después probó mantener presionado y soltar, para poder voltear antes el celular. Al navegar en `touchend` se abrió la web, y al mantener presionado el enlace nativo no pasó nada. Carlos: «Quiero solo aplicación de Spotify».

- **Lo aprendido:** en iPhone, solo el toque directo a un enlace nativo abre la app sin pedir permiso.
- **Por qué C:** en sus 3 pruebas abrió la app sin pedir permiso y la canción empezó sola. B pide permiso para abrir Spotify. A abrió el navegador y no empezó sola.
- **La ronda 1 no aclaró el permiso en A y B:** la pregunta decía «aviso», y Carlos la contestó pensando en nuestra cuenta de 3 segundos. Se corrigió antes de la ronda 2.
- **Al volver,** la página seguía igual en las 4 pruebas de la ronda 1.
- **No hace falta pausar:** la canción nueva empieza sola aunque otra esté sonando.
- **Límite:** es un solo iPhone. No hay ninguna prueba en Android.
