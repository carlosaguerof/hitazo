import { test } from 'node:test';
import assert from 'node:assert/strict';
import { escribirTexto, leerTexto, oidasDe, sumar } from '../historial.js';

const ids = (n, letra = 'a') => Array.from({ length: n }, (_, i) => letra + String(i).padStart(21, '0'));
const HOY = new Date(2026, 11, 26, 23, 50);

test('el texto lleva versión, fecha, cantidad y los ID, y se lee igual', () => {
  const texto = escribirTexto(ids(450), HOY);
  for (const parte of ['Historial de Hitazo', 'Versión: 1', 'Fecha: 2026-12-26', 'Canciones: 450']) assert.ok(texto.includes(parte), parte);
  assert.deepEqual(leerTexto(texto), { ids: ids(450), historiales: 1, malos: 0 });
});

test('tolera lo que agregan Notas y WhatsApp', () => {
  const texto = escribirTexto(ids(30), HOY);
  const casos = {
    'saltos a media palabra': texto.replace(/(.{37})/g, '$1\n'),
    'CRLF, sangrías y espacios duros': texto.replace(/\n/g, '\r\n\u00a0  ').replace(/ /g, '  '),
    'todo en una línea': texto.replace(/\n/g, ' '),
    'marcas invisibles': `\ufeff\u200e${texto.replace(/ /g, ' \u200b')}\u2069`,
    'acentos descompuestos': texto.normalize('NFD'),
    'nombre y hora de WhatsApp, y texto después': `[26/12/26, 11:50 p.m.] Carlos: ${texto}\n[26/12/26, 11:51 p.m.] Carlos: listo`,
  };
  for (const [caso, t] of Object.entries(casos)) assert.deepEqual(leerTexto(t), { ids: ids(30), historiales: 1, malos: 0 }, caso);
});

test('un texto ajeno, dañado o de otra versión da un mensaje y nada que sumar', () => {
  const texto = escribirTexto(ids(3), HOY);
  const casos = [
    ['', /Pega primero/], ['  \n ', /Pega primero/], ['hola, ¿jugamos?', /no es un historial/], ['https://open.spotify.com/track/2lpIh6Gr6HYjg1CFBaucS5', /no es un historial/],
    [texto.slice(0, -12), /incompleto/], [texto.slice(0, 90), /incompleto/], [texto.replace('a000', 'a100'), /incompleto/], [texto.replace(ids(3)[1], ''), /incompleto/],
    [texto.replace('Canciones: 3', 'Canciones: 4'), /incompleto/], [texto.toLowerCase().replace('id:', 'ID:').replace(/a0/g, 'A0'), /incompleto/], [texto.replace('Versión: 1', 'Versión: 2'), /versión más nueva/],
  ];
  for (const [t, error] of casos) {
    const r = leerTexto(t);
    assert.match(r.error, error, t);
    assert.equal(r.ids, undefined);
  }
});

test('varios historiales pegados juntos se leen todos, y lo que está en varios queda donde salió la última vez', () => {
  const [a, b, c, d] = ids(4);
  const noviembre = escribirTexto([a, b, c], new Date(2026, 10, 20));
  const diciembre = escribirTexto([c, a, d], HOY);
  for (const t of [`${noviembre}\n${diciembre}`, `${diciembre}${noviembre}`, `[20/11/26, 11:50 p.m.] Carlos: ${noviembre}\n[26/12/26, 11:50 p.m.] Carlos: ${diciembre}\nlisto`]) {
    assert.deepEqual(leerTexto(t), { ids: [b, c, a, d], historiales: 2, malos: 0 });
  }
});

test('entre varios, los dañados se cuentan y los buenos se leen, esté donde esté el daño', () => {
  const bueno = escribirTexto(ids(3), HOY);
  const otro = escribirTexto(ids(5, 'b'), HOY);
  for (const [caso, malo] of Object.entries({ 'cortado al final': otro.slice(0, -4), 'cortado a la mitad': otro.slice(0, 120), 'sin principio': otro.slice(30), 'solo el final': otro.slice(-40), 'solo el principio': otro.slice(0, 25), 'un ID cambiado': otro.replace('b00', 'b10') })) {
    for (const t of [`${malo}\n${bueno}`, `${bueno}\n${malo}`]) assert.deepEqual(leerTexto(t), { ids: ids(3), historiales: 1, malos: 1 }, caso);
    assert.deepEqual(leerTexto(`${malo}\n${bueno}\n${malo}`).malos, 2, caso);
  }
});

test('sumar no reemplaza: lo nuevo entra como lo más antiguo y lo de este celular conserva su orden', () => {
  assert.deepEqual(sumar(['c', 'd'], ['a', 'd', 'b']), { historial: ['a', 'b', 'c', 'd'], nuevas: 2 });
  assert.deepEqual(sumar([], ['a', 'b']), { historial: ['a', 'b'], nuevas: 2 });
  assert.deepEqual(sumar(['a'], ['a']), { historial: ['a'], nuevas: 0 });
});

test('cada lista cuenta lo suyo sobre el mismo historial', () => {
  const lista = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
  assert.deepEqual(oidasDe(lista, ['x', 'c', 'y', 'a']), ['a', 'c']);
});
