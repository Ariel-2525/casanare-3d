import * as THREE from 'three';
import { puntoEnAnillo } from './proyeccion.js';
import { crearMaterialMalla } from './zonaCancha.js';

/**
 * Cruce de Calle 15 con Carrera 18, Colegio Camilo Torres y su cancha cubierta.
 * Orientación fijada con la cartografía y el satélite:
 * oriente el edificio institucional, sur la droguería, norte la bodega con mural
 * y occidente la casa blanca. El colegio y la cancha quedan detrás de la esquina norte.
 */

export const CRUCE_CALLE15 = {
  id: 'cruce-calle15-camilo-torres',
  ciudad: 'aguazul',
  nombre: 'Cruce Calle 15 con Carrera 18',
  lat: 5.174497,
  lon: -72.547657,
  x: 355.1,
  z: -416.0,
  radioCarga: 450,
  celdas: ['1_-2', '1_-1', '0_-2', '2_-2', '1_-3', '2_-3', '0_-3', '1_-4'],
};

export const ESQUINAS = {
  oriente: { id: 'institucional', x: 376.2, z: -419.4 },
  sur: { id: 'drogueria', x: 356.4, z: -398.4 },
  norte: { id: 'bodega', x: 356.8, z: -433.6 },
  occidente: { id: 'casa', x: 337.6, z: -415.2 },
};

const MANZANA = {
  occidente: [[350.1, -416.6], [301.0, -469.3], [255.0, -424.7], [255.0, -382.6], [282.7, -351.6]],
  sur: [[410.3, -352.0], [355.3, -411.0], [287.8, -345.9], [342.0, -283.5]],
  norte: [[305.6, -473.9], [354.8, -421.0], [422.7, -484.4], [441.3, -499.1], [441.3, -513.0], [342.9, -513.0]],
  oriente: [[476.3, -419.4], [425.5, -476.6], [360.0, -415.4], [414.8, -356.5]],
};

// Polígono exacto de la cancha cubierta en la cartografía (1_-2.json.gz), alineado sin desfase.
export const CANCHA_CUBIERTA = [[387.7, -468.1], [366.5, -490.4], [335.1, -460.5], [356.3, -438.2]];

// Perímetro de la manzana del colegio, metido respecto de vías y andenes.
// Calle 15, Carrera 19, Calle 16, Carrera 21, Calle 18 y Carrera 18.
export const CERCA_COLEGIO = [
  [355.6, -430.8],
  [315.5, -473.8],
  [371.0, -531.9],
  [375.7, -555.2],
  [324.2, -605.5],
  [269.9, -663.4],
  [416.1, -808.2],
  [464.5, -748.9],
  [513.4, -685.1],
  [572.1, -609.6],
  [497.3, -552.1],
  [418.4, -489.6],
];

// Óvalo de la cancha de fútbol, según el parque del colegio.
export const CANCHA_FUTBOL = [
  [432.2, -699.0], [420.7, -693.9], [408.0, -684.8], [397.2, -671.5], [394.2, -663.8],
  [394.2, -649.1], [397.4, -634.2], [418.0, -611.2], [440.9, -583.1], [459.1, -565.7],
  [476.1, -557.4], [497.9, -564.9], [514.1, -577.2], [521.7, -592.2], [522.8, -606.8],
  [515.3, -625.8], [497.9, -648.0], [474.6, -676.1], [457.5, -696.7], [444.6, -699.2],
];

export const ENTRADA_COLEGIO = {
  x: (CERCA_COLEGIO[0][0] + CERCA_COLEGIO[1][0]) / 2,
  z: (CERCA_COLEGIO[0][1] + CERCA_COLEGIO[1][1]) / 2,
};

const RETIRADOS = [
  [391.3, -420.6],
  [394.1, -397.1],
  [352.1, -398.4],
  [345.6, -391.6],
  [358.2, -389.4],
  [365.9, -381.5],
  [329.9, -412.8],
  [315.6, -419.6],
];

const CL_NW = [-0.6816, -0.7317];
const CR_NE = [0.7205, -0.6934];

const C = {
  blanco: 0xf4f3ee,
  azul: 0x1b6fbe,
  azulOsc: 0x134e86,
  persiana: 0x9aa3a8,
  gris: 0xb4b0a6,
  ocre: 0xc49a62,
  naranja: 0xe07820,
  teja: 0x3a322c,
  zocalo: 0x3a342f,
  muro: 0xf3f2ec,
  cubierta: 0xe4ebef,
  cubiertaBaja: 0xc5ced4,
  metal: 0xc5ced3,
  metalOsc: 0x5f6a70,
  amarillo: 0xf0c42a,
  negro: 0x1a1c1e,
  rojoAnden: 0xa33a2c,
  rojoAnden2: 0x8a2e24,
  rojoAnden3: 0xb24a38,
  juntaAnden: 0x5a241c,
  sardinel: 0xe6dfd2,
  verde: 0x2f6b32,
  verdeClaro: 0x3f7d3c,
  tronco: 0x5a3d24,
  vidrio: 0x2a4250,
  persianaOsc: 0x5c656b,
  muralCielo: 0x4aa3d8,
  muralCielo2: 0xf0b24a,
  muralSol: 0xf2d24a,
  muralMonte: 0x2f6a4a,
  muralMonte2: 0x3d6fb5,
  muralLlano: 0x6aa344,
  muralFigura: 0x2a2420,
  muralAcento: 0xd4533a,
  plaza: 0xa33a2c,
  plaza2: 0x8a2e24,
  plazaJunta: 0x5a241c,
  zocaloCerca: 0x8d8880,
  placa: 0xf7f7f4,
  puerta: 0x4a3428,
};

class Acum {
  constructor() {
    this.p = [];
    this.n = [];
    this.c = [];
  }
  tri(a, b, c, col) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l; ny /= l; nz /= l;
    const color = new THREE.Color(col);
    for (const q of [a, b, c]) {
      this.p.push(q[0], q[1], q[2]);
      this.n.push(nx, ny, nz);
      this.c.push(color.r, color.g, color.b);
    }
  }
  quad(a, b, c, d, col) {
    this.tri(a, b, c, col);
    this.tri(a, c, d, col);
  }
  caja(cx, cy, cz, hx, hy, hz, yaw, col) {
    const co = Math.cos(yaw), si = Math.sin(yaw);
    const p = (x, y, z) => [cx + x * co + z * si, cy + y, cz - x * si + z * co];
    const v = [
      p(-hx, -hy, -hz), p(hx, -hy, -hz), p(hx, -hy, hz), p(-hx, -hy, hz),
      p(-hx, hy, -hz), p(hx, hy, -hz), p(hx, hy, hz), p(-hx, hy, hz),
    ];
    this.quad(v[4], v[7], v[6], v[5], col);
    this.quad(v[0], v[1], v[2], v[3], col);
    this.quad(v[0], v[4], v[5], v[1], col);
    this.quad(v[1], v[5], v[6], v[2], col);
    this.quad(v[2], v[6], v[7], v[3], col);
    this.quad(v[3], v[7], v[4], v[0], col);
  }
  losa(cx, cy, cz, hx, hz, yaw, col) {
    const co = Math.cos(yaw), si = Math.sin(yaw);
    const p = (x, z) => [cx + x * co + z * si, cy, cz - x * si + z * co];
    this.quad(p(-hx, -hz), p(-hx, hz), p(hx, hz), p(hx, -hz), col);
  }
  esfera(cx, cy, cz, rx, ry, rz, col, segs = 6, anillos = 3) {
    const punto = (i, j) => {
      const v = (j / anillos) * Math.PI;
      const u = (i / segs) * Math.PI * 2;
      return [
        cx + Math.sin(v) * Math.cos(u) * rx,
        cy + Math.cos(v) * ry,
        cz + Math.sin(v) * Math.sin(u) * rz,
      ];
    };
    for (let j = 0; j < anillos; j++) {
      for (let i = 0; i < segs; i++) {
        const a = punto(i, j), b = punto(i + 1, j), c = punto(i + 1, j + 1), d = punto(i, j + 1);
        if (j === 0) this.tri(a, c, d, col);
        else if (j === anillos - 1) this.tri(a, b, c, col);
        else this.quad(a, b, c, d, col);
      }
    }
  }
  esferaSuave(cx, cy, cz, rx, ry, rz, col, segs = 14, anillos = 8) {
    const color = new THREE.Color(col);
    const punto = (i, j) => {
      const v = (j / anillos) * Math.PI;
      const u = (i / segs) * Math.PI * 2;
      const sx = Math.sin(v) * Math.cos(u);
      const sy = Math.cos(v);
      const sz = Math.sin(v) * Math.sin(u);
      let nx = sx / rx, ny = sy / ry, nz = sz / rz;
      const l = Math.hypot(nx, ny, nz) || 1;
      return {
        p: [cx + sx * rx, cy + sy * ry, cz + sz * rz],
        n: [nx / l, ny / l, nz / l],
      };
    };
    const empujar = (q) => {
      this.p.push(q.p[0], q.p[1], q.p[2]);
      this.n.push(q.n[0], q.n[1], q.n[2]);
      this.c.push(color.r, color.g, color.b);
    };
    const tri = (a, b, c) => { empujar(a); empujar(b); empujar(c); };
    for (let j = 0; j < anillos; j++) {
      for (let i = 0; i < segs; i++) {
        const a = punto(i, j), b = punto(i + 1, j), c = punto(i + 1, j + 1), d = punto(i, j + 1);
        if (j === 0) tri(a, c, d);
        else if (j === anillos - 1) tri(a, b, c);
        else { tri(a, b, c); tri(a, c, d); }
      }
    }
  }
  cilindro(cx, cy, cz, radio, alto, col, lados = 8) {
    const y0 = cy - alto / 2, y1 = cy + alto / 2;
    for (let i = 0; i < lados; i++) {
      const a0 = (i / lados) * Math.PI * 2;
      const a1 = ((i + 1) / lados) * Math.PI * 2;
      const x0 = cx + Math.cos(a0) * radio, z0 = cz + Math.sin(a0) * radio;
      const x1 = cx + Math.cos(a1) * radio, z1 = cz + Math.sin(a1) * radio;
      this.quad([x0, y0, z0], [x0, y1, z0], [x1, y1, z1], [x1, y0, z1], col);
      this.tri([cx, y1, cz], [x1, y1, z1], [x0, y1, z0], col);
      this.tri([cx, y0, cz], [x0, y0, z0], [x1, y0, z1], col);
    }
  }
  geometria() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.computeBoundingSphere();
    return g;
  }
}

function yawDe(ux, uz) {
  return Math.atan2(-uz, ux);
}

function centroide(anillo) {
  let x = 0, z = 0;
  for (const p of anillo) { x += p[0]; z += p[1]; }
  return [x / anillo.length, z / anillo.length];
}

function local(x, z, yaw, lx, lz) {
  const co = Math.cos(yaw), si = Math.sin(yaw);
  return [x + lx * co + lz * si, z - lx * si + lz * co];
}

export function enManzanaCruce(x, z) {
  return Object.values(MANZANA).some((anillo) => puntoEnAnillo(x, z, anillo));
}

export function edificioEnCruce(anillo) {
  if (!anillo?.length) return false;
  const [x, z] = centroide(anillo);
  return RETIRADOS.some(([rx, rz]) => Math.hypot(x - rx, z - rz) < 8.2);
}

function cercaDeCerca(x, z, metros) {
  const P = CERCA_COLEGIO;
  for (let i = 0; i < P.length; i++) {
    const a = P[i], b = P[(i + 1) % P.length];
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const l2 = dx * dx + dz * dz;
    const t = l2 > 0 ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2)) : 0;
    if (Math.hypot(x - (a[0] + t * dx), z - (a[1] + t * dz)) < metros) return true;
  }
  return false;
}

export function ocupaCruce(x, z) {
  if (Math.hypot(x - CRUCE_CALLE15.x, z - CRUCE_CALLE15.z) < 42) return true;
  return cercaDeCerca(x, z, 2.4) || puntoEnAnillo(x, z, CANCHA_CUBIERTA) || puntoEnAnillo(x, z, CANCHA_FUTBOL);
}

export function ocupaInteriorCruce(x, z) {
  return ocupaCruce(x, z);
}

export function nombreEtiqueta(texto) {
  return texto === 'Cancha Cuerta' ? 'Cancha Cubierta' : texto;
}

function sueloEn(suelo, x, z) {
  return suelo(x, z);
}

function edificioCaja(acc, choques, suelo, x, z, hx, hz, alto, yaw, color, clave) {
  const y = sueloEn(suelo, x, z);
  acc.caja(x, y + alto / 2, z, hx, alto / 2, hz, yaw, color);
  choques.push({ clave, x, z, hx, hz, yaw, y, y0: y - 0.4, y1: y + alto + 0.4 });
  return y;
}

function placa(acc, x, y, z, yaw, lx, ly, lz, hx, hy, hz, col) {
  const [px, pz] = local(x, z, yaw, lx, lz);
  acc.caja(px, y + ly, pz, hx, hy, hz, yaw, col);
}

function techoDosAguas(acc, x, y, z, hx, hz, yaw, alto, col) {
  const co = Math.cos(yaw), si = Math.sin(yaw);
  const p = (lx, ly, lz) => [x + lx * co + lz * si, y + ly, z - lx * si + lz * co];
  const a = p(-hx, 0, -hz), b = p(hx, 0, -hz), c = p(hx, 0, hz), d = p(-hx, 0, hz);
  const r0 = p(-hx, alto, 0), r1 = p(hx, alto, 0);
  acc.quad(a, b, r1, r0, col);
  acc.quad(d, r0, r1, c, col);
  acc.tri(a, r0, d, col);
  acc.tri(b, c, r1, col);
}

function campoAdoquin(acc, x, y, z, yaw, largo, ancho, tono = 'rojo') {
  const base = tono === 'gris' ? 0x8d8680 : C.rojoAnden;
  const junta = tono === 'gris' ? 0x5c5852 : C.juntaAnden;
  const tono2 = tono === 'gris' ? 0x7a746e : C.rojoAnden2;
  const tono3 = tono === 'gris' ? 0x9a948c : C.rojoAnden3;
  acc.caja(x, y - 0.03, z, largo, 0.04, ancho, yaw, junta);
  acc.losa(x, y + 0.012, z, largo - 0.05, ancho - 0.05, yaw, base);
  const pasoL = 1.05;
  const pasoA = 0.72;
  const nx = Math.max(1, Math.round((largo * 2) / pasoL));
  const nz = Math.max(1, Math.round((ancho * 2) / pasoA));
  for (let i = 0; i <= nx; i++) {
    const lx = -largo + 0.08 + i * ((largo * 2 - 0.16) / nx);
    const [jx, jz] = local(x, z, yaw, lx, 0);
    acc.losa(jx, y + 0.018, jz, 0.022, ancho - 0.08, yaw, junta);
  }
  for (let j = 0; j <= nz; j++) {
    const lz = -ancho + 0.06 + j * ((ancho * 2 - 0.12) / nz);
    const [jx, jz] = local(x, z, yaw, 0, lz);
    acc.losa(jx, y + 0.018, jz, largo - 0.08, 0.02, yaw, junta);
  }
  for (let i = 0; i < nx; i += 3) {
    const lx = -largo + 0.28 + i * ((largo * 2 - 0.16) / nx);
    const [px, pz] = local(x, z, yaw, lx, ((i / 3) & 1) ? 0.22 : -0.18);
    acc.losa(px, y + 0.02, pz, 0.16, 0.11, yaw, (i & 1) ? tono2 : tono3);
  }
}

function andenFranja(acc, suelo, x, z, yaw, largo, ancho, nxCalle, nzCalle) {
  const co = Math.cos(yaw), si = Math.sin(yaw);
  const y = Math.max(
    sueloEn(suelo, x, z),
    sueloEn(suelo, x + co * largo * 0.65, z - si * largo * 0.65),
    sueloEn(suelo, x - co * largo * 0.65, z + si * largo * 0.65),
  ) + 0.30;
  // Base asentada sobre la acera real (sin flotar) + adoquín rojo exclusivo del edificio institucional
  acc.caja(x, y - 0.14, z, largo, 0.14, ancho, yaw, C.juntaAnden);
  campoAdoquin(acc, x, y, z, yaw, largo, ancho);
  if (nxCalle !== undefined && nzCalle !== undefined) {
    acc.caja(
      x + nxCalle * (ancho + 0.06),
      y - 0.04,
      z + nzCalle * (ancho + 0.06),
      largo - 0.06, 0.12, 0.14, yaw, C.sardinel,
    );
  }
}

function semaforo(acc, choques, suelo, x, z, yaw) {
  const y = sueloEn(suelo, x, z);
  acc.cilindro(x, y + 2.4, z, 0.09, 4.8, C.negro, 6);
  const co = Math.cos(yaw), si = Math.sin(yaw);
  const bx = x + co * 2.4, bz = z - si * 2.4;
  acc.caja(x + co * 1.2, y + 4.62, z - si * 1.2, 1.25, 0.07, 0.07, yaw, C.amarillo);
  acc.caja(bx, y + 4.28, bz, 0.18, 0.48, 0.18, yaw, C.negro);
  acc.caja(bx, y + 4.58, bz, 0.08, 0.08, 0.2, yaw, 0xd23b32);
  acc.caja(bx, y + 4.28, bz, 0.08, 0.08, 0.2, yaw, 0xe0b03a);
  acc.caja(bx, y + 3.98, bz, 0.08, 0.08, 0.2, yaw, 0x3d9a4a);
  choques.push({ clave: 'semaforo', x, z, r: 0.16, y, y0: y - 0.2, y1: y + 4.8 });
}

function posteSolar(acc, choques, suelo, x, z) {
  const y = sueloEn(suelo, x, z);
  const bandas = [C.negro, C.amarillo, C.negro, C.amarillo, C.negro, C.amarillo, C.negro];
  for (let i = 0; i < bandas.length; i++) {
    acc.cilindro(x, y + 0.16 + i * 0.22, z, 0.32, 0.22, bandas[i], 8);
  }
  acc.cilindro(x, y + 3.85, z, 0.1, 4.6, C.amarillo, 6);
  acc.caja(x, y + 6.18, z, 0.9, 0.05, 0.54, 0.35, 0x1a2744);
  acc.caja(x + 0.08, y + 6.06, z, 0.1, 0.08, 0.1, 0.35, C.negro);
  acc.caja(x + 0.62, y + 5.74, z + 0.04, 0.46, 0.07, 0.18, 0.35, C.amarillo);
  acc.caja(x + 0.98, y + 5.6, z + 0.04, 0.18, 0.06, 0.13, 0.35, 0xf7f1d2);
  choques.push({ clave: 'posteSolar', x, z, r: 0.32, y, y0: y - 0.2, y1: y + 6.2 });
}

function arbolPodado(acc, suelo, x, z, detalle = 0) {
  const y = sueloEn(suelo, x, z);
  const segs = detalle ? 8 : 6;
  const anillos = detalle ? 4 : 3;
  const copa = detalle ? acc.esferaSuave.bind(acc) : acc.esfera.bind(acc);
  acc.cilindro(x, y + 1.35, z, 0.13, 2.7, C.tronco, detalle ? 7 : 6);
  acc.cilindro(x + 0.24, y + 2.35, z - 0.12, 0.06, 1.0, C.tronco, 5);
  acc.cilindro(x - 0.22, y + 2.38, z + 0.14, 0.06, 0.95, C.tronco, 5);
  // Copa ancha tipo almendro/mango podado en sombrilla (como en Calle 15 frente al colegio).
  const esc = detalle ? 1.48 : 1.05;
  copa(x, y + 3.05, z, 1.35 * esc, 0.72 * esc, 1.32 * esc, 0x266c2b, segs, anillos);
  copa(x + 0.68 * esc, y + 2.95, z - 0.28 * esc, 0.84 * esc, 0.50 * esc, 0.82 * esc, 0x358234, segs, anillos);
  copa(x - 0.66 * esc, y + 2.98, z + 0.32 * esc, 0.82 * esc, 0.48 * esc, 0.78 * esc, 0x1f5c25, segs, anillos);
  copa(x + 0.08, y + 3.46, z + 0.06, 0.76 * esc, 0.38 * esc, 0.72 * esc, 0x45943c, segs, anillos);
}

function muralBodega(acc, x, y, z, yaw, lado = 1) {
  const frente = 3.96 * lado;
  const disco = (lx, ly, radio, col, n = 10) => {
    const [sx, sz] = local(x, z, yaw, lx * lado, frente);
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * Math.PI * 2;
      const a1 = ((i + 1) / n) * Math.PI * 2;
      const p = (a) => [
        sx + Math.cos(yaw) * Math.cos(a) * radio,
        y + ly + Math.sin(a) * radio,
        sz - Math.sin(yaw) * Math.cos(a) * radio,
      ];
      acc.tri([sx, y + ly, sz], p(a0), p(a1), col);
      acc.tri([sx, y + ly, sz], p(a1), p(a0), col);
    }
  };
  const cielo = [0x2f78c4, 0x3f8fd0, 0x5aa4d8, 0x86bddc, 0xd7b15a, 0xf0c46a];
  for (let i = 0; i < cielo.length; i++) {
    placa(acc, x, y, z, yaw, 0, 1.28 + i * 0.52, 3.78 * lado, 6.85, 0.27, 0.02, cielo[i]);
  }
  disco(-4.55, 3.55, 1.05, 0xf4c43a, 12);
  disco(-4.55, 3.55, 0.62, 0xffe27a, 10);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    disco(-4.55 + Math.cos(a) * 1.28, 3.55 + Math.sin(a) * 1.28, 0.16, 0xffe08a, 5);
  }
  disco(-2.6, 3.85, 0.42, 0xf7f1dc, 8);
  disco(-2.15, 3.95, 0.32, 0xfff8ea, 7);
  disco(2.8, 3.7, 0.5, 0xf4ead2, 8);
  disco(3.25, 3.82, 0.34, 0xfff6e4, 7);
  const pico = (lx, base, alto, ancho, col) => {
    const u = lx * lado;
    const [ax, az] = local(x, z, yaw, u - ancho * lado, frente);
    const [bx, bz] = local(x, z, yaw, u + ancho * lado, frente);
    const [cx, cz] = local(x, z, yaw, u, frente);
    acc.tri([ax, y + base, az], [bx, y + base, bz], [cx, y + base + alto, cz], col);
    acc.tri([bx, y + base, bz], [ax, y + base, az], [cx, y + base + alto, cz], col);
  };
  pico(-3.4, 1.18, 1.55, 2.1, 0x2a5f9a);
  pico(-1.1, 1.18, 2.15, 2.4, 0x2f7a48);
  pico(1.5, 1.18, 1.85, 2.2, 0x3d6fb5);
  pico(3.8, 1.18, 1.45, 1.7, 0xc45a32);
  pico(5.6, 1.18, 1.05, 1.2, 0x3f7a52);
  pico(-5.6, 1.18, 1.2, 1.3, 0x245a86);
  placa(acc, x, y, z, yaw, 0, 0.72, 3.78 * lado, 6.85, 0.42, 0.02, 0x4f8f38);
  placa(acc, x, y, z, yaw, 0, 1.08, 3.78 * lado, 6.85, 0.1, 0.02, 0x3a7030);
  const figura = (lx, ly, camisa, sombrero) => {
    disco(lx, ly + 0.52, 0.13, 0xc48a62, 7);
    disco(lx, ly + 0.68, 0.22, sombrero, 8);
    placa(acc, x, y, z, yaw, lx * lado, ly + 0.08, frente, 0.16, 0.34, 0.02, camisa);
    placa(acc, x, y, z, yaw, (lx - 0.26) * lado, ly + 0.1, frente, 0.07, 0.22, 0.02, camisa);
    placa(acc, x, y, z, yaw, (lx + 0.26) * lado, ly + 0.1, frente, 0.07, 0.22, 0.02, camisa);
    placa(acc, x, y, z, yaw, (lx - 0.08) * lado, ly - 0.38, frente, 0.05, 0.16, 0.02, 0x2a2420);
    placa(acc, x, y, z, yaw, (lx + 0.08) * lado, ly - 0.38, frente, 0.05, 0.16, 0.02, 0x2a2420);
  };
  figura(-0.2, 1.58, 0xd4533a, 0xe8c14a);
  figura(0.9, 1.52, 0x2f6aa8, 0xf0c42a);
  figura(2.15, 1.48, 0x3f7a32, 0xd4533a);
  disco(-2.15, 1.26, 0.32, 0x1a1c1e, 8);
  disco(-1.15, 1.26, 0.32, 0x1a1c1e, 8);
  disco(-2.15, 1.26, 0.12, 0xd5dde2, 6);
  disco(-1.15, 1.26, 0.12, 0xd5dde2, 6);
  const [bx, bz] = local(x, z, yaw, -1.65 * lado, frente);
  acc.caja(bx, y + 1.48, bz, 0.46, 0.028, 0.018, yaw, 0xd4533a);
  acc.caja(bx + 0.28 * lado, y + 1.66, bz, 0.028, 0.16, 0.018, yaw, 0x2a2420);
  figura(-1.65, 1.82, 0xe07820, 0xf0c42a);
  disco(5.35, 1.7, 0.42, 0x2f8f6a, 8);
  disco(5.35, 2.28, 0.16, 0xc48a62, 7);
  disco(5.35, 2.5, 0.24, 0xf0c42a, 8);
}

function persiana(acc, x, y, z, yaw, lx, ly, lz, hx = 2.15, hy = 1.22) {
  placa(acc, x, y, z, yaw, lx, ly, lz, hx + 0.12, hy + 0.1, 0.04, C.azul);
  placa(acc, x, y, z, yaw, lx, ly, lz, hx, hy, 0.055, C.persiana);
  const fuera = Math.sign(lz || 1) * 0.04;
  for (let i = -3; i <= 3; i++) {
    placa(acc, x, y, z, yaw, lx, ly + i * 0.28, lz + fuera, hx - 0.08, 0.04, 0.02, C.persianaOsc);
  }
}

function persianaLado(acc, x, y, z, yaw, lx, ly, lz) {
  placa(acc, x, y, z, yaw, lx, ly, lz, 0.04, 1.28, 1.85, C.azul);
  placa(acc, x, y, z, yaw, lx, ly, lz, 0.055, 1.18, 1.72, C.persiana);
  const fuera = Math.sign(lx || 1) * 0.04;
  for (let i = -3; i <= 3; i++) {
    placa(acc, x, y, z, yaw, lx + fuera, ly + i * 0.28, lz, 0.02, 0.04, 1.62, C.persianaOsc);
  }
}

function senalNomenclatura(acc, suelo, x, z) {
  const y = sueloEn(suelo, x, z);
  acc.cilindro(x, y + 1.55, z, 0.05, 3.1, C.metalOsc, 6);
  acc.caja(x, y + 2.92, z, 0.78, 0.17, 0.04, yawDe(CL_NW[0], CL_NW[1]), C.placa);
  acc.caja(x, y + 2.52, z, 0.78, 0.17, 0.04, yawDe(CR_NE[0], CR_NE[1]), 0x1f6b3a);
}

function empujarMalla(mallaPos, mallaNor, mallaCol, mallaUv, a, b, c, nx, nz, u0, v0, u1, v1, u2, v2) {
  const tri = [[a, u0, v0], [b, u1, v1], [c, u2, v2]];
  for (const [q, u, v] of tri) {
    mallaPos.push(q[0], q[1], q[2]);
    mallaNor.push(nx, 0, nz);
    mallaCol.push(1, 1, 1);
    mallaUv.push(u, v);
  }
}

const _cajaCerca = new THREE.Object3D();
const _colorCerca = new THREE.Color();

function empujarCajaCerca(matrices, colores, x, y, z, yaw, sx, sy, sz, col) {
  _cajaCerca.position.set(x, y, z);
  _cajaCerca.rotation.set(0, yaw, 0);
  _cajaCerca.scale.set(sx, sy, sz);
  _cajaCerca.updateMatrix();
  matrices.push(..._cajaCerca.matrix.elements);
  _colorCerca.set(col);
  colores.push(_colorCerca.r, _colorCerca.g, _colorCerca.b);
}

function construirCerca(mallaPos, mallaNor, mallaCol, mallaUv, choques, suelo) {
  const P = CERCA_COLEGIO;
  const alto = 2.85;
  const acceso = ENTRADA_COLEGIO;
  const matrices = [];
  const colores = [];
  let postes = 0;
  for (let i = 0; i < P.length; i++) {
    // El frente de la Calle 15 (tramo 0) lleva el muro real de ladrillo + paneles blancos/verdes y portón.
    if (i === 0) continue;
    const a = P[i], b = P[(i + 1) % P.length];
    const Lado = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const n = Math.max(1, Math.round(Lado / 3.4));
    for (let k = 0; k < n; k++) {
      const t0 = k / n, t1 = (k + 1) / n;
      const x0 = a[0] + (b[0] - a[0]) * t0, z0 = a[1] + (b[1] - a[1]) * t0;
      const x1 = a[0] + (b[0] - a[0]) * t1, z1 = a[1] + (b[1] - a[1]) * t1;
      const y0 = sueloEn(suelo, x0, z0);
      empujarCajaCerca(matrices, colores, x0, y0 + alto / 2, z0, 0, 0.22, alto, 0.22, 0x1c2226);
      choques.push({ clave: 'posteMalla', x: x0, z: z0, r: 0.16, y: y0, y0: y0 - 0.3, y1: y0 + alto });
      postes++;
      const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
      if (Math.hypot(mx - acceso.x, mz - acceso.z) < 4.6) continue;
      const y1 = sueloEn(suelo, x1, z1);
      const dx = x1 - x0, dz = z1 - z0, len = Math.hypot(dx, dz) || 1;
      const yaw = Math.atan2(-dz, dx);
      const yMin = Math.min(y0, y1);
      // Poste, zócalo y riel en un solo lote instanciado: el perímetro se lee desde el aire.
      empujarCajaCerca(matrices, colores, mx, yMin + 0.18, mz, yaw, len, 0.36, 0.22, 0x2a3134);
      empujarCajaCerca(matrices, colores, mx, (y0 + y1) / 2 + alto, mz, yaw, len, 0.16, 0.18, 0x8d979c);
      choques.push({ clave: 'malla', x: mx, z: mz, hx: len / 2, hz: 0.1, yaw, y: yMin, y0: yMin - 0.3, y1: Math.max(y0, y1) + alto });
      const nx = -dz / len, nz = dx / len;
      const A = [x0, y0 + 0.1, z0], B = [x1, y1 + 0.1, z1];
      const Cq = [x1, y1 + alto, z1], D = [x0, y0 + alto, z0];
      // Rombo de ~1,05 m: en la aérea baja se distingue el tejido, sin volver al damero.
      const u = len * 0.24, v = alto * 0.24;
      empujarMalla(mallaPos, mallaNor, mallaCol, mallaUv, A, B, Cq, nx, nz, 0, 0, u, 0, u, v);
      empujarMalla(mallaPos, mallaNor, mallaCol, mallaUv, A, Cq, D, nx, nz, 0, 0, u, v, 0, v);
    }
  }
  const geometria = geometriaPrismaCerca();
  return {
    postes,
    instancias: {
      geometria,
      matrices: new Float32Array(matrices),
      colores: new Float32Array(colores),
      count: matrices.length / 16,
    },
  };
}

function geometriaPrismaCerca() {
  // Prisma triangular unitario: 8 triángulos. La cara superior queda plana para leer el riel desde el aire.
  const hx = 0.5, hy = 0.5, hz = 0.5;
  const a = [-hx, hy, -hz], b = [-hx, hy, hz], c = [-hx, -hy, 0];
  const d = [hx, hy, -hz], e = [hx, hy, hz], f = [hx, -hy, 0];
  const caras = [
    a, d, e, a, e, b,
    a, c, f, a, f, d,
    b, e, f, b, f, c,
    a, b, c,
    d, f, e,
  ];
  const pos = [];
  for (const p of caras) pos.push(p[0], p[1], p[2]);
  const geometria = new THREE.BufferGeometry();
  geometria.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geometria.computeVertexNormals();
  return geometria;
}

export function fusionarCercaEnMalla(geometria, lote) {
  const basePos = geometria.attributes.position;
  const baseNor = geometria.attributes.normal;
  const baseCol = geometria.attributes.color;
  const caja = lote.geometria.index ? lote.geometria.toNonIndexed() : lote.geometria;
  const cajaPos = caja.attributes.position;
  const cajaNor = caja.attributes.normal;
  const trisCaja = cajaPos.count / 3;
  const total = basePos.count + lote.count * cajaPos.count;
  const pos = new Float32Array(total * 3);
  const nor = new Float32Array(total * 3);
  const col = new Float32Array(total * 3);
  pos.set(basePos.array);
  nor.set(baseNor.array);
  col.set(baseCol.array);
  const m = new THREE.Matrix4();
  const nMat = new THREE.Matrix3();
  const v = new THREE.Vector3();
  const n = new THREE.Vector3();
  let w = basePos.count * 3;
  for (let i = 0; i < lote.count; i++) {
    m.fromArray(lote.matrices, i * 16);
    nMat.getNormalMatrix(m);
    const cr = lote.colores[i * 3], cg = lote.colores[i * 3 + 1], cb = lote.colores[i * 3 + 2];
    for (let k = 0; k < cajaPos.count; k++) {
      v.fromBufferAttribute(cajaPos, k).applyMatrix4(m);
      n.fromBufferAttribute(cajaNor, k).applyMatrix3(nMat).normalize();
      pos[w] = v.x; nor[w] = n.x; col[w] = cr; w++;
      pos[w] = v.y; nor[w] = n.y; col[w] = cg; w++;
      pos[w] = v.z; nor[w] = n.z; col[w] = cb; w++;
    }
  }
  if (caja !== lote.geometria) caja.dispose();
  const fusion = new THREE.BufferGeometry();
  fusion.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  fusion.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  fusion.setAttribute('color', new THREE.BufferAttribute(col, 3));
  fusion.computeBoundingSphere();
  fusion.userData.trisCaja = trisCaja;
  return fusion;
}

function haciaCalle15() {
  const a = CERCA_COLEGIO[0], b = CERCA_COLEGIO[1];
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const L = Math.hypot(dx, dz) || 1;
  // Normal hacia la Calle 15, fuera de la manzana.
  let nx = -dz / L, nz = dx / L;
  const cx = CERCA_COLEGIO.reduce((s, p) => s + p[0], 0) / CERCA_COLEGIO.length;
  const cz = CERCA_COLEGIO.reduce((s, p) => s + p[1], 0) / CERCA_COLEGIO.length;
  if ((ENTRADA_COLEGIO.x - cx) * nx + (ENTRADA_COLEGIO.z - cz) * nz < 0) {
    nx = -nx; nz = -nz;
  }
  return { ux: dx / L, uz: dz / L, nx, nz, yaw: Math.atan2(-dz, dx), largo: L };
}

/**
 * Fachada real de la Institución Educativa Camilo Torres Restrepo · Sede Central sobre la Calle 15:
 * muro en ladrillo a la vista con paneles alternados blancos y verde colegio, portón principal
 * negro enmarcado en enchape gris, marquesina metálica a dos aguas, letrero Sede Central,
 * mural y portones blancos hacia la Carrera 18, rampa de concreto y fila de árboles con materas verdes.
 */
function construirEntrada(acc, choques, suelo) {
  const { ux, uz, nx, nz, yaw, largo } = haciaCalle15();
  const x = ENTRADA_COLEGIO.x, z = ENTRADA_COLEGIO.z;
  const y = sueloEn(suelo, x, z);
  const punto = (su, sn) => [x + ux * su + nx * sn, z + uz * su + nz * sn];
  const medio = largo / 2;

  const colLadrillo = 0xb55338;
  const colLadrilloBase = 0x7d3a27;
  const colBlancoMuro = 0xf0f1ec;
  const colVerdeColegio = 0x187b3b;
  const colPilastra = 0x7f827c;
  const colEnchape = 0x9aa0a4;
  const colEnchapeOsc = 0x62686d;

  // 1. Tramo izquierdo del portón hacia Carrera 19 (su > 0): muro de ladrillo + paneles alternados blanco/verde.
  const inicioIzq = 3.55;
  const finIzq = medio - 0.3;
  const nTramosIzq = 7;
  const anchoTramo = (finIzq - inicioIzq) / nTramosIzq;
  for (let i = 0; i < nTramosIzq; i++) {
    const s0 = inicioIzq + i * anchoTramo;
    const s1 = s0 + anchoTramo;
    const sm = (s0 + s1) / 2;
    const [mx, mz] = punto(sm, 0.08);
    const ym = sueloEn(suelo, mx, mz);
    const hL = anchoTramo / 2 - 0.08;

    // Pilastra divisoria gris de concreto
    const [px, pz] = punto(s1, 0.08);
    const yp = sueloEn(suelo, px, pz);
    acc.caja(px, yp + 1.22, pz, 0.13, 1.22, 0.22, yaw, colPilastra);

    if (i === 0) {
      // Paño blanco continuo pegado al pilar izquierdo del portón (como en Street View)
      acc.caja(mx, ym + 1.18, mz, hL, 1.18, 0.16, yaw, colBlancoMuro);
    } else if (i === 1) {
      // Reja peatonal oscura enmarcada junto al primer paño blanco
      acc.caja(mx, ym + 1.15, mz, hL, 1.15, 0.10, yaw, 0x222629);
      acc.caja(mx, ym + 1.15, mz, hL - 0.12, 1.02, 0.12, yaw, 0x7c2a24);
      acc.caja(mx, ym + 2.28, mz, hL, 0.08, 0.16, yaw, colPilastra);
    } else {
      // Zócalo en ladrillo a la vista + panel superior alternado verde institucional / blanco
      acc.caja(mx, ym + 0.12, mz, hL, 0.12, 0.19, yaw, colLadrilloBase);
      acc.caja(mx, ym + 0.58, mz, hL, 0.36, 0.18, yaw, colLadrillo);
      const colPanel = i % 2 === 0 ? colVerdeColegio : colBlancoMuro;
      acc.caja(mx, ym + 1.62, mz, hL, 0.68, 0.15, yaw, colPanel);
      acc.caja(mx, ym + 2.34, mz, hL + 0.04, 0.05, 0.20, yaw, colPilastra);
    }
    choques.push({ clave: 'muroEntrada', x: mx, z: mz, hx: anchoTramo / 2, hz: 0.22, yaw, y: ym, y0: ym - 0.2, y1: ym + 2.4 });
  }

  // 2. Tramo derecho del portón hacia Carrera 18 (su < 0): ladrillo+blanco, mural "Siempre Camilistas", portones blancos.
  {
    // Paño 1 derecho: zócalo de ladrillo + panel blanco y franja verde colegio
    const [m1x, m1z] = punto(-5.3, 0.08);
    const y1 = sueloEn(suelo, m1x, m1z);
    acc.caja(m1x, y1 + 0.12, m1z, 1.85, 0.12, 0.19, yaw, colLadrilloBase);
    acc.caja(m1x, y1 + 0.58, m1z, 1.85, 0.36, 0.18, yaw, colLadrillo);
    acc.caja(m1x, y1 + 1.62, m1z, 1.85, 0.68, 0.15, yaw, colBlancoMuro);
    choques.push({ clave: 'muroEntrada', x: m1x, z: m1z, hx: 1.9, hz: 0.22, yaw, y: y1, y0: y1 - 0.2, y1: y1 + 2.4 });

    // Franja verde + pilastra junto a los postes
    const [m2x, m2z] = punto(-8.1, 0.08);
    const y2 = sueloEn(suelo, m2x, m2z);
    acc.caja(m2x, y2 + 0.58, m2z, 1.0, 0.58, 0.18, yaw, colLadrillo);
    acc.caja(m2x, y2 + 1.62, m2z, 1.0, 0.68, 0.15, yaw, colVerdeColegio);
    choques.push({ clave: 'muroEntrada', x: m2x, z: m2z, hx: 1.05, hz: 0.22, yaw, y: y2, y0: y2 - 0.2, y1: y2 + 2.4 });

    // Paño blanco con escudo del colegio ("Siempre Camilistas")
    const [m3x, m3z] = punto(-11.8, 0.08);
    const y3 = sueloEn(suelo, m3x, m3z);
    acc.caja(m3x, y3 + 1.24, m3z, 2.75, 1.24, 0.17, yaw, 0xeaeae2);
    // Escudo estilizado en relieve sobre el muro blanco
    const [ex, ez] = punto(-11.8, 0.27);
    acc.caja(ex, y3 + 1.48, ez, 0.56, 0.62, 0.03, yaw, 0xb8352c);
    acc.caja(ex, y3 + 1.56, ez, 0.48, 0.26, 0.04, yaw, colVerdeColegio);
    acc.caja(ex, y3 + 1.32, ez, 0.42, 0.22, 0.04, yaw, 0xf2c94c);
    choques.push({ clave: 'muroEntrada', x: m3x, z: m3z, hx: 2.8, hz: 0.22, yaw, y: y3, y0: y3 - 0.2, y1: y3 + 2.5 });

    // Portones corredizos metálicos blancos con nervaduras hacia la esquina de Carrera 18
    for (const sPort of [-17.4, -22.8]) {
      const [px, pz] = punto(sPort, 0.08);
      const yp = sueloEn(suelo, px, pz);
      acc.caja(px, yp + 1.24, pz, 2.6, 1.24, 0.14, yaw, 0xe2e6e8);
      for (const rib of [-1.6, -0.5, 0.5, 1.6]) {
        const [rx, rz] = punto(sPort + rib, 0.23);
        acc.caja(rx, yp + 1.24, rz, 0.06, 1.18, 0.04, yaw, 0xbcc4c8);
      }
      choques.push({ clave: 'muroEntrada', x: px, z: pz, hx: 2.65, hz: 0.22, yaw, y: yp, y0: yp - 0.2, y1: yp + 2.5 });
    }
    // Remate blanco con emblema verde hacia la esquina
    const [m4x, m4z] = punto(-27.2, 0.08);
    const y4 = sueloEn(suelo, m4x, m4z);
    acc.caja(m4x, y4 + 1.18, m4z, 2.1, 1.18, 0.17, yaw, colBlancoMuro);
    const [gx, gz] = punto(-27.2, 0.27);
    acc.caja(gx, y4 + 1.35, gz, 0.72, 0.55, 0.03, yaw, colVerdeColegio);
    choques.push({ clave: 'muroEntrada', x: m4x, z: m4z, hx: 2.15, hz: 0.22, yaw, y: y4, y0: y4 - 0.2, y1: y4 + 2.4 });
  }

  // 3. Portón principal metálico negro enmarcado con columnas grises enchapadas y marquesina a dos aguas.
  for (const s of [-3.32, 3.32]) {
    const [px, pz] = punto(s, 0.14);
    acc.caja(px, y + 1.60, pz, 0.34, 1.60, 0.36, yaw, colEnchape);
    // Estrías verticales del enchape gris de las columnas
    for (const off of [-0.14, 0, 0.14]) {
      const [sx, sz] = punto(s + off, 0.51);
      acc.caja(sx, y + 1.60, sz, 0.025, 1.56, 0.02, yaw, colEnchapeOsc);
    }
  }
  // Dintel superior enchapado gris
  const [dxP, dzP] = punto(0, 0.14);
  acc.caja(dxP, y + 3.06, dzP, 3.68, 0.20, 0.36, yaw, colEnchape);

  // Hojas del portón metálico negro: zócalo sólido abajo, barrotes arriba y cartelera informativa verde/blanca
  acc.caja(x, y + 0.62, z, 3.02, 0.62, 0.07, yaw, 0x1e2226);
  acc.caja(x, y + 2.08, z, 3.02, 0.06, 0.07, yaw, 0x1e2226);
  acc.caja(x, y + 1.08, z, 0.05, 1.08, 0.09, yaw, 0x14171a);
  for (let i = -8; i <= 8; i++) {
    const [bx, bz] = punto(i * 0.34, 0.03);
    const hx = 0.035, hy = 0.45;
    acc.quad(
      [bx - ux * hx, y + 1.62 - hy, bz - uz * hx],
      [bx + ux * hx, y + 1.62 - hy, bz + uz * hx],
      [bx + ux * hx, y + 1.62 + hy, bz + uz * hx],
      [bx - ux * hx, y + 1.62 + hy, bz - uz * hx],
      0x2f353b,
    );
  }
  // Cartelera verde/blanca fijada en la hoja derecha del portón (visible en Street View)
  const [cxP, czP] = punto(-0.78, 0.10);
  acc.caja(cxP, y + 1.44, czP, 0.46, 0.56, 0.025, yaw, 0xf2f7f3);
  acc.caja(cxP, y + 1.92, czP, 0.46, 0.08, 0.03, yaw, colVerdeColegio);

  // Marquesina metálica a dos aguas con perfil oscuro proyectada hacia Calle 15
  const [tx, tz] = punto(0, 0.62);
  acc.caja(tx, y + 3.24, tz, 4.15, 0.07, 1.65, yaw, 0x22272c);
  techoDosAguas(acc, tx, y + 3.30, tz, 4.25, 1.72, yaw, 0.52, 0x3b4147);
  choques.push({ clave: 'porton', x, z, hx: 3.35, hz: 0.20, yaw, y, y0: y - 0.2, y1: y + 3.2 });

  // Respaldo del letrero institucional "SEDE CENTRAL" sobre el portón
  const [lx, lz] = punto(0, 0.26);
  acc.caja(lx, y + 2.52, lz, 2.96, 0.44, 0.04, yaw, 0xd8ebf2);

  // 4. Rampa ancha de concreto y cuneta lateral desde Calle 15 hasta el portón
  const [r0x, r0z] = punto(0, 0.35);
  const [r1x, r1z] = punto(0, 5.2);
  const yCalle = sueloEn(suelo, r1x, r1z);
  acc.quad(
    [r0x - ux * 3.1, y + 0.06, r0z - uz * 3.1],
    [r0x + ux * 3.1, y + 0.06, r0z + uz * 3.1],
    [r1x + ux * 3.4, yCalle + 0.05, r1z + uz * 3.4],
    [r1x - ux * 3.4, yCalle + 0.05, r1z - uz * 3.4],
    0xcac4b8,
  );
  // Borde/cuneta de concreto a lado derecho de la rampa
  const [cnX, cnZ] = punto(-3.35, 2.75);
  acc.caja(cnX, (y + yCalle) / 2 + 0.05, cnZ, 0.22, 0.06, 2.4, yaw, 0xa8a398);

  // Postes de servicios gemelos justo a la derecha de la rampa (como en Street View)
  for (const [ps, pn, colP] of [[-5.1, 3.0, 0x9c988e], [-5.9, 3.1, 0x6b645c]]) {
    const [ppx, ppz] = punto(ps, pn);
    const ypp = sueloEn(suelo, ppx, ppz);
    acc.cilindro(ppx, ypp + 3.6, ppz, 0.13, 7.2, colP, 6);
  }

  // 5. Fila de árboles frondosos de sombra en materas circulares verdes a lo largo de la Calle 15
  let arboles = 0;
  for (const s of [-22.0, -14.8, -9.2, 6.2, 12.6, 19.2, 25.4]) {
    const [ax, az] = punto(s, 2.55);
    const ya = sueloEn(suelo, ax, az);
    // Matera circular pintada de verde oscuro (rasgo icónico de la Calle 15 frente al colegio)
    acc.cilindro(ax, ya + 0.24, az, 0.88, 0.44, 0x1a6335, 10);
    acc.cilindro(ax, ya + 0.46, az, 0.78, 0.06, 0x3b3328, 10);
    arbolPodado(acc, suelo, ax, az, 1);
    arboles++;
  }
  return arboles;
}

function ejesCancha() {
  let cx = 0, cz = 0;
  for (const p of CANCHA_FUTBOL) { cx += p[0]; cz += p[1]; }
  cx /= CANCHA_FUTBOL.length; cz /= CANCHA_FUTBOL.length;
  let xx = 0, zz = 0, xz = 0;
  for (const p of CANCHA_FUTBOL) {
    const dx = p[0] - cx, dz = p[1] - cz;
    xx += dx * dx; zz += dz * dz; xz += dx * dz;
  }
  const ang = 0.5 * Math.atan2(2 * xz, xx - zz);
  return { cx, cz, ux: Math.cos(ang), uz: Math.sin(ang) };
}

function construirCanchaFutbol(acc, suelo) {
  const { cx, cz, ux, uz } = ejesCancha();
  const nx = -uz, nz = ux;
  // El parque del óvalo queda ~0.62 m sobre el terreno. El césped y las líneas van encima.
  const NIVEL_CESPED = 0.96;
  const punto = (su, sn, extra = NIVEL_CESPED) => {
    const x = cx + ux * su + nx * sn;
    const z = cz + uz * su + nz * sn;
    return [x, sueloEn(suelo, x, z) + extra, z];
  };

  const anillos = 8;
  const borde = CANCHA_FUTBOL;
  const enAnillo = (i, t) => {
    const p = borde[i];
    const x = cx + (p[0] - cx) * t;
    const z = cz + (p[1] - cz) * t;
    return [x, sueloEn(suelo, x, z) + NIVEL_CESPED, z];
  };
  const caraArriba = (a, b, c) => {
    const ny = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]);
    if (ny >= 0) acc.tri(a, b, c, 0x3f8a3a);
    else acc.tri(a, c, b, 0x3f8a3a);
  };
  for (let i = 0; i < borde.length; i++) {
    const j = (i + 1) % borde.length;
    let prevA = [cx, sueloEn(suelo, cx, cz) + NIVEL_CESPED, cz];
    let prevB = prevA;
    for (let r = 1; r <= anillos; r++) {
      const t = r / anillos;
      const a = enAnillo(i, t), b = enAnillo(j, t);
      if (r === 1) caraArriba(prevA, a, b);
      else {
        caraArriba(prevA, a, b);
        caraArriba(prevA, b, prevB);
      }
      prevA = a;
      prevB = b;
    }
  }

  const largo = 46, ancho = 28;
  const tramo = (su0, sn0, su1, sn1) => {
    const dist = Math.hypot(su1 - su0, sn1 - sn0);
    const n = Math.max(1, Math.ceil(dist / 2.8));
    const dx = su1 - su0, dz = sn1 - sn0;
    const L = Math.hypot(dx, dz) || 1;
    const px = (-dz / L) * 0.26, pz = (dx / L) * 0.26;
    for (let k = 0; k < n; k++) {
      const t0 = k / n, t1 = (k + 1) / n;
      const suA = su0 + dx * t0, snA = sn0 + dz * t0;
      const suB = su0 + dx * t1, snB = sn0 + dz * t1;
      const y = NIVEL_CESPED + 0.34;
      const a = punto(suA + px, snA + pz, y);
      const b = punto(suB + px, snB + pz, y);
      const c = punto(suB - px, snB - pz, y);
      const d = punto(suA - px, snA - pz, y);
      acc.quad(a, b, c, d, 0xf7faf4);
      acc.quad(d, c, b, a, 0xf7faf4);
    }
  };
  tramo(-largo, -ancho, largo, -ancho);
  tramo(largo, -ancho, largo, ancho);
  tramo(largo, ancho, -largo, ancho);
  tramo(-largo, ancho, -largo, -ancho);
  tramo(0, -ancho, 0, ancho);
  const pasos = 18;
  for (let i = 0; i < pasos; i++) {
    const a0 = (i / pasos) * Math.PI * 2, a1 = ((i + 1) / pasos) * Math.PI * 2;
    tramo(Math.cos(a0) * 6.2, Math.sin(a0) * 6.2, Math.cos(a1) * 6.2, Math.sin(a1) * 6.2);
  }
  for (const lado of [-1, 1]) {
    tramo(lado * largo, -9.2, lado * (largo - 11), -9.2);
    tramo(lado * (largo - 11), -9.2, lado * (largo - 11), 9.2);
    tramo(lado * (largo - 11), 9.2, lado * largo, 9.2);
    tramo(lado * largo, -4.2, lado * (largo - 4.5), -4.2);
    tramo(lado * (largo - 4.5), -4.2, lado * (largo - 4.5), 4.2);
    tramo(lado * (largo - 4.5), 4.2, lado * largo, 4.2);
  }

  // Arcos blancos, gruesos y con red para que se lean en la captura de la cancha.
  const yawArco = Math.atan2(-uz, ux);
  for (const lado of [-1, 1]) {
    const su = lado * (largo + 0.15);
    for (const sn of [-3.66, 3.66]) {
      const [px, py, pz] = punto(su, sn, NIVEL_CESPED);
      acc.caja(px, py + 1.45, pz, 0.22, 1.45, 0.22, yawArco, 0xffffff);
      const [qx, qy, qz] = punto(su + lado * 1.55, sn, NIVEL_CESPED);
      acc.caja(qx, qy + 1.12, qz, 0.12, 1.12, 0.12, yawArco, 0xf4f7f2);
    }
    const [bx, by, bz] = punto(su, 0, NIVEL_CESPED);
    acc.caja(bx, by + 2.88, bz, 0.18, 0.18, 3.88, yawArco, 0xffffff);
    const [tx, ty, tz] = punto(su + lado * 1.55, 0, NIVEL_CESPED);
    acc.caja(tx, ty + 2.22, tz, 0.1, 0.1, 3.88, yawArco, 0xf4f7f2);
    for (const sn of [-2.4, -1.2, 0, 1.2, 2.4]) {
      const [nx0, ny0, nz0] = punto(su + lado * 0.08, sn, NIVEL_CESPED);
      const [nx1, ny1, nz1] = punto(su + lado * 1.5, sn, NIVEL_CESPED);
      acc.quad(
        [nx0, ny0 + 0.12, nz0], [nx1, ny1 + 0.12, nz1],
        [nx1, ny1 + 2.18, nz1], [nx0, ny0 + 2.82, nz0],
        0xe8eee6,
      );
    }
  }
  return { cx, cz };
}

function geometriaLetrero(suelo) {
  const { ux, uz, nx, nz } = haciaCalle15();
  const x = ENTRADA_COLEGIO.x + nx * 0.31;
  const z = ENTRADA_COLEGIO.z + nz * 0.31;
  const y = sueloEn(suelo, ENTRADA_COLEGIO.x, ENTRADA_COLEGIO.z) + 2.52;
  const hx = 2.90, hy = 0.42;
  const p = (sx, sy) => [x + ux * sx, y + sy, z + uz * sx];
  const pos = [
    ...p(-hx, -hy), ...p(hx, -hy), ...p(hx, hy),
    ...p(-hx, -hy), ...p(hx, hy), ...p(-hx, hy),
  ];
  const nor = [];
  for (let i = 0; i < 6; i++) nor.push(nx, 0, nz);
  // U invertida para que el texto se lea desde la Calle 15.
  const uv = [1, 0, 0, 0, 0, 1, 1, 0, 0, 1, 1, 1];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeBoundingSphere();
  return g;
}

function construirCubierta(acc, choques, suelo) {
  const poly = CANCHA_CUBIERTA;
  const cx = poly.reduce((s, p) => s + p[0], 0) / 4;
  const cz = poly.reduce((s, p) => s + p[1], 0) / 4;
  const y = sueloEn(suelo, cx, cz);
  const alto = 6.6;
  const columnas = [];
  for (let i = 0; i < 4; i++) {
    const a = poly[i], b = poly[(i + 1) % 4];
    columnas.push(a);
    columnas.push([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]);
  }
  for (const [x, z] of columnas) {
    const ys = sueloEn(suelo, x, z);
    acc.cilindro(x, ys + alto / 2, z, 0.18, alto, C.metalOsc, 6);
    choques.push({ clave: 'columnaCancha', x, z, r: 0.24, y: ys, y0: ys - 0.3, y1: ys + alto });
  }
  // Cumbrera alineada con el eje largo real de la cancha (poly[0] -> poly[3], ~43.4 m) y ancho ~30.8 m.
  const dxL = poly[3][0] - poly[0][0], dzL = poly[3][1] - poly[0][1];
  const yaw = yawDe(dxL, dzL);
  const largo = Math.hypot(dxL, dzL);
  const ancho = Math.hypot(poly[1][0] - poly[0][0], poly[1][1] - poly[0][1]);
  const co = Math.cos(yaw), si = Math.sin(yaw);

  acc.caja(cx, y + alto + 0.1, cz, largo / 2 + 0.3, 0.09, 0.09, yaw, C.metal);
  acc.caja(cx, y + alto + 0.1, cz, 0.09, 0.09, ancho / 2 + 0.3, yaw, C.metal);
  for (let i = -3; i <= 3; i++) {
    const ox = co * (i * largo / 7), oz = -si * (i * largo / 7);
    acc.caja(cx + ox, y + alto + 0.72, cz + oz, 0.06, 0.06, ancho / 2 + 0.25, yaw, C.metalOsc);
    acc.caja(cx + ox, y + alto + 0.38, cz + oz, 0.04, 0.34, 0.04, yaw, C.metal);
  }
  techoDosAguas(acc, cx, y + alto, cz, largo / 2 + 0.4, ancho / 2 + 0.4, yaw, 1.85, C.cubierta);
  for (let i = -4; i <= 4; i++) {
    const ox = co * (i * largo / 9), oz = -si * (i * largo / 9);
    acc.caja(cx + ox, y + alto + 0.94, cz + oz, 0.05, 0.03, ancho / 2 + 0.35, yaw, C.cubiertaBaja);
  }
  return columnas.length;
}

export function construirCruceCalle15(suelo) {
  const acc = new Acum();
  const choques = [];
  const piezas = { institucional: 0, bodega: 0, drogueria: 0, casa: 0, semaforo: 0, poste: 0, arbol: 0, columna: 0, posteMalla: 0 };

  const yawCalle = yawDe(CL_NW[0], CL_NW[1]);
  const yawCarrera = yawDe(CR_NE[0], CR_NE[1]);

  // Oriente: institucional blanco y azul, persianas y plazoleta hacia Calle 15.
  {
    const { x, z } = ESQUINAS.oriente;
    const y = edificioCaja(acc, choques, suelo, x, z, 9.4, 6.1, 9.8, yawCarrera, C.blanco, 'institucional');
    placa(acc, x, y, z, yawCarrera, 0, 1.45, 0, 9.55, 1.45, 6.25, C.azul);
    placa(acc, x, y, z, yawCarrera, 0, 4.55, 0, 9.6, 0.28, 6.3, C.azul);
    placa(acc, x, y, z, yawCarrera, 0, 7.15, 0, 9.6, 0.28, 6.3, C.azul);
    placa(acc, x, y, z, yawCarrera, 0, 9.95, 0, 9.75, 0.22, 6.45, C.azulOsc);
    for (const lx of [-6.2, -2.1, 2.1, 6.2]) {
      placa(acc, x, y, z, yawCarrera, lx, 5.6, 6.22, 0.26, 3.5, 0.16, C.azul);
      placa(acc, x, y, z, yawCarrera, lx, 5.6, -6.22, 0.26, 3.5, 0.16, C.azul);
    }
    for (const lz of [-3.4, 0, 3.4]) {
      placa(acc, x, y, z, yawCarrera, 9.52, 5.6, lz, 0.16, 3.5, 0.26, C.azul);
    }
    for (let p = 0; p < 3; p++) {
      for (let c = 0; c < 3; c++) {
        const lx = -5.5 + c * 5.5;
        persiana(acc, x, y, z, yawCarrera, lx, 3.5 + p * 2.45, 6.24, 2.2, 1.18);
        persiana(acc, x, y, z, yawCarrera, lx, 3.5 + p * 2.45, -6.24, 2.2, 1.18);
      }
      persianaLado(acc, x, y, z, yawCarrera, 9.54, 3.5 + p * 2.45, -2.5);
      persianaLado(acc, x, y, z, yawCarrera, 9.54, 3.5 + p * 2.45, 2.5);
      persianaLado(acc, x, y, z, yawCarrera, -9.54, 3.5 + p * 2.45, 0);
    }
    placa(acc, x, y, z, yawCarrera, -3.2, 1.7, 6.24, 1.2, 1.15, 0.08, C.vidrio);
    const [px, pz] = local(x, z, yawCarrera, -11.2, 8.4);
    const yp = sueloEn(suelo, px, pz) + 0.30;
    campoAdoquin(acc, px, yp, pz, yawCarrera, 5.8, 3.8, 'gris');
    piezas.institucional = 1;
  }

  // Sur: tres pisos gris y ocre, aviso naranja de droguería.
  {
    const { x, z } = ESQUINAS.sur;
    const y = edificioCaja(acc, choques, suelo, x, z, 6.4, 4.8, 9.4, yawCalle, C.gris, 'drogueria');
    placa(acc, x, y, z, yawCalle, 0, 3.35, 0, 6.55, 0.55, 4.95, C.ocre);
    placa(acc, x, y, z, yawCalle, 0, 6.15, 0, 6.55, 0.5, 4.95, C.ocre);
    placa(acc, x, y, z, yawCalle, 0, 9.15, 0, 6.6, 0.28, 5.0, C.ocre);
    for (let p = 1; p < 3; p++) {
      for (let c = 0; c < 3; c++) {
        const lx = -3.6 + c * 3.6;
        placa(acc, x, y, z, yawCalle, lx, 2.2 + p * 2.7, 4.88, 1.05, 0.85, 0.06, C.vidrio);
        placa(acc, x, y, z, yawCalle, lx, 2.2 + p * 2.7, -4.88, 1.05, 0.85, 0.06, C.vidrio);
      }
    }
    placa(acc, x, y, z, yawCalle, 0, 1.55, 4.92, 3.1, 1.15, 0.08, C.vidrio);
    placa(acc, x, y, z, yawCalle, 0, 2.85, 4.98, 3.6, 0.42, 0.1, C.naranja);
    placa(acc, x, y, z, yawCalle, 0, 2.85, 5.08, 1.4, 0.16, 0.04, C.blanco);
    placa(acc, x, y, z, yawCalle, 6.48, 2.85, 0, 0.1, 0.42, 2.6, C.naranja);
    piezas.drogueria = 1;
  }

  // Norte: bodega blanca de cubierta inclinada y mural en el muro de Carrera 18.
  {
    const { x, z } = ESQUINAS.norte;
    const y = edificioCaja(acc, choques, suelo, x, z, 7.1, 3.7, 4.5, yawCarrera, C.muro, 'bodega');
    techoDosAguas(acc, x, y + 4.5, z, 7.6, 4.05, yawCarrera, 1.9, 0xb7c2c8);
    muralBodega(acc, x, y, z, yawCarrera, 1);
    muralBodega(acc, x, y, z, yawCarrera, -1);
    placa(acc, x, y, z, yawCarrera, 0, 1.7, -3.86, 1.2, 1.5, 0.06, C.puerta);
    placa(acc, x, y, z, yawCarrera, -4.2, 2.4, -3.78, 0.65, 0.55, 0.05, C.vidrio);
    placa(acc, x, y, z, yawCarrera, 4.2, 2.4, -3.78, 0.65, 0.55, 0.05, C.vidrio);
    piezas.bodega = 1;
  }

  // Occidente: casa blanca de un piso, zócalo oscuro y teja.
  {
    const { x, z } = ESQUINAS.occidente;
    const y = edificioCaja(acc, choques, suelo, x, z, 5.8, 4.5, 3.05, yawCarrera, C.blanco, 'casa');
    placa(acc, x, y, z, yawCarrera, 0, 0.42, 0, 5.95, 0.42, 4.65, C.zocalo);
    techoDosAguas(acc, x, y + 3.05, z, 6.5, 5.2, yawCarrera, 1.55, C.teja);
    placa(acc, x, y, z, yawCarrera, 0, 1.55, 4.58, 0.7, 1.15, 0.06, C.puerta);
    placa(acc, x, y, z, yawCarrera, -2.6, 1.85, 4.58, 0.7, 0.6, 0.05, C.vidrio);
    placa(acc, x, y, z, yawCarrera, 2.6, 1.85, 4.58, 0.7, 0.6, 0.05, C.vidrio);
    piezas.casa = 1;
  }

  // Acera en adoquín rojo EXCLUSIVAMENTE frente al edificio institucional azul/blanco (ESQUINAS.oriente).
  // Las demás esquinas conservan sus andenes naturales de concreto sin invadir las calzadas.
  const perpCarrera = [0.6934, 0.7205];
  const perpCalle = [0.7317, -0.6816];
  // Franja sobre Carrera 18 (borde noroccidental del edificio azul/blanco)
  andenFranja(
    acc, suelo,
    CRUCE_CALLE15.x + CR_NE[0] * 17.5 + perpCarrera[0] * 5.05,
    CRUCE_CALLE15.z + CR_NE[1] * 17.5 + perpCarrera[1] * 5.05,
    yawCarrera, 10.2, 1.12, -perpCarrera[0], -perpCarrera[1],
  );
  // Franja sobre Calle 15 (borde suroccidental del edificio azul/blanco)
  andenFranja(
    acc, suelo,
    CRUCE_CALLE15.x + CL_NW[0] * -12.0 + perpCalle[0] * 6.25,
    CRUCE_CALLE15.z + CL_NW[1] * -12.0 + perpCalle[1] * 6.25,
    yawCalle, 6.8, 1.95, -perpCalle[0], -perpCalle[1],
  );
  // Esquina de unión del andén rojo en el vértice del edificio azul/blanco
  andenFranja(
    acc, suelo,
    CRUCE_CALLE15.x + CR_NE[0] * 6.1 + perpCarrera[0] * 5.05,
    CRUCE_CALLE15.z + CR_NE[1] * 6.1 + perpCarrera[1] * 5.05,
    yawCarrera, 1.55, 1.12, -perpCarrera[0], -perpCarrera[1],
  );

  const semaforos = [
    [366.8, -412.4, yawCarrera],
    [353.6, -404.6, yawCalle + Math.PI],
    [342.4, -422.2, yawCarrera + Math.PI],
    [351.4, -429.6, yawCalle],
  ];
  for (const [x, z, yaw] of semaforos) {
    semaforo(acc, choques, suelo, x, z, yaw);
    piezas.semaforo++;
  }

  const postes = [
    [CRUCE_CALLE15.x + CR_NE[0] * 8.2 + perpCarrera[0] * 5.3, CRUCE_CALLE15.z + CR_NE[1] * 8.2 + perpCarrera[1] * 5.3],
    [CRUCE_CALLE15.x + CR_NE[0] * 8.2 - perpCarrera[0] * 5.3, CRUCE_CALLE15.z + CR_NE[1] * 8.2 - perpCarrera[1] * 5.3],
    [CRUCE_CALLE15.x - CR_NE[0] * 8.2 + perpCarrera[0] * 5.3, CRUCE_CALLE15.z - CR_NE[1] * 8.2 + perpCarrera[1] * 5.3],
    [CRUCE_CALLE15.x - CR_NE[0] * 8.2 - perpCarrera[0] * 5.3, CRUCE_CALLE15.z - CR_NE[1] * 8.2 - perpCarrera[1] * 5.3],
    [CRUCE_CALLE15.x + CL_NW[0] * 8.4 + perpCalle[0] * 5.3, CRUCE_CALLE15.z + CL_NW[1] * 8.4 + perpCalle[1] * 5.3],
    [CRUCE_CALLE15.x + CL_NW[0] * 8.4 - perpCalle[0] * 5.3, CRUCE_CALLE15.z + CL_NW[1] * 8.4 - perpCalle[1] * 5.3],
    [CRUCE_CALLE15.x - CL_NW[0] * 8.4 + perpCalle[0] * 5.3, CRUCE_CALLE15.z - CL_NW[1] * 8.4 + perpCalle[1] * 5.3],
    [CRUCE_CALLE15.x - CL_NW[0] * 8.4 - perpCalle[0] * 5.3, CRUCE_CALLE15.z - CL_NW[1] * 8.4 - perpCalle[1] * 5.3],
  ];
  for (const [x, z] of postes) {
    posteSolar(acc, choques, suelo, x, z);
    piezas.poste++;
  }

  const arboles = [
    [CRUCE_CALLE15.x + CR_NE[0] * 15.2 + perpCarrera[0] * 6.35, CRUCE_CALLE15.z + CR_NE[1] * 15.2 + perpCarrera[1] * 6.35],
    [CRUCE_CALLE15.x + CR_NE[0] * 15.2 - perpCarrera[0] * 6.35, CRUCE_CALLE15.z + CR_NE[1] * 15.2 - perpCarrera[1] * 6.35],
    [CRUCE_CALLE15.x - CR_NE[0] * 14.8 + perpCarrera[0] * 6.35, CRUCE_CALLE15.z - CR_NE[1] * 14.8 + perpCarrera[1] * 6.35],
    [CRUCE_CALLE15.x - CR_NE[0] * 14.8 - perpCarrera[0] * 6.35, CRUCE_CALLE15.z - CR_NE[1] * 14.8 - perpCarrera[1] * 6.35],
    [CRUCE_CALLE15.x + CL_NW[0] * 17.2 + perpCalle[0] * 6.5, CRUCE_CALLE15.z + CL_NW[1] * 17.2 + perpCalle[1] * 6.5],
    [CRUCE_CALLE15.x - CL_NW[0] * 14.6 - perpCalle[0] * 6.35, CRUCE_CALLE15.z - CL_NW[1] * 14.6 - perpCalle[1] * 6.35],
    [CRUCE_CALLE15.x + CL_NW[0] * 14.2 - perpCalle[0] * 6.35, CRUCE_CALLE15.z + CL_NW[1] * 14.2 - perpCalle[1] * 6.35],
  ];
  for (const [x, z] of arboles) {
    arbolPodado(acc, suelo, x, z);
    piezas.arbol++;
  }

  senalNomenclatura(acc, suelo, 363.6, -415.2);

  const mallaPos = [], mallaNor = [], mallaCol = [], mallaUv = [];
  const cerca = construirCerca(mallaPos, mallaNor, mallaCol, mallaUv, choques, suelo);
  piezas.posteMalla = cerca.postes;
  piezas.arbol += construirEntrada(acc, choques, suelo);
  piezas.entrada = 1;
  piezas.canchaFutbol = construirCanchaFutbol(acc, suelo) ? 1 : 0;
  piezas.columna = construirCubierta(acc, choques, suelo);

  const geometria = acc.geometria();
  const geometriaMalla = new THREE.BufferGeometry();
  geometriaMalla.setAttribute('position', new THREE.Float32BufferAttribute(mallaPos, 3));
  geometriaMalla.setAttribute('normal', new THREE.Float32BufferAttribute(mallaNor, 3));
  geometriaMalla.setAttribute('color', new THREE.Float32BufferAttribute(mallaCol, 3));
  geometriaMalla.setAttribute('uv', new THREE.Float32BufferAttribute(mallaUv, 2));
  geometriaMalla.computeBoundingSphere();
  const geometriaLetreroMalla = geometriaLetrero(suelo);
  const trisCerca = cerca.instancias.count * (cerca.instancias.geometria.attributes.position.count / 3);

  return {
    geometria,
    geometriaMalla,
    geometriaLetrero: geometriaLetreroMalla,
    cercaInstancias: cerca.instancias,
    choques,
    piezas,
    triangulos: geometria.attributes.position.count / 3 + mallaPos.length / 9 + geometriaLetreroMalla.attributes.position.count / 3 + trisCerca,
    esquinas: ESQUINAS,
  };
}

export function crearMaterialCruce() {
  const m = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.68,
    metalness: 0.06,
    side: THREE.DoubleSide,
  });
  m.userData.orden = 8;
  return m;
}

let texturaMallaColegio = null;
function obtenerTexturaMallaColegio() {
  if (texturaMallaColegio) return texturaMallaColegio;
  if (typeof document === 'undefined') return null;
  const N = 256;
  const c = document.createElement('canvas');
  c.width = c.height = N;
  const g = c.getContext('2d');
  const img = g.createImageData(N, N);
  const period = 64;
  const halfWire = 2.6;
  const halfEdge = 4.4;
  const distMod = (v, p) => {
    const m = ((v % p) + p) % p;
    return Math.min(m, p - m);
  };
  // Alambre fino y hueco amplio: el rombo aguanta la vista aérea sin cerrarse en damero.
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const d = Math.min(distMod(x - y, period), distMod(x + y, period)) / Math.SQRT2;
      const i = (y * N + x) * 4;
      if (d <= halfWire) {
        img.data[i] = 214; img.data[i + 1] = 222; img.data[i + 2] = 226; img.data[i + 3] = 255;
      } else if (d <= halfEdge) {
        img.data[i] = 28; img.data[i + 1] = 36; img.data[i + 2] = 40; img.data[i + 3] = 255;
      }
    }
  }
  g.putImageData(img, 0, 0);
  texturaMallaColegio = new THREE.CanvasTexture(c);
  texturaMallaColegio.wrapS = texturaMallaColegio.wrapT = THREE.RepeatWrapping;
  texturaMallaColegio.anisotropy = 8;
  texturaMallaColegio.generateMipmaps = true;
  texturaMallaColegio.minFilter = THREE.LinearMipmapLinearFilter;
  texturaMallaColegio.magFilter = THREE.LinearFilter;
  texturaMallaColegio.colorSpace = THREE.SRGBColorSpace;
  return texturaMallaColegio;
}

export function crearMaterialMallaCruce(calidad) {
  const m = crearMaterialMalla(calidad);
  const mapa = obtenerTexturaMallaColegio();
  if (mapa) {
    m.map = mapa;
    m.needsUpdate = true;
  }
  m.transparent = false;
  m.alphaTest = 0.35;
  m.depthWrite = true;
  return m;
}

export function crearMaterialLetreroCruce() {
  const material = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    side: THREE.DoubleSide,
  });
  material.userData.orden = 9;
  if (typeof document === 'undefined') return material;
  const lienzo = document.createElement('canvas');
  lienzo.width = 1024;
  lienzo.height = 256;
  const ctx = lienzo.getContext('2d');
  // Fondo celeste claro institucional igual al letrero real de Sede Central
  const grad = ctx.createLinearGradient(0, 0, 0, lienzo.height);
  grad.addColorStop(0, '#eef7fb');
  grad.addColorStop(0.55, '#d3ecf4');
  grad.addColorStop(1, '#bfe2ee');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, lienzo.width, lienzo.height);

  // Marco superior/inferior sutil
  ctx.strokeStyle = '#6da6b8';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, lienzo.width - 8, lienzo.height - 8);

  // Escudo institucional a la izquierda
  ctx.save();
  ctx.translate(92, 128);
  ctx.beginPath();
  ctx.moveTo(-48, -62);
  ctx.lineTo(48, -62);
  ctx.lineTo(48, 8);
  ctx.quadraticCurveTo(0, 68, 0, 68);
  ctx.quadraticCurveTo(-48, 28, -48, 8);
  ctx.closePath();
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#147a44';
  ctx.stroke();
  ctx.fillStyle = '#147a44';
  ctx.fillRect(-38, -52, 76, 36);
  ctx.fillStyle = '#f2c94c';
  ctx.beginPath();
  ctx.arc(0, -34, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#c0392b';
  ctx.fillRect(-26, -6, 52, 22);
  ctx.restore();

  // Textos reales del aviso
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#152534';
  ctx.font = 'bold 31px sans-serif';
  ctx.fillText('INSTITUCIÓN EDUCATIVA CAMILO TORRES RESTREPO', 558, 52);

  ctx.fillStyle = '#335266';
  ctx.font = '600 18px sans-serif';
  ctx.fillText('AGUAZUL · CASANARE · RESOLUCIÓN DE APROBACIÓN OFICIAL', 558, 92);

  ctx.fillStyle = '#0f8a58';
  ctx.font = '900 78px sans-serif';
  ctx.fillText('SEDE CENTRAL', 558, 174);

  const mapa = new THREE.CanvasTexture(lienzo);
  mapa.colorSpace = THREE.SRGBColorSpace;
  mapa.anisotropy = 4;
  material.map = mapa;
  material.needsUpdate = true;
  return material;
}
