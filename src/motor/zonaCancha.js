import * as THREE from 'three';
import { dentroDeSkatepark } from './skatepark.js';

/**
 * Ajustes del recinto de la cancha sintética de Aguazul: el edificio largo entre
 * la cancha y el skate, y la casita a su izquierda, son graderías. El cerramiento
 * de malla eslabonada sigue el perímetro exterior del recinto.
 */

// Edificaciones retiradas, por centroide.
const RETIRADAS = [
  [958.9, -1438.9], [939.8, -1387.2],
  // Viviendas junto al intercambiador: la fila al oriente de la vía y dos casas sueltas.
  [1183.8, -1550.0], [1178.7, -1562.0], [1125.1, -1540.7], [1126.4, -1551.2], [1125.9, -1562.2], [1125.7, -1575.5],
  [1125.5, -1600.8], [1115.7, -1597.3], [1106.6, -1592.9], [1112.3, -1571.1],
  [1105.2, -1480.1], [1112.8, -1491.0], [1117.2, -1497.9], [1121.0, -1507.7], [1125.4, -1518.6], [1125.2, -1530.2],
];
const TOL = 6;

// Perímetro exterior del recinto: los dos polígonos de cancha, uno por celda.
const RECINTO = [[972.3, -1488.4], [1041.2, -1479.1], [1027.2, -1375.4], [958.3, -1384.7]];
const ALTO_MALLA = 2.4;
const PASO_POSTE = 3;
const ENTRADA = 4.2;
// Acceso en el lado oeste, frente a las graderías.
const ACCESO = [965.3, -1436.6];

// Eje del edificio largo, de sur a norte. El frente mira al este, hacia la cancha.
const GRADA_PRINCIPAL = { x: 958.9, z: -1438.9, ux: 0.1191, uz: -0.9929, largo: 74, frente: 2.6, filas: 8, altoFila: 0.46, profFila: 0.78 };
// Casita al sur del edificio largo. También mira a la cancha.
const GRADA_MENOR = { x: 939.8, z: -1387.2, ux: 0.1195, uz: -0.9928, largo: 10.2, frente: 2.0, filas: 4, altoFila: 0.42, profFila: 0.74 };

const C = {
  poste: new THREE.Color(0x3e474c),
  riel: new THREE.Color(0x5c666c),
  gradaHuella: new THREE.Color(0xe7e2d4),
  gradaFrente: new THREE.Color(0x6f6b64),
  gradaLado: new THREE.Color(0x9a968c),
  muro: new THREE.Color(0x8d8a82),
  baranda: new THREE.Color(0xf2f3f4),
  hilo: [0.42, 0.46, 0.48],
};

export function esCeldaZonaCancha(manifest, datos) {
  return manifest?.id === 'aguazul' && ((datos.cx === 3 && datos.cz === -6) || (datos.cx === 4 && (datos.cz === -6 || datos.cz === -7)));
}

export function edificioRetirado(anillo) {
  let x = 0, z = 0;
  for (const p of anillo) { x += p[0]; z += p[1]; }
  x /= anillo.length; z /= anillo.length;
  return RETIRADAS.some(([rx, rz]) => Math.hypot(x - rx, z - rz) < TOL);
}

let texturaMalla = null;
function obtenerTexturaMalla() {
  if (texturaMalla) return texturaMalla;
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 64, 64);
  g.strokeStyle = 'rgba(214,220,224,0.95)';
  g.lineWidth = 3;
  for (let k = -64; k <= 128; k += 16) {
    g.beginPath(); g.moveTo(k, 0); g.lineTo(k + 64, 64); g.stroke();
    g.beginPath(); g.moveTo(k, 64); g.lineTo(k + 64, 0); g.stroke();
  }
  texturaMalla = new THREE.CanvasTexture(c);
  texturaMalla.wrapS = texturaMalla.wrapT = THREE.RepeatWrapping;
  texturaMalla.anisotropy = 4;
  return texturaMalla;
}

export function crearMaterialMalla(calidad) {
  const opts = { vertexColors: true, side: THREE.DoubleSide, depthWrite: true };
  const m = calidad?.id === 'bajo' ? new THREE.MeshLambertMaterial(opts) : new THREE.MeshStandardMaterial({ ...opts, roughness: 0.48, metalness: 0.28 });
  m.userData.orden = 12;
  return m;
}

export function prepararMalla(mat) {
  if (mat.map || typeof document === 'undefined') return;
  mat.map = obtenerTexturaMalla();
  mat.needsUpdate = true;
}

class Geo {
  constructor() { this.p = []; this.n = []; this.c = []; this.uv = null; }
  tri(a, b, c, col) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz);
    if (l < 1e-8) return;
    nx /= l; ny /= l; nz /= l;
    for (const q of [a, b, c]) { this.p.push(q[0], q[1], q[2]); this.n.push(nx, ny, nz); this.c.push(col.r, col.g, col.b); }
  }
  cara(a, b, c, d, dir, col) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    if (nx * dir[0] + ny * dir[1] + nz * dir[2] < 0) { this.tri(a, c, b, col); this.tri(a, d, c, col); }
    else { this.tri(a, b, c, col); this.tri(a, c, d, col); }
  }
  caja(x0, y0, z0, x1, y1, z1, col) {
    this.cara([x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [0, 0, -1], col);
    this.cara([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], col);
    this.cara([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], col);
    this.cara([x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0], [1, 0, 0], col);
    this.cara([x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], [0, 1, 0], col);
  }
  prisma(cx, y0, cz, ux, uz, hl, y1, hd, col, frente = col, huella = col) {
    const ex = -uz, ez = ux;
    const p = (su, sd, y) => [cx + ux * su + ex * sd, y, cz + uz * su + ez * sd];
    const a = p(-hl, -hd, y0), b = p(hl, -hd, y0), c = p(hl, hd, y0), d = p(-hl, hd, y0);
    const A = p(-hl, -hd, y1), B = p(hl, -hd, y1), C2 = p(hl, hd, y1), D = p(-hl, hd, y1);
    this.cara(a, b, B, A, [-ex, 0, -ez], col);
    this.cara(d, c, C2, D, [ex, 0, ez], frente);
    this.cara(a, d, D, A, [-ux, 0, -uz], col);
    this.cara(b, c, C2, B, [ux, 0, uz], col);
    this.cara(A, B, C2, D, [0, 1, 0], huella);
  }
  geometria() {
    if (!this.p.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    if (this.c.length) g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    if (this.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.computeBoundingSphere();
    return g;
  }
}

/** Altura del cerramiento siguiendo el terreno, sin hundirse en la losa de la cancha. */
function cota(suelo, x, z) {
  return suelo(x, z);
}

function construirZona(suelo) {
  const postes = new Geo();
  const gradas = new Geo();
  const choques = [];
  const panos = [];
  const choque = (q) => choques.push(q);

  // Cerramiento: postes y paños de malla a lo largo del perímetro.
  const P = RECINTO;
  let largoTotal = 0;
  const lados = P.map((a, i) => {
    const b = P[(i + 1) % P.length];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const lado = { a, b, L, s0: largoTotal };
    largoTotal += L;
    return lado;
  });
  const enPerimetro = (s) => {
    s = ((s % largoTotal) + largoTotal) % largoTotal;
    const lado = lados.find((l) => s <= l.s0 + l.L) || lados[lados.length - 1];
    const t = (s - lado.s0) / lado.L;
    return [lado.a[0] + (lado.b[0] - lado.a[0]) * t, lado.a[1] + (lado.b[1] - lado.a[1]) * t];
  };
  // Abscisa del acceso.
  let sAcceso = 0, mejor = Infinity;
  for (let s = 0; s < largoTotal; s += 0.25) {
    const [x, z] = enPerimetro(s);
    const d = Math.hypot(x - ACCESO[0], z - ACCESO[1]);
    if (d < mejor) { mejor = d; sAcceso = s; }
  }
  const enAcceso = (s) => {
    const d = Math.abs(((s - sAcceso + largoTotal * 1.5) % largoTotal) - largoTotal / 2);
    return d < ENTRADA / 2;
  };
  const nPostes = Math.round(largoTotal / PASO_POSTE);
  const paso = largoTotal / nPostes;
  for (let i = 0; i < nPostes; i++) {
    const s0 = i * paso, s1 = (i + 1) * paso;
    const [x0, z0] = enPerimetro(s0);
    const y0 = cota(suelo, x0, z0);
    postes.caja(x0 - 0.11, y0 - 0.3, z0 - 0.11, x0 + 0.11, y0 + ALTO_MALLA + 0.12, z0 + 0.11, C.poste);
    choque({ clave: 'posteMalla', x: x0, z: z0, r: 0.14, y: y0, y0: y0 - 1, y1: y0 + ALTO_MALLA });
    if (enAcceso((s0 + s1) / 2)) continue;
    const [x1, z1] = enPerimetro(s1);
    const y1 = cota(suelo, x1, z1);
    // Travesaño superior y riel medio, para que el paño se lea a distancia.
    const L = Math.hypot(x1 - x0, z1 - z0) || 1;
    const nx = -(z1 - z0) / L * 0.045, nz = (x1 - x0) / L * 0.045;
    for (const [yb, yt] of [[ALTO_MALLA, ALTO_MALLA + 0.08], [ALTO_MALLA * 0.48, ALTO_MALLA * 0.48 + 0.05]]) {
      postes.cara([x0 + nx, y0 + yb, z0 + nz], [x1 + nx, y1 + yb, z1 + nz], [x1 + nx, y1 + yt, z1 + nz], [x0 + nx, y0 + yt, z0 + nz], [nx, 0, nz], C.riel);
      postes.cara([x0 - nx, y0 + yb, z0 - nz], [x1 - nx, y1 + yb, z1 - nz], [x1 - nx, y1 + yt, z1 - nz], [x0 - nx, y0 + yt, z0 - nz], [-nx, 0, -nz], C.riel);
    }
    panos.push({ x0, z0, y0, x1, z1, y1 });
    choque({ clave: 'malla', x: (x0 + x1) / 2, z: (z0 + z1) / 2, hx: L / 2, hz: 0.08, yaw: Math.atan2(-(z1 - z0), x1 - x0), y: Math.min(y0, y1), y0: Math.min(y0, y1) - 1, y1: Math.max(y0, y1) + ALTO_MALLA });
  }
  // Postes altos del acceso.
  for (const s of [sAcceso - ENTRADA / 2, sAcceso + ENTRADA / 2]) {
    const [x, z] = enPerimetro(s);
    const y = cota(suelo, x, z);
    postes.caja(x - 0.14, y - 0.3, z - 0.14, x + 0.14, y + ALTO_MALLA + 0.45, z + 0.14, C.poste);
  }

  // Malla eslabonada: dos familias de diagonales finas, visibles a cualquier distancia.
  const geoMalla = new THREE.BufferGeometry();
  {
    const pos = [], nor = [];
    const paso = 0.34, w = 0.028;
    for (const q of panos) {
      const dx = q.x1 - q.x0, dz = q.z1 - q.z0, L = Math.hypot(dx, dz) || 1;
      const ux = dx / L, uz = dz / L;
      const H = ALTO_MALLA;
      const base = (u) => q.y0 + (q.y1 - q.y0) * (u / L);
      for (const dir of [1, -1]) {
        // Diagonal en coordenadas del paño (u, v): v = dir * (u - b).
        const largo = Math.hypot(1, 1);
        for (let b = -H - paso; b <= L + paso; b += paso) {
          let u0 = Math.max(0, dir > 0 ? b : b - H);
          let u1 = Math.min(L, dir > 0 ? b + H : b);
          if (u1 - u0 < 0.05) continue;
          const v = (u) => (dir > 0 ? u - b : b - u);
          // perpendicular a la diagonal, en el plano del paño
          const pu = -dir / largo, pv = 1 / largo;
          const P = (u, o) => [q.x0 + ux * (u + pu * o), base(u) + v(u) + pv * o, q.z0 + uz * (u + pu * o)];
          const A = P(u0, -w), B = P(u1, -w), Cq = P(u1, w), D = P(u0, w);
          for (const t of [A, B, Cq, A, Cq, D]) { pos.push(...t); nor.push(-uz, 0, ux); }
        }
      }
    }
    geoMalla.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geoMalla.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    const col = new Float32Array(pos.length);
    for (let i = 0; i < col.length; i += 3) { col[i] = C.hilo[0]; col[i + 1] = C.hilo[1]; col[i + 2] = C.hilo[2]; }
    geoMalla.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geoMalla.computeBoundingSphere();
  }

  // Graderías orientadas: el frente queda hacia la cancha y las filas suben al oeste.
  const ponerGrada = (G, conMuros) => {
    const ux = G.ux, uz = G.uz, ex = -uz, ez = ux;
    const yaw = Math.atan2(-uz, ux);
    const yBase = suelo(G.x, G.z) - 0.35;
    const hl = G.largo / 2;
    for (let i = 0; i < G.filas; i++) {
      const d = G.frente - (i + 0.5) * G.profFila;
      const cx = G.x + ex * d, cz = G.z + ez * d;
      const yTop = yBase + 0.55 + i * G.altoFila;
      gradas.prisma(cx, yBase, cz, ux, uz, hl, yTop, G.profFila / 2, C.gradaLado, C.gradaFrente, C.gradaHuella);
      choque({ clave: 'graderia', x: cx, z: cz, hx: hl, hz: G.profFila / 2, yaw, y: yBase, y0: yBase - 0.4, y1: yTop + 0.25 });
    }
    const alto = 0.55 + (G.filas - 1) * G.altoFila;
    const dFondo = G.frente - G.filas * G.profFila;
    if (conMuros) {
      for (const s of [-1, 1]) {
        const cx = G.x + ux * s * (hl + 0.18) + ex * (G.frente + dFondo) / 2;
        const cz = G.z + uz * s * (hl + 0.18) + ez * (G.frente + dFondo) / 2;
        gradas.prisma(cx, yBase, cz, ux, uz, 0.18, yBase + alto + 0.85, (G.frente - dFondo) / 2 + 0.15, C.muro);
      }
      const cx = G.x + ex * (dFondo - 0.16), cz = G.z + ez * (dFondo - 0.16);
      gradas.prisma(cx, yBase, cz, ux, uz, hl + 0.36, yBase + alto + 0.95, 0.16, C.muro);
    }
    for (const [d, y] of [[G.frente + 0.08, yBase + 0.55], [dFondo - 0.08, yBase + alto]]) {
      for (let s = -hl; s <= hl + 0.01; s += 3.6) {
        const cx = G.x + ux * s + ex * d, cz = G.z + uz * s + ez * d;
        gradas.caja(cx - 0.03, y, cz - 0.03, cx + 0.03, y + 0.95, cz + 0.03, C.baranda);
      }
    }
  };
  ponerGrada(GRADA_PRINCIPAL, true);
  ponerGrada(GRADA_MENOR, false);

  // Ninguna pieza invade el skate park.
  for (const q of choques) {
    if (dentroDeSkatepark(q.x, q.z, 1)) throw new Error('zona cancha invade el skate park');
  }

  return {
    postes: postes.geometria(),
    gradas: gradas.geometria(),
    malla: panos.length ? geoMalla : null, triangulosMalla: geoMalla.attributes.position.count / 3,
    choques,
    largoMalla: largoTotal,
    acceso: enPerimetro(sAcceso),
  };
}

let memoria = null;
let claveMemoria = '';
export function obtenerZonaCancha(suelo) {
  const clave = suelo(RECINTO[0][0], RECINTO[0][1]).toFixed(2);
  if (!memoria || clave !== claveMemoria) {
    memoria = construirZona(suelo);
    claveMemoria = clave;
  }
  return memoria;
}

export const ZONA_CANCHA = { recinto: RECINTO, acceso: ACCESO, grada: GRADA_PRINCIPAL, gradaMenor: GRADA_MENOR, alto: ALTO_MALLA };
