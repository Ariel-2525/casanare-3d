import * as THREE from 'three';
import { puntoEnAnillo } from './proyeccion.js';

/**
 * Alcaldía Municipal de Aguazul y el edificio en L de la misma manzana.
 * Manzana entre Calle 11, Calle 10, Carrera 11 y Carrera 12.
 */

export const ALCALDIA_AGUAZUL = {
  id: 'alcaldia-aguazul',
  ciudad: 'aguazul',
  nombre: 'Alcaldía Municipal de Aguazul',
  lat: 5.1682071,
  lon: -72.5467673,
  x: 453.7,
  z: 284.2,
  radioCarga: 230,
  celdas: ['1_0', '1_1', '2_0', '2_1'],
  manzana: [
    [417.1, 204.3],
    [487.3, 295.8],
    [419.0, 354.9],
    [343.2, 275.8],
  ],
};

const C = {
  ladrillo: 0xd08968,
  ladrilloOsc: 0xb56a4c,
  concreto: 0xe4dccb,
  cubierta: 0xf0ebe2,
  metal: 0xe8eef1,
  metalOsc: 0xb7c2c8,
  vidrio: 0x2f4a58,
  marco: 0x3d2c26,
  reja: 0x14171b,
  verde: 0x3f8a4a,
  azul: 0x3d7ea6,
  solar: 0x1c2c4a,
  baldosa: 0xb5523a,
  pasto: 0x5d8a45,
  asta: 0xd5dbe0,
  monumento: 0xf2f1ea,
  palma: 0x2f6b38,
  blanco: 0xf4f1ea,
  muroL: 0xc98468,
  muroLBase: 0x9a5640,
};

class Acum {
  constructor(conUv = false) {
    this.p = [];
    this.n = [];
    this.c = [];
    this.uv = conUv ? [] : null;
  }
  tri(a, b, c, col) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l; ny /= l; nz /= l;
    const color = new THREE.Color(this.uv ? 0xffffff : col);
    const ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz);
    for (const q of [a, b, c]) {
      this.p.push(q[0], q[1], q[2]);
      this.n.push(nx, ny, nz);
      this.c.push(color.r, color.g, color.b);
      if (this.uv) {
        if (ay >= ax && ay >= az) this.uv.push(q[0] * 0.42, q[2] * 0.42);
        else if (ax >= az) this.uv.push(q[2] * 0.42, q[1] * 0.42);
        else this.uv.push(q[0] * 0.42, q[1] * 0.42);
      }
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
  cilindro(cx, cy, cz, radio, alto, col, lados = 12) {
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
    if (this.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.computeBoundingSphere();
    return g;
  }
}

export function enManzanaAlcaldia(x, z) {
  return puntoEnAnillo(x, z, ALCALDIA_AGUAZUL.manzana);
}

export function cercaDelBordeAlcaldia(x, z, metros = 8) {
  const anillo = ALCALDIA_AGUAZUL.manzana;
  if (!puntoEnAnillo(x, z, anillo)) return false;
  for (let i = 0; i < anillo.length; i++) {
    const a = anillo[i], b = anillo[(i + 1) % anillo.length];
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const l2 = dx * dx + dz * dz;
    const t = l2 > 0 ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2)) : 0;
    if (Math.hypot(x - (a[0] + t * dx), z - (a[1] + t * dz)) < metros) return true;
  }
  return false;
}

export function edificioEnAlcaldia(anillo) {
  if (!anillo?.length) return false;
  let x = 0, z = 0;
  for (const p of anillo) { x += p[0]; z += p[1]; }
  return enManzanaAlcaldia(x / anillo.length, z / anillo.length);
}

function ejes() {
  // Calle 11, de Carrera 12 hacia Carrera 11. +v apunta a esa calle.
  const ax = 409.8, az = 211.6, bx = 456.1, bz = 262.0;
  const ux = bx - ax, uz = bz - az;
  const l = Math.hypot(ux, uz) || 1;
  const uxn = ux / l, uzn = uz / l;
  let vx = -uzn, vz = uxn;
  const cx = ALCALDIA_AGUAZUL.manzana.reduce((s, p) => s + p[0], 0) / 4;
  const cz = ALCALDIA_AGUAZUL.manzana.reduce((s, p) => s + p[1], 0) / 4;
  if ((417.1 - cx) * vx + (204.3 - cz) * vz < 0) {
    vx = -vx;
    vz = -vz;
  }
  return { ux: uxn, uz: uzn, vx, vz, yaw: Math.atan2(vx, vz) };
}

function distSeg(px, pz, a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const l2 = dx * dx + dz * dz;
  const t = l2 > 0 ? Math.max(0, Math.min(1, ((px - a[0]) * dx + (pz - a[1]) * dz) / l2)) : 0;
  return Math.hypot(px - (a[0] + t * dx), pz - (a[1] + t * dz));
}

function origenAlcaldia() {
  const e = ejes();
  // Dos ejes de Calle 11 bordean la cuadra. El frente se retira del más cercano.
  const calle11 = [
    [[409.8, 211.6], [456.1, 262.0]],
    [[470.6, 262.0], [417.1, 204.3]],
    [[445.1, 250.0], [487.3, 295.8]],
  ];
  const carrera12 = [[[357.5, 262.0], [417.1, 204.3]], [[417.1, 204.3], [518.0, 108.3]]];
  const distMin = (x, z, segs) => Math.min(...segs.map(([a, b]) => distSeg(x, z, a, b)));
  let ox = 417.1 + e.ux * 34 - e.vx * 36;
  let oz = 204.3 + e.uz * 34 - e.vz * 36;
  for (let i = 0; i < 8; i++) {
    const frente = [ox + e.vx * 14.85, oz + e.vz * 14.85];
    const lado = [ox - e.ux * 21.4, oz - e.uz * 21.4];
    const faltaFrente = 14.8 - distMin(frente[0], frente[1], calle11);
    const faltaLado = 11.4 - distMin(lado[0], lado[1], carrera12);
    if (faltaFrente > 0.05) {
      ox -= e.vx * faltaFrente;
      oz -= e.vz * faltaFrente;
    }
    if (faltaLado > 0.05) {
      ox += e.ux * faltaLado;
      oz += e.uz * faltaLado;
    }
    if (faltaFrente <= 0.05 && faltaLado <= 0.05) break;
  }
  return [ox, oz];
}

function mundo(ox, oz, u, v) {
  const e = ejes();
  return [ox + u * e.ux + v * e.vx, oz + u * e.uz + v * e.vz];
}

function agregarPalma(acc, x, y, z, esc = 1) {
  acc.cilindro(x, y + 2.4 * esc, z, 0.15 * esc, 4.8 * esc, 0x6b4a2a, 7);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    acc.caja(
      x + Math.cos(a) * 1.2 * esc,
      y + 4.95 * esc,
      z + Math.sin(a) * 1.2 * esc,
      1.35 * esc,
      0.05 * esc,
      0.2 * esc,
      a,
      C.palma,
    );
  }
}

function texturaLadrillo() {
  if (typeof document === 'undefined') return null;
  const lado = 512;
  const canvas = document.createElement('canvas');
  canvas.width = lado;
  canvas.height = lado;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#c9a08c';
  ctx.fillRect(0, 0, lado, lado);
  const filas = 36;
  const alto = lado / filas;
  const ancho = 38;
  for (let f = 0; f < filas; f++) {
    const despl = (f % 2) * (ancho * 0.5);
    for (let x = -ancho; x < lado + ancho; x += ancho) {
      const n = (f * 19 + x * 11) % 28;
      const r = 186 + n;
      const g = 112 + Math.round(n * 0.42);
      const b = 82 + Math.round(n * 0.28);
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fillRect(x + despl + 1.2, f * alto + 1.15, ancho - 2.4, alto - 2.3);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Construye el conjunto. `alturaFn(x,z)` da el suelo.
 * Devuelve geometría fusionada, colisiones y un recuento de piezas.
 */
export function construirAlcaldiaAguazul(alturaFn = () => 0) {
  const ladrillo = new Acum(true);
  const acc = new Acum(false);
  const choques = [];
  const piezas = {};
  const marca = (k, n = 1) => { piezas[k] = (piezas[k] || 0) + n; };
  const { yaw } = ejes();
  const y0 = alturaFn(ALCALDIA_AGUAZUL.x, ALCALDIA_AGUAZUL.z);

  const [OX, OZ] = origenAlcaldia();
  const cajaMundo = (dest, u, v, hx, hy, hz, col, yBase, altoCentro) => {
    const [x, z] = mundo(OX, OZ, u, v);
    dest.caja(x, yBase + altoCentro, z, hx, hy, hz, yaw, col);
    return [x, z];
  };
  const ponerL = (u, v, hx, hy, hz, col, y = y0) => cajaMundo(ladrillo, u, v, hx, hy, hz, col, y, hy);
  const poner = (u, v, hx, hy, hz, col, y = y0) => cajaMundo(acc, u, v, hx, hy, hz, col, y, hy);

  const ventana = (u, v, y, ancho, alto, eje) => {
    const marco = 0.07;
    if (eje === 'v') {
      const signo = v >= 0 ? 1 : -1;
      poner(u, v - signo * 0.04, ancho / 2 + 0.08, alto / 2 + 0.08, 0.04, C.marco, y);
      poner(u, v, ancho / 2 + marco, alto / 2 + marco, 0.05, C.marco, y);
      poner(u, v + signo * 0.045, ancho / 2, alto / 2, 0.03, C.vidrio, y + 0.02);
    } else {
      const signo = u >= 0 ? 1 : -1;
      poner(u - signo * 0.04, v, 0.04, alto / 2 + 0.08, ancho / 2 + 0.08, C.marco, y);
      poner(u, v, 0.05, alto / 2 + marco, ancho / 2 + marco, C.marco, y);
      poner(u + signo * 0.045, v, 0.03, alto / 2, ancho / 2, C.vidrio, y + 0.02);
    }
    marca('ventana');
  };

  const alero = (u, v, hx, hz, y) => {
    ponerL(u, v, hx, 0.22, hz, C.ladrillo, y);
    ponerL(u, v + hz - 0.04, hx + 0.18, 0.12, 0.18, C.ladrilloOsc, y + 0.28);
    poner(u, v + hz + 0.02, hx + 0.06, 0.04, 0.14, C.concreto, y - 0.02);
    marca('alero');
  };

  const celosia = (u, v, hx, y) => {
    ponerL(u, v, hx, 0.16, 0.11, C.ladrilloOsc, y);
    const n = Math.max(4, Math.floor(hx / 0.34));
    for (let i = -n; i <= n; i++) {
      ponerL(u + i * 0.34, v + 0.08, 0.065, 0.16, 0.075, C.ladrillo, y);
    }
    marca('celosia');
  };

  // --- Alcaldía: ladrillo, silueta escalonada, voladizos y aleros hacia Calle 11 ---
  // Torre izquierda, tres plantas, más alta que el ala derecha.
  ponerL(-16.4, -1.05, 5.35, 5.15, 6.35, C.ladrillo);
  alero(-16.4, 6.35, 6.45, 1.95, y0 + 3.28);
  alero(-16.4, 6.52, 6.62, 2.05, y0 + 6.62);
  alero(-16.4, 6.68, 6.78, 2.15, y0 + 10.02);
  poner(-16.4, -1.05, 5.65, 0.12, 6.65, C.cubierta, y0 + 10.3);
  celosia(-16.4, 5.55, 4.95, y0 + 3.18);
  celosia(-16.4, 5.55, 4.95, y0 + 6.52);
  celosia(-16.4, 5.55, 4.95, y0 + 9.88);
  marca('principal');

  // Ala derecha, dos plantas, más baja.
  ponerL(15.8, -0.7, 4.85, 3.28, 5.85, C.ladrillo);
  alero(15.8, 6.15, 5.85, 1.82, y0 + 3.22);
  alero(15.8, 6.32, 6.02, 1.92, y0 + 6.42);
  poner(15.8, -0.7, 5.15, 0.12, 6.15, C.cubierta, y0 + 6.56);
  celosia(15.8, 5.35, 4.45, y0 + 3.12);
  celosia(15.8, 5.35, 4.45, y0 + 6.28);

  // Planta baja central, rehundida detrás del pórtico abierto.
  const base = ponerL(0.05, -3.35, 10.15, 1.58, 3.25, C.ladrillo);
  ponerL(-9.85, -0.45, 0.48, 1.58, 3.65, C.ladrillo);
  ponerL(9.95, -0.45, 0.48, 1.58, 3.65, C.ladrillo);
  poner(0.05, 0.05, 3.35, 1.38, 0.06, C.vidrio, y0 + 0.16);

  // Voladizo del segundo cuerpo, apoyado en columnas blancas.
  ponerL(0.0, 1.95, 11.15, 1.68, 6.75, C.ladrillo, y0 + 3.16);
  alero(0.0, 9.45, 12.45, 2.25, y0 + 6.38);
  ponerL(0.0, 11.25, 12.65, 0.16, 0.26, C.ladrilloOsc, y0 + 6.88);
  celosia(0.0, 8.85, 10.45, y0 + 3.42);
  marca('voladizo');

  // Tercer cuerpo, retranqueado respecto al voladizo.
  ponerL(-1.35, -0.45, 8.15, 1.55, 4.95, C.ladrillo, y0 + 6.52);
  ponerL(8.85, -0.55, 3.15, 1.15, 4.45, C.ladrillo, y0 + 6.42);
  alero(-1.05, 5.05, 9.45, 1.48, y0 + 9.48);
  ponerL(-1.05, 6.35, 9.58, 0.14, 0.2, C.ladrilloOsc, y0 + 9.92);
  celosia(-1.05, 4.75, 7.55, y0 + 6.72);

  // Cubiertas claras y penthouse con antena de celosía.
  poner(-1.05, -0.75, 7.85, 0.12, 4.55, C.cubierta, y0 + 9.62);
  poner(8.85, -0.55, 3.35, 0.12, 4.65, C.cubierta, y0 + 8.72);
  ponerL(-0.25, -0.55, 4.65, 2.22, 3.35, C.ladrillo, y0 + 9.72);
  poner(-0.25, -0.55, 5.0, 0.13, 3.65, C.cubierta, y0 + 14.16);
  alero(-0.25, 3.15, 5.25, 0.82, y0 + 13.82);
  celosia(-0.25, 2.95, 4.25, y0 + 11.85);
  marca('penthouse');

  const [ax, az] = mundo(OX, OZ, -0.25, -0.55);
  const yAnt = y0 + 14.42;
  const altoAnt = 13.4;
  for (let i = 0; i <= 16; i++) {
    const t = i / 16;
    const yb = yAnt + t * altoAnt;
    const w = 1.62 - t * 0.52;
    acc.caja(ax, yb, az, w, 0.05, 0.05, 0, C.metalOsc);
    acc.caja(ax, yb, az, 0.05, 0.05, w, 0, C.metalOsc);
    if (i < 16) {
      acc.caja(ax, yb + 0.4, az, w * 0.92, 0.032, 0.032, Math.PI / 4, C.metalOsc);
      acc.caja(ax, yb + 0.4, az, w * 0.92, 0.032, 0.032, -Math.PI / 4, C.metalOsc);
    }
  }
  for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    acc.caja(ax + dx * 1.28, yAnt + altoAnt * 0.5, az + dz * 1.28, 0.08, altoAnt * 0.5, 0.08, 0, C.asta);
  }
  acc.caja(ax, yAnt + altoAnt + 0.95, az, 0.05, 0.95, 0.05, 0, C.asta);
  acc.caja(ax, yAnt + altoAnt * 0.72, az, 2.15, 0.04, 0.04, 0.4, C.metal);
  acc.caja(ax + 1.1, yAnt + altoAnt * 0.55, az, 0.82, 0.055, 0.055, 0.2, C.metal);
  marca('antena');

  // Pórtico abierto: columnas blancas delante del acceso, visibles desde la calle.
  for (const u of [-7.4, -3.7, 0, 3.7, 7.4]) {
    const [cx, cz] = mundo(OX, OZ, u, 11.15);
    acc.cilindro(cx, y0 + 1.62, cz, 0.64, 3.24, 0xffffff, 16);
    acc.caja(cx, y0 + 3.34, cz, 0.78, 0.12, 0.78, yaw, 0xffffff);
    acc.cilindro(cx, y0 + 0.12, cz, 0.74, 0.24, 0xffffff, 12);
    marca('columna');
  }
  poner(0.0, 10.35, 8.75, 0.14, 1.62, 0xf7f4ee, y0 + 3.12);
  poner(0.1, 0.25, 1.62, 1.32, 0.06, C.vidrio, y0 + 0.14);
  poner(-2.65, 0.18, 0.72, 1.18, 0.05, C.vidrio, y0 + 0.18);
  poner(2.85, 0.18, 0.72, 1.18, 0.05, C.vidrio, y0 + 0.18);
  poner(0.05, 9.75, 3.55, 0.06, 1.95, C.baldosa, y0);
  marca('entrada');

  // Ventanas estrechas, como en la fachada real.
  for (const piso of [1.42, 4.72, 8.05]) {
    for (const u of [-18.3, -16.4, -14.5]) ventana(u, 5.55, y0 + piso, 0.46, 1.48, 'v');
  }
  for (const piso of [1.32, 4.52]) {
    for (const u of [13.2, 15.8, 18.3]) ventana(u, 5.35, y0 + piso, 0.72, 1.18, 'v');
  }
  for (const u of [-6.6, -3.9, 4.3, 7.0]) ventana(u, 0.05, y0 + 1.22, 0.92, 1.18, 'v');
  for (const u of [-7.8, -4.6, -1.5, 1.6, 4.7, 7.8]) ventana(u, 8.85, y0 + 4.78, 0.98, 1.18, 'v');
  for (const u of [-5.9, -2.95, 0.05, 3.05]) ventana(u, 4.75, y0 + 8.05, 0.88, 1.12, 'v');
  ventana(-0.25, 2.95, y0 + 12.15, 1.08, 1.05, 'v');
  ventana(-2.55, 2.95, y0 + 12.15, 0.78, 1.05, 'v');
  ventana(1.95, 2.95, y0 + 12.15, 0.78, 1.05, 'v');
  for (const v of [-4.8, -1.7, 1.5]) ventana(-21.85, v, y0 + 1.95, 0.78, 1.18, 'u');
  for (const v of [-4.8, -1.7, 1.5]) ventana(-21.85, v, y0 + 5.25, 0.78, 1.12, 'u');
  for (const v of [-4.8, -1.7, 1.5]) ventana(-21.85, v, y0 + 8.45, 0.78, 1.05, 'u');
  for (const piso of [1.42, 4.72, 8.05]) {
    for (const u of [-18.3, -16.4, -14.5]) ventana(u, -7.45, y0 + piso, 0.46, 1.28, 'v');
  }
  for (const piso of [1.32, 4.52]) {
    for (const u of [13.2, 15.8, 18.3]) ventana(u, -6.65, y0 + piso, 0.62, 1.08, 'v');
  }
  for (const v of [-4.6, -1.6, 1.4]) ventana(20.75, v, y0 + 1.85, 0.7, 1.08, 'u');
  for (const v of [-4.6, -1.6, 1.4]) ventana(20.75, v, y0 + 4.95, 0.7, 1.02, 'u');
  for (const u of [-6.2, -2.1, 2.0, 6.1]) ventana(u, -6.7, y0 + 4.85, 0.82, 1.05, 'v');
  for (const u of [-4.4, -0.4, 3.6]) ventana(u, -5.5, y0 + 8.05, 0.78, 1.02, 'v');

  // Base, uniones y testeros: el volumen queda cerrado por los cuatro lados.
  ponerL(0.0, -0.4, 21.6, 0.18, 7.15, C.ladrilloOsc, y0);
  ponerL(-10.55, -0.7, 0.55, 5.05, 6.15, C.ladrillo);
  ponerL(10.55, -0.55, 0.55, 3.22, 5.65, C.ladrillo);
  ponerL(-16.4, -7.45, 5.2, 5.05, 0.22, C.ladrillo);
  ponerL(15.8, -6.65, 4.7, 3.2, 0.22, C.ladrillo);
  ponerL(0.0, -6.7, 10.0, 1.52, 0.22, C.ladrillo);
  poner(-16.4, -1.05, 5.5, 0.08, 6.5, C.cubierta, y0 + 10.18);
  poner(15.8, -0.7, 5.0, 0.08, 6.0, C.cubierta, y0 + 6.44);
  marca('cierre');

  choques.push({ clave: 'alcaldia', x: base[0], y: y0, z: base[1], hx: 20.2, hz: 9.2, yaw, y0: y0 - 0.4, y1: y0 + 17.2 });

  // Cerramiento hacia Calle 11: muro de ladrillo, reja negra y portón de dos hojas.
  const frenteA = mundo(OX, OZ, -21.4, 14.85);
  const frenteB = mundo(OX, OZ, 21.4, 14.85);
  const ladoIzq = mundo(OX, OZ, -21.4, 0.6);
  const ladoDer = mundo(OX, OZ, 21.4, 2.2);
  const tramosCerca = [
    [ladoIzq, frenteA, false],
    [frenteA, frenteB, true],
    [frenteB, ladoDer, false],
  ];
  const pilar = (x, z, y, alto = 1.32) => {
    ladrillo.caja(x, y + alto, z, 0.4, alto, 0.4, yaw, C.ladrillo);
    ladrillo.caja(x, y + alto * 2 + 0.08, z, 0.48, 0.09, 0.48, yaw, C.ladrilloOsc);
    marca('pilar');
  };
  const hojaPorton = (gx, gz, ux, uz, yawC, y, hoja) => {
    const hx = gx + ux * hoja, hz = gz + uz * hoja;
    acc.caja(hx, y + 2.48, hz, 0.05, 0.05, 1.22, yawC, C.reja);
    acc.caja(hx, y + 1.32, hz, 0.042, 0.042, 1.22, yawC, C.reja);
    acc.caja(hx, y + 0.22, hz, 0.05, 0.05, 1.22, yawC, C.reja);
    acc.caja(hx - ux * 1.22, y + 1.35, hz - uz * 1.22, 0.048, 1.25, 0.048, yawC, C.reja);
    acc.caja(hx + ux * 1.22, y + 1.35, hz + uz * 1.22, 0.048, 1.25, 0.048, yawC, C.reja);
    for (let k = -8; k <= 8; k++) {
      acc.caja(hx + ux * k * 0.14, y + 1.35, hz + uz * k * 0.14, 0.03, 1.18, 0.03, yawC, C.reja);
    }
  };
  for (const [a, b, esFrente] of tramosCerca) {
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const largo = Math.hypot(dx, dz);
    const ux = dx / largo, uz = dz / largo;
    const yawC = Math.atan2(dx, dz);
    const nPil = Math.max(2, Math.round(largo / 2.45));
    for (let i = 0; i <= nPil; i++) {
      const t = i / nPil;
      const x = a[0] + dx * t, z = a[1] + dz * t;
      const enPorton = esFrente && Math.abs(t - 0.5) < 0.08;
      if (!enPorton) pilar(x, z, alturaFn(x, z));
    }
    const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
    const y = alturaFn(mx, mz);
    if (esFrente) {
      const ala = largo * 0.372;
      ladrillo.caja(mx - ux * largo * 0.298, y + 0.58, mz - uz * largo * 0.298, 0.26, 0.58, ala / 2, yawC, C.ladrillo);
      ladrillo.caja(mx + ux * largo * 0.298, y + 0.58, mz + uz * largo * 0.298, 0.26, 0.58, ala / 2, yawC, C.ladrillo);
      const barras = Math.max(16, Math.round(ala / 0.18));
      for (let i = 0; i <= barras; i++) {
        const t = -ala / 2 + (ala * i) / barras;
        acc.caja(mx - ux * largo * 0.298 + ux * t, y + 1.78, mz - uz * largo * 0.298 + uz * t, 0.036, 1.16, 0.036, yawC, C.reja);
        acc.caja(mx + ux * largo * 0.298 + ux * t, y + 1.78, mz + uz * largo * 0.298 + uz * t, 0.036, 1.16, 0.036, yawC, C.reja);
      }
      acc.caja(mx - ux * largo * 0.298, y + 2.88, mz - uz * largo * 0.298, 0.045, 0.045, ala / 2, yawC, C.reja);
      acc.caja(mx + ux * largo * 0.298, y + 2.88, mz + uz * largo * 0.298, 0.045, 0.045, ala / 2, yawC, C.reja);
      acc.caja(mx - ux * largo * 0.298, y + 1.62, mz - uz * largo * 0.298, 0.036, 0.036, ala / 2, yawC, C.reja);
      acc.caja(mx + ux * largo * 0.298, y + 1.62, mz + uz * largo * 0.298, 0.036, 0.036, ala / 2, yawC, C.reja);
      pilar(mx - ux * 2.55, mz - uz * 2.55, y, 1.48);
      pilar(mx + ux * 2.55, mz + uz * 2.55, y, 1.48);
      hojaPorton(mx, mz, ux, uz, yawC, y, -1.28);
      hojaPorton(mx, mz, ux, uz, yawC, y, 1.28);
      marca('porton');
      marca('reja');
      choques.push({ clave: 'cerca', x: mx - ux * largo * 0.298, y, z: mz - uz * largo * 0.298, hx: 0.28, hz: ala / 2, yaw: yawC, y0: y - 0.4, y1: y + 2.9 });
      choques.push({ clave: 'cerca', x: mx + ux * largo * 0.298, y, z: mz + uz * largo * 0.298, hx: 0.28, hz: ala / 2, yaw: yawC, y0: y - 0.4, y1: y + 2.9 });
    } else {
      ladrillo.caja(mx, y + 0.56, mz, 0.24, 0.56, largo / 2, yawC, C.ladrillo);
      const barras = Math.max(6, Math.round(largo / 0.2));
      for (let i = 0; i <= barras; i++) {
        const t = -largo / 2 + (largo * i) / barras;
        acc.caja(a[0] + ux * (t + largo / 2), y + 1.68, a[1] + uz * (t + largo / 2), 0.034, 1.1, 0.034, yawC, C.reja);
      }
      acc.caja(mx, y + 2.72, mz, 0.042, 0.042, largo / 2, yawC, C.reja);
      acc.caja(mx, y + 1.56, mz, 0.034, 0.034, largo / 2, yawC, C.reja);
      marca('reja');
      choques.push({ clave: 'cerca', x: mx, y, z: mz, hx: 0.28, hz: largo / 2, yaw: yawC, y0: y - 0.4, y1: y + 2.8 });
    }
    marca('cerramiento');
  }

  // Plaza, baldosa, palmas laterales, banderas y monumento.
  const [px, pz] = mundo(OX, OZ, 0, 10.9);
  const yp = alturaFn(px, pz);
  acc.caja(px, yp + 0.06, pz, 16.2, 0.06, 5.6, yaw, C.baldosa);
  acc.caja(px, yp + 0.08, pz, 3.6, 0.05, 1.6, yaw, C.pasto);
  marca('plaza');
  agregarPalma(acc, px - 13.1, yp, pz - 1.5, 0.72);
  agregarPalma(acc, px + 13.2, yp, pz - 1.4, 0.7);
  marca('palma');
  for (const u of [-18, -12, -6, 0, 6, 12, 18]) {
    const [tx, tz] = mundo(OX, OZ, u, 18.6);
    agregarPalma(acc, tx, alturaFn(tx, tz), tz, 0.62);
  }
  for (const v of [2, 8, 14]) {
    const [tx, tz] = mundo(OX, OZ, -25.2, v);
    agregarPalma(acc, tx, alturaFn(tx, tz), tz, 0.6);
  }
  marca('arbol');
  acc.caja(px + 8.9, yp + 1.05, pz - 1.4, 0.65, 1.05, 0.65, yaw, C.monumento);
  acc.caja(px + 8.9, yp + 2.35, pz - 1.4, 0.22, 0.38, 0.16, yaw, C.monumento);
  marca('monumento');
  for (const [du, col] of [[-3.4, 0xf0c21e], [0, 0xf2c200], [3.4, 0x2e8b57]]) {
    const [fx, fz] = mundo(px, pz, du, -3.2);
    acc.caja(fx, yp + 3.05, fz, 0.045, 3.05, 0.045, 0, C.asta);
    acc.caja(fx + 0.65, yp + 5.4, fz, 0.65, 0.38, 0.03, yaw, col);
    marca('bandera');
  }

  // Anexos de cubierta verde y azul.
  const [gx, gz] = mundo(408.0, 312.0, 0, 0);
  const yg = alturaFn(gx, gz);
  ladrillo.caja(gx, yg + 2.3, gz, 9.5, 2.3, 6.2, yaw, C.ladrillo);
  acc.caja(gx, yg + 4.7, gz, 9.8, 0.16, 6.5, yaw, C.verde);
  choques.push({ clave: 'anexoVerde', x: gx, y: yg, z: gz, hx: 9.6, hz: 6.3, yaw, y0: yg - 0.4, y1: yg + 4.9 });
  marca('anexoVerde');
  const [bx, bz] = mundo(424.0, 326.0, 0, 0);
  const yb = alturaFn(bx, bz);
  acc.caja(bx, yb + 2.1, bz, 11.2, 2.1, 4.4, yaw, C.concreto);
  acc.caja(bx, yb + 4.3, bz, 11.5, 0.16, 4.7, yaw, C.azul);
  choques.push({ clave: 'anexoAzul', x: bx, y: yb, z: bz, hx: 11.3, hz: 4.5, yaw, y0: yb - 0.4, y1: yb + 4.5 });
  marca('anexoAzul');

  // Parqueadero con paneles solares.
  const [sx, sz] = mundo(444.0, 318.0, 0, 0);
  const ys = alturaFn(sx, sz);
  acc.caja(sx, ys + 0.05, sz, 16, 0.05, 9, yaw, 0x6a6d70);
  for (const fila of [-4.2, 0, 4.2]) {
    for (let k = -6; k <= 6; k += 3) {
      const [pxs, pzs] = mundo(sx, sz, k, fila);
      acc.caja(pxs, ys + 2.15, pzs, 1.35, 0.06, 0.85, yaw, C.solar);
      acc.caja(pxs, ys + 1.05, pzs, 0.06, 1.05, 0.06, yaw, C.metalOsc);
    }
  }
  marca('solares');
  choques.push({ clave: 'solar', x: sx, y: ys, z: sz, hx: 1.2, hz: 1.2, yaw, y0: ys - 0.4, y1: ys + 2.3 });

  // Edificio terminado en L: ladrillo, base más oscura, cubierta metálica clara y vanos largos.
  const LX = 392.0, LZ = 286.0;
  const cajaLadrilloL = (u, v, hx, hy, hz, col, yBase, altoCentro) => {
    const [x, z] = mundo(LX, LZ, u, v);
    ladrillo.caja(x, yBase + altoCentro, z, hx, hy, hz, yaw, col);
    return [x, z];
  };
  const cajaL = (u, v, hx, hy, hz, col, yBase, altoCentro) => {
    const [x, z] = mundo(LX, LZ, u, v);
    acc.caja(x, yBase + altoCentro, z, hx, hy, hz, yaw, col);
    return [x, z];
  };
  const [lx, lz] = mundo(LX, LZ, 2.4, -5.4);
  const yl = alturaFn(lx, lz);
  const altoPiso = 3.28;
  const altoL = altoPiso * 2;
  // Ala larga y ala corta: planta en L, recodo abierto hacia el patio.
  cajaLadrilloL(2.4, -5.4, 17.4, altoL / 2, 4.25, C.muroL, yl, altoL / 2);
  cajaLadrilloL(-13.8, 8.9, 4.15, altoL / 2, 13.55, C.muroL, yl, altoL / 2);
  cajaLadrilloL(2.4, -5.4, 17.55, 0.92, 4.38, C.muroLBase, yl, 0.92);
  cajaLadrilloL(-13.8, 8.9, 4.28, 0.92, 13.68, C.muroLBase, yl, 0.92);
  cajaLadrilloL(2.4, -5.4, 17.7, 0.16, 4.5, C.muroLBase, yl, 0.16);
  cajaLadrilloL(-13.8, 8.9, 4.4, 0.16, 13.8, C.muroLBase, yl, 0.16);
  cajaLadrilloL(-9.7, -1.2, 0.28, altoL / 2, 0.28, C.muroL, yl, altoL / 2);
  const [lx2, lz2] = mundo(LX, LZ, -13.8, 8.9);
  cajaL(2.4, -5.4, 17.05, 0.08, 3.95, C.concreto, yl, altoPiso);
  cajaL(-13.8, 8.9, 3.85, 0.08, 13.25, C.concreto, yl, altoPiso);
  // Cubierta metálica clara, alero corto y nervios.
  cajaL(2.4, -5.4, 19.05, 0.24, 5.65, 0xf3f6f8, yl, altoL + 0.36);
  cajaL(-13.8, 8.9, 5.55, 0.24, 14.95, 0xf3f6f8, yl, altoL + 0.36);
  cajaL(2.4, -5.4, 18.75, 0.05, 5.35, 0xffffff, yl, altoL + 0.08);
  cajaL(-13.8, 8.9, 5.25, 0.05, 14.65, 0xffffff, yl, altoL + 0.08);
  cajaL(2.4, 0.35, 19.05, 0.16, 0.1, C.metalOsc, yl, altoL + 0.16);
  cajaL(2.4, -11.15, 19.05, 0.16, 0.1, C.metalOsc, yl, altoL + 0.16);
  cajaL(-19.45, 8.9, 0.1, 0.16, 14.95, C.metalOsc, yl, altoL + 0.16);
  cajaL(-8.15, 8.9, 0.1, 0.16, 14.95, C.metalOsc, yl, altoL + 0.16);
  for (let r = -17; r <= 17; r += 1.2) {
    cajaL(2.4 + r, -5.4, 0.035, 0.03, 4.95, 0xd5dee3, yl, altoL + 0.5);
  }
  for (let r = -13; r <= 13; r += 1.2) {
    cajaL(-13.8, 8.9 + r, 4.85, 0.03, 0.035, 0xd5dee3, yl, altoL + 0.5);
  }
  marca('edificioL');
  marca('cubiertaL');

  const vanoLargo = (u, v, ancho, eje, piso, signo) => {
    const y = yl + piso * altoPiso + 1.82;
    if (eje === 'v') {
      cajaL(u, v - signo * 0.05, ancho / 2 + 0.08, 0.86, 0.04, C.marco, y - 0.86, 0.86);
      cajaL(u, v, ancho / 2 + 0.05, 0.82, 0.045, C.marco, y - 0.82, 0.82);
      cajaL(u, v + signo * 0.035, ancho / 2, 0.7, 0.028, C.vidrio, y - 0.7, 0.7);
    } else {
      cajaL(u - signo * 0.05, v, 0.04, 0.86, ancho / 2 + 0.08, C.marco, y - 0.86, 0.86);
      cajaL(u, v, 0.045, 0.82, ancho / 2 + 0.05, C.marco, y - 0.82, 0.82);
      cajaL(u + signo * 0.035, v, 0.028, 0.7, ancho / 2, C.vidrio, y - 0.7, 0.7);
    }
    marca('ventanaL');
  };
  for (let piso = 0; piso < 2; piso++) {
    for (const u of [-9.6, 2.4, 14.4]) vanoLargo(u, -1.08, 11.2, 'v', piso, 1);
    for (const u of [-9.6, 2.4, 14.4]) vanoLargo(u, -9.72, 11.2, 'v', piso, -1);
    for (const v of [-7.9, -5.4, -2.9]) vanoLargo(19.88, v, 2.2, 'u', piso, 1);
    for (const v of [0.0, 4.4, 8.9, 13.4, 17.9]) vanoLargo(-18.02, v, 4.05, 'u', piso, -1);
    for (const u of [-16.2, -13.8, -11.4]) vanoLargo(u, 22.52, 2.1, 'v', piso, 1);
    for (const v of [1.2, 5.8, 10.4, 15.0]) vanoLargo(-9.58, v, 3.8, 'u', piso, 1);
  }
  choques.push({ clave: 'edificioL', x: lx, y: yl, z: lz, hx: 17.6, hz: 4.5, yaw, y0: yl - 0.4, y1: yl + altoL + 0.5 });
  choques.push({ clave: 'edificioL2', x: lx2, y: yl, z: lz2, hx: 4.4, hz: 13.8, yaw, y0: yl - 0.4, y1: yl + altoL + 0.5 });

  const geometriaLadrillo = ladrillo.geometria();
  const geometria = acc.geometria();
  const triangulos = (geometria.attributes.position.count + geometriaLadrillo.attributes.position.count) / 3;
  return {
    geometria,
    geometriaLadrillo,
    choques,
    piezas,
    triangulos,
    origen: { x: ALCALDIA_AGUAZUL.x, z: ALCALDIA_AGUAZUL.z, y: y0 },
  };
}

export function crearMaterialAlcaldia() {
  const m = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.62,
    metalness: 0.04,
    emissive: 0x4a4640,
    emissiveIntensity: 0.18,
  });
  m.userData.orden = 8;
  m.side = THREE.FrontSide;
  return m;
}

export function crearMaterialLadrilloAlcaldia() {
  const mapa = texturaLadrillo();
  const m = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: mapa || null,
    color: 0xffffff,
    roughness: 0.88,
    metalness: 0.02,
  });
  m.userData.orden = 8;
  m.userData.ladrillo = true;
  m.side = THREE.FrontSide;
  return m;
}
