// Las dos frases de cada año, una por tarjeta, con su explicación. Salen de data/frases.csv, el mismo archivo de las tarjetas impresas.
import { leerCsv, traerTexto } from './canciones.js';

// Un Map de año a la lista de sus frases, { frase, explicacion }, en el orden del archivo. Si el archivo no sirve, sale vacío.
export function leerFrases(texto) {
  const [encabezado = [], ...filas] = leerCsv(texto);
  const [anio, frase, explicacion] = ['anio', 'frase', 'explicacion'].map((c) => encabezado.indexOf(c));
  const dato = (fila, lugar) => (fila[lugar] ?? '').trim();
  const porAnio = new Map();
  for (const fila of filas) {
    if (!dato(fila, frase) || !dato(fila, explicacion)) continue;
    const suyas = porAnio.get(dato(fila, anio)) ?? [];
    porAnio.set(dato(fila, anio), [...suyas, { frase: dato(fila, frase), explicacion: dato(fila, explicacion) }]);
  }
  return porAnio;
}

// Son un adorno: si no llegan, la partida sigue igual, sin ellas.
export async function cargarFrases() {
  try { return leerFrases(await traerTexto('data/frases.csv')); } catch { return new Map(); }
}
