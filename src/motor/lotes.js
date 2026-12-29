import * as THREE from 'three';

/**
 * Agrupa en una sola InstancedMesh todas las instancias de un mismo objeto
 * (árboles, postes, mobiliario) de todas las celdas visibles.
 * Así el número de llamadas de dibujo depende de los tipos de objeto y no de las celdas.
 */
export class LotesInstanciados {
  constructor(padre) {
    this.grupo = new THREE.Group();
    this.grupo.name = 'lotes_instanciados';
    padre.add(this.grupo);
    this.lotes = new Map();
  }

  iniciar() {
    for (const l of this.lotes.values()) l.n = 0;
  }

  _asegurar(l, extra) {
    if (l.n + extra <= l.cap) return;
    const cap = Math.max(64, Math.ceil((l.n + extra) * 1.5));
    const datos = new Float32Array(cap * 16);
    if (l.datos) datos.set(l.datos.subarray(0, l.n * 16));
    l.datos = datos;
    l.cap = cap;
    l.recrear = true;
  }

  agregar(desc, aceptar = null) {
    const clave = desc.geo.id * 100000 + desc.mat.id;
    let l = this.lotes.get(clave);
    if (!l) {
      l = { geo: desc.geo, mat: desc.mat, n: 0, cap: 0, malla: null, datos: null, sombras: desc.sombras, recibe: desc.recibe };
      this.lotes.set(clave, l);
    }
    const cantidad = desc.matrices.length / 16;
    if (!aceptar) {
      this._asegurar(l, cantidad);
      l.datos.set(desc.matrices, l.n * 16);
      l.n += cantidad;
      return;
    }
    const mats = desc.matrices;
    for (let i = 0; i < cantidad; i++) {
      const o = i * 16;
      if (!aceptar(mats[o + 12], mats[o + 13], mats[o + 14], desc)) continue;
      this._asegurar(l, 1);
      l.datos.set(mats.subarray(o, o + 16), l.n * 16);
      l.n++;
    }
  }

  finalizar() {
    for (const [clave, l] of this.lotes) {
      if (l.n === 0 && l.malla) {
        // Un lote vacío se conserva un tiempo para reutilizarlo sin reasignar memoria.
        l.vacio = (l.vacio || 0) + 1;
        if (l.vacio > 40) {
          this.grupo.remove(l.malla);
          l.malla.dispose();
          this.lotes.delete(clave);
          continue;
        }
        l.malla.count = 0;
        l.malla.visible = false;
        continue;
      }
      l.vacio = 0;
      if (l.recrear) {
        if (l.malla) {
          this.grupo.remove(l.malla);
          l.malla.dispose();
        }
        const m = new THREE.InstancedMesh(l.geo, l.mat, l.cap);
        m.instanceMatrix = new THREE.InstancedBufferAttribute(l.datos, 16);
        m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        m.castShadow = Boolean(l.sombras);
        m.receiveShadow = Boolean(l.recibe);
        m.matrixAutoUpdate = false;
        m.frustumCulled = true;
        this.grupo.add(m);
        l.malla = m;
        l.recrear = false;
      }
      if (!l.malla) continue;
      l.malla.count = l.n;
      l.malla.visible = l.n > 0;
      l.malla.frustumCulled = true;
      if (l.n > 0) {
        l.malla.instanceMatrix.clearUpdateRanges();
        l.malla.instanceMatrix.addUpdateRange(0, l.n * 16);
        l.malla.instanceMatrix.needsUpdate = true;
        l.malla.computeBoundingSphere();
      }
    }
  }

  limpiar() {
    for (const l of this.lotes.values()) {
      if (l.malla) {
        this.grupo.remove(l.malla);
        l.malla.dispose();
      }
    }
    this.lotes.clear();
  }
}

/** Une varias geometrías con los mismos atributos en una sola. */
export function fusionarGeometrias(geos) {
  const ref = geos[0];
  let totalV = 0;
  let totalI = 0;
  const indexada = Boolean(ref.index);
  for (const g of geos) {
    totalV += g.attributes.position.count;
    if (indexada) totalI += g.index.count;
  }
  const out = new THREE.BufferGeometry();
  for (const nombre of Object.keys(ref.attributes)) {
    const tam = ref.attributes[nombre].itemSize;
    const arr = new Float32Array(totalV * tam);
    let o = 0;
    for (const g of geos) {
      const src = g.attributes[nombre].array;
      arr.set(src, o);
      o += src.length;
    }
    out.setAttribute(nombre, new THREE.BufferAttribute(arr, tam));
  }
  if (indexada) {
    const idx = new Uint32Array(totalI);
    let o = 0;
    let base = 0;
    for (const g of geos) {
      const src = g.index.array;
      for (let i = 0; i < src.length; i++) idx[o + i] = src[i] + base;
      o += src.length;
      base += g.attributes.position.count;
    }
    out.setIndex(new THREE.BufferAttribute(idx, 1));
  }
  out.computeBoundingSphere();
  return out;
}

const _colorPromedio = new WeakMap();

function colorPromedioTextura(tex) {
  if (!tex || !tex.image) return null;
  let c = _colorPromedio.get(tex);
  if (c) return c;
  c = new THREE.Color(1, 1, 1);
  try {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 16;
    const ctx = cv.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(tex.image, 0, 0, 16, 16);
    const d = ctx.getImageData(0, 0, 16, 16).data;
    let r = 0, g = 0, b = 0;
    for (let i = 0; i < d.length; i += 4) {
      r += d[i]; g += d[i + 1]; b += d[i + 2];
    }
    const n = (d.length / 4) * 255;
    c.setRGB(r / n, g / n, b / n, THREE.SRGBColorSpace);
  } catch {
    // Sin canvas disponible se conserva el color del material
  }
  _colorPromedio.set(tex, c);
  return c;
}

/** Crea una geometría lejana con color por vértice a partir de varias capas. */
export function crearGeometriaLejana(mallas) {
  let total = 0;
  for (const m of mallas) {
    const g = m.geometry;
    total += g.index ? g.index.count : g.attributes.position.count;
  }
  if (total === 0) return null;
  const pos = new Float32Array(total * 3);
  const nor = new Float32Array(total * 3);
  const col = new Float32Array(total * 3);
  const tinte = new THREE.Color();
  let o = 0;
  for (const m of mallas) {
    const g = m.geometry;
    const P = g.attributes.position.array;
    const N = g.attributes.normal.array;
    const C = g.attributes.color?.array;
    const idx = g.index?.array;
    const n = idx ? idx.length : P.length / 3;
    tinte.copy(m.material.color || new THREE.Color(1, 1, 1));
    const prom = colorPromedioTextura(m.material.map);
    if (prom) tinte.multiply(prom);
    for (let i = 0; i < n; i++) {
      const s = (idx ? idx[i] : i) * 3;
      pos[o] = P[s]; pos[o + 1] = P[s + 1]; pos[o + 2] = P[s + 2];
      nor[o] = N[s]; nor[o + 1] = N[s + 1]; nor[o + 2] = N[s + 2];
      col[o] = tinte.r * (C ? C[s] : 1);
      col[o + 1] = tinte.g * (C ? C[s + 1] : 1);
      col[o + 2] = tinte.b * (C ? C[s + 2] : 1);
      o += 3;
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.computeBoundingSphere();
  return geo;
}

/**
 * Fusiona las capas estáticas de bloques de celdas contiguas.
 * Los bloques cercanos conservan sus materiales; los lejanos se dibujan
 * como una única malla con color por vértice.
 */
export class BloquesEstaticos {
  constructor(padre, lado = 2) {
    this.grupo = new THREE.Group();
    this.grupo.name = 'bloques_estaticos';
    padre.add(this.grupo);
    this.lado = lado;
    this.bloques = new Map();
    this.matLejano = new THREE.MeshLambertMaterial({ vertexColors: true });
  }

  _clave(cx, cz) {
    return `${Math.floor(cx / this.lado)}_${Math.floor(cz / this.lado)}`;
  }

  agregar(celda) {
    const k = this._clave(celda.cx, celda.cz);
    let b = this.bloques.get(k);
    if (!b) {
      b = { bx: Math.floor(celda.cx / this.lado), bz: Math.floor(celda.cz / this.lado), celdas: new Set(), cerca: null, lejos: null, sucio: true, modo: '' };
      this.bloques.set(k, b);
    }
    b.celdas.add(celda);
    b.sucio = true;
  }

  quitar(celda) {
    const k = this._clave(celda.cx, celda.cz);
    const b = this.bloques.get(k);
    if (!b) return;
    b.celdas.delete(celda);
    b.sucio = true;
    if (b.celdas.size === 0) {
      this._liberar(b);
      this.bloques.delete(k);
    }
  }

  _liberarGrupo(g) {
    if (!g) return;
    for (const m of g.children) m.geometry.dispose();
    this.grupo.remove(g);
  }

  _liberar(b) {
    this._liberarGrupo(b.cerca);
    this._liberarGrupo(b.lejos);
    b.cerca = b.lejos = null;
  }

  _construirCerca(b) {
    const porMat = new Map();
    for (const c of b.celdas) {
      for (const m of c.capas) {
        let l = porMat.get(m.material);
        if (!l) porMat.set(m.material, (l = []));
        l.push(m);
      }
    }
    const g = new THREE.Group();
    g.matrixAutoUpdate = false;
    for (const [mat, lista] of porMat) {
      const malla = new THREE.Mesh(fusionarGeometrias(lista.map((m) => m.geometry)), mat);
      malla.castShadow = lista[0].castShadow;
      malla.receiveShadow = lista[0].receiveShadow;
      malla.renderOrder = lista[0].renderOrder || mat.userData.orden || 0;
      malla.matrixAutoUpdate = false;
      g.add(malla);
    }
    return g;
  }

  _construirLejos(b) {
    const lista = [];
    for (const c of b.celdas) {
      for (const m of c.capas) if (!m.userData.omitirLejos) lista.push(m);
    }
    const g = new THREE.Group();
    g.matrixAutoUpdate = false;
    const geo = crearGeometriaLejana(lista);
    if (geo) {
      const malla = new THREE.Mesh(geo, this.matLejano);
      malla.matrixAutoUpdate = false;
      g.add(malla);
    }
    return g;
  }

  /** Actualiza qué bloques se ven de cerca o de lejos. */
  actualizar(camX, camZ, celdaM, distCerca, presupuestoMs = 6) {
    const inicio = performance.now();
    const tam = celdaM * this.lado;
    let pendiente = false;
    const orden = [...this.bloques.values()].map((b) => {
      const x0 = b.bx * tam, z0 = b.bz * tam;
      const dx = Math.max(x0 - camX, 0, camX - (x0 + tam));
      const dz = Math.max(z0 - camZ, 0, camZ - (z0 + tam));
      return { b, d: Math.hypot(dx, dz) };
    }).sort((p, q) => p.d - q.d);
    for (const { b, d } of orden) {
      // Histéresis para que un bloque en el borde no alterne de nivel.
      const umbral = b.modo === 'cerca' ? distCerca * 1.12 : distCerca;
      const modo = d <= umbral ? 'cerca' : 'lejos';
      if (b.sucio || !b[modo]) {
        if (performance.now() - inicio > presupuestoMs && (b.cerca || b.lejos)) {
          pendiente = true;
          continue;
        }
        // Conservar la malla anterior hasta tener la nueva, para que el bloque no parpadee.
        const anterior = b[modo];
        b[modo] = modo === 'cerca' ? this._construirCerca(b) : this._construirLejos(b);
        this.grupo.add(b[modo]);
        this._liberarGrupo(anterior);
        b.sucio = false;
      }
      const otro = modo === 'cerca' ? 'lejos' : 'cerca';
      b[modo].visible = true;
      if (b[otro]) {
        this._liberarGrupo(b[otro]);
        b[otro] = null;
      }
      b.modo = modo;
    }
    return pendiente;
  }

  limpiar() {
    for (const b of this.bloques.values()) this._liberar(b);
    this.bloques.clear();
  }
}
