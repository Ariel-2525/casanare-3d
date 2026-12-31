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
    maxVehiculos: 24,
    maxPeatones: 18,
    maxFauna: 8,
    maxCiclistas: 4,
    maxBuses: 2,
    maxEstacionados: 8,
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
    maxVehiculos: 46,
    maxPeatones: 30,
    maxFauna: 12,
    maxCiclistas: 8,
    maxBuses: 5,
    maxEstacionados: 14,
    anisotropia: 4,
    flota: { cerca: 55, maxCerca: 14, moto: 65, lejos: 240, carga: 4 },
  },
  alto: {
    id: 'alto',
    nombre: 'Alto',
    pixelRatio: 1.75,
    sombras: true,
    tamanoMapaSombras: 2048,
    radioSombra: 120,
    radio: 3,
    radioDetalleCeldas: 1.4,
    distCerca: 540,
    distArboles: 240,
    distArbolesLejos: 1100,
    niebla: 1150,
    segmentosTerreno: 16,
    detalleFachada: true,
    mapasRelieve: true,
    etiquetas: true,
    arboles: true,
    densidadArboles: 1.0,
    densidadUrbana: 1.0,
    maxVehiculos: 68,
    maxPeatones: 44,
    maxFauna: 18,
    maxCiclistas: 12,
    maxBuses: 7,
    maxEstacionados: 20,
    anisotropia: 8,
    flota: { cerca: 85, maxCerca: 24, moto: 95, lejos: 300, carga: 6 },
  },
};

/**
 * Detecta teléfonos y tabletas. Un computador con pantalla táctil conserva un
 * puntero preciso o el paso del ratón, así que cuenta como escritorio.
 */
export function esMovilSegun({ ua = '', uaMovil = false, punteroGrueso = false, punteroFino = false, conHover = false, tactil = 0, ancho = 1280, alto = 720 }) {
  if (uaMovil || /Android|iPhone|iPad|iPod|Mobile|Silk|Kindle/i.test(ua)) return true;
  // iPadOS se presenta como Mac de escritorio.
  if (/Macintosh/i.test(ua) && tactil > 1 && punteroGrueso) return true;
  if (punteroGrueso) return !punteroFino || !conHover;
  if (punteroFino || conHover || tactil > 0) return false;
  return ancho < 820 && Math.min(ancho, alto) < 600 && !/Windows|Macintosh|X11|CrOS|Linux x86/i.test(ua);
}

export function esDispositivoMovil() {
  if (typeof window === 'undefined') return false;
  const mq = (q) => typeof window.matchMedia === 'function' && window.matchMedia(q).matches;
  return esMovilSegun({
    ua: navigator.userAgent || '',
    uaMovil: Boolean(navigator.userAgentData?.mobile),
    punteroGrueso: mq('(pointer: coarse)'),
    punteroFino: mq('(any-pointer: fine)'),
    conHover: mq('(hover: hover)'),
    tactil: navigator.maxTouchPoints || 0,
    ancho: window.innerWidth,
    alto: window.innerHeight,
  });
}

const CLAVE_CALIDAD = 'casanare3d.calidad';

export const CALIDADES_SELECTOR = ['medio', 'alto'];

export function normalizarCalidadSelector(id) {
  return id === 'medio' ? 'medio' : 'alto';
}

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
  return 'alto';
}

export function calidadPreferida() {
  return normalizarCalidadSelector(calidadGuardada() || calidadInicial());
}

export function obtenerCalidad(id) {
  return NIVELES_CALIDAD[id] || NIVELES_CALIDAD.medio;
}

/** Perfil Alto propio del celular: más nítido y detallado que Medio, con presupuesto móvil. */
export const PERFIL_ALTO_MOVIL = {
  ...NIVELES_CALIDAD.alto,
  pixelRatio: 1.65,
  sombras: true,
  tamanoMapaSombras: 1024,
  radioSombra: 80,
  radio: 3,
  radioDetalleCeldas: 1.05,
  distCerca: 420,
  distArboles: 185,
  distArbolesLejos: 900,
  niebla: 1000,
  densidadArboles: 0.85,
  densidadUrbana: 0.8,
  maxVehiculos: 38,
  maxPeatones: 30,
  maxFauna: 12,
  maxCiclistas: 8,
  maxBuses: 5,
  maxEstacionados: 12,
  anisotropia: 8,
  flota: { cerca: 38, maxCerca: 8, moto: 48, lejos: 200, carga: 3 },
  escalaTexturas: 0.75,
  altoMovil: true,
};

/** Resolución del banco de texturas: el celular ahorra memoria salvo en su Alto. */
export function escalaTexturas(calidad, esMovil = false) {
  if (esMovil) return calidad.escalaTexturas || 0.5;
  return calidad.id === 'bajo' ? 0.5 : 1;
}

/** En el teléfono cada nivel usa un presupuesto propio; Alto tiene su perfil móvil. */
export function resolverCalidad(id, esMovil = false) {
  const base = obtenerCalidad(id);
  if (!esMovil) return { ...base, esMovil: false };
  if (base.id === 'alto') return { ...PERFIL_ALTO_MOVIL, flota: { ...PERFIL_ALTO_MOVIL.flota }, esMovil: true };
  const f = base.flota;
  return {
    ...base,
    esMovil: true,
    maxVehiculos: Math.min(base.maxVehiculos, base.id === 'bajo' ? 22 : 32),
    maxBuses: Math.min(base.maxBuses, 3),
    maxEstacionados: Math.min(base.maxEstacionados, 10),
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
