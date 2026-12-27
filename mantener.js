// Botón que solo actúa si se mantiene presionado un segundo, con el dedo, el ratón o el teclado (Enter o espacio).
const DURACION_MS = 1000;

export function mantener(boton, alCompletar) {
  let reloj = null;
  const soltar = () => { clearTimeout(reloj); reloj = null; boton.classList.remove('presionando'); };
  const presionar = () => {
    if (reloj) return;
    boton.classList.add('presionando');
    reloj = setTimeout(() => { soltar(); alCompletar(); }, DURACION_MS);
  };
  boton.style.setProperty('--duracion', `${DURACION_MS}ms`);
  boton.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary || e.button !== 0) return;
    // Con el dedo, el navegador ata el toque al elemento tocado (aquí, el texto del botón).
    // Al desatarlo, salirse del botón cuenta como soltar.
    if (e.target.hasPointerCapture(e.pointerId)) e.target.releasePointerCapture(e.pointerId);
    presionar();
  });
  ['pointerup', 'pointerleave', 'pointercancel', 'blur'].forEach((n) => boton.addEventListener(n, soltar));
  boton.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    if (!e.repeat) presionar();
  });
  boton.addEventListener('keyup', soltar);
  boton.addEventListener('contextmenu', (e) => e.preventDefault());
  document.addEventListener('visibilitychange', soltar);
}
