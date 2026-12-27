// Lee la lista de canciones: primero la hoja publicada y, si falla, el respaldo.
// La columna `carta` es solo el número de la canción: la app no la usa.
const COLUMNAS = ['lista', 'titulo', 'artista', 'anio', 'spotify_url'];
const NOTA_MAXIMA = 60; // letras de la columna opcional `nota`, que solo se lee al revelar
const ESPERA_MS = 8000;

export const idDeSpotify = (texto) => (String(texto).match(/track[/:]([A-Za-z0-9]{22})(?![A-Za-z0-9])/) || [])[1] || null;

// Lector de CSV con comillas, comas y saltos de línea dentro de un campo, BOM y CRLF.
export function leerCsv(texto) {
  const t = texto.replace(/^\uFEFF/, '');
  const filas = [];
  let fila = [];
  let i = 0;
  while (i < t.length) {
    let campo = '';
    let resto = i;
    if (t[i] === '"') {
      let j = i + 1;
      let cerrado = false;
      let valor = '';
      while (j < t.length && !cerrado) {
        if (t[j] !== '"') valor += t[j++];
        else if (t[j + 1] === '"') { valor += '"'; j += 2; } else { cerrado = true; j++; }
      }
      // Una comilla que nunca se cierra se toma como texto, para no tragarse las demás filas.
      if (cerrado) { campo = valor; resto = j; }
    }
    let fin = resto;
    while (fin < t.length && !',\r\n'.includes(t[fin])) fin++;
    fila.push(campo + t.slice(resto, fin));
    if (t[fin] === ',') {
      i = fin + 1;
      if (i === t.length) fila.push('');
      continue;
    }
    filas.push(fila);
    fila = [];
    i = fin + (t[fin] === '\r' && t[fin + 1] === '\n' ? 2 : 1);
  }
  if (fila.length) filas.push(fila);
  return filas;
}

// Las filas del archivo, sin las vacías: { numero, dato, sobra }. `dato` da el valor de una columna; `sobra` dice si hay
// texto después de la última columna: casi siempre, una coma sin comillas que partió un dato en dos.
function leerFilas(texto) {
  const [encabezado = [], ...filas] = leerCsv(texto);
  const nombres = encabezado.map((c) => c.trim().toLowerCase());
  const lugar = Object.fromEntries([...COLUMNAS, 'nota'].map((c) => [c, nombres.indexOf(c)]));
  if (COLUMNAS.some((c) => lugar[c] === -1)) throw new Error('no trae las columnas de la lista');
  const conTexto = (celdas) => !!celdas.join('').trim();
  const ancho = nombres.findLastIndex(Boolean) + 1;
  return filas.map((fila, i) => ({ numero: i + 2, vacia: !conTexto(fila), sobra: conTexto(fila.slice(ancho)), dato: (c) => (fila[lugar[c]] ?? '').trim() })).filter((f) => !f.vacia);
}

// Las canciones de una lista, que puede no tener ninguna, y los números de las filas que no se pudieron usar.
// `anios` es el rango de las tarjetas impresas: [primero, último].
function leerLista(filas, lista, anios) {
  const canciones = new Map();
  const filasMalas = [];
  const notasLargas = []; // la canción sí se usa, pero sin su nota
  filas.forEach(({ numero, dato, sobra }) => {
    if (dato('lista') !== lista) return;
    const cancion = { id: idDeSpotify(dato('spotify_url')), titulo: dato('titulo'), artista: dato('artista'), anio: dato('anio') };
    const sirve = !sobra && cancion.id && cancion.titulo && cancion.artista && /^\d{4}$/.test(cancion.anio)
      && cancion.anio >= anios[0] && cancion.anio <= anios[1];
    // Si una canción se repite, vale la primera fila.
    if (!sirve || canciones.has(cancion.id)) { filasMalas.push(numero); return; }
    const nota = dato('nota');
    if (nota.length > NOTA_MAXIMA) notasLargas.push(numero); else if (nota) cancion.nota = nota;
    canciones.set(cancion.id, cancion);
  });
  return { canciones: [...canciones.values()], filasMalas, notasLargas };
}

export function leerCanciones(texto, lista, anios) {
  const leida = leerLista(leerFilas(texto), lista, anios);
  if (!leida.canciones.length) throw new Error(`no trae canciones de la lista «${lista}»`);
  return leida;
}

// Los niveles que sí traen canciones, en su orden. Si no hay ninguno, la lista única, sin nombre.
export function leerNiveles(texto, { niveles, lista, anios }) {
  const filas = leerFilas(texto);
  const leidos = niveles.map((n, i) => ({ numero: i + 1, ...n, ...leerLista(filas, n.lista, anios) }));
  const filasMalas = leidos.flatMap((n) => n.filasMalas);
  const conCanciones = leidos.filter((n) => n.canciones.length).map(({ filasMalas: _, notasLargas: __, ...n }) => n);
  const enOrden = (numeros) => numeros.sort((a, b) => a - b);
  if (conCanciones.length) {
    // Una lista que no está en config.js suele ser un error de dedo: sin este aviso, la canción faltaría en silencio.
    const conocidas = [...niveles.map((n) => n.lista), lista];
    const sinNivel = filas.filter(({ dato }) => !conocidas.includes(dato('lista'))).map((f) => f.numero);
    return { niveles: conCanciones, filasMalas: enOrden([...filasMalas, ...sinNivel]), notasLargas: enOrden(leidos.flatMap((n) => n.notasLargas)) };
  }
  const unica = leerCanciones(texto, lista, anios);
  return { niveles: [{ lista, canciones: unica.canciones }], filasMalas: enOrden([...filasMalas, ...unica.filasMalas]), notasLargas: unica.notasLargas };
}

export async function traerTexto(url) {
  let respuesta;
  try { respuesta = await fetch(url, { cache: 'no-cache', signal: AbortSignal.timeout(ESPERA_MS) }); } catch { throw new Error('no respondió'); }
  if (!respuesta.ok) throw new Error('no respondió');
  try { return await respuesta.text(); } catch { throw new Error('no respondió'); }
}

const traer = async (url, config) => leerNiveles(await traerTexto(url), config);

// Devuelve { niveles, filasMalas, notasLargas, origen, falla }.
// `falla` dice por qué no se usó la hoja; queda en null si no hay hoja configurada.
export async function cargarCanciones(config) {
  const { hojaCsv, respaldoCsv } = config;
  let falla = null;
  if (hojaCsv) {
    try { return { ...await traer(hojaCsv, config), origen: 'hoja', falla }; } catch (e) { falla = e.message; }
  }
  return { ...await traer(respaldoCsv, config), origen: 'respaldo', falla };
}
