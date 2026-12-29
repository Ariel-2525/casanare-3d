import * as THREE from 'three';

const ANCHO_VIA = {
  primaria: 10.6,
  secundaria: 8.8,
  terciaria: 7.4,
  residencial: 6.2,
  servicio: 4.4,
  peatonal: 2.6,
};

const MARGEN_ANDEN = 1.65;
const HOLGURA_CALZADA = 0.28;

/**
 * Señales verticales de nomenclatura urbana, al estilo colombiano:
 * dos palas cruzadas con el nombre real de cada vía del cruce.
 * Solo se dibujan cerca del jugador; los nombres salen de la cartografía
 * del juego y, si faltan, de OpenStreetMap.
 */

export const RADIO_NOMENCLATURA = 168;
export const TIPOS_VIA_URBANA = new Set(['residencial', 'terciaria', 'secundaria', 'primaria']);

const PREFIJO = /^(calle|carrera|diagonal|transversal|avenida)\b/i;

export function esNombreNomenclatura(nombre) {
  return Boolean(nombre && PREFIJO.test(String(nombre).trim()));
}

export function normalizarNombreVia(nombre) {
  return String(nombre || '')
    .replace(/\s+/g, ' ')
    .trim();
}

function distPuntoSeg(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az;
  const l2 = dx * dx + dz * dz;
  if (l2 < 1e-9) return Math.hypot(px - ax, pz - az);
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l2));
  return Math.hypot(px - (ax + t * dx), pz - (az + t * dz));
}

function distPoli(px, pz, pts) {
  let d = Infinity;
  for (let i = 0; i < pts.length - 1; i++) {
    d = Math.min(d, distPuntoSeg(px, pz, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]));
  }
  return d;
}

function rumbo(pts) {
  const a = pts[0], b = pts[pts.length - 1];
  return Math.atan2(b[1] - a[1], b[0] - a[0]);
}

function deltaAng(a, b) {
  let d = Math.abs(a - b) % Math.PI;
  if (d > Math.PI / 2) d = Math.PI - d;
  return d;
}

function cruceSegmentos(a, b, c, d) {
  const rX = b[0] - a[0], rZ = b[1] - a[1];
  const sX = d[0] - c[0], sZ = d[1] - c[1];
  const den = rX * sZ - rZ * sX;
  if (Math.abs(den) < 1e-8) return null;
  const t = ((c[0] - a[0]) * sZ - (c[1] - a[1]) * sX) / den;
  const u = ((c[0] - a[0]) * rZ - (c[1] - a[1]) * rX) / den;
  if (t < -0.02 || t > 1.02 || u < -0.02 || u > 1.02) return null;
  return [a[0] + t * rX, a[1] + t * rZ];
}

function casiCruce(p1, p2, maxD = 7.5) {
  let mejor = null, mejorD = maxD;
  for (let i = 0; i < p1.length - 1; i++) {
    for (let j = 0; j < p2.length - 1; j++) {
      const hit = cruceSegmentos(p1[i], p1[i + 1], p2[j], p2[j + 1]);
      if (hit) return hit;
      const mx = (p1[i][0] + p1[i + 1][0]) * 0.5;
      const mz = (p1[i][1] + p1[i + 1][1]) * 0.5;
      const d = distPuntoSeg(mx, mz, p2[j][0], p2[j][1], p2[j + 1][0], p2[j + 1][1]);
      if (d < mejorD) {
        mejorD = d;
        mejor = [mx, mz];
      }
    }
  }
  return mejor;
}

function claveCubo(ix, iz) {
  return ix + ',' + iz;
}

function meterEnCubos(cubos, i, minX, maxX, minZ, maxZ, tam, margen) {
  const x0 = Math.floor((minX - margen) / tam);
  const x1 = Math.floor((maxX + margen) / tam);
  const z0 = Math.floor((minZ - margen) / tam);
  const z1 = Math.floor((maxZ + margen) / tam);
  for (let ix = x0; ix <= x1; ix++) {
    for (let iz = z0; iz <= z1; iz++) {
      const k = claveCubo(ix, iz);
      let arr = cubos.get(k);
      if (!arr) cubos.set(k, (arr = []));
      if (arr[arr.length - 1] !== i) arr.push(i);
    }
  }
}

function indexarPolilineas(items, ptsDe, tam, margen) {
  const cubos = new Map();
  for (let i = 0; i < items.length; i++) {
    const pts = ptsDe(items[i], i);
    if (!pts || pts.length < 2) continue;
    for (let s = 0; s < pts.length - 1; s++) {
      const a = pts[s], b = pts[s + 1];
      meterEnCubos(cubos, i, Math.min(a[0], b[0]), Math.max(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[1], b[1]), tam, margen);
    }
  }
  return { cubos, tam };
}

function indicesCerca(indice, x, z, radio) {
  const vistos = new Set();
  const out = [];
  const x0 = Math.floor((x - radio) / indice.tam);
  const x1 = Math.floor((x + radio) / indice.tam);
  const z0 = Math.floor((z - radio) / indice.tam);
  const z1 = Math.floor((z + radio) / indice.tam);
  for (let ix = x0; ix <= x1; ix++) {
    for (let iz = z0; iz <= z1; iz++) {
      const arr = indice.cubos.get(claveCubo(ix, iz));
      if (!arr) continue;
      for (const i of arr) {
        if (vistos.has(i)) continue;
        vistos.add(i);
        out.push(i);
      }
    }
  }
  out.sort((a, b) => a - b);
  return out;
}

/** Completa el nombre de un tramo sin etiqueta usando una vía OSM cercana y alineada. */
export function completarNombreOsm(tipo, pts, osmVias, indiceOsm = null) {
  if (!pts || pts.length < 2 || !osmVias?.length) return { nombre: '', fuente: null };
  const mx = pts.reduce((s, p) => s + p[0], 0) / pts.length;
  const mz = pts.reduce((s, p) => s + p[1], 0) / pts.length;
  const rumboVia = rumbo(pts);
  let mejor = null, mejorD = 8;
  const candidatos = indiceOsm ? indicesCerca(indiceOsm, mx, mz, 8) : null;
  const total = candidatos ? candidatos.length : osmVias.length;
  for (let n = 0; n < total; n++) {
    const i = candidatos ? candidatos[n] : n;
    const [nombre, highway, opts] = osmVias[i];
    if (!nombre || !opts || opts.length < 2) continue;
    const d = distPoli(mx, mz, opts);
    if (d >= mejorD) continue;
    if (deltaAng(rumboVia, rumbo(opts)) > 0.48) continue;
    mejorD = d;
    mejor = nombre;
  }
  return mejor ? { nombre: normalizarNombreVia(mejor), fuente: 'osm' } : { nombre: '', fuente: null };
}

export function indexarViasNomenclatura(celdas, osmVias = []) {
  const vias = [];
  const vistos = new Set();
  const indiceOsm = osmVias.length
    ? indexarPolilineas(osmVias, (v) => v?.[2], 48, 8)
    : null;
  for (const celda of celdas) {
    for (const [tipo, nombreCrudo, pts] of celda.vias || celda.v || []) {
      if (!TIPOS_VIA_URBANA.has(tipo) || !pts || pts.length < 2) continue;
      let nombre = normalizarNombreVia(nombreCrudo);
      let fuente = nombre ? 'cartografia' : null;
      if (!nombre) {
        const fill = completarNombreOsm(tipo, pts, osmVias, indiceOsm);
        nombre = fill.nombre;
        fuente = fill.fuente;
      }
      if (!nombre) continue;
      const clave = `${nombre}|${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}|${pts[pts.length - 1][0].toFixed(1)},${pts[pts.length - 1][1].toFixed(1)}`;
      if (vistos.has(clave)) continue;
      vistos.add(clave);
      vias.push({ tipo, nombre, fuente, pts, ancho: ANCHO_VIA[tipo] || 6.2 });
    }
  }
  return vias;
}

export function indexarCalzadas(celdas) {
  const vias = [];
  const vistos = new Set();
  for (const celda of celdas) {
    for (const [tipo, , pts] of celda.vias || celda.v || []) {
      if (!pts || pts.length < 2 || tipo === 'peatonal') continue;
      const ancho = ANCHO_VIA[tipo];
      if (!ancho) continue;
      const clave = `${tipo}|${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}|${pts[pts.length - 1][0].toFixed(1)},${pts[pts.length - 1][1].toFixed(1)}`;
      if (vistos.has(clave)) continue;
      vistos.add(clave);
      vias.push({ tipo, pts, ancho, caja: cajaVia(pts) });
    }
  }
  return vias;
}

export function anillosEdificio(celdas) {
  const anillos = [];
  for (const celda of celdas) {
    if (celda.edificios) {
      for (const ed of celda.edificios) if (ed?.anillo?.length >= 3) anillos.push(ed.anillo);
    } else {
      for (const item of celda.e || []) {
        const anillo = item?.[1];
        if (anillo?.length >= 3) anillos.push(anillo);
      }
    }
  }
  return anillos;
}

function rumboLocal(pts, x, z) {
  let mejor = 0, mejorD = Infinity;
  for (let i = 0; i < pts.length - 1; i++) {
    const d = distPuntoSeg(x, z, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]);
    if (d < mejorD) {
      mejorD = d;
      mejor = Math.atan2(pts[i + 1][1] - pts[i][1], pts[i + 1][0] - pts[i][0]);
    }
  }
  return mejor;
}

function puntoEnAnilloLocal(x, z, anillo) {
  let dentro = false;
  for (let i = 0, j = anillo.length - 1; i < anillo.length; j = i++) {
    const xi = anillo[i][0], zi = anillo[i][1], xj = anillo[j][0], zj = anillo[j][1];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / ((zj - zi) || 1e-12) + xi) dentro = !dentro;
  }
  return dentro;
}

export function senalSobreCalzada(x, z, calzadas, holgura = HOLGURA_CALZADA) {
  for (const via of calzadas) {
    if (distPoli(x, z, via.pts) < via.ancho * 0.5 + holgura) return true;
  }
  return false;
}

export function senalEnEdificio(x, z, anillos, margen = 0.45) {
  for (const anillo of anillos) {
    if (puntoEnAnilloLocal(x, z, anillo)) return true;
    if (distPoli(x, z, anillo.concat([anillo[0]])) < margen) return true;
  }
  return false;
}

export function contarSenalesSobreCalzada(senales, calzadas) {
  let n = 0;
  for (const s of senales) if (senalSobreCalzada(s.x, s.z, calzadas)) n++;
  return n;
}

function cajaVia(pts) {
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (let i = 0; i < pts.length; i++) {
    const x = pts[i][0], z = pts[i][1];
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
  }
  return { minX, maxX, minZ, maxZ };
}

function cajasCerca(a, b, margen) {
  return a.minX - margen <= b.maxX && a.maxX + margen >= b.minX && a.minZ - margen <= b.maxZ && a.maxZ + margen >= b.minZ;
}

export function detectarCrucesNomenclatura(vias) {
  const cruces = [];
  const cajas = vias.map((v) => cajaVia(v.pts));
  const indice = indexarPolilineas(vias, (v) => v.pts, 48, 4.2);
  for (let i = 0; i < vias.length; i++) {
    const a = vias[i];
    const caja = cajas[i];
    const vistos = new Set();
    const vecinos = [];
    const pts = a.pts;
    for (let s = 0; s < pts.length - 1; s++) {
      const mx = (pts[s][0] + pts[s + 1][0]) * 0.5;
      const mz = (pts[s][1] + pts[s + 1][1]) * 0.5;
      const radio = Math.hypot(pts[s + 1][0] - pts[s][0], pts[s + 1][1] - pts[s][1]) * 0.5 + 4.2;
      for (const j of indicesCerca(indice, mx, mz, radio)) {
        if (j <= i || vistos.has(j)) continue;
        vistos.add(j);
        vecinos.push(j);
      }
    }
    vecinos.sort((p, q) => p - q);
    for (const j of vecinos) {
      if (j <= i) continue;
      const b = vias[j];
      if (a.nombre === b.nombre) continue;
      if (!esNombreNomenclatura(a.nombre) && !esNombreNomenclatura(b.nombre)) continue;
      if (!cajasCerca(cajas[i], cajas[j], 4.2)) continue;
      const hit = casiCruce(a.pts, b.pts, 4.2);
      if (!hit) continue;
      const [x, z] = hit;
      let existente = cruces.find((c) => Math.hypot(c.x - x, c.z - z) < 14);
      if (!existente) {
        existente = { x, z, vias: [] };
        cruces.push(existente);
      }
      for (const v of [a, b]) {
        if (!existente.vias.some((q) => q.nombre === v.nombre)) existente.vias.push(v);
      }
    }
  }
  return cruces.filter((c) => c.vias.length >= 2);
}

function elegirNombres(cruce) {
  const orden = [...cruce.vias].sort((a, b) => {
    const na = esNombreNomenclatura(a.nombre) ? 0 : 1;
    const nb = esNombreNomenclatura(b.nombre) ? 0 : 1;
    return na - nb || a.nombre.localeCompare(b.nombre, 'es');
  });
  return [orden[0], orden[1]];
}

function calzadasCerca(calzadas, x, z, radio = 28) {
  const cerca = [];
  for (const via of calzadas) {
    const caja = via.caja;
    if (caja && (x < caja.minX - radio || x > caja.maxX + radio || z < caja.minZ - radio || z > caja.maxZ + radio)) continue;
    if (distPoli(x, z, via.pts) < radio) cerca.push(via);
  }
  return cerca;
}

function edificiosCerca(anillos, x, z, radio = 22) {
  const cerca = [];
  for (const anillo of anillos) {
    let cx = 0, cz = 0;
    for (const p of anillo) { cx += p[0]; cz += p[1]; }
    cx /= anillo.length; cz /= anillo.length;
    if (Math.hypot(cx - x, cz - z) < radio) cerca.push(anillo);
  }
  return cerca;
}

function candidatoEsquina(cruce, rumboA, rumboB, anchoA, anchoB, sa, sb, extra) {
  const offA = anchoA * 0.5 + MARGEN_ANDEN + extra;
  const offB = anchoB * 0.5 + MARGEN_ANDEN + extra;
  const nax = Math.cos(rumboA + Math.PI / 2), naz = Math.sin(rumboA + Math.PI / 2);
  const nbx = Math.cos(rumboB + Math.PI / 2), nbz = Math.sin(rumboB + Math.PI / 2);
  return [
    cruce.x + nax * offA * sa + nbx * offB * sb,
    cruce.z + naz * offA * sa + nbz * offB * sb,
  ];
}

export function ubicarSenales(cruces, calzadas = [], edificios = []) {
  const senales = [];
  for (const cruce of cruces) {
    const [viaA, viaB] = elegirNombres(cruce);
    const rumboA = rumboLocal(viaA.pts, cruce.x, cruce.z);
    const rumboB = rumboLocal(viaB.pts, cruce.x, cruce.z);
    const viasCerca = calzadasCerca(calzadas.length ? calzadas : cruce.vias, cruce.x, cruce.z, 48);
    const edsCerca = edificiosCerca(edificios, cruce.x, cruce.z);
    const anchoCruce = Math.max(...cruce.vias.map((v) => v.ancho || 6.2), viaA.ancho, viaB.ancho);
    let elegido = null;
    const probar = (sx, sz, exigirLibre) => {
      const locales = calzadasCerca(viasCerca, sx, sz, 24);
      if (senalSobreCalzada(sx, sz, locales)) return false;
      if (exigirLibre && edsCerca.length && senalEnEdificio(sx, sz, edsCerca)) return false;
      elegido = [sx, sz];
      return true;
    };
    for (let extra = 0; extra <= 8 && !elegido; extra += 0.45) {
      for (const sa of [-1, 1]) {
        for (const sb of [-1, 1]) {
          const [sx, sz] = candidatoEsquina(cruce, rumboA, rumboB, anchoCruce, anchoCruce, sa, sb, extra);
          if (probar(sx, sz, true)) break;
        }
        if (elegido) break;
      }
    }
    if (!elegido) {
      for (let radio = anchoCruce * 0.5 + MARGEN_ANDEN; radio <= 22 && !elegido; radio += 0.5) {
        for (let k = 0; k < 16; k++) {
          const ang = (k / 16) * Math.PI * 2;
          if (probar(cruce.x + Math.cos(ang) * radio, cruce.z + Math.sin(ang) * radio, true)) break;
        }
      }
    }
    if (!elegido) {
      for (let radio = anchoCruce * 0.5 + MARGEN_ANDEN; radio <= 26 && !elegido; radio += 0.5) {
        for (let k = 0; k < 16; k++) {
          const ang = (k / 16) * Math.PI * 2;
          if (probar(cruce.x + Math.cos(ang) * radio, cruce.z + Math.sin(ang) * radio, false)) break;
        }
      }
    }
    const [sx, sz] = elegido || [cruce.x + anchoCruce, cruce.z + anchoCruce];
    senales.push({
      x: sx,
      z: sz,
      cruceX: cruce.x,
      cruceZ: cruce.z,
      rot: rumboA,
      nombreA: viaA.nombre,
      nombreB: viaB.nombre,
      fuenteA: viaA.fuente,
      fuenteB: viaB.fuente,
    });
  }
  return senales;
}

export function inventariarNomenclatura(celdas, osmVias = []) {
  const vias = indexarViasNomenclatura(celdas, osmVias);
  const cruces = detectarCrucesNomenclatura(vias);
  const calzadas = indexarCalzadas(celdas);
  const edificios = anillosEdificio(celdas);
  const senales = ubicarSenales(cruces, calzadas, edificios);
  const fuentes = { cartografia: 0, osm: 0, mixto: 0 };
  for (const s of senales) {
    if (s.fuenteA === 'osm' || s.fuenteB === 'osm') {
      if (s.fuenteA === 'cartografia' || s.fuenteB === 'cartografia') fuentes.mixto++;
      else fuentes.osm++;
    } else fuentes.cartografia++;
  }
  return {
    vias: vias.length,
    cruces: cruces.length,
    senales,
    fuentes,
    sobreCalzada: contarSenalesSobreCalzada(senales, calzadas),
  };
}

function crearAtlas(nombres) {
  if (typeof document === 'undefined') return null;
  const unicos = [...new Set(nombres.filter(Boolean))];
  const cols = 4;
  const cw = 256, ch = 48;
  const rows = Math.max(1, Math.ceil(unicos.length / cols));
  const canvas = document.createElement('canvas');
  canvas.width = cols * cw;
  canvas.height = rows * ch;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#1f6b3a';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const mapa = new Map();
  unicos.forEach((nombre, i) => {
    const c = i % cols, r = Math.floor(i / cols);
    const x = c * cw, y = r * ch;
    ctx.fillStyle = '#1b5e34';
    ctx.fillRect(x + 1, y + 1, cw - 2, ch - 2);
    ctx.strokeStyle = '#f4f7f2';
    ctx.lineWidth = 3;
    ctx.strokeRect(x + 3, y + 3, cw - 6, ch - 6);
    ctx.fillStyle = '#f7faf6';
    let tam = 22;
    ctx.font = `700 ${tam}px "Arial Narrow", Arial, sans-serif`;
    const texto = nombre.toUpperCase();
    while (tam > 11 && ctx.measureText(texto).width > cw - 18) {
      tam -= 1;
      ctx.font = `700 ${tam}px "Arial Narrow", Arial, sans-serif`;
    }
    ctx.fillText(texto, x + cw / 2, y + ch / 2 + 1);
    mapa.set(nombre, {
      u0: x / canvas.width,
      v0: 1 - (y + ch) / canvas.height,
      u1: (x + cw) / canvas.width,
      v1: 1 - y / canvas.height,
    });
  });
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return { tex, mapa, canvas };
}

function pala(ancho, alto, uv) {
  const g = new THREE.PlaneGeometry(ancho, alto);
  if (uv) {
    const u = g.attributes.uv;
    u.setXY(0, uv.u0, uv.v1);
    u.setXY(1, uv.u1, uv.v1);
    u.setXY(2, uv.u0, uv.v0);
    u.setXY(3, uv.u1, uv.v0);
  }
  return g;
}

function fusionarPalas(frente, reverso) {
  const g = new THREE.BufferGeometry();
  const base = frente.attributes.position.count;
  for (const nombre of ['position', 'normal', 'uv']) {
    const a = frente.attributes[nombre];
    const b = reverso.attributes[nombre];
    const datos = new Float32Array(a.array.length + b.array.length);
    datos.set(a.array, 0);
    datos.set(b.array, a.array.length);
    g.setAttribute(nombre, new THREE.BufferAttribute(datos, a.itemSize));
  }
  const ia = frente.index.array;
  const ib = reverso.index.array;
  const indices = new Uint16Array(ia.length + ib.length);
  indices.set(ia, 0);
  for (let i = 0; i < ib.length; i++) indices[ia.length + i] = ib[i] + base;
  g.setIndex(new THREE.BufferAttribute(indices, 1));
  frente.dispose();
  reverso.dispose();
  return g;
}

/** Placa con el mismo nombre legible por el frente y por el reverso. */
export function palaLegible(ancho, alto, uv) {
  const frente = pala(ancho, alto, uv);
  frente.translate(0, 0, 0.012);
  const reverso = pala(ancho, alto, uv);
  reverso.rotateY(Math.PI);
  reverso.translate(0, 0, 0.012);
  return fusionarPalas(frente, reverso);
}

const _palaPos = new THREE.Vector3();
const _palaQuat = new THREE.Quaternion();
const _palaEsc = new THREE.Vector3(1, 1, 1);
const _palaMat = new THREE.Matrix4();
const _palaEuler = new THREE.Euler(0, 0, 0, 'YXZ');

function anexarGeometria(dest, geo) {
  const base = dest.pos.length / 3;
  const p = geo.attributes.position;
  const n = geo.attributes.normal;
  const uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    dest.pos.push(p.getX(i), p.getY(i), p.getZ(i));
    dest.nor.push(n.getX(i), n.getY(i), n.getZ(i));
    dest.uv.push(uv.getX(i), uv.getY(i));
  }
  const idx = geo.index.array;
  for (let i = 0; i < idx.length; i++) dest.idx.push(idx[i] + base);
}

/** Hornea las palas de todas las señales en una sola geometría, con el mismo aspecto. */
export function fusionarPalasEnMundo(senales, alturas, atlas) {
  const dest = { pos: [], nor: [], uv: [], idx: [] };
  for (let i = 0; i < senales.length; i++) {
    const s = senales[i];
    const y = alturas[i];
    _palaEuler.set(0, s.rot, 0);
    _palaQuat.setFromEuler(_palaEuler);
    _palaPos.set(s.x, y, s.z);
    _palaMat.compose(_palaPos, _palaQuat, _palaEsc);
    const uvA = atlas?.mapa.get(s.nombreA);
    const uvB = atlas?.mapa.get(s.nombreB);
    const palaA = palaLegible(1.78, 0.38, uvA);
    palaA.translate(1.02, 2.46, 0);
    palaA.applyMatrix4(_palaMat);
    anexarGeometria(dest, palaA);
    palaA.dispose();
    const palaB = palaLegible(1.78, 0.38, uvB);
    palaB.translate(1.02, 2.02, 0);
    palaB.rotateY(Math.PI / 2);
    palaB.applyMatrix4(_palaMat);
    anexarGeometria(dest, palaB);
    palaB.dispose();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(dest.pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(dest.nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(dest.uv, 2));
  g.setIndex(dest.idx);
  g.computeBoundingSphere();
  return g;
}

function claveSenal(s) {
  return `${s.x.toFixed(2)},${s.z.toFixed(2)},${s.rot.toFixed(3)},${s.nombreA}|${s.nombreB}`;
}

export class SistemaNomenclatura {
  constructor(escena) {
    this.escena = escena;
    this.grupo = new THREE.Group();
    this.grupo.name = 'nomenclatura_urbana';
    escena.add(this.grupo);
    this.osm = [];
    this.ciudad = null;
    this.activas = 0;
    this.inventario = null;
    this._atlas = null;
    this._matPoste = new THREE.MeshStandardMaterial({ color: 0xb7c0c6, roughness: 0.42, metalness: 0.35 });
    this._matPala = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.48,
      metalness: 0.08,
      side: THREE.FrontSide,
      emissive: new THREE.Color(0x1a3d24),
      emissiveIntensity: 0.22,
    });
    this._ultimo = { x: Infinity, z: Infinity, version: -1 };
    this._noche = 0;
    this._cache = { version: -1, cruces: null, calzadas: null, edificios: null, puestas: new Map() };
    this._firma = '';
    this._posteGeo = new THREE.CylinderGeometry(0.045, 0.055, 2.02, 6);
    this._posteGeo.translate(0, 1.01, 0);
    this._dummy = new THREE.Object3D();
  }

  async configurar(ciudadId, baseDatos = './datos') {
    this.limpiarMallas();
    if (this._atlas) {
      this._atlas.tex.dispose();
      this._atlas = null;
      this._matPala.map = null;
      this._atlasClave = '';
    }
    this.ciudad = ciudadId;
    this.osm = [];
    this.inventario = null;
    this._cache = { version: -1, cruces: null, calzadas: null, edificios: null, puestas: new Map() };
    this._firma = '';
    try {
      const resp = await fetch(`${baseDatos}/${ciudadId}/nombres-osm.json`);
      if (resp.ok) {
        const datos = await resp.json();
        this.osm = (datos.vias || []).map((v) => [v[0], v[1], v[2]]);
      }
    } catch {
      this.osm = [];
    }
  }

  establecerNoche(nivel) {
    this._noche = nivel;
    this._matPala.emissiveIntensity = 0.18 + nivel * 0.55;
  }

  _prepararCache(mundo) {
    if (this._cache.version === mundo.versionCeldas && this._cache.cruces) return;
    const celdas = [...mundo.celdas.values()];
    const vias = indexarViasNomenclatura(celdas, this.osm);
    this._cache = {
      version: mundo.versionCeldas,
      cruces: detectarCrucesNomenclatura(vias),
      calzadas: indexarCalzadas(celdas),
      edificios: anillosEdificio(celdas),
      puestas: new Map(),
    };
  }

  _senalesCerca(mundo, x, z) {
    this._prepararCache(mundo);
    const cerca = [];
    const pendientes = [];
    for (const cruce of this._cache.cruces) {
      if (Math.hypot(cruce.x - x, cruce.z - z) >= RADIO_NOMENCLATURA) continue;
      const clave = `${cruce.x.toFixed(2)},${cruce.z.toFixed(2)}`;
      const previa = this._cache.puestas.get(clave);
      if (previa) cerca.push(previa);
      else pendientes.push(cruce);
    }
    if (pendientes.length) {
      const nuevas = ubicarSenales(pendientes, this._cache.calzadas, this._cache.edificios);
      for (let i = 0; i < pendientes.length; i++) {
        const clave = `${pendientes[i].x.toFixed(2)},${pendientes[i].z.toFixed(2)}`;
        this._cache.puestas.set(clave, nuevas[i]);
        cerca.push(nuevas[i]);
      }
    }
    return cerca;
  }

  actualizar(mundo, x, z) {
    if (!mundo?.celdas) return;
    const version = mundo.versionCeldas;
    if (version === this._ultimo.version && Math.hypot(x - this._ultimo.x, z - this._ultimo.z) < 22) return;
    this._ultimo = { x, z, version };
    const senales = this._senalesCerca(mundo, x, z);
    const firma = senales.map(claveSenal).join(';');
    if (firma === this._firma) return;
    this._dibujar(senales, mundo);
  }

  inventariarCeldas(celdas) {
    this.inventario = inventariarNomenclatura(celdas, this.osm);
    return this.inventario;
  }

  _dibujar(senales, mundo) {
    this.limpiarMallas();
    this.activas = senales.length;
    this._firma = senales.map(claveSenal).join(';');
    if (!senales.length) return;
    const nombres = senales.flatMap((s) => [s.nombreA, s.nombreB]);
    const claveAtlas = [...new Set(nombres.filter(Boolean))].sort().join('|');
    if (!this._atlas || this._atlasClave !== claveAtlas) {
      if (this._atlas) this._atlas.tex.dispose();
      this._atlas = crearAtlas(nombres);
      this._atlasClave = claveAtlas;
    }
    if (this._atlas) this._matPala.map = this._atlas.tex;
    const postes = new THREE.InstancedMesh(this._posteGeo, this._matPoste, senales.length);
    postes.castShadow = false;
    postes.frustumCulled = true;
    const dummy = this._dummy;
    const alturas = new Array(senales.length);
    for (let i = 0; i < senales.length; i++) {
      const s = senales[i];
      const y = mundo.alturaSuperficie ? mundo.alturaSuperficie(s.x, s.z, true) : 0;
      alturas[i] = y;
      dummy.position.set(s.x, y, s.z);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      postes.setMatrixAt(i, dummy.matrix);
    }
    postes.instanceMatrix.needsUpdate = true;
    postes.computeBoundingSphere();
    this.grupo.add(postes);
    const palas = new THREE.Mesh(fusionarPalasEnMundo(senales, alturas, this._atlas), this._matPala);
    palas.castShadow = false;
    palas.receiveShadow = false;
    this.grupo.add(palas);
  }

  limpiarMallas() {
    for (const hijo of [...this.grupo.children]) {
      this.grupo.remove(hijo);
      if (hijo.isInstancedMesh) hijo.dispose();
      else hijo.geometry?.dispose();
    }
    this.activas = 0;
    this._firma = '';
  }

  disponer() {
    this.limpiarMallas();
    if (this._atlas) {
      this._atlas.tex.dispose();
      this._atlas = null;
      this._matPala.map = null;
    }
    this._posteGeo?.dispose();
    this.escena.remove(this.grupo);
    this._matPoste.dispose();
    this._matPala.dispose();
  }
}
