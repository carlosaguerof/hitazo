// El turno, la partida y el historial, guardados en el celular para que sobrevivan
// si la página se recarga al volver de Spotify.
//   turno: null en Inicio, o { fase, cancion, reciclada }, con fase 'lista', 'juego' o 'revelada'
//   apartada: { cancion, reciclada } si se volvió a Inicio sin reproducirla; es la que sigue
//   nivel: la `lista` que se eligió en Inicio, o null. La partida y el historial son los mismos en todos
//   respaldadas: ID que ya se guardaron fuera del celular, o cuyo recordatorio se descartó
// La canción se guarda con el turno: se revela la que sonó aunque cambie el catálogo o no haya internet.
import { partidaNueva, contarAnio } from './sorteo.js';

const CLAVE = 'hitazo-app-v1';
const esTexto = (v) => typeof v === 'string' && v !== '';
const sonTextos = (v) => Array.isArray(v) && v.every(esTexto);

export const estado = { turno: null, apartada: null, partida: partidaNueva(), historial: [], respaldadas: [], nivel: null };
let almacen = true;

const cancionValida = (c) => !!c && (c.nota === undefined || esTexto(c.nota)) && /^[A-Za-z0-9]{22}$/.test(c.id) && [c.titulo, c.artista, c.anio].every(esTexto);
const turnoValido = (t) => !!t && ['lista', 'juego', 'revelada'].includes(t.fase) && cancionValida(t.cancion);
const partidaValida = (p) => !!p && !!p.anios && Object.values(p.anios).every(Number.isInteger);

export function leer() {
  if (!almacen) return;
  let g = null;
  try { g = JSON.parse(localStorage.getItem(CLAVE)); } catch { /* dañado o sin permiso: se empieza de cero */ }
  // Cada parte se revisa por separado: si una se dañó, las otras se conservan.
  estado.turno = turnoValido(g?.turno) ? g.turno : null;
  estado.apartada = cancionValida(g?.apartada?.cancion) ? g.apartada : null;
  estado.partida = partidaValida(g?.partida) ? { ...g.partida, ids: sonTextos(g.partida.ids) ? g.partida.ids : [] } : partidaNueva();
  estado.historial = sonTextos(g?.historial) ? g.historial : [];
  estado.respaldadas = sonTextos(g?.respaldadas) ? g.respaldadas : [];
  estado.nivel = esTexto(g?.nivel) ? g.nivel : null;
}

function cambiar(cambios) {
  Object.assign(estado, cambios);
  // Si el navegador no deja guardar, todo sigue en memoria.
  try { localStorage.setItem(CLAVE, JSON.stringify(estado)); } catch { almacen = false; }
}

const fase = () => estado.turno?.fase;
// Con una canción sin revelar no se sortea otra.
export const puedeSortear = () => !['lista', 'juego'].includes(fase());

// `sorteo` es lo que devuelve sorteo.js. Se guarda completo antes de pintar.
export const empezar = ({ cancion, historial, partida, reciclada }) => cambiar({ turno: { fase: 'lista', cancion, reciclada }, historial, partida });
// Volver a Inicio con la canción lista no la gasta ni sortea otra.
export function apartar() {
  if (fase() !== 'lista') return;
  const { cancion, reciclada } = estado.turno;
  cambiar({ turno: null, apartada: { cancion, reciclada } });
}
export const retomar = () => cambiar({ turno: { fase: 'lista', ...estado.apartada }, apartada: null });
export const reproducida = () => cambiar({ turno: { ...estado.turno, fase: 'juego' } });
export function revelar() {
  if (fase() !== 'juego') return;
  cambiar({ turno: { ...estado.turno, fase: 'revelada' }, partida: contarAnio(estado.partida, estado.turno.cancion.anio) });
}
export const elegirNivel = (nivel) => cambiar({ nivel });
export const terminar = () => cambiar({ turno: null });
// La canción que espera en Inicio pasa a la partida nueva.
export const nuevaPartida = () => cambiar({ turno: null, partida: { ...partidaNueva(), ids: estado.apartada ? [estado.apartada.cancion.id] : [] } });

// --- Historial ---

// La canción sorteada que falta revelar: la del turno en curso o la que espera en Inicio.
const enCurso = () => (['lista', 'juego'].includes(fase()) ? estado.turno : estado.apartada);
// Lo ya oído. La canción en curso solo cuenta si es repetida: si no, nadie sabe todavía cuál es.
export function oidas() {
  const c = enCurso();
  return c && !c.reciclada ? estado.historial.filter((id) => id !== c.cancion.id) : estado.historial;
}
// Suma lo recuperado. Como viene de un texto guardado, no hay que recordar guardarlo.
export const sumarHistorial = (historial, recibidas) => cambiar({ historial, respaldadas: [...new Set([...estado.respaldadas, ...recibidas])] });
// Las que sí se olvidarían. Se quedan la canción en curso y la última oída, para que no salgan enseguida.
export function olvidables(ids) {
  const actual = enCurso()?.cancion.id;
  const ultima = estado.historial.filter((id) => id !== actual).at(-1);
  return estado.historial.filter((id) => ids.includes(id) && id !== actual && id !== ultima);
}
export function olvidar(ids) {
  const fuera = olvidables(ids);
  const quedan = (lista) => lista.filter((id) => !fuera.includes(id));
  cambiar({ historial: quedan(estado.historial), respaldadas: quedan(estado.respaldadas) });
}
export const sinRespaldo = () => oidas().filter((id) => !estado.respaldadas.includes(id));
export const respaldar = (ids) => cambiar({ respaldadas: ids });

export const esDeEstaApp = (clave) => clave === CLAVE || clave === null;
export const enlaceWeb = (id) => `https://open.spotify.com/track/${id}`;
