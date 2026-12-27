// Lo que cambia sin tocar el código de la app.
export const CONFIG = {
  // El archivo de canciones.
  respaldoCsv: 'data/canciones.csv',

  // Los niveles, del 1 al 3, en el orden en que se ofrecen. `lista` es el valor de esa columna en el archivo.
  // Son separados, no acumulados. El que no tiene canciones no se ofrece.
  niveles: [
    { lista: 'hitazos', nombre: 'Hitazos', dificultad: 'fácil' },
    { lista: 'me-suena', nombre: 'Me suena', dificultad: 'medio' },
    { lista: 'joyitas', nombre: 'Joyitas', dificultad: 'difícil' },
  ],

  // Mientras el archivo no traiga ningún nivel, se juega esta lista completa.
  lista: 'prueba',

  // Hoja de Google publicada como CSV. Si está, se lee primero y el archivo de arriba queda
  // de respaldo. Vacía: se usa solo el archivo.
  hojaCsv: '',

  // Cuántas veces puede salir un mismo año en una partida: las tarjetas impresas de cada año.
  maximoPorAnio: 2,

  // El primer y el último año de las tarjetas impresas. Una canción fuera de este rango no se usa.
  anios: [1960, 2026],
};
