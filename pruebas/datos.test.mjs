import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { leerCsv, leerCanciones, leerNiveles, idDeSpotify } from '../canciones.js';
import { CONFIG } from '../config.js';
import { colorDe } from '../decadas.js';
import { leerFrases } from '../frases.js';
import { CSV_NIVELES } from './navegador.mjs';
import { sinTexto } from './sabotajes.mjs';

const ID = 'aaaaaaaaaaaaaaaaaaaaa1';
const URL_ = `https://open.spotify.com/track/${ID}`;
const ANIOS = [1960, 2026];
const CAB = 'lista,carta,titulo,artista,anio,spotify_url';

test('CSV: comillas, comas, saltos de línea, BOM y CRLF', () => {
  assert.deepEqual(leerCsv('\uFEFFa,b\r\n"uno, dos","di ""hola"""\r\n"línea 1\nlínea 2",\r\nx,y'), [['a', 'b'], ['uno, dos', 'di "hola"'], ['línea 1\nlínea 2', ''], ['x', 'y']]);
  assert.deepEqual(leerCsv('a,b\n5" disco,c\n'), [['a', 'b'], ['5" disco', 'c']]);
  assert.deepEqual(leerCsv(''), []);
  assert.deepEqual(leerCsv('a,'), [['a', '']]);
});

test('CSV: una comilla sin cerrar no se traga las demás filas', () => {
  assert.deepEqual(leerCsv('a,b\n"roto,1\nbien,2'), [['a', 'b'], ['"roto', '1'], ['bien', '2']]);
});

test('el enlace se limpia al ID de 22 caracteres', () => {
  for (const u of [URL_, `${URL_}?si=abc`, `https://open.spotify.com/intl-es/track/${ID}?si=1`, `spotify:track:${ID}`]) assert.equal(idDeSpotify(u), ID);
  for (const u of ['', 'https://open.spotify.com/album/aaaaaaaaaaaaaaaaaaaaa1', `${URL_}9`, 'https://open.spotify.com/track/corto']) assert.equal(idDeSpotify(u), null);
});

test('una fila mala no tumba las demás, y se dice cuál es', () => {
  const otra = URL_.replace(/1$/, '2');
  const { canciones, filasMalas } = leerCanciones([CAB, `l,1,Buena,A,1990,${URL_}`, `l,2,,A,1990,${otra}`, `l,3,T,A,90,${otra}`, 'l,4,T,A,1990,nada', 'l', `l,6,Repetida,A,1991,${URL_}`, `otra,7,T,A,1990,${otra}`, `l,250,"Última, sí",A,2001,${otra}`].join('\n'), 'l', ANIOS);
  assert.deepEqual(canciones.map((c) => c.titulo), ['Buena', 'Última, sí']);
  assert.deepEqual(filasMalas, [3, 4, 5, 6, 7]);
});

test('la nota es opcional; de más de 60 letras no se usa, pero la canción sí', () => {
  const fila = (n, nota) => `l,${n},T,A,1990,${URL_.replace(/1$/, n)},${nota}`;
  const leida = leerCanciones([`${CAB},nota`, fila(1, 'x'.repeat(60)), fila(2, ''), fila(3, 'x'.repeat(61))].join('\n'), 'l', ANIOS);
  assert.deepEqual(leida.canciones.map((c) => c.nota), ['x'.repeat(60), undefined, undefined]);
  assert.deepEqual([leida.filasMalas, leida.notasLargas], [[], [4]]);
});

test('una nota con coma y sin comillas parte la fila: cuenta como error, y entre comillas se lee completa', () => {
  const nota = 'El álbum salió en 1982; el sencillo, en 1983.';
  const fila = (n, fin) => `l,${n},T,A,1982,${URL_.replace(/1$/, n)},${fin}`;
  // Una hoja publicada puede traer columnas vacías de más, también en el encabezado.
  for (const cab of [`${CAB},nota`, `${CAB},nota,,`]) {
    const { canciones, filasMalas } = leerCanciones([cab, fila(1, nota), fila(2, `"${nota}"`), fila(3, ',, ')].join('\n'), 'l', ANIOS);
    assert.deepEqual(canciones.map((c) => c.nota), [nota, undefined]);
    assert.deepEqual(filasMalas, [2]);
  }
});

test('las columnas pueden venir en otro orden', () => {
  const { canciones } = leerCanciones(`ANIO,spotify_url,Artista,titulo,lista\n1990,${URL_},A,T,l`, 'l', ANIOS);
  assert.deepEqual(canciones, [{ id: ID, titulo: 'T', artista: 'A', anio: '1990' }]);
});

test('un año fuera del rango de las tarjetas cuenta como fila mala; los de las orillas sirven', () => {
  const filas = ['1959', '1960', '2026', '2027', '1090', '0199'].map((a, i) => `l,${i},T,A,${a},${URL_.replace(/1$/, i)}`);
  const { canciones, filasMalas } = leerCanciones([CAB, ...filas].join('\n'), 'l', ANIOS);
  assert.deepEqual(canciones.map((c) => c.anio), ['1960', '2026']);
  assert.deepEqual(filasMalas, [2, 5, 6, 7]);
  assert.deepEqual(CONFIG.anios, ANIOS);
});

test('lo que no es CSV, o no trae la lista, cuenta como falla', () => {
  assert.throws(() => leerCanciones('<!doctype html><title>Inicia sesión</title>', 'l', ANIOS), /columnas/);
  assert.throws(() => leerCanciones('', 'l', ANIOS), /columnas/);
  assert.throws(() => leerCanciones(CAB, 'l', ANIOS), /no trae canciones/);
});

test('niveles: cada uno trae solo lo suyo; el que no tiene canciones no se ofrece, y sin ninguno se usa la lista única', () => {
  const nombres = (texto) => leerNiveles(texto, CONFIG).niveles.map((n) => [n.nombre, n.canciones.length]);
  assert.deepEqual(nombres(CSV_NIVELES), [['Hitazos', 4], ['Me suena', 3], ['Joyitas', 2]]);
  assert.deepEqual(leerNiveles(CSV_NIVELES, CONFIG).filasMalas, [9]);
  assert.deepEqual(nombres(CSV_NIVELES.replaceAll('joyitas', 'otra')), [['Hitazos', 4], ['Me suena', 3]]);
  // Un nivel mal escrito cuenta como fila con error; una fila vacía, no.
  assert.deepEqual(leerNiveles(`${CSV_NIVELES.replaceAll('joyitas', 'Joyita')}\n,,,,,\n`, CONFIG).filasMalas, [9, 10, 11]);
  // Las de la lista general están bien, aunque habiendo niveles no se jueguen.
  assert.deepEqual(leerNiveles(`${CSV_NIVELES}\n${CONFIG.lista},1,T,A,1990,${URL_}\n`, CONFIG).filasMalas, [9]);
  assert.deepEqual(leerNiveles(`${CAB}\nprueba,1,T,A,1990,${URL_}`, CONFIG).niveles.map((n) => [n.lista, n.nombre, n.canciones.length]), [['prueba', undefined, 1]]);
  assert.throws(() => leerNiveles(CAB, CONFIG), /no trae canciones/);
});

test('frases: hay dos distintas, con su explicación, para cada año de las tarjetas', () => {
  const frases = leerFrases(readFileSync(join(import.meta.dirname, '..', 'data', 'frases.csv'), 'utf8'));
  for (let a = ANIOS[0]; a <= ANIOS[1]; a++) assert.equal(new Set(frases.get(String(a))?.map((f) => f.frase)).size, 2, String(a));
  assert.ok([...frases.values()].every((suyas) => suyas.length === 2));
  assert.equal(frases.size, ANIOS[1] - ANIOS[0] + 1);
  // Con comas entre comillas, como en el archivo.
  const una = 'anio,frase,explicacion\n1990,"Una, dos","Tres, cuatro."';
  assert.deepEqual(leerFrases(una).get('1990'), [{ frase: 'Una, dos', explicacion: 'Tres, cuatro.' }]);
  // En el orden del archivo, aunque las del año no vayan juntas.
  assert.deepEqual(leerFrases(`${una}\n1991,Ajena,X\n1990,Cinco,Seis`).get('1990').map((f) => f.frase), ['Una, dos', 'Cinco']);
});

test('frases: un archivo que no sirve, o una fila a medias, no da frase', () => {
  for (const texto of ['', '<!doctype html><title>Inicia sesión</title>', 'anio,frase,explicacion\n1990,Sola,\n1991,,Sola']) assert.equal(leerFrases(texto).size, 0);
});

test('cada color de década contrasta 4.5 a 1 con el blanco', () => {
  for (let decada = 1960; decada <= 2020; decada += 10) {
    const [r, g, b] = colorDe(decada).match(/\w\w/g).map((h) => parseInt(h, 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    const contraste = 1.05 / (0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05);
    assert.ok(contraste >= 4.5, `${decada}: ${contraste}`);
  }
});

test('cada sabotaje encuentra en el código el texto que descompone', () => { assert.deepEqual(sinTexto(), []); });

test('config.js y data/canciones.csv del repo sirven', () => {
  const { niveles, filasMalas } = leerNiveles(readFileSync(join(import.meta.dirname, '..', CONFIG.respaldoCsv), 'utf8'), CONFIG);
  assert.ok(niveles.length);
  assert.deepEqual(filasMalas, []);
});
