export const NIVELES_CALIDAD = {
  bajo: {
    id: 'bajo',
    nombre: 'Bajo',
    pixelRatio: 1,
    sombras: false,
    tamanoMapaSombras: 1024,
    radioSombra: 70,
    radio: 2,
    radioDetalleCeldas: 0.45,
    distCerca: 220,
    distArboles: 90,
    distArbolesLejos: 520,
    niebla: 640,
    segmentosTerreno: 8,
    detalleFachada: false,
    mapasRelieve: false,
    etiquetas: true,
    arboles: true,
    densidadArboles: 0.5,
    densidadUrbana: 0.4,
    maxVehiculos: 18,
    maxPeatones: 18,
    maxFauna: 8,
    maxCiclistas: 4,
    maxBuses: 2,
    maxEstacionados: 6,
    anisotropia: 2,
    flota: { cerca: 16, maxCerca: 4, moto: 28, lejos: 150, carga: 2 },
  },
  medio: {
    id: 'medio',
    nombre: 'Medio',
    pixelRatio: 1.25,
    sombras: true,
    tamanoMapaSombras: 1024,
    radioSombra: 90,
    radio: 3,
    radioDetalleCeldas: 0.8,
    distCerca: 360,
    distArboles: 150,
    distArbolesLejos: 800,
    niebla: 900,
    segmentosTerreno: 16,
    detalleFachada: true,
    mapasRelieve: true,
    etiquetas: true,
    arboles: true,
    densidadArboles: 0.75,
    densidadUrbana: 0.7,
    maxVehiculos: 34,
    maxPeatones: 30,
    maxFauna: 12,
    maxCiclistas: 8,
    maxBuses: 4,
    maxEstacionados: 12,
    anisotropia: 4,
    flota: { cerca: 25, maxCerca: 8, moto: 45, lejos: 220, carga: 4 },
  },
  alto: {
    id: 'alto',
    nombre: 'Alto',
    pixelRatio: 1.75,
    sombras: true,
    tamanoMapaSombras: 2048,
    radioSombra: 120,
    radio: 3,
    radioDetalleCeldas: 1.2,
    distCerca: 520,
    distArboles: 230,
    distArbolesLejos: 1100,
    niebla: 1150,
    segmentosTerreno: 16,
    detalleFachada: true,
    mapasRelieve: true,
    etiquetas: true,
    arboles: true,
    densidadArboles: 1.0,
    densidadUrbana: 1.0,
    maxVehiculos: 50,
    maxPeatones: 44,
    maxFauna: 18,
    maxCiclistas: 12,
    maxBuses: 6,
    maxEstacionados: 18,
    anisotropia: 8,
    flota: { cerca: 25, maxCerca: 12, moto: 60, lejos: 280, carga: 6 },
  },
};

export function esDispositivoMovil() {
  if (typeof window === 'undefined') return false;
  const punteroGrueso =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: coarse)').matches;
  const tactil = (navigator.maxTouchPoints || 0) > 0;
  return punteroGrueso || tactil || window.innerWidth < 820;
}

const CLAVE_CALIDAD = 'casanare3d.calidad';

export function calidadGuardada() {
  try {
    const v = window.localStorage.getItem(CLAVE_CALIDAD);
    return NIVELES_CALIDAD[v] ? v : null;
  } catch {
    return null;
  }
}

export function guardarCalidad(id) {
  try {
    if (id) window.localStorage.setItem(CLAVE_CALIDAD, id);
    else window.localStorage.removeItem(CLAVE_CALIDAD);
  } catch {
    // Almacenamiento no disponible (modo privado)
  }
}

export function calidadInicial() {
  return calidadGuardada() || (esDispositivoMovil() ? 'bajo' : 'medio');
}

export function obtenerCalidad(id) {
  return NIVELES_CALIDAD[id] || NIVELES_CALIDAD.medio;
}

/** En el teléfono, Alto no usa el presupuesto de escritorio. */
export function resolverCalidad(id, esMovil = false) {
  const base = obtenerCalidad(id);
  if (!esMovil) return { ...base, esMovil: false };
  // En el teléfono Alto usa el presupuesto de Medio: es la calidad que realmente corre.
  const real = base.id === 'alto' ? NIVELES_CALIDAD.medio : base;
  const f = real.flota;
  return {
    ...real,
    esMovil: true,
    ...(base.id === 'alto' ? { limitadaDesde: 'alto' } : {}),
    maxVehiculos: Math.min(real.maxVehiculos, 24),
    maxBuses: Math.min(real.maxBuses, 3),
    maxEstacionados: Math.min(real.maxEstacionados, 8),
    flota: {
      cerca: Math.min(f.cerca, 20),
      maxCerca: Math.min(f.maxCerca, 4),
      moto: Math.min(f.moto, 28),
      lejos: Math.min(f.lejos, 160),
      carga: Math.min(f.carga, 2),
    },
  };
}

export function limiteCacheCeldas(calidad) {
  const lado = 2 * ((calidad?.radio ?? 3) + 1) + 1;
  return lado * lado;
}

export function obtenerNiebla(calidad, vistaElevada, colorAereo = 0xd2e4e8, colorSuelo = 0xdfeadb) {
  if (vistaElevada) {
    const alcance = calidad.radio * 256;
    return {
      cercana: Math.max(1400, alcance * 1.6),
      lejana: Math.max(4200, alcance * 4),
      color: colorAereo,
    };
  }
  return {
    cercana: calidad.niebla * 0.3,
    lejana: calidad.niebla,
    color: colorSuelo,
  };
}
