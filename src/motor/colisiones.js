import { FLOTA_POR_TIPO } from './flota.js';

/**
 * Colisión horizontal ligera para quien va a pie: círculos, cajas orientadas y las
 * huellas de los edificios, consultados en una rejilla espacial.
 */

export const RADIO_AVATAR = 0.36;
export const RADIO_PEATON = 0.3;

/** Medias medidas [ancho, largo] en metros de cada arquetipo de la flota. */
export const CAJA_FLOTA = {
  sedan: [0.95, 2.28],
  pickup: [1.05, 2.58],
  coupe: [1.03, 2.33],
  moto: [0.36, 1.0],
  furgon: [1.1, 2.73],
  bus: [1.22, 5.48],
  buseta: [0.96, 3.98],
  camion: [1.5, 4.68],
  caja: [1.4, 4.28],
  cisterna: [1.45, 4.48],
  plataformaBaja: [1.4, 4.33],
  plataformaAlta: [1.4, 4.33],
  pickupCarga: [1.05, 2.58],
  suv: [1.05, 2.33],
  bici: [0.3, 0.85],
};

export function formaVehiculoJugador(estilo) {
  if (estilo?.flota && CAJA_FLOTA[estilo.flota]) return estilo.flota;
  switch (estilo?.perfil) {
    case 'moto': return 'moto';
    case 'bus': return 'bus';
    case 'furgon': return 'furgon';
    case 'camioneta': return 'pickup';
    case 'deportivo': return 'coupe';
    default: return 'sedan';
  }
}

export function cajaDeTipoTrafico(tipo) {
  return CAJA_FLOTA[FLOTA_POR_TIPO[tipo]] || CAJA_FLOTA.sedan;
}

/**
 * Resuelve colisión exacta 2D entre dos cajas orientadas (OBB) mediante SAT.
 * Devuelve null si no hay solape, o { nx, nz, pen } con el vector mínimo para
 * sacar la caja A fuera de la caja B.
 */
export function resolverOBB2D(ax, az, ahx, ahz, ayaw, bx, bz, bhx, bhz, byaw) {
  const dx = ax - bx;
  const dz = az - bz;
  const rMax = Math.hypot(ahx, ahz) + Math.hypot(bhx, bhz);
  if (dx * dx + dz * dz >= rMax * rMax) return null;

  // Ejes locales de cada vehículo (misma convención Three.js Y-up: right=(cos,-sin), back=(sin,cos))
  const ac = Math.cos(ayaw), as = Math.sin(ayaw);
  const bc = Math.cos(byaw), bs = Math.sin(byaw);
  const a0x = ac, a0z = -as, a1x = as, a1z = ac;
  const b0x = bc, b0z = -bs, b1x = bs, b1z = bc;

  let minPen = Infinity;
  let bestNx = 1;
  let bestNz = 0;

  const probarEje = (ex, ez) => {
    const dist = dx * ex + dz * ez;
    const projA = Math.abs(a0x * ex + a0z * ez) * ahx + Math.abs(a1x * ex + a1z * ez) * ahz;
    const projB = Math.abs(b0x * ex + b0z * ez) * bhx + Math.abs(b1x * ex + b1z * ez) * bhz;
    const pen = projA + projB - Math.abs(dist);
    if (pen <= 0) return false;
    if (pen < minPen) {
      minPen = pen;
      const signo = dist >= 0 ? 1 : -1;
      bestNx = ex * signo;
      bestNz = ez * signo;
    }
    return true;
  };

  if (!probarEje(a0x, a0z)) return null;
  if (!probarEje(a1x, a1z)) return null;
  if (!probarEje(b0x, b0z)) return null;
  if (!probarEje(b1x, b1z)) return null;

  return { nx: bestNx, nz: bestNz, pen: minPen };
}

// Huellas locales: ['c', x, z, r] o ['b', x0, z0, x1, z1].
const c = (x, z, r) => ['c', x, z, r];
const b = (x0, z0, x1, z1) => ['b', x0, z0, x1, z1];
export const FORMAS_MOBILIARIO = {
  troncoArbol: [c(0, 0, 0.32)],
  troncoPalma: [c(0, 0, 0.25)],
  moricheTronco: [c(0, 0, 0.31)],
  posteFarola: [c(0, 0, 0.16)],
  bancaParque: [b(-0.92, -0.3, 0.92, 0.24)],
  sillaParque: [c(0, 0, 1.05)],
  parqueInfantil: [b(-2.45, -1.4, -0.85, 2.7), b(0.1, -1.0, 2.8, 1.0)],
  canecaBasura: [b(-0.75, -0.3, 0.75, 0.34)],
  dispensadorAgua: [c(0.08, 0, 0.35)],
  arbustoParque: [c(0.05, 0.03, 0.6)],
  jardinFloral: [c(0, 0, 0.95)],
  carretaAmbulante: [b(-1.4, -1.1, 0.9, 0.6)],
  antejardinCasa: [b(-1.9, 0, 1.9, 1.65)],
  acopioBasura: [b(-1.5, -0.7, 1.3, 0.7)],
  arcoMicrofutbol: [b(-1.55, -0.99, 1.55, 0.05)],
  aroBaloncesto: [c(0, -0.75, 0.24)],
  escenarioConcha: [b(-8.6, 0, 8.6, 4.4), b(-3, 4.4, 3, 5.6), b(-5.7, -2.7, 5.7, 0)],
  gradaCancha: [b(-3.2, -1.05, 3.2, 0.2)],
  posteLuzCancha: [c(0, 0, 0.14)],
  vallaEstructura: [c(0, 0, 0.52)],
  estacionDomicilios: [b(-1.95, -0.92, -0.25, -0.05), c(1.85, -0.82, 0.12)],
  semaforoPoste: [c(0, 0, 0.16)],
  posteSenal: [c(0, 0, 0.1)],
  paraderoBus: [b(-1.77, -0.7, 1.77, -0.12)],
  terrazaSombrilla: [b(-0.95, -0.56, 0.95, 0.56)],
  totemBase: [b(-0.82, -0.26, 0.82, 0.26)],
  hidrante: [c(0, 0, 0.18)],
};

const CIRCULO = 0;
const CAJA = 1;
const EDIFICIO = 2;

function nuevaForma() {
  return { t: 0, x: 0, y: 0, z: 0, r: 0, c: 1, s: 0, hx: 0, hz: 0, x0: 0, z0: 0, x1: 0, z1: 0, ed: null, vx: 0, vz: 0, movil: false, clave: '' };
}

function fijarCirculo(f, x, y, z, r) {
  f.t = CIRCULO; f.x = x; f.y = y; f.z = z; f.r = r;
  f.x0 = x - r; f.x1 = x + r; f.z0 = z - r; f.z1 = z + r;
  return f;
}

/** Caja girada con la misma convención que una instancia de Three.js. */
function fijarCaja(f, x, y, z, hx, hz, yaw) {
  const co = Math.cos(yaw), si = Math.sin(yaw);
  f.t = CAJA; f.x = x; f.y = y; f.z = z; f.hx = hx; f.hz = hz; f.c = co; f.s = si;
  const ex = Math.abs(co) * hx + Math.abs(si) * hz;
  const ez = Math.abs(si) * hx + Math.abs(co) * hz;
  f.r = Math.hypot(hx, hz);
  f.x0 = x - ex; f.x1 = x + ex; f.z0 = z - ez; f.z1 = z + ez;
  return f;
}

function fijarEdificio(f, ed) {
  f.t = EDIFICIO; f.ed = ed; f.x = ed.centroX; f.z = ed.centroZ; f.y = ed.yBase;
  f.x0 = ed.minX; f.x1 = ed.maxX; f.z0 = ed.minZ; f.z1 = ed.maxZ;
  f.r = Math.hypot(ed.maxX - ed.minX, ed.maxZ - ed.minZ) * 0.5;
  return f;
}

/** Rejilla uniforme reutilizable. Las formas se guardan ampliadas en cada cubo que tocan. */
class Rejilla {
  constructor(tam) {
    this.tam = tam;
    this.inv = 1 / tam;
    this.mapa = new Map();
    this.formas = [];
  }

  static clave(ix, iz) {
    return (ix + 32768) * 65536 + (iz + 32768);
  }

  insertar(f) {
    this.formas.push(f);
    const i0 = Math.floor(f.x0 * this.inv), i1 = Math.floor(f.x1 * this.inv);
    const j0 = Math.floor(f.z0 * this.inv), j1 = Math.floor(f.z1 * this.inv);
    for (let i = i0; i <= i1; i++) {
      for (let j = j0; j <= j1; j++) {
        const k = Rejilla.clave(i, j);
        const l = this.mapa.get(k);
        if (l) l.push(f);
        else this.mapa.set(k, [f]);
      }
    }
  }

  vaciar() {
    for (const l of this.mapa.values()) l.length = 0;
    if (this.mapa.size > 1024) this.mapa.clear();
    this.formas.length = 0;
  }

  /** Añade a `out` las formas cuya envolvente corta el rectángulo dado. */
  recoger(x0, z0, x1, z1, out, sello) {
    const i0 = Math.floor(x0 * this.inv), i1 = Math.floor(x1 * this.inv);
    const j0 = Math.floor(z0 * this.inv), j1 = Math.floor(z1 * this.inv);
    for (let i = i0; i <= i1; i++) {
      for (let j = j0; j <= j1; j++) {
        const l = this.mapa.get(Rejilla.clave(i, j));
        if (!l) continue;
        for (let n = 0; n < l.length; n++) {
          const f = l[n];
          if (f._s === sello || f.x1 < x0 || f.x0 > x1 || f.z1 < z0 || f.z0 > z1) continue;
          f._s = sello;
          out.push(f);
        }
      }
    }
  }
}

const _n = { x: 0, z: 0, d: 0 };

/**
 * Calcula el empuje mínimo para sacar un círculo de una forma.
 * Devuelve true si se tocan y deja normal y profundidad en `_n`.
 */
function contacto(f, x, z, r) {
  if (f.t === CIRCULO) {
    const dx = x - f.x, dz = z - f.z, m = r + f.r, d2 = dx * dx + dz * dz;
    if (d2 >= m * m) return false;
    const d = Math.sqrt(d2);
    if (d < 1e-6) { _n.x = 1; _n.z = 0; } else { _n.x = dx / d; _n.z = dz / d; }
    _n.d = m - d;
    return true;
  }
  if (f.t === CAJA) {
    const dx = x - f.x, dz = z - f.z;
    const lx = dx * f.c - dz * f.s, lz = dx * f.s + dz * f.c;
    const px = lx < -f.hx ? -f.hx : lx > f.hx ? f.hx : lx;
    const pz = lz < -f.hz ? -f.hz : lz > f.hz ? f.hz : lz;
    let nx = lx - px, nz = lz - pz;
    const d2 = nx * nx + nz * nz;
    if (d2 >= r * r) return false;
    if (d2 > 1e-12) {
      const d = Math.sqrt(d2);
      nx /= d; nz /= d; _n.d = r - d;
    } else {
      const ex = f.hx - Math.abs(lx), ez = f.hz - Math.abs(lz);
      if (ex < ez) { nx = lx < 0 ? -1 : 1; nz = 0; _n.d = ex + r; }
      else { nx = 0; nz = lz < 0 ? -1 : 1; _n.d = ez + r; }
    }
    _n.x = nx * f.c + nz * f.s;
    _n.z = -nx * f.s + nz * f.c;
    return true;
  }
  const an = f.ed.anillo;
  let dentro = false, mejor = Infinity, mx = 0, mz = 0;
  for (let i = 0, j = an.length - 1; i < an.length; j = i++) {
    const ax = an[j][0], az = an[j][1], bx = an[i][0], bz = an[i][1];
    if ((bz > z) !== (az > z) && x < ((ax - bx) * (z - bz)) / (az - bz) + bx) dentro = !dentro;
    const ex = bx - ax, ez = bz - az, l2 = ex * ex + ez * ez;
    let t = l2 > 0 ? ((x - ax) * ex + (z - az) * ez) / l2 : 0;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const qx = ax + ex * t, qz = az + ez * t;
    const d2 = (x - qx) ** 2 + (z - qz) ** 2;
    if (d2 < mejor) { mejor = d2; mx = qx; mz = qz; }
  }
  if (!dentro && mejor >= r * r) return false;
  const d = Math.sqrt(mejor);
  if (d < 1e-6) {
    const ox = x - f.x, oz = z - f.z, l = Math.hypot(ox, oz) || 1;
    _n.x = ox / l; _n.z = oz / l; _n.d = r;
  } else if (dentro) {
    _n.x = (mx - x) / d; _n.z = (mz - z) / d; _n.d = d + r;
  } else {
    _n.x = (x - mx) / d; _n.z = (z - mz) / d; _n.d = r - d;
  }
  return true;
}

function mismaAltura(f, y) {
  if (y === undefined || f.t === EDIFICIO) return true;
  if (f.y1 !== undefined) return y > f.y0 && y < f.y1;
  return y > f.y - 2.5 && y < f.y + 2.2;
}

export class Colisiones {
  constructor(mundo) {
    this.mundo = mundo;
    this.dinamicas = new Rejilla(8);
    this._pool = [];
    this._tabla = null;
    this._sello = 1;
    this._cerca = [];
    this.fuentes = null;
  }

  _formasMobiliario() {
    if (this._tabla || !this.mundo.geoFlora) return this._tabla;
    this._tabla = new Map();
    for (const [clave, formas] of Object.entries(FORMAS_MOBILIARIO)) {
      const g = this.mundo.geoFlora[clave];
      if (g) this._tabla.set(g, { clave, formas });
    }
    return this._tabla;
  }

  /** Formas fijas de una celda, creadas la primera vez que alguien pasa cerca. */
  estaticas(celda) {
    if (celda.colisiones) return celda.colisiones;
    const rej = new Rejilla(6);
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    const poner = (f) => {
      rej.insertar(f);
      if (f.x0 < x0) x0 = f.x0; if (f.x1 > x1) x1 = f.x1;
      if (f.z0 < z0) z0 = f.z0; if (f.z1 > z1) z1 = f.z1;
    };
    for (const ed of celda.edificios || []) {
      if (ed.anillo && ed.anillo.length >= 3) poner(fijarEdificio(nuevaForma(), ed));
    }
    for (const q of celda.skatepark?.choques || []) {
      const f = nuevaForma();
      f.clave = q.clave;
      poner(q.r !== undefined ? fijarCirculo(f, q.x, q.y, q.z, q.r) : fijarCaja(f, q.x, q.y, q.z, q.hx, q.hz, q.yaw));
    }
    for (const q of celda.intercambiador?.choques || []) {
      const f = nuevaForma();
      f.clave = q.clave;
      f.y0 = q.y0;
      f.y1 = q.y1;
      poner(q.r !== undefined ? fijarCirculo(f, q.x, q.y, q.z, q.r) : fijarCaja(f, q.x, q.y, q.z, q.hx, q.hz, q.yaw));
    }
    for (const q of celda.zonaCancha?.choques || []) {
      const f = nuevaForma();
      f.clave = q.clave;
      f.y0 = q.y0;
      f.y1 = q.y1;
      poner(q.r !== undefined ? fijarCirculo(f, q.x, q.y, q.z, q.r) : fijarCaja(f, q.x, q.y, q.z, q.hx, q.hz, q.yaw));
    }
    const tabla = this._formasMobiliario();
    if (tabla) {
      for (const grupo of [celda.instancias, celda.instanciasDetalle, celda.instanciasArboles]) {
        for (const inst of grupo || []) {
          const def = tabla.get(inst.geo);
          if (!def) continue;
          const m = inst.matrices;
          for (let o = 0; o < m.length; o += 16) {
            const esc = Math.hypot(m[o], m[o + 2]) || 1;
            const co = m[o] / esc, si = -m[o + 2] / esc;
            const yaw = Math.atan2(si, co);
            for (const q of def.formas) {
              const f = nuevaForma();
              f.clave = def.clave;
              if (q[0] === 'c') {
                const lx = q[1] * esc, lz = q[2] * esc;
                poner(fijarCirculo(f, m[o + 12] + lx * co + lz * si, m[o + 13], m[o + 14] - lx * si + lz * co, Math.max(0.08, q[3] * esc)));
              } else {
                const lx = ((q[1] + q[3]) / 2) * esc, lz = ((q[2] + q[4]) / 2) * esc;
                poner(fijarCaja(f, m[o + 12] + lx * co + lz * si, m[o + 13], m[o + 14] - lx * si + lz * co, ((q[3] - q[1]) / 2) * esc, ((q[4] - q[2]) / 2) * esc, yaw));
              }
            }
          }
        }
      }
    }
    rej.x0 = x0; rej.z0 = z0; rej.x1 = x1; rej.z1 = z1;
    celda.colisiones = rej;
    return rej;
  }

  limpiarDinamicas() {
    this.dinamicas.vaciar();
  }

  agregarVehiculo(clave, x, y, z, yaw, vel = 0) {
    const [hx, hz] = CAJA_FLOTA[clave] || CAJA_FLOTA.sedan;
    const i = this.dinamicas.formas.length;
    const f = this._pool[i] || (this._pool[i] = nuevaForma());
    fijarCaja(f, x, y, z, hx, hz, yaw);
    f.clave = clave;
    f.movil = vel > 0.6;
    f.vx = -Math.sin(yaw) * vel;
    f.vz = -Math.cos(yaw) * vel;
    this.dinamicas.insertar(f);
    return f;
  }

  /** Reúne los vehículos presentes en este cuadro. */
  sincronizar(focoX, focoZ, alcance = 160) {
    this.limpiarDinamicas();
    const S = this.fuentes;
    if (!S) return;
    const a2 = alcance * alcance;
    for (const v of S.trafico?.vehiculos || []) {
      if ((v.x - focoX) ** 2 + (v.z - focoZ) ** 2 < a2) this.agregarVehiculo(FLOTA_POR_TIPO[v.tipo] || 'sedan', v.x, v.y, v.z, v.yaw, v.vel || 0);
    }
    for (const lista of [S.estacionados?.autos, S.estacionados?.motos]) {
      for (const o of lista || []) this.agregarVehiculo(o.clave, o.x, o.matriz ? o.matriz.elements[13] : 0, o.z, o.yaw);
    }
    for (const ci of S.ciclistas?.ciclistas || []) {
      const p = ci.raiz.position;
      this.agregarVehiculo('bici', p.x, p.y, p.z, ci.raiz.rotation.y, ci.vel);
    }
    const propio = S.vehiculoPropio?.();
    if (propio) this.agregarVehiculo(formaVehiculoJugador(propio.estilo), propio.x, propio.y, propio.z, propio.yaw, propio.vel || 0);
  }

  /** Formas cercanas a un punto. Reutiliza el arreglo interno salvo que se pase otro. */
  cercanas(x, z, alcance, out = this._cerca, x1 = x, z1 = z) {
    out.length = 0;
    const sello = ++this._sello;
    const ax = Math.min(x, x1) - alcance, bx = Math.max(x, x1) + alcance;
    const az = Math.min(z, z1) - alcance, bz = Math.max(z, z1) + alcance;
    const w = this.mundo;
    const lado = w.proyeccion?.celda || 256;
    const ci = Math.floor(x / lado), cj = Math.floor(z / lado);
    if (ci !== this._ci || cj !== this._cj || this._vc !== w.versionCeldas || this._nc !== w.celdas.size) {
      this._ci = ci; this._cj = cj; this._vc = w.versionCeldas; this._nc = w.celdas.size;
      this._vecinas = [];
      for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) {
        const celda = w.celdas.get(`${i}_${j}`);
        if (celda) this._vecinas.push(celda);
      }
    }
    for (let i = 0; i < this._vecinas.length; i++) {
      const celda = this._vecinas[i];
      const rej = celda.colisiones || (this._alcanza(celda, ax, az, bx, bz, lado) ? this.estaticas(celda) : null);
      if (!rej || rej.x1 < ax || rej.x0 > bx || rej.z1 < az || rej.z0 > bz) continue;
      rej.recoger(ax, az, bx, bz, out, sello);
    }
    this.dinamicas.recoger(ax, az, bx, bz, out, sello);
    const choquesSitio = w.sitios?.choques || [];
    if (choquesSitio.length) {
      if (!this._poolSitios) this._poolSitios = [];
      for (let i = 0; i < choquesSitio.length; i++) {
        const q = choquesSitio[i];
        const alcance = q.r !== undefined
          ? q.r
          : Math.hypot(q.hx || 1, q.hz || 1);
        if (q.x + alcance < ax || q.x - alcance > bx) continue;
        if (q.z + alcance < az || q.z - alcance > bz) continue;
        const f = this._poolSitios[i] || (this._poolSitios[i] = nuevaForma());
        f.clave = q.clave;
        f.y0 = q.y0;
        f.y1 = q.y1;
        out.push(q.r !== undefined ? fijarCirculo(f, q.x, q.y, q.z, q.r) : fijarCaja(f, q.x, q.y, q.z, q.hx, q.hz, q.yaw));
      }
    }
    return out;
  }

  _alcanza(celda, ax, az, bx, bz, lado) {
    let e = celda._extension;
    if (!e) {
      let x0 = celda.cx * lado - 12, z0 = celda.cz * lado - 12, x1 = x0 + lado + 24, z1 = z0 + lado + 24;
      for (const ed of celda.edificios || []) {
        if (ed.minX < x0) x0 = ed.minX; if (ed.maxX > x1) x1 = ed.maxX;
        if (ed.minZ < z0) z0 = ed.minZ; if (ed.maxZ > z1) z1 = ed.maxZ;
      }
      e = celda._extension = { x0, z0, x1, z1 };
    }
    return !(e.x1 < ax || e.x0 > bx || e.z1 < az || e.z0 > bz);
  }

  /** Primera forma que invade el círculo, o null si el punto está libre. */
  ocupa(x, z, r, y, sinEdificios = false) {
    const lista = this.cercanas(x, z, r);
    for (let i = 0; i < lista.length; i++) {
      const f = lista[i];
      if ((sinEdificios && f.t === EDIFICIO) || !mismaAltura(f, y)) continue;
      if (contacto(f, x, z, r)) return f;
    }
    return null;
  }

  /** Forma presente en el tramo (ax, az)-(bx, bz) con cierto grosor. */
  enCamino(ax, az, bx, bz, r, y, sinEdificios = false) {
    const lista = this.cercanas(ax, az, r, this._cerca, bx, bz);
    if (lista.length === 0) return null;
    const L = Math.hypot(bx - ax, bz - az);
    const pasos = Math.max(1, Math.ceil(L / Math.max(0.25, r)));
    let hallado = null, kh = pasos + 1;
    for (let i = 0; i < lista.length; i++) {
      const f = lista[i];
      if ((sinEdificios && f.t === EDIFICIO) || !mismaAltura(f, y)) continue;
      for (let k = 1; k < kh; k++) {
        const t = k / pasos, x = ax + (bx - ax) * t, z = az + (bz - az) * t;
        if (x < f.x0 - r || x > f.x1 + r || z < f.z0 - r || z > f.z1 + r) continue;
        if (contacto(f, x, z, r)) { hallado = f; kh = k; break; }
      }
    }
    return hallado;
  }

  _empujar(p, r, y, sinEdificios) {
    for (let it = 0; it < 4; it++) {
      const lista = this.cercanas(p.x, p.z, r + 0.05);
      let toco = false;
      for (let i = 0; i < lista.length; i++) {
        const f = lista[i];
        if ((sinEdificios && f.t === EDIFICIO) || !mismaAltura(f, y)) continue;
        if (contacto(f, p.x, p.z, r)) {
          const d = _n.d + 0.002;
          p.x += _n.x * d;
          p.z += _n.z * d;
          toco = true;
        }
      }
      if (!toco) break;
    }
    return p;
  }

  /**
   * Avanza de (x, z) a (nx, nz) deslizándose por los bordes. Divide el paso para
   * no saltar postes delgados y nunca termina dentro de un obstáculo.
   */
  mover(x, z, nx, nz, r, y, sinEdificios = false, salida = { x, z }) {
    const dx = nx - x, dz = nz - z;
    const p = salida;
    p.x = x; p.z = z;
    const lista = this.cercanas(x, z, r + 1, this._mov || (this._mov = []), nx, nz);
    let n = 0;
    for (let i = 0; i < lista.length; i++) {
      const f = lista[i];
      if ((sinEdificios && f.t === EDIFICIO) || !mismaAltura(f, y)) continue;
      lista[n++] = f;
    }
    lista.length = n;
    if (n === 0) { p.x = nx; p.z = nz; return p; }
    for (let i = 0; i < n; i++) {
      if (contacto(lista[i], x, z, r - 0.001)) {
        const libre = this.puntoLibre(x, z, r, y, sinEdificios);
        p.x = libre.x; p.z = libre.z;
        return p;
      }
    }
    const pasos = Math.min(16, Math.max(1, Math.ceil(Math.hypot(dx, dz) / (r * 0.6))));
    const sx = dx / pasos, sz = dz / pasos;
    for (let k = 0; k < pasos; k++) {
      const px = p.x, pz = p.z;
      p.x += sx; p.z += sz;
      let toco = true;
      for (let it = 0; it < 4 && toco; it++) {
        toco = false;
        for (let i = 0; i < n; i++) {
          if (contacto(lista[i], p.x, p.z, r)) {
            const d = _n.d + 0.002;
            p.x += _n.x * d; p.z += _n.z * d;
            toco = true;
          }
        }
      }
      // Si quedó encajado entre dos obstáculos, se conserva la última posición libre.
      if (toco || Math.abs(p.x - px - sx) + Math.abs(p.z - pz - sz) > 0.9) {
        p.x = px; p.z = pz;
        break;
      }
    }
    return p;
  }

  /** Punto despejado más cercano a (x, z). */
  puntoLibre(x, z, r, y, sinEdificios = false, maximo = 40) {
    if (!this.ocupa(x, z, r, y, sinEdificios)) return { x, z };
    const holgado = r + 0.04;
    const p = this._empujar({ x, z }, holgado, y, sinEdificios);
    const empuje = !this.ocupa(p.x, p.z, r, y, sinEdificios) ? Math.hypot(p.x - x, p.z - z) : Infinity;
    if (empuje < 0.6) return p;
    for (let d = 0.2; d <= Math.min(maximo, empuje); d += Math.max(0.2, d * 0.12)) {
      const n = Math.max(12, Math.ceil((2 * Math.PI * d) / Math.max(0.35, d * 0.08)));
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const cx = x + Math.cos(a) * d, cz = z + Math.sin(a) * d;
        if (!this.ocupa(cx, cz, holgado, y, sinEdificios)) return { x: cx, z: cz };
      }
    }
    return p;
  }

  /** Vehículo en marcha que alcanza pronto el punto indicado. */
  amenaza(x, z, margen = 1.4) {
    const lista = this._amenazas || (this._amenazas = []);
    lista.length = 0;
    this.dinamicas.recoger(x - 14, z - 14, x + 14, z + 14, lista, ++this._sello);
    for (const f of lista) {
      if (!f.movil) continue;
      const dx = x - f.x, dz = z - f.z;
      const lx = dx * f.c - dz * f.s, lz = dx * f.s + dz * f.c;
      if (Math.abs(lx) > f.hx + margen) continue;
      const vel = Math.hypot(f.vx, f.vz);
      const frente = -lz - f.hz;
      if (frente > -f.hz && frente < 2 + vel * 1.2) return f;
    }
    return null;
  }
}
