// Chrome sin ventana por CDP, con el WebSocket de Node. Sin dependencias.
// Chrome no sale a internet: todo lo que pide se contesta aquí, con los archivos del repo,
// la hoja que diga la prueba y un Spotify falso.
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, extname } from 'node:path';
import { aplicarSabotaje } from './sabotajes.mjs';

const RAIZ = join(import.meta.dirname, '..');
const ORIGEN = 'http://localhost:9';
export const HOJA = 'https://hoja.prueba/canciones.csv';
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.csv': 'text/csv', '.ttf': 'font/ttf' };
export const pausa = (ms) => new Promise((r) => setTimeout(r, ms));

// --- Catálogo sembrado: cualquier rastro de «Canario» o de un año en pantalla es una fuga ---

export const idCanario = (n) => `Canario${String(n).padStart(15, '0')}`;
// `nota`: la de todas las canciones. Sin ella, el archivo no trae esa columna.
export const csvCanario = (anios, lista = 'canarios', nota = null) => [`lista,carta,titulo,artista,anio,spotify_url${nota === null ? '' : ',nota'}`,
  ...anios.map((a, i) => `${lista},${i + 1},Título Canario ${i + 1},Artista Canario ${i + 1},${a},https://open.spotify.com/track/${idCanario(i + 1)}?si=x${nota === null ? '' : `,"${nota}"`}`)].join('\r\n');
// Dos frases inventadas por año: también delatan si se ven antes de revelar.
export const FRASES_CANARIO = ['anio,frase,explicacion', ...Array.from({ length: 67 }, (_, i) => 1960 + i).flatMap((a) => [`${a},El año de Frase Canario ${a},"Explicación Canario, de ${a}."`, `${a},El año de Segunda Canario ${a},"Otra explicación Canario, de ${a}."`])].join('\n');
// Los tres niveles, inventados: 4 canciones en Hitazos (1 a 4), 3 en Me suena (5 a 7, todas de 1990) y 2 en Joyitas (9 y 10).
export const CSV_NIVELES = readFileSync(join(import.meta.dirname, 'niveles.csv'), 'utf8');
export const ANIOS_200 = Array.from({ length: 200 }, (_, i) => 1960 + ((i * 7) % 67));

// Corre dentro de la página: revisa el documento completo (texto, atributos, título) en cada cambio.
const vigilante = () => {
  const revisar = () => {
    const pantalla = document.querySelector('section:not([hidden])')?.dataset.pantalla;
    if (pantalla === 'revelada' || location.origin === 'https://open.spotify.com') return;
    // Lo único aceptado: el ID dentro de los enlaces para abrir la canción.
    const html = document.documentElement.outerHTML.replace(/ href="https:\/\/open\.spotify\.com\/track\/\w{22}"/g, '');
    const fuga = `${html} ${document.title} ${location.href}`.match(/Canario|\b(19|20)\d\d\b/);
    if (fuga) window.avisarFuga(`${pantalla}: ${fuga[0]}`);
  };
  new MutationObserver(revisar).observe(document, { subtree: true, childList: true, attributes: true, characterData: true });
  addEventListener('load', revisar);
};

export async function abrirChrome() {
  const perfil = mkdtempSync(join(tmpdir(), 'hitazo-chrome-'));
  const proceso = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${perfil}`, '--no-first-run', '--no-default-browser-check',
    '--disable-gpu', '--disable-extensions', '--disable-sync', '--disable-background-networking', '--disable-component-update', '--mute-audio',
    '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--lang=es-MX', 'about:blank'], { stdio: 'ignore' });
  // Borra el perfil que creó esta misma corrida, también si la prueba se interrumpe.
  const borrarPerfil = () => rmSync(perfil, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
  const matar = () => { proceso.kill('SIGKILL'); borrarPerfil(); };
  process.once('exit', matar);
  const puerto = join(perfil, 'DevToolsActivePort');
  for (let i = 0; !existsSync(puerto) || readFileSync(puerto, 'utf8').split('\n').length < 2; i++) {
    if (i > 200) throw new Error('Chrome no abrió');
    await pausa(50);
  }
  const [n, ruta] = readFileSync(puerto, 'utf8').split('\n');
  const ws = new WebSocket(`ws://127.0.0.1:${n}${ruta}`);
  await new Promise((r, x) => { ws.onopen = r; ws.onerror = x; });

  let cuenta = 0;
  const esperas = new Map();
  const oyentes = new Map(); // sesión -> función
  ws.onmessage = ({ data }) => {
    const m = JSON.parse(data);
    if (!m.id) { oyentes.get(m.sessionId)?.(m.method, m.params); return; }
    const { bien, mal, metodo } = esperas.get(m.id);
    esperas.delete(m.id);
    if (m.error) mal(new Error(`${metodo}: ${m.error.message}`)); else bien(m.result);
  };
  const mandar = (metodo, params = {}, sessionId) => new Promise((bien, mal) => {
    const id = ++cuenta;
    esperas.set(id, { bien, mal, metodo });
    ws.send(JSON.stringify({ id, method: metodo, params, sessionId }));
  });

  return {
    perfil,
    // Un celular nuevo, con su propio almacenamiento.
    async celular(opciones) {
      const { browserContextId } = await mandar('Target.createBrowserContext');
      return new Celular({ mandar, oyentes, browserContextId, ...opciones });
    },
    async cerrar() {
      const salio = new Promise((r) => { proceso.once('exit', r); });
      await mandar('Browser.close').catch(() => {});
      const tarda = setTimeout(() => proceso.kill('SIGKILL'), 3000);
      await salio;
      clearTimeout(tarda);
      process.off('exit', matar);
      borrarPerfil();
    },
  };
}

class Celular {
  // frases: el texto de data/frases.csv; null si no llega.
  // quieto: el celular pide «reducir movimiento». config: cambios a config.js. azar: valor fijo de Math.random. hoja: función que contesta la hoja.
  // archivo: función que contesta un archivo de la app en lugar del repo, para que falle o tarde; si no devuelve nada, va el del repo.
  constructor({ config = {}, catalogo = csvCanario(ANIOS_200), frases = FRASES_CANARIO, azar = null, hoja = null, archivo = null, ancho = 390, alto = 844, quieto = false, margenes = null, origen = ORIGEN, ...chrome }) {
    Object.assign(this, chrome, { catalogo, frases, azar, hoja, archivo, ancho, alto, quieto, margenes, origen });
    this.config = { lista: 'canarios', respaldoCsv: 'data/canciones.csv', ...config };
    this.spotify = []; // enlaces de Spotify que se intentaron abrir
    this.fugas = [];
    this.errores = [];
    this.spotifyAbreApp = true; // true: la página se queda detrás de la app; false: Spotify abre en esta pestaña
  }

  // Una pestaña nueva en el mismo celular. La última que se abre es la que se usa.
  async pestana() {
    const { targetId } = await this.mandar('Target.createTarget', { url: 'about:blank', browserContextId: this.browserContextId });
    const { sessionId } = await this.mandar('Target.attachToTarget', { targetId, flatten: true });
    this.oyentes.set(sessionId, (metodo, p) => this.evento(sessionId, metodo, p));
    const cdp = (m, p) => this.mandar(m, p, sessionId);
    await Promise.all([
      cdp('Page.enable'), cdp('Runtime.enable'), cdp('Network.enable'),
      cdp('Fetch.enable', { patterns: [{ urlPattern: '*' }] }),
      cdp('Runtime.addBinding', { name: 'avisarFuga' }),
      cdp('Page.addScriptToEvaluateOnNewDocument', { source: `(${vigilante})();${this.azar === null ? '' : `Math.random = () => ${this.azar};`}` }),
      cdp('Emulation.setDeviceMetricsOverride', { width: this.ancho, height: this.alto, deviceScaleFactor: 2, mobile: true }),
      cdp('Emulation.setTouchEmulationEnabled', { enabled: true }),
      this.margenes && cdp('Emulation.setSafeAreaInsetsOverride', { insets: this.margenes }),
      cdp('Emulation.setFocusEmulationEnabled', { enabled: true }),
      cdp('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: this.quieto ? 'reduce' : 'no-preference' }] }),
    ]);
    this.cdp = cdp;
    return this;
  }

  evento(sesion, metodo, p) {
    if (metodo === 'Runtime.bindingCalled') this.fugas.push(p.payload);
    if (metodo === 'Runtime.exceptionThrown') this.errores.push(p.exceptionDetails.exception?.description ?? p.exceptionDetails.text);
    if (metodo === 'Fetch.requestPaused') {
      this.contestar(p.request.url).catch((e) => { this.errores.push(e.message); return { falla: true }; }).then((r) => (r.falla
        ? this.mandar('Fetch.failRequest', { requestId: p.requestId, errorReason: 'ConnectionFailed' }, sesion)
        : this.mandar('Fetch.fulfillRequest', {
          requestId: p.requestId, responseCode: r.estado ?? 200, body: Buffer.from(r.cuerpo ?? '').toString('base64'),
          responseHeaders: [{ name: 'Content-Type', value: `${r.tipo ?? 'text/html'}; charset=utf-8` }, { name: 'Access-Control-Allow-Origin', value: '*' }],
        }, sesion))).catch(() => { /* la página se cerró antes */ });
    }
  }

  async contestar(url) {
    if (url.startsWith('https://open.spotify.com/')) {
      this.spotify.push(url);
      return this.spotifyAbreApp ? { estado: 204 } : { cuerpo: '<title>Spotify falso</title>' };
    }
    if (url === HOJA) return this.hoja ? this.hoja() : { falla: true };
    if (!url.startsWith(this.origen)) { this.errores.push(`pidió algo de fuera: ${url}`); return { falla: true }; }
    const archivo = new URL(url).pathname.slice(1) || 'index.html';
    const otro = await this.archivo?.(archivo);
    if (otro) return otro;
    if (archivo === 'data/canciones.csv') return this.catalogo === null ? { falla: true } : { cuerpo: this.catalogo, tipo: 'text/csv' };
    if (archivo === 'data/frases.csv') return this.frases === null ? { falla: true } : { cuerpo: this.frases, tipo: 'text/csv' };
    let cuerpo;
    try { cuerpo = readFileSync(join(RAIZ, archivo)); } catch { this.errores.push(`no existe ${archivo}`); return { estado: 404 }; }
    if (archivo.endsWith('.ttf')) return { cuerpo, tipo: TIPOS['.ttf'] };
    cuerpo = cuerpo.toString();
    if (archivo === 'config.js') cuerpo += `\nObject.assign(CONFIG, ${JSON.stringify(this.config)});`;
    return { cuerpo: aplicarSabotaje(archivo, cuerpo), tipo: TIPOS[extname(archivo)] };
  }

  async ir(ruta = '/') {
    if (!this.cdp) await this.pestana();
    await this.cdp('Page.navigate', { url: this.origen + ruta });
    await this.hasta(`location.origin === '${this.origen}' && document.readyState === 'complete'`);
    return this;
  }

  async js(expresion) {
    const r = await this.cdp('Runtime.evaluate', { expression: expresion, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
    return r.result.value;
  }

  async hasta(expresion, ms = 6000) {
    const fin = Date.now() + ms;
    for (;;) {
      if (await this.js(expresion).catch(() => false)) return;
      if (Date.now() > fin) throw new Error(`No pasó en ${ms} ms: ${expresion}. Pantalla: ${await this.pantalla().catch(() => '?')}`);
      await pausa(30);
    }
  }

  pantalla() { return this.js(`document.querySelector('section:not([hidden])')?.dataset.pantalla`); }
  // El texto a la vista, como está escrito: innerText lo daría en mayúsculas donde el diseño las pone.
  texto() {
    return this.js(`(() => {
      const trozos = [];
      const caminar = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      while (caminar.nextNode()) if (caminar.currentNode.data.trim() && caminar.currentNode.parentElement.checkVisibility()) trozos.push(caminar.currentNode.data.trim());
      return trozos.join('\\n');
    })()`);
  }
  guardado() { return this.js(`JSON.parse(localStorage.getItem('hitazo-app-v1'))`); }

  // Espera la pantalla y además la calma en la que la app ignora el segundo toque.
  async en(pantalla) {
    await this.hasta(`document.querySelector('section:not([hidden])')?.dataset.pantalla === '${pantalla}'`);
    if (pantalla === 'inicio') await this.hasta(`!document.getElementById('datos-estado').textContent.startsWith('Cargando')`, 10000);
    await this.hasta(`document.getElementById('calma').hidden`);
  }

  // El centro del botón visible con ese texto.
  async centro(texto) {
    const lugar = await this.js(`(() => {
      const b = [...document.querySelectorAll('button, a')].find((e) => e.checkVisibility() && (e.querySelector('b') ?? e).textContent.trim() === ${JSON.stringify(texto)});
      if (!b) return null;
      b.scrollIntoView({ block: 'nearest' });
      const r = b.getBoundingClientRect();
      return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
    })()`);
    if (!lugar) throw new Error(`No se ve el botón «${texto}» en ${await this.pantalla()}`);
    return lugar;
  }

  async presionar(texto, ms) {
    const punto = await this.centro(texto);
    await this.cdp('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [punto] });
    await pausa(ms);
    await this.cdp('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  }

  // El enlace grande de «Canción lista».
  async reproducir() {
    await this.toque(await this.js(`(() => { const r = document.getElementById('reproducir').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`));
  }

  async toque(punto) {
    await this.cdp('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [punto] });
    await pausa(20);
    await this.cdp('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  }

  tocar(texto) { return this.presionar(texto, 20); }
  mantener(texto) { return this.presionar(texto, 1150); }
  tecla(type, key) { return this.cdp('Input.dispatchKeyEvent', { type, key, code: key === ' ' ? 'Space' : key, windowsVirtualKeyCode: key === ' ' ? 32 : 13, ...(type === 'keyDown' && { text: key === ' ' ? ' ' : '\r' }) }); }

  async captura(archivo, completa = false) {
    const { data } = await this.cdp('Page.captureScreenshot', { format: 'png', captureBeyondViewport: completa, ...(completa && { clip: { x: 0, y: 0, scale: 1, ...await this.js('({ width: document.documentElement.scrollWidth, height: document.documentElement.scrollHeight })') } }) });
    writeFileSync(archivo, Buffer.from(data, 'base64'));
  }
}
