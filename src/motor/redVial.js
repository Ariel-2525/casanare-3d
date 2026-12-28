/**
 * Construcción de un grafo vial conexo a partir de las vías recortadas por celda.
 *
 * Las vías se guardan con un solape de 6 m en cada borde de celda. Aquí se recortan
 * al límite exacto de su celda para que los tramos vecinos compartan extremo, y se
 * parten los segmentos donde otra vía termina sobre ellos (cruces en T).
 */

const TOLERANCIA_T = 0.9;
const SNAP = 1.4;

/** Recorta un segmento al rectángulo [minX, maxX] × [minZ, maxZ] (Liang–Barsky). */
export function recortarSegmento(ax, az, bx, bz, minX, minZ, maxX, maxZ) {
  const dx = bx - ax;
  const dz = bz - az;
  let t0 = 0;
  let t1 = 1;
  const p = [-dx, dx, -dz, dz];
  const q = [ax - minX, maxX - ax, az - minZ, maxZ - az];
  for (let i = 0; i < 4; i++) {
    if (p[i] === 0) {
      if (q[i] < 0) return null;
      continue;
    }
    const r = q[i] / p[i];
    if (p[i] < 0) {
      if (r > t1) return null;
      if (r > t0) t0 = r;
    } else {
      if (r < t0) return null;
      if (r < t1) t1 = r;
    }
  }
  return [ax + dx * t0, az + dz * t0, ax + dx * t1, az + dz * t1];
}

function claveNodo(x, z) {
  return `${Math.round(x / SNAP)}_${Math.round(z / SNAP)}`;
}

/**
 * @param {Iterable<{cx:number, cz:number, vias:Array}>} celdas
 * @param {number} celdaM
 * @param {(tipo:string)=>boolean} aceptar
 * @returns {{tipo:string, ax:number, az:number, bx:number, bz:number, na:string, nb:string, largo:number}[]}
 */
export function construirSegmentosViales(celdas, celdaM, aceptar) {
  const brutos = [];
  for (const celda of celdas) {
    if (!celda || !celda.vias) continue;
    const minX = celda.cx * celdaM;
    const minZ = celda.cz * celdaM;
    for (const [tipo, , pts] of celda.vias) {
      if (!aceptar(tipo) || !pts || pts.length < 2) continue;
      for (let i = 0; i < pts.length - 1; i++) {
        const s = recortarSegmento(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], minX, minZ, minX + celdaM, minZ + celdaM);
        if (!s) continue;
        if (Math.hypot(s[2] - s[0], s[3] - s[1]) < 0.3) continue;
        brutos.push({ tipo, ax: s[0], az: s[1], bx: s[2], bz: s[3] });
      }
    }
  }

  // Unificar extremos cercanos en un nodo canónico
  const nodos = new Map();
  const rejillaNodos = new Map();
  const cuboNodo = (x, z) => `${Math.floor(x / 2)},${Math.floor(z / 2)}`;
  const canonico = (x, z) => {
    const gx = Math.floor(x / 2), gz = Math.floor(z / 2);
    for (let ix = gx - 1; ix <= gx + 1; ix++) {
      for (let iz = gz - 1; iz <= gz + 1; iz++) {
        const lista = rejillaNodos.get(`${ix},${iz}`);
        if (!lista) continue;
        for (const n of lista) {
          if ((n.x - x) ** 2 + (n.z - z) ** 2 <= 1.2 * 1.2) return n;
        }
      }
    }
    let id = claveNodo(x, z);
    while (nodos.has(id)) id += "'";
    const n = { id, x, z, grado: 0 };
    nodos.set(id, n);
    const k = cuboNodo(x, z);
    if (!rejillaNodos.has(k)) rejillaNodos.set(k, []);
    rejillaNodos.get(k).push(n);
    return n;
  };

  const aristas = [];
  const vistas = new Set();
  for (const s of brutos) {
    const a = canonico(s.ax, s.az);
    const b = canonico(s.bx, s.bz);
    if (a === b) continue;
    const k = a.id < b.id ? `${a.id}|${b.id}` : `${b.id}|${a.id}`;
    if (vistas.has(k)) continue;
    vistas.add(k);
    a.grado++;
    b.grado++;
    aristas.push({ tipo: s.tipo, a, b });
  }

  // Partir aristas donde un extremo suelto cae sobre ellas
  const TAM = 32;
  const rejilla = new Map();
  for (const e of aristas) {
    const x0 = Math.floor((Math.min(e.a.x, e.b.x) - TOLERANCIA_T) / TAM);
    const x1 = Math.floor((Math.max(e.a.x, e.b.x) + TOLERANCIA_T) / TAM);
    const z0 = Math.floor((Math.min(e.a.z, e.b.z) - TOLERANCIA_T) / TAM);
    const z1 = Math.floor((Math.max(e.a.z, e.b.z) + TOLERANCIA_T) / TAM);
    for (let ix = x0; ix <= x1; ix++) {
      for (let iz = z0; iz <= z1; iz++) {
        const k = `${ix},${iz}`;
        let l = rejilla.get(k);
        if (!l) rejilla.set(k, (l = []));
        l.push(e);
      }
    }
  }
  for (const n of nodos.values()) {
    if (n.grado !== 1) continue;
    const lista = rejilla.get(`${Math.floor(n.x / TAM)},${Math.floor(n.z / TAM)}`);
    if (!lista) continue;
    let mejor = null;
    let mejorD2 = TOLERANCIA_T * TOLERANCIA_T;
    let mejorT = 0;
    for (const e of lista) {
      if (e.a === n || e.b === n) continue;
      const dx = e.b.x - e.a.x, dz = e.b.z - e.a.z;
      const l2 = dx * dx + dz * dz;
      const t = ((n.x - e.a.x) * dx + (n.z - e.a.z) * dz) / l2;
      if (t <= 0.001 || t >= 0.999) continue;
      const px = e.a.x + dx * t - n.x, pz = e.a.z + dz * t - n.z;
      const d2 = px * px + pz * pz;
      if (d2 < mejorD2) {
        mejorD2 = d2;
        mejor = e;
        mejorT = t;
      }
    }
    if (mejor) {
      if (!mejor.cortes) mejor.cortes = [];
      mejor.cortes.push({ t: mejorT, n });
    }
  }

  const salida = [];
  const emitir = (tipo, a, b) => {
    if (a === b) return;
    salida.push({
      tipo,
      ax: a.x, az: a.z, bx: b.x, bz: b.z,
      na: a.id, nb: b.id,
      largo: Math.hypot(b.x - a.x, b.z - a.z),
    });
  };
  for (const e of aristas) {
    if (!e.cortes) {
      emitir(e.tipo, e.a, e.b);
      continue;
    }
    e.cortes.sort((p, q) => p.t - q.t);
    let prev = e.a;
    for (const c of e.cortes) {
      emitir(e.tipo, prev, c.n);
      prev = c.n;
    }
    emitir(e.tipo, prev, e.b);
  }
  return salida;
}

/** Orienta los segmentos encadenados en el mismo sentido para que sus lados coincidan. */
export function orientarSegmentos(segmentos) {
  const porNodo = new Map();
  for (const s of segmentos) {
    for (const n of [s.na, s.nb]) {
      let l = porNodo.get(n);
      if (!l) porNodo.set(n, (l = []));
      l.push(s);
    }
  }
  const invertir = (s) => {
    [s.ax, s.bx] = [s.bx, s.ax];
    [s.az, s.bz] = [s.bz, s.az];
    [s.na, s.nb] = [s.nb, s.na];
  };
  const vistos = new Set();
  for (const raiz of segmentos) {
    if (vistos.has(raiz)) continue;
    vistos.add(raiz);
    const pila = [raiz];
    while (pila.length) {
      const s = pila.pop();
      for (const [n, sale] of [[s.nb, true], [s.na, false]]) {
        for (const o of porNodo.get(n)) {
          if (vistos.has(o)) continue;
          vistos.add(o);
          if (sale ? o.na !== n : o.nb !== n) invertir(o);
          pila.push(o);
        }
      }
    }
  }
  return segmentos;
}
