// Un turno completo, y lo que no se puede ver ni pasar por accidente.
import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { abrirChrome, csvCanario, idCanario, pausa } from './navegador.mjs';

let chrome;
before(async () => { chrome = await abrirChrome(); });
after(() => chrome.cerrar());

const nuevo = async (opciones) => (await chrome.celular({ azar: 0, ...opciones })).ir();
const limpio = (c) => { assert.deepEqual(c.fugas, [], 'se vio la canción antes de revelar'); assert.deepEqual(c.errores, []); };
const WEB = `https://open.spotify.com/track/${idCanario(1)}`;
const nombresAccesibles = async (c) => (await c.cdp('Accessibility.getFullAXTree')).nodes.map((n) => `${n.name?.value ?? ''} ${n.description?.value ?? ''}`).join('\n');

describe('turno', { concurrency: 5 }, () => {
  const NOTA = 'Nota Canario: el álbum salió en 1959; el sencillo, en 1960.';
  test('un turno completo sin que se vea la canción, ni su nota, ni las frases del año', async () => {
    const c = await nuevo({ catalogo: csvCanario([1960, 1961], 'canarios', NOTA) });
    await c.en('inicio');
    await c.tocar('¡Que suene!');
    await c.en('lista');
    assert.doesNotMatch(await nombresAccesibles(c), /Canario|\b(19|20)\d\d\b/);
    await c.reproducir();
    await c.en('juego');
    assert.deepEqual(c.spotify, [WEB]);
    assert.doesNotMatch(await nombresAccesibles(c), /Canario|\b(19|20)\d\d\b/);
    // «Que suene otra vez» es el mismo enlace, y también lo sigue el navegador.
    await c.js(`addEventListener('click', (e) => { window.clic = [e.isTrusted, e.defaultPrevented, e.target.closest('a').target]; }, { once: true })`);
    await c.tocar('Que suene otra vez');
    await c.hasta('window.clic');
    assert.deepEqual(await c.js('window.clic'), [true, false, '']);
    await pausa(400);
    assert.deepEqual(c.spotify, [WEB, WEB]);
    assert.equal(await c.pantalla(), 'juego');
    limpio(c);
    await c.mantener('¡Que se sepa!');
    await c.en('revelada');
    const t = await c.texto();
    for (const dato of ['1960', 'Título Canario 1', 'Artista Canario 1', NOTA, 'El año de Frase Canario 1960', 'El año de Segunda Canario 1960']) assert.ok(t.includes(dato), dato);
    assert.doesNotMatch(t, /[Pp]ausa/);
    assert.equal(await c.js('document.title'), 'Hitazo');
    assert.deepEqual((await c.guardado()).partida.anios, { 1960: 1 });
    await c.tocar('¡Otra, otra!');
    await c.en('lista');
    assert.ok(!(await c.js('document.body.textContent')).includes('Canario'), 'al seguir se borran los datos de la anterior');
    limpio(c);
  });

  test('un toque corto no revela; el avance se ve', async () => {
    const c = await nuevo();
    await c.en('inicio');
    await c.tocar('¡Que suene!');
    await c.en('lista');
    await c.reproducir();
    await c.en('juego');
    for (const ms of [20, 700]) { await c.presionar('¡Que se sepa!', ms); await pausa(450); }
    await pausa(700);
    assert.equal(await c.pantalla(), 'juego');
    const punto = await c.centro('¡Que se sepa!');
    const avance = () => c.js(`document.querySelector('#revelar .avance').getBoundingClientRect().width`);
    assert.equal(await avance(), 0);
    await c.cdp('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [punto] });
    await pausa(500);
    const mitad = await avance();
    assert.ok(mitad > 50 && mitad < 330, `avance a la mitad: ${mitad}`);
    // Salirse del botón con el dedo cancela.
    await c.cdp('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: punto.x, y: punto.y - 200 }] });
    await pausa(900);
    assert.equal(await c.pantalla(), 'juego');
    await c.cdp('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    limpio(c);
  });

  for (const tecla of ['Enter', ' ']) {
    test(`con teclado (${tecla === ' ' ? 'espacio' : tecla}): mantener revela, soltar antes no, y seguir presionando no activa lo siguiente`, async () => {
      const c = await nuevo();
      await c.en('inicio');
      await c.tocar('¡Que suene!');
      await c.en('lista');
      await c.reproducir();
      await c.en('juego');
      await c.js(`document.getElementById('revelar').focus()`);
      await c.tecla('keyDown', tecla); await pausa(500); await c.tecla('keyUp', tecla);
      await pausa(700);
      assert.equal(await c.pantalla(), 'juego');
      await c.tecla('keyDown', tecla);
      for (let i = 0; i < 20; i++) { await pausa(100); await c.cdp('Input.dispatchKeyEvent', { type: 'keyDown', autoRepeat: true, key: tecla, code: tecla === ' ' ? 'Space' : 'Enter', windowsVirtualKeyCode: tecla === ' ' ? 32 : 13, text: tecla === ' ' ? ' ' : '\r' }); }
      await c.tecla('keyUp', tecla);
      assert.equal(await c.pantalla(), 'revelada');
      limpio(c);
    });
  }

  test('el doble toque no sortea otra canción, no gasta otra ni abre Spotify', async () => {
    const c = await nuevo();
    await c.en('inicio');
    // El segundo toque cae donde el primero y, por si cambia el diseño, también sobre «Reproducir».
    const doble = async (boton) => {
      const p = await c.centro(boton);
      await c.toque(p);
      await c.hasta(`document.querySelector('section:not([hidden])').dataset.pantalla === 'lista'`);
      await c.toque(p);
      await c.reproducir();
      await c.en('lista');
    };
    await doble('¡Que suene!');
    assert.equal((await c.guardado()).historial.length, 1);
    assert.deepEqual(c.spotify, []);
    await c.reproducir();
    await c.en('juego');
    await c.mantener('¡Que se sepa!');
    await c.en('revelada');
    await doble('¡Otra, otra!');
    assert.equal((await c.guardado()).historial.length, 2);
    assert.equal(c.spotify.length, 1);
    limpio(c);
  });

  test('el enlace ocupa casi toda la pantalla, lo sigue el navegador de inmediato, y lo demás queda aparte', async () => {
    for (const [ancho, alto] of [[390, 844], [320, 568]]) {
      const c = await nuevo({ ancho, alto });
      await c.en('inicio');
      await c.tocar('¡Que suene!');
      await c.en('lista');
      const r = await c.js(`(() => {
        const a = document.querySelector('#reproducir');
        const q = a.getBoundingClientRect();
        const cae = (x, y) => a.contains(document.elementFromPoint(x, y));
        return { parte: (q.width * Math.min(q.height, innerHeight - q.top)) / (innerWidth * innerHeight), href: a.getAttribute('href'), target: a.target, texto: [...a.children].map((e) => e.textContent),
          orillas: [[2, q.top + 60], [innerWidth - 2, q.top + 60], [2, innerHeight - 4], [innerWidth - 2, innerHeight - 4], [innerWidth / 2, innerHeight * 0.6]].every(([x, y]) => cae(x, y)),
          aparte: document.getElementById('volver').getBoundingClientRect().bottom < q.top - 30 };
      })()`);
      assert.ok(r.parte > 0.62, `ocupa ${r.parte}`);
      assert.deepEqual([r.href, r.target, r.orillas, r.aparte], [WEB, '', true, true]);
      assert.deepEqual(r.texto, ['Voltea y\u00a0toca', 'Pantalla hacia abajo', 'Un toque corto donde sea', 'Déjalo en la mesa']);
      const pestanas = async () => (await c.mandar('Target.getTargets')).targetInfos.filter((t) => t.browserContextId === c.browserContextId).length;
      const antes = await pestanas();
      await c.js(`addEventListener('click', (e) => { window.clic = [e.isTrusted, e.defaultPrevented]; }, { once: true })`);
      const inicio = Date.now();
      await c.toque({ x: 5, y: alto - 8 }); // en una esquina, como a ciegas
      while (!c.spotify.length && Date.now() - inicio < 1000) await pausa(5);
      assert.deepEqual(c.spotify, [WEB]);
      assert.ok(Date.now() - inicio < 300, 'abre de inmediato');
      assert.deepEqual(await c.js('window.clic'), [true, false]);
      assert.equal(await pestanas(), antes, 'no abre otra pestaña');
      await c.en('juego');
      limpio(c);
    }
  });

  for (const [nombre, ancho, alto, margenes] of [
    ['vertical', 402, 874, { top: 62, bottom: 34, left: 0, right: 0 }],
    ['horizontal', 874, 402, { top: 0, bottom: 21, left: 62, right: 62 }],
    ['horizontal, muesca de un lado', 874, 402, { top: 0, bottom: 21, left: 62, right: 0 }]]) {
    test(`con márgenes de seguridad (${nombre}) el enlace llega hasta las orillas, y su texto no`, async () => {
      const c = await nuevo({ ancho, alto, margenes });
      await c.en('inicio');
      await c.tocar('¡Que suene!');
      await c.en('lista');
      const r = await c.js(`(() => {
        const a = document.getElementById('reproducir');
        const q = a.getBoundingClientRect();
        const s = [...a.children].map((e) => e.getBoundingClientRect());
        return { orillas: [q.left, innerWidth - q.right, innerHeight - q.bottom], sobra: document.documentElement.scrollWidth - innerWidth,
          texto: [Math.min(...s.map((e) => e.left)), innerWidth - Math.max(...s.map((e) => e.right)), innerHeight - Math.max(...s.map((e) => e.bottom))] };
      })()`);
      assert.deepEqual([r.orillas, r.sobra], [[0, 0, 0], 0]);
      assert.ok(r.texto[0] >= margenes.left && r.texto[1] >= margenes.right && r.texto[2] >= margenes.bottom, JSON.stringify(r.texto));
      await c.toque({ x: 3, y: alto - 3 });
      await c.en('juego');
      assert.deepEqual(c.spotify, [WEB]);
      limpio(c);
    });
  }

  test('«Cómo se juega» a medio turno: se abre y se cierra, o se recarga, sin tocar la canción ni mostrar datos', async () => {
    const c = await nuevo();
    await c.en('inicio');
    await c.tocar('¡Que suene!');
    await c.en('lista');
    assert.equal(await c.js(`[...document.querySelectorAll('[data-pantalla=lista] .reglas')].length`), 0);
    await c.reproducir();
    await c.en('juego');
    const antes = await c.guardado();
    await c.tocar('Cómo se juega');
    await c.en('reglamento');
    assert.ok(!(await c.js('document.documentElement.outerHTML')).includes('Canario'), 'ni el ID');
    await c.tocar('Retar');
    await c.hasta(`Math.abs(document.activeElement.getBoundingClientRect().top) < 60 && document.activeElement.textContent === 'Retar'`);
    await c.tocar('¡Ya entendí!');
    await c.en('juego');
    assert.deepEqual(await c.guardado(), antes);
    await c.tocar('Cómo se juega');
    await c.en('reglamento');
    await c.ir();
    await c.en('juego');
    assert.deepEqual(await c.guardado(), antes);
    assert.deepEqual(c.spotify, [WEB], 'no abre Spotify');
    limpio(c);
    await c.mantener('¡Que se sepa!');
    await c.en('revelada');
    limpio(c);
  });

  test('«Volver» no gasta la canción: se retoma la misma, también al recargar', async () => {
    const c = await nuevo({ catalogo: csvCanario([1990, 1990]) });
    await c.en('inicio');
    await c.tocar('¡Que suene!');
    await c.en('lista');
    await c.tocar('Volver');
    await c.en('inicio');
    await c.ir();
    await c.en('inicio');
    await c.tocar('¡Va la pendiente!');
    await c.en('lista');
    const g = await c.guardado();
    assert.deepEqual([g.turno.cancion.id, g.historial, g.apartada], [idCanario(1), [idCanario(1)], null]);
    await c.reproducir();
    await c.en('juego');
    await c.mantener('¡Que se sepa!');
    await c.en('revelada');
    assert.deepEqual((await c.guardado()).partida.anios, { 1990: 1 });
    limpio(c);
  });

  test('el enlace no muestra el menú ni la vista previa al presionar de más', async () => {
    const c = await nuevo();
    await c.en('inicio');
    await c.tocar('¡Que suene!');
    await c.en('lista');
    // Chrome sin ventana no manda el menú: se manda aquí. dispatchEvent da false si la app lo evitó.
    assert.equal(await c.js(`document.querySelector('#reproducir span').dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }))`), false);
    assert.equal(await c.js(`getComputedStyle(document.getElementById('reproducir')).userSelect`), 'none');
    // La regla de Safari, que Chrome no conoce.
    assert.match(readFileSync(new URL('../styles.css', import.meta.url), 'utf8'), /#reproducir \{[^}]*-webkit-touch-callout: none/);
    limpio(c);
  });

  test('saltar es revelar: la canción cuenta como oída, no vuelve a salir, y la app ya no ofrece otro botón para eso', async () => {
    const c = await nuevo({ catalogo: csvCanario([1990, 1991]) });
    await c.en('inicio');
    const botones = () => c.js(`[...document.querySelectorAll('section:not([hidden]) :is(button, a)')].map((e) => e.textContent.trim().replace(/\\s+/g, ' '))`);
    await c.tocar('¡Que suene!'); await c.en('lista');
    assert.equal((await botones())[0], 'Volver');
    assert.equal((await botones()).length, 2, 'Volver y el enlace');
    await c.reproducir(); await c.en('juego');
    assert.deepEqual(await botones(), ['¡Que se sepa!', 'Que suene otra vez', 'Cómo se juega']);
    await c.mantener('¡Que se sepa!'); await c.en('revelada');
    await c.tocar('¡Otra, otra!'); await c.en('lista');
    const g = await c.guardado();
    assert.deepEqual([g.turno.cancion.id, g.historial, g.turno.reciclada], [idCanario(2), [idCanario(1), idCanario(2)], false]);
    limpio(c);
  });

  test('un turno guardado con la versión que tenía «Sáltala» sigue donde iba, con su partida y su historial', async () => {
    const c = await nuevo();
    await c.en('inicio');
    const cancion = { id: idCanario(3), titulo: 'Título Canario 3', artista: 'Artista Canario 3', anio: '1974' };
    // Así guardaba la versión anterior; con `null`, justo después de saltar.
    for (const turno of [{ fase: 'lista', cancion, reciclada: false }, { fase: 'juego', cancion, reciclada: false }, null]) {
      const antes = { turno, apartada: null, partida: { anios: { 1960: 1 }, ids: [1, 2, 3].map(idCanario) }, historial: [1, 2, 3].map(idCanario), respaldadas: [idCanario(1)], nivel: null };
      await c.js(`localStorage.setItem('hitazo-app-v1', ${JSON.stringify(JSON.stringify(antes))})`);
      await c.ir();
      await c.en(turno?.fase ?? 'inicio');
      if (turno?.fase === 'juego') { await c.mantener('¡Que se sepa!'); await c.en('revelada'); }
      const g = await c.guardado();
      assert.deepEqual([g.historial, g.partida.ids, g.respaldadas], [antes.historial, antes.partida.ids, antes.respaldadas]);
      assert.deepEqual(g.partida.anios, turno?.fase === 'juego' ? { 1960: 1, 1974: 1 } : { 1960: 1 });
    }
    limpio(c);
  });
});
