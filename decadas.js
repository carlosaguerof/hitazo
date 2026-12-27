// Lo que la pantalla comparte con las tarjetas impresas: la tira de banderitas de papel picado y el
// color de cada década. Los colores son los de `scripts/generar_tarjetas.py`, algo más oscuros donde
// hacía falta para leerse sobre blanco (contraste de 4.5 a 1).
const COLORES = { 1960: '#d81324', 1970: '#c64e00', 1980: '#d81f77', 1990: '#1f6fe0', 2000: '#2a841b', 2010: '#8a48e0', 2020: '#087f8e' };
const dosCifras = (decada) => String(decada % 100).padStart(2, '0');

export const decadaDe = (anio) => Math.floor(anio / 10) * 10;
export const colorDe = (decada) => COLORES[decada] ?? '#141414';

const svg = (etiqueta, atributos, ...dentro) => {
  const e = document.createElementNS('http://www.w3.org/2000/svg', etiqueta);
  Object.entries(atributos).forEach(([k, v]) => e.setAttribute(k, v));
  e.append(...dentro);
  return e;
};

// Una banderita por década, colgadas de un hilo. Sin `propia` van todas llenas; con ella, solo la suya,
// en el mismo lugar que en la tarjeta impresa.
export function banderitas([primero, ultimo], propia = null) {
  const decadas = [];
  for (let d = decadaDe(primero); d <= ultimo; d += 10) decadas.push(d);
  const paso = 40;
  const ancho = paso * decadas.length;
  const cuelga = (x) => Math.round(4 + 6 * (1 - ((2 * x) / ancho - 1) ** 2)); // el hilo hace una curva suave
  const dibujo = svg('svg', { viewBox: `0 0 ${ancho} 52`, class: 'banderitas', 'aria-hidden': 'true' });
  decadas.forEach((d, i) => {
    const x = i * paso + 3;
    const y = cuelga(x + 17);
    const llena = propia === null || d === propia;
    const bandera = svg('g', { class: 'banderita' }, svg('path', { d: `M${x} ${y}h34v32${'l-5.6 6l-5.7 -6'.repeat(3)}z`, fill: llena ? colorDe(d) : '#fff', stroke: '#141414', 'stroke-width': 2, 'stroke-linejoin': 'round' }));
    if (llena) bandera.append(svg('text', { x: x + 17, y: y + 26, 'text-anchor': 'middle', 'font-size': 23, fill: '#fff' }, dosCifras(d)));
    dibujo.append(bandera);
  });
  dibujo.append(svg('path', { d: `M0 4Q${ancho / 2} 16 ${ancho} 4`, fill: 'none', stroke: '#141414', 'stroke-width': 2.5 }));
  return dibujo;
}
