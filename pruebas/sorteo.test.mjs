import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sortearCancion, contarAnio, partidaNueva } from '../sorteo.js';

// Azar repetible (mulberry32).
const semilla = (a) => () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32; };
const hacer = (anios) => anios.map((a, i) => ({ id: `id${i}`, anio: String(a) }));
const DOSCIENTAS = hacer(Array.from({ length: 200 }, (_, i) => 1960 + ((i * 7) % 67)));

// Un juego que sortea y revela como lo haría la app.
function juego(canciones, azar = semilla(1), maximo = 2) {
  const e = { historial: [], partida: partidaNueva() };
  return {
    e,
    sortear() { const r = sortearCancion({ canciones, ...e, maximo, azar }); if (r) Object.assign(e, { historial: r.historial, partida: r.partida }); return r; },
    revelar({ cancion }) { e.partida = contarAnio(e.partida, cancion.anio); },
    nueva() { e.partida = partidaNueva(); },
  };
}

test('límite: cuentan las reveladas; una que no se reveló, no', () => {
  const j = juego(hacer([1990, 1990, 1990, 1990, 1990]));
  j.sortear(); // sin revelar
  j.revelar(j.sortear());
  j.revelar(j.sortear());
  assert.equal(j.sortear(), null);
  j.nueva();
  assert.ok(j.sortear());
});

test('límite: ningún año pasa de 2 en una partida, con 200 canciones y muchas semillas', () => {
  for (let s = 1; s <= 40; s++) {
    const j = juego(DOSCIENTAS, semilla(s));
    const azar = semilla(s + 1000);
    for (;;) {
      const r = j.sortear();
      if (!r) break;
      if (azar() < 0.8) j.revelar(r);
    }
    assert.ok(Object.values(j.e.partida.anios).every((n) => n <= 2));
  }
});

test('el máximo por año se puede cambiar', () => {
  const j = juego(hacer([1990, 1990]), semilla(1), 1);
  j.revelar(j.sortear());
  assert.equal(j.sortear(), null);
});

test('no repite, ni entre partidas, hasta agotar las 200', () => {
  for (let s = 1; s <= 20; s++) {
    const j = juego(DOSCIENTAS, semilla(s));
    const vistas = new Set();
    let r;
    for (;;) {
      // Sin contar los años: aquí solo importa el historial.
      r = j.sortear();
      if (r.reciclada) break;
      assert.ok(!vistas.has(r.cancion.id));
      vistas.add(r.cancion.id);
    }
    assert.equal(vistas.size, 200);
  }
});

test('cada década con canciones tiene la misma probabilidad, aunque tenga pocas', () => {
  // 1 canción de los 60, 100 de los 90 y 30 de los 2020: el orden y la cantidad no importan.
  const canciones = hacer([1965, ...Array(100).fill(1995), ...Array(30).fill(2021)]);
  const azar = semilla(7);
  const veces = { 1965: 0, 1995: 0, 2021: 0 };
  for (let i = 0; i < 9000; i++) veces[sortearCancion({ canciones, historial: [], partida: partidaNueva(), maximo: 2, azar }).cancion.anio]++;
  for (const n of Object.values(veces)) assert.ok(n > 2800 && n < 3200, JSON.stringify(veces));
});

test('una década sin canciones disponibles no entra al sorteo', () => {
  const canciones = hacer([1965, 1966, 1995]);
  for (let s = 0; s < 50; s++) assert.equal(sortearCancion({ canciones, historial: ['id0', 'id1'], partida: partidaNueva(), maximo: 2, azar: semilla(s) }).cancion.id, 'id2');
});

test('al agotarse se repite del tercio más antiguo, y la última no sale de inmediato, aunque cada canción sea una partida nueva', () => {
  for (let s = 1; s <= 50; s++) {
    const j = juego(hacer([1970, 1980, 1990, 2000, 2010, 2020, 1971, 1981, 1991]), semilla(s));
    for (let i = 0; i < 9; i++) assert.equal(j.sortear().reciclada, false);
    for (let i = 0; i < 40; i++) {
      j.nueva();
      const antes = [...j.e.historial];
      const r = j.sortear();
      assert.equal(r.reciclada, true);
      assert.ok(antes.indexOf(r.cancion.id) < 3, `salió la número ${antes.indexOf(r.cancion.id)} de 9`);
      assert.deepEqual(r.historial, [...antes.filter((id) => id !== r.cancion.id), r.cancion.id], 'solo se mueve la que salió');
    }
  }
});

test('las repetidas también se sortean por década, con la misma probabilidad', () => {
  // El tercio más antiguo (4 de 12) trae 3 canciones de los 60 y 1 de los 90.
  const canciones = hacer([1961, 1962, 1963, 1995, ...Array(8).fill(2005)]);
  const azar = semilla(3);
  let noventas = 0;
  for (let i = 0; i < 4000; i++) if (sortearCancion({ canciones, historial: canciones.map((c) => c.id), partida: partidaNueva(), maximo: 2, azar }).cancion.anio === '1995') noventas++;
  assert.ok(noventas > 1850 && noventas < 2150, `${noventas} de 4000`);
});

test('las repetidas respetan el límite por año: el tercio es de las disponibles; con una sola canción también funciona', () => {
  const j = juego(hacer([1990, 1990, 1982]));
  for (let i = 0; i < 3; i++) j.revelar(j.sortear());
  assert.equal(j.sortear().cancion.anio, '1982');
  const una = juego(hacer([1990]));
  una.sortear();
  assert.equal(una.sortear().reciclada, true);
});

// Años parejos, y concentrados: la mitad de las canciones en 12 años.
const PAREJOS = (n) => hacer(Array.from({ length: n }, (_, i) => 1960 + ((i * 7) % 67)));
const CONCENTRADOS = (n) => hacer(Array.from({ length: n }, (_, i) => (i % 2 ? 1980 + ((i >> 1) % 12) : 1960 + ((i * 7) % 67))));

for (const [nombre, hacerLista] of [['parejos', PAREJOS], ['concentrados', CONCENTRADOS]]) {
  for (const n of [200, 450]) {
    test(`40 partidas de 30 con ${n} canciones y años ${nombre}: ninguna se detiene, nada se repite antes de tiempo, y regresan las más antiguas`, () => {
      const canciones = hacerLista(n);
      for (let s = 1; s <= 10; s++) {
        const j = juego(canciones, semilla(s));
        const oidas = new Set();
        for (let partida = 0; partida < 40; partida++) {
          j.nueva();
          const deEsta = new Set();
          for (let k = 0; k < 30; k++) {
            const { historial, partida: { anios } } = j.e;
            const posibles = canciones.filter((c) => (anios[c.anio] ?? 0) < 2);
            const r = j.sortear();
            assert.ok(r, `la partida ${partida + 1} se detuvo en la canción ${k + 1}`);
            const { id } = r.cancion;
            assert.ok(posibles.some((c) => c.id === id), 'año sin tarjeta');
            assert.ok(id !== historial.at(-1) || posibles.length === 1, 'la última otra vez');
            assert.equal(r.reciclada, oidas.has(id));
            if (r.reciclada) {
              assert.ok(posibles.every((c) => oidas.has(c.id)), 'se repitió una habiendo otra sin oír');
              const deOtras = posibles.filter((c) => !deEsta.has(c.id));
              const grupo = new Set((deOtras.length ? deOtras : posibles).map((c) => c.id));
              const lugar = historial.filter((x) => grupo.has(x)).indexOf(id);
              assert.ok(lugar >= 0 && lugar < Math.ceil(grupo.size / 3), 'no es del tercio más antiguo de su grupo');
            }
            oidas.add(id); deEsta.add(id);
            j.revelar(r);
          }
        }
        assert.equal(oidas.size, n, 'todas salen');
        assert.equal(j.e.historial.length, n);
      }
    });
  }
}

test('solo se detiene si ningún año tiene tarjeta: antes repite una de otra partida, y al final una de esta', () => {
  const canciones = hacer([1990, 1990, 1990, 1982, 1983]);
  // id0 e id1 ya usaron las tarjetas de 1990, así que id2, sin oír, no puede salir. id4 es de otra partida.
  const partida = { anios: { 1990: 2 }, ids: ['id0', 'id3', 'id1'] };
  const historial = ['id4', 'id0', 'id3', 'id1'];
  for (let s = 1; s <= 30; s++) {
    const uno = sortearCancion({ canciones, historial, partida, maximo: 2, azar: semilla(s) });
    assert.deepEqual([uno.cancion.id, uno.reciclada], ['id4', true]);
    const dos = sortearCancion({ canciones, historial: uno.historial, partida: contarAnio(uno.partida, '1983'), maximo: 2, azar: semilla(s) });
    assert.deepEqual([dos.cancion.id, dos.reciclada], ['id3', true], 'id4 acaba de salir');
  }
  assert.equal(sortearCancion({ canciones, historial, partida: { ...partida, anios: { 1990: 2, 1982: 2, 1983: 2 } }, maximo: 2 }), null);
});

test('una canción olvidada a media partida espera a las que no han salido en ella', () => {
  const canciones = hacer([1990, 1991]);
  for (let s = 1; s <= 30; s++) assert.equal(sortearCancion({ canciones, historial: ['otra'], partida: { anios: {}, ids: ['id0'] }, maximo: 2, azar: semilla(s) }).cancion.id, 'id1');
});

test('un historial con canciones que ya no están en el catálogo no estorba', () => {
  const canciones = hacer([1990, 1982]);
  const r = sortearCancion({ canciones, historial: ['vieja1', 'vieja2', 'id0'], partida: partidaNueva(), maximo: 2, azar: semilla(1) });
  assert.equal(r.cancion.id, 'id1');
  assert.equal(r.reciclada, false);
});

test('agotar una lista no borra lo oído en otras listas ni lo que ya no está en el catálogo', () => {
  const canciones = hacer([1990, 1982, 2006]);
  const otras = ['otra1', 'otra2'];
  for (let s = 1; s <= 20; s++) {
    const r = sortearCancion({ canciones, historial: ['otra1', 'id0', 'id1', 'otra2', 'id2'], partida: partidaNueva(), maximo: 2, azar: semilla(s) });
    assert.equal(r.reciclada, true);
    assert.deepEqual(r.historial.filter((id) => otras.includes(id)), otras);
    assert.equal(r.historial.length, 5);
  }
});

test('el sorteo no modifica lo que recibe', () => {
  const partida = partidaNueva();
  const historial = [];
  const canciones = hacer([1990, 1982]);
  sortearCancion({ canciones, historial, partida, maximo: 2 });
  assert.deepEqual([partida, historial], [partidaNueva(), []]);
});
