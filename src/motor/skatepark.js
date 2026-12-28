import * as THREE from 'three';

/**
 * Parque de skate de Aguazul, en la zona verde frente al edificio alargado que
 * linda con la cancha de fútbol de la vía marginal.
 */
export const SKATEPARK = {
  ciudad: 'aguazul',
  cx: 3,
  cz: -6,
  x: 884,
  z: -1438,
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
  const eje = 6 * Math.sin(t * 2.4 - 0.2);
  let m = 8.2 + 4.6 * Math.min(1, Math.max(0, (t - 0.15) / 0.55)) + 3.2 * Math.min(1, Math.max(0, (-t - 0.45) / 0.35));
  const remate = 8;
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
  if (Math.abs(v) > 20 + r) return false;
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
  return { ...memoria, geometria: memoria.geometria.clone() };
}

export function construirSkatepark(suelo, alturaFn) {
  const M = new Malla();
  const choques = [];
  const palmas = [];
  const elementos = {};
  const contar = (k) => { elementos[k] = (elementos[k] || 0) + 1; };

  // Campo de cotas conservador sobre el relieve y la capa de pasto.
  const PASO = 2, U0 = -L - 8, V0 = -30, NU = Math.ceil((2 * L + 16) / PASO) + 1, NV = Math.ceil(60 / PASO) + 1;
  const crudo = new Float32Array(NU * NV);
  for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) {
    const [x, z] = aMundo(U0 + i * PASO, V0 + j * PASO);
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
  const cols = 6;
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
      const w = doble ? Math.min(1, t / 0.3, (1 - t) / 0.3) : t;
      const yL = base(...l) + (yRef - base(...l)) * w + h;
      const yR = base(...r) + (yRef - base(...r)) * w + h;
      pts.push({ l, r, yl: yL, yr: yR });
    }
    for (let s = 0; s < segs; s++) {
      const A = pts[s], B = pts[s + 1];
      M.quad(Q(...A.l, A.yl), Q(...B.l, B.yl), Q(...B.r, B.yr), Q(...A.r, A.yr), col, null, true);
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
    const na = Math.ceil((a1 - a0) / 1.2), nb = Math.ceil((b1 - b0) / 1.2);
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
    cajaChoque('bordillo', u, v, largo / 2, ancho / 2, giro);
  };
  const cajon = (u, v, hu, hv, alto, giro = 0) => {
    const f = marco(u, v, giro);
    const y = cotaMax(f, hu, hv) + alto;
    volumen(f, -hu, -hv, hu, hv, null, y, C.concretoMedio, C.concretoOscuro);
    volumen(f, -hu - 0.03, -hv - 0.03, hu + 0.03, hv + 0.03, y - 0.07, y + 0.02, C.concretoClaro, C.metalClaro);
    parche(f, -hu - 0.7, -hv - 0.7, hu + 0.7, hv + 0.7, C.beige, 0.03);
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
    const pasos = Math.round(alto / 0.18);
    const huella = 0.38, largoE = pasos * huella, descanso = 2.2;
    const a0 = -(largoE + descanso + rampa) / 2;
    const y0 = cotaMax(f, -a0, medioAncho);
    for (let s = 0; s < pasos; s++) {
      const aa = a0 + s * huella, y = y0 + (alto * (s + 1)) / pasos;
      volumen(f, aa, -medioAncho, aa + huella, medioAncho, null, y, s % 2 ? C.beige : C.ladrillo, C.concretoOscuro, true);
      volumen(f, aa - 0.02, -medioAncho, aa + 0.07, medioAncho, y - 0.03, y + 0.015, C.rojoOscuro);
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
    contar('escalera');
  };

  /** Plataforma inclinada (funbox) con bordes rojos. */
  const funbox = (u, v, largo, hb, alto, giro = 0) => {
    const f = marco(u, v, giro);
    const yRef = cotaMax(f, largo / 2, hb);
    perfil(f, -largo / 2, largo, hb, (t) => alto * Math.min(1, t / 0.3, (1 - t) / 0.3) + 0.02, 10, C.concretoMedio, true, yRef, true);
    for (const s of [-1, 1]) {
      const m = f.uv(0, s * (hb - 0.05));
      cajaChoque('muro', m[0], m[1], largo * 0.32, 0.05, giro);
    }
    baranda(f, [-largo * 0.12, 0, yRef + alto + 0.02], [largo * 0.12, 0, yRef + alto + 0.02]);
    contar('plataforma');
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
    contar('rampa');
  };

  const giroEn = (u) => Math.atan2(eje(u + 1) - eje(u - 1), 2);
  const en = (u, dv, extra = 0) => marco(u, eje(u) + dv, giroEn(u) + extra);

  // 2. Extremo de entrada: calistenia, jardinera circular y bancas.
  {
    const f = en(-31, 0);
    parche(f, -6, -1.2, 5, 1.6, C.ladrillo, 0.03, C.ladrillo2);
    const [ju, jv] = f.uv(0.5, -5.4);
    corona(ju, jv, 2.0, 3.6, C.beige, 0.05);
    jardinera(ju, jv, 1.9, true);
    for (const t of [-0.2, 1.1, 2.4]) {
      const k = t + f.giro;
      banca(ju + Math.cos(k) * 4.3, jv + Math.sin(k) * 4.3, k - Math.PI / 2);
    }
    const g = en(-30.5, 5.6);
    parche(g, -3.6, -2.6, 3.6, 2.6, C.concretoMedio, 0.045);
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
    cajaChoque('calistenia', g.u, g.v, 2.9, 1.9, g.giro);
  }

  // 3. Secciones de calle.
  const r0 = giroEn(-20);
  circuloRojo(-20, eje(-20) + 2.8, 1.6);
  cajon(-20.5, eje(-20.5) - 3.8, 1.5, 1.0, 0.55, r0);
  {
    const u = -10, g = giroEn(u), f = en(u, 0);
    escalera(...f.uv(0, -2.2), 3.0, 0.9, g);
    bordillo(...f.uv(0, -6.1), 7, g, 0.75);
    bordillo(...f.uv(0, 1.8), 7, g, 0.75);
    const h = en(u, 5);
    parche(h, -3.6, -2, 3.6, 2, C.ladrillo, 0.03, C.ladrillo2);
    volumen(h, -1.6, -0.6, 1.6, 0.6, null, cotaMax(h, 1.6, 0.6) + 0.6, C.pasto, C.concretoMedio);
    cajaChoque('cajon', h.u, h.v, 1.6, 0.6, g);
  }
  funbox(3, eje(3) - 2.6, 9, 2.3, 0.85, giroEn(3));
  cajon(1, eje(1) + 4.3, 1.8, 0.8, 0.45, giroEn(1));
  bordillo(6.5, eje(6.5) + 3.2, 4.5, giroEn(6.5) + 0.3, 0.45);
  {
    const u = 15, g = giroEn(u), f = en(u, 0);
    quarter(...f.uv(0, 3.2), 3.6, 3.6, 1.5, g);
    escalera(...f.uv(0, -4.2), 2.0, 0.72, g, 2.8);
  }
  circuloRojo(23, eje(23) + 7.2, 1.3);

  // 4. Bowl orgánico en el extremo norte, hundido dentro de su propia plataforma.
  {
    const bu = 31, bv = eje(31) - 0.3;
    const n = 28;
    const T = Array.from({ length: n }, (_, i) => (i / n) * Math.PI * 2);
    // Riñón con dos lóbulos.
    const forma = (t, s) => {
      const lob = 1 + 0.16 * Math.cos(2 * t + 0.4) - 0.2 * Math.exp(-(((t - 1.7) / 0.45) ** 2));
      return [bu + Math.cos(t) * 4.6 * lob * s, bv + Math.sin(t) * 5.0 * lob * s];
    };
    let yMax = -Infinity;
    for (const t of T) for (const s of [0, 0.6, 1, 1.3, 1.6]) yMax = Math.max(yMax, base(...forma(t, s)));
    const yt = yMax + 1.3;
    const anillos = [[1.0, yt, C.rojo], [0.96, yt, C.bowl], [0.92, yt - 0.4, C.bowl], [0.8, yt - 0.85, C.bowl], [0.6, yt - 1.15, C.concretoMedio]];
    const ptA = (k, i) => Q(...forma(T[i % n], anillos[k][0]), anillos[k][1]);
    const exterior = (i) => Q(...forma(T[i % n], 1.18), yt);
    const pie = (i) => P(...forma(T[i % n], 1.6));
    for (let i = 0; i < n; i++) {
      const t = T[i] + Math.PI / n;
      M.quad(ptA(0, i), ptA(0, i + 1), exterior(i + 1), exterior(i), C.concretoClaro, null, true);
      M.quad(exterior(i), exterior(i + 1), pie(i + 1), pie(i), C.concretoMedio, dirW(Math.cos(t), Math.sin(t), 1.2), true);
      for (let k = 0; k < anillos.length - 1; k++) M.quad(ptA(k, i), ptA(k, i + 1), ptA(k + 1, i + 1), ptA(k + 1, i), anillos[k][2], dirW(-Math.cos(t), -Math.sin(t), 1.4), true);
      M.tri(ptA(4, i), ptA(4, i + 1), Q(bu, bv, anillos[4][1]), C.concretoMedio, null, true);
    }
    contar('bowl');
    // Arco de concreto a la entrada del bowl.
    const f = en(21.2, -3.5, Math.PI / 2);
    const y = cotaMax(f, 2, 0.4);
    for (const q of [-1, 1]) {
      volumen(f, q * 1.7 - 0.35, -0.35, q * 1.7 + 0.35, 0.35, null, y + 2.5, C.beige);
      cajaChoque('arco', ...f.uv(q * 1.7, 0), 0.35, 0.35, f.giro);
    }
    volumen(f, -2.3, -0.45, 2.3, 0.45, y + 2.5, y + 3.1, C.concretoClaro, C.beige);
  }
  cajon(21.5, eje(21.5) + 1.2, 1.0, 0.7, 0.5, giroEn(21.5));
  jardinera(9, eje(9) - 6.6, 1.0);
  jardinera(-24.5, eje(-24.5) + 7.6, 1.0);
  banca(-2.8, eje(-2.8) + 6.7, giroEn(-2.8));
  banca(9.3, eje(9.3) + 6.8, giroEn(9.3));

  // 5. Palmeras alrededor del borde.
  for (let i = 2; i < np; i += 8) {
    const [u, v] = perimetro[i];
    const [du, dv] = normales[i];
    const d = BORDE + 2.6 + (i % 3) * 0.5;
    const [x, z] = aMundo(u + du * d, v + dv * d);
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

  return { geometria: M.geometria(), suelo: new Float32Array(M.suelo), choques, palmas, elementos };
}
