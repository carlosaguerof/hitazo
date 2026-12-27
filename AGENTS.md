# AGENTS.md: Hitazo

Lee `context/proyecto-juego-musical.md` (el documento de traspaso de Carlos) y `specs/decisiones.md`, que lo actualiza. Si se contradicen, vale `specs/decisiones.md`.

- **Modo:** Capas, ligero. `context/` es la verdad del proyecto, `specs/` las decisiones, `iterations/` la memoria de cada vuelta. La app vive en la raíz, porque GitHub Pages la sirve desde ahí.
- **Respeta lo marcado [DECIDIDO]** y no retomes las alternativas descartadas. Lo que no es del escalón en curso va al parking lot.
- **Abrir Spotify:** solo con un toque normal sobre un enlace nativo a `https://open.spotify.com/track/ID`. Es lo único que en el iPhone de Carlos abrió la app sin pedir permiso (`iterations/v1/manifest.md`).
- **El repo es público.** Nada de secretos, correos ni datos personales. Los commits usan el correo `noreply` de GitHub, ya configurado en este repo.
- **Nunca** la API ni los SDK de Spotify, ni audio alojado, ni la marca o el diseño de Hitster.
- **Sin QR ni cartas numeradas** (Carlos, 2026-12-26): la app elige la canción al azar. Lo impreso son las tarjetas de año, de 1960 a 2026 y 2 de cada una, y las tarjetas «?». No se imprimen sin el OK de Carlos.
- **Las canciones de Hitster México no entran** al catálogo, y su lista no se copia a este repo.
- Sin framework ni compilación: HTML, CSS y JavaScript.
