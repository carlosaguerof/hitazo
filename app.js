// Las pantallas. Ninguna escribe datos de la canción antes de «revelada»;
// los enlaces para abrirla llevan el ID de Spotify, que no dice cuál es.
import { CONFIG } from './config.js';
import { cargarCanciones } from './canciones.js';
import { cargarFrases } from './frases.js';
import { sortearCancion, quedanTarjetas } from './sorteo.js';
import { estado, leer, puedeSortear, empezar, apartar, retomar, reproducida, revelar, terminar, elegirNivel, nuevaPartida, oidas, sumarHistorial, olvidables, olvidar, sinRespaldo, respaldar, esDeEstaApp, enlaceWeb } from './turno.js';
import { oidasDe, sumar, escribirTexto, leerTexto } from './historial.js';
import { REGLAMENTO } from './reglamento.js';
import { decadaDe, colorDe, banderitas } from './decadas.js';
import { pintarReglamento } from './pintar-reglamento.js';
import { mantener } from './mantener.js';

const $ = (id) => document.getElementById(id);
const todos = (selector) => document.querySelectorAll(selector);
const CALMA_MS = 400;
const OCUPADO_MS = 4000; // lo más que se espera al menú de compartir antes de aceptar otro toque
const FILAS_A_LA_VISTA = 8;
const RECORDAR_CADA = 20; // canciones sin guardar para ofrecer «Guardar historial» en Inicio

let datos = { fase: 'cargando' }; // 'cargando' | 'listo' | 'error'
let frases = new Map(); // las frases de cada año; vacío mientras no lleguen
let explicando = null; // en Revelada, cuál de las dos frases tiene abierta su explicación
let aviso = '';
let vista = null; // pantalla abierta desde Inicio: 'confirmar', 'historial', 'copiar', 'recuperar', 'sumar' u 'olvidar'
let leyendo = false; // el reglamento se abre encima de Inicio o de En juego, sin tocar el turno
let errorPegado = ''; // se muestra junto a «Revisar», donde está el dedo
let recibido = { ids: [], malos: 0 }; // lo que traía el texto pegado, mientras se confirma
let avisoVisto = ''; // el último aviso que ya se llevó a la vista
let guardando = null; // el guardado en camino; al cambiar de pantalla deja de contar
let guardarOcupado = null; // reloj que ignora otro toque en «Guardar historial» mientras el primero contesta
let esperando = false; // se tocó «¡Otra, otra!» antes de que cargaran las canciones
let pantallaPintada = null;
let relojCalma = null;

// --- Niveles ---

// El nivel elegido. Si hoy no se ofrece, el primero que sí; la elección se conserva por si regresa.
const nivel = () => datos.niveles.find((n) => n.lista === estado.nivel) ?? datos.niveles[0];
const hayNiveles = () => datos.fase === 'listo' && datos.niveles.length > 1;
const sinOir = ({ canciones }) => canciones.length - oidasDe(canciones, estado.historial).length;

function pintarNiveles() {
  const varios = hayNiveles();
  $('nivel').hidden = !varios;
  $('marcador').hidden = !varios;
  $('pendiente').hidden = !estado.apartada;
  if (estado.apartada) {
    const deOtro = varios && !nivel().canciones.some((c) => c.id === estado.apartada.cancion.id);
    $('pendiente').textContent = `Quedó una canción lista, sin sonar.${deOtro ? ' El nivel cambia en la siguiente.' : ''}`;
  }
  if (!varios) return;
  // Los botones se conservan entre una pintada y otra, para no perder el foco del que se tocó.
  if ([...$('niveles').children].map((b) => b.dataset.lista).join() !== datos.niveles.map((n) => n.lista).join()) {
    $('niveles').replaceChildren(...datos.niveles.map((n) => {
      const b = document.createElement('button');
      b.dataset.lista = n.lista;
      b.append(document.createElement('b'), document.createElement('small'));
      b.addEventListener('click', accion(() => { leer(); elegirNivel(n.lista); }));
      return b;
    }));
  }
  datos.niveles.forEach((n, i) => {
    const b = $('niveles').children[i];
    b.setAttribute('aria-pressed', n === nivel());
    b.children[0].textContent = `${n.numero} · ${n.nombre}: ${n.dificultad}`;
    b.children[1].textContent = `${sinOir(n)} sin oír`;
  });
  $('marcador').replaceChildren(...datos.niveles.map((n) => {
    const fila = document.createElement('div');
    const [nombre, cuantas] = ['dt', 'dd'].map((e) => document.createElement(e));
    nombre.textContent = `${n.numero} · ${n.nombre}`;
    cuantas.textContent = `${sinOir(n)} de ${n.canciones.length} sin oír`;
    fila.append(nombre, cuantas);
    return fila;
  }));
}

// --- Pintar ---

const contar = (n) => `${n} ${n === 1 ? 'canción' : 'canciones'}`;

const lasPrimeras = (filas) => filas.slice(0, FILAS_A_LA_VISTA).join(', ') + (filas.length > FILAS_A_LA_VISTA ? ` y ${filas.length - FILAS_A_LA_VISTA} más` : '');

const avisoMalos = (n) => (n ? n === 1 ? 'Otro historial está incompleto o cambiado, y no se suma. Vuelve a copiarlo completo.' : `Otros ${n} historiales están incompletos o cambiados, y no se suman. Vuelve a copiarlos completos.` : '');

function pintarDatos() {
  const listo = datos.fase === 'listo';
  const notas = [];
  let cuantas = 'Cargando canciones…';
  if (datos.fase === 'error') cuantas = 'No se pudieron cargar las canciones. Revisa el internet y vuelve a intentar.';
  if (listo) {
    const total = nivel().canciones.length;
    const quedan = sinOir(nivel());
    cuantas = `${quedan === 1 ? 'Queda' : 'Quedan'} ${quedan} de ${total} sin oír`;
    if (datos.sinActualizar) notas.push(`No se pudo actualizar: la lista ${datos.sinActualizar}. Siguen las canciones que ya estaban cargadas.`);
    if (datos.falla && !datos.sinActualizar) notas.push(`La hoja de canciones ${datos.falla}. Se usa la lista de respaldo, que puede no tener los últimos cambios.`);
    if (datos.filasMalas.length) notas.push(`Filas con errores, que no se usan: ${lasPrimeras(datos.filasMalas)}.`);
    if (datos.notasLargas.length) notas.push(`Filas con una nota demasiado larga, que no se muestra: ${lasPrimeras(datos.notasLargas)}.`);
  }
  // Con varios niveles, cada uno lleva su cuenta.
  todos('.cuantas-quedan').forEach((e) => { e.textContent = cuantas; e.hidden = hayNiveles(); });
  pintarNiveles();
  $('datos-nota').textContent = notas.join(' ');
  $('datos-nota').hidden = !notas.length;
  $('actualizar').textContent = datos.fase === 'error' || datos.falla || datos.sinActualizar ? 'Reintentar' : 'Actualizar canciones';
  // Sin hoja configurada no hay nada que actualizar.
  $('actualizar').hidden = datos.fase === 'cargando' || (listo && !CONFIG.hojaCsv);
  const siguiente = document.querySelector('[data-pantalla=inicio] .siguiente');
  siguiente.disabled = !listo && !estado.apartada;
  siguiente.textContent = estado.apartada ? '¡Va la pendiente!' : '¡Que suene!';

  const guardables = oidas();
  todos('.guardar').forEach((b) => { b.disabled = !guardables.length; });
  const deLista = listo ? oidasDe(nivel().canciones, guardables).length : 0;
  const fuera = listo ? olvidables(nivel().canciones.map((c) => c.id)).length : 0;
  $('olvidar').disabled = !fuera;
  // Vacío cuando no aplica: un lector de pantalla lee el motivo aunque esté oculto.
  let porQueNo = '';
  if (listo && !fuera) porQueNo = deLista ? 'Solo han oído la última, y esa se queda para que no salga enseguida.' : 'Todavía no han oído ninguna.';
  $('por-que-no').textContent = porQueNo;
  $('por-que-no').hidden = !porQueNo;
  $('olvidar').textContent = hayNiveles() ? `Olvidar las oídas de ${nivel().nombre}` : 'Olvidar las que ya oímos';
  $('que-olvida').textContent = `De ${hayNiveles() ? nivel().nombre : 'esta lista'} ya oyeron ${contar(deLista)}: ${fuera} ${fuera === 1 ? 'podrá' : 'podrán'} volver a salir.${hayNiveles() ? ' Los otros niveles no cambian.' : ''}`;
  const { nuevas } = sumar(estado.historial, recibido.ids);
  $('que-trae').textContent = `${recibido.historiales > 1 ? `Son ${recibido.historiales} historiales. Traen` : 'Trae'} ${contar(recibido.ids.length)}: ${nuevas} ${nuevas === 1 ? 'nueva' : 'nuevas'} para este celular.`;
  $('que-falta').textContent = avisoMalos(recibido.malos);
  $('que-falta').hidden = !recibido.malos;
  const pendientes = sinRespaldo().length;
  $('recordatorio').hidden = pendientes < RECORDAR_CADA;
  $('sin-guardar').textContent = `Hay ${contar(pendientes)} sin guardar en el historial.`;
}

// El año con el color y la banderita de su tarjeta impresa, para encontrarla en la mesa.
function pintarAnio(anio) {
  const seccion = document.querySelector('[data-pantalla=revelada]');
  const letrero = seccion.querySelector('.anio');
  if (letrero.textContent === (anio ?? '')) return;
  letrero.textContent = anio ?? '';
  letrero.style.color = anio ? colorDe(decadaDe(anio)) : '';
  seccion.querySelector('.tira').replaceChildren(...(anio ? [banderitas(CONFIG.anios, decadaDe(anio))] : []));
}

// Las frases del año, una por tarjeta. Antes de revelar no están en la página, porque dirían el año.
const LUGARES = [1, 2].map((n) => ({ boton: $(`frase-${n}`), globo: $(`explicacion-${n}`) }));
function pintarFrases(anio) {
  const suyas = frases.get(anio) ?? [];
  $('del-anio').hidden = !suyas.length;
  LUGARES.forEach(({ boton, globo }, i) => {
    const abierta = explicando === i;
    boton.hidden = !suyas[i];
    boton.firstElementChild.textContent = suyas[i]?.frase ?? '';
    boton.setAttribute('aria-expanded', abierta);
    globo.textContent = suyas[i]?.explicacion ?? '';
    globo.hidden = !abierta;
  });
}

// Si «¡Otra, otra!» no cabe en la pantalla, achica el año, el título y el artista lo necesario. Si ni así cabe (el celular acostado), los deja grandes.
function ajustar() {
  const seccion = document.querySelector('[data-pantalla=revelada]');
  if (seccion.hidden) return;
  // No `innerHeight`: mientras el año cae agrandado, el celular la reporta más alta de lo que es.
  const { clientHeight } = document.documentElement;
  const cabe = (talla) => {
    seccion.style.setProperty('--talla', talla);
    return seccion.querySelector('.siguiente').getBoundingClientRect().bottom + scrollY <= clientHeight - 5;
  };
  if (![1, .95, .9, .85, .8, .75, .7, .65].some(cabe)) cabe(1);
}

// styles.css ajusta la letra al largo del texto y de su palabra más larga, para no cortar ninguna.
function medir(e) {
  const texto = e.textContent;
  e.style.setProperty('--raiz', Math.sqrt(texto.length || 1).toFixed(1));
  e.style.setProperty('--palabra', Math.max(1, ...texto.split(/\s+/).map((p) => p.length)));
}

function pintar() {
  const { turno } = estado;
  const pantalla = leyendo ? 'reglamento' : turno?.fase ?? vista ?? 'inicio';
  document.body.dataset.ver = pantalla; // el color de fondo de cada pantalla
  todos('section').forEach((s) => { s.hidden = s.dataset.pantalla !== pantalla; });
  $('sin-internet').hidden = navigator.onLine || !['inicio', 'lista', 'juego'].includes(pantalla);
  $('aviso').textContent = aviso;
  $('aviso').hidden = !aviso;
  $('error-pegado').textContent = errorPegado;
  $('error-pegado').hidden = !errorPegado;
  pintarDatos();

  todos('.enlace-web').forEach((e) => {
    if (e.closest('section').dataset.pantalla === pantalla) e.href = enlaceWeb(turno.cancion.id); else e.removeAttribute('href');
  });
  $('reciclada').hidden = !turno?.reciclada;

  const cancion = pantalla === 'revelada' ? turno.cancion : null;
  pintarAnio(cancion?.anio);
  if (!cancion) explicando = null;
  pintarFrases(cancion?.anio);
  $('nota-anio').textContent = cancion?.nota ?? '';
  $('nota-anio').hidden = !cancion?.nota;
  $('titulo').textContent = cancion?.titulo ?? '';
  $('artista').textContent = cancion?.artista ?? '';
  ['titulo', 'artista'].forEach((id) => medir($(id)));
  ajustar();

  if (pantalla !== pantallaPintada) {
    guardando = null;
    desocuparGuardar();
    // El foco va al encabezado: los lectores de pantalla lo anuncian y un Enter sostenido no activa nada.
    if (pantallaPintada) {
      calmar();
      document.querySelector(`[data-pantalla=${pantalla}] h1`).focus({ preventScroll: true });
      scrollTo(0, 0);
    }
    pantallaPintada = pantalla;
  }
  // Un aviso nuevo se ve aunque la pantalla esté deslizada.
  if (aviso && aviso !== avisoVisto) $('aviso').scrollIntoView({ block: 'nearest' });
  avisoVisto = aviso;
}

// --- Canciones ---

async function cargar() {
  const antes = datos;
  datos = { fase: 'cargando' };
  pintar();
  try {
    const nuevos = await cargarCanciones(CONFIG);
    // Si la hoja falla al actualizar, valen más las canciones que ya se habían leído de ella que el respaldo.
    datos = nuevos.falla && antes.origen === 'hoja' ? { ...antes, sinActualizar: nuevos.falla } : { fase: 'listo', ...nuevos };
  } catch (e) {
    datos = antes.fase === 'listo' ? { ...antes, sinActualizar: e.message } : { fase: 'error' };
  }
  if (esperando && estado.turno?.fase === 'revelada') seguir(); else pintar();
}

// Se piden mientras no haya. Puede haber dos descargas a la vez: la que falla no borra lo que trajo la otra.
async function traerFrases() {
  if (frases.size) return;
  const nuevas = await cargarFrases();
  if (!nuevas.size) return;
  frases = nuevas;
  pintar();
}

// Sortea la que sigue. No hace nada si ya hay una canción sin revelar.
function sacar() {
  leer(); // otra pestaña pudo haber sorteado
  if (!puedeSortear()) return;
  if (datos.fase === 'cargando') { esperando = true; aviso = 'Cargando las canciones… La siguiente sale en cuanto lleguen.'; return; }
  if (datos.fase !== 'listo') { terminar(); return; } // Inicio dice qué falló y ofrece reintentar
  const salio = sortearCancion({ canciones: nivel().canciones, historial: estado.historial, partida: estado.partida, maximo: CONFIG.maximoPorAnio });
  if (salio) { empezar(salio); return; }
  terminar();
  const otro = datos.niveles.some((n) => n !== nivel() && quedanTarjetas(n.canciones, estado.partida, CONFIG.maximoPorAnio));
  aviso = otro ? 'Ya se usaron las tarjetas de todos los años de este nivel. Para seguir, cambia de nivel o empieza una partida nueva.'
    : 'Ya se usaron las tarjetas de todos los años que quedaban. Para seguir, empieza una partida nueva.';
}

// --- Botones ---

// El segundo toque de un doble toque cae en la pantalla nueva. Una capa transparente lo recibe
// por un instante, para que no abra Spotify sin querer.
function calmar() {
  $('calma').hidden = false;
  clearTimeout(relojCalma);
  relojCalma = setTimeout(() => { $('calma').hidden = true; }, CALMA_MS);
}

// `avisoVisto` se borra para que el mismo aviso, repetido por otro toque, vuelva a quedar a la vista.
const accion = (hacer) => () => { aviso = ''; avisoVisto = ''; errorPegado = ''; esperando = false; hacer(); pintar(); };
const alTocar = (selector, hacer) => todos(selector).forEach((b) => b.addEventListener('click', accion(hacer)));

const seguir = accion(() => { leer(); if (estado.apartada) retomar(); else sacar(); });
todos('.siguiente').forEach((b) => b.addEventListener('click', seguir));
alTocar('#volver', apartar);
alTocar('#nueva', () => { vista = 'confirmar'; });
alTocar('#no-confirmar', () => { vista = null; });
alTocar('#confirmar', () => { vista = null; nuevaPartida(); aviso = 'Partida nueva. La primera canción de un equipo sin tarjetas es de regalo.'; });
$('actualizar').addEventListener('click', () => { aviso = ''; cargar(); traerFrases(); });

// En iPhone, solo el toque directo a un enlace nativo abre la app de Spotify sin pedir permiso
// (iterations/v1/manifest.md). El navegador lo sigue por su cuenta: aquí solo se guarda el turno.
todos('.enlace-web').forEach((a) => {
  a.addEventListener('click', () => {
    aviso = '';
    reproducida();
    // Se pinta después para no esconder el enlace mientras el celular lo abre.
    setTimeout(pintar, 300);
  });
  // Dejar presionado un enlace muestra una vista previa con el nombre de la canción.
  a.addEventListener('contextmenu', (e) => e.preventDefault());
});
mantener($('revelar'), accion(revelar));
// Se abre una explicación a la vez. Se cierra tocando su frase o la explicación misma.
LUGARES.forEach(({ boton, globo }, i) => [boton, globo].forEach((e) => e.addEventListener('click', () => {
  explicando = explicando === i ? null : i;
  pintar();
  if (explicando !== null) globo.scrollIntoView({ block: 'nearest' });
})));
alTocar('.inicio', () => { vista = null; terminar(); });

// --- Reglamento ---

const secciones = pintarReglamento($('reglamento'), REGLAMENTO);
const indice = document.createElement('nav');
indice.setAttribute('aria-label', 'Secciones');
indice.append(...secciones.map((h2) => {
  h2.tabIndex = -1;
  const b = document.createElement('button');
  b.textContent = h2.textContent;
  b.addEventListener('click', () => { h2.focus({ preventScroll: true }); h2.scrollIntoView(); });
  return b;
}));
document.querySelector('#reglamento h1').after(indice);
document.querySelector('#reglamento h1').tabIndex = -1;
alTocar('.reglas', () => { leyendo = true; });
alTocar('#cerrar-reglas', () => { leyendo = false; });

// --- Historial ---

function olvidarPegado() {
  recibido = { ids: [], malos: 0 };
  $('texto-pegado').value = '';
}

// Compartir y copiar solo existen en direcciones seguras (https). Devuelve cómo salió el texto:
// 'enviado', 'copiado', 'cancelado', o null si no se pudo.
async function sacarTexto(texto, sigueAqui) {
  if (navigator.share) {
    try {
      await navigator.share({ text: texto });
      return 'enviado';
    } catch (e) {
      if (e.name === 'AbortError' || !sigueAqui()) return 'cancelado'; // cerró el menú de compartir o se fue
    }
  }
  try {
    await navigator.clipboard.writeText(texto);
    return 'copiado';
  } catch { return null; }
}

// Se acepta otro toque en «Guardar historial». El guardado anterior sigue en camino: si contesta, cuenta.
function desocuparGuardar() { clearTimeout(guardarOcupado); guardarOcupado = null; }

// Un guardado a la vez, salvo que el menú de compartir no conteste. Si la persona ya se fue a otra pantalla,
// no le cambia nada de lo que ve.
async function guardarFuera() {
  if (guardarOcupado) return;
  guardarOcupado = setTimeout(desocuparGuardar, OCUPADO_MS);
  const este = {};
  guardando = este;
  aviso = '';
  avisoVisto = '';
  pintar();
  const ids = oidas();
  const texto = escribirTexto(ids);
  const salio = await sacarTexto(texto, () => guardando === este);
  if (salio === 'enviado' || salio === 'copiado') { leer(); respaldar(ids); }
  if (guardando === este) {
    guardando = null;
    desocuparGuardar();
    if (salio === 'enviado') aviso = 'Historial enviado. Para recuperarlo, pega ese texto en «Recuperar historial».';
    if (salio === 'copiado') aviso = 'Historial copiado. Pégalo en Notas o en un chat contigo.';
    if (!salio) { $('texto-historial').value = texto; vista = 'copiar'; } // queda el recuadro
  }
  pintar();
}

function copiarRecuadro() {
  const recuadro = $('texto-historial');
  recuadro.focus({ preventScroll: true });
  recuadro.setSelectionRange(0, recuadro.value.length);
  // execCommand es antiguo, pero es lo único que copia en una dirección http.
  let copio = false;
  try { copio = document.execCommand('copy'); } catch { /* queda copiarlo a mano */ }
  aviso = copio ? 'Copiado. Pégalo en Notas o en un chat contigo.' : 'No se pudo copiar solo. Deja presionado el texto, elige «Seleccionar todo» y luego «Copiar».';
}

todos('.guardar').forEach((b) => b.addEventListener('click', guardarFuera));
// También avisa si la persona seleccionó y copió a mano. Una parte del texto no cuenta.
$('texto-historial').addEventListener('copy', ({ target: t }) => {
  if (t.selectionEnd - t.selectionStart < t.value.length) return;
  leer();
  respaldar(leerTexto(t.value).ids);
});
$('copiar').addEventListener('click', () => { avisoVisto = ''; copiarRecuadro(); pintar(); });
alTocar('#copiado', () => { vista = 'historial'; $('texto-historial').value = ''; });
alTocar('#descartar', () => { leer(); respaldar(oidas()); });
alTocar('#abrir-historial', () => { vista = 'historial'; });
alTocar('.al-historial', () => { vista = 'historial'; olvidarPegado(); });
alTocar('#recuperar', () => { vista = 'recuperar'; });
alTocar('#revisar', () => {
  const leido = leerTexto($('texto-pegado').value);
  if (leido.error) { errorPegado = leido.error; return; }
  leer();
  if (!sumar(estado.historial, leido.ids).nuevas) {
    errorPegado = `Trae ${contar(leido.ids.length)} y todas ya están en este celular. No hay nada que sumar. ${avisoMalos(leido.malos)}`.trim();
    return;
  }
  recibido = leido;
  vista = 'sumar';
});
// El mensaje queda a la vista aunque la pantalla esté deslizada.
$('revisar').addEventListener('click', () => $('error-pegado').scrollIntoView({ block: 'nearest' }));
alTocar('#sumar', () => {
  leer(); // otra pestaña pudo haber sorteado
  const { historial, nuevas } = sumar(estado.historial, recibido.ids);
  sumarHistorial(historial, recibido.ids);
  aviso = `Listo: se ${nuevas === 1 ? 'sumó' : 'sumaron'} ${contar(nuevas)}.`;
  vista = 'historial';
  olvidarPegado();
});
alTocar('#olvidar', () => { vista = 'olvidar'; });
alTocar('#si-olvidar', () => {
  leer();
  if (datos.fase === 'listo') olvidar(nivel().canciones.map((c) => c.id));
  aviso = 'Listo: esas canciones pueden volver a salir.';
  vista = 'historial';
});

// --- Salir y volver ---

function volver() { leer(); pintar(); traerFrases(); }
document.addEventListener('visibilitychange', () => { if (document.hidden) return; desocuparGuardar(); volver(); });
addEventListener('pageshow', (e) => { if (e.persisted) volver(); });
// Otra pestaña con el juego abierto cambió el turno.
addEventListener('storage', (e) => { if (esDeEstaApp(e.key)) volver(); });
// Solo al cambiar el ancho: las barras de Safari cambian el alto al deslizar, y la letra brincaría.
let anchoVisto = document.documentElement.clientWidth;
addEventListener('resize', () => {
  const { clientWidth } = document.documentElement;
  if (clientWidth === anchoVisto) return;
  anchoVisto = clientWidth;
  ajustar();
});
document.fonts.ready.then(ajustar);
addEventListener('online', () => { pintar(); traerFrases(); });
addEventListener('offline', () => {
  pintar();
  // Sin mover la pantalla bajo el dedo de quien está presionando un botón.
  if (!document.querySelector('.presionando')) $('sin-internet').scrollIntoView({ block: 'nearest' });
});

document.querySelector('[data-pantalla=inicio] .tira').append(banderitas(CONFIG.anios));
leer();
cargar();
traerFrases();
