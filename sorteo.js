// Qué canción o qué año sigue. No sabe de pantallas ni guarda nada: recibe el estado y devuelve el nuevo.
//   historial: ID de Spotify de las canciones que ya salieron, ordenados por la última vez que salió cada una
//   partida: { anios: { 1990: 2 }, ids: [...] }; tarjetas usadas de cada año y canciones que ya salieron en ella
// `azar` funciona como Math.random; las pruebas pasan el suyo.
export const partidaNueva = () => ({ anios: {}, ids: [] });

export const contarAnio = (partida, anio) => ({ ...partida, anios: { ...partida.anios, [anio]: (partida.anios[anio] ?? 0) + 1 } });

const alguno = (lista, azar) => lista[Math.floor(azar() * lista.length)];

// Primero la década, todas con la misma probabilidad; después una canción de esa década.
function porDecada(canciones, azar) {
  const decada = (c) => Math.floor(c.anio / 10);
  const elegida = alguno([...new Set(canciones.map(decada))], azar);
  return alguno(canciones.filter((c) => decada(c) === elegida), azar);
}

const conTarjeta = (canciones, partida, maximo) => canciones.filter((c) => (partida.anios[c.anio] ?? 0) < maximo);

// Si todavía hay algún año con tarjeta entre estas canciones.
export const quedanTarjetas = (canciones, partida, maximo) => conTarjeta(canciones, partida, maximo).length > 0;

// Devuelve { cancion, historial, partida, reciclada }, o null solo si ningún año tiene tarjeta disponible.
export function sortearCancion({ canciones, historial, partida, maximo, azar = Math.random }) {
  const cuando = new Map(historial.map((id, i) => [id, i])); // mientras más alto, más reciente
  const oida = (c) => cuando.has(c.id);
  const deEsta = (c) => partida.ids.includes(c.id);
  const posibles = conTarjeta(canciones, partida, maximo);
  if (!posibles.length) return null;
  // El tercio que hace más tiempo no sale. Si hay dos o más, la última que salió nunca entra.
  const masAntiguas = (grupo) => grupo.sort((a, b) => (cuando.get(a.id) ?? -1) - (cuando.get(b.id) ?? -1)).slice(0, Math.ceil(grupo.length / 3));
  // El primer grupo que no esté vacío: las que nadie ha oído, las de otras partidas y las de esta.
  const candidatas = [
    posibles.filter((c) => !oida(c) && !deEsta(c)),
    masAntiguas(posibles.filter((c) => oida(c) && !deEsta(c))),
    masAntiguas(posibles.filter(deEsta)),
  ].find((grupo) => grupo.length);
  const cancion = porDecada(candidatas, azar);
  const alFinal = (ids) => [...ids.filter((id) => id !== cancion.id), cancion.id];
  // La que sale pasa al final. Nada más se mueve ni se borra: ahí está también lo oído en otras listas.
  return { cancion, historial: alFinal(historial), partida: { ...partida, ids: alFinal(partida.ids) }, reciclada: oida(cancion) };
}
