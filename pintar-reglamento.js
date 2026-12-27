// Convierte el texto del reglamento en elementos. Los `##` son las secciones: devuelve sus encabezados
// para armar los enlaces de arriba.
const crear = (etiqueta, texto = '') => {
  const e = document.createElement(etiqueta);
  // Los trozos impares son los que van entre **.
  texto.split('**').forEach((trozo, i) => {
    if (i % 2 === 0) { e.append(trozo); return; }
    const b = document.createElement('b');
    b.textContent = trozo;
    e.append(b);
  });
  return e;
};

const celdas = (linea) => linea.split('|').slice(1, -1).map((c) => c.trim());

function tabla(lineas) {
  const t = document.createElement('table');
  const [encabezado, , ...filas] = lineas;
  for (const [etiqueta, linea] of [['th', encabezado], ...filas.map((f) => ['td', f])]) {
    const tr = document.createElement('tr');
    tr.append(...celdas(linea).map((c) => crear(etiqueta, c)));
    t.append(tr);
  }
  return t;
}

function bloque(texto) {
  const lineas = texto.split('\n');
  if (texto.startsWith('|')) return [tabla(lineas)];
  if (texto.startsWith('# ')) return [crear('h1', texto.slice(2))];
  if (texto.startsWith('## ')) return [crear('h2', lineas[0].slice(3)), ...(lineas[1] ? bloque(lineas.slice(1).join('\n')) : [])];
  const marca = /^(- |\d+\. )/;
  if (!marca.test(texto)) return [crear('p', texto)];
  const lista = document.createElement(texto.startsWith('-') ? 'ul' : 'ol');
  lista.append(...lineas.map((l) => crear('li', l.replace(marca, ''))));
  return [lista];
}

export function pintarReglamento(contenedor, texto) {
  contenedor.replaceChildren(...texto.trim().split(/\n\n+/).flatMap(bloque));
  return [...contenedor.querySelectorAll('h2')];
}
