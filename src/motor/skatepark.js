import * as THREE from 'three';
import { crearTexturaGrafitis, uvMural } from './grafitis.js';
import { IndiceSuperficie } from './superficie.js';

/**
 * Parque de skate de Aguazul, en la zona verde frente al edificio alargado que
 * linda con la cancha de fútbol de la vía marginal.
 */
export const SKATEPARK = {
  ciudad: 'aguazul',
  cx: 3,
  cz: -6,
  x: 899,
  z: -1431,
  // Eje largo (u) hacia el norte; v queda a su derecha, mirando al edificio.
  ux: 0.12 / Math.hypot(0.12, 0.993),
  uz: -0.993 / Math.hypot(0.12, 0.993),
  medioLargo: 42,
};

const L = SKATEPARK.medioLargo;
const SENDERO = 1.8;
const ADOQUIN = 1.5;
const BORDE = SENDERO + ADOQUIN;

/** Semiancho del concreto y desvío del eje en cada punto del largo. */
function contorno(u) {
  const t = u / L;
  const eje = 4 * Math.sin(t * 2.4 - 0.2);
  let m = 2.35 * (8.2 + 4.6 * Math.min(1, Math.max(0, (t - 0.15) / 0.55)) + 3.2 * Math.min(1, Math.max(0, (-t - 0.45) / 0.35)));
  const remate = 12;
  const s = L - Math.abs(u);
  if (s < remate) {
    const q = 1 - s / remate;
    m = Math.max(0.8, m * Math.sqrt(Math.max(0, 1 - q * q * 0.99)));
  }
  return [eje - m, eje + m, eje, m];
}

export function aMundo(u, v) {
  const { x, z, ux, uz } = SKATEPARK;
  return [x + ux * u - uz * v, z + uz * u + ux * v];
}

export function aLocal(px, pz) {
  const { x, z, ux, uz } = SKATEPARK;
  const dx = px - x, dz = pz - z;
  return [dx * ux + dz * uz, -dx * uz + dz * ux];
}

// Sección de la losa en cada medio metro para consultar la huella sin recalcularla.
const SECCIONES = Array.from({ length: L * 4 + 1 }, (_, i) => contorno(-L + i / 2));

/** Verdadero si el punto cae en la huella del parque, ampliada `margen` metros. */
export function dentroDeSkatepark(px, pz, margen = 0) {
  const { x, z, ux, uz } = SKATEPARK;
  const dx = px - x, dz = pz - z;
  const r = BORDE + margen;
  const u = dx * ux + dz * uz;
  if (Math.abs(u) > L + r) return false;
  const v = -dx * uz + dz * ux;
  if (Math.abs(v) > 36 + r) return false;
  const k0 = Math.max(0, Math.floor((u - r + L) * 2)), k1 = Math.min(SECCIONES.length - 1, Math.ceil((u + r + L) * 2));
  for (let k = k0; k <= k1; k++) {
    const s = SECCIONES[k];
    const du = u - (k / 2 - L);
    const dv = v < s[0] ? s[0] - v : v > s[1] ? v - s[1] : 0;
    if (du * du + dv * dv < r * r) return true;
  }
  return false;
}

export function esCeldaSkatepark(manifest, datos) {
  return manifest?.id === SKATEPARK.ciudad && datos.cx === SKATEPARK.cx && datos.cz === SKATEPARK.cz;
}

export function crearMaterialSkatepark(calidad) {
  const opts = { vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 };
  const m = calidad?.id === 'bajo' ? new THREE.MeshLambertMaterial(opts) : new THREE.MeshStandardMaterial({ ...opts, roughness: 0.82, metalness: 0.02 });
  m.userData.orden = 11;
  return m;
}

export function crearMaterialGrafiti(calidad) {
  const opts = { polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -4 };
  return calidad?.id === 'bajo' ? new THREE.MeshLambertMaterial(opts) : new THREE.MeshStandardMaterial({ ...opts, roughness: 0.7, metalness: 0.02 });
}

/** El mosaico de grafitis se pinta la primera vez que el parque aparece. */
export function prepararGrafiti(mat, calidad) {
  if (mat.map) return;
  mat.map = crearTexturaGrafitis(calidad?.id === 'bajo' ? 0.5 : 1);
  if (mat.map) { mat.map.anisotropy = calidad?.anisotropia || 4; mat.needsUpdate = true; }
}

const color = (hex) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
const C = {
  concreto: color(0xc4c6c4),
  concretoClaro: color(0xd2d2ce),
  concretoMedio: color(0xa3a6a8),
  concretoOscuro: color(0x8c9094),
  pared: color(0x9a9da0),
  sendero: color(0x383b40),
  bordeClaro: color(0xe2e2dc),
  ladrillo: color(0xa5604c),
  ladrillo2: color(0x965644),
  beige: color(0xc9a891),
  rojo: color(0xd3201c),
  rojoOscuro: color(0xa31a17),
  metal: color(0x4a4f56),
  metalClaro: color(0x9aa3ad),
  banca: color(0x2f3a42),
  pasto: color(0x4f7f34),
  tierra: color(0x6b4a32),
  hoja: color(0x3f7a2c),
  flor: color(0xe0b23a),
  bowl: color(0x9ea3a8),
  blanco: color(0xf1f1ec),
  naranja: color(0xf08a1c),
  azul: color(0x1f6fd0),
  amarillo: color(0xf2c230),
  verde: color(0x2f9e4f),
};

class Malla {
  constructor() { this.p = []; this.n = []; this.c = []; this.suelo = []; }
  tri(a, b, c, col, hacia = null, pisa = false) {
    let e1x = b[0] - a[0], e1y = b[1] - a[1], e1z = b[2] - a[2];
    let e2x = c[0] - a[0], e2y = c[1] - a[1], e2z = c[2] - a[2];
    let nx = e1y * e2z - e1z * e2y, ny = e1z * e2x - e1x * e2z, nz = e1x * e2y - e1y * e2x;
    const l = Math.hypot(nx, ny, nz);
    if (l < 1e-7) return;
    nx /= l; ny /= l; nz /= l;
    const h = hacia || [0, 1, 0];
    if (nx * h[0] + ny * h[1] + nz * h[2] < 0) { [b, c] = [c, b]; nx = -nx; ny = -ny; nz = -nz; }
    for (const q of [a, b, c]) { this.p.push(q[0], q[1], q[2]); this.n.push(nx, ny, nz); this.c.push(col[0], col[1], col[2]); }
    if (pisa) this.suelo.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
  }
  quad(a, b, c, d, col, hacia, pisa) { this.tri(a, b, c, col, hacia, pisa); this.tri(a, c, d, col, hacia, pisa); }
  geometria() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.computeBoundingSphere();
    return g;
  }
}

/**
 * Construye el parque asentado sobre `suelo(x, z)`, la cota visible del pasto.
 * Devuelve la malla, los triángulos pisables, las colisiones y las palmas.
 */
let memoria = null;

/** Reutiliza el parque ya construido cuando la celda se rehace; las copias se pueden liberar por separado. */
export function obtenerSkatepark(suelo, alturaFn) {
  memoria ||= construirSkatepark(suelo, alturaFn);
  return { ...memoria, geometria: memoria.geometria.clone(), grafiti: memoria.grafiti.clone() };
}

export function construirSkatepark(suelo, alturaFn) {
  const M = new Malla();
  const choques = [];
  const palmas = [];
  const elementos = {};
  const contar = (k) => { elementos[k] = (elementos[k] || 0) + 1; };

  // Campo de cotas conservador sobre el relieve y la capa de pasto.
  const PASO = 2, U0 = -L - 12, V0 = -50, NU = Math.ceil((2 * L + 24) / PASO) + 1, NV = Math.ceil(100 / PASO) + 1;
  const crudo = new Float32Array(NU * NV);
  for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) {
    const [x, z] = aMundo(U0 + i * PASO, V0 + j * PASO);
    if (!dentroDeSkatepark(x, z, 6)) { crudo[i * NV + j] = alturaFn(x, z) + 0.62; continue; }
    crudo[i * NV + j] = Math.max(suelo(x, z), alturaFn(x, z) + 0.62);
  }
  const alto = new Float32Array(NU * NV);
  for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) {
    let m = crudo[i * NV + j];
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const ii = Math.min(NU - 1, Math.max(0, i + a)), jj = Math.min(NV - 1, Math.max(0, j + b));
      m = Math.max(m, crudo[ii * NV + jj] - 0.04);
    }
    alto[i * NV + j] = m + 0.14;
  }
  const base = (u, v) => {
    const fi = Math.min(NU - 1.001, Math.max(0, (u - U0) / PASO)), fj = Math.min(NV - 1.001, Math.max(0, (v - V0) / PASO));
    const i = Math.floor(fi), j = Math.floor(fj), a = fi - i, b = fj - j;
    const h = (p, q) => alto[(i + p) * NV + j + q];
    return (h(0, 0) * (1 - a) + h(1, 0) * a) * (1 - b) + (h(0, 1) * (1 - a) + h(1, 1) * a) * b;
  };
  const P = (u, v, h = 0) => { const [x, z] = aMundo(u, v); return [x, base(u, v) + h, z]; };
  const Q = (u, v, y) => { const [x, z] = aMundo(u, v); return [x, y, z]; };
  const dirW = (du, dv, dy = 0) => [SKATEPARK.ux * du - SKATEPARK.uz * dv, dy, SKATEPARK.uz * du + SKATEPARK.ux * dv];
  const eje = (u) => contorno(u)[2];

  const yawBase = Math.atan2(-SKATEPARK.uz, SKATEPARK.ux);
  const cajaChoque = (nombre, u, v, hu, hv, giro = 0) => {
    const [x, z] = aMundo(u, v);
    // Giro local positivo lleva +u hacia +v, que en el mundo es un yaw negativo.
    choques.push({ clave: `skate_${nombre}`, x, y: base(u, v), z, hx: hu, hz: hv, yaw: yawBase - giro });
    contar(nombre);
  };
  const circChoque = (nombre, u, v, r) => {
    const [x, z] = aMundo(u, v);
    choques.push({ clave: `skate_${nombre}`, x, y: base(u, v), z, r });
    contar(nombre);
  };

  // 1. Losa, sendero oscuro y franja de adoquín, en bandas que no se solapan.
  const filas = [];
  for (let k = 0; k <= (L * 2) / 1.5; k++) filas.push(-L + k * 1.5);
  const cols = 12;
  const n0 = M.p.length;
  for (let k = 0; k < filas.length - 1; k++) {
    const ua = filas[k], ub = filas[k + 1];
    const [a0, a1] = contorno(ua), [b0, b1] = contorno(ub);
    for (let c = 0; c < cols; c++) {
      const f0 = c / cols, f1 = (c + 1) / cols;
      M.quad(P(ua, a0 + (a1 - a0) * f0), P(ub, b0 + (b1 - b0) * f0), P(ub, b0 + (b1 - b0) * f1), P(ua, a0 + (a1 - a0) * f1), C.concreto, null, true);
    }
  }
  const perimetro = [];
  for (const u of filas) perimetro.push([u, contorno(u)[1]]);
  for (let k = filas.length - 1; k >= 0; k--) perimetro.push([filas[k], contorno(filas[k])[0]]);
  const np = perimetro.length;
  const normales = perimetro.map((p, i) => {
    const a = perimetro[(i - 1 + np) % np], b = perimetro[(i + 1) % np];
    const tu = b[0] - a[0], tv = b[1] - a[1], tl = Math.hypot(tu, tv);
    let nu = tv / tl, nv = -tu / tl;
    if (nu * p[0] * 0.3 + nv * (p[1] - eje(p[0])) < 0) { nu = -nu; nv = -nv; }
    return [nu, nv];
  });
  const anillo = (d) => perimetro.map((p, i) => [p[0] + normales[i][0] * d, p[1] + normales[i][1] * d]);
  const bandas = [[0, 0.18, C.bordeClaro], [0.18, SENDERO, C.sendero], [SENDERO, SENDERO + 0.15, C.bordeClaro], [SENDERO + 0.15, BORDE, C.ladrillo]];
  for (const [d0, d1, col] of bandas) {
    const A = d0 ? anillo(d0) : perimetro, B = anillo(d1);
    for (let i = 0; i < np; i++) {
      const j = (i + 1) % np;
      const cc = col === C.ladrillo && i % 2 ? C.ladrillo2 : col;
      M.quad(P(...A[i]), P(...A[j]), P(...B[j]), P(...B[i]), cc, null, true);
    }
  }
  const n1 = M.p.length;
  const fuera = anillo(BORDE);
  for (let i = 0; i < np; i++) {
    const j = (i + 1) % np;
    const pa = P(...fuera[i]), pb = P(...fuera[j]);
    const hondo = (q) => [q[0], Math.min(q[1], alturaFn(q[0], q[2])) - 0.3, q[2]];
    M.quad(pa, pb, hondo(pb), hondo(pa), C.ladrillo2, dirW(normales[i][0], normales[i][1]));
  }

  /** Marco local de un elemento, girado respecto al eje del parque. */
  const marco = (u, v, giro = 0) => {
    const cg = Math.cos(giro), sg = Math.sin(giro);
    const uv = (a, b) => [u + a * cg - b * sg, v + a * sg + b * cg];
    return { u, v, giro, uv, dir: (a, b, y = 0) => dirW(a * cg - b * sg, a * sg + b * cg, y) };
  };
  // Grafitis: una segunda malla con el mosaico de murales.
  const G = { p: [], n: [], uv: [] };
  let kMural = 0;
  const proximo = () => { const k = kMural++ % 8; contar('grafiti'); return k; };
  /** Parche de grafiti sobre el cuadrilátero a-b (abajo) y d-c (arriba), separado 1 cm de la cara. */
  const pintar = (a, b, c, d, hacia, k, s0 = 0, s1 = 1, t0 = 0, t1 = 1) => {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    const l = Math.hypot(...n);
    if (l < 1e-6) return;
    n = n.map((q) => q / l);
    let vs = [[a, s0, t0], [b, s1, t0], [c, s1, t1], [d, s0, t1]];
    if (n[0] * hacia[0] + n[1] * hacia[1] + n[2] * hacia[2] < 0) { n = n.map((q) => -q); vs = [vs[0], vs[3], vs[2], vs[1]]; }
    for (const i of [0, 1, 2, 0, 2, 3]) {
      const [q, ss, tt] = vs[i];
      G.p.push(q[0] + n[0] * 0.012, q[1] + n[1] * 0.012, q[2] + n[2] * 0.012);
      G.n.push(...n);
      G.uv.push(...uvMural(k, ss, tt));
    }
  };
  /** Mural sobre cada costado de un volumen rectangular. */
  const pintarLados = (f, a0, b0, a1, b1, y0, y1, lados = [0, 1, 2, 3]) => {
    const esq = [[a0, b0, a1, b0, 0, -1], [a1, b0, a1, b1, 1, 0], [a1, b1, a0, b1, 0, 1], [a0, b1, a0, b0, -1, 0]];
    for (const i of lados) {
      const [pa, pb, qa, qb, da, db] = esq[i];
      const A = f.uv(pa, pb), B = f.uv(qa, qb);
      const yb = y0 ?? Math.max(base(...A), base(...B)) + 0.03;
      if (y1 - yb < 0.2) continue;
      const largo = Math.hypot(qa - pa, qb - pb), alto = y1 - yb;
      const partes = Math.max(1, Math.round(largo / (alto * 2)));
      for (let j = 0; j < partes; j++) {
        const lerp = (t, y) => Q(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, y);
        const tA = j / partes, tB = (j + 1) / partes;
        pintar(lerp(tA, yb), lerp(tB, yb), lerp(tB, y1), lerp(tA, y1), f.dir(da, db), proximo());
      }
    }
  };

  const cotaMax = (f, hu, hv) => Math.max(...[[-hu, -hv], [hu, -hv], [hu, hv], [-hu, hv], [0, 0]].map(([a, b]) => base(...f.uv(a, b))));

  /** Volumen con tapa plana entre y0 e y1. `y0` nulo apoya el pie bajo la losa. */
  const volumen = (f, a0, b0, a1, b1, y0, y1, col, lado = col, pisa = false) => {
    const q = [[a0, b0], [a1, b0], [a1, b1], [a0, b1]].map(([a, b]) => f.uv(a, b));
    const top = q.map(([u, v]) => Q(u, v, y1));
    const bot = q.map(([u, v]) => Q(u, v, y0 ?? base(u, v) - 0.08));
    M.quad(top[0], top[1], top[2], top[3], col, null, pisa);
    const fuera4 = [[0, -1], [1, 0], [0, 1], [-1, 0]];
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; M.quad(bot[i], bot[j], top[j], top[i], lado, f.dir(...fuera4[i])); }
    if (y0 !== null) M.quad(bot[0], bot[1], bot[2], bot[3], lado, [0, -1, 0]);
  };
  /** Barra entre dos puntos del marco (a, b, y). */
  const barra = (f, A, B, r, col) => {
    const pa = new THREE.Vector3(...Q(...f.uv(A[0], A[1]), A[2])), pb = new THREE.Vector3(...Q(...f.uv(B[0], B[1]), B[2]));
    const d = pb.clone().sub(pa).normalize();
    const s1 = (Math.abs(d.y) > 0.95 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0)).cross(d).normalize();
    const s2 = d.clone().cross(s1).normalize();
    const off = [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([i, j]) => s1.clone().multiplyScalar(i * r).addScaledVector(s2, j * r));
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      const n = off[i].clone().add(off[j]).toArray();
      M.quad(pa.clone().add(off[i]).toArray(), pa.clone().add(off[j]).toArray(), pb.clone().add(off[j]).toArray(), pb.clone().add(off[i]).toArray(), col, n);
    }
  };
  /** Superficie inclinada o curva a lo largo de `a`, pisable, con costados cerrados. */
  const perfil = (f, a0, largo, hb, fn, segs, col, bordeRojo = true, yRef = 0, doble = false) => {
    const pts = [];
    for (let s = 0; s <= segs; s++) {
      const t = s / segs, a = a0 + largo * t;
      const l = f.uv(a, -hb), r = f.uv(a, hb);
      const h = fn(t);
      // El arranque nace en la losa y el resto se mide desde la cota de referencia.
      const w = doble ? Math.min(1, t / 0.4, (1 - t) / 0.4) : t;
      const yL = base(...l) + (yRef - base(...l)) * w + h;
      const yR = base(...r) + (yRef - base(...r)) * w + h;
      pts.push({ l, r, yl: yL, yr: yR });
    }
    const kL = proximo(), kR = proximo(), kT = proximo();
    for (let s = 0; s < segs; s++) {
      const A = pts[s], B = pts[s + 1];
      M.quad(Q(...A.l, A.yl), Q(...B.l, B.yl), Q(...B.r, B.yr), Q(...A.r, A.yr), col, null, true);
      const s0 = s / segs, s1 = (s + 1) / segs;
      // Mural en la franja central de la superficie y en los costados.
      const mez = (P0, P1, y0, y1, t) => Q(P0[0] + (P1[0] - P0[0]) * t, P0[1] + (P1[1] - P0[1]) * t, y0 + (y1 - y0) * t);
      pintar(mez(A.l, A.r, A.yl, A.yr, 0.22), mez(B.l, B.r, B.yl, B.yr, 0.22), mez(B.l, B.r, B.yl, B.yr, 0.78), mez(A.l, A.r, A.yl, A.yr, 0.78), [0, 1, 0], kT, s0, s1);
      pintar(Q(...A.l, base(...A.l)), Q(...B.l, base(...B.l)), Q(...B.l, B.yl - 0.02), Q(...A.l, A.yl - 0.02), f.dir(0, -1), kL, s0, s1);
      pintar(Q(...A.r, base(...A.r)), Q(...B.r, base(...B.r)), Q(...B.r, B.yr - 0.02), Q(...A.r, A.yr - 0.02), f.dir(0, 1), kR, s0, s1);
      M.quad(Q(...A.l, base(...A.l) - 0.08), Q(...B.l, base(...B.l) - 0.08), Q(...B.l, B.yl), Q(...A.l, A.yl), C.pared, f.dir(0, -1));
      M.quad(Q(...A.r, base(...A.r) - 0.08), Q(...B.r, base(...B.r) - 0.08), Q(...B.r, B.yr), Q(...A.r, A.yr), C.pared, f.dir(0, 1));
      if (bordeRojo) {
        const t0 = s / segs, t1 = (s + 1) / segs;
        barra(f, [a0 + largo * t0, -hb, A.yl + 0.03], [a0 + largo * t1, -hb, B.yl + 0.03], 0.05, C.rojo);
        barra(f, [a0 + largo * t0, hb, A.yr + 0.03], [a0 + largo * t1, hb, B.yr + 0.03], 0.05, C.rojo);
      }
    }
    return pts;
  };
  /** Pintura o adoquín sobre la losa. */
  const parche = (f, a0, b0, a1, b1, col, h = 0.03, col2 = null) => {
    const na = Math.ceil((a1 - a0) / 1.5), nb = Math.ceil((b1 - b0) / 1.5);
    for (let i = 0; i < na; i++) for (let j = 0; j < nb; j++) {
      const p = (ii, jj) => P(...f.uv(a0 + ((a1 - a0) * ii) / na, b0 + ((b1 - b0) * jj) / nb), h);
      M.quad(p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1), col2 && (i + j) % 2 ? col2 : col);
    }
  };
  const corona = (u, v, r0, r1, col, h = 0.045, n = 20) => {
    for (let i = 0; i < n; i++) {
      const t0 = (i / n) * Math.PI * 2, t1 = ((i + 1) / n) * Math.PI * 2;
      const g = (r, t) => P(u + Math.cos(t) * r, v + Math.sin(t) * r, h);
      M.quad(g(r0, t0), g(r0, t1), g(r1, t1), g(r1, t0), col);
    }
  };
  const circuloRojo = (u, v, r) => {
    corona(u, v, r, r + 0.45, C.rojo);
    corona(u, v, r * 0.42, r * 0.42 + 0.25, C.rojo);
    contar('circulo');
  };
  /** Cilindro vertical macizo. */
  const cilindro = (u, v, r, y0, y1, col, lado = col, n = 12, tapa = true) => {
    const cen = Q(u, v, y1);
    for (let i = 0; i < n; i++) {
      const t0 = (i / n) * Math.PI * 2, t1 = ((i + 1) / n) * Math.PI * 2;
      const A = [u + Math.cos(t0) * r, v + Math.sin(t0) * r], B = [u + Math.cos(t1) * r, v + Math.sin(t1) * r];
      const ya = y0 ?? base(...A) - 0.08, yb = y0 ?? base(...B) - 0.08;
      if (tapa) M.tri(cen, Q(...A, y1), Q(...B, y1), col);
      M.quad(Q(...A, ya), Q(...B, yb), Q(...B, y1), Q(...A, y1), lado, dirW(Math.cos((t0 + t1) / 2), Math.sin((t0 + t1) / 2)));
    }
  };
  const mata = (u, v, y, r, col) => {
    const cima = Q(u, v, y + r * 1.1);
    for (let i = 0; i < 6; i++) {
      const t0 = (i / 6) * Math.PI * 2, t1 = ((i + 1) / 6) * Math.PI * 2;
      M.tri(Q(u + Math.cos(t0) * r, v + Math.sin(t0) * r, y), Q(u + Math.cos(t1) * r, v + Math.sin(t1) * r, y), cima, col, dirW(Math.cos(t0 + 0.5), Math.sin(t0 + 0.5), 0.8));
    }
  };

  // Elementos reutilizables
  const bordillo = (u, v, largo, giro = 0, alto = 0.5, ancho = 0.7) => {
    const f = marco(u, v, giro);
    const y = cotaMax(f, largo / 2, ancho / 2) + alto;
    volumen(f, -largo / 2, -ancho / 2, largo / 2, ancho / 2, null, y, C.concretoClaro, C.rojo);
    volumen(f, -largo / 2 - 0.02, -ancho / 2 - 0.02, largo / 2 + 0.02, -ancho / 2 + 0.1, y - 0.08, y + 0.03, C.rojoOscuro);
    volumen(f, -largo / 2 - 0.02, ancho / 2 - 0.1, largo / 2 + 0.02, ancho / 2 + 0.02, y - 0.08, y + 0.03, C.rojoOscuro);
    pintarLados(f, -largo / 2, -ancho / 2, largo / 2, ancho / 2, null, y - 0.1, [0, 2]);
    cajaChoque('bordillo', u, v, largo / 2, ancho / 2, giro);
  };
  const cajon = (u, v, hu, hv, alto, giro = 0) => {
    const f = marco(u, v, giro);
    const y = cotaMax(f, hu, hv) + alto;
    volumen(f, -hu, -hv, hu, hv, null, y, C.concretoMedio, C.concretoOscuro);
    volumen(f, -hu - 0.03, -hv - 0.03, hu + 0.03, hv + 0.03, y - 0.07, y + 0.02, C.concretoClaro, C.metalClaro);
    parche(f, -hu - 0.7, -hv - 0.7, hu + 0.7, hv + 0.7, C.beige, 0.03);
    pintarLados(f, -hu, -hv, hu, hv, null, y - 0.09);
    cajaChoque('cajon', u, v, hu, hv, giro);
  };
  const baranda = (f, A, B) => {
    // A y B son los pies [a, b, y] del pasamanos.
    const h = 0.9;
    barra(f, A, [A[0], A[1], A[2] + h], 0.035, C.rojo);
    barra(f, B, [B[0], B[1], B[2] + h], 0.035, C.rojo);
    barra(f, [A[0], A[1], A[2] + h], [B[0], B[1], B[2] + h], 0.04, C.rojo);
    const m = f.uv((A[0] + B[0]) / 2, (A[1] + B[1]) / 2);
    cajaChoque('baranda', m[0], m[1], Math.abs(B[0] - A[0]) / 2 + 0.04, 0.05, f.giro);
  };
  const banca = (u, v, giro) => {
    const f = marco(u, v, giro);
    const y = cotaMax(f, 1.2, 0.3);
    volumen(f, -1.2, -0.3, 1.2, 0.3, y + 0.38, y + 0.48, C.banca);
    volumen(f, -1.2, 0.24, 1.2, 0.34, y + 0.48, y + 0.85, C.banca, C.metal);
    for (const s of [-1, 1]) volumen(f, s * 0.9 - 0.08, -0.22, s * 0.9 + 0.08, 0.22, null, y + 0.38, C.metal);
    cajaChoque('banca', u, v, 1.2, 0.32, giro);
  };
  const jardinera = (u, v, r, palma = false) => {
    const y = base(u, v) + 0.55;
    cilindro(u, v, r, null, y, C.tierra, C.concretoMedio);
    cilindro(u, v, r + 0.06, y - 0.08, y + 0.02, C.beige, C.beige, 12, false);
    for (let i = 0; i < 5; i++) {
      const t = (i / 5) * Math.PI * 2;
      mata(u + Math.cos(t) * r * 0.55, v + Math.sin(t) * r * 0.55, y, r * 0.3, i % 2 ? C.flor : C.hoja);
    }
    mata(u, v, y, r * 0.4, C.hoja);
    circChoque('jardinera', u, v, r);
    if (palma) { const [x, z] = aMundo(u, v); palmas.push({ x, y: y - 0.05, z, esc: 1.0, rot: u }); }
  };

  /**
   * Escalera con descanso arriba y una rampa de bajada al otro lado.
   * Se sube por -a y se baja por +a.
   */
  const escalera = (u, v, medioAncho, alto, giro = 0, rampa = 3.2) => {
    const f = marco(u, v, giro);
    const largoE = 1.8, descanso = 2.2;
    const a0 = -(largoE + descanso + rampa) / 2;
    const pieE = Math.min(base(...f.uv(a0, -medioAncho)), base(...f.uv(a0, medioAncho)));
    let cima = pieE + alto;
    for (let k = 0; k <= 8; k++) for (const b of [-medioAncho, 0, medioAncho]) cima = Math.max(cima, base(...f.uv(a0 + (largoE + descanso) * k / 8, b)) + alto * (k / 8) * 0.8 + 0.1);
    const y0 = pieE;
    const pasos = Math.max(3, Math.ceil((cima - y0) / 0.2)), huella = largoE / pasos, salto = (cima - y0) / pasos;
    alto = cima - y0;
    for (let s = 0; s < pasos; s++) {
      const aa = a0 + s * huella, y = y0 + salto * (s + 1);
      volumen(f, aa, -medioAncho, aa + huella, medioAncho, null, y, s % 2 ? C.beige : C.ladrillo, C.concretoOscuro, true);
      M.quad(Q(...f.uv(aa, -medioAncho), y + 0.01), Q(...f.uv(aa + 0.07, -medioAncho), y + 0.01), Q(...f.uv(aa + 0.07, medioAncho), y + 0.01), Q(...f.uv(aa, medioAncho), y + 0.01), C.rojoOscuro);
    }
    const ad = a0 + largoE, yt = y0 + alto;
    volumen(f, ad, -medioAncho, ad + descanso, medioAncho, null, yt, C.concretoClaro, C.pared, true);
    // Rampa de salida que vuelve a la losa.
    const ar = ad + descanso;
    const segs = 3;
    for (let s = 0; s < segs; s++) {
      const t0 = s / segs, t1 = (s + 1) / segs;
      const yy = (t, b) => { const [pu, pv] = f.uv(ar + rampa * t, b); const g = base(pu, pv); return [pu, pv, yt + (g - yt) * t]; };
      const A0 = yy(t0, -medioAncho), B0 = yy(t1, -medioAncho), A1 = yy(t0, medioAncho), B1 = yy(t1, medioAncho);
      const q = (e) => Q(e[0], e[1], e[2]);
      const pie = (e) => Q(e[0], e[1], base(e[0], e[1]) - 0.08);
      M.quad(q(A0), q(B0), q(B1), q(A1), C.concretoMedio, null, true);
      M.quad(pie(A0), pie(B0), q(B0), q(A0), C.pared, f.dir(0, -1));
      M.quad(pie(A1), pie(B1), q(B1), q(A1), C.pared, f.dir(0, 1));
      for (const [E0, E1, b] of [[A0, B0, -medioAncho], [A1, B1, medioAncho]]) barra(f, [ar + rampa * t0, b, E0[2] + 0.03], [ar + rampa * t1, b, E1[2] + 0.03], 0.05, C.rojo);
    }
    // Barandas rojas sobre los escalones.
    const nB = Math.max(2, Math.round(medioAncho * 1.2));
    for (let k = 0; k < nB; k++) {
      const b = -medioAncho + 0.6 + ((2 * medioAncho - 1.2) * k) / (nB - 1);
      baranda(f, [a0 + 0.2, b, y0 + alto / pasos], [ad - 0.1, b, yt]);
    }
    // Los costados verticales de la escalera y el descanso son muros.
    for (const s of [-1, 1]) {
      const m = f.uv(a0 + (largoE + descanso) / 2, s * (medioAncho - 0.05));
      cajaChoque('muro', m[0], m[1], (largoE + descanso) / 2, 0.05, giro);
      const mr = f.uv(ar + rampa * 0.3, s * (medioAncho - 0.05));
      cajaChoque('muro', mr[0], mr[1], rampa * 0.3, 0.05, giro);
    }
    pintarLados(f, ad, -medioAncho, ar, medioAncho, null, yt - 0.05, [0, 2]);
    contar('escalera');
    // Carril libre entre dos barandas para los que saltan la escalera.
    return { f, a0, ad, ar, fin: ar + rampa, carril: -medioAncho + 0.6 + ((2 * medioAncho - 1.2) / (nB - 1)) * (Math.floor((nB - 1) / 2) + 0.5) };
  };

  /** Plataforma inclinada (funbox) con bordes rojos. */
  const funbox = (u, v, largo, hb, alto, giro = 0) => {
    const f = marco(u, v, giro);
    const yRef = cotaMax(f, largo / 2, hb);
    perfil(f, -largo / 2, largo, hb, (t) => alto * Math.min(1, t / 0.4, (1 - t) / 0.4) + 0.02, 5, C.concretoMedio, true, yRef, true);
    for (const s of [-1, 1]) {
      const m = f.uv(0, s * (hb - 0.05));
      cajaChoque('muro', m[0], m[1], largo * 0.32, 0.05, giro);
    }
    baranda(f, [-largo * 0.12, hb - 0.4, yRef + alto + 0.02], [largo * 0.12, hb - 0.4, yRef + alto + 0.02]);
    contar('plataforma');
    return f;
  };

  /** Rampa curva (quarter) que sube hacia +a. */
  const quarter = (u, v, largo, hb, alto, giro = 0) => {
    const f = marco(u, v, giro);
    const yRef = cotaMax(f, largo / 2, hb);
    perfil(f, -largo / 2, largo, hb, (t) => 0.02 + alto * (1 - Math.cos((t * Math.PI) / 2)), 6, C.concretoMedio, true, yRef);
    volumen(f, largo / 2, -hb, largo / 2 + 0.8, hb, null, yRef + alto + 0.02, C.concretoClaro, C.pared, true);
    barra(f, [largo / 2, -hb, yRef + alto + 0.05], [largo / 2, hb, yRef + alto + 0.05], 0.07, C.rojo);
    const fondo = f.uv(largo / 2 + 0.75, 0);
    cajaChoque('muro', fondo[0], fondo[1], 0.06, hb, giro);
    for (const s of [-1, 1]) {
      const m = f.uv(largo * 0.15 + 0.4, s * (hb - 0.05));
      cajaChoque('muro', m[0], m[1], largo * 0.35 + 0.4, 0.05, giro);
    }
    pintarLados(f, largo / 2, -hb, largo / 2 + 0.8, hb, null, yRef + alto - 0.05, [1]);
    contar('rampa');
    return f;
  };

  const rutas = [];
  const puestos = [];
  
  const muroMural = (u, v, largo, alto, giro = 0) => {
    const f = marco(u, v, giro);
    const y = cotaMax(f, largo / 2, 0.25) + alto;
    volumen(f, -largo / 2, -0.25, largo / 2, 0.25, null, y, C.concretoClaro, C.pared);
    volumen(f, -largo / 2 - 0.05, -0.3, largo / 2 + 0.05, 0.3, y - 0.08, y + 0.04, C.rojo);
    pintarLados(f, -largo / 2 + 0.15, -0.25, largo / 2 - 0.15, 0.25, null, y - 0.15, [0, 2]);
    cajaChoque('muroMural', u, v, largo / 2, 0.25, giro);
  };
  /** Riel bajo para deslizarse. */
  const riel = (u, v, largo, giro = 0) => {
    const f = marco(u, v, giro);
    const y = cotaMax(f, largo / 2, 0.1) + 0.45;
    barra(f, [-largo / 2, 0, y], [largo / 2, 0, y], 0.06, C.rojo);
    for (const q of [-1, 1]) barra(f, [q * (largo / 2 - 0.4), 0, y - 1.2], [q * (largo / 2 - 0.4), 0, y], 0.05, C.rojoOscuro);
    cajaChoque('baranda', u, v, largo / 2, 0.08, giro);
  };
  const plaza = (u, v, hu, hv) => parche(marco(u, v), -hu, -hv, hu, hv, C.ladrillo, 0.03, C.ladrillo2);

  /** Recorrido cerrado: avanza por el carril `a` y regresa por el carril `b`. */
  const ovalo = (u0, u1, a, b) => {
    const pts = [], r = (b - a) / 2, m = (a + b) / 2;
    for (let u = u0; u < u1; u += 1) pts.push([u, a]);
    for (let k = 0; k < 8; k++) { const t = (k / 8) * Math.PI; pts.push([u1 + Math.sin(t) * r, m - Math.cos(t) * r]); }
    for (let u = u1; u > u0; u -= 1) pts.push([u, b]);
    for (let k = 0; k < 8; k++) { const t = (k / 8) * Math.PI; pts.push([u0 - Math.sin(t) * r, m + Math.cos(t) * r]); }
    return pts;
  };

  // 2. Plaza sur con calistenia, jardineras, bancas y murales.
  plaza(-33, -3, 4.2, 17);
  {
    const g = marco(-33.5, 9);
    parche(g, -3.5, -2.6, 3.5, 2.6, C.concretoMedio, 0.05);
    const y = cotaMax(g, 3, 2.2);
    const postes = [[-2.8, -1.8, 2.5], [0, -1.8, 2.5], [2.8, -1.8, 2.2], [-2.8, 1.8, 2.5], [0, 1.8, 2.5], [2.8, 1.8, 2.2]];
    for (const [a, b, h] of postes) barra(g, [a, b, y - 0.8], [a, b, y + h], 0.07, C.metal);
    for (const b of [-1.8, 1.8]) {
      barra(g, [-2.8, b, y + 2.45], [0, b, y + 2.45], 0.05, C.rojo);
      barra(g, [0, b, y + 2.15], [2.8, b, y + 2.15], 0.05, C.metalClaro);
      barra(g, [-2.8, b, y + 1.3], [0, b, y + 1.3], 0.05, C.metalClaro);
    }
    for (const [a, h] of [[-2.8, 2.45], [0, 2.45], [2.8, 2.15]]) barra(g, [a, -1.8, y + h], [a, 1.8, y + h], 0.05, C.metal);
    for (let k = 1; k < 7; k++) barra(g, [-2.8 + k * 0.4, -1.8, y + 2.45], [-2.8 + k * 0.4, 1.8, y + 2.45], 0.035, C.metalClaro);
    for (let k = 1; k < 5; k++) barra(g, [0, -1.8, y + k * 0.45], [0, 1.8, y + k * 0.45], 0.035, k % 2 ? C.rojo : C.metalClaro);
    for (const b of [-0.5, 0.2]) {
      barra(g, [0.7, b, y + 1.0], [2.4, b, y + 1.0], 0.045, C.rojo);
      for (const a of [0.7, 2.4]) barra(g, [a, b, y - 0.8], [a, b, y + 1.0], 0.05, C.metal);
    }
    cajaChoque('calistenia', g.u, g.v, 2.9, 1.9);
  }
  corona(-33, -12, 2.4, 4.1, C.beige, 0.06);
  jardinera(-33, -12, 2.2, true);
  for (const t of [-0.6, 0.8, 2.2]) banca(-33 + Math.cos(t) * 4.9, -12 + Math.sin(t) * 4.9, t - Math.PI / 2);
  muroMural(-38, -2, 7, 2.2, Math.PI / 2);
  banca(-36.4, -2, -Math.PI / 2);
  cajon(-32.5, -2, 1.2, 1.0, 0.65);
  bordillo(-32, 3.5, 5, 0, 0.6);
  jardinera(-33, -21, 1.5, true);
  muroMural(-31, 16.5, 6, 2.0, -0.2);

  // 3. Tres circuitos de calle con plataformas y escaleras en línea.
  const carril = (u, v, tipo, sentido, alto = 0.8) => {
    if (tipo === 'p') {
      // La baranda queda a un lado para dejar libre el paso del carril.
      funbox(u, v + 0.3 * sentido, 8, 1.5, alto, sentido > 0 ? 0 : Math.PI);
      return u + 0.4 * sentido;
    }
    const e = escalera(u, v, 1.7, 0.72, sentido > 0 ? Math.PI : 0, 2.8);
    return e.f.uv(e.a0 - 0.4, 0)[0];
  };
  for (const [tipo, v0, ida, vuelta] of [
    ['skate', -16.5, [['p', -14], ['e', 3]], [['e', -12], ['p', 6]]],
    ['scooter', -5, [['e', -14], ['p', 3]], [['p', -12], ['e', 6]]],
    ['bmx', 6.5, [['p', -15], ['p', 4]], [['e', -11], ['p', 7]]],
  ]) {
    rutas.push({
      tipo,
      pts: ovalo(-23, 13, v0, v0 + 4.4),
      ida: ida.map(([t, u]) => carril(u, v0, t, 1)),
      vuelta: vuelta.map(([t, u]) => carril(u, v0 + 4.4, t, -1)),
    });
  }
  // Mobiliario en las franjas libres entre circuitos.
  for (const vf of [-8.6, 2.9]) {
    bordillo(-15, vf, 6, 0, 0.6);
    riel(-5.5, vf, 4.5);
    cajon(2, vf, 1.6, 0.7, 0.7);
    bordillo(9.5, vf, 4, 0, 0.5);
  }
  circuloRojo(-26, -8.6, 1.1);
  circuloRojo(-26, 2.9, 1.1);

  // 4. Bowl grande y orgánico en el extremo norte, hundido en su plataforma.
  {
    const bu = 29.5, bv = 3.2;
    const n = 36;
    const T = Array.from({ length: n }, (_, i) => (i / n) * Math.PI * 2);
    const forma = (t, k) => {
      const lob = 1 + 0.13 * Math.cos(2 * t + 0.5) - 0.22 * Math.exp(-(((t - 3.0) / 0.55) ** 2));
      return [bu + Math.cos(t) * 5.5 * lob * k, bv + Math.sin(t) * 8.6 * lob * k];
    };
    let yMax = -Infinity;
    for (const t of T) for (const k of [0, 0.5, 1, 1.3, 1.55]) yMax = Math.max(yMax, base(...forma(t, k)));
    const yt = yMax + 1.6;
    const anillos = [[1.0, yt, C.rojo], [0.97, yt, C.bowl], [0.93, yt - 0.45, C.bowl], [0.82, yt - 1.0, C.bowl], [0.62, yt - 1.42, C.concretoMedio]];
    const ptA = (k, i) => Q(...forma(T[i % n], anillos[k][0]), anillos[k][1]);
    const exterior = (i) => Q(...forma(T[i % n], 1.15), yt);
    const pie = (i) => P(...forma(T[i % n], 1.55));
    let km = proximo();
    for (let i = 0; i < n; i++) {
      const t = T[i] + Math.PI / n;
      if (i % 6 === 0 && i) km = proximo();
      const s0 = (i % 6) / 6, s1 = ((i % 6) + 1) / 6;
      pintar(ptA(3, i), ptA(3, i + 1), ptA(2, i + 1), ptA(2, i), dirW(-Math.cos(t), -Math.sin(t), 2), km, s0, s1, 0, 0.5);
      pintar(ptA(2, i), ptA(2, i + 1), ptA(1, i + 1), ptA(1, i), dirW(-Math.cos(t), -Math.sin(t), 2), km, s0, s1, 0.5, 1);
      M.quad(ptA(0, i), ptA(0, i + 1), exterior(i + 1), exterior(i), C.concretoClaro, null, true);
      M.quad(exterior(i), exterior(i + 1), pie(i + 1), pie(i), C.concretoMedio, dirW(Math.cos(t), Math.sin(t), 1.2), true);
      for (let k = 0; k < anillos.length - 1; k++) M.quad(ptA(k, i), ptA(k, i + 1), ptA(k + 1, i + 1), ptA(k + 1, i), anillos[k][2], dirW(-Math.cos(t), -Math.sin(t), 1.4), true);
      M.tri(ptA(4, i), ptA(4, i + 1), Q(bu, bv, anillos[4][1]), C.concretoMedio, null, true);
    }
    contar('bowl');
    const anilloB = [];
    for (let i = 0; i < 48; i++) {
      const t = (i / 48) * Math.PI * 2;
      // Sube a la pared en cada extremo y vuelve al fondo por los costados.
      const k = 0.55 + 0.2 * Math.cos(2 * t);
      anilloB.push(forma(t, k));
    }
    rutas.push({ tipo: 'skate', pts: anilloB, saltosF: [0.25, 0.75], bowl: true });

    // Arcos de acceso.
    for (const av of [-6, 12]) {
      const f = marco(19.2, av, Math.PI / 2);
      const y = cotaMax(f, 2, 0.4);
      for (const q of [-1, 1]) {
        volumen(f, q * 1.7 - 0.35, -0.35, q * 1.7 + 0.35, 0.35, null, y + 2.5, C.beige);
        cajaChoque('arco', ...f.uv(q * 1.7, 0), 0.35, 0.35, f.giro);
      }
      volumen(f, -2.3, -0.45, 2.3, 0.45, y + 2.5, y + 3.1, C.concretoClaro, C.beige);
      pintarLados(f, -2.2, -0.45, 2.2, 0.45, y + 2.55, y + 3.05, [0, 2]);
    }
  }

  // 5. Rampas curvas a los costados del bowl: se sube a la rampa y se vuelve.
  for (const [gi, ru, rv, tipo] of [[-1, 27, -20, 'patines'], [1, 27, 27, 'scooter']]) {
    quarter(ru, rv, 3.6, 2.8, 1.8, gi * Math.PI / 2);
    const pts = [];
    const desde = rv - gi * 7, hasta = rv + gi * 0.2;
    for (let k = 0; k <= 20; k++) pts.push([ru - 0.9, desde + ((hasta - desde) * k) / 20]);
    for (let k = 1; k < 6; k++) { const t = (k / 6) * Math.PI; pts.push([ru - Math.cos(t) * 0.9, hasta + gi * Math.sin(t) * 0.5]); }
    for (let k = 0; k <= 20; k++) pts.push([ru + 0.9, hasta + ((desde - hasta) * k) / 20]);
    for (let k = 1; k < 6; k++) { const t = (k / 6) * Math.PI; pts.push([ru + Math.cos(t) * 0.9, desde - gi * Math.sin(t) * 0.9]); }
    rutas.push({ tipo, pts, saltosF: [fraccionRampa(pts), 0.8] });
  }
  function fraccionRampa(pts) {
    let tot = 0, hasta = 0;
    for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]); tot += l; if (i < 19) hasta += l; }
    return hasta / tot;
  }
  muroMural(33.5, -18, 5.5, 2.1, Math.PI / 2);
  muroMural(33.8, 25, 5.5, 2.1, Math.PI / 2);
  cajon(20.5, -16.5, 1.2, 0.8, 0.6);
  cajon(20.5, 22, 1.2, 0.8, 0.6);
  circuloRojo(19.5, -11, 1.0);
  circuloRojo(20, 17.5, 1.0);
  jardinera(21, 28.5, 1.2, true);
  jardinera(37, -11, 1.1);
  banca(19, -21.5, Math.PI);
  // Más frentes de calle en los márgenes.
  quarter(-1, 15.6, 3.0, 2.6, 1.5, Math.PI / 2);
  muroMural(10.5, 18.2, 6, 2.0, 0.45);
  bordillo(-19, 15.6, 4, 0.1, 0.55);
  cajon(-11, 15.2, 1.4, 0.6, 0.6, 0.12);
  banca(-9, -21.4, Math.PI);
  banca(-22, -22.5, Math.PI + 0.2);
  jardinera(-24.5, 14.8, 1.1);
  // Superficies de color que rompen el concreto libre.
  for (const [u0, v0] of [[-21, -8.6], [-21, 2.9], [14.5, -8.6]]) parche(marco(u0, v0), -1.8, -1.3, 1.8, 1.3, C.ladrillo, 0.04, C.ladrillo2);
  for (const vc of [-14.3, -2.8, 8.7]) {
    parche(marco(-22.5, vc), -1, -1.4, 1, 1.4, C.beige, 0.035);
    parche(marco(13, vc), -1.5, -1.4, 1, 1.4, C.beige, 0.035);
  }
  circuloRojo(17, 3, 1.0);
  bordillo(17.2, -2, 3.5, Math.PI / 2, 0.5);

  // Remate norte.
  bordillo(39.6, 3, 5, Math.PI / 2, 0.5);
  cajon(38.2, 13, 0.8, 0.9, 0.5, -0.4);
  cajon(32, -12.5, 0.9, 0.7, 0.5);
  // 6. Puestos de gaseosa alrededor del parque.
  const puesto = (u, lado, tono) => {
    const [v0, v1] = contorno(u);
    const v = lado > 0 ? v1 + BORDE + 2.2 : v0 - BORDE - 2.2;
    // El mostrador mira hacia el parque.
    const giro = lado > 0 ? Math.PI : 0;
    const f = marco(u, v, giro);
    const [cx, cz] = aMundo(u, v);
    const y = cotaMax(f, 2, 1.5) + 0.05;
    const rel = (q) => y + q;
    volumen(f, -2.2, -1.4, 2.2, 1.8, null, y, C.ladrillo, C.ladrillo2, true);
    volumen(f, -1.1, -0.4, 1.1, 0.4, rel(0.2), rel(0.95), C.blanco, tono);
    volumen(f, -1.15, -0.45, 1.15, 0.45, rel(0.95), rel(1.02), C.metalClaro);
    for (const q of [-0.75, 0.75]) volumen(f, q - 0.18, -0.48, q + 0.18, 0.48, rel(0), rel(0.36), C.sendero);
    for (const q of [-1.0, 1.0]) barra(f, [q, 0.35, rel(1.02)], [q, 0.35, rel(2.2)], 0.035, C.metal);
    for (let k = 0; k < 6; k++) {
      const a = -1.35 + k * 0.45;
      volumen(f, a, -0.8, a + 0.45, 1.2, rel(2.2), rel(2.3), k % 2 ? C.blanco : tono);
    }
    const bebidas = [C.rojo, C.naranja, C.verde, C.azul, C.amarillo];
    bebidas.forEach((col, k) => {
      const [bu2, bv2] = f.uv(-0.8 + k * 0.4, -0.1);
      cilindro(bu2, bv2, 0.07, rel(1.02), rel(1.32), col, col, 6);
      cilindro(bu2, bv2, 0.035, rel(1.32), rel(1.4), C.blanco, C.blanco, 5);
    });
    // Nevera y canasta.
    volumen(f, 1.35, -0.35, 1.95, 0.35, rel(0), rel(0.6), C.blanco, C.azul);
    volumen(f, -1.9, -0.3, -1.4, 0.3, rel(0), rel(0.45), C.rojo, C.rojoOscuro);
    cajaChoque('puesto', u, v, 2.0, 0.5, giro);
    const [pu, pv] = f.uv(0, 1.05);
    const [x, z] = aMundo(pu, pv);
    // Mira desde detrás del puesto hacia el parque.
    const dx = cx - x, dz = cz - z;
    puestos.push({ x, y, z, yaw: Math.atan2(-dx, -dz) });
  };
  puesto(-24, -1, C.rojo);
  puesto(6, 1, C.naranja);
  puesto(-12, 1, C.verde);
  puesto(14, -1, C.azul);
  // 7. Palmeras alrededor del borde.
  for (let i = 2; i < np; i += 7) {
    const [u, v] = perimetro[i];
    const [du, dv] = normales[i];
    const d = BORDE + 2.6 + (i % 3) * 0.5;
    const [x, z] = aMundo(u + du * d, v + dv * d);
    if (puestos.some((q) => Math.hypot(q.x - x, q.z - z) < 6)) continue;
    palmas.push({ x, y: suelo(x, z), z, esc: 0.95 + ((i * 7) % 5) * 0.07, rot: i * 1.3 });
  }
  elementos.palmera = palmas.length;

  // Normales suaves en la losa para que el concreto no muestre facetas.
  for (let i = n0; i < n1; i += 3) {
    const [u, v] = aLocal(M.p[i], M.p[i + 2]);
    const gu = (base(u - 2, v) - base(u + 2, v)) / 4, gv = (base(u, v - 2) - base(u, v + 2)) / 4;
    const [nx, , nz] = dirW(gu, gv), l = Math.hypot(nx, 1, nz);
    M.n[i] = nx / l; M.n[i + 1] = 1 / l; M.n[i + 2] = nz / l;
  }

  const grafiti = new THREE.BufferGeometry();
  grafiti.setAttribute('position', new THREE.Float32BufferAttribute(G.p, 3));
  grafiti.setAttribute('normal', new THREE.Float32BufferAttribute(G.n, 3));
  grafiti.setAttribute('uv', new THREE.Float32BufferAttribute(G.uv, 2));
  grafiti.computeBoundingSphere();

  const piso = new Float32Array(M.suelo);
  const idx = new IndiceSuperficie(SKATEPARK.x - 80, SKATEPARK.z - 80, 160, 2).construir([{ posiciones: piso }]);
  const recorridos = rutas.map((r) => hornearRecorrido(r, idx));
  return { geometria: M.geometria(), grafiti, suelo: piso, choques, palmas, elementos, recorridos, puestos };
}

/** Convierte un recorrido local en muestras de mundo cada 0,4 m apoyadas en la losa. */
function hornearRecorrido(r, idx) {
  const pts = r.pts;
  const acum = [0];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[i + 1 >= pts.length ? 0 : i + 1];
    acum.push(acum[i] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const largo = acum[pts.length];
  const n = Math.ceil(largo / 0.4);
  const xyz = new Float32Array(n * 3);
  const saltos = [];
  const pendientes = [...(r.ida || []).map((u) => [u, 1]), ...(r.vuelta || []).map((u) => [u, -1])];
  let k = 0;
  for (let i = 0; i < n; i++) {
    const d = (i / n) * largo;
    while (acum[k + 1] < d) k++;
    const a = pts[k], b = pts[(k + 1) % pts.length];
    const t = (d - acum[k]) / Math.max(1e-6, acum[k + 1] - acum[k]);
    const u = a[0] + (b[0] - a[0]) * t, v = a[1] + (b[1] - a[1]) * t;
    const dir = Math.sign(b[0] - a[0]);
    for (let j = pendientes.length - 1; j >= 0; j--) {
      const [su, sd] = pendientes[j];
      if (sd === dir && Math.abs(b[1] - a[1]) < 1e-6 && Math.abs(u - su) < 0.25) {
        saltos.push(d);
        pendientes.splice(j, 1);
      }
    }
    const [x, z] = aMundo(u, v);
    xyz[i * 3] = x; xyz[i * 3 + 1] = idx.consultar(x, z); xyz[i * 3 + 2] = z;
  }
  for (const f of r.saltosF || []) saltos.push(f * largo);
  saltos.sort((p, q) => p - q);
  return { tipo: r.tipo, bowl: Boolean(r.bowl), xyz, n, largo, saltos };
}
