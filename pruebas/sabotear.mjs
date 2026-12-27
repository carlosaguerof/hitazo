// Descompone la app de varias formas, una por una, y exige que su prueba falle en cada una.
import { spawn } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { SABOTAJES, sinTexto } from './sabotajes.mjs';

const archivos = readdirSync(import.meta.dirname).filter((a) => /^app.*\.test\.mjs$/.test(a)).map((a) => join(import.meta.dirname, a));
// Solo el archivo que trae esa prueba: abrir Chrome sin pruebas que correr deja el proceso colgado.
const deLaPrueba = (prueba) => archivos.filter((a) => readFileSync(a, 'utf8').includes(prueba));
const correr = (prueba, sabotaje) => new Promise((r) => {
  const p = spawn(process.execPath, ['--test', '--test-reporter=tap', `--test-name-pattern=${prueba}`, '--test-timeout=60000', ...deLaPrueba(prueba)], { env: { ...process.env, SABOTAJE: sabotaje } });
  let salida = '';
  p.stdout.on('data', (d) => { salida += d; });
  p.on('close', () => r(salida));
});

const perdidos = sinTexto();
if (perdidos.length) { console.error(`Sabotajes que ya no encuentran su texto en el código:\n- ${perdidos.join('\n- ')}`); process.exit(1); }

let mal = 0;
const faltan = Object.entries(SABOTAJES);
// Tres a la vez: cada una abre su Chrome.
await Promise.all([1, 2, 3].map(async () => { while (faltan.length) await probar(...faltan.shift()); }));
process.exit(mal ? 1 : 0);

async function probar(nombre, { prueba, vacia }) {
  const salida = await correr(prueba, nombre);
  const motivo = salida.match(/^\s*error: (?:\|-\n\s*)?(.*)$/m)?.[1];
  // Si la app ni siquiera cargó, cualquier prueba falla: eso no demuestra que esta vea la descompostura.
  const noCargo = !vacia && /Pantalla: undefined/.test(motivo);
  const detectado = /^\s*not ok .*/m.test(salida) && !noCargo;
  if (!detectado) mal++;
  console.log(`${detectado ? '✔ detectado' : '✖ NO DETECTADO'}: ${nombre} → «${prueba}»${detectado ? ` (${motivo})` : noCargo ? ' (la app no cargó)' : ''}`);
}
