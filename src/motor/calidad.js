export const NIVELES_CALIDAD = {
  bajo: {
    id: 'bajo',
    nombre: 'Bajo',
    pixelRatio: 1,
    antialias: false,
    sombras: false,
    tamanoMapaSombras: 1024,
    radioSombra: 80,
    radio: 3,
    radioDetalleCeldas: 2,
    niebla: 1500,
    segmentosTerreno: 12,
    detalleFachada: false,
    mapasRelieve: false,
    etiquetas: true,
    arboles: true,
    densidadArboles: 0.55,
    densidadUrbana: 0.45,
    maxVehiculos: 16,
    maxPeatones: 14,
    maxFauna: 16,
    anisotropia: 2,
  },
  medio: {
    id: 'medio',
    nombre: 'Medio',
    pixelRatio: 1.25,
    antialias: true,
    sombras: true,
    tamanoMapaSombras: 1024,
    radioSombra: 110,
    radio: 5,
    radioDetalleCeldas: 3,
    niebla: 1900,
    segmentosTerreno: 22,
    detalleFachada: true,
    mapasRelieve: true,
    etiquetas: true,
    arboles: true,
    densidadArboles: 0.85,
    densidadUrbana: 0.82,
    maxVehiculos: 36,
    maxPeatones: 22,
    maxFauna: 24,
    anisotropia: 8,
  },
  alto: {
    id: 'alto',
    nombre: 'Alto',
    pixelRatio: 1.75,
    antialias: true,
    sombras: true,
    tamanoMapaSombras: 2048,
    radioSombra: 145,
    radio: 7,
    radioDetalleCeldas: 4,
    niebla: 2400,
    segmentosTerreno: 28,
    detalleFachada: true,
    mapasRelieve: true,
    etiquetas: true,
    arboles: true,
    densidadArboles: 1.0,
    densidadUrbana: 1.0,
    maxVehiculos: 58,
    maxPeatones: 32,
    maxFauna: 32,
    anisotropia: 12,
  },
};

export function esDispositivoMovil() {
  if (typeof window === 'undefined') return false;
  const punteroGrueso =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: coarse)').matches;
  return punteroGrueso || window.innerWidth < 820;
}

export function calidadInicial() {
  return esDispositivoMovil() ? 'bajo' : 'medio';
}

export function obtenerCalidad(id) {
  return NIVELES_CALIDAD[id] || NIVELES_CALIDAD.medio;
}

export function obtenerNiebla(calidad, vistaElevada, colorAereo = 0xd2e4e8, colorSuelo = 0xdfeadb) {
  if (vistaElevada) {
    return {
      cercana: 3600,
      lejana: 15000,
      color: colorAereo,
    };
  }
  return {
    cercana: 420,
    lejana: Math.max(1600, calidad.niebla),
    color: colorSuelo,
  };
}
