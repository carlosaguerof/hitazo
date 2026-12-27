// Fotografía cada pantalla en cuatro tamaños de celular (390 × 664 es un iPhone con las barras de Safari), con títulos cortos y largos, y arma una hoja por tamaño:
//   node pruebas/capturas.mjs <carpeta> [320x568 390x844…]
// Si una pantalla no cabe completa, la foto que termina en «-abajo» es el resto. Las canciones son inventadas.
import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { escribirTexto } from '../historial.js';
import { leerFrases } from '../frases.js';
import { abrirChrome, csvCanario, idCanario, pausa } from './navegador.mjs';

const [carpeta, ...anchos] = process.argv.slice(2);
if (!carpeta) { console.error('Falta la carpeta donde guardar las capturas.'); process.exit(1); }
const TAMANOS = [[320, 568], [390, 664], [390, 844], [430, 932]].filter(([a, b]) => !anchos.length || anchos.includes(`${a}x${b}`));
// Las canciones del sorteo, en orden: `azar: 0` siempre toma la primera de la primera década.
const FRASES = readFileSync(join(import.meta.dirname, '..', 'data', 'frases.csv'), 'utf8');
// Las canciones son inventadas; las frases de cada año, las de verdad. De ellas, el año con las más cortas o las más largas.
const largo = (suyas, campo) => suyas.reduce((n, f) => n + f[campo].length, 0);
const porLargo = (campo) => [...leerFrases(FRASES)].sort(([, a], [, b]) => largo(a, campo) - largo(b, campo)).map(([anio]) => anio);
const CASOS = {
  corto: ['Luna', 'Los Tres', 1990],
  medio: ['Baila que se acaba', 'La Sonora del Barrio', 1984],
  largo: ['(Yo no sé por qué siempre) Me dejas bailando a media canción en la fiesta de mi prima', 'Los Internacionales Hermanos Domínguez y su Conjunto Tropical con Mariachi Nuevo Amanecer', 2008],
  nota: ['Billie Jean de pueblo', 'Los Tres', 1982, 'El álbum salió en 1982; el sencillo, en 1983.'],
  'largo-nota': ['(Yo no sé por qué siempre) Me dejas bailando a media canción en la fiesta de mi prima', 'Los Internacionales Hermanos Domínguez y su Conjunto Tropical', 2008, 'Se grabó en vivo en 2007; el sencillo salió hasta el 2008.'],
  'frase-corta': ['Baila que se acaba', 'La Sonora del Barrio', porLargo('frase')[0]],
  'frase-larga': ['Baila que se acaba', 'La Sonora del Barrio', porLargo('frase').at(-1)],
  'explicacion-larga': ['Baila que se acaba', 'La Sonora del Barrio', porLargo('explicacion').at(-1)],
  palabra: ['Otorrinolaringólogo', 'Desafortunadamente', 1971],
};
const nivel = (lista, n, desde) => csvCanario(Array.from({ length: n }, (_, i) => 1960 + (i % 67)), lista).split('\r\n').slice(1).map((f, i) => f.replace(idCanario(i + 1), idCanario(desde + i)));
const conNiveles = [csvCanario([]), ...nivel('hitazos', 300, 1), ...nivel('me-suena', 450, 301), ...nivel('joyitas', 250, 751)].join('\r\n');
const unaCancion = ([titulo, artista, anio, nota]) => csvCanario([anio], 'canarios', nota).replace('Título Canario 1', titulo).replace('Artista Canario 1', artista);

mkdirSync(carpeta, { recursive: true });
const chrome = await abrirChrome();
for (const [ancho, alto] of TAMANOS) {
  const fotos = [];
  const abrir = async (opciones, guardado = {}) => {
    const c = await (await chrome.celular({ azar: 0, ancho, alto, frases: FRASES, ...opciones })).ir();
    await c.js(`localStorage.setItem('hitazo-app-v1', ${JSON.stringify(JSON.stringify(guardado))})`);
    await c.ir();
    await c.en('inicio');
    const foto = async (nombre) => {
      await pausa(500); // que terminen las animaciones de entrada
      const tomar = async (n) => { const archivo = join(carpeta, `${ancho}x${alto}-${n}.png`); await c.captura(archivo); fotos.push([n, archivo]); };
      await tomar(nombre);
      if (nombre.startsWith('reglamento') || !await c.js('document.documentElement.scrollHeight > innerHeight + 1')) return;
      await c.js('scrollTo(0, 1e6)');
      await tomar(`${nombre}-abajo`);
      await c.js('scrollTo(0, 0)');
    };
    return Object.assign(c, { foto, ver: async (p, nombre = p) => { await c.en(p); await foto(nombre); } });
  };

  const c = await abrir({ catalogo: conNiveles }, { historial: Array.from({ length: 12 }, (_, i) => idCanario(i * 40 + 1)) });
  await c.foto('inicio');
  await c.tocar('3 · Joyitas: difícil'); await c.foto('inicio-joyitas');
  await c.tocar('2 · Me suena: medio');
  await c.tocar('Nueva partida'); await c.ver('confirmar');
  await c.tocar('¡Arrancamos!'); await c.ver('inicio', 'inicio-partida-nueva');
  await c.tocar('Cómo se juega'); await c.ver('reglamento');
  for (const s of ['La primera ronda', 'Un turno', 'Fichas']) { await c.tocar(s); await c.foto(`reglamento-${s.toLowerCase().replaceAll(' ', '-')}`); }
  await c.tocar('¡Ya entendí!'); await c.en('inicio');
  await c.tocar('Historial'); await c.ver('historial');
  await c.tocar('Recuperar historial'); await c.ver('recuperar');
  await c.js(`document.getElementById('texto-pegado').value = 'hola'`);
  await c.tocar('Revisar'); await c.foto('recuperar-error');
  await c.js(`document.getElementById('texto-pegado').value = ${JSON.stringify(escribirTexto(Array.from({ length: 30 }, (_, i) => idCanario(i + 2))))}`);
  await c.tocar('Revisar'); await c.ver('sumar');
  await c.tocar('Sumar'); await c.ver('historial', 'historial-sumado');
  await c.tocar('Olvidar las oídas de Me suena'); await c.ver('olvidar');
  await c.tocar('Cancelar'); await c.en('historial');
  await c.js(`navigator.share = undefined; navigator.clipboard.writeText = () => Promise.reject(new Error('no'))`);
  await c.tocar('Guardar historial'); await c.ver('copiar');
  await c.tocar('Listo'); await c.en('historial');
  await c.tocar('Volver al inicio'); await c.en('inicio');
  await c.tocar('¡Que suene!'); await c.ver('lista');
  await c.tocar('Volver'); await c.en('inicio');
  await c.tocar('1 · Hitazos: fácil'); await c.foto('inicio-pendiente');
  await c.tocar('¡Va la pendiente!'); await c.en('lista');
  await c.reproducir(); await c.ver('juego');
  const dedo = await c.centro('¡Que se sepa!');
  await c.cdp('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [dedo] });
  await pausa(550); await c.captura(join(carpeta, `${ancho}x${alto}-juego-presionando.png`)); fotos.push(['juego-presionando', join(carpeta, `${ancho}x${alto}-juego-presionando.png`)]);
  await c.cdp('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await c.js(`Object.defineProperty(navigator, 'onLine', { value: false }); dispatchEvent(new Event('offline'))`);
  await c.foto('juego-sin-internet');

  for (const [caso, cancion] of Object.entries(CASOS)) {
    const r = await abrir({ catalogo: unaCancion(cancion) });
    if (caso === 'corto') await r.foto('inicio-una-lista');
    await r.tocar('¡Que suene!'); await r.en('lista');
    await r.reproducir(); await r.en('juego');
    await r.mantener('¡Que se sepa!'); await r.ver('revelada', `revelada-${caso}`);
    for (const n of [1, 2]) { await r.js(`document.getElementById('frase-${n}').click()`); await r.foto(`revelada-${caso}-explicada-${n}`); }
    if (caso !== 'corto') continue;
    await r.tocar('¡Otra, otra!'); await r.ver('lista', 'lista-repetida');
  }
  const vacio = await (await chrome.celular({ ancho, alto, archivo: (a) => (a === 'sorteo.js' ? { falla: true } : null) })).ir();
  await vacio.hasta(`document.getElementById('no-cargo').checkVisibility()`);
  await pausa(500);
  await vacio.captura(join(carpeta, `${ancho}x${alto}-no-cargo.png`)); fotos.push(['no-cargo', join(carpeta, `${ancho}x${alto}-no-cargo.png`)]);
  const malo = await abrir({ catalogo: null });
  await malo.foto('inicio-sin-canciones');
  const lleno = await abrir({ catalogo: conNiveles, config: { hojaCsv: 'https://hoja.prueba/canciones.csv' } }, { historial: Array.from({ length: 24 }, (_, i) => idCanario(i + 1)) });
  await lleno.foto('inicio-con-avisos');

  // La hoja con todas, para verlas juntas.
  const hoja = await chrome.celular({ ancho: 1500, alto: 900 });
  await hoja.pestana();
  await hoja.cdp('Emulation.setDeviceMetricsOverride', { width: 1500, height: 900, deviceScaleFactor: 1, mobile: false });
  const { frameTree } = await hoja.cdp('Page.getFrameTree');
  await hoja.cdp('Page.setDocumentContent', { frameId: frameTree.frame.id, html: `<body style="margin:16px;font:14px system-ui;background:#ddd;display:grid;grid-template-columns:repeat(8,1fr);gap:14px">${fotos.map(([n, a]) => `<div>${n}<img style="width:100%;display:block" src="data:image/png;base64,${readFileSync(a).toString('base64')}"></div>`).join('')}` });
  await pausa(800);
  await hoja.captura(join(carpeta, `hoja-${ancho}x${alto}.png`), true);
}
await chrome.cerrar();
