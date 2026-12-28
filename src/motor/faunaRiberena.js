import * as THREE from 'three';
import { azarEn, presupuestoNaturaleza } from './naturaleza.js';
import { ANCHO_VIA_3D, NIVEL_AGUA } from './mallas.js';
import { limitesAnillo, puntoEnAnillo, puntoMasCercanoEnSegmento } from './proyeccion.js';
import { IndiceSuperficie } from './superficie.js';

const ESPECIES = ['garza', 'pato', 'chiguiro', 'pez'];

/**
 * Une piezas con color por vértice en una sola geometría apta para instancias.
 * El atributo `parte` marca lo que anima el sombreador.
 */
function unir(piezas) {
  const P = [], N = [], C = [], A = [];
  const col = new THREE.Color();
  for (const { geo, color, pos = [0, 0, 0], esc = [1, 1, 1], rot = [0, 0, 0], parte = 0 } of piezas) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    g.applyMatrix4(new THREE.Matrix4().compose(
      new THREE.Vector3(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(...esc)
    ));
    col.set(color);
    const p = g.attributes.position, n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      P.push(p.getX(i), p.getY(i), p.getZ(i));
      N.push(n.getX(i), n.getY(i), n.getZ(i));
      C.push(col.r, col.g, col.b);
      A.push(parte);
    }
    g.dispose();
  }
  return armar(P, N, C, A);
}

function armar(P, N, C, A) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  g.setAttribute('parte', new THREE.Float32BufferAttribute(A, 1));
  g.computeBoundingSphere();
  return g;
}

const esfera = () => new THREE.SphereGeometry(1, 6, 5);
const cilindro = (a = 1, b = 1, h = 1, s = 5) => new THREE.CylinderGeometry(a, b, h, s);
const cono = (r, h, s = 5) => new THREE.ConeGeometry(r, h, s);

// Todos los modelos miran hacia -Z, como el resto de la fauna.
function geometriaGarza() {
  const bl = 0xf4f3ee, gris = 0xd5d6d2, pata = 0x2a2622, pico = 0xf0b21c;
  const e = esfera(), c = cilindro(), k = cono(1, 1);
  const g = unir([
    { geo: e, color: bl, pos: [0, 0.62, 0.02], esc: [0.11, 0.12, 0.22], rot: [0.35, 0, 0] },
    { geo: e, color: gris, pos: [0.085, 0.63, 0.05], esc: [0.04, 0.09, 0.19], rot: [0.3, 0, 0] },
    { geo: e, color: gris, pos: [-0.085, 0.63, 0.05], esc: [0.04, 0.09, 0.19], rot: [0.3, 0, 0] },
    { geo: e, color: bl, pos: [0, 0.55, 0.25], esc: [0.07, 0.03, 0.1], rot: [0.4, 0, 0] },
    { geo: c, color: pata, pos: [0.045, 0.27, 0.02], esc: [0.013, 0.54, 0.013] },
    { geo: c, color: pata, pos: [-0.045, 0.27, 0.05], esc: [0.013, 0.54, 0.013] },
    { geo: c, color: bl, pos: [0, 0.78, -0.15], esc: [0.035, 0.26, 0.035], rot: [0.5, 0, 0], parte: 1 },
    { geo: c, color: bl, pos: [0, 0.95, -0.13], esc: [0.028, 0.2, 0.028], rot: [-0.45, 0, 0], parte: 1 },
    { geo: e, color: bl, pos: [0, 1.06, -0.12], esc: [0.04, 0.045, 0.065], parte: 1 },
    { geo: k, color: pico, pos: [0, 1.05, -0.26], esc: [0.022, 0.18, 0.022], rot: [-Math.PI / 2 - 0.1, 0, 0], parte: 1 },
    { geo: e, color: 0x151515, pos: [0.036, 1.075, -0.14], esc: [0.009, 0.009, 0.009], parte: 1 },
    { geo: e, color: 0x151515, pos: [-0.036, 1.075, -0.14], esc: [0.009, 0.009, 0.009], parte: 1 },
  ]);
  e.dispose(); c.dispose(); k.dispose();
  return g;
}

function geometriaPato() {
  const cuerpo = 0x8a6440, claro = 0xd9cbb0, cabeza = 0x1f5a3c, pico = 0xf2a516;
  const e = esfera(), c = cilindro();
  const g = unir([
    { geo: e, color: cuerpo, pos: [0, 0.17, 0.02], esc: [0.12, 0.1, 0.2] },
    { geo: e, color: claro, pos: [0, 0.16, -0.1], esc: [0.1, 0.085, 0.1] },
    { geo: e, color: 0x5a4028, pos: [0.08, 0.2, 0.05], esc: [0.05, 0.06, 0.14] },
    { geo: e, color: 0x5a4028, pos: [-0.08, 0.2, 0.05], esc: [0.05, 0.06, 0.14] },
    { geo: e, color: 0x3a2c20, pos: [0, 0.21, 0.22], esc: [0.06, 0.03, 0.07], rot: [-0.4, 0, 0] },
    { geo: c, color: pico, pos: [0.05, 0.04, 0.02], esc: [0.012, 0.08, 0.012] },
    { geo: c, color: pico, pos: [-0.05, 0.04, 0.02], esc: [0.012, 0.08, 0.012] },
    { geo: c, color: cabeza, pos: [0, 0.27, -0.12], esc: [0.035, 0.1, 0.035], parte: 1 },
    { geo: e, color: cabeza, pos: [0, 0.34, -0.14], esc: [0.052, 0.055, 0.065], parte: 1 },
    { geo: e, color: pico, pos: [0, 0.33, -0.215], esc: [0.03, 0.012, 0.045], parte: 1 },
    { geo: e, color: 0x111111, pos: [0.046, 0.355, -0.16], esc: [0.01, 0.01, 0.01], parte: 1 },
    { geo: e, color: 0x111111, pos: [-0.046, 0.355, -0.16], esc: [0.01, 0.01, 0.01], parte: 1 },
  ]);
  e.dispose(); c.dispose();
  return g;
}

function geometriaPez() {
  const e = new THREE.SphereGeometry(1, 6, 4), k = cono(1, 1, 4);
  const g = unir([
    { geo: e, color: 0xffffff, pos: [0, 0, -0.04], esc: [0.07, 0.035, 0.2] },
    { geo: k, color: 0xd8d8d8, pos: [0, 0, 0.21], esc: [0.09, 0.14, 0.012], rot: [-Math.PI / 2, 0, 0], parte: 2 },
  ]);
  e.dispose(); k.dispose();
  return g;
}

/** Hornea el chigüiro ya existente en una sola malla para poder instanciarlo. */
export function geometriaChiguiro(crearCapibara) {
  const inst = crearCapibara(0xffffff, null, null, false);
  inst.raiz.updateMatrixWorld(true);
  const P = [], N = [], C = [], A = [];
  const v = new THREE.Vector3();
  const nm = new THREE.Matrix3();
  inst.raiz.traverse((o) => {
    if (!o.isMesh) return;
    const { position: p, normal: n, color: c } = o.geometry.attributes;
    nm.getNormalMatrix(o.matrixWorld);
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld);
      P.push(v.x, v.y, v.z);
      A.push(v.z < -0.3 && v.y > 0.35 ? 1 : 0);
      v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize();
      N.push(v.x, v.y, v.z);
      C.push(c.getX(i), c.getY(i), c.getZ(i));
    }
  });
  inst.disponer();
  return armar(P, N, C, A);
}

/** Material compartido que anima cuello, cabeza y cola directamente en la GPU. */
function materialAnimado(especie, uTiempo, envMap, ligero) {
  const pez = especie === 'pez';
  const mat = ligero || pez
    ? new THREE.MeshLambertMaterial({ vertexColors: true })
    : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0.02, envMap, envMapIntensity: 0.4 });
  if (pez) {
    mat.transparent = true;
    mat.opacity = 0.5;
    mat.depthWrite = false;
    mat.polygonOffset = true;
    mat.polygonOffsetFactor = -2;
    mat.polygonOffsetUnits = -2;
  }
  const pivote = { garza: '0.0, 0.66, -0.12', pato: '0.0, 0.2, -0.1', chiguiro: '0.0, 0.55, -0.25', pez: '0.0, 0.0, 0.0' }[especie];
  const giro = { garza: '-0.55', pato: '-0.45', chiguiro: '-0.5', pez: '0.0' }[especie];
  mat.customProgramCacheKey = () => `ribera_${especie}`;
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTiempoRibera = uTiempo;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float parte;\nuniform float uTiempoRibera;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
#ifdef USE_INSTANCING
        float fase = instanceMatrix[3].x * 0.37 + instanceMatrix[3].z * 0.61;
#else
        float fase = 0.0;
#endif
        if (parte > 1.5) {
          transformed.x += sin(uTiempoRibera * 11.0 + fase * 3.0) * 0.07 * smoothstep(0.05, 0.28, transformed.z);
        } else if (parte > 0.5) {
          float a = ${giro} * smoothstep(0.45, 0.95, sin(uTiempoRibera * 0.7 + fase));
          vec3 pv = vec3(${pivote});
          vec3 q = transformed - pv;
          float ca = cos(a), sa = sin(a);
          transformed = pv + vec3(q.x, q.y * ca - q.z * sa, q.y * sa + q.z * ca);
        }`);
  };
  return mat;
}

const TINTES = {
  garza: [0xffffff, 0xffffff, 0xf2f0e8, 0xc9d1d6],
  pato: [0xffffff, 0xd8c0a0, 0xf0e6d8, 0xb59a80],
  chiguiro: [0x8c6444, 0x9c724c, 0x7a5539, 0xa67c56],
  pez: [0x24353a, 0x3a4a44, 0x5e5446, 0x2c3e52],
};
const ESCALA = { garza: 1.15, pato: 1.35, chiguiro: 1.05, pez: 1.8 };
const CLAVE_TOPE = { garza: 'garzas', pato: 'patos', chiguiro: 'chiguiros', pez: 'peces' };

/** Fauna de ríos, caños y lagunas, activa solo cerca del jugador. */
export class FaunaRiberena {
  constructor(grupo, mundo, calidad, crearCapibara, envMap = null) {
    this.grupo = new THREE.Group();
    this.grupo.name = 'fauna_riberena';
    grupo.add(this.grupo);
    this.mundo = mundo;
    this.calidad = calidad;
    this.crearCapibara = crearCapibara;
    this.envMap = envMap;
    this.uTiempo = { value: 0 };
    this.mallas = null;
    this.animales = [];
    this.activos = false;
    this._cx = Infinity;
    this._cz = Infinity;
    this._version = -1;
    this._espera = 0;
    this._m = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
    this._e = new THREE.Euler(0, 0, 0, 'YXZ');
    this._p = new THREE.Vector3();
    this._s = new THREE.Vector3();
    this._c = new THREE.Color();
  }

  _preparar() {
    if (this.mallas) return;
    this._geos ||= {
      garza: geometriaGarza(),
      pato: geometriaPato(),
      pez: geometriaPez(),
      chiguiro: geometriaChiguiro(this.crearCapibara),
    };
    const pr = presupuestoNaturaleza(this.calidad);
    this.mallas = {};
    for (const esp of ESPECIES) {
      const tope = Math.max(1, pr[CLAVE_TOPE[esp]]);
      const mat = materialAnimado(esp, this.uTiempo, this.envMap, this.calidad.id === 'bajo');
      const m = new THREE.InstancedMesh(this._geos[esp], mat, tope);
      m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(tope * 3).fill(1), 3);
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.frustumCulled = false;
      m.count = 0;
      m.visible = false;
      m.castShadow = this._sombra(esp);
      if (esp === 'pez') m.renderOrder = 4;
      m.name = `ribera_${esp}`;
      this.grupo.add(m);
      this.mallas[esp] = m;
    }
  }

  _sombra(esp) {
    return esp !== 'pez' && Boolean(this.calidad.sombras) && !this.calidad.esMovil && !this.calidad.altoMovil;
  }

  _soltarMallas() {
    if (!this.mallas) return;
    for (const m of Object.values(this.mallas)) {
      this.grupo.remove(m);
      m.material.dispose();
      m.dispose();
    }
    this.mallas = null;
  }

  cambiarCalidad(q) {
    const antes = presupuestoNaturaleza(this.calidad), ligero = this.calidad.id === 'bajo';
    this.calidad = q;
    if (antes !== presupuestoNaturaleza(q) || ligero !== (q.id === 'bajo')) this._soltarMallas();
    else if (this.mallas) for (const esp of ESPECIES) this.mallas[esp].castShadow = this._sombra(esp);
    this.reiniciar();
  }

  establecerEntorno(env) {
    this.envMap = env;
    if (this.mallas) for (const m of Object.values(this.mallas)) if (m.material.isMeshStandardMaterial) { m.material.envMap = env; m.material.needsUpdate = true; }
  }

  reiniciar() {
    this.animales.length = 0;
    this._previos = null;
    this.activos = false;
    this._cx = Infinity;
    this._espera = 0;
    if (this.mallas) for (const m of Object.values(this.mallas)) { m.count = 0; m.visible = false; }
  }

  _aguas(celda) {
    return celda._aguas ||= (celda.datos.w || []).filter((a) => a?.length >= 3).map((a) => ({ a, b: limitesAnillo(a) }));
  }

  enAgua(celda, x, z) {
    for (const { a, b } of this._aguas(celda)) {
      if (x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ && puntoEnAnillo(x, z, a)) return true;
    }
    return false;
  }

  _alturaAgua(celda, x, z) {
    const w = this.mundo;
    let fuente = celda._mallaAgua;
    if (fuente === undefined) {
      fuente = celda._mallaAgua = (celda.capas || []).find((m) => m.material === w.materiales?.agua)?.geometry.attributes.position.array || null;
    }
    const base = w.alturaTerreno(x, z) + NIVEL_AGUA;
    if (!fuente) return base;
    const s = celda._sueloAgua ||= this._indice(celda, fuente);
    const y = s.consultar(x, z, true);
    return y > -Infinity ? Math.max(y, w.alturaTerreno(x, z) - 0.02) : base;
  }

  _indice(celda, pos) {
    const lado = this.mundo.proyeccion.celda;
    return new IndiceSuperficie(celda.cx * lado - 8, celda.cz * lado - 8, lado + 16, 8).construir([{ posiciones: pos }]);
  }

  _libreEnTierra(celda, x, z, r) {
    const lado = this.mundo.proyeccion.celda;
    if (Math.floor(x / lado) !== celda.cx || Math.floor(z / lado) !== celda.cz) return false;
    if (this.enAgua(celda, x, z)) return false;
    for (const [tipo, , pts] of celda.vias || []) {
      const m = (ANCHO_VIA_3D[tipo] || 6.2) / 2 + 0.8 + r;
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i], b = pts[i + 1];
        if (x < Math.min(a[0], b[0]) - m || x > Math.max(a[0], b[0]) + m || z < Math.min(a[1], b[1]) - m || z > Math.max(a[1], b[1]) + m) continue;
        if (puntoMasCercanoEnSegmento(x, z, a[0], a[1], b[0], b[1]).dist2 < m * m) return false;
      }
    }
    const col = this.mundo.colisiones;
    if (col) return !col.ocupa(x, z, r);
    return !this.mundo.puntoDentroDeEdificio(x, z, r);
  }

  /** Elige animales estables para las orillas cercanas al jugador. */
  repoblar(fx, fz) {
    this._cx = fx; this._cz = fz;
    this._version = this.mundo.versionCeldas;
    const pr = presupuestoNaturaleza(this.calidad);
    const R2 = pr.radio * pr.radio;
    const lado = this.mundo.proyeccion.celda;
    const ci = Math.floor(fx / lado), cj = Math.floor(fz / lado);
    const orillas = [];
    for (let i = ci - 1; i <= ci + 1; i++) {
      for (let j = cj - 1; j <= cj + 1; j++) {
        const celda = this.mundo.celdas.get(`${i}_${j}`);
        const lista = celda?.datos?.rb?.o;
        if (!lista) continue;
        for (const o of lista) {
          const d2 = (o[0] - fx) ** 2 + (o[1] - fz) ** 2;
          if (d2 > R2) continue;
          orillas.push({ o, celda, peso: d2 * (0.5 + azarEn(o[0], o[1], 3)) });
        }
      }
    }
    this.animales.length = 0;
    this.activos = orillas.length > 0;
    if (!this.activos) {
      this._previos = null;
      if (this.mallas) for (const m of Object.values(this.mallas)) { m.count = 0; m.visible = false; }
      return;
    }
    this._preparar();
    orillas.sort((a, b) => a.peso - b.peso);
    const usados = new Set();
    const cuenta = { garza: 0, pato: 0, chiguiro: 0, pez: 0 };
    const previos = new Map();
    for (const an of this._previos || []) previos.set(an.id, an);

    const agregar = (esp, o, celda, k, datos) => {
      if (cuenta[esp] >= pr[CLAVE_TOPE[esp]]) return false;
      const id = `${esp}:${o[0]}:${o[1]}:${k}`;
      const an = previos.get(id) || { esp, id, o, celda, fase: azarEn(o[0], o[1], k + esp.length) * 6.283, t: azarEn(o[1], o[0], k) * 20, ...datos };
      an.celda = celda;
      an.slot = cuenta[esp]++;
      this.animales.push(an);
      const tintes = TINTES[esp];
      this._c.set(tintes[Math.floor(azarEn(o[0], o[1], k + 11) * tintes.length)]);
      this.mallas[esp].setColorAt(an.slot, this._c);
      return true;
    };

    orillas.forEach(({ o, celda }, idx) => {
      const [x, z, nx, nz, , fondo, ribera] = o;
      const r = (k) => azarEn(x, z, k);
      const lato = -nz, lbt = nx;
      // Las garzas se paran en la orilla mirando al agua.
      if (cuenta.garza < pr.garzas && ribera >= 1 && (r(1) < 0.45 || idx < 4)) {
        const px = x + nx * 0.7, pz = z + nz * 0.7;
        if (this._libreEnTierra(celda, px, pz, 0.25)) {
          agregar('garza', o, celda, 0, { x: px, z: pz, y: this.mundo.alturaSuperficie(px, pz, true), yaw: Math.atan2(nx, nz) + (r(2) - 0.5) * 1.2, esc: 0.9 + r(4) * 0.3 });
        }
      }
      if (cuenta.chiguiro < pr.chiguiros && ribera >= 4 && !usados.has('c' + Math.floor(idx / 3)) && (r(5) < 0.4 || idx < 6)) {
        usados.add('c' + Math.floor(idx / 3));
        const n = 1 + Math.floor(r(6) * 3);
        for (let k = 0; k < n; k++) {
          const d = 1.6 + r(20 + k) * Math.min(4, ribera - 2.6);
          const l = (k - (n - 1) / 2) * 1.5;
          const px = x + nx * d + lato * l, pz = z + nz * d + lbt * l;
          const qx = px + lato * 1.5, qz = pz + lbt * 1.5;
          if (!this._libreEnTierra(celda, px, pz, 0.6) || !this._libreEnTierra(celda, qx, qz, 0.6)) continue;
          agregar('chiguiro', o, celda, k, { x: px, z: pz, y: this.mundo.alturaSuperficie(px, pz, true), tx: lato, tz: lbt, y2: this.mundo.alturaSuperficie(qx, qz, true), esc: 0.75 + r(30 + k) * 0.4 });
        }
      }
      if (cuenta.pato < pr.patos && (r(7) < 0.45 || idx < 3)) {
        const df = Math.min(fondo * 0.5, 3.5);
        if (df >= 1) {
          const px = x - nx * df, pz = z - nz * df;
          const rad = Math.min(1.4, fondo - df - 0.3, df - 0.4);
          if (rad > 0.2 && this.enAgua(celda, px, pz) && this.enAgua(celda, px + nx * rad, pz + nz * rad) && this.enAgua(celda, px - nx * rad, pz - nz * rad) && this.enAgua(celda, px + lato * rad, pz + lbt * rad) && this.enAgua(celda, px - lato * rad, pz - lbt * rad)) {
            agregar('pato', o, celda, 0, { x: px, z: pz, y: this._alturaAgua(celda, px, pz), rad, agua: true, esc: 0.9 + r(8) * 0.25 });
          }
        }
        if (ribera >= 2 && r(9) < 0.6) {
          const px = x + nx * 1.1 + lato * 1.8, pz = z + nz * 1.1 + lbt * 1.8;
          if (this._libreEnTierra(celda, px, pz, 0.3)) agregar('pato', o, celda, 1, { x: px, z: pz, y: this.mundo.alturaSuperficie(px, pz, true), yaw: r(10) * 6.283, esc: 0.9 + r(12) * 0.2 });
        }
      }
      if (cuenta.pez < pr.peces && (r(13) < 0.5 || idx < 3) && idx % 2 === 0) {
        const df = Math.min(Math.max(1.2, fondo * 0.45), 6);
        const px = x - nx * df, pz = z - nz * df;
        const rad = Math.min(1.6, df - 0.5, fondo - df - 0.2);
        if (rad > 0.3 && [0, 1, 2, 3].every((q) => this.enAgua(celda, px + Math.cos(q * 1.57) * rad, pz + Math.sin(q * 1.57) * rad))) {
          const y = this._alturaAgua(celda, px, pz);
          for (let k = 0; k < 3; k++) agregar('pez', o, celda, k, { x: px + (r(40 + k) - 0.5) * 0.4, z: pz + (r(50 + k) - 0.5) * 0.4, y, rad: rad * (0.55 + 0.2 * k), k, esc: 0.8 + r(60 + k) * 0.5 });
        }
      }
    });
    this._previos = this.animales.slice();
    for (const esp of ESPECIES) {
      const m = this.mallas[esp];
      m.count = cuenta[esp];
      m.visible = cuenta[esp] > 0;
      m.instanceColor.needsUpdate = true;
    }
    this._escribir(0);
  }

  _escribir(dt) {
    for (const a of this.animales) {
      a.t += dt;
      const t = a.t;
      let x = a.x, y = a.y, z = a.z, yaw = a.yaw || 0, roll = 0;
      const s = ESCALA[a.esp] * a.esc;
      if (a.agua || a.esp === 'pez') {
        const w = a.esp === 'pez' ? 0.45 : 0.22;
        const dir = a.fase > 3.14 ? 1 : -1;
        const ang = a.fase + t * w * dir;
        const rr = a.rad * (0.75 + 0.25 * Math.sin(t * 0.3 + a.fase));
        x = a.x + Math.cos(ang) * rr;
        z = a.z + Math.sin(ang) * rr;
        const vx = -Math.sin(ang) * dir, vz = Math.cos(ang) * dir;
        yaw = Math.atan2(-vx, -vz);
        // La pendiente del agua se toma de cuatro muestras en diagonal a su órbita.
        const g = a.g ||= [
          this._alturaAgua(a.celda, a.x + a.rad, a.z) - this._alturaAgua(a.celda, a.x - a.rad, a.z),
          this._alturaAgua(a.celda, a.x, a.z + a.rad) - this._alturaAgua(a.celda, a.x, a.z - a.rad),
        ];
        const ya = a.y + ((x - a.x) * g[0] + (z - a.z) * g[1]) / (2 * a.rad);
        if (a.esp === 'pez') y = ya + 0.025;
        else { y = ya - 0.11 * s + Math.sin(t * 2 + a.fase) * 0.012; roll = Math.sin(t * 1.4 + a.fase) * 0.04; }
      } else if (a.esp === 'chiguiro') {
        // Avanza despacio un tramo corto y se detiene a pastar.
        const u = Math.sin(t * 0.12 + a.fase);
        const f = THREE.MathUtils.clamp(u * 1.6, -1, 1) * 0.5 + 0.5;
        const mov = Math.abs(u) < 0.62;
        x = a.x + a.tx * 1.5 * f;
        z = a.z + a.tz * 1.5 * f;
        y = a.y + (a.y2 - a.y) * f + (mov ? Math.abs(Math.sin(t * 5)) * 0.015 : 0);
        const sentido = Math.cos(t * 0.12 + a.fase) >= 0 ? 1 : -1;
        const obj = Math.atan2(-a.tx * sentido, -a.tz * sentido);
        a.yaw = a.yaw === undefined ? obj : a.yaw + Math.atan2(Math.sin(obj - a.yaw), Math.cos(obj - a.yaw)) * Math.min(1, dt * 2);
        yaw = a.yaw;
        roll = mov ? Math.sin(t * 5) * 0.03 : 0;
      } else {
        yaw += Math.sin(t * 0.35 + a.fase) * 0.35;
      }
      this._e.set(0, yaw, roll);
      this._q.setFromEuler(this._e);
      this._m.compose(this._p.set(x, y, z), this._q, this._s.set(s, s, s));
      this.mallas[a.esp].setMatrixAt(a.slot, this._m);
    }
    for (const esp of ESPECIES) if (this.mallas[esp].count) this.mallas[esp].instanceMatrix.needsUpdate = true;
  }

  actualizar(dt, fx, fz) {
    this.uTiempo.value += dt;
    this._espera -= dt;
    if (this._espera <= 0) {
      this._espera = 0.75;
      const lejos = Math.hypot(fx - this._cx, fz - this._cz) > 18;
      if (lejos || this._version !== this.mundo.versionCeldas) this.repoblar(fx, fz);
    }
    if (this.activos && this.mallas) this._escribir(dt);
  }

  disponer() {
    this._soltarMallas();
    if (this._geos) for (const g of Object.values(this._geos)) g.dispose();
    this._geos = null;
    this.grupo.parent?.remove(this.grupo);
  }
}
