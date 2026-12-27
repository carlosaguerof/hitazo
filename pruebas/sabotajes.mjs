// Descomposturas a propósito, para comprobar que las pruebas sí detectan la falla.
// Se aplican solo a lo que recibe el Chrome de prueba: los archivos del repo no se tocan.
// Con `node pruebas/sabotear.mjs` se corren todas. `vacia`: lo que se descompone es justo que la app no cargue.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

export const SABOTAJES = {
  'el título aparece en Canción lista': { archivo: 'app.js', busca: "$('titulo').textContent = cancion?.titulo ?? '';", pone: "$('titulo').textContent = turno?.cancion?.titulo ?? '';", prueba: 'un turno completo' },
  'el año aparece en el título de la pestaña': { archivo: 'app.js', busca: "$('reciclada').hidden = !turno?.reciclada;", pone: "$('reciclada').hidden = !turno?.reciclada; document.title = turno?.cancion?.anio ?? 'Hitazo';", prueba: 'un turno completo' },
  'la nota del año se ve antes de revelar': { archivo: 'app.js', busca: "$('nota-anio').textContent = cancion?.nota ?? '';", pone: "$('nota-anio').textContent = turno?.cancion?.nota ?? '';", prueba: 'un turno completo' },
  'la frase del año está en la página antes de revelar': { archivo: 'app.js', busca: 'pintarFrases(cancion?.anio);', pone: 'pintarFrases(turno?.cancion?.anio);', prueba: 'un turno completo' },
  'sin frases, la app falla': { archivo: 'frases.js', busca: 'catch { return new Map(); }', pone: 'catch (e) { throw e; }', prueba: 'si las frases no cargan' },
  'sin frase queda un hueco': { archivo: 'app.js', busca: "$('del-anio').hidden = !suyas.length;", pone: "$('del-anio').hidden = false;", prueba: 'si las frases no cargan' },
  '«No hay internet» espera a las frases': { archivo: 'app.js', busca: "addEventListener('online', () => { pintar(); traerFrases(); });", pone: "addEventListener('online', async () => { await traerFrases(); pintar(); });", prueba: 'se quita en cuanto vuelve' },
  'una descarga fallida borra las frases': { archivo: 'app.js', busca: 'if (!nuevas.size) return;', pone: '', prueba: 'con dos descargas de frases' },
  '«Reintentar» no pide las frases': { archivo: 'app.js', busca: 'cargar(); traerFrases(); });', pone: 'cargar(); });', prueba: 'se piden otra vez con' },
  'al volver a la página no se piden las frases': { archivo: 'app.js', busca: 'leer(); pintar(); traerFrases(); }', pone: 'leer(); pintar(); }', prueba: 'se piden otra vez al volver' },
  'abrir la explicación empuja lo de abajo': { archivo: 'styles.css', busca: '.explicacion { position: absolute;', pone: '.explicacion { position: static;', prueba: 'las dos frases de cada año caben' },
  'la explicación tapa el año': { archivo: 'styles.css', busca: 'z-index: 1; bottom: calc(100% + 3px);', pone: 'z-index: 1; top: 100%;', prueba: 'las dos frases de cada año caben' },
  '«¡Otra, otra!» queda fuera de la pantalla': { archivo: 'app.js', busca: "medir($(id)));\n  ajustar();", pone: 'medir($(id)));', prueba: 'sigue a la vista si las frases llegan' },
  'el año que cae agrandado confunde la medida': { archivo: 'app.js', busca: 'scrollY <= clientHeight - 5', pone: 'scrollY <= innerHeight - 5', prueba: 'sigue a la vista si las frases llegan' },
  'al cambiar el ancho no se vuelve a medir': { archivo: 'app.js', busca: '  anchoVisto = clientWidth;\n  ajustar();', pone: '  anchoVisto = clientWidth;', prueba: 'sigue a la vista si las frases llegan' },
  'el año sale chico aunque quepa': { archivo: 'app.js', busca: '![1, .95,', pone: '![.95,', prueba: 'sigue a la vista si las frases llegan' },
  'solo sale una de las dos frases': { archivo: 'app.js', busca: 'boton.hidden = !suyas[i];', pone: 'boton.hidden = i > 0;', prueba: 'las dos frases del año: cada una' },
  'las dos explicaciones abren juntas': { archivo: 'app.js', busca: 'const abierta = explicando === i;', pone: 'const abierta = explicando !== null;', prueba: 'las dos frases del año: cada una' },
  'cada frase abre la explicación de la otra': { archivo: 'app.js', busca: "globo.textContent = suyas[i]?.explicacion ?? '';", pone: "globo.textContent = suyas[1 - i]?.explicacion ?? '';", prueba: 'las dos frases del año: cada una' },
  'la siguiente canción empieza con la explicación abierta': { archivo: 'app.js', busca: 'if (!cancion) explicando = null;', pone: '', prueba: 'las dos frases del año: cada una' },
  'con una sola frase queda el hueco de la otra': { archivo: 'app.js', busca: 'boton.hidden = !suyas[i];', pone: '', prueba: 'si un año trae una sola frase' },
  'con una sola frase, la app falla': { archivo: 'app.js', busca: "suyas[i]?.frase ?? ''", pone: 'suyas[i].frase', prueba: 'si un año trae una sola frase' },
  'el turno no se lee al recargar': { archivo: 'app.js', busca: 'leer();\ncargar();', pone: 'cargar();', prueba: 'recargar al volver de Spotify' },
  'el turno no se guarda antes de salir a Spotify': { archivo: 'app.js', busca: '    reproducida();\n    // Se', pone: '    setTimeout(reproducida, 250);\n    // Se', prueba: 'recargar al volver de Spotify' },
  'un toque corto revela': { archivo: 'mantener.js', busca: 'const DURACION_MS = 1000;', pone: 'const DURACION_MS = 10;', prueba: 'un toque corto no revela' },
  'el segundo toque de un doble toque sí cuenta': { archivo: 'app.js', busca: 'const CALMA_MS = 400;', pone: 'const CALMA_MS = 0;', prueba: 'el doble toque' },
  'la app sigue el enlace en lugar del navegador': { archivo: 'app.js', busca: "a.addEventListener('click', () => {", pone: "a.addEventListener('click', (e) => { e.preventDefault(); location.href = a.href;", prueba: 'el enlace ocupa' },
  'la partida se detiene si queda una sin oír cuyo año ya no tiene tarjeta': { archivo: 'sorteo.js', busca: 'if (!posibles.length) return null;', pone: 'if (!posibles.length || (posibles.every(oida) && !canciones.every(oida))) return null;', prueba: 'la partida sigue mientras' },
  'al repetir no distingue las de esta partida': { archivo: 'sorteo.js', busca: 'partida.ids.includes(c.id);', pone: 'false;', prueba: 'la partida sigue mientras' },
  'la última canción se puede repetir de inmediato': { archivo: 'sorteo.js', busca: '.slice(0, Math.ceil(grupo.length / 3))', pone: '', prueba: 'la partida sigue mientras' },
  '«Olvidar» también borra la última oída': { archivo: 'turno.js', busca: ' && id !== ultima', pone: '', prueba: '«Olvidar» conserva' },
  'dos guardados a la vez': { archivo: 'app.js', busca: '  if (guardarOcupado) return;\n', pone: '', prueba: 'tocado dos veces' },
  'un guardado que termina tarde cambia la pantalla': { archivo: 'app.js', busca: '    guardando = null;\n    desocuparGuardar();\n    // El foco', pone: '    desocuparGuardar();\n    // El foco', prueba: 'tocado dos veces' },
  '«Listo» regresa a otra pantalla': { archivo: 'app.js', busca: "alTocar('#copiado', () => { vista = 'historial';", pone: "alTocar('#copiado', () => { vista = 'confirmar';", prueba: '«Listo» siempre regresa' },
  'una repetida en espera no cuenta como oída': { archivo: 'turno.js', busca: 'return c && !c.reciclada ?', pone: 'return c ?', prueba: 'una repetida que espera' },
  'de varios historiales solo se suma el primero': { archivo: 'historial.js', busca: "\\d+)ID:([A-Za-z0-9]*)Control:([0-9a-f]{8})/gi;", pone: "\\d+)ID:([A-Za-z0-9]*)Control:([0-9a-f]{8})/i;", prueba: 'recuperar varios' },
  'no avisa que un historial está dañado': { archivo: 'app.js', busca: "$('que-falta').hidden = !recibido.malos;", pone: '', prueba: 'recuperar varios' },
  'el error al recuperar sale arriba, lejos del botón': { archivo: 'app.js', busca: 'if (leido.error) { errorPegado = leido.error; return; }', pone: 'if (leido.error) { aviso = leido.error; return; }', prueba: 'el error al recuperar' },
  'el recordatorio sigue después de guardar': { archivo: 'app.js', busca: '{ leer(); respaldar(ids); }', pone: '{ leer(); }', prueba: 'recordatorio de guardar' },
  'el recordatorio no se puede descartar': { archivo: 'app.js', busca: '{ leer(); respaldar(oidas()); }', pone: '{ leer(); }', prueba: 'recordatorio de guardar' },
  'cambiar de nivel empieza otra partida': { archivo: 'turno.js', busca: 'cambiar({ nivel })', pone: 'cambiar({ nivel, partida: partidaNueva() })', prueba: 'cambiar a media partida' },
  'el nivel no se recuerda al recargar': { archivo: 'turno.js', busca: 'esTexto(g?.nivel) ? g.nivel : null', pone: 'null', prueba: 'cambiar a media partida' },
  'los niveles se acumulan': { archivo: 'app.js', busca: 'sortearCancion({ canciones: nivel().canciones,', pone: 'sortearCancion({ canciones: datos.niveles.flatMap((n) => n.canciones),', prueba: 'cambiar a media partida' },
  'se ofrece un nivel sin canciones': { archivo: 'canciones.js', busca: 'leidos.filter((n) => n.canciones.length)', pone: 'leidos', prueba: 'el que no tiene canciones no se ofrece, y con' },
  '«Guardar historial» se queda sin responder': { archivo: 'app.js', busca: 'setTimeout(desocuparGuardar, OCUPADO_MS)', pone: 'setTimeout(() => {}, OCUPADO_MS)', prueba: 'vuelve a responder' },
  'un aviso nuevo queda fuera de la vista': { archivo: 'app.js', busca: "$('aviso').scrollIntoView({ block: 'nearest' })", pone: '0', prueba: 'un aviso nuevo queda a la vista' },
  'un nivel mal escrito no se reporta': { archivo: 'canciones.js', busca: '[...filasMalas, ...sinNivel]', pone: '[...filasMalas]', prueba: 'un nivel mal escrito se dice en Inicio' },
  '«Olvidar» no dice por qué no se puede': { archivo: 'app.js', busca: "$('por-que-no').hidden = !porQueNo;", pone: '', prueba: 'desactivado dice por qué' },
  '«Olvidar» activo lleva un motivo que no aplica': { archivo: 'app.js', busca: 'if (listo && !fuera) porQueNo', pone: 'porQueNo', prueba: 'desactivado dice por qué' },
  '«Nueva partida» regala una canción también a quien ya tiene su línea': { archivo: 'app.js', busca: 'La primera canción de un equipo sin tarjetas es de regalo.', pone: 'La primera canción de cada equipo es de regalo.', prueba: 'límite por año' },
  'la lista general sale como error': { archivo: 'canciones.js', busca: '[...niveles.map((n) => n.lista), lista]', pone: 'niveles.map((n) => n.lista)', prueba: 'las canciones de la lista general' },
  'una nota cortada por una coma no se reporta': { archivo: 'canciones.js', busca: 'const sirve = !sobra && ', pone: 'const sirve = ', prueba: 'las canciones de la lista general' },
  '«sin internet» sale en todas las pantallas': { archivo: 'app.js', busca: "|| !['inicio', 'lista', 'juego'].includes(pantalla)", pone: '', prueba: 'en ninguna otra' },
  '«¡Otra, otra!» sin canciones cargadas regresa a Inicio': { archivo: 'app.js', busca: "if (datos.fase === 'cargando') {", pone: 'if (false) {', prueba: 'lo dice y sigue sola' },
  'si un módulo no llega, la página queda vacía': { archivo: 'index.html', busca: "if (e.target.tagName === 'SCRIPT') fallo();", pone: '', prueba: 'si un módulo no llega', vacia: true },
  'si un módulo tarda, la página queda vacía': { archivo: 'index.html', busca: 'setTimeout(fallo, 5000);', pone: '', prueba: 'si un módulo tarda, el mensaje', vacia: true },
  '«No cargó bien» se queda aunque la app llegue tarde': { archivo: 'index.html', busca: 'body:not([data-ver]) #no-cargo', pone: '#no-cargo', prueba: 'si un módulo tarda, el mensaje' },
  '«No cargó bien» se asoma en la carga normal': { archivo: 'index.html', busca: 'setTimeout(fallo, 5000);', pone: 'setTimeout(fallo, 0);', prueba: 'ni un instante' },
  'un título largo se corta': { archivo: 'app.js', busca: "e.style.setProperty('--palabra'", pone: "e.style.setProperty('--nada'", prueba: 'ninguna palabra se parte' },
  'hay animaciones con «reducir movimiento»': { archivo: 'styles.css', busca: '(prefers-reduced-motion: no-preference)', pone: 'all', prueba: 'nada se anima' },
  'un texto con poco contraste': { archivo: 'styles.css', busca: '--rojo: #bc0a1c', pone: '--rojo: #e8283b', prueba: 'contraste de 4.5' },
};

// Los que ya no encuentran su texto porque el código cambió: no descomponen nada.
export const sinTexto = () => Object.keys(SABOTAJES).filter((n) => !readFileSync(join(import.meta.dirname, '..', SABOTAJES[n].archivo), 'utf8').includes(SABOTAJES[n].busca));

export function aplicarSabotaje(archivo, cuerpo) {
  const s = SABOTAJES[process.env.SABOTAJE];
  if (!s || s.archivo !== archivo) return cuerpo;
  if (!cuerpo.includes(s.busca)) throw new Error(`El sabotaje ya no encuentra su texto en ${archivo}`);
  return cuerpo.replace(s.busca, () => s.pone);
}
