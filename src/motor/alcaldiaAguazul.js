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
  ladrillo: 0xb56a48,
  ladrilloOsc: 0x8d4c34,
  concreto: 0xc5c2b8,
  cubierta: 0xd8d4c8,
  metal: 0xd5dbe0,
  vidrio: 0x7fa0b4,
  reja: 0x1a1c1e,
  verde: 0x3f8a4a,
  azul: 0x3d7ea6,
  solar: 0x1c2c4a,
  baldosa: 0xb5523a,
  pasto: 0x5d8a45,
  asta: 0xcfd4d8,
  bandera: 0xf0c21e,
  monumento: 0xf2f1ea,
  palma: 0x2f6b38,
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
    this.quad(v[4], v[5], v[6], v[7], col);
    this.quad(v[0], v[3], v[2], v[1], col);
    this.quad(v[0], v[1], v[5], v[4], col);
    this.quad(v[1], v[2], v[6], v[5], col);
    this.quad(v[2], v[3], v[7], v[6], col);
    this.quad(v[3], v[0], v[4], v[7], col);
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
  // Calle 11: de Carrera 12 hacia Carrera 11. +v apunta hacia esa calle.
  const a = ALCALDIA_AGUAZUL.manzana[0], b = ALCALDIA_AGUAZUL.manzana[1];
  const ux = b[0] - a[0], uz = b[1] - a[1];
  const l = Math.hypot(ux, uz) || 1;
  const uxn = ux / l, uzn = uz / l;
  let vx = -uzn, vz = uxn;
  const cx = ALCALDIA_AGUAZUL.manzana.reduce((s, p) => s + p[0], 0) / 4;
  const cz = ALCALDIA_AGUAZUL.manzana.reduce((s, p) => s + p[1], 0) / 4;
  if ((452.2 - cx) * vx + (250.05 - cz) * vz < 0) {
    vx = -vx;
    vz = -vz;
  }
  return { ux: uxn, uz: uzn, vx, vz, yaw: Math.atan2(vx, vz) };
}

function mundo(ox, oz, u, v, yaw) {
  const e = ejes();
  return [ox + u * e.ux + v * e.vx, oz + u * e.uz + v * e.vz];
}

function agregarPalma(acc, x, y, z, esc = 1) {
  acc.caja(x, y + 2.4 * esc, z, 0.12 * esc, 2.4 * esc, 0.12 * esc, 0, 0x6b4a2a);
  acc.caja(x, y + 5.0 * esc, z, 1.5 * esc, 0.18 * esc, 1.5 * esc, 0.4, C.palma);
}

/**
 * Construye el conjunto. `alturaFn(x,z)` da el suelo.
 * Devuelve geometría fusionada, colisiones y un recuento de piezas.
 */
export function construirAlcaldiaAguazul(alturaFn = () => 0) {
  const acc = new Acum();
  const choques = [];
  const piezas = {};
  const marca = (k) => { piezas[k] = (piezas[k] || 0) + 1; };
  const { yaw } = ejes();
  void yaw;
  const y0 = alturaFn(ALCALDIA_AGUAZUL.x, ALCALDIA_AGUAZUL.z);

  const OX = 436.0, OZ = 264.9;
  const poner = (u, v, hx, hy, hz, col, y = y0) => {
    const [x, z] = mundo(OX, OZ, u, v, yaw);
    acc.caja(x, y + hy, z, hx, hy, hz, yaw, col);
    return [x, z];
  };

  // --- Edificio principal de ladrillo, silueta escalonada, frente a Calle 11 ---
  const base = poner(0, 0, 16.5, 3.3, 9.2, C.ladrillo);
  marca('principal');
  poner(0, 0.2, 15.2, 3.15, 8.4, C.ladrilloOsc, y0 + 6.6);
  poner(-4.2, 0.4, 8.4, 2.7, 7.2, C.ladrillo, y0 + 12.9);
  poner(6.8, -0.6, 6.2, 2.35, 6.4, C.ladrillo, y0 + 12.9);
  // Voladizos y aleros
  poner(0, 8.6, 17.2, 0.22, 1.5, C.ladrilloOsc, y0 + 6.45);
  poner(0, 8.4, 16.4, 0.22, 1.4, C.ladrilloOsc, y0 + 12.75);
  poner(-4.2, 7.2, 9.0, 0.2, 1.2, C.ladrilloOsc, y0 + 18.2);
  // Cubierta plana y penthouse con antena
  poner(-1.2, -0.4, 7.4, 0.18, 5.6, C.cubierta, y0 + 18.35);
  poner(-1.0, -0.2, 4.6, 2.15, 3.6, C.ladrillo, y0 + 18.5);
  poner(-1.0, -0.2, 5.0, 0.16, 4.0, C.cubierta, y0 + 22.7);
  const [ax, az] = mundo(OX, OZ, -1.0, -0.2, yaw);
  acc.caja(ax, y0 + 26.4, az, 0.08, 3.6, 0.08, 0, C.asta);
  acc.caja(ax, y0 + 29.6, az, 0.7, 0.08, 0.08, 0, C.metal);
  marca('antena');
  // Columnas del pórtico
  for (const u of [-6.5, -2.2, 2.2, 6.5]) {
    poner(u, 8.9, 0.28, 3.15, 0.28, C.concreto);
    marca('columna');
  }
  // Ventanas
  for (const piso of [1.7, 8.1, 14.4]) {
    for (const u of [-12, -7.5, -3, 1.5, 6, 10.5]) {
      poner(u, 9.15, 1.15, 0.85, 0.08, C.vidrio, y0 + piso);
    }
  }
  // Entrada de vidrio y letrero
  poner(0, 9.35, 2.4, 1.7, 0.1, C.vidrio, y0 + 0.15);
  poner(0, 9.55, 3.3, 0.28, 0.08, C.concreto, y0 + 3.55);
  marca('entrada');

  choques.push({ clave: 'alcaldia', x: base[0], y: y0, z: base[1], hx: 16.8, hz: 9.6, yaw, y0: y0 - 0.4, y1: y0 + 23 });

  // Cerramiento de la Alcaldía hacia Calle 11: ladrillo, reja negra y portón.
  // El resto de la manzana queda abierto para el edificio en L y los anexos.
  const frenteA = mundo(OX, OZ, -18.5, 14.6, yaw);
  const frenteB = mundo(OX, OZ, 18.5, 14.6, yaw);
  const ladoIzq = mundo(OX, OZ, -18.5, 3.2, yaw);
  const ladoDer = mundo(OX, OZ, 18.5, 4.8, yaw);
  const tramosCerca = [
    [ladoIzq, frenteA, false],
    [frenteA, frenteB, true],
    [frenteB, ladoDer, false],
  ];
  for (const [a, b, esFrente] of tramosCerca) {
    const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const largo = Math.hypot(dx, dz);
    const yawC = Math.atan2(dx, dz);
    const y = alturaFn(mx, mz);
    if (esFrente) {
      const ux = dx / largo, uz = dz / largo;
      const ala = largo * 0.34;
      acc.caja(mx - ux * largo * 0.28, y + 0.72, mz - uz * largo * 0.28, 0.24, 0.72, ala / 2, yawC, C.ladrillo);
      acc.caja(mx + ux * largo * 0.28, y + 0.72, mz + uz * largo * 0.28, 0.24, 0.72, ala / 2, yawC, C.ladrillo);
      acc.caja(mx - ux * largo * 0.28, y + 1.7, mz - uz * largo * 0.28, 0.05, 0.7, ala / 2, yawC, C.reja);
      acc.caja(mx + ux * largo * 0.28, y + 1.7, mz + uz * largo * 0.28, 0.05, 0.7, ala / 2, yawC, C.reja);
      acc.caja(mx, y + 1.55, mz, 0.05, 0.85, 1.7, yawC, C.reja);
      marca('porton');
      choques.push({ clave: 'cerca', x: mx - ux * largo * 0.28, y, z: mz - uz * largo * 0.28, hx: 0.28, hz: ala / 2, yaw: yawC, y0: y - 0.4, y1: y + 2.2 });
      choques.push({ clave: 'cerca', x: mx + ux * largo * 0.28, y, z: mz + uz * largo * 0.28, hx: 0.28, hz: ala / 2, yaw: yawC, y0: y - 0.4, y1: y + 2.2 });
    } else {
      acc.caja(mx, y + 0.55, mz, 0.22, 0.55, largo / 2, yawC, C.ladrillo);
      acc.caja(mx, y + 1.5, mz, 0.05, 0.62, largo / 2, yawC, C.reja);
      choques.push({ clave: 'cerca', x: mx, y, z: mz, hx: 0.28, hz: largo / 2, yaw: yawC, y0: y - 0.4, y1: y + 2.2 });
    }
    marca('cerramiento');
  }

  // Plaza, baldosa roja, jardines, palmas, banderas y monumento
  const [px, pz] = mundo(OX, OZ, 0, 11.4, yaw);
  const yp = alturaFn(px, pz);
  acc.caja(px, yp + 0.06, pz, 14, 0.06, 8.5, yaw, C.baldosa);
  acc.caja(px, yp + 0.08, pz, 4.2, 0.05, 2.4, yaw, C.pasto);
  marca('plaza');
  agregarPalma(acc, px - 6, yp, pz + 2, 1.05);
  agregarPalma(acc, px + 6.5, yp, pz + 1.5, 0.95);
  agregarPalma(acc, px - 2, yp, pz + 5, 1.1);
  marca('palma');
  acc.caja(px + 8.5, yp + 1.1, pz - 1, 0.7, 1.1, 0.7, yaw, C.monumento);
  acc.caja(px + 8.5, yp + 2.5, pz - 1, 0.28, 0.45, 0.22, yaw, C.monumento);
  marca('monumento');
  for (const [du, col] of [[-3.2, 0xf0c21e], [0, 0xf2c200], [3.2, 0x2e8b57]]) {
    const [fx, fz] = mundo(px, pz, du, -3.4, yaw);
    acc.caja(fx, yp + 3.1, fz, 0.05, 3.1, 0.05, 0, C.asta);
    acc.caja(fx + 0.7, yp + 5.5, fz, 0.7, 0.4, 0.03, yaw, col);
    marca('bandera');
  }

  // Anexos de cubierta verde y azul
  const [gx, gz] = mundo(408.0, 312.0, 0, 0, yaw);
  const yg = alturaFn(gx, gz);
  acc.caja(gx, yg + 2.3, gz, 9.5, 2.3, 6.2, yaw, C.ladrillo);
  acc.caja(gx, yg + 4.7, gz, 9.8, 0.16, 6.5, yaw, C.verde);
  choques.push({ clave: 'anexoVerde', x: gx, y: yg, z: gz, hx: 9.6, hz: 6.3, yaw, y0: yg - 0.4, y1: yg + 4.9 });
  marca('anexoVerde');
  const [bx, bz] = mundo(424.0, 326.0, 0, 0, yaw);
  const yb = alturaFn(bx, bz);
  acc.caja(bx, yb + 2.1, bz, 11.2, 2.1, 4.4, yaw, C.concreto);
  acc.caja(bx, yb + 4.3, bz, 11.5, 0.16, 4.7, yaw, C.azul);
  choques.push({ clave: 'anexoAzul', x: bx, y: yb, z: bz, hx: 11.3, hz: 4.5, yaw, y0: yb - 0.4, y1: yb + 4.5 });
  marca('anexoAzul');

  // Parqueadero con filas de paneles solares
  const [sx, sz] = mundo(444.0, 318.0, 0, 0, yaw);
  const ys = alturaFn(sx, sz);
  acc.caja(sx, ys + 0.05, sz, 16, 0.05, 9, yaw, 0x6a6d70);
  for (const fila of [-4.2, 0, 4.2]) {
    for (let k = -6; k <= 6; k += 3) {
      const [pxs, pzs] = mundo(sx, sz, k, fila, yaw);
      acc.caja(pxs, ys + 2.15, pzs, 1.35, 0.06, 0.85, yaw, C.solar);
      acc.caja(pxs, ys + 1.05, pzs, 0.06, 1.05, 0.06, yaw, C.metal);
    }
  }
  marca('solares');
  choques.push({ clave: 'solar', x: sx, y: ys, z: sz, hx: 1.2, hz: 1.2, yaw, y0: ys - 0.4, y1: ys + 2.3 });

  // Edificio terminado en L, tres pisos, ladrillo y cubierta metálica clara.
  // Vanos largos de la foto, cerrados con vidrio para que se vea terminado.
  const LX = 392.0, LZ = 286.0;
  const [lx, lz] = mundo(LX, LZ, 0, 0, yaw);
  const yl = alturaFn(lx, lz);
  const altoPiso = 3.15;
  const altoL = altoPiso * 3;
  acc.caja(lx, yl + altoL / 2, lz, 12.4, altoL / 2, 6.1, yaw, C.ladrillo);
  const [lx2, lz2] = mundo(LX, LZ, -7.1, 8.6, yaw);
  acc.caja(lx2, yl + altoL / 2, lz2, 5.3, altoL / 2, 8.5, yaw, C.ladrillo);
  for (let piso = 1; piso <= 3; piso++) {
    const yLosa = yl + piso * altoPiso;
    acc.caja(lx, yLosa, lz, 12.55, 0.08, 6.25, yaw, C.concreto);
    acc.caja(lx2, yLosa, lz2, 5.45, 0.08, 8.65, yaw, C.concreto);
  }
  acc.caja(lx, yl + altoL + 0.28, lz, 13.15, 0.22, 6.8, yaw, C.metal);
  acc.caja(lx2, yl + altoL + 0.28, lz2, 6.0, 0.22, 9.2, yaw, C.metal);
  marca('edificioL');
  const vidrioL = 0x8eb4c6;
  const ponerVentana = (u, v, hx, hy, hz, piso) => {
    const [vx, vz] = mundo(LX, LZ, u, v, yaw);
    acc.caja(vx, yl + piso * altoPiso + 1.55, vz, hx, hy, hz, yaw, vidrioL);
    marca('ventanaL');
  };
  for (let piso = 0; piso < 3; piso++) {
    for (const u of [-8.2, -2.6, 3.0, 8.4]) ponerVentana(u, 6.18, 1.85, 0.62, 0.07, piso);
    for (const u of [-8.2, -2.6, 3.0, 8.4]) ponerVentana(u, -6.18, 1.85, 0.62, 0.07, piso);
    for (const v of [-3.2, 0.4, 3.6]) ponerVentana(12.48, v, 0.07, 0.62, 1.35, piso);
    for (const v of [5.2, 9.0, 12.6]) ponerVentana(-12.48, v, 0.07, 0.62, 1.45, piso);
    for (const u of [-10.4, -7.2, -4.0]) ponerVentana(u, 17.18, 1.2, 0.62, 0.07, piso);
  }
  choques.push({ clave: 'edificioL', x: lx, y: yl, z: lz, hx: 12.6, hz: 6.3, yaw, y0: yl - 0.4, y1: yl + altoL + 0.4 });
  choques.push({ clave: 'edificioL2', x: lx2, y: yl, z: lz2, hx: 5.5, hz: 8.7, yaw, y0: yl - 0.4, y1: yl + altoL + 0.4 });

  // Los árboles de la calle se conservan de la cartografía; aquí solo palmas de la plaza.

  const geometria = acc.geometria();
  return {
    geometria,
    choques,
    piezas,
    triangulos: geometria.attributes.position.count / 3,
    origen: { x: ALCALDIA_AGUAZUL.x, z: ALCALDIA_AGUAZUL.z, y: y0 },
  };
}

export function crearMaterialAlcaldia(calidad) {
  const opts = { vertexColors: true, roughness: 0.78, metalness: 0.06 };
  const m = calidad?.id === 'bajo' && !calidad?.altoMovil
    ? new THREE.MeshLambertMaterial({ vertexColors: true })
    : new THREE.MeshStandardMaterial(opts);
  m.userData.orden = 8;
  return m;
}
