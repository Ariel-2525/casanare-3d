import * as THREE from 'three';
import { IndiceSuperficie } from './superficie.js';
import { REJILLA, CASAS } from './intercambiadorDatos.js';

/**
 * Intercambiador vial de Aguazul: la vía terciaria que sale del sur cruza por
 * encima de la doble calzada Monterrey - Yopal y baja hacia el norte por dos ramales.
 */

export const INTERCAMBIADOR = {
  ciudad: 'aguazul',
  x: 1073.6,
  z: -1605.8,
  celdas: ['3_-7', '4_-7', '4_-6'],
  galibo: 5.4,
  losa: 1.1,
  berma: 1.6,
};

const Y_VIA = 0.1;

const EJE = [
  [1081.9, -1450.7], [1089.9, -1473.4], [1104.5, -1509.0], [1109.6, -1525.7], [1111.0, -1540.5], [1109.3, -1554.2],
  [1100.7, -1570.1], [1045.2, -1643.1], [1027.0, -1663.2], [1018.3, -1669.5], [1008.5, -1673.7], [1000.0, -1674.6],
  [991.2, -1674.8], [982.3, -1673.3], [974.3, -1670.2], [964.7, -1665.5], [959.7, -1661.8],
];
const RAMAL_OESTE = [[959.7, -1661.8], [955.2, -1658.0], [947.3, -1649.7], [941.8, -1641.0], [905.4, -1569.4], [899.0, -1559.6], [889.3, -1548.1]];
const OREJA = [
  [959.7, -1661.8], [948.9, -1639.9], [946.8, -1633.6], [946.5, -1626.6], [947.1, -1618.8], [949.6, -1610.8],
  [955.3, -1602.8], [961.6, -1597.3], [969.6, -1592.9], [978.9, -1591.4], [991.3, -1591.0], [1011.3, -1593.3],
];

const SUR = { a: [893.6, -1530.0], b: [1286.0, -1673.0] };
const NORTE = { a: [841.5, -1530.0], b: [1286.0, -1693.7] };

const RAMAL_SO = [[1039.8, -1583.2], [1061.8, -1581.2], [1068.4, -1576.8], [1074.6, -1569.5], [1078.6, -1559.6], [1081.3, -1542.2], [1081.0, -1518.5], [1078.2, -1495.7], [1072.6, -1458.9], [1067.3, -1412.7]];
const RAMAL_SE = [[1183.6, -1635.6], [1155.3, -1613.1], [1149.7, -1606.5], [1143.6, -1596.4], [1140.6, -1588.8], [1138.3, -1578.9], [1137.7, -1569.2], [1139.1, -1557.4], [1138.8, -1524.2], [1137.0, -1510.6], [1130.9, -1496.9], [1106.3, -1460.4], [1084.0, -1431.6], [1076.8, -1413.9]];
const ACCESO_1 = [[1081.9, -1450.7], [1067.3, -1412.7]];
const ACCESO_2 = [[1076.8, -1413.9], [1081.9, -1450.7]];

const BAJAS = [
  { pts: [SUR.a, [1018.0, -1575.3], [1258.2, -1662.7], SUR.b], hw: 5.3 },
  { pts: [NORTE.a, [920.4, -1559.9], [1018.0, -1595.7], [1251.3, -1681.0], NORTE.b], hw: 5.3 },
  { pts: RAMAL_SO, hw: 5.3 },
  { pts: RAMAL_SE, hw: 5.3 },
  { pts: ACCESO_1, hw: 3.7 },
  { pts: ACCESO_2, hw: 3.7 },
];

// Tramos del mapa que suben al nivel alto, identificados por sus extremos.
const ELEVADOS = [
  [959.7, -1661.8, 889.3, -1548.1], [1011.3, -1593.3, 959.7, -1661.8], [1030.0, -1659.9, 959.7, -1661.8],
  [1100.7, -1570.1, 1045.2, -1643.1], [1110.0, -1530.0, 1100.7, -1570.1], [1045.2, -1643.1, 1018.0, -1669.7],
  [1081.9, -1450.7, 1110.8, -1542.0],
];

const ZONA = [
  [870, -1540], [905, -1600], [930, -1650], [955, -1690], [1010, -1692], [1060, -1660], [1200, -1690],
  [1205, -1630], [1160, -1590], [1150, -1500], [1115, -1455], [1070, -1440], [1058, -1470], [1062, -1550], [1022, -1572],
];

export function enZonaIntercambiador(x, z) {
  if (x < 860 || x > 1210 || z < -1700 || z > -1435) return false;
  let dentro = false;
  for (let i = 0, j = ZONA.length - 1; i < ZONA.length; j = i++) {
    const [ax, az] = ZONA[i], [bx, bz] = ZONA[j];
    if ((az > z) !== (bz > z) && x < ((bx - ax) * (z - az)) / (bz - az) + ax) dentro = !dentro;
  }
  return dentro;
}

export function esCeldaIntercambiador(manifest, datos) {
  return manifest?.id === INTERCAMBIADOR.ciudad && INTERCAMBIADOR.celdas.includes(`${datos.cx}_${datos.cz}`);
}

export function esViaElevada(pts) {
  const a = pts[0], b = pts[pts.length - 1];
  return ELEVADOS.some(([x0, z0, x1, z1]) => Math.abs(a[0] - x0) < 0.2 && Math.abs(a[1] - z0) < 0.2 && Math.abs(b[0] - x1) < 0.2 && Math.abs(b[1] - z1) < 0.2);
}

/** Corredor de doble calzada unidireccional + accesos del intercambiador de Aguazul. */
export function enCorredorIntercambiador(x, z) {
  return x >= 1020 && x <= 1220 && z >= -1690 && z <= -1120;
}

/**
 * Devuelve +1 si el tramo [a -> b] pertenece a una calzada unidireccional en su propio sentido,
 * -1 si está invertido respecto al flujo real, o 0 si es una vía bidireccional normal.
 */
export function sentidoUnicoIntercambiador(manifestId, ax, az, bx, bz) {
  if (manifestId !== INTERCAMBIADOR.ciudad) return 0;
  const mx = (ax + bx) * 0.5;
  const mz = (az + bz) * 0.5;
  if (!enCorredorIntercambiador(mx, mz)) return 0;
  const dx = bx - ax;
  const dz = bz - az;
  const len = Math.hypot(dx, dz);
  if (len < 0.5) return 0;
  const ux = dx / len;
  const uz = dz / len;

  // El puente elevado (EJE) es bidireccional; solo sus accesos a nivel y la doble calzada son unidireccionales.
  if (
    distanciaLinea(mx, mz, EJE) < 4.5 &&
    distanciaLinea(ax, az, EJE) < 2.5 &&
    distanciaLinea(bx, bz, EJE) < 2.5
  ) {
    return 0;
  }

  const xCentro = 1072.0 - 0.12 * (mz + 1413.3);

  // Calzada oriental (sube hacia el norte/este: -Z / +X), RAMAL_SE y ACCESO_2
  if (
    (mz > -1415 && mx >= xCentro && mx < xCentro + 18) ||
    distanciaSeg(mx, mz, [1076.8, -1413.9], [1081.9, -1450.7]) < 4.2 ||
    distanciaLinea(mx, mz, RAMAL_SE) < 6.0 ||
    (distanciaLinea(ax, az, RAMAL_SE) < 3.0 && distanciaLinea(bx, bz, RAMAL_SE) < 3.0)
  ) {
    return uz < -0.25 ? 1 : uz > 0.25 ? -1 : 0;
  }

  // Calzada occidental (baja hacia el sur: +Z), RAMAL_SO y ACCESO_1
  if (
    (mz > -1415 && mx < xCentro && mx > xCentro - 18) ||
    distanciaLinea(mx, mz, RAMAL_SO) < 6.0 ||
    (distanciaLinea(ax, az, RAMAL_SO) < 3.0 && distanciaLinea(bx, bz, RAMAL_SO) < 3.0) ||
    distanciaSeg(mx, mz, [1081.9, -1450.7], [1067.3, -1412.7]) < 4.2
  ) {
    return uz > 0.25 ? 1 : uz < -0.25 ? -1 : 0;
  }

  return 0;
}

export function anilloEnZona(anillo) {
  let x = 0, z = 0, n = 0;
  for (const p of anillo) { x += p[0]; z += p[1]; if (enZonaIntercambiador(p[0], p[1])) n++; }
  return n >= anillo.length * 0.5 || enZonaIntercambiador(x / anillo.length, z / anillo.length);
}

export function relieve(x, z) {
  const R = REJILLA;
  const u = Math.max(0, Math.min(R.nx - 1.0001, (x - R.x0) / R.paso));
  const v = Math.max(0, Math.min(R.nz - 1.0001, (z - R.z0) / R.paso));
  const ix = Math.floor(u), iz = Math.floor(v), fx = u - ix, fz = v - iz;
  const i = iz * R.nx + ix;
  const a = R.cm[i], b = R.cm[i + 1], c = R.cm[i + R.nx], d = R.cm[i + R.nx + 1];
  const h = fx + fz <= 1 ? a + (b - a) * fx + (c - a) * fz : d + (c - d) * (1 - fx) + (b - d) * (1 - fz);
  return h / 100;
}

const color = (hex) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
const C = {
  concreto: color(0xb9bbb7),
  claro: color(0xcfd0ca),
  medio: color(0xa2a59f),
  oscuro: color(0x85888a),
  anden: color(0xc6c3ba),
  sardinel: color(0xdcdcd4),
  metal: color(0xc3c9cf),
  metalOscuro: color(0x7d858d),
  poste: color(0xd5d9dc),
  panel: color(0x1f3554),
  panelMarco: color(0xaeb6bd),
  lampara: color(0xf0ede2),
  blanco: color(0xf2f2ee),
  amarillo: color(0xf0c21e),
  junta: color(0x5d6064),
};

class Malla {
  constructor(uv) { this.p = []; this.n = []; this.c = []; this.uv = uv ? [] : null; }
  tri(a, b, c, col) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz);
    if (l < 1e-7) return;
    nx /= l; ny /= l; nz /= l;
    for (const q of [a, b, c]) {
      this.p.push(q[0], q[1], q[2]);
      this.n.push(nx, ny, nz);
      if (this.uv) this.uv.push(q[0] * col, q[2] * col);
      else this.c.push(col[0], col[1], col[2]);
    }
  }
  /** Triángulo orientado hacia la dirección `d`. */
  cara(a, b, c, d, col) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    if (nx * d[0] + ny * d[1] + nz * d[2] < 0) this.tri(a, c, b, col);
    else this.tri(a, b, c, col);
  }
  quad(a, b, c, d, dir, col) { this.cara(a, b, c, dir, col); this.cara(a, c, d, dir, col); }
  piso(a, b, c, d, col) { this.quad(a, b, c, d, ARRIBA, col); }
  geometria() {
    if (!this.p.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    if (this.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    else g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    return g;
  }
}
const ARRIBA = [0, 1, 0], ABAJO = [0, -1, 0];

const PASO_UV = 0.042;
const ASF_UV = 1 / 8;

function distanciaSeg(x, z, a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const l2 = dx * dx + dz * dz;
  let t = l2 > 0 ? ((x - a[0]) * dx + (z - a[1]) * dz) / l2 : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t);
}
function distanciaLinea(x, z, pts) {
  let d = Infinity;
  for (let i = 0; i < pts.length - 1; i++) d = Math.min(d, distanciaSeg(x, z, pts[i], pts[i + 1]));
  return d;
}
/** Distancia libre hasta la calzada baja o casa más cercana. */
function libreBajo(x, z) {
  let d = Infinity;
  for (const v of BAJAS) d = Math.min(d, distanciaLinea(x, z, v.pts) - v.hw);
  for (const [x0, z0, x1, z1] of CASAS) {
    const dx = Math.max(x0 - x, 0, x - x1), dz = Math.max(z0 - z, 0, z - z1);
    d = Math.min(d, Math.hypot(dx, dz));
  }
  return d;
}

/** Muestrea una polilínea conservando todos sus vértices. */
function muestrear(pts, paso = 4, extras = []) {
  const acum = [0];
  for (let i = 0; i < pts.length - 1; i++) acum.push(acum[i] + Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]));
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const L = acum[i + 1] - acum[i];
    const n = Math.max(1, Math.ceil(L / paso));
    const cortes = [];
    for (let k = 0; k < n; k++) cortes.push((k / n) * L);
    for (const e of extras) if (e > acum[i] + 0.3 && e < acum[i + 1] - 0.3) cortes.push(e - acum[i]);
    cortes.sort((a, b) => a - b);
    let prev = -9;
    for (const c of cortes) {
      if (c - prev < 0.4 && !extras.includes(c + acum[i])) continue;
      prev = c;
      const ux = (pts[i + 1][0] - pts[i][0]) / L, uz = (pts[i + 1][1] - pts[i][1]) / L;
      out.push({ x: pts[i][0] + ux * c, z: pts[i][1] + uz * c, s: acum[i] + c });
    }
  }
  const f = pts[pts.length - 1];
  out.push({ x: f[0], z: f[1], s: acum[acum.length - 1] });
  for (let i = 0; i < out.length; i++) {
    const a = out[Math.max(0, i - 1)], b = out[Math.min(out.length - 1, i + 1)];
    const d1 = norm(out[i].x - a.x, out[i].z - a.z), d2 = norm(b.x - out[i].x, b.z - out[i].z);
    let t;
    if (i === 0) t = d2; else if (i === out.length - 1) t = d1; else t = norm(d1[0] + d2[0], d1[1] + d2[1]);
    out[i].tx = t[0]; out[i].tz = t[1];
    out[i].nx = -t[1]; out[i].nz = t[0];
    const ref = i === 0 ? d2 : d1;
    out[i].m = Math.min(1.3, 1 / Math.max(0.75, t[0] * ref[0] + t[1] * ref[1]));
  }
  return out;
}
function norm(x, z) { const l = Math.hypot(x, z) || 1; return [x / l, z / l]; }
const largo = (pts) => pts.reduce((s, p, i) => (i ? s + Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0), 0);
function abscisa(pts, x, z) {
  let best = Infinity, s = 0, acc = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz);
    const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (L * L)));
    const d = Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t);
    if (d < best) { best = d; s = acc + t * L; }
    acc += L;
  }
  return s;
}
function puntoEn(pts, s) {
  let acc = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz);
    if (s <= acc + L || i === pts.length - 2) {
      const t = (s - acc) / L, ux = dx / L, uz = dz / L;
      return { x: a[0] + dx * t, z: a[1] + dz * t, tx: ux, tz: uz, nx: -uz, nz: ux };
    }
    acc += L;
  }
}
const suave = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
// Rampa con extremos redondeados y tramo central casi lineal.
const rampa = (t) => {
  t = Math.max(0, Math.min(1, t));
  const r = 0.18, k = 1 / (1 - r);
  if (t < r) return (k * t * t) / (2 * r);
  if (t > 1 - r) return 1 - (k * (1 - t) * (1 - t)) / (2 * r);
  return k * (t - r / 2);
};

let memoria = null;
export function obtenerIntercambiador() {
  return (memoria ||= construirIntercambiador());
}

function construirIntercambiador() {
  const I = INTERCAMBIADOR;
  const piezas = new Map();
  const choques = [];
  const piso = [];
  const faroles = [];
  const elementos = {};
  const contar = (k, n = 1) => { elementos[k] = (elementos[k] || 0) + n; };

  const celdaDe = (x, z) => {
    const cx = x < 1024 ? 3 : 4;
    const cz = cx === 3 ? -7 : z < -1536 ? -7 : -6;
    const k = `${cx}_${cz}`;
    let c = piezas.get(k);
    if (!c) piezas.set(k, (c = { obra: new Malla(false), marcas: new Malla(false), asfalto: new Malla(true), pasto: new Malla(true), choques: [], faroles: [], luces: [] }));
    return c;
  };
  const en = (p) => celdaDe(p[0], p[2]);
  const superficie = (a, b, c, d) => {
    piso.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2], a[0], a[1], a[2], c[0], c[1], c[2], d[0], d[1], d[2]);
  };
  const medio = (a, c) => [(a[0] + c[0]) / 2, 0, (a[2] + c[2]) / 2];
  const capa = (nombre, a, b, c, d, col) => en(medio(a, c))[nombre].piso(a, b, c, d, col);
  const obra = (a, b, c, d, dir, col) => en(medio(a, c)).obra.quad(a, b, c, d, dir, col);

  const choque = (clave, ax, az, bx, bz, grosor, y0, y1) => {
    const L = Math.hypot(bx - ax, bz - az);
    if (L < 0.05) return;
    const x = (ax + bx) / 2, z = (az + bz) / 2;
    const yaw = Math.atan2(-(bz - az), bx - ax);
    const q = { clave, x, z, hx: L / 2 + 0.05, hz: grosor / 2, yaw, y: y0, y0, y1 };
    choques.push(q);
    celdaDe(x, z).choques.push(q);
  };

  /** Prisma entre dos puntos con ancho y alturas variables. */
  const muro = (ax, az, bx, bz, grosor, y0a, y1a, y0b, y1b, col, tapa = col) => {
    const [tx, tz] = norm(bx - ax, bz - az), nx = -tz * grosor / 2, nz = tx * grosor / 2;
    const M = celdaDe((ax + bx) / 2, (az + bz) / 2).obra;
    const p = (x, z, s, y) => [x + nx * s, y, z + nz * s];
    for (const s of [1, -1]) M.quad(p(ax, az, s, y0a), p(bx, bz, s, y0b), p(bx, bz, s, y1b), p(ax, az, s, y1a), [nx * s, 0, nz * s], col);
    M.quad(p(ax, az, 1, y1a), p(bx, bz, 1, y1b), p(bx, bz, -1, y1b), p(ax, az, -1, y1a), ARRIBA, tapa);
    M.quad(p(ax, az, 1, y0a), p(ax, az, -1, y0a), p(ax, az, -1, y1a), p(ax, az, 1, y1a), [-tx, 0, -tz], col);
    M.quad(p(bx, bz, 1, y0b), p(bx, bz, -1, y0b), p(bx, bz, -1, y1b), p(bx, bz, 1, y1b), [tx, 0, tz], col);
  };
  const columna = (x, z, r, y0, y1, col, lados = 6) => {
    const M = celdaDe(x, z).obra;
    for (let i = 0; i < lados; i++) {
      const a0 = (i / lados) * Math.PI * 2, a1 = ((i + 1) / lados) * Math.PI * 2, am = (a0 + a1) / 2;
      const p0 = [x + Math.cos(a0) * r, z + Math.sin(a0) * r], p1 = [x + Math.cos(a1) * r, z + Math.sin(a1) * r];
      M.quad([p0[0], y0, p0[1]], [p1[0], y0, p1[1]], [p1[0], y1, p1[1]], [p0[0], y1, p0[1]], [Math.cos(am), 0, Math.sin(am)], col);
    }
  };

  // Geometría del cruce con la doble calzada.
  const [hx, hz] = norm(SUR.b[0] - 1018.0, SUR.b[1] + 1575.3);
  const px_ = hz, pz_ = -hx; // normal hacia el norte
  const cruce = (via) => {
    // abscisa del eje que corta la calzada
    let best = 1e9, s = 0;
    for (let d = 100; d < 260; d += 0.05) {
      const q = puntoEn(EJE, d);
      const e = distanciaLinea(q.x, q.z, via.pts);
      if (e < best) { best = e; s = d; }
    }
    return s;
  };
  const sSur = cruce(BAJAS[0]), sNorte = cruce(BAJAS[1]);
  const ejeDir = norm(EJE[7][0] - EJE[6][0], EJE[7][1] - EJE[6][1]);
  const seno = Math.abs(hx * ejeDir[1] - hz * ejeDir[0]);
  const HW = 3.7, EXT = HW + I.berma;
  const cosA = Math.abs(hx * ejeDir[0] + hz * ejeDir[1]);
  const holgura = (5.3 + 2.6 + EXT * cosA) / seno;
  const sA = sSur - holgura, sB = sNorte + holgura;
  let yBaja = -Infinity;
  for (let d = sSur - 6; d <= sNorte + 6; d += 1) {
    const q = puntoEn(EJE, d);
    for (const o of [-EXT, 0, EXT]) yBaja = Math.max(yBaja, relieve(q.x + q.nx * o, q.z + q.nz * o));
  }
  const yPuente = yBaja + Y_VIA + I.galibo + I.losa;

  const L = largo(EJE);
  const sPie = 9, sCima = sA - 2, sBaja = sB + 3;
  const g0 = relieve(EJE[0][0], EJE[0][1]) + Y_VIA;
  const horq = EJE[EJE.length - 1];
  const yHorquilla = relieve(horq[0], horq[1]) + Y_VIA + 2.9;

  const perfilEje = (st) => {
    const suelo = relieve(st.x, st.z) + Y_VIA;
    if (st.s <= sPie) return suelo;
    if (st.s < sCima) return Math.max(suelo, g0 + (yPuente - g0) * rampa((st.s - sPie) / (sCima - sPie)));
    if (st.s <= sBaja) return yPuente;
    const t = (st.s - sBaja) / (L - sBaja);
    return Math.max(suelo, yPuente + (yHorquilla - yPuente) * (t < 0.2 ? (t * t) / 0.36 : (t - 0.1) / 0.9));
  };
  // Pendiente común mientras los ramales se solapan en la horquilla.
  const pend0 = (yPuente - yHorquilla) / ((L - sBaja) * 0.9);
  const finRamal = (pts, hw) => {
    const len = largo(pts);
    for (let d = len * 0.4; d < len - 8; d += 1) {
      const q = puntoEn(pts, d);
      if (distanciaLinea(q.x, q.z, BAJAS[1].pts) < hw + 5.3 + 1.5) return d;
    }
    return len - 8;
  };
  const finA = finRamal(RAMAL_OESTE, 5.3), finB = finRamal(OREJA, 3.7);
  const perfilRamal = (pts, fin) => {
    const q = puntoEn(pts, fin);
    const sf = relieve(q.x, q.z) + Y_VIA;
    const comun = 22;
    const yc = yHorquilla - pend0 * comun;
    return (st) => {
      const suelo = relieve(st.x, st.z) + Y_VIA;
      if (st.s >= fin) return suelo;
      if (st.s <= comun) return Math.max(suelo, yHorquilla - pend0 * st.s);
      const t = (st.s - comun) / (fin - comun);
      const f = 0.5 * t + 0.5 * suave(t);
      return Math.max(suelo, yc + (sf - yc) * f);
    };
  };

  const vias = [
    { id: 'eje', pts: EJE, hw: HW, ancho: 7.4, perfil: perfilEje, piezas: muestrear(EJE, 4, [sPie, sCima, sA, sB, sBaja]) },
    { id: 'oeste', pts: RAMAL_OESTE, hw: 5.3, ancho: 10.6, perfil: perfilRamal(RAMAL_OESTE, finA), piezas: muestrear(RAMAL_OESTE, 4, [22, finA]) },
    { id: 'oreja', pts: OREJA, hw: 3.7, ancho: 7.4, perfil: perfilRamal(OREJA, finB), piezas: muestrear(OREJA, 4, [22, finB]) },
  ];
  for (const v of vias) {
    v.largo = largo(v.pts);
    v.ext = v.hw + I.berma;
    for (const st of v.piezas) {
      st.suelo = relieve(st.x, st.z) + Y_VIA;
      st.y = v.perfil(st);
      st.alto = st.y - st.suelo;
      st.puente = v.id === 'eje' && st.s >= sA - 0.01 && st.s <= sB + 0.01;
    }
    v.yEn = (s) => {
      const P = v.piezas;
      let lo = 0, hi = P.length - 1;
      while (hi - lo > 1) { const m = (lo + hi) >> 1; if (P[m].s <= s) lo = m; else hi = m; }
      const a = P[lo], b = P[hi], t = Math.max(0, Math.min(1, (s - a.s) / (b.s - a.s || 1)));
      return a.y + (b.y - a.y) * t;
    };
  }

  const enMesa = (x, z, propia, holguraX = 0) => {
    for (const v of vias) {
      if (v === propia) continue;
      if (distanciaLinea(x, z, v.pts) < v.ext + holguraX) return true;
    }
    return false;
  };

  // Punto lateral. Al pie de las rampas el tablero acompaña el relieve.
  const lat = (st, o, dy = 0) => {
    const x = st.x + st.nx * o * st.m, z = st.z + st.nz * o * st.m;
    const plano = suave(st.alto / 1.2);
    const g = relieve(x, z) + Y_VIA;
    const y = (g + st.alto) * (1 - plano) + st.y * plano;
    return [x, Math.max(y, plano < 1 ? g : y) + dy, z];
  };
  vias.forEach((v, iv) => {
    const P = v.piezas;
    for (let i = 0; i < P.length - 1; i++) {
      const a = P[i], b = P[i + 1];
      const dy = 0.012 - iv * 0.004;
      const A0 = lat(a, -v.hw, dy), A1 = lat(a, v.hw, dy), B0 = lat(b, -v.hw, dy), B1 = lat(b, v.hw, dy);
      capa('asfalto', A0, A1, B1, B0, ASF_UV);
      superficie(A0, A1, B1, B0);
    }
  });

  // Disco de asfalto en la horquilla.
  {
    const [fx, fz] = EJE[EJE.length - 1];
    const M = celdaDe(fx, fz).asfalto;
    const c0 = [fx, yHorquilla + 0.016, fz];
    for (let i = 0; i < 20; i++) {
      const a0 = (i / 20) * Math.PI * 2, a1 = ((i + 1) / 20) * Math.PI * 2;
      const p = (ang) => [fx + Math.cos(ang) * 6.2, c0[1], fz + Math.sin(ang) * 6.2];
      M.cara(c0, p(a0), p(a1), ARRIBA, ASF_UV);
      const q1 = p(a0), q2 = p(a1);
      piso.push(...c0, ...q1, ...q2);
    }
  }

  const andenEn = (v, lado, s) => {
    if (v.id === 'eje') return lado === 1 ? s > sPie + 6 && s < sA : s > sB && s < v.largo - 18;
    if (v.id === 'oreja') return lado === 1 && s > 16 && s < v.largo - 22;
    return false;
  };

  for (const v of vias) {
    const P = v.piezas;
    // Alcance del talud en cada estación.
    for (const st of P) {
      st.talud = {};
      for (const lado of [-1, 1]) {
        const e = lat(st, lado * v.ext);
        const alto = e[1] - relieve(e[0], e[2]);
        let alcance = 0;
        if (!st.puente && alto > 0.15) {
          const deseo = Math.min(14, alto * 1.8);
          for (let d = 0.5; d <= deseo + 0.01; d += 0.5) {
            const x = e[0] + st.nx * lado * d, z = e[2] + st.nz * lado * d;
            if (libreBajo(x, z) < 0.8) break;
            alcance = d;
          }
        }
        st.talud[lado] = { alcance, deseo: Math.min(14, Math.max(0, alto) * 1.8) };
      }
    }
    // Regularizar el alcance para evitar dientes.
    for (const lado of [-1, 1]) {
      for (let it = 0; it < 2; it++) {
        for (let i = 1; i < P.length - 1; i++) {
          const m = P[i].talud[lado];
          m.alcance = Math.min(m.alcance, (P[i - 1].talud[lado].alcance + P[i + 1].talud[lado].alcance) / 2 + 1.5);
        }
      }
      for (const st of P) {
        const t = st.talud[lado];
        t.muro = !st.puente && t.deseo > 1.0 && t.alcance < t.deseo * 0.55;
      }
    }

    for (const lado of [-1, 1]) {
        let run = null;
      const cerrarRail = () => { if (run) contar('baranda'); run = null; };
      for (let i = 0; i < P.length - 1; i++) {
        const a = P[i], b = P[i + 1];
        const o0 = lado * v.hw, o1 = lado * v.ext;
        const A0 = lat(a, o0, 0.004), B0 = lat(b, o0, 0.004);
        let A1 = lat(a, o1, 0.004), B1 = lat(b, o1, 0.004);
        const mx = (A1[0] + B1[0]) / 2, mz = (A1[2] + B1[2]) / 2;
        const centro = [(A0[0] + B1[0]) / 2, (A0[2] + B1[2]) / 2];
        const esPuente = v.id === 'eje' && a.s >= sA - 0.01 && b.s <= sB + 0.01;
        const fusion = enMesa(centro[0], centro[1], v, -1.2);
        const alPie = a.alto < 0.25 && b.alto < 0.25;
        const sobreBaja = !esPuente && libreBajo(mx, mz) < 0;
        if (!fusion && !sobreBaja && !(alPie && libreBajo(mx, mz) < 3)) {
          const conAnden = andenEn(v, lado, (a.s + b.s) / 2);
          const sub = conAnden ? 0.14 : 0.03;
          const a0 = [A0[0], A0[1] + sub, A0[2]], b0 = [B0[0], B0[1] + sub, B0[2]];
          const a1 = [A1[0], A1[1] + sub, A1[2]], b1 = [B1[0], B1[1] + sub, B1[2]];
          if (esPuente || (v.id === 'eje' && a.s > sA - 10 && b.s < sB + 10 && !conAnden)) {
            // Sardinel de concreto del tablero.
            obra(A0, B0, b0, a0, [-a.nx * lado, 0, -a.nz * lado], C.medio);
            obra(a0, a1, b1, b0, ARRIBA, C.concreto);
          } else if (conAnden) {
            obra(A0, B0, b0, a0, [-a.nx * lado, 0, -a.nz * lado], C.sardinel);
            obra(a0, a1, b1, b0, ARRIBA, C.anden);
            contar('anden', b.s - a.s);
          } else {
            const c0 = lat(a, lado * (v.hw + 0.35), 0.05), d0 = lat(b, lado * (v.hw + 0.35), 0.05);
            obra(A0, c0, d0, B0, ARRIBA, C.concreto);
            capa('pasto', c0, A1, B1, d0, PASO_UV);
          }
          superficie(a0, a1, b1, b0);
          if (esPuente || conAnden) { A1 = a1; B1 = b1; }
        }
        // Talud o muro de contención.
        if (!esPuente) {
          const ta = a.talud[lado], tb = b.talud[lado];
          const conMuro = ta.muro || tb.muro;
          const fusionBorde = enMesa(mx, mz, v, 0.2);
          if (conMuro && !fusionBorde && !sobreBaja) {
            muro(A1[0], A1[2], B1[0], B1[2], 0.4, relieve(A1[0], A1[2]) - 0.4, A1[1] + 0.05, relieve(B1[0], B1[2]) - 0.4, B1[1] + 0.05, C.medio, C.claro);
            choque('muro', A1[0], A1[2], B1[0], B1[2], 0.5, Math.min(relieve(A1[0], A1[2]), relieve(B1[0], B1[2])) - 1, Math.min(A1[1], B1[1]) - 0.6);
            contar('muro', b.s - a.s);
          } else if (!conMuro && (ta.alcance > 0 || tb.alcance > 0)) {
            const pie = (st, e, t) => {
              const x = e[0] + st.nx * lado * t.alcance, z = e[2] + st.nz * lado * t.alcance;
              return [x, relieve(x, z) - 0.15, z];
            };
            const pa = pie(a, A1, ta), pb = pie(b, B1, tb);
            if (!(fusionBorde && enMesa(pa[0], pa[2], v) && enMesa(pb[0], pb[2], v)) && !(enMesa(mx, mz, v, -0.5))) {
              const sa = [A1[0], A1[1] - 0.03, A1[2]], sb = [B1[0], B1[1] - 0.03, B1[2]];
              capa('pasto', sa, pa, pb, sb, PASO_UV);
              superficie(sa, pa, pb, sb);
              contar('talud', b.s - a.s);
            }
          } else if (!fusionBorde && !alPie && !sobreBaja) {
            // Faldón corto donde casi no hay altura.
            const fa = [A1[0] + a.nx * lado * 0.4, relieve(A1[0], A1[2]) - 0.2, A1[2] + a.nz * lado * 0.4];
            const fb = [B1[0] + b.nx * lado * 0.4, relieve(B1[0], B1[2]) - 0.2, B1[2] + b.nz * lado * 0.4];
            capa('pasto', A1, fa, fb, B1, PASO_UV);
          }
        }

        // Baranda metálica.
        const ro = lado * (v.ext - 0.18);
        const ra = lat(a, ro), rb = lat(b, ro);
        const rmx = (ra[0] + rb[0]) / 2, rmz = (ra[2] + rb[2]) / 2;
        const conRail = (esPuente || (a.alto > 0.7 && b.alto > 0.7)) && !enMesa(rmx, rmz, v, 1.0) && !enMesa(ra[0], ra[2], v, 0.6) && !enMesa(rb[0], rb[2], v, 0.6);
        if (conRail) {
          run = true;
          const M = celdaDe(rmx, rmz).obra;
          const base = esPuente ? 0.03 : andenEn(v, lado, (a.s + b.s) / 2) ? 0.14 : 0;
          if (esPuente) {
            muro(ra[0], ra[2], rb[0], rb[2], 0.32, ra[1], ra[1] + 0.45, rb[1], rb[1] + 0.45, C.claro, C.claro);
          }
          const L2 = Math.hypot(rb[0] - ra[0], rb[2] - ra[2]);
          const nPost = Math.max(1, Math.round(L2 / 2.5));
          for (let k = 0; k < nPost; k++) {
            const t = k / nPost;
            const x = ra[0] + (rb[0] - ra[0]) * t, z = ra[2] + (rb[2] - ra[2]) * t, y = ra[1] + (rb[1] - ra[1]) * t;
            columna(x, z, 0.06, y + base - 0.05, y + (esPuente ? 1.05 : 0.78), C.metalOscuro, 4);
          }
          for (const h of esPuente ? [0.95, 0.7] : [0.66]) {
            const g = esPuente ? 0.05 : 0.16;
            for (const s of [1, -1]) {
              const ox = a.nx * 0.05 * s, oz = a.nz * 0.05 * s;
              M.quad([ra[0] + ox, ra[1] + h - g, ra[2] + oz], [rb[0] + ox, rb[1] + h - g, rb[2] + oz], [rb[0] + ox, rb[1] + h + g, rb[2] + oz], [ra[0] + ox, ra[1] + h + g, ra[2] + oz], [a.nx * s, 0, a.nz * s], C.metal);
            }
            M.piso([ra[0] + a.nx * 0.05, ra[1] + h + g, ra[2] + a.nz * 0.05], [rb[0] + a.nx * 0.05, rb[1] + h + g, rb[2] + a.nz * 0.05], [rb[0] - a.nx * 0.05, rb[1] + h + g, rb[2] - a.nz * 0.05], [ra[0] - a.nx * 0.05, ra[1] + h + g, ra[2] - a.nz * 0.05], C.metal);
          }
          choque('baranda', ra[0], ra[2], rb[0], rb[2], 0.36, Math.min(ra[1], rb[1]) - 0.8, Math.max(ra[1], rb[1]) + 1.6);
        } else cerrarRail();
      }
      cerrarRail();
    }
  }

  // Puente: tablero, vigas, estribos, aletas y muro central.
  const eje = vias[0];
  const pA = eje.piezas.find((s) => Math.abs(s.s - sA) < 0.02);
  const pB = eje.piezas.find((s) => Math.abs(s.s - sB) < 0.02);
  const yLosa = yPuente - I.losa;
  const esq = (st, o, y) => [st.x + st.nx * o, y, st.z + st.nz * o];
  const span = [esq(pA, -EXT, yPuente), esq(pA, EXT, yPuente), esq(pB, EXT, yPuente), esq(pB, -EXT, yPuente)];
  superficie(span[0], span[1], span[2], span[3]);
  {
    const puente = eje.piezas.filter((s) => s.s >= sA - 0.02 && s.s <= sB + 0.02);
    for (let i = 0; i < puente.length - 1; i++) {
      const a = puente[i], b = puente[i + 1];
      for (const l of [-1, 1]) {
        obra(esq(a, l * EXT, yPuente + 0.03), esq(b, l * EXT, yPuente + 0.03), esq(b, l * EXT, yPuente - 0.55), esq(a, l * EXT, yPuente - 0.55), [a.nx * l, 0, a.nz * l], C.claro);
        obra(esq(a, l * EXT, yPuente - 0.55), esq(b, l * EXT, yPuente - 0.55), esq(b, l * (EXT - 1), yPuente - 0.75), esq(a, l * (EXT - 1), yPuente - 0.75), [a.nx * l, -1, a.nz * l], C.medio);
        obra(esq(a, l * (EXT - 1), yPuente - 0.75), esq(b, l * (EXT - 1), yPuente - 0.75), esq(b, l * (EXT - 1), yLosa), esq(a, l * (EXT - 1), yLosa), [a.nx * l, 0, a.nz * l], C.concreto);
      }
      obra(esq(a, -(EXT - 1), yLosa), esq(b, -(EXT - 1), yLosa), esq(b, EXT - 1, yLosa), esq(a, EXT - 1, yLosa), ABAJO, C.oscuro);
    }
    for (const st of [pA, pB]) {
      obra(esq(st, -HW, yPuente + 0.03), esq({ ...st, x: st.x + 0.15 * st.tx, z: st.z + 0.15 * st.tz }, -HW, yPuente + 0.03),
        esq({ ...st, x: st.x + 0.15 * st.tx, z: st.z + 0.15 * st.tz }, HW, yPuente + 0.03), esq(st, HW, yPuente + 0.03), ARRIBA, C.junta);
    }
    contar('puente');

    for (const [st, sentido] of [[pA, -1], [pB, 1]]) {
      // Estribo: cara de concreto que cierra el terraplén bajo el tablero.
      const d = 0.6 * sentido;
      const fondo = (o) => esq(st, o, 0).map((v, k) => (k === 0 ? v + st.tx * d : k === 2 ? v + st.tz * d : v));
      const p0 = fondo(-EXT), p1 = fondo(EXT);
      const g = Math.min(relieve(p0[0], p0[2]), relieve(p1[0], p1[2])) - 0.6;
      muro(p0[0], p0[2], p1[0], p1[2], 1.2, g, yPuente - 0.12, g, yPuente - 0.12, C.concreto, C.claro);
      choque('estribo', p0[0], p0[2], p1[0], p1[2], 1.3, g, yLosa);
      contar('estribo');
      for (const l of [-1, 1]) {
        const e = esq(st, l * EXT, yPuente);
        const t = st.talud[l];
        const dirS = t.muro ? 0 : t.alcance;
        // Cierre del talud contra el estribo.
        if (dirS > 0) {
          const tx = e[0] + st.nx * l * dirS, tz = e[2] + st.nz * l * dirS;
          muro(e[0] + st.tx * d, e[2] + st.tz * d, tx + st.tx * d, tz + st.tz * d, 0.5, relieve(e[0], e[2]) - 0.6, yPuente + 0.1, relieve(tx, tz) - 0.6, relieve(tx, tz) + 0.2, C.medio, C.claro);
          const n = 3;
          for (let k = 0; k < n; k++) {
            const u0 = k / n, u1 = (k + 1) / n;
            const q = (u) => [e[0] + (tx - e[0]) * u + st.tx * d, e[2] + (tz - e[2]) * u + st.tz * d];
            const top = yPuente + (relieve(tx, tz) - yPuente) * u1;
            const qa = q(u0), qb = q(u1);
            if (top - relieve(qa[0], qa[1]) > 0.4) choque('estribo', qa[0], qa[1], qb[0], qb[1], 0.6, relieve(qa[0], qa[1]) - 1, top - 0.3);
          }
        }
        // Aleta paralela a la autopista.
        const sgn = (st.nx * l) * hx + (st.nz * l) * hz > 0 ? 1 : -1;
        let len = 0;
        for (let k = 2; k <= 13; k += 1) {
          const x = e[0] + hx * sgn * k + px_ * sentido * 1.5, z = e[2] + hz * sgn * k + pz_ * sentido * 1.5;
          if (libreBajo(x, z) < 1.2) break;
          len = k;
        }
        if (len >= 4) {
          const x0 = e[0] + px_ * sentido * 1.5, z0 = e[2] + pz_ * sentido * 1.5;
          const x1 = x0 + hx * sgn * len, z1 = z0 + hz * sgn * len;
          const gb = Math.min(relieve(x0, z0), relieve(x1, z1)) - 0.5;
          muro(x0, z0, x1, z1, 0.6, gb, yPuente - 1.2, gb, relieve(x1, z1) + 1.0, C.concreto, C.claro);
          choque('muro', x0, z0, x1, z1, 0.7, gb, relieve(x0, z0) + 1.2);
          contar('muro', len);
        }
      }
    }
    // Muro-pila en el separador central.
    const c1 = puntoEn(EJE, sSur), c2 = puntoEn(EJE, sNorte);
    const cx = (c1.x + c2.x) / 2, cz = (c1.z + c2.z) / 2;
    const medioL = (EXT + 0.4) / seno;
    const ax = cx - hx * medioL, az = cz - hz * medioL, bx = cx + hx * medioL, bz = cz + hz * medioL;
    const g = Math.min(relieve(ax, az), relieve(bx, bz)) - 0.5;
    muro(ax, az, bx, bz, 1.0, g, yLosa - 0.5, g, yLosa - 0.5, C.medio, C.medio);
    muro(ax - hx * 0.3, az - hz * 0.3, bx + hx * 0.3, bz + hz * 0.3, 1.5, yLosa - 0.6, yLosa + 0.02, yLosa - 0.6, yLosa + 0.02, C.concreto, C.concreto);
    choque('pila', ax, az, bx, bz, 1.1, g, yLosa);
    contar('pila');
  }

  // Demarcación sobre las vías elevadas.
  const marca = 0.095;
  const trazo = (v, s0, s1, o, ancho, col, paso = 1.5) => {
    const n = Math.max(1, Math.ceil((s1 - s0) / paso));
    let prev = null;
    for (let i = 0; i <= n; i++) {
      const s = s0 + ((s1 - s0) * i) / n;
      const q = estacion(v, s);
      const par = [lat(q, o - ancho / 2, marca), lat(q, o + ancho / 2, marca)];
      if (prev) capa('marcas', prev[0], prev[1], par[1], par[0], col);
      prev = par;
    }
  };
  function estacion(v, s) {
    const P = v.piezas;
    let lo = 0, hi = P.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (P[m].s <= s) lo = m; else hi = m; }
    const a = P[lo], b = P[hi], t = Math.max(0, Math.min(1, (s - a.s) / (b.s - a.s || 1)));
    const l = (k) => a[k] + (b[k] - a[k]) * t;
    const [nx, nz] = norm(l('nx'), l('nz'));
    return { x: l('x'), z: l('z'), s, nx, nz, tx: nz, tz: -nx, m: l('m'), y: l('y'), alto: l('alto') };
  }
  for (const v of vias) {
    const ini = v.id === 'eje' ? 0 : 16, fin = v.id === 'eje' ? v.largo - 12 : (v.id === 'oeste' ? finA : finB) + 2;
    for (const o of [-0.2, 0.2]) trazo(v, ini, fin, o, 0.17, C.amarillo);
    contar('dobleAmarilla', fin - ini);
    for (const l of [-1, 1]) trazo(v, ini, fin, l * (v.hw - 0.4), 0.2, C.blanco);
    contar('lineaBlanca', 2 * (fin - ini));
    if (v.hw > 4) {
      for (let s = ini; s < fin - 3; s += 9) for (const l of [-1, 1]) trazo(v, s, s + 3.5, l * 2.45, 0.14, C.blanco);
    } else {
      // Líneas de carril discontinuas junto al borde en los accesos.
      for (let s = ini + 4; s < fin - 3; s += 10) {
        if (v.id === 'eje' && s > sA - 8 && s < sB + 8) continue;
        for (const l of [-1, 1]) trazo(v, s, s + 3, l * 2.55, 0.12, C.blanco);
      }
    }
  }
  function flecha(q, yFn) {
    const M = celdaDe(q.x, q.z).marcas;
    const P = (u, w) => { const x = q.x + q.tx * u + q.nx * w, z = q.z + q.tz * u + q.nz * w; return [x, yFn(x, z), z]; };
    M.piso(P(-2.4, -0.14), P(-2.4, 0.14), P(0.8, 0.14), P(0.8, -0.14), C.blanco);
    M.cara(P(0.8, -0.6), P(0.8, 0.6), P(2.6, 0), ARRIBA, C.blanco);
    contar('flecha');
  }
  for (const [v, s] of [[eje, 40], [eje, sCima - 30], [eje, sBaja + 22], [vias[1], 32], [vias[2], 30]]) {
    for (const l of [1, -1]) {
      const q0 = estacion(v, s + (l < 0 ? 5 : 0));
      const o = l * 1.55;
      const q = { x: q0.x + q0.nx * o, z: q0.z + q0.nz * o, tx: q0.tx * l, tz: q0.tz * l, nx: q0.nx * l, nz: q0.nz * l };
      flecha(q, (x, z) => v.yEn(abscisa(v.pts, x, z)) + marca);
    }
  }

  const yBajo = (x, z) => relieve(x, z) + Y_VIA + 0.1;
  // Chevrones y bifurcaciones en las uniones con la doble calzada.
  function bifurcacion(calzada, ramal, sIni, sFin, hwR, altoFn) {
    const radio = 5.3;
    let ultimo = null;
    const muestras = [];
    for (let s = sIni; s <= sFin; s += 0.5) {
      const q = puntoEn(ramal, s);
      const d = distanciaLinea(q.x, q.z, calzada);
      if (d > radio + hwR + 1.0) { ultimo = s; break; }
    }
    if (ultimo === null) return;
    // Busca el punto de tangencia y pinta la nariz en la cuña.
    for (let s = sIni; s <= ultimo + 18; s += 2) {
      const q = puntoEn(ramal, s);
      const sc = abscisa(calzada, q.x, q.z);
      const c = puntoEn(calzada, sc);
      const lado = (q.x - c.x) * c.nx + (q.z - c.z) * c.nz > 0 ? 1 : -1;
      const d = Math.hypot(q.x - c.x, q.z - c.z);
      const gap = d - radio - hwR;
      muestras.push({ q, c, lado, d, gap, s });
    }
    // Asfalto y chevrones en la nariz.
    let hechos = 0;
    const M0 = [];
    for (const m of muestras) {
      if (m.gap < -0.5 || m.gap > 4.5) continue;
      const cx = m.c.x + m.c.nx * m.lado * (radio - 0.4), cz = m.c.z + m.c.nz * m.lado * (radio - 0.4);
      const rx = m.q.x - m.c.nx * m.lado * (hwR - 0.2), rz = m.q.z - m.c.nz * m.lado * (hwR - 0.2);
      M0.push({ m, a: [cx, altoFn(cx, cz), cz], b: [rx, altoFn(rx, rz), rz] });
    }
    for (let i = 0; i < M0.length - 1; i++) {
      const p = M0[i], r = M0[i + 1];
      const k = (v) => [v[0], v[1] - 0.06, v[2]];
      capa('asfalto', k(p.a), k(p.b), k(r.b), k(r.a), ASF_UV);
      superficie(k(p.a), k(p.b), k(r.b), k(r.a));
      linea(p.a, r.a, 0.25, C.blanco);
      linea(p.b, r.b, 0.25, C.blanco);
      if (i > 0 && i % 2 === 1) {
        const q = M0[i - 1];
        const mx = (q.a[0] + q.b[0]) / 2, mz = (q.a[2] + q.b[2]) / 2;
        const vm = [mx, altoFn(mx, mz), mz];
        linea(vm, r.a, 0.4, C.blanco);
        linea(vm, r.b, 0.4, C.blanco);
        hechos++;
      }
    }
    if (hechos) contar('chevron', hechos);
    // Flechas en la calzada y en el ramal.
    const primero = muestras[0];
    const c = primero.c;
    const sentido = muestras[muestras.length - 1] && (muestras[muestras.length - 1].c.x - c.x) * c.tx + (muestras[muestras.length - 1].c.z - c.z) * c.tz < 0 ? -1 : 1;
    const off = primero.lado * 3.0;
    // La flecha apunta hacia donde nace el ramal.
    const fa = { x: c.x + c.nx * off, z: c.z + c.nz * off, tx: c.tx * sentido, tz: c.tz * sentido, nx: c.nx * sentido, nz: c.nz * sentido };
    flecha(fa, yBajo);
    const r = puntoEn(ramal, Math.min(largo(ramal) - 4, (M0[M0.length - 1]?.m.s ?? ultimo) + 10));
    flecha(r, altoFn);
  }
  function linea(a, b, ancho, col) {
    const [tx, tz] = norm(b[0] - a[0], b[2] - a[2]);
    const nx = -tz * ancho / 2, nz = tx * ancho / 2;
    capa('marcas', [a[0] + nx, a[1] + 0.01, a[2] + nz], [a[0] - nx, a[1] + 0.01, a[2] - nz], [b[0] - nx, b[1] + 0.01, b[2] - nz], [b[0] + nx, b[1] + 0.01, b[2] + nz], col);
  }
  bifurcacion(BAJAS[0].pts, RAMAL_SO, 4, 70, 5.3, yBajo);
  bifurcacion(BAJAS[0].pts, RAMAL_SE, 4, 70, 5.3, yBajo);
  for (const v of [vias[1], vias[2]]) {
    const inv = [...v.pts].reverse();
    const alt = (x, z) => Math.max(yBajo(x, z), v.yEn(abscisa(v.pts, x, z)) + marca);
    bifurcacion(BAJAS[1].pts, inv, 4, 70, v.hw, alt);
  }
  // Triangulación limpia del empalme sur (ACCESO_1, ACCESO_2 y cuña central) sin solapamientos.
  {
    const q0 = estacion(eje, 0);
    const yAsf = (x, z) => relieve(x, z) + Y_VIA + 0.008;
    const yMar = (x, z) => relieve(x, z) + Y_VIA + 0.022;
    const pt = (x, z, fn = yAsf) => [x, fn(x, z), z];
    const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    const bordeSO = (z) => {
      const t = Math.max(0, Math.min(1, (z + 1458.9) / (-1412.7 + 1458.9)));
      return [1077.17 + (1071.87 - 1077.17) * t, -1459.42 + (-1412.18 + 1459.42) * t];
    };
    const bordeSE = (z) => {
      const t = Math.max(0, Math.min(1, (z + 1413.9) / (-1431.6 + 1413.9)));
      return [1072.54 + (1079.74 - 1072.54) * t, -1415.63 + (-1433.33 + 1415.63) * t];
    };
    const eIzq = [q0.x - q0.nx * eje.hw, q0.z - q0.nz * eje.hw];
    const eCen = [q0.x, q0.z];
    const eDer = [q0.x + q0.nx * eje.hw, q0.z + q0.nz * eje.hw];
    const soEmpalme = bordeSO(-1427.0);
    const soFin = bordeSO(-1414.5);
    const seIni = bordeSE(-1414.5);
    const seEmpalme = bordeSE(-1425.0);

    const N = 10;
    const L1 = [], R1 = [], L2 = [], R2 = [];
    for (let i = 0; i <= N; i++) {
      const t = i / N;
      const pL1 = t <= 0.65 ? mix(eIzq, soEmpalme, t / 0.65) : mix(soEmpalme, soFin, (t - 0.65) / 0.35);
      const pR1 = mix(eCen, soFin, t);
      L1.push(pL1);
      R1.push(pR1);

      const pL2 = mix(seIni, eCen, t);
      const pR2 = t <= 0.35 ? mix(seIni, seEmpalme, t / 0.35) : mix(seEmpalme, eDer, (t - 0.35) / 0.65);
      L2.push(pL2);
      R2.push(pR2);
    }

    for (let i = 0; i < N; i++) {
      const a0 = pt(...L1[i]), a1 = pt(...R1[i]), b0 = pt(...L1[i + 1]), b1 = pt(...R1[i + 1]);
      capa('asfalto', a0, a1, b1, b0, ASF_UV);
      superficie(a0, a1, b1, b0);
      if (i / N < 0.65) {
        linea(pt(...L1[i], yMar), pt(...L1[i + 1], yMar), 0.16, C.blanco);
      } else if (i % 2 === 0) {
        linea(pt(...L1[i], yMar), pt(...L1[i + 1], yMar), 0.14, C.blanco);
      }
      linea(pt(...R1[i], yMar), pt(...R1[i + 1], yMar), 0.16, C.blanco);

      const c0 = pt(...L2[i]), c1 = pt(...R2[i]), d0 = pt(...L2[i + 1]), d1 = pt(...R2[i + 1]);
      capa('asfalto', c0, c1, d1, d0, ASF_UV);
      superficie(c0, c1, d1, d0);
      linea(pt(...L2[i], yMar), pt(...L2[i + 1], yMar), 0.16, C.blanco);
      if (i / N >= 0.35) {
        linea(pt(...R2[i], yMar), pt(...R2[i + 1], yMar), 0.16, C.blanco);
      } else if (i % 2 === 0) {
        linea(pt(...R2[i], yMar), pt(...R2[i + 1], yMar), 0.14, C.blanco);
      }

      // Cuña central limpia entre ACCESO_1 (R1[i..i+1]) y ACCESO_2 (L2[N-i..N-i-1]).
      const gA = pt(...R1[i]), gB = pt(...L2[N - i]), gC = pt(...L2[N - i - 1]), gD = pt(...R1[i + 1]);
      capa('asfalto', gA, gB, gC, gD, ASF_UV);
      superficie(gA, gB, gC, gD);
      if (i >= 1 && i <= N - 2 && i % 2 === 1) {
        const vm = mix(R1[i - 1], L2[N - i + 1], 0.5);
        linea(pt(...vm, yMar), pt(...R1[i + 1], yMar), 0.24, C.blanco);
        linea(pt(...vm, yMar), pt(...L2[N - i - 1], yMar), 0.24, C.blanco);
      }
    }

    // Flechas direccionales en ambos accesos.
    const f1 = mix(mix(L1[3], R1[3], 0.5), mix(L1[4], R1[4], 0.5), 0.5);
    const d1 = norm(R1[4][0] - R1[2][0], R1[4][1] - R1[2][1]);
    flecha({ x: f1[0], z: f1[1], tx: d1[0], tz: d1[1], nx: -d1[1], nz: d1[0] }, yMar);

    const f2 = mix(mix(L2[5], R2[5], 0.5), mix(L2[6], R2[6], 0.5), 0.5);
    const d2 = norm(R2[7][0] - R2[5][0], R2[7][1] - R2[5][1]);
    flecha({ x: f2[0], z: f2[1], tx: d2[0], tz: d2[1], nx: -d2[1], nz: d2[0] }, yMar);
  }
  // Cuña de chevrones en la horquilla elevada.
  {
    const [va, vb] = [vias[1], vias[2]];
    const nariz = [];
    for (let s = 2; s < 60; s += 0.5) {
      const a = estacion(va, s), b = puntoEn(vb.pts, abscisa(vb.pts, a.x, a.z));
      const d = Math.hypot(a.x - b.x, a.z - b.z);
      const gap = d - va.hw - vb.hw;
      if (gap < 0 || gap > 4.5) continue;
      const ux = (b.x - a.x) / d, uz = (b.z - a.z) / d;
      const pa = [a.x + ux * (va.hw - 0.1), 0, a.z + uz * (va.hw - 0.1)];
      const pb = [b.x - ux * (vb.hw - 0.1), 0, b.z - uz * (vb.hw - 0.1)];
      pa[1] = va.yEn(s) + marca; pb[1] = vb.yEn(abscisa(vb.pts, b.x, b.z)) + marca;
      nariz.push([pa, pb]);
      if (nariz.length > 1) {
        // solo conservar muestras separadas
        const prev = nariz[nariz.length - 2][0];
        if (Math.hypot(prev[0] - pa[0], prev[2] - pa[2]) < 2.2) nariz.pop();
      }
    }
    for (let i = 0; i < nariz.length - 1; i++) {
      const [a0, b0] = nariz[i], [a1, b1] = nariz[i + 1];
      const k = (p) => [p[0], p[1] - 0.03, p[2]];
      capa('asfalto', k(a0), k(b0), k(b1), k(a1), ASF_UV);
      superficie(k(a0), k(b0), k(b1), k(a1));
      linea(a0, a1, 0.2, C.blanco); linea(b0, b1, 0.2, C.blanco);
      if (i % 2 === 0) {
        const m = [(a1[0] + b1[0]) / 2, (a1[1] + b1[1]) / 2, (a1[2] + b1[2]) / 2];
        linea(a0, m, 0.4, C.blanco); linea(b0, m, 0.4, C.blanco);
        contar('chevron');
      }
    }
  }

  const indice = new IndiceSuperficie(840, -1730, 400, 4).construir([{ posiciones: new Float32Array(piso) }]);

  // Andén angosto en el borde del ramal bajo suroccidental.
  {
    const P = muestrear(RAMAL_SO, 4).filter((s) => s.s > 40 && s.s < 150);
    for (let i = 0; i < P.length - 1; i++) {
      const a = P[i], b = P[i + 1];
      const l = 1;
      const q = (st, o, dy) => { const x = st.x + st.nx * l * o, z = st.z + st.nz * l * o; return [x, relieve(x, z) + dy, z]; };
      const t0 = 5.35, t1 = 6.55;
      obra(q(a, t0, 0.35), q(a, t1, 0.35), q(b, t1, 0.35), q(b, t0, 0.35), ARRIBA, C.anden);
      obra(q(a, t0, 0.0), q(b, t0, 0.0), q(b, t0, 0.35), q(a, t0, 0.35), [-a.nx * l, 0, -a.nz * l], C.sardinel);
      contar('anden', b.s - a.s);
    }
  }

  // Postes altos con panel solar.
  const poste = (x, z, y, dx, dz) => {
    const cel = celdaDe(x, z);
    const M = cel.obra;
    const H = 11.2;
    columna(x, z, 0.13, y - 0.4, y + H, C.poste, 6);
    muro(x - 0.22, z, x + 0.22, z, 0.44, y - 0.4, y + 0.35, y - 0.4, y + 0.35, C.medio, C.medio);
    const yl = y + H - 1.2;
    const ex = x + dx * 1.48, ez = z + dz * 1.48;
    muro(x, z, ex, ez, 0.1, yl, yl + 0.1, yl, yl + 0.1, C.poste);
    muro(ex - dx * 0.3, ez - dz * 0.3, ex + dx * 0.4, ez + dz * 0.4, 0.3, yl - 0.12, yl + 0.08, yl - 0.12, yl + 0.08, C.poste, C.poste);
    // Panel solar inclinado sobre el fuste.
    const yp = y + H + 0.15;
    const sx = -dz, sz = dx;
    const Q = (u, w, h) => [x + dx * u + sx * w, yp + h, z + dz * u + sz * w];
    const a = Q(-0.9, -0.6, -0.3), b = Q(0.9, -0.6, 0.3), c = Q(0.9, 0.6, 0.3), d = Q(-0.9, 0.6, -0.3);
    M.piso(a, b, c, d, C.panel);
    M.quad(a, b, c, d, ABAJO, C.panelMarco);
    columna(x, z, 0.06, y + H - 0.05, yp, C.panelMarco, 4);
    const rot = Math.atan2(-dz, dx);
    cel.luces.push({ x, y: yl - 0.13 - 7.12, z, rot, esc: 1, suelo: y });
    const f = { x: ex, y: yl - 0.4, z: ez };
    cel.faroles.push(f);
    faroles.push(f);
    const q = { clave: 'poste', x, z, r: 0.22, y, y0: y - 1, y1: y + 2.5 };
    choques.push(q); cel.choques.push(q);
    contar('posteSolar');
  };
  const ocupadoPoste = [];
  const librePoste = (x, z) => !ocupadoPoste.some(([a, b]) => (a - x) ** 2 + (b - z) ** 2 < 14 * 14);
  for (const v of vias) {
    let i = 0;
    for (let s = v.id === 'eje' ? 24 : 26; s < v.largo - 20; s += 30, i++) {
      const st = estacion(v, s);
      const l = i % 2 ? 1 : -1;
      const esP = v.id === 'eje' && s > sA && s < sB;
      const o = l * (v.ext - (esP ? 0.18 : -0.45));
      const p = lat(st, o);
      if (enMesa(p[0], p[2], v, 1) || !librePoste(p[0], p[2])) continue;
      const y = esP ? yPuente + 0.4 : Math.max(relieve(p[0], p[2]), indice.consultar(p[0], p[2]));
      if (!esP && y < p[1] - 0.8) continue;
      ocupadoPoste.push([p[0], p[2]]);
      poste(p[0], p[2], y, -st.nx * l, -st.nz * l);
    }
  }
  const postesBajos = [[BAJAS[0], 1], [BAJAS[1], -1], [BAJAS[2], -1], [BAJAS[3], 1]];
  for (const [via, l] of postesBajos) {
    const len = largo(via.pts);
    for (let s = 20; s < len - 10; s += 34) {
      const st = puntoEn(via.pts, s);
      const x = st.x + st.nx * l * (via.hw + 1.3), z = st.z + st.nz * l * (via.hw + 1.3);
      if (!enZonaIntercambiador(x, z) || libreBajo(x, z) < 0.8 || !librePoste(x, z)) continue;
      if (enMesa(x, z, null, 8) || indice.consultar(x, z) > -Infinity) continue;
      ocupadoPoste.push([x, z]);
      poste(x, z, relieve(x, z) + 0.4, -st.nx * l, -st.nz * l);
    }
  }

  const enPuente = (x, z) => {
    const dx = x - pA.x, dz = z - pA.z;
    const u = dx * pA.tx + dz * pA.tz, w = dx * pA.nx + dz * pA.nz;
    return u > 0 && u < sB - sA && Math.abs(w) <= EXT;
  };

  // Rejilla de choques.
  const rej = new Map();
  const claveR = (i, j) => i * 4096 + j;
  for (const q of choques) {
    q.c = Math.cos(q.yaw || 0); q.sn = Math.sin(q.yaw || 0);
    const R = (q.r ?? Math.hypot(q.hx, q.hz)) + 3;
    for (let i = Math.floor((q.x - R) / 16); i <= Math.floor((q.x + R) / 16); i++)
      for (let j = Math.floor((q.z - R) / 16); j <= Math.floor((q.z + R) / 16); j++) {
        const k = claveR(i, j); let l = rej.get(k); if (!l) rej.set(k, (l = [])); l.push(q);
      }
  }

  const segs = [];
  for (const v of vias) for (let i = 0; i < v.pts.length - 1; i++) segs.push([v.pts[i], v.pts[i + 1]]);
  const cerca = (x, z) => x > 870 && x < 1130 && z > -1690 && z < -1440;
  const enEje = (x, z) => {
    for (const [a, b] of segs) if (Math.abs(x - a[0]) < 100 && Math.abs(z - a[1]) < 100 && distanciaSeg(x, z, a, b) < 1.6) return true;
    return false;
  };

  const celdas = new Map();
  for (const [k, c] of piezas) {
    celdas.set(k, { obra: c.obra.geometria(), marcas: c.marcas.geometria(), asfalto: c.asfalto.geometria(), pasto: c.pasto.geometria(), choques: c.choques, faroles: c.faroles, luces: c.luces });
  }
  const triangulos = [...piezas.values()].reduce((n, c) => n + (c.obra.p.length + c.marcas.p.length + c.asfalto.p.length + c.pasto.p.length) / 9, 0);

  return {
    celdas, choques, faroles, elementos, triangulos, vias, yPuente, yLosa, span, enPuente,
    limites: { sA, sB, sSur, sNorte },
    alto(x, z) { return indice.consultar(x, z); },
    /** Nivel que corresponde a un actor según la altura que traía. */
    nivel(x, z, base, yRef) {
      if (x < 840 || x >= 1240 || z < -1730 || z >= -1330) return base;
      const up = indice.consultar(x, z);
      if (up <= base) return base;
      if (!enPuente(x, z)) return up;
      if (yRef === undefined || yRef === null) return base;
      return yRef > base + (up - base) * 0.5 ? up : base;
    },
    /** Indica si un segmento de la red vial pertenece al paso elevado. */
    /** Vía elevada que recorre un segmento de la red. */
    viaDe(ax, az, bx, bz) {
      const mx = (ax + bx) / 2, mz = (az + bz) / 2;
      if (!cerca(mx, mz) || !enEje(mx, mz)) return null;
      const [dx, dz] = norm(bx - ax, bz - az);
      let mejor = null, dm = 1.6;
      for (const v of vias) {
        const q = puntoEn(v.pts, abscisa(v.pts, mx, mz));
        const d = Math.hypot(q.x - mx, q.z - mz);
        if (d < dm && Math.abs(q.tx * dx + q.tz * dz) > 0.95) { dm = d; mejor = v; }
      }
      return mejor;
    },
    nivelCarril(x, z, base, via) {
      if (!via) return base;
      const y = via.yEn(abscisa(via.pts, x, z));
      const up = indice.consultar(x, z);
      return Math.max(base, up > y - 0.4 && up < y + 0.4 ? up : y);
    },
    /** Cota inferior del tablero sobre un punto, o -Infinity. */
    techoBajo(x, z) { return enPuente(x, z) ? yLosa : -Infinity; },
    /** Empuja un círculo fuera de barandas, estribos y muros de su mismo nivel. */
    colision(x0, z0, x1, z1, r, y, out) {
      out.x = x1; out.z = z1;
      if (x1 < 860 || x1 > 1220 || z1 < -1700 || z1 > -1430) return out;
      const pasos = Math.max(1, Math.min(8, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / (r * 0.7))));
      let x = x0, z = z0;
      const sx = (x1 - x0) / pasos, sz = (z1 - z0) / pasos;
      for (let k = 0; k < pasos; k++) {
        x += sx; z += sz;
        for (let it = 0; it < 3; it++) {
          const l = rej.get(claveR(Math.floor(x / 16), Math.floor(z / 16)));
          if (!l) break;
          let toco = false;
          for (let n = 0; n < l.length; n++) {
            const q = l[n];
            if (y < q.y0 || y > q.y1) continue;
            const dx = x - q.x, dz = z - q.z;
            if (q.r !== undefined) {
              const m = r + q.r, d2 = dx * dx + dz * dz;
              if (d2 >= m * m) continue;
              const d = Math.sqrt(d2) || 1e-3;
              x += (dx / d) * (m - d); z += (dz / d) * (m - d); toco = true; continue;
            }
            const lx = dx * q.c - dz * q.sn, lz = dx * q.sn + dz * q.c;
            const px = lx < -q.hx ? -q.hx : lx > q.hx ? q.hx : lx;
            const pzz = lz < -q.hz ? -q.hz : lz > q.hz ? q.hz : lz;
            let nx = lx - px, nz = lz - pzz, d;
            const d2 = nx * nx + nz * nz;
            if (d2 >= r * r) continue;
            if (d2 > 1e-10) { const e = Math.sqrt(d2); nx /= e; nz /= e; d = r - e; }
            else { nz = lz < 0 ? -1 : 1; nx = 0; d = q.hz - Math.abs(lz) + r; }
            x += (nx * q.c + nz * q.sn) * (d + 0.001);
            z += (-nx * q.sn + nz * q.c) * (d + 0.001);
            toco = true;
          }
          if (!toco) break;
        }
      }
      out.x = x; out.z = z;
      return out;
    },
  };
}
