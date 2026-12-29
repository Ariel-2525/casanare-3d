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
  radioCarga: 230,
  celdas: ['1_-2', '1_-1', '0_-2', '2_-2'],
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

export const CANCHA_CUBIERTA = [[387.7, -468.1], [366.5, -490.4], [335.1, -460.5], [356.3, -438.2]];

// Cerramiento del colegio, metido respecto de la manzana y de las dos vías.
export const CERCA_COLEGIO = [
  [355.76, -435.45],
  [390.47, -468.50],
  [367.04, -493.15],
  [332.33, -460.10],
];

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
  persiana: 0x8f989e,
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
  rojoAnden: 0xb84a34,
  verde: 0x3d7a3a,
  tronco: 0x6a4a2c,
  vidrio: 0x2a4250,
  muralA: 0x2f8f6a,
  muralB: 0xd4533a,
  muralC: 0x3d6fb5,
  muralD: 0xe0b03a,
  muralE: 0x7a3f8a,
  plaza: 0xcfc6b6,
  plazaJunta: 0xb3a894,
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
  if (Math.hypot(x - CRUCE_CALLE15.x, z - CRUCE_CALLE15.z) < 32) return true;
  return cercaDeCerca(x, z, 2.4) || puntoEnAnillo(x, z, CANCHA_CUBIERTA);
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

function andenEsquina(acc, suelo, x, z, yaw) {
  const y = sueloEn(suelo, x, z) + 0.28;
  acc.caja(x, y, z, 3.4, 0.035, 2.3, yaw, C.rojoAnden);
  const ix = CRUCE_CALLE15.x, iz = CRUCE_CALLE15.z;
  const ang = Math.atan2(z - iz, x - ix);
  for (let i = 0; i < 6; i++) {
    const a0 = ang - 0.7 + i * 0.23;
    const a1 = a0 + 0.23;
    acc.tri(
      [x, y + 0.02, z],
      [x + Math.cos(a0) * 2.1, y + 0.02, z + Math.sin(a0) * 2.1],
      [x + Math.cos(a1) * 2.1, y + 0.02, z + Math.sin(a1) * 2.1],
      C.rojoAnden,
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
  acc.cilindro(x, y + 0.18, z, 0.18, 0.36, C.negro, 8);
  acc.cilindro(x, y + 0.42, z, 0.18, 0.16, C.amarillo, 8);
  acc.cilindro(x, y + 0.60, z, 0.18, 0.16, C.negro, 8);
  acc.cilindro(x, y + 0.78, z, 0.18, 0.16, C.amarillo, 8);
  acc.cilindro(x, y + 3.35, z, 0.07, 5.1, C.amarillo, 6);
  acc.caja(x, y + 5.95, z, 0.62, 0.035, 0.36, 0.35, 0x1c2c4a);
  acc.caja(x + 0.42, y + 5.62, z, 0.32, 0.05, 0.12, 0.35, C.amarillo);
  choques.push({ clave: 'posteSolar', x, z, r: 0.2, y, y0: y - 0.2, y1: y + 5.9 });
}

function arbolPodado(acc, suelo, x, z) {
  const y = sueloEn(suelo, x, z);
  acc.cilindro(x, y + 1.55, z, 0.11, 3.1, C.tronco, 7);
  acc.cilindro(x, y + 3.35, z, 1.05, 0.55, C.verde, 10);
  acc.cilindro(x, y + 3.85, z, 0.72, 0.42, 0x4c8a42, 10);
}

function senalNomenclatura(acc, suelo, x, z) {
  const y = sueloEn(suelo, x, z);
  acc.cilindro(x, y + 1.55, z, 0.05, 3.1, C.metalOsc, 6);
  acc.caja(x, y + 2.92, z, 0.78, 0.17, 0.04, yawDe(CL_NW[0], CL_NW[1]), C.placa);
  acc.caja(x, y + 2.52, z, 0.78, 0.17, 0.04, yawDe(CR_NE[0], CR_NE[1]), 0x1f6b3a);
}

function construirCerca(acc, mallaPos, mallaNor, mallaCol, mallaUv, choques, suelo) {
  const P = CERCA_COLEGIO;
  const alto = 2.45;
  const accesoA = P[3], accesoB = P[0];
  const accesoMed = [(accesoA[0] + accesoB[0]) / 2, (accesoA[1] + accesoB[1]) / 2];
  let postes = 0;
  for (let i = 0; i < P.length; i++) {
    const a = P[i], b = P[(i + 1) % P.length];
    const Lado = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const n = Math.max(1, Math.round(Lado / 3));
    for (let k = 0; k < n; k++) {
      const t0 = k / n, t1 = (k + 1) / n;
      const x0 = a[0] + (b[0] - a[0]) * t0, z0 = a[1] + (b[1] - a[1]) * t0;
      const x1 = a[0] + (b[0] - a[0]) * t1, z1 = a[1] + (b[1] - a[1]) * t1;
      const y0 = sueloEn(suelo, x0, z0);
      acc.caja(x0, y0 + alto / 2, z0, 0.12, alto / 2 + 0.1, 0.12, 0, C.metalOsc);
      choques.push({ clave: 'posteMalla', x: x0, z: z0, r: 0.14, y: y0, y0: y0 - 0.3, y1: y0 + alto });
      postes++;
      const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
      if (Math.hypot(mx - accesoMed[0], mz - accesoMed[1]) < 3.4) continue;
      const y1 = sueloEn(suelo, x1, z1);
      const dx = x1 - x0, dz = z1 - z0, len = Math.hypot(dx, dz) || 1;
      const yaw = Math.atan2(-dz, dx);
      acc.caja(mx, (y0 + y1) / 2 + alto, mz, len / 2, 0.05, 0.05, yaw, C.metal);
      acc.caja(mx, (y0 + y1) / 2 + alto * 0.5, mz, len / 2, 0.035, 0.035, yaw, C.metal);
      choques.push({ clave: 'malla', x: mx, z: mz, hx: len / 2, hz: 0.08, yaw, y: Math.min(y0, y1), y0: Math.min(y0, y1) - 0.3, y1: Math.max(y0, y1) + alto });
      const ux = dx / len, uz = dz / len;
      const paso = 0.42, w = 0.026;
      for (const dir of [1, -1]) {
        for (let b0 = -alto; b0 <= len; b0 += paso) {
          const u0 = Math.max(0, dir > 0 ? b0 : b0 - alto);
          const u1 = Math.min(len, dir > 0 ? b0 + alto : b0);
          if (u1 - u0 < 0.08) continue;
          const v = (u) => (dir > 0 ? u - b0 : b0 - u);
          const base = (u) => y0 + (y1 - y0) * (u / len);
          const A = [x0 + ux * u0, base(u0) + v(u0), z0 + uz * u0];
          const B = [x0 + ux * u1, base(u1) + v(u1), z0 + uz * u1];
          const nx = -uz, nz = ux;
          const push = (q, u, v) => {
            mallaPos.push(q[0], q[1], q[2]);
            mallaNor.push(nx, 0, nz);
            mallaCol.push(0.72, 0.76, 0.78);
            mallaUv.push(u, v);
          };
          push(A, u0 * 0.7, v(u0) * 0.7); push(B, u1 * 0.7, v(u1) * 0.7); push([B[0], B[1] + w, B[2]], u1 * 0.7, v(u1) * 0.7 + 0.04);
          push(A, u0 * 0.7, v(u0) * 0.7); push([B[0], B[1] + w, B[2]], u1 * 0.7, v(u1) * 0.7 + 0.04); push([A[0], A[1] + w, A[2]], u0 * 0.7, v(u0) * 0.7 + 0.04);
        }
      }
    }
  }
  return postes;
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
  const dx = poly[1][0] - poly[0][0], dz = poly[1][1] - poly[0][1];
  const yaw = yawDe(dx, dz);
  const largo = Math.hypot(poly[1][0] - poly[0][0], poly[1][1] - poly[0][1]);
  const ancho = Math.hypot(poly[3][0] - poly[0][0], poly[3][1] - poly[0][1]);
  const co = Math.cos(yaw), si = Math.sin(yaw);
  acc.caja(cx, y + alto + 0.1, cz, largo / 2 + 0.8, 0.08, 0.08, yaw, C.metal);
  acc.caja(cx, y + alto + 0.1, cz, 0.08, 0.08, ancho / 2 + 0.8, yaw, C.metal);
  for (let i = -3; i <= 3; i++) {
    const ox = co * (i * largo / 7), oz = -si * (i * largo / 7);
    acc.caja(cx + ox, y + alto + 0.72, cz + oz, 0.055, 0.055, ancho / 2 + 0.55, yaw, C.metalOsc);
    acc.caja(cx + ox, y + alto + 0.38, cz + oz, 0.04, 0.34, 0.04, yaw, C.metal);
  }
  techoDosAguas(acc, cx, y + alto, cz, largo / 2 + 1.4, ancho / 2 + 1.4, yaw, 1.55, C.cubierta);
  for (let i = -4; i <= 4; i++) {
    const ox = co * (i * largo / 9), oz = -si * (i * largo / 9);
    acc.caja(cx + ox, y + alto + 0.82, cz + oz, 0.045, 0.03, ancho / 2 + 1.15, yaw, C.cubiertaBaja);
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
    for (let p = 0; p < 2; p++) {
      for (let c = 0; c < 3; c++) {
        const lx = -5.4 + c * 5.4;
        placa(acc, x, y, z, yawCarrera, lx, 4.15 + p * 2.55, 6.18, 1.45, 0.85, 0.06, C.persiana);
        placa(acc, x, y, z, yawCarrera, lx, 4.15 + p * 2.55, -6.18, 1.45, 0.85, 0.06, C.persiana);
      }
    }
    placa(acc, x, y, z, yawCarrera, -3.2, 1.7, 6.2, 1.2, 1.15, 0.08, C.vidrio);
    const [px, pz] = local(x, z, yawCarrera, -0.6, 10.2);
    const yp = sueloEn(suelo, px, pz);
    acc.caja(px, yp + 0.1, pz, 7.2, 0.05, 4.8, yawCarrera, C.plaza);
    for (let i = -3; i <= 3; i++) {
      const [jx, jz] = local(px, pz, yawCarrera, i * 1.9, 0);
      acc.caja(jx, yp + 0.13, jz, 0.04, 0.015, 4.6, yawCarrera, C.plazaJunta);
    }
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
    const cols = [C.muralA, C.muralB, C.muralC, C.muralD, C.muralE, C.muralA];
    for (let i = 0; i < 6; i++) {
      const lx = -5.8 + i * 2.05;
      placa(acc, x, y, z, yawCarrera, lx, 2.15, 3.78, 0.9, 1.7, 0.05, cols[i]);
    }
    placa(acc, x, y, z, yawCarrera, 0, 1.7, -3.78, 1.2, 1.5, 0.06, C.puerta);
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

  const esquinasAnden = [
    [366.8, -418.6, yawCarrera],
    [357.4, -404.2, yawCalle],
    [343.2, -413.6, yawCarrera],
    [353.2, -427.6, yawCalle],
  ];
  for (const [x, z, yaw] of esquinasAnden) andenEsquina(acc, suelo, x, z, yaw);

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

  const postes = [[368.4, -414.8], [359.4, -400.8], [339.5, -411.0], [340.3, -421.3], [367.0, -416.0], [349.4, -400.6]];
  for (const [x, z] of postes) {
    posteSolar(acc, choques, suelo, x, z);
    piezas.poste++;
  }

  const arboles = [[369.8, -410.6], [360.4, -402.2], [341.9, -413.2], [340.7, -420.8], [350.6, -428.4], [361.4, -431.8]];
  for (const [x, z] of arboles) {
    arbolPodado(acc, suelo, x, z);
    piezas.arbol++;
  }

  senalNomenclatura(acc, suelo, 363.6, -415.2);

  const mallaPos = [], mallaNor = [], mallaCol = [], mallaUv = [];
  piezas.posteMalla = construirCerca(acc, mallaPos, mallaNor, mallaCol, mallaUv, choques, suelo);
  piezas.columna = construirCubierta(acc, choques, suelo);

  const geometria = acc.geometria();
  const geometriaMalla = new THREE.BufferGeometry();
  geometriaMalla.setAttribute('position', new THREE.Float32BufferAttribute(mallaPos, 3));
  geometriaMalla.setAttribute('normal', new THREE.Float32BufferAttribute(mallaNor, 3));
  geometriaMalla.setAttribute('color', new THREE.Float32BufferAttribute(mallaCol, 3));
  geometriaMalla.setAttribute('uv', new THREE.Float32BufferAttribute(mallaUv, 2));
  geometriaMalla.computeBoundingSphere();

  return {
    geometria,
    geometriaMalla,
    choques,
    piezas,
    triangulos: geometria.attributes.position.count / 3 + mallaPos.length / 9,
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

export function crearMaterialMallaCruce(calidad) {
  return crearMaterialMalla(calidad);
}
