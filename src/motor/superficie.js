/**
 * Índice espacial de triángulos de suelo para consultar la cota visible en (x, z)
 * sin lanzar rayos contra mallas completas.
 *
 * Los triángulos se agrupan en una rejilla uniforme. La consulta recorre solo los
 * triángulos del cubo correspondiente y devuelve la superficie más alta.
 */
export class IndiceSuperficie {
  constructor(x0, z0, lado, tamCubo = 4) {
    this.x0 = x0;
    this.z0 = z0;
    this.lado = lado;
    this.tamCubo = tamCubo;
    this.n = Math.ceil(lado / tamCubo);
    this.tris = new Float32Array(0);
    this.capas = new Uint8Array(0);
    this.inicios = new Uint32Array(this.n * this.n + 1);
    this.indices = new Uint32Array(0);
  }

  /**
   * @param {{posiciones: ArrayLike<number>, indices?: ArrayLike<number>|null, soloSuelo?: boolean}[]} fuentes
   */
  construir(fuentes) {
    let total = 0;
    for (const f of fuentes) total += Math.floor((f.indices ? f.indices.length : f.posiciones.length / 3) / 3);
    const tris = new Float32Array(total * 9);
    const capas = new Uint8Array(total);
    let t = 0;
    for (const f of fuentes) {
      const p = f.posiciones;
      const idx = f.indices;
      const count = idx ? idx.length : p.length / 3;
      for (let i = 0; i + 2 < count; i += 3) {
        const a = (idx ? idx[i] : i) * 3;
        const b = (idx ? idx[i + 1] : i + 1) * 3;
        const c = (idx ? idx[i + 2] : i + 2) * 3;
        const area = (p[b] - p[a]) * (p[c + 2] - p[a + 2]) - (p[c] - p[a]) * (p[b + 2] - p[a + 2]);
        if (Math.abs(area) < 1e-6) continue;
        const o = t * 9;
        tris[o] = p[a]; tris[o + 1] = p[a + 1]; tris[o + 2] = p[a + 2];
        tris[o + 3] = p[b]; tris[o + 4] = p[b + 1]; tris[o + 5] = p[b + 2];
        tris[o + 6] = p[c]; tris[o + 7] = p[c + 1]; tris[o + 8] = p[c + 2];
        capas[t] = f.soloSuelo ? 1 : 0;
        t++;
      }
    }
    this.tris = tris.subarray(0, t * 9);
    this.capas = capas.subarray(0, t);

    const n = this.n;
    const conteo = new Uint32Array(n * n + 1);
    const rango = new Int32Array(t * 4);
    for (let i = 0; i < t; i++) {
      const o = i * 9;
      const minX = Math.min(tris[o], tris[o + 3], tris[o + 6]);
      const maxX = Math.max(tris[o], tris[o + 3], tris[o + 6]);
      const minZ = Math.min(tris[o + 2], tris[o + 5], tris[o + 8]);
      const maxZ = Math.max(tris[o + 2], tris[o + 5], tris[o + 8]);
      const cx0 = this._cubo(minX - this.x0);
      const cx1 = this._cubo(maxX - this.x0);
      const cz0 = this._cubo(minZ - this.z0);
      const cz1 = this._cubo(maxZ - this.z0);
      rango[i * 4] = cx0; rango[i * 4 + 1] = cx1; rango[i * 4 + 2] = cz0; rango[i * 4 + 3] = cz1;
      for (let cz = cz0; cz <= cz1; cz++) {
        for (let cx = cx0; cx <= cx1; cx++) conteo[cz * n + cx + 1]++;
      }
    }
    for (let i = 1; i <= n * n; i++) conteo[i] += conteo[i - 1];
    const indices = new Uint32Array(conteo[n * n]);
    const cursor = conteo.slice(0, n * n);
    for (let i = 0; i < t; i++) {
      const cx0 = rango[i * 4], cx1 = rango[i * 4 + 1], cz0 = rango[i * 4 + 2], cz1 = rango[i * 4 + 3];
      for (let cz = cz0; cz <= cz1; cz++) {
        for (let cx = cx0; cx <= cx1; cx++) indices[cursor[cz * n + cx]++] = i;
      }
    }
    this.inicios = conteo;
    this.indices = indices;
    return this;
  }

  _cubo(v) {
    const c = Math.floor(v / this.tamCubo);
    return c < 0 ? 0 : c >= this.n ? this.n - 1 : c;
  }

  /** Devuelve la cota más alta en (x, z) que no supere yMax, o -Infinity. */
  consultar(x, z, incluirAceras = true, yMax = Infinity) {
    const lx = x - this.x0;
    const lz = z - this.z0;
    if (lx < 0 || lz < 0 || lx >= this.lado || lz >= this.lado) return -Infinity;
    const cubo = this._cubo(lz) * this.n + this._cubo(lx);
    const tris = this.tris;
    let mejor = -Infinity;
    const fin = this.inicios[cubo + 1];
    for (let k = this.inicios[cubo]; k < fin; k++) {
      const i = this.indices[k];
      if (!incluirAceras && this.capas[i] === 1) continue;
      const o = i * 9;
      const ax = tris[o], az = tris[o + 2];
      const bx = tris[o + 3] - ax, bz = tris[o + 5] - az;
      const cx = tris[o + 6] - ax, cz = tris[o + 8] - az;
      const px = x - ax, pz = z - az;
      const den = bx * cz - cx * bz;
      const u = (px * cz - cx * pz) / den;
      if (u < -1e-5 || u > 1.00001) continue;
      const v = (bx * pz - px * bz) / den;
      if (v < -1e-5 || u + v > 1.00001) continue;
      const ay = tris[o + 1];
      const y = ay + u * (tris[o + 4] - ay) + v * (tris[o + 7] - ay);
      if (y > mejor && y <= yMax) mejor = y;
    }
    return mejor;
  }
}

/** Rejilla uniforme de elementos con caja envolvente (edificios, semáforos, faroles). */
export class RejillaEspacial {
  constructor(tam = 16) {
    this.tam = tam;
    this.mapa = new Map();
  }

  _clave(ix, iz) {
    return (ix + 32768) * 65536 + (iz + 32768);
  }

  insertar(item, minX, minZ, maxX, maxZ) {
    const x0 = Math.floor(minX / this.tam), x1 = Math.floor(maxX / this.tam);
    const z0 = Math.floor(minZ / this.tam), z1 = Math.floor(maxZ / this.tam);
    for (let ix = x0; ix <= x1; ix++) {
      for (let iz = z0; iz <= z1; iz++) {
        const k = this._clave(ix, iz);
        let lista = this.mapa.get(k);
        if (!lista) {
          lista = [];
          this.mapa.set(k, lista);
        }
        lista.push(item);
      }
    }
  }

  en(x, z) {
    return this.mapa.get(this._clave(Math.floor(x / this.tam), Math.floor(z / this.tam))) || VACIO;
  }
}

const VACIO = Object.freeze([]);
