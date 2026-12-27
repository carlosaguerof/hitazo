// Lo que se guarda, la partida, las fallas de la lista de canciones y el aspecto.
import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { escribirTexto } from '../historial.js';
import { REGLAMENTO } from '../reglamento.js';
import { leerFrases } from '../frases.js';
import { abrirChrome, csvCanario, idCanario, CSV_NIVELES, FRASES_CANARIO, HOJA, pausa } from './navegador.mjs';

let chrome;
before(async () => { chrome = await abrirChrome(); });
after(async () => {
  await chrome.cerrar();
  // La corrida no deja su perfil de Chrome en ningún lado.
  for (const carpeta of [dirname(chrome.perfil), join(homedir(), '.Trash')]) assert.equal(existsSync(join(carpeta, basename(chrome.perfil))), false, carpeta);
});

const nuevo = async (opciones) => (await chrome.celular({ azar: 0, ...opciones })).ir();
const limpio = (c) => { assert.deepEqual(c.fugas, [], 'se vio la canción antes de revelar'); assert.deepEqual(c.errores, []); };
const jugar = async (c) => {
  await c.tocar('¡Que suene!'); await c.en('lista');
  await c.reproducir(); await c.en('juego');
};
// Desde «Canción lista», la oye, la revela y regresa a Inicio.
const oirla = async (c) => {
  await c.reproducir(); await c.en('juego');
  await c.mantener('¡Que se sepa!'); await c.en('revelada');
  await c.tocar('Volver al inicio'); await c.en('inicio');
};
const jugarYRevelar = async (c) => { await jugar(c); await c.mantener('¡Que se sepa!'); await c.en('revelada'); };

describe('estado, lista de canciones y aspecto', { concurrency: 8 }, () => {
  test('recargar al volver de Spotify regresa a «En juego» con la misma canción, y en cada pantalla conserva lo que había', async () => {
    const c = await nuevo({ azar: null });
    c.spotifyAbreApp = false; // Spotify abre en la misma pestaña: la página se pierde
    await c.en('inicio');
    await c.tocar('¡Que suene!');
    await c.en('lista');
    const { turno: { cancion } } = await c.guardado();
    await c.ir();
    await c.en('lista');
    await c.reproducir();
    await c.hasta(`document.title === 'Spotify falso'`);
    // Al volver, el catálogo cambió y ya no trae la canción: se revela la que sonó.
    c.catalogo = csvCanario([]).concat('\r\n', csvCanario([2001, 2002]).split('\r\n').slice(1).join('\r\n').replaceAll('Canario0', 'CanarioX'));
    await c.ir();
    await c.en('juego');
    assert.deepEqual((await c.guardado()).turno.cancion, cancion);
    assert.equal((await c.guardado()).historial.length, 1);
    limpio(c);
    await c.mantener('¡Que se sepa!');
    await c.en('revelada');
    assert.ok((await c.texto()).includes(cancion.titulo));
    await c.ir();
    await c.en('revelada');
    assert.deepEqual((await c.guardado()).partida.anios, { [cancion.anio]: 1 }, 'recargar no vuelve a contar el año');
    await c.tocar('¡Otra, otra!');
    await c.en('lista');
    limpio(c);
  });

  test('sin internet se puede revelar, y la app lo dice', async () => {
    const c = await nuevo();
    await c.en('inicio');
    await jugar(c);
    c.catalogo = null;
    await c.ir();
    await c.en('juego');
    await c.js(`Object.defineProperty(navigator, 'onLine', { value: false }); dispatchEvent(new Event('offline'))`);
    assert.match(await c.texto(), /No hay internet/);
    await c.mantener('¡Que se sepa!');
    await c.en('revelada');
    assert.match(await c.texto(), /Título Canario 1/);
    limpio(c);
  });

  test('un turno guardado de cuando había tarjeta sin adivinar regresa a Inicio, sin perder la partida ni el historial', async () => {
    const c = await conHistorial({ turno: { fase: 'tarjeta', anio: '1960' }, partida: { anios: { 1960: 1 }, ids: [idCanario(1)] }, historial: [idCanario(1)] });
    await c.tocar('¡Que suene!');
    await c.en('lista');
    const g = await c.guardado();
    assert.deepEqual([g.partida.anios, g.historial.length], [{ 1960: 1 }, 2]);
    limpio(c);
  });

  test('límite por año, mensaje con salida y «Nueva partida» con confirmación', async () => {
    const c = await nuevo({ catalogo: csvCanario([1990, 1990, 1990]) });
    await c.en('inicio');
    await jugarYRevelar(c);
    await c.tocar('¡Otra, otra!'); await c.en('lista');
    await c.reproducir(); await c.en('juego');
    await c.mantener('¡Que se sepa!'); await c.en('revelada');
    await c.tocar('¡Otra, otra!');
    await c.en('inicio');
    assert.match(await c.texto(), /empieza una partida nueva/);
    await c.tocar('Nueva partida');
    await c.en('confirmar');
    await c.tocar('Cancelar');
    await c.en('inicio');
    assert.deepEqual((await c.guardado()).partida.anios, { 1990: 2 });
    await c.tocar('Nueva partida');
    await c.en('confirmar');
    await c.tocar('¡Arrancamos!');
    await c.en('inicio');
    const g = await c.guardado();
    assert.deepEqual([g.partida, g.historial], [{ anios: {}, ids: [] }, [1, 2].map(idCanario)]);
    // Sirve a quienes empiezan y a quienes siguen con sus líneas: solo se regala a quien no tiene tarjetas.
    assert.equal(await c.js(`document.getElementById('aviso').textContent`), 'Partida nueva. La primera canción de un equipo sin tarjetas es de regalo.');
    await c.tocar('¡Que suene!');
    await c.en('lista');
    assert.deepEqual((await c.guardado()).historial, [1, 2, 3].map(idCanario));
    limpio(c);
  });

  test('al agotarse todas, recicla y lo avisa sin decir cuáles', async () => {
    const c = await nuevo({ catalogo: csvCanario([1990, 1982]) });
    await c.en('inicio');
    for (let i = 0; i < 2; i++) {
      await c.tocar('¡Que suene!');
      await c.en('lista');
      assert.doesNotMatch(await c.texto(), /Ya oyeron todas/);
      await oirla(c);
    }
    await c.tocar('¡Que suene!');
    await c.en('lista');
    assert.match(await c.texto(), /Ya oyeron todas/);
    limpio(c);
  });

  test('dos pestañas comparten el turno y no sortean dos canciones', async () => {
    const c = await nuevo();
    await c.en('inicio');
    const primera = c.cdp;
    await c.pestana();
    await c.ir();
    await c.en('inicio');
    await c.tocar('¡Que suene!');
    await c.en('lista');
    c.cdp = primera;
    await c.en('lista');
    assert.equal((await c.guardado()).historial.length, 1);
    limpio(c);
  });

  test('un estado guardado dañado no rompe la app y conserva lo que sirve', async () => {
    const c = await nuevo();
    for (const [malo, historial] of [['{roto', 0], ['null', 0], ['{"turno":{"fase":"juego","cancion":{"id":"x"}},"historial":["a"],"partida":{"anios":3}}', 1]]) {
      await c.js(`localStorage.setItem('hitazo-app-v1', ${JSON.stringify(malo)})`);
      await c.ir();
      await c.en('inicio');
      await c.tocar('¡Que suene!');
      await c.en('lista');
      assert.equal((await c.guardado()).historial.length, historial + 1);
    }
    limpio(c);
  });

  test('si el navegador no deja guardar, el turno funciona en memoria', async () => {
    const c = await nuevo();
    await c.en('inicio');
    await c.js(`Storage.prototype.setItem = () => { throw new Error('lleno'); }`);
    await jugar(c);
    await c.js(`document.dispatchEvent(new Event('visibilitychange'))`);
    await c.mantener('¡Que se sepa!');
    await c.en('revelada');
    limpio(c);
  });

  // --- Historial ---

  const conHistorial = async (guardado, opciones) => {
    const c = await nuevo(opciones);
    await c.js(`localStorage.setItem('hitazo-app-v1', ${JSON.stringify(JSON.stringify(guardado))})`);
    await c.ir();
    await c.en('inicio');
    return c;
  };
  const pegar = async (c, texto) => {
    await c.tocar('Recuperar historial');
    await c.en('recuperar');
    await c.js(`document.getElementById('texto-pegado').value = ${JSON.stringify(texto)}`);
    await c.tocar('Revisar');
  };

  test('lo que ya estaba guardado con el formato anterior se conserva, e Inicio dice cuántas quedan', async () => {
    const c = await conHistorial({ turno: null, apartada: null, partida: { anios: { 1960: 2 }, ids: [idCanario(1), idCanario(2)] }, historial: ['ajena', idCanario(1), idCanario(2)] });
    assert.match(await c.texto(), /Quedan 198 de 200 sin oír/);
    await c.tocar('¡Que suene!');
    await c.en('lista');
    const g = await c.guardado();
    assert.deepEqual(g.historial.slice(0, 3), ['ajena', idCanario(1), idCanario(2)]);
    assert.equal(g.partida.anios[1960], 2);
    limpio(c);
  });

  test('guardar: comparte si se puede; si se cierra el menú no hace nada más; la canción sin revelar no va en el texto', async () => {
    const c = await conHistorial({ historial: [idCanario(1), idCanario(2)] });
    await c.tocar('¡Que suene!');
    await c.en('lista');
    const pendiente = (await c.guardado()).turno.cancion.id;
    await c.tocar('Volver');
    await c.en('inicio');
    await c.tocar('Historial');
    await c.en('historial');
    await c.js(`navigator.share = async (d) => { window.enviado = d; if (window.cerrar) throw new DOMException('', 'AbortError'); }; navigator.clipboard.writeText = async (t) => { window.loCopiado = t; }`);
    await c.tocar('Guardar historial');
    await c.hasta(`document.body.innerText.includes('Historial enviado')`);
    const { text } = await c.js('window.enviado');
    assert.match(text, /Canciones: 2/);
    assert.ok(text.includes(`${idCanario(1)} ${idCanario(2)}`) && !text.includes(pendiente) && !text.includes('Título'));
    await c.js('window.cerrar = true');
    await c.tocar('Guardar historial');
    await pausa(200);
    assert.deepEqual([await c.pantalla(), await c.js('window.loCopiado ?? null'), await c.js(`document.getElementById('aviso').hidden`)], ['historial', null, true]);
    // Sin compartir, copia.
    await c.js('navigator.share = undefined');
    await c.tocar('Guardar historial');
    await c.hasta(`document.body.innerText.includes('Historial copiado')`);
    assert.equal(await c.js('window.loCopiado'), text);
    limpio(c);
  });

  test('en una dirección http privada, guardar abre el recuadro con el texto completo, y «Copiar» lo copia', async () => {
    const c = await conHistorial({ historial: Array.from({ length: 150 }, (_, i) => idCanario(i + 1)) }, { origen: 'http://192.168.1.20:9' });
    assert.deepEqual(await c.js(`[isSecureContext, typeof navigator.share, typeof navigator.clipboard]`), [false, 'undefined', 'undefined']);
    await c.tocar('Historial');
    await c.en('historial');
    await c.tocar('Guardar historial');
    await c.en('copiar');
    const r = await c.js(`(() => { const t = document.getElementById('texto-historial'); return { valor: t.value, letra: parseFloat(getComputedStyle(t).fontSize), alto: t.offsetHeight, seleccionable: getComputedStyle(t).userSelect, solo: t.readOnly }; })()`);
    assert.match(r.valor, /Canciones: 150/);
    assert.ok(r.letra >= 16, 'con menos de 16 px el iPhone acerca la pantalla');
    assert.ok(r.alto >= 140 && r.seleccionable !== 'none' && r.solo);
    await c.js(`document.addEventListener('copy', () => { const t = document.activeElement; window.loCopiado = t.value.slice(t.selectionStart, t.selectionEnd); })`);
    await c.tocar('Copiar');
    await c.hasta(`document.body.innerText.includes('Copiado.')`);
    assert.equal(await c.js('window.loCopiado'), r.valor);
    // Si ni eso funciona, dice cómo hacerlo a mano.
    await c.js(`document.execCommand = () => false`);
    await c.tocar('Copiar');
    await c.hasta(`document.body.innerText.includes('Deja presionado el texto')`);
    await c.tocar('Listo');
    await c.en('historial');
    limpio(c);
  });

  test('recuperar: dice cuántas trae y cuántas son nuevas, pide confirmar, y suma sin reemplazar', async () => {
    const c = await conHistorial({ historial: [idCanario(3), idCanario(4)] });
    await c.tocar('Historial');
    await c.en('historial');
    const texto = escribirTexto([idCanario(1), idCanario(3), idCanario(2)]).replace(/(.{31})/g, '$1\n ');
    await pegar(c, texto);
    await c.en('sumar');
    assert.match(await c.texto(), /Trae 3 canciones: 2 nuevas/);
    assert.equal((await c.guardado()).historial.length, 2, 'todavía no cambia nada');
    await c.tocar('Cancelar');
    await c.en('historial');
    assert.equal((await c.guardado()).historial.length, 2);
    await pegar(c, texto);
    await c.en('sumar');
    await c.tocar('Sumar');
    await c.en('historial');
    assert.deepEqual((await c.guardado()).historial, [1, 2, 3, 4].map(idCanario));
    assert.match(await c.texto(), /se sumaron 2 canciones/);
    assert.match(await c.texto(), /Quedan 196 de 200 sin oír/);
    await pegar(c, texto);
    await c.hasta(`document.body.innerText.includes('todas ya están en este celular')`);
    limpio(c);
  });

  test('recuperar: un texto ajeno o dañado da un mensaje claro y no cambia nada', async () => {
    const c = await conHistorial({ historial: [idCanario(3)] });
    await c.tocar('Historial');
    await c.en('historial');
    const antes = await c.guardado();
    const bueno = escribirTexto([idCanario(1), idCanario(2)]);
    for (const [texto, mensaje] of [['', 'Pega primero'], ['hola', 'no es un historial de Hitazo'], [bueno.slice(0, -15), 'incompleto o cambiado'], [bueno.replace('Canario', 'Canarjo'), 'incompleto o cambiado']]) {
      await pegar(c, texto);
      await c.hasta(`document.getElementById('error-pegado').innerText.includes(${JSON.stringify(mensaje)})`);
      assert.equal(await c.pantalla(), 'recuperar');
      await c.tocar('Cancelar');
      await c.en('historial');
      assert.deepEqual(await c.guardado(), antes);
    }
    limpio(c);
  });

  test('olvidar: solo las de esta lista, con confirmación, y no toca la canción en curso', async () => {
    const c = await conHistorial({ historial: ['de-otra-lista', idCanario(1), idCanario(2)] });
    await c.tocar('¡Que suene!');
    await c.en('lista');
    const pendiente = (await c.guardado()).turno.cancion;
    await c.tocar('Volver');
    await c.en('inicio');
    await c.tocar('Historial');
    await c.en('historial');
    await c.tocar('Olvidar las que ya oímos');
    await c.en('olvidar');
    assert.match(await c.texto(), /De esta lista ya oyeron 2 canciones: 1 podrá volver a salir/);
    await c.tocar('Cancelar');
    await c.en('historial');
    assert.equal((await c.guardado()).historial.length, 4);
    await c.tocar('Olvidar las que ya oímos');
    await c.en('olvidar');
    await c.tocar('Olvidar');
    await c.en('historial');
    const g = await c.guardado();
    assert.deepEqual(g.historial, ['de-otra-lista', idCanario(2), pendiente.id], 'se quedan la última oída y la que está en curso');
    assert.deepEqual(g.apartada.cancion, pendiente);
    assert.equal(await c.js(`document.getElementById('olvidar').disabled`), true);
    await c.tocar('Volver al inicio');
    await c.en('inicio');
    await c.tocar('¡Va la pendiente!');
    await c.en('lista');
    limpio(c);
  });

  test('«Nueva partida» ofrece guardar el historial, sin obligar', async () => {
    const c = await conHistorial({ historial: [idCanario(1)], partida: { anios: { 1960: 1 } } });
    await c.js(`navigator.clipboard.writeText = async (t) => { window.loCopiado = t; }; navigator.share = undefined`);
    await c.tocar('Nueva partida');
    await c.en('confirmar');
    await c.tocar('Guardar historial');
    await c.hasta(`document.body.innerText.includes('Historial copiado')`);
    assert.equal(await c.pantalla(), 'confirmar');
    assert.deepEqual((await c.guardado()).partida.anios, { 1960: 1 }, 'guardar no empieza la partida');
    await c.tocar('¡Arrancamos!');
    await c.en('inicio');
    const g = await c.guardado();
    assert.deepEqual([g.partida, g.historial], [{ anios: {}, ids: [] }, [idCanario(1)]]);
    limpio(c);
  });

  const aHistorial = async (c) => { await c.tocar('Historial'); await c.en('historial'); };
  const ids = (n) => Array.from({ length: n }, (_, i) => idCanario(i + 1));

  test('la partida sigue mientras haya una canción con tarjeta: repite la de otra partida antes que una de esta', async () => {
    // 1990 ya no tiene tarjetas, así que la canción 3, sin oír, no puede salir. La 5 es de otra partida.
    const c = await conHistorial({ partida: { anios: { 1990: 2 }, ids: [1, 4, 6, 7, 2].map(idCanario) }, historial: [5, 1, 4, 6, 7, 2].map(idCanario) }, { azar: 0.99, catalogo: csvCanario([1990, 1990, 1990, 2001, 1983, 2002, 2003]) });
    await c.tocar('¡Que suene!');
    await c.en('lista');
    assert.equal((await c.guardado()).turno.cancion.id, idCanario(5));
    assert.match(await c.texto(), /Ya oyeron todas las canciones disponibles/);
    await oirla(c);
    await c.tocar('¡Que suene!');
    await c.en('lista');
    assert.notEqual((await c.guardado()).turno.cancion.id, idCanario(5), 'la última no se repite');
    limpio(c);
  });

  test('«Olvidar» conserva la última oída, y no sale enseguida', async () => {
    const c = await conHistorial({ historial: ids(2) }, { catalogo: csvCanario([1990, 1982]), azar: 0.99 });
    await aHistorial(c);
    await c.tocar('Olvidar las que ya oímos');
    await c.en('olvidar');
    await c.tocar('Olvidar');
    await c.en('historial');
    assert.deepEqual((await c.guardado()).historial, [idCanario(2)]);
    await c.tocar('Volver al inicio');
    await c.en('inicio');
    await c.tocar('¡Que suene!');
    await c.en('lista');
    assert.equal((await c.guardado()).turno.cancion.id, idCanario(1));
    limpio(c);
  });

  test('«Guardar historial» tocado dos veces guarda una vez, y no cambia de pantalla a quien ya se fue', async () => {
    const c = await conHistorial({ historial: ids(2) });
    // Como el navegador: con un menú abierto, el segundo intento da InvalidStateError.
    await c.js(`window.veces = 0; window.copias = 0;
      navigator.share = () => { window.veces++; return window.veces > 1 ? Promise.reject(new DOMException('', 'InvalidStateError')) : new Promise((r, x) => { window.fallar = () => x(new Error('no')); window.cerrar = () => x(new DOMException('', 'AbortError')); }); };
      navigator.clipboard.writeText = () => { window.copias++; return Promise.reject(new Error('no')); }`);
    await aHistorial(c);
    await c.tocar('Guardar historial');
    await c.tocar('Guardar historial');
    await pausa(150);
    assert.deepEqual([await c.pantalla(), await c.js('window.veces'), await c.js('window.copias')], ['historial', 1, 0]);
    await c.js('window.cerrar()');
    await pausa(150);
    assert.deepEqual([await c.pantalla(), await c.js(`document.getElementById('aviso').hidden`)], ['historial', true]);
    // Se va a otra pantalla con el guardado en camino, y falla después.
    await c.js('window.veces = 0');
    await c.tocar('Guardar historial');
    await c.tocar('Volver al inicio');
    await c.en('inicio');
    await c.js('window.fallar()');
    await pausa(150);
    assert.deepEqual([await c.pantalla(), await c.js('window.copias')], ['inicio', 0]);
    limpio(c);
  });

  test('«Listo» siempre regresa a «Historial», aunque se haya guardado dos veces o desde «Nueva partida»', async () => {
    const c = await conHistorial({ historial: ids(2) });
    await c.js(`navigator.share = undefined; window.fallas = []; navigator.clipboard.writeText = () => new Promise((r, x) => { window.fallas.push(() => x(new Error('no'))); })`);
    await c.tocar('Nueva partida');
    await c.en('confirmar');
    await c.tocar('Guardar historial');
    await c.tocar('Guardar historial');
    await c.js('window.fallas.forEach((f) => f())');
    await c.en('copiar');
    await c.tocar('Listo');
    await c.en('historial');
    limpio(c);
  });

  test('una repetida que espera en Inicio cuenta como oída en el texto y en los conteos', async () => {
    const c = await conHistorial({ historial: ids(3) }, { catalogo: csvCanario([1990, 1982, 2001]) });
    await c.tocar('¡Que suene!');
    await c.en('lista');
    await c.tocar('Volver');
    await c.en('inicio');
    await aHistorial(c);
    await c.js(`navigator.share = async ({ text }) => { window.enviado = text; }`);
    await c.tocar('Guardar historial');
    await c.hasta('window.enviado');
    const g = await c.guardado();
    assert.equal(g.apartada.reciclada, true);
    assert.equal(await c.js('window.enviado'), escribirTexto(g.historial, new Date()));
    assert.match(await c.texto(), /Quedan 0 de 3 sin oír/);
    await c.tocar('Olvidar las que ya oímos');
    await c.en('olvidar');
    assert.match(await c.texto(), /ya oyeron 3 canciones: 1 podrá volver a salir/);
    limpio(c);
  });

  test('recuperar varios historiales juntos los suma todos; si uno está dañado lo dice y pide confirmar', async () => {
    const c = await conHistorial({ historial: [idCanario(9)] });
    await aHistorial(c);
    const [uno, dos, tres] = [ids(2), [3, 4].map(idCanario), [5, 6].map(idCanario)].map((l) => escribirTexto(l));
    await pegar(c, `${uno}\n[26/12/26] Carlos: ${dos}`);
    await c.en('sumar');
    assert.match(await c.texto(), /Son 2 historiales\. Traen 4 canciones: 4 nuevas/);
    assert.doesNotMatch(await c.texto(), /incompleto/);
    await c.tocar('Sumar');
    await c.en('historial');
    assert.deepEqual((await c.guardado()).historial, [1, 2, 3, 4, 9].map(idCanario));
    await pegar(c, `${dos.slice(0, -5)}\n${tres}`);
    await c.en('sumar');
    assert.match(await c.texto(), /Trae 2 canciones: 2 nuevas[^]*Otro historial está incompleto o cambiado, y no se suma/);
    assert.equal((await c.guardado()).historial.length, 5, 'falta confirmar');
    await c.tocar('Sumar');
    await c.en('historial');
    assert.deepEqual((await c.guardado()).historial, [5, 6, 1, 2, 3, 4, 9].map(idCanario));
    limpio(c);
  });

  test('el error al recuperar se ve junto a «Revisar», también con poca altura, como con el teclado abierto', async () => {
    for (const alto of [844, 380, 300]) {
      const c = await conHistorial({ historial: [idCanario(3)] }, { alto });
      await aHistorial(c);
      await pegar(c, 'hola');
      await pausa(100);
      const r = await c.js(`(() => {
        const e = [...document.querySelectorAll('[role=alert]')].find((x) => x.checkVisibility());
        const q = e.getBoundingClientRect();
        return { visible: q.top >= 0 && q.bottom <= innerHeight, distancia: document.getElementById('revisar').getBoundingClientRect().top - q.bottom, texto: e.innerText };
      })()`);
      assert.match(r.texto, /no es un historial/);
      assert.ok(r.visible && r.distancia >= 0 && r.distancia < 30, `a ${alto} px: ${JSON.stringify(r)}`);
      await c.tocar('Cancelar');
      await c.en('historial');
      await c.tocar('Recuperar historial');
      await c.en('recuperar');
      assert.equal(await c.js(`document.getElementById('error-pegado').hidden`), true);
      limpio(c);
    }
  });

  test('recordatorio de guardar: sale con 20 sin guardar, se quita al guardar o descartar, y vuelve con otras 20', async () => {
    const c = await conHistorial({ historial: ids(18) });
    const visible = () => c.js(`document.getElementById('recordatorio').checkVisibility()`);
    const oir = async () => {
      await c.tocar('¡Que suene!'); await c.en('lista');
      await oirla(c);
    };
    const agregar = async (n) => { // como si se hubieran jugado otras n
      await c.js(`(() => { const g = JSON.parse(localStorage.getItem('hitazo-app-v1')); const hay = g.historial.length; for (let i = 0; i < ${n}; i++) g.historial.push('Canario' + String(200 - hay - i).padStart(15, '0')); localStorage.setItem('hitazo-app-v1', JSON.stringify(g)); })()`);
      await c.ir(); await c.en('inicio');
    };
    await oir();
    assert.equal(await visible(), false, 'con 19 no sale');
    await c.tocar('¡Que suene!');
    await c.en('lista');
    await c.tocar('Volver');
    await c.en('inicio');
    assert.equal(await visible(), false, 'la que falta revelar no cuenta');
    await c.tocar('¡Va la pendiente!');
    await c.en('lista');
    await oirla(c);
    assert.match(await c.texto(), /Hay 20 canciones sin guardar/);
    await c.tocar('Ahora no');
    await c.hasta(`!document.getElementById('recordatorio').checkVisibility()`);
    await agregar(19);
    assert.equal(await visible(), false, 'descartado: no regresa con 19 más');
    await oir();
    assert.equal(await visible(), true);
    // Si no se pudo guardar, sigue; al guardar, se quita.
    await c.js(`navigator.share = async () => { throw new DOMException('', 'AbortError'); }`);
    await c.tocar('Guardar historial');
    await pausa(150);
    assert.equal(await visible(), true);
    await c.js(`navigator.share = async () => {}`);
    await c.tocar('Guardar historial');
    await c.hasta(`!document.getElementById('recordatorio').checkVisibility()`);
    await c.ir();
    await c.en('inicio');
    assert.equal(await visible(), false);
    limpio(c);
  });

  test('recordatorio en una dirección http: se quita al copiar todo el recuadro, no solo una parte', async () => {
    const c = await conHistorial({ historial: ids(20) }, { origen: 'http://192.168.1.20:9' });
    await c.tocar('Guardar historial');
    await c.en('copiar');
    await c.js(`(() => { const t = document.getElementById('texto-historial'); t.focus(); t.setSelectionRange(0, 30); document.execCommand('copy'); })()`);
    assert.deepEqual((await c.guardado()).respaldadas ?? [], []);
    await c.tocar('Copiar');
    await c.hasta(`document.body.innerText.includes('Copiado.')`);
    await c.tocar('Listo');
    await c.en('historial');
    await c.tocar('Volver al inicio');
    await c.en('inicio');
    assert.equal(await c.js(`document.getElementById('recordatorio').checkVisibility()`), false);
    limpio(c);
  });

  // --- Lista de canciones ---

  const conHoja = { hojaCsv: HOJA };
  test('la hoja manda, y al cambiar una fila cambia la canción', async () => {
    let filas = [1970];
    const c = await nuevo({ config: conHoja, hoja: () => ({ cuerpo: csvCanario(filas), tipo: 'text/csv' }) });
    await c.en('inicio');
    assert.match(await c.texto(), /Queda 1 de 1 sin oír/);
    filas = [1970, 1980, 1990];
    await c.tocar('Actualizar canciones');
    await c.hasta(`document.getElementById('datos-estado').textContent.includes('Quedan 3 de 3 sin oír')`);
    c.hoja = () => ({ falla: true });
    await c.tocar('Actualizar canciones');
    await c.hasta(`document.body.innerText.includes('Siguen las canciones que ya estaban cargadas')`);
    assert.match(await c.texto(), /Quedan 3 de 3/);
    limpio(c);
  });

  for (const [caso, hoja] of [['no responde', () => ({ falla: true })], ['da error 500', () => ({ estado: 500 })], ['contesta HTML', () => ({ cuerpo: '<!doctype html><p>Inicia sesión' })],
    ['tarda demasiado', async () => { await pausa(9000); return { falla: true }; }]]) {
    test(`si la hoja ${caso}, se usa el respaldo y se dice en Inicio`, async () => {
      const c = await nuevo({ config: conHoja, hoja });
      await c.en('inicio');
      const t = await c.texto();
      assert.match(t, /Se usa la lista de respaldo/);
      assert.match(t, /Quedan 200 de 200 sin oír/);
      assert.match(t, /Reintentar/);
      await c.tocar('¡Que suene!');
      await c.en('lista');
      limpio(c);
    });
  }

  test('si fallan las dos, mensaje claro y botón para reintentar', async () => {
    const c = await nuevo({ config: conHoja, catalogo: null });
    await c.en('inicio');
    assert.match(await c.texto(), /No se pudieron cargar las canciones/);
    assert.equal(await c.js(`document.querySelector('.siguiente').disabled`), true);
    c.catalogo = csvCanario([1990]);
    await c.tocar('Reintentar');
    await c.hasta(`document.body.innerText.includes('Queda 1 de 1 sin oír')`);
    await c.tocar('¡Que suene!');
    await c.en('lista');
    limpio(c);
  });

  test('«Reintentar» sin red conserva las canciones ya cargadas, aunque vengan del respaldo', async () => {
    const c = await nuevo({ config: conHoja });
    await c.en('inicio');
    assert.match(await c.texto(), /Se usa la lista de respaldo/);
    c.catalogo = null; // ahora fallan las dos
    await c.tocar('Reintentar');
    await c.hasta(`document.body.innerText.includes('Siguen las canciones que ya estaban cargadas')`);
    await c.tocar('¡Que suene!');
    await c.en('lista');
    limpio(c);
  });

  test('un año sin tarjeta impresa cuenta como fila con error y no se sortea', async () => {
    const c = await nuevo({ catalogo: csvCanario([1090, 1959, 1990, 2027]) });
    await c.en('inicio');
    assert.match(await c.texto(), /no se usan: 2, 3, 5\./);
    await jugarYRevelar(c);
    assert.match(await c.texto(), /1990/);
    limpio(c);
  });

  test('los datos se pintan como texto, nunca como HTML', async () => {
    const catalogo = `lista,carta,titulo,artista,anio,spotify_url\ncanarios,1,"<img src=x onerror=""window.malo=1"">","<b>Artista</b>, y otro",1990,https://open.spotify.com/track/${idCanario(1)}`;
    const c = await nuevo({ catalogo });
    await c.en('inicio');
    await jugarYRevelar(c);
    assert.ok((await c.texto()).includes('<img src=x onerror="window.malo=1">'));
    assert.deepEqual(await c.js(`[document.querySelectorAll('#titulo *, #artista *').length, window.malo ?? null]`), [0, null]);
    limpio(c);
  });

  // --- Niveles ---

  // [nombre, cuenta, elegido] de cada nivel, como se ven en Inicio.
  const losNiveles = (c) => c.js(`[...document.querySelectorAll('#niveles button')].map((b) => [b.children[0].textContent, b.children[1].textContent, b.getAttribute('aria-pressed') === 'true'])`);
  const seVe = (c, id) => c.js(`document.getElementById('${id}').checkVisibility()`);

  test('niveles: cada uno dice cuántas quedan, solo salen las suyas, y cambiar a media partida o recargar no pierde nada', async () => {
    const c = await nuevo({ catalogo: CSV_NIVELES });
    await c.en('inicio');
    assert.deepEqual(await losNiveles(c), [['1 · Hitazos: fácil', '4 sin oír', true], ['2 · Me suena: medio', '3 sin oír', false], ['3 · Joyitas: difícil', '2 sin oír', false]]);
    assert.equal(await seVe(c, 'datos-estado'), false, 'la cuenta no se repite');
    await jugarYRevelar(c);
    await c.tocar('Volver al inicio');
    await c.en('inicio');
    const antes = await c.guardado();
    await c.tocar('3 · Joyitas: difícil');
    const despues = await c.guardado();
    assert.deepEqual([despues.partida, despues.historial, despues.nivel], [antes.partida, antes.historial, 'joyitas']);
    await c.ir();
    await c.en('inicio');
    assert.deepEqual(await losNiveles(c), [['1 · Hitazos: fácil', '3 sin oír', false], ['2 · Me suena: medio', '3 sin oír', false], ['3 · Joyitas: difícil', '2 sin oír', true]]);
    for (const boton of ['¡Que suene!', '¡Otra, otra!']) {
      await c.tocar(boton); await c.en('lista');
      await c.reproducir(); await c.en('juego');
      await c.mantener('¡Que se sepa!'); await c.en('revelada');
    }
    const g = await c.guardado();
    assert.deepEqual([g.historial, g.partida.anios], [[1, 9, 10].map(idCanario), { 1961: 1, 1968: 1, 2011: 1 }]);
    limpio(c);
  });

  test('Inicio: pregunta qué tan difícil, marca el elegido también con un círculo, y a 390 × 664 niveles y «¡Que suene!» caben sin deslizar', async () => {
    const c = await nuevo({ ancho: 390, alto: 664, catalogo: CSV_NIVELES });
    await c.en('inicio');
    assert.match(await c.texto(), /¿Qué tan difícil\?/);
    const r = () => c.js(`({ circulos: [...document.querySelectorAll('#niveles b')].map((b) => getComputedStyle(b, '::before').backgroundImage !== 'none'),
      cabe: ['#cual-nivel', '#niveles', '[data-pantalla=inicio] .siguiente'].every((s) => { const q = document.querySelector(s).getBoundingClientRect(); return q.top >= 0 && q.bottom <= innerHeight; }),
      grandes: [...document.querySelectorAll('[data-pantalla=inicio] .principal')].filter((b) => b.checkVisibility()).length, deslizado: scrollY })`);
    assert.deepEqual(await r(), { circulos: [true, false, false], cabe: true, grandes: 1, deslizado: 0 });
    // También con el aviso de partida nueva arriba.
    await c.tocar('Nueva partida'); await c.en('confirmar');
    await c.tocar('¡Arrancamos!'); await c.en('inicio');
    assert.deepEqual(await r(), { circulos: [true, false, false], cabe: true, grandes: 1, deslizado: 0 });
    limpio(c);
  });

  test('niveles: el que no tiene canciones no se ofrece, y con una sola lista no hay selector', async () => {
    const c = await nuevo({ catalogo: CSV_NIVELES.replaceAll('me-suena', 'otra') });
    await c.js(`localStorage.setItem('hitazo-app-v1', '{"nivel":"me-suena"}')`);
    await c.ir();
    await c.en('inicio');
    assert.deepEqual((await losNiveles(c)).map(([n, , e]) => [n, e]), [['1 · Hitazos: fácil', true], ['3 · Joyitas: difícil', false]], 'si el elegido ya no está, va el primero');
    c.catalogo = CSV_NIVELES.replaceAll('me-suena', 'otra').replaceAll('hitazos', 'otra');
    await c.ir();
    await c.en('inicio');
    assert.deepEqual([await seVe(c, 'nivel'), await seVe(c, 'datos-estado')], [false, true]);
    assert.match(await c.texto(), /Quedan 2 de 2 sin oír/);
    limpio(c);
  });

  test('niveles: un nivel mal escrito se dice en Inicio, sin llenar la pantalla de números', async () => {
    const c = await nuevo({ catalogo: `${CSV_NIVELES}${'me suena,1,T,A,1990,x\n'.repeat(20)}` });
    await c.en('inicio');
    assert.match(await c.texto(), /Filas con errores, que no se usan: 9, 12, 13, 14, 15, 16, 17, 18 y 13 más\./);
    limpio(c);
  });

  test('niveles: las canciones de la lista general no salen como errores; una nota cortada por una coma, sí', async () => {
    const general = csvCanario([1990, 1991]).split('\r\n').slice(1).join('\n');
    const c = await nuevo({ catalogo: `${CSV_NIVELES}${general}\n` });
    await c.en('inicio');
    assert.match(await c.texto(), /Filas con errores, que no se usan: 9\./);
    const [cabeza, ...filas] = CSV_NIVELES.trim().split('\n');
    const d = await nuevo({ catalogo: [`${cabeza},nota`, `${filas[0]},el sencillo, en otro año`, ...filas.slice(1)].join('\n') });
    await d.en('inicio');
    assert.match(await d.texto(), /Filas con errores, que no se usan: 2, 9\./);
    limpio(c); limpio(d);
  });

  test('niveles: la canción lista espera al cambiar de nivel, y la siguiente ya es del nuevo', async () => {
    const c = await nuevo({ catalogo: CSV_NIVELES });
    await c.en('inicio');
    await c.tocar('¡Que suene!'); await c.en('lista');
    await c.tocar('Volver'); await c.en('inicio');
    assert.doesNotMatch(await c.texto(), /El nivel cambia en la siguiente/);
    await c.tocar('2 · Me suena: medio');
    assert.match(await c.texto(), /Quedó una canción lista, sin sonar\. El nivel cambia en la siguiente\./);
    await c.tocar('¡Va la pendiente!'); await c.en('lista');
    assert.equal((await c.guardado()).turno.cancion.id, idCanario(1));
    await oirla(c);
    await c.tocar('¡Que suene!'); await c.en('lista');
    assert.equal((await c.guardado()).turno.cancion.id, idCanario(5));
    limpio(c);
  });

  test('niveles: si a uno se le acaban las tarjetas, la app ofrece cambiar; «Olvidar» solo toca el elegido', async () => {
    const c = await conHistorial({ nivel: 'me-suena', partida: { anios: { 1990: 2 } }, historial: [1, 5, 6, 7, 2].map(idCanario) }, { catalogo: CSV_NIVELES });
    await c.tocar('¡Que suene!');
    await c.hasta(`document.getElementById('aviso').textContent.includes('cambia de nivel o empieza una partida nueva')`);
    await c.tocar('Historial'); await c.en('historial');
    assert.match(await c.texto(), /1 · Hitazos\n2 de 4 sin oír\n2 · Me suena\n0 de 3 sin oír\n3 · Joyitas\n2 de 2 sin oír/);
    await c.tocar('Olvidar las oídas de Me suena'); await c.en('olvidar');
    assert.match(await c.texto(), /De Me suena ya oyeron 3 canciones: 3 podrán volver a salir\. Los otros niveles no cambian\./);
    await c.tocar('Olvidar'); await c.en('historial');
    assert.deepEqual((await c.guardado()).historial, [1, 2].map(idCanario));
    limpio(c);
  });

  // --- Avisos ---

  test('la app nunca aconseja cambiar a un nivel sin tarjetas, tampoco después de jugar la que esperaba en Inicio', async () => {
    // Queda una tarjeta de 1990, y es la de la canción que espera. «Me suena» solo tiene de 1990.
    const catalogo = [...CSV_NIVELES.split('\n').filter((f) => /^(lista|me-suena)/.test(f)), `hitazos,1,Título Canario 1,Artista Canario 1,1990,https://open.spotify.com/track/${idCanario(1)}`].join('\n');
    const cancion = { id: idCanario(1), titulo: 'Título Canario 1', artista: 'Artista Canario 1', anio: '1990' };
    const c = await conHistorial({ apartada: { cancion, reciclada: false }, partida: { anios: { 1990: 1 }, ids: [idCanario(1)] }, historial: [idCanario(1)] }, { catalogo });
    await c.tocar('¡Va la pendiente!'); await c.en('lista');
    await c.reproducir(); await c.en('juego');
    await c.mantener('¡Que se sepa!'); await c.en('revelada');
    await c.tocar('¡Otra, otra!'); await c.en('inicio');
    assert.match(await c.texto(), /todos los años que quedaban\. Para seguir, empieza una partida nueva/);
    assert.doesNotMatch(await c.texto(), /cambia de nivel/);
    limpio(c);
  });

  const aLaVista = (c, id) => c.js(`(() => { const q = document.getElementById('${id}').getBoundingClientRect(); return q.height > 0 && q.top >= 0 && q.bottom <= innerHeight; })()`);

  test('un aviso nuevo queda a la vista aunque la pantalla esté deslizada, también si se repite', async () => {
    const c = await conHistorial({ partida: { anios: { 1961: 2, 1974: 2, 1985: 2, 1999: 2 } }, historial: ids(25) }, { catalogo: CSV_NIVELES, ancho: 320, alto: 420 });
    for (let i = 0; i < 2; i++) {
      await c.js('scrollTo(0, 1e6)');
      assert.equal(await aLaVista(c, 'aviso'), false);
      await c.tocar('¡Que suene!');
      await c.hasta(`document.getElementById('aviso').textContent.includes('cambia de nivel')`);
      assert.equal(await aLaVista(c, 'aviso'), true);
    }
    await c.js('scrollTo(0, 1e6)');
    await c.js(`Object.defineProperty(navigator, 'onLine', { value: false }); dispatchEvent(new Event('offline'))`);
    assert.equal(await aLaVista(c, 'sin-internet'), true);
    limpio(c);
  });

  test('«Guardar historial» vuelve a responder si el menú de compartir no contesta: al volver a la página o a los pocos segundos', async () => {
    const c = await conHistorial({ historial: ids(2) });
    await c.js(`window.veces = 0; window.copias = 0; navigator.share = () => { window.veces++; return new Promise(() => {}); }`);
    await aHistorial(c);
    await c.tocar('Guardar historial');
    await c.tocar('Guardar historial');
    assert.equal(await c.js('window.veces'), 1);
    await c.js(`document.dispatchEvent(new Event('visibilitychange'))`);
    await c.tocar('Guardar historial');
    assert.equal(await c.js('window.veces'), 2, 'al volver a la página');
    await pausa(4300);
    // El menú sigue abierto para el navegador: se copia.
    await c.js(`navigator.share = () => Promise.reject(new DOMException('', 'InvalidStateError')); navigator.clipboard.writeText = async () => { window.copias++; }`);
    await c.tocar('Guardar historial');
    await c.hasta(`document.body.innerText.includes('Historial copiado')`);
    assert.equal(await c.js('window.copias'), 1);
    limpio(c);
  });

  test('«Olvidar» desactivado dice por qué', async () => {
    const c = await conHistorial({});
    await aHistorial(c);
    assert.match(await c.texto(), /Todavía no han oído ninguna\./);
    const d = await conHistorial({ historial: ids(1) });
    await aHistorial(d);
    assert.equal(await d.js(`document.getElementById('olvidar').disabled`), true);
    assert.match(await d.texto(), /Solo han oído la última, y esa se queda/);
    const e = await conHistorial({ historial: ids(2) });
    await aHistorial(e);
    assert.equal(await seVe(e, 'por-que-no'), false);
    // Lo que oye quien usa lector de pantalla: el motivo solo si aplica.
    const seOye = async (p) => {
      const { result: { objectId } } = await p.cdp('Runtime.evaluate', { expression: `document.getElementById('olvidar')` });
      const { nodes: [boton] } = await p.cdp('Accessibility.getPartialAXTree', { objectId, fetchRelatives: false });
      assert.match(boton.name.value, /^Olvidar/i);
      return boton.description?.value ?? '';
    };
    assert.deepEqual([await seOye(c), await seOye(d), await seOye(e)], ['Todavía no han oído ninguna.', 'Solo han oído la última, y esa se queda para que no salga enseguida.', '']);
    limpio(c); limpio(d); limpio(e);
  });

  test('«sin internet» sale en Inicio, Canción lista y «¿Ya decidieron todos?», y en ninguna otra', async () => {
    const c = await nuevo();
    await c.en('inicio');
    await c.js(`Object.defineProperty(navigator, 'onLine', { value: false }); dispatchEvent(new Event('offline'))`);
    const sale = async (pantalla, si) => { await c.en(pantalla); assert.equal(await seVe(c, 'sin-internet'), si, pantalla); };
    await sale('inicio', true);
    await c.tocar('Historial'); await sale('historial', false);
    await c.tocar('Volver al inicio'); await c.en('inicio');
    await c.tocar('Cómo se juega'); await sale('reglamento', false);
    await c.tocar('¡Ya entendí!'); await c.en('inicio');
    await c.tocar('¡Que suene!'); await sale('lista', true);
    await c.reproducir(); await sale('juego', true);
    await c.mantener('¡Que se sepa!'); await sale('revelada', false);
    limpio(c);
  });

  test('«¡Otra, otra!» mientras cargan las canciones lo dice y sigue sola; si se regresa a Inicio, ya no', async () => {
    let soltar;
    const c = await nuevo({ config: { hojaCsv: HOJA }, hoja: () => ({ falla: true }) });
    await c.en('inicio');
    await jugarYRevelar(c);
    c.hoja = () => new Promise((r) => { soltar = () => r({ falla: true }); });
    const recargar = async () => { soltar = null; await c.ir(); await c.en('revelada'); while (!soltar) await pausa(10); await c.tocar('¡Otra, otra!'); };
    await recargar();
    assert.equal(await c.pantalla(), 'revelada');
    assert.match(await c.texto(), /Cargando las canciones… La siguiente sale en cuanto lleguen\./);
    soltar();
    await c.en('lista');
    await c.reproducir(); await c.en('juego');
    await c.mantener('¡Que se sepa!'); await c.en('revelada');
    await recargar();
    await c.tocar('Volver al inicio');
    soltar();
    await c.en('inicio');
    await pausa(200);
    assert.equal(await c.pantalla(), 'inicio');
    limpio(c);
  });

  // --- Si la app no carga ---

  const NO_CARGO = 'No cargó bien. Revisa el internet.\nReintentar';
  const seVeNoCargo = `document.getElementById('no-cargo').checkVisibility()`;
  const crudo = (c) => c.js(`localStorage.getItem('hitazo-app-v1')`);
  // Sin esperar a que la página termine: con un archivo en camino, nunca termina.
  const abrirSinEsperar = (c) => c.cdp('Page.navigate', { url: `${c.origen}/` });

  test('si un módulo no llega, lo dice de inmediato; «Reintentar» recarga y el turno sigue intacto', async () => {
    const c = await nuevo();
    await c.en('inicio');
    await jugar(c);
    const antes = await crudo(c);
    for (const [cual, respuesta] of [['app.js', { falla: true }], ['sorteo.js', { falla: true }], ['reglamento.js', { estado: 404 }]]) {
      c.archivo = (a) => (a === cual ? respuesta : null);
      await c.ir();
      await c.hasta(seVeNoCargo, 2000);
      assert.equal(await c.texto(), NO_CARGO, cual);
      assert.equal(await crudo(c), antes, cual);
    }
    const { x, ancho, alto } = await c.js(`(() => { const q = document.querySelector('#no-cargo button').getBoundingClientRect(); return { x: q.x, ancho: q.width, alto: q.height }; })()`);
    assert.ok(x >= 0 && x + ancho <= 390 && alto >= 44);
    // Sigue sin internet: vuelve a decirlo.
    await c.js('window.vieja = true');
    await c.tocar('Reintentar');
    await c.hasta(`!window.vieja && ${seVeNoCargo}`);
    c.archivo = null;
    await c.tocar('Reintentar');
    await c.en('juego');
    assert.equal(await c.js(seVeNoCargo), false);
    assert.equal(await crudo(c), antes);
    limpio(c);
  });

  test('si un módulo tarda, el mensaje sale a los pocos segundos y se quita solo cuando la app llega; uno de otra versión también lo muestra', async () => {
    const c = await nuevo();
    await c.en('inicio');
    await jugar(c);
    const antes = await crudo(c);
    let soltar;
    const tarde = new Promise((r) => { soltar = r; });
    c.archivo = (a) => (a === 'turno.js' ? tarde : null);
    await abrirSinEsperar(c);
    await c.hasta(seVeNoCargo, 8000);
    assert.equal(await c.texto(), NO_CARGO);
    soltar(null);
    await c.en('juego');
    assert.equal(await c.js(seVeNoCargo), false);
    assert.equal(await crudo(c), antes);
    limpio(c);
    // Llega, pero no trae lo que los demás le piden.
    c.archivo = (a) => (a === 'mantener.js' ? { cuerpo: 'export const otra = 1;', tipo: 'text/javascript' } : null);
    await c.ir();
    await c.hasta(seVeNoCargo, 8000);
    assert.equal(await crudo(c), antes);
  });

  test('en la carga normal, o si un módulo tarda un par de segundos, «No cargó bien» no se ve ni un instante', async () => {
    const c = await (await chrome.celular({ azar: 0 })).pestana();
    // Revisa en cada cambio de la página y en cada cuadro.
    await c.cdp('Page.addScriptToEvaluateOnNewDocument', { source: `(() => {
      window.cuadros = 0; window.sevio = false;
      const ver = () => { if (document.getElementById('no-cargo')?.checkVisibility()) window.sevio = true; };
      new MutationObserver(ver).observe(document, { subtree: true, childList: true, attributes: true });
      const cuadro = () => { window.cuadros++; ver(); requestAnimationFrame(cuadro); };
      cuadro();
    })()` });
    for (const espera of [0, 2000]) {
      c.archivo = async (a) => { if (a === 'canciones.js') await pausa(espera); };
      await abrirSinEsperar(c);
      await c.hasta(`performance.now() > 5500 && document.body.dataset.ver`, 9000); // también después del límite
      assert.equal(await c.pantalla(), 'inicio');
      assert.ok(await c.js('window.cuadros') > 10);
      assert.equal(await c.js('window.sevio'), false, `con ${espera} ms`);
    }
    limpio(c);
  });

  // --- Aspecto ---

  // Contraste de cada texto a la vista contra el primer fondo que tenga detrás.
  const pocoContraste = (c) => c.js(`(() => {
    const color = (t) => t.match(/[\\d.]+/g).map(Number);
    const luz = ([r, g, b]) => [r, g, b].map((v) => v / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
    const malos = [];
    const caminar = document.createTreeWalker(document.querySelector('main'), NodeFilter.SHOW_TEXT);
    while (caminar.nextNode()) {
      const e = caminar.currentNode.parentElement;
      if (!caminar.currentNode.data.trim() || !e.checkVisibility() || e.closest('svg')) continue;
      let f = e;
      while (f !== document.documentElement && color(getComputedStyle(f).backgroundColor)[3] === 0) f = f.parentElement;
      const [a, b] = [luz(color(getComputedStyle(e).color)), luz(color(getComputedStyle(f).backgroundColor))].sort((x, y) => y - x);
      const contraste = (a + 0.05) / (b + 0.05);
      if (contraste < 4.5) malos.push(caminar.currentNode.data.trim() + ': ' + contraste.toFixed(2));
    }
    return malos;
  })()`);

  const NOTA_60 = 'El álbum salió en 2007 y el sencillo en 2008, según la disq.';
  test('la nota: una canción sin ella no deja hueco, y se conserva al recargar aunque el catálogo cambie', async () => {
    const c = await nuevo({ catalogo: csvCanario([1990], 'canarios', NOTA_60) });
    await c.en('inicio');
    await jugar(c);
    c.catalogo = csvCanario([1990]);
    await c.ir();
    await c.en('juego');
    limpio(c);
    await c.mantener('¡Que se sepa!'); await c.en('revelada');
    assert.ok((await c.texto()).includes(NOTA_60));
    await c.tocar('¡Otra, otra!'); await c.en('lista');
    assert.ok(!(await c.js('document.body.textContent')).includes('disq'));
    await c.reproducir(); await c.en('juego');
    await c.mantener('¡Que se sepa!'); await c.en('revelada');
    assert.equal(await c.js(`document.getElementById('nota-anio').checkVisibility()`), false);
    limpio(c);
  });

  // --- Las frases del año ---

  const hayFrase = `document.getElementById('frase-1').checkVisibility()`;

  test('las dos frases del año: cada una abre su explicación, una a la vez, y sirven con teclado y lector de pantalla', async () => {
    const c = await nuevo({ catalogo: csvCanario([1990, 1990]) });
    await c.en('inicio');
    await jugarYRevelar(c);
    const FRASES = ['El año de Frase Canario 1990', 'El año de Segunda Canario 1990'];
    const EXPLICACIONES = ['\nExplicación Canario, de 1990.', '\nOtra explicación Canario, de 1990.'];
    // Cuáles están abiertas, según el lector de pantalla y según lo que se lee.
    const abiertas = async () => {
      const texto = await c.texto();
      const r = [];
      for (const [i, frase] of FRASES.entries()) {
        const { result: { objectId } } = await c.cdp('Runtime.evaluate', { expression: `document.getElementById('frase-${i + 1}')` });
        const { nodes: [boton] } = await c.cdp('Accessibility.getPartialAXTree', { objectId, fetchRelatives: false });
        assert.deepEqual([boton.role.value, boton.name.value.toLowerCase()], ['button', frase.toLowerCase()]);
        const dice = boton.properties.find((p) => p.name === 'expanded').value.value;
        assert.equal(texto.includes(EXPLICACIONES[i]), dice, frase);
        if (dice) r.push(i + 1);
      }
      return r;
    };
    assert.ok(FRASES.every((f) => f) && (await c.texto()).includes(FRASES[0]) && (await c.texto()).includes(FRASES[1]));
    assert.deepEqual(await abiertas(), []);
    // Con una abierta, tocar la otra cierra la primera; otro toque cierra la suya.
    for (const [toca, quedan] of [[0, [1]], [1, [2]], [0, [1]], [0, []], [1, [2]], [1, []]]) {
      await c.tocar(FRASES[toca]);
      assert.deepEqual(await abiertas(), quedan);
    }
    for (const n of [1, 2]) {
      await c.js(`document.getElementById('frase-${n}').focus()`);
      for (const [tecla, quedan] of [['Enter', [n]], [' ', []], ['Enter', [n]]]) {
        await c.tecla('keyDown', tecla); await c.tecla('keyUp', tecla);
        assert.deepEqual(await abiertas(), quedan, tecla);
      }
      // Tocar la explicación también la cierra.
      await c.toque(await c.js(`(() => { const q = document.getElementById('explicacion-${n}').getBoundingClientRect(); return { x: q.x + q.width / 2, y: q.y + q.height / 2 }; })()`));
      assert.deepEqual(await abiertas(), []);
    }
    // La siguiente canción empieza con las dos cerradas, y lo de la anterior ya no está en la página.
    await c.tocar(FRASES[1]);
    await c.tocar('¡Otra, otra!'); await c.en('lista');
    assert.ok(!(await c.js('document.body.textContent')).includes('Canario'));
    await c.reproducir(); await c.en('juego');
    await c.mantener('¡Que se sepa!'); await c.en('revelada');
    assert.deepEqual(await abiertas(), []);
    limpio(c);
  });

  test('si un año trae una sola frase, sale esa, centrada, y su explicación abre igual', async () => {
    const c = await nuevo({ frases: FRASES_CANARIO.split('\n').filter((f) => !f.startsWith('1990,El año de Segunda')).join('\n'), catalogo: csvCanario([1990]) });
    await c.en('inicio');
    await jugarYRevelar(c);
    assert.deepEqual([await seVe(c, 'frase-1'), await seVe(c, 'frase-2')], [true, false]);
    assert.ok(await c.js(`(() => { const q = document.getElementById('frase-1').getBoundingClientRect(); return Math.abs(q.x + q.width / 2 - innerWidth / 2) < 2; })()`), 'centrada');
    await c.tocar('El año de Frase Canario 1990');
    assert.match(await c.texto(), /Explicación Canario, de 1990/);
    limpio(c);
  });

  const LARGA = (anio) => csvCanario([anio], 'canarios', NOTA_60).replace('Título Canario 1', '(Yo no sé por qué siempre) Me dejas bailando a media canción en la fiesta de mi prima').replace('Artista Canario 1', 'Los Internacionales Hermanos Domínguez y su Conjunto Tropical con Mariachi Nuevo Amanecer');
  const OTRA_CABE = `document.querySelector('[data-pantalla=revelada] .siguiente').getBoundingClientRect().bottom <= document.documentElement.clientHeight`;

  test('las dos frases de cada año caben en los tres tamaños con título largo y nota: «¡Otra, otra!» se ve sin deslizar, y abrir una explicación no mueve ni tapa nada', async () => {
    const frases = readFileSync(join(import.meta.dirname, '..', 'data', 'frases.csv'), 'utf8');
    const todas = [...leerFrases(frases)];
    for (const [ancho, alto] of [[320, 568], [390, 664], [390, 844], [874, 402]]) {
      const c = await nuevo({ ancho, alto, frases, quieto: true, catalogo: LARGA(1965) });
      await c.en('inicio');
      await jugarYRevelar(c);
      for (const { frase } of leerFrases(frases).get('1965')) assert.ok((await c.texto()).includes(frase));
      const malas = await c.js(`document.fonts.ready.then(() => {
        const uno = (s) => document.querySelector('[data-pantalla=revelada] ' + s);
        const caja = (e) => e.getBoundingClientRect();
        const botones = [uno('#frase-1'), uno('#frase-2')], letras = botones.map((b) => b.firstElementChild), globos = [uno('#explicacion-1'), uno('#explicacion-2')];
        const quietos = [uno('.siguiente'), uno('.anio'), uno('#titulo'), uno('#artista'), ...botones];
        const acostado = innerWidth > innerHeight, ancho = innerWidth;
        const rotos = [];
        for (const [anio, suyas] of ${JSON.stringify(todas)}) {
          suyas.forEach((f, i) => { letras[i].textContent = f.frase; globos[i].textContent = f.explicacion; globos[i].hidden = true; });
          // La app mide otra vez cuando cambia el ancho: se le hace creer que cambió.
          Object.defineProperty(document.documentElement, 'clientWidth', { value: ancho + (anio % 2) + 1, configurable: true });
          dispatchEvent(new Event('resize'));
          const antes = quietos.map((e) => caja(e).top);
          const falla = [
            !acostado && caja(quietos[0]).bottom > innerHeight && '«¡Otra, otra!» no se ve ' + caja(quietos[0]).bottom,
            caja(letras[0]).right > caja(letras[1]).left && 'se enciman',
            document.documentElement.scrollWidth > ancho && 'desborda',
            ...letras.map((l, i) => (caja(l).left < 4 || caja(l).right > ancho - 4 || caja(botones[i]).height < 44) && 'frase'),
          ];
          for (const globo of globos) {
            globo.hidden = false;
            const g = caja(globo);
            falla.push(
              quietos.some((e, i) => caja(e).top !== antes[i]) && 'mueve',
              (g.top < 0 || g.left < 0 || g.right > ancho || g.bottom > innerHeight) && 'se sale ' + g.top,
              letras.some((l) => g.bottom > caja(l).top + 3) && 'tapa una frase',
              g.bottom > caja(uno('.faja')).top && 'tapa el año',
            );
            globo.hidden = true;
          }
          if (falla.some(Boolean)) rotos.push(anio + ': ' + falla.filter(Boolean));
        }
        return rotos;
      })`);
      assert.deepEqual(malas, [], `${ancho} × ${alto}`);
      assert.deepEqual(await pocoContraste(c), []);
      limpio(c);
    }
  });

  test('«¡Otra, otra!» sigue a la vista si las frases llegan después de revelar o si cambia el ancho; con título corto, el año sale en su tamaño completo', async () => {
    const c = await nuevo({ ancho: 390, alto: 664, frases: null, catalogo: LARGA(2024) });
    await c.en('inicio');
    await jugarYRevelar(c);
    assert.equal(await c.js(OTRA_CABE), true);
    c.frases = FRASES_CANARIO;
    await c.js(`dispatchEvent(new Event('online'))`);
    await c.hasta(hayFrase);
    assert.equal(await c.js(OTRA_CABE), true);
    // Con animaciones: al revelar, el año cae agrandado y no debe confundir la medida.
    const e = await nuevo({ ancho: 390, alto: 664, catalogo: LARGA(2024) });
    await e.en('inicio');
    await jugarYRevelar(e);
    assert.equal(await e.js(OTRA_CABE), true, 'con el año cayendo');
    // De una pantalla donde cabe en su tamaño completo a la más chica.
    const f = await nuevo({ ancho: 390, alto: 844, quieto: true, catalogo: LARGA(2024) });
    await f.en('inicio');
    await jugarYRevelar(f);
    await f.cdp('Emulation.setDeviceMetricsOverride', { width: 320, height: 568, deviceScaleFactor: 2, mobile: true });
    await f.hasta(`document.documentElement.clientWidth === 320 && ${OTRA_CABE}`);
    const talla = (x) => x.js(`parseFloat(getComputedStyle(document.querySelector('.faja .anio')).fontSize)`);
    const d = await nuevo({ ancho: 320, alto: 568, quieto: true, catalogo: csvCanario([2024]) });
    await d.en('inicio');
    await jugarYRevelar(d);
    assert.ok(Math.abs(await talla(d) - 39 * 3.2) < .5);
    assert.ok(await talla(f) < await talla(d));
    [c, d, e, f].forEach(limpio);
  });

  test('si las frases no cargan o faltan las de un año, la partida sigue igual y Revelada sale sin frase ni hueco', async () => {
    const sin1990 = FRASES_CANARIO.split('\n').filter((f) => !f.startsWith('1990')).join('\n');
    for (const frases of [null, '<!doctype html><title>Inicia sesión</title>', sin1990]) {
      const c = await nuevo({ frases, catalogo: csvCanario([1990, 1991]) });
      await c.en('inicio');
      await jugarYRevelar(c);
      assert.deepEqual(await c.js(`({ ocupa: document.getElementById('del-anio').checkVisibility(), texto: document.getElementById('del-anio').textContent.trim() })`), { ocupa: false, texto: '' });
      assert.match(await c.texto(), /1990\nTítulo Canario 1\nArtista Canario 1/);
      await c.tocar('¡Otra, otra!'); await c.en('lista');
      await c.reproducir(); await c.en('juego');
      await c.mantener('¡Que se sepa!'); await c.en('revelada');
      assert.equal(await seVe(c, 'frase-1'), frases === sin1990);
      // Al volver el internet se piden otra vez.
      c.frases = FRASES_CANARIO;
      await c.js(`dispatchEvent(new Event('online'))`);
      await c.hasta(hayFrase);
      assert.match(await c.texto(), /El año de Frase Canario 1991/);
      limpio(c);
    }
  });

  // Contesta data/frases.csv con lo que diga `respuesta()`, que puede tardar.
  const frasesCon = (c, respuesta) => { c.archivo = (a) => (a === 'data/frases.csv' ? respuesta() : null); };
  const SIRVE = { cuerpo: FRASES_CANARIO, tipo: 'text/csv' };

  test('internet inestable: «No hay internet» se quita en cuanto vuelve, aunque las frases sigan en camino', async () => {
    const c = await nuevo({ frases: null });
    await c.en('inicio');
    const conexion = (hay) => c.js(`Object.defineProperty(navigator, 'onLine', { value: ${hay}, configurable: true }); dispatchEvent(new Event('${hay ? 'online' : 'offline'}'))`);
    await conexion(false);
    assert.equal(await seVe(c, 'sin-internet'), true);
    let soltar;
    frasesCon(c, () => new Promise((r) => { soltar = r; }));
    await conexion(true);
    assert.equal(await seVe(c, 'sin-internet'), false);
    while (!soltar) await pausa(10); // sí las pidió, y no han llegado
    soltar(SIRVE);
    await jugarYRevelar(c);
    await c.hasta(hayFrase);
    limpio(c);
  });

  test('internet inestable: con dos descargas de frases a la vez, la que falla no borra las que ya llegaron', async () => {
    const c = await nuevo({ frases: null });
    await c.en('inicio');
    await jugarYRevelar(c);
    const enCamino = [];
    frasesCon(c, () => new Promise((r) => { enCamino.push(r); }));
    for (const n of [1, 2]) {
      await c.js(`dispatchEvent(new Event('online'))`);
      while (enCamino.length < n) await pausa(10);
    }
    enCamino[0](SIRVE);
    await c.hasta(hayFrase);
    enCamino[1]({ falla: true });
    await pausa(300);
    assert.equal(await c.js(hayFrase), true);
    await c.tocar('¡Otra, otra!'); await c.en('lista');
    await c.reproducir(); await c.en('juego');
    await c.mantener('¡Que se sepa!'); await c.en('revelada');
    assert.equal(await c.js(hayFrase), true);
    limpio(c);
  });

  test('internet inestable: si las frases fallaron, se piden otra vez con «Reintentar» y con «Actualizar canciones»', async () => {
    const c = await nuevo({ frases: null, catalogo: null });
    await c.en('inicio');
    Object.assign(c, { frases: FRASES_CANARIO, catalogo: csvCanario([1990]) });
    await c.tocar('Reintentar'); await c.en('inicio');
    await jugarYRevelar(c);
    await c.hasta(hayFrase);
    const d = await nuevo({ frases: null, config: { hojaCsv: HOJA }, hoja: () => ({ cuerpo: csvCanario([1990]), tipo: 'text/csv' }) });
    await d.en('inicio');
    d.frases = FRASES_CANARIO;
    await d.tocar('Actualizar canciones'); await d.en('inicio');
    await jugarYRevelar(d);
    await d.hasta(hayFrase);
    limpio(c); limpio(d);
  });

  test('internet inestable: si las frases fallaron, se piden otra vez al volver a la página; si ya están, no', async () => {
    for (const volver of [`document.dispatchEvent(new Event('visibilitychange'))`, `dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }))`]) {
      const c = await nuevo({ frases: null });
      await c.en('inicio');
      await jugarYRevelar(c);
      assert.equal(await c.js(hayFrase), false);
      let pedidas = 0;
      frasesCon(c, () => { pedidas++; return SIRVE; });
      await c.js(volver);
      await c.hasta(hayFrase);
      await c.js(volver);
      await pausa(200);
      assert.equal(pedidas, 1);
      limpio(c);
    }
  });

  test('títulos y artistas largos se leen completos: con nota, ninguna palabra se parte ni se sale, en los tres tamaños', async () => {
    for (const [ancho, alto] of [[320, 568], [390, 844], [430, 932]]) {
      for (const [titulo, artista] of [['Supercalifragilisticoespialidoso', 'Desafortunadamente'], ['(Yo no sé por qué siempre) Me dejas bailando a media canción en la fiesta de mi prima, la de Guadalajara', 'Los Internacionales Hermanos Domínguez y su Conjunto Tropical con Mariachi Nuevo Amanecer']]) {
        const c = await nuevo({ ancho, alto, quieto: true, catalogo: csvCanario([2008], 'canarios', NOTA_60).replace('Título Canario 1', `"${titulo}"`).replace('Artista Canario 1', artista) });
        await c.en('inicio');
        await jugarYRevelar(c);
        const r = await c.js(`document.fonts.ready.then(() => ['titulo', 'artista', 'nota-anio'].flatMap((id) => {
          const e = document.getElementById(id);
          const n = e.firstChild;
          return [...n.data.matchAll(/\\S+/g)].filter((p) => {
            const rango = document.createRange();
            rango.setStart(n, p.index); rango.setEnd(n, p.index + p[0].length);
            const q = rango.getBoundingClientRect();
            return rango.getClientRects().length !== 1 || q.left < 8 || q.right > innerWidth - 8;
          }).map((p) => p[0]).concat(parseFloat(getComputedStyle(e).fontSize) < 15.9 ? id + ' muy chico' : []);
        }))`);
        assert.deepEqual(r, [], `${ancho}: ${titulo}`);
        assert.ok((await c.texto()).includes(NOTA_60));
        assert.ok(await c.js(`parseFloat(getComputedStyle(document.querySelector('.faja .anio')).fontSize) > 5 * parseFloat(getComputedStyle(document.getElementById('nota-anio')).fontSize)`), 'el año sigue mandando');
        limpio(c);
      }
    }
  });

  test('la letra del cartel es la de la carpeta fuentes, y con «reducir movimiento» nada se anima', async () => {
    const c = await nuevo({ quieto: true });
    await c.en('inicio');
    assert.equal(await c.js(`document.fonts.ready.then(() => [...document.fonts].some((f) => f.family === 'Anton' && f.status === 'loaded'))`), true);
    const animaciones = () => c.js('document.getAnimations().length');
    assert.equal(await animaciones(), 0);
    await jugar(c);
    const punto = await c.centro('¡Que se sepa!');
    await c.cdp('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [punto] });
    await pausa(300);
    assert.deepEqual([await animaciones(), await c.js(`document.querySelector('#revelar .avance').getBoundingClientRect().width > 100`)], [0, true], 'el botón responde sin animarse');
    await c.en('revelada');
    await c.cdp('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    assert.equal(await animaciones(), 0);
    limpio(c);
  });

  test('noindex, español, controles de 44 px, contraste de 4.5 y nada se sale a 320 px, en todas las pantallas', async () => {
    const c = await nuevo({ ancho: 320, alto: 568, catalogo: `${csvCanario(Array.from({ length: 40 }, (_, i) => 1960 + i), 'hitazos')}\r\njoyitas,1,Título Canario 41,Artista Canario 41,1990,https://open.spotify.com/track/${idCanario(41)}` });
    const revisar = async (pantalla) => {
      await c.en(pantalla);
      const r = await c.js(`({ sobra: document.documentElement.scrollWidth - innerWidth, chicos: [...document.querySelectorAll('button, a')].filter((e) => e.checkVisibility() && (e.offsetHeight < 44 || e.offsetWidth < 44)).length })`);
      assert.deepEqual(r, { sobra: 0, chicos: 0 }, pantalla);
      assert.deepEqual(await pocoContraste(c), [], pantalla);
    };
    assert.match(await c.js(`document.querySelector('meta[name=robots]').content + document.documentElement.lang`), /noindex.*es-MX/);
    await revisar('inicio');
    await c.tocar('Nueva partida'); await revisar('confirmar');
    await c.tocar('Cancelar'); await revisar('inicio');
    await c.tocar('Cómo se juega'); await revisar('reglamento');
    // El texto completo, la tabla dentro de la pantalla y «Cerrar» a la vista, arriba y hasta abajo.
    const r = await c.js(`(() => {
      const a = document.getElementById('reglamento');
      const visto = () => { const q = document.getElementById('cerrar-reglas').getBoundingClientRect(); return q.top >= 0 && q.bottom <= innerHeight; };
      const arriba = visto(); scrollTo(0, 1e6); const abajo = visto(); scrollTo(0, 0);
      return { texto: a.textContent.replace(/\\s+/g, ''), secciones: a.querySelectorAll('h2').length, enlaces: a.querySelectorAll('nav button').length, filas: a.querySelectorAll('tr').length,
        pasos: [...a.querySelectorAll('ol')].map((o) => o.children.length), tabla: a.querySelector('table').getBoundingClientRect().right <= innerWidth, arriba, abajo };
    })()`);
    for (const linea of REGLAMENTO.split('\n').filter((l) => l && !l.startsWith('|--'))) {
      const limpia = linea.replace(/^(#+ |- |\d+\. )/, '').replace(/\*\*|\||\s/g, '');
      assert.ok(r.texto.includes(limpia), linea);
    }
    delete r.texto;
    assert.deepEqual(r, { secciones: 8, enlaces: 8, filas: 5, pasos: [3, 7, 4], tabla: true, arriba: true, abajo: true });
    await c.tocar('¡Ya entendí!'); await revisar('inicio');
    await c.tocar('Historial'); await revisar('historial');
    await c.tocar('Recuperar historial'); await revisar('recuperar');
    await c.js(`document.getElementById('texto-pegado').value = ${JSON.stringify(escribirTexto([idCanario(5), idCanario(6)]))}`);
    await c.tocar('Revisar'); await revisar('sumar');
    await c.tocar('Sumar'); await revisar('historial');
    await c.tocar('Olvidar las oídas de Hitazos'); await revisar('olvidar');
    await c.tocar('Cancelar'); await revisar('historial');
    await c.js(`navigator.share = undefined; navigator.clipboard.writeText = () => Promise.reject(new Error('no'))`);
    await c.tocar('Guardar historial'); await revisar('copiar');
    await c.tocar('Listo'); await revisar('historial');
    await c.tocar('Volver al inicio'); await revisar('inicio');
    await c.js(`localStorage.setItem('hitazo-app-v1', ${JSON.stringify(JSON.stringify({ historial: Array.from({ length: 20 }, (_, i) => idCanario(i + 1)) }))})`);
    await c.ir(); await revisar('inicio');
    assert.match(await c.texto(), /20 canciones sin guardar/);
    await c.js(`Object.defineProperty(navigator, 'onLine', { value: false }); dispatchEvent(new Event('offline'))`);
    await revisar('inicio');
    await c.tocar('¡Que suene!'); await revisar('lista');
    await c.reproducir(); await revisar('juego');
    await c.mantener('¡Que se sepa!'); await revisar('revelada');
    limpio(c);
  });

  test('los botones que nombra el reglamento se llaman igual en la app', () => {
    const pagina = readFileSync(join(import.meta.dirname, '..', 'index.html'), 'utf8');
    const nombres = new Set([...REGLAMENTO.matchAll(/«([^»?]{3,})»/g)].map((m) => m[1]).filter((n) => n !== '¡Hitazo!')); // ese se grita
    assert.deepEqual([...nombres].sort(), ['Nueva partida', 'Que suene otra vez', '¡Otra, otra!', '¡Que se sepa!', '¡Que suene!'].sort());
    for (const nombre of nombres) assert.match(pagina, new RegExp(`>${nombre}<`), nombre);
  });

  test('el reglamento resuelve lo que pregunta quien nunca ha jugado, y llama igual a cada cosa', () => {
    const seccion = (titulo) => REGLAMENTO.split(/^## /m).find((s) => s.startsWith(titulo));
    assert.match(seccion('Antes de empezar'), /^1\. .*DJ[^]*^2\. .*2 fichas[^]*^3\. .*«Nueva partida».*nivel/m);
    assert.match(seccion('La primera ronda'), /es de regalo\.[^]*No se coloca, y no se puede retar ni saltar\.[^]*gana 1 ficha\.[^]*sigue el del año más antiguo, con su segunda canción\. Si hay empate, se echa a la suerte\./);
    assert.doesNotMatch(REGLAMENTO, /sin adivinar|tarjeta inicial/);
    assert.match(seccion('Retar'), /^La ficha del reto se gasta con acierto o sin él\.$/m); // sin «siempre»: al saltar se recupera
    assert.match(seccion('Retar'), /^1\. .*Tiene que ser distinto al de la «\?»\.$/m);
    assert.match(seccion('Fichas'), /\| Comprar una tarjeta \| Cuesta 3 \| En el turno propio, antes de que suene la canción \|\n[^]*\n\*\*Comprar una tarjeta:\*\* .*con «¡Que suene!» o «¡Otra, otra!»\. Esa canción es solo por diversión: nadie coloca, reta ni gana fichas\./);
    assert.match(seccion('Fichas'), /^\| Saltar la canción y oír otra \| Cuesta 1 \| .* antes de que se revele el año \|$/m);
    assert.match(seccion('Fichas'), /^\*\*Saltar la canción:\*\* .*paga 1 ficha.*«¡Que se sepa!», para saber cuál era\. Nadie coloca ni gana esa tarjeta\. Si alguien ya había retado, recupera su ficha\. «¡Otra, otra!» trae otra canción para el mismo equipo\.$/m);
    assert.match(seccion('Si algo falla'), /^- \*\*Alguien vio el título antes de tiempo:\*\* se salta la canción sin pagar ficha\.$/m);
    assert.match(seccion('Si algo falla'), /^- \*\*La app pide una partida nueva antes de que alguien gane:\*\* .*«Nueva partida» y se sigue jugando con las mismas líneas y fichas\. Si sale un año cuya tarjeta ya está en una línea y no queda otra, se salta sin pagar\.$/m);
    assert.doesNotMatch(REGLAMENTO, /fichas? «\?»/);
  });

  test('ningún archivo de la app usa la API de Spotify, `spotify:`, la cámara ni innerHTML', () => {
    for (const a of ['index.html', 'app.js', 'canciones.js', 'sorteo.js', 'turno.js', 'mantener.js', 'historial.js', 'frases.js', 'pintar-reglamento.js', 'decadas.js', 'config.js']) {
      assert.doesNotMatch(readFileSync(join(import.meta.dirname, '..', a), 'utf8'), /api\.spotify|spotify:track|location\.(href|assign|replace)|window\.open|sdk\.|getUserMedia|innerHTML|insertAdjacentHTML/, a);
    }
  });
});
