// El historial: los ID de Spotify de las canciones que ya salieron, de la más antigua a la más reciente.
// Aquí se cuenta, se suma y se convierte en texto para guardarlo fuera del celular. No sabe de pantallas.
const VERSION = 1;

// Las canciones de una lista que ya salieron. Cada lista lleva su propia cuenta sobre el mismo historial.
export function oidasDe(canciones, historial) {
  const oidas = new Set(historial);
  return canciones.filter((c) => oidas.has(c.id)).map((c) => c.id);
}

// Suma, no reemplaza. Las nuevas quedan como las más antiguas: no se sabe cuándo salieron,
// y lo que ya estaba en este celular suele ser lo último que se oyó.
export function sumar(historial, ids) {
  const nuevas = ids.filter((id) => !historial.includes(id));
  return { historial: [...nuevas, ...historial], nuevas: nuevas.length };
}

// Detecta un ID cambiado o cortado (FNV-1a de 32 bits).
function control(ids) {
  let h = 0x811c9dc5;
  for (const letra of ids.join('')) h = Math.imul(h ^ letra.charCodeAt(0), 0x01000193);
  return (h >>> 0).toString(16).padStart(8, '0');
}

// Solo ID, sin títulos: quien lo lea no se entera de qué canciones hay.
export function escribirTexto(ids, hoy = new Date()) {
  const dos = (n) => String(n).padStart(2, '0');
  const fecha = `${hoy.getFullYear()}-${dos(hoy.getMonth() + 1)}-${dos(hoy.getDate())}`;
  return `Historial de Hitazo\nVersión: ${VERSION}\nFecha: ${fecha}\nCanciones: ${ids.length}\nID:\n${ids.join(' ')}\nControl: ${control(ids)}`;
}

const BLOQUE = /HistorialdeHitazoVersión:(\d+)Fecha:([\d-]+)Canciones:(\d+)ID:([A-Za-z0-9]*)Control:([0-9a-f]{8})/gi;
const veces = (texto, patron) => (texto.match(patron) ?? []).length;

// Devuelve { ids, historiales, malos } o { error }. Los espacios y saltos de línea no cuentan, ni siquiera
// a media palabra: cada ID mide 22 letras. Puede haber varios historiales, y texto antes, en medio y después,
// como el nombre y la hora de WhatsApp. `malos` es cuántos no se pudieron leer.
export function leerTexto(texto) {
  const t = texto.normalize('NFC').replace(/[\s\p{Cf}]/gu, '');
  if (!t) return { error: 'Pega primero el texto del historial.' };
  const buenos = [];
  const resto = t.replace(BLOQUE, (bloque, version, fecha, cuantas, letras, clave) => {
    const ids = letras.match(/.{1,22}/g) ?? [];
    if (Number(version) > VERSION || !ids.length || ids.length !== Number(cuantas) || control(ids) !== clave.toLowerCase()) return `|${bloque}|`;
    buenos.push({ fecha, ids });
    return '|';
  });
  // Lo que quedó fuera de los historiales buenos no debe traer pedazos de otro.
  const malos = resto.split('|').reduce((n, parte) => n + Math.max(veces(parte, /HistorialdeHitazo/gi), veces(parte, /Canciones:\d+ID:/gi), veces(parte, /Control:[0-9a-f]{8}/gi)), 0);
  if (buenos.length) {
    // Del más viejo al más nuevo. Una canción que está en varios queda donde salió la última vez.
    const ids = buenos.sort((a, b) => a.fecha.localeCompare(b.fecha)).flatMap((b) => b.ids);
    return { ids: [...new Set(ids.reverse())].reverse(), historiales: buenos.length, malos };
  }
  if (!malos) return { error: 'Ese texto no es un historial de Hitazo. Pégalo completo, desde «Historial de Hitazo».' };
  if (Number(t.match(/HistorialdeHitazoVersión:(\d+)Fecha:/i)?.[1]) > VERSION) return { error: 'Ese historial es de una versión más nueva de Hitazo. Actualiza la página y vuelve a intentar.' };
  return { error: 'El historial está incompleto o cambiado. Vuelve a copiarlo completo. No se cambió nada.' };
}
