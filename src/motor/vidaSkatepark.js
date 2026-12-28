import * as THREE from 'three';
import { SKATEPARK } from './skatepark.js';
import { instanciarModeloAnimado } from './modelos3d.js';

/** Personas del parque según la calidad: deportistas y vendedores de gaseosa. */
export const VIDA_SKATEPARK = {
  bajo: { deportistas: 4, vendedores: 2, radio: 120 },
  medio: { deportistas: 6, vendedores: 2, radio: 150 },
  altoMovil: { deportistas: 6, vendedores: 2, radio: 150 },
  alto: { deportistas: 10, vendedores: 3, radio: 180 },
};

export function presupuestoVida(calidad) {
  if (calidad?.altoMovil) return VIDA_SKATEPARK.altoMovil;
  return VIDA_SKATEPARK[calidad?.id] || VIDA_SKATEPARK.medio;
}

// Orden de aparición: circuito y disciplina. Todos en un mismo circuito llevan la misma velocidad.
const ORDEN = [
  [0, 'skate'], [1, 'scooter'], [4, 'patines'], [2, 'bmx'],
  [3, 'bmx'], [5, 'scooter'], [0, 'patines'],
  [3, 'skate'], [1, 'skate'], [2, 'bmx'],
];

const MODELOS = ['hombre_casual', 'mujer_urbana', 'hombre_verano', 'hombre_urbano', 'mujer_casual'];
const PIELES = [0xe3b18a, 0xd59b72, 0xc4865c, 0xab6f49, 0x8d5738];
const ROPA = [0x18c4a4, 0xe6456c, 0xf27628, 0x2a8ae6, 0x8dc63f, 0xf0c22e, 0x8e5bd6];
const ALCANCE = { skate: 0.45, scooter: 0.45, patines: 0.3, bmx: 0.6 };
const VELOCIDAD = { skate: 5.2, scooter: 4.8, patines: 5.0, bmx: 6.0 };
const SALTO = 3.4;

const _fr = new THREE.Frustum(), _mx = new THREE.Matrix4(), _es = new THREE.Sphere(new THREE.Vector3(), 1.8);
function visible(q) { _es.center.set(q.x, q.y + 0.9, q.z); return _fr.intersectsSphere(_es); }

const _col = new THREE.Color();
/** Junta piezas de color en una sola geometría. */
function piezas(lista) {
  const P = [], N = [], C = [];
  for (const [geo, hex, x, y, z, rx = 0, ry = 0, rz = 0] of lista) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1)));
    _col.setHex(hex);
    const p = g.attributes.position, n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(n.getX(i), n.getY(i), n.getZ(i)); C.push(_col.r, _col.g, _col.b); }
    g.dispose();
    geo.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  out.computeBoundingSphere();
  return out;
}
const caja = (x, y, z) => new THREE.BoxGeometry(x, y, z);
const tubo = (r, l) => new THREE.CylinderGeometry(r, r, l, 5);
const rueda = (r, g = 0.03) => new THREE.TorusGeometry(r, g, 4, 10);
/** Tubo entre dos puntos del plano YZ. */
const tramo = (y0, z0, y1, z1, hex, r = 0.03) => {
  const l = Math.hypot(y1 - y0, z1 - z0);
  return [tubo(r, l), hex, 0, (y0 + y1) / 2, (z0 + z1) / 2, Math.atan2(z1 - z0, y1 - y0)];
};

// Todos miran hacia -Z.
function geometriaEquipo(tipo, hex) {
  const negro = 0x1b1c1f, metal = 0xb8bec6;
  if (tipo === 'skate') {
    const l = [[caja(0.22, 0.025, 0.62), hex, 0, 0.1, 0], [caja(0.2, 0.025, 0.14), hex, 0, 0.125, -0.36, 0.35], [caja(0.2, 0.025, 0.14), hex, 0, 0.125, 0.36, -0.35]];
    for (const z of [-0.22, 0.22]) for (const x of [-0.09, 0.09]) l.push([tubo(0.03, 0.035), 0xf4f0e0, x, 0.03, z, 0, 0, Math.PI / 2]);
    for (const z of [-0.22, 0.22]) l.push([caja(0.18, 0.03, 0.04), metal, 0, 0.07, z]);
    return piezas(l);
  }
  if (tipo === 'scooter') {
    return piezas([
      [caja(0.12, 0.03, 0.5), hex, 0, 0.07, 0.02],
      [rueda(0.055, 0.018), negro, 0, 0.07, -0.3, 0, Math.PI / 2],
      [rueda(0.055, 0.018), negro, 0, 0.07, 0.3, 0, Math.PI / 2],
      tramo(0.08, -0.3, 0.86, -0.36, metal, 0.018),
      [caja(0.46, 0.03, 0.03), hex, 0, 0.86, -0.36],
    ]);
  }
  if (tipo === 'bmx') {
    return piezas([
      [rueda(0.24, 0.04), negro, 0, 0.28, -0.46, 0, Math.PI / 2],
      [rueda(0.24, 0.04), negro, 0, 0.28, 0.46, 0, Math.PI / 2],
      tramo(0.28, -0.46, 0.7, -0.34, hex),
      tramo(0.68, -0.34, 0.6, 0.12, hex),
      tramo(0.62, -0.34, 0.3, 0.06, hex),
      tramo(0.3, 0.06, 0.62, 0.14, hex),
      tramo(0.3, 0.06, 0.28, 0.46, hex),
      tramo(0.58, 0.14, 0.28, 0.46, hex),
      tramo(0.7, -0.34, 1.02, -0.3, metal, 0.02),
      [caja(0.62, 0.035, 0.035), negro, 0, 1.02, -0.3],
      tramo(0.62, 0.14, 0.72, 0.16, metal, 0.02),
      [caja(0.12, 0.05, 0.22), negro, 0, 0.74, 0.17],
      [caja(0.3, 0.03, 0.08), metal, 0, 0.3, 0.06],
    ]);
  }
  return piezas([
    [caja(0.1, 0.04, 0.28), hex, 0, 0.08, 0],
    [tubo(0.04, 0.03), 0xffffff, 0, 0.04, -0.09, 0, 0, Math.PI / 2],
    [tubo(0.04, 0.03), 0xffffff, 0, 0.04, 0, 0, 0, Math.PI / 2],
    [tubo(0.04, 0.03), 0xffffff, 0, 0.04, 0.09, 0, 0, Math.PI / 2],
  ]);
}

function muestra(r, d, out) {
  const f = (((d % r.largo) + r.largo) % r.largo) / r.largo * r.n;
  const i = Math.floor(f) % r.n, j = (i + 1) % r.n, t = f - Math.floor(f);
  const a = i * 3, b = j * 3, X = r.xyz;
  out.x = X[a] + (X[b] - X[a]) * t;
  out.y = X[a + 1] + (X[b + 1] - X[a + 1]) * t;
  out.z = X[a + 2] + (X[b + 2] - X[a + 2]) * t;
  return out;
}

const _a = { x: 0, y: 0, z: 0 }, _b = { x: 0, y: 0, z: 0 }, _m = { x: 0, y: 0, z: 0 }, _c = { x: 0, y: 0, z: 0 };

/** Posición, orientación y salto de un deportista en un punto de su recorrido. */
export function estadoDeportista(r, tipo, d, out = {}) {
  const largo = r.largo, dd = ((d % largo) + largo) % largo;
  muestra(r, dd, _m);
  const ext = ALCANCE[tipo];
  muestra(r, dd + ext, _a);
  muestra(r, dd - ext, _b);
  let y = _m.y, aire = 0, elev = 0, indice = -1;
  for (let k = 0; k < r.saltos.length; k++) {
    let rel = dd - (r.saltos[k] - SALTO / 2);
    rel = ((rel % largo) + largo) % largo;
    if (rel >= SALTO) continue;
    const t = rel / SALTO;
    const y0 = muestra(r, dd - rel, _c).y, y1 = muestra(r, dd - rel + SALTO, _c).y;
    elev = Math.sin(Math.PI * t);
    y = Math.max(_m.y, y0 + (y1 - y0) * t + elev * (tipo === 'bmx' ? 1.0 : 0.8));
    aire = t; indice = k;
    break;
  }
  const dx = _a.x - _b.x, dz = _a.z - _b.z;
  out.x = _m.x; out.z = _m.z;
  out.suelo = _m.y;
  out.y = y;
  out.yaw = Math.atan2(-dx, -dz);
  out.pitch = indice < 0 ? Math.atan2(_a.y - _b.y, Math.hypot(dx, dz)) * 0.85 : -Math.sin(aire * Math.PI * 2) * 0.25;
  out.aire = aire; out.elev = elev; out.salto = indice;
  return out;
}

export class VidaSkatepark {
  constructor(grupo, mundo, calidad, plantillas) {
    this.grupo = new THREE.Group();
    this.grupo.name = 'vida_skatepark';
    grupo.add(this.grupo);
    this.mundo = mundo;
    this.calidad = calidad;
    this.plantillas = plantillas;
    this.personas = [];
    this.parque = null;
    this.reloj = 0;
    this._cuadro = 0;
    this.material = new THREE.MeshLambertMaterial({ vertexColors: true });
    this._geos = new Map();
  }

  _geo(tipo, i) {
    const k = `${tipo}${i % 3}`;
    if (!this._geos.has(k)) this._geos.set(k, geometriaEquipo(tipo, ROPA[(i + tipo.length) % ROPA.length]));
    return this._geos.get(k);
  }

  _humano(i, ropa, modelo) {
    const clave = this.plantillas.has(modelo) ? modelo : MODELOS.find((k) => this.plantillas.has(k));
    if (!clave) return null;
    const h = instanciarModeloAnimado(this.plantillas.get(clave), {
      escalaExtra: 0.92 + (i % 4) * 0.03,
      colores: { skin: PIELES[i % 5], hair: 0x201915, hair_blond: 0x2b1e16, hair_brown: 0x2b1e16, purple: ropa, red_dark: ropa, orange: ropa, worker_vest: ropa, worker_yellow: ropa, red: ropa, lightblue: 0x22304a, grey: 0x2a2d33 },
      envMap: this.envMap,
      sombras: Boolean(this.calidad.sombras) && !this.calidad.esMovil,
    });
    return h;
  }

  _crear(parque) {
    this.parque = parque;
    const pr = presupuestoVida(this.calidad);
    const orden = ORDEN.slice(0, pr.deportistas);
    const porRuta = new Map();
    for (const [k] of orden) porRuta.set(k, (porRuta.get(k) || 0) + 1);
    const usados = new Map();
    orden.forEach(([k, tipo], i) => {
      const r = parque.recorridos[k];
      const h = this._humano(i, ROPA[i % ROPA.length], MODELOS[i % MODELOS.length]);
      if (!r || !h) return;
      const raiz = new THREE.Group();
      raiz.rotation.order = 'YXZ';
      const giro = new THREE.Group();
      raiz.add(giro);
      let equipo;
      const pies = [];
      if (tipo === 'patines') {
        equipo = new THREE.Group();
        const huesos = {};
        h.modelo.traverse((o) => { if (o.isBone) huesos[o.name.replace(/[._]/g, '')] = o; });
        for (const lado of ['L', 'R']) { const m = new THREE.Mesh(this._geo(tipo, i), this.material); equipo.add(m); pies.push([m, huesos[`Foot${lado}`]]); }
      } else equipo = new THREE.Mesh(this._geo(tipo, i), this.material);
      giro.add(equipo, h.raiz);
      const apoyo = { skate: 0.11, scooter: 0.085, patines: 0.1, bmx: 0.12 }[tipo];
      h.raiz.position.set(0, apoyo, { skate: 0, scooter: 0.1, patines: 0, bmx: 0.2 }[tipo]);
      if (tipo === 'skate') h.raiz.rotation.y = -Math.PI / 2 + 0.35;
      const pose = { tipo, fase: i, aire: 0, giro: 0 };
      h.establecerPose?.(pose);
      h.actualizar(0.016);
      this.grupo.add(raiz);
      const n = usados.get(k) || 0;
      usados.set(k, n + 1);
      const desfase = (n / porRuta.get(k)) * r.largo + (k * 7.3) % r.largo;
      this.personas.push({ tipo, r, raiz, giro, equipo, pies, h, pose, desfase, vel: VELOCIDAD[r.tipo] * (r.bowl ? 0.85 : 1), i });
    });
    parque.puestos.slice(0, pr.vendedores).forEach((p, j) => {
      const h = this._humano(j + 2, [0xd63a30, 0xf08a1c, 0x2f9e4f, 0x1f6fd0][j], ['hombre_trabajador', 'llanero', 'hombre_casual', 'mujer_casual'][j]);
      if (!h) return;
      h.raiz.position.set(p.x, p.y, p.z);
      h.raiz.rotation.y = p.yaw;
      h.establecerEstado('idle', ['Idle'], 0.1, 1);
      this.grupo.add(h.raiz);
      this.personas.push({ tipo: 'vendedor', raiz: h.raiz, h, fijo: p, i: j + 20 });
    });
  }

  actualizar(dt, focoX, focoZ, altCam = 10, camara = null) {
    const w = this.mundo;
    const pr = presupuestoVida(this.calidad);
    const celda = w.manifest?.id === SKATEPARK.ciudad ? w.celdas.get(`${SKATEPARK.cx}_${SKATEPARK.cz}`) : null;
    const dist = Math.hypot(focoX - SKATEPARK.x, focoZ - SKATEPARK.z, Math.min(altCam, 200) * 0.5);
    if (!celda?.skatepark || dist > pr.radio + (this.parque ? 20 : 0)) {
      if (this.parque) this.limpiar();
      return;
    }
    if (!this.parque) {
      if (!this.plantillas.size) return;
      this._crear(celda.skatepark);
    }
    this.parque = celda.skatepark;
    this.reloj += dt;
    this._cuadro++;
    if (camara) {
      camara.updateMatrixWorld();
      _fr.setFromProjectionMatrix(_mx.multiplyMatrices(camara.projectionMatrix, camara.matrixWorldInverse));
    }
    for (const p of this.personas) {
      if (p.fijo) {
        p.raiz.visible = !camara || visible(p.raiz.position);
        if (!p.raiz.visible) continue;
        p._t = (p._t || 0) + dt;
        if ((this._cuadro + p.i) % 3 === 0) { p.h.actualizar(p._t); p._t = 0; }
        p.raiz.rotation.y = p.fijo.yaw + Math.sin(this.reloj * 0.5 + p.i) * 0.35;
        continue;
      }
      const d = p.desfase + this.reloj * p.vel;
      const e = estadoDeportista(p.r, p.tipo, d, p.e || (p.e = {}));
      p.raiz.position.set(e.x, e.y, e.z);
      p.raiz.visible = !camara || visible(p.raiz.position);
      if (!p.raiz.visible) { p._yaw = undefined; continue; }
      const prev = p._yaw ?? e.yaw;
      p._yaw = e.yaw;
      const dyaw = Math.atan2(Math.sin(e.yaw - prev), Math.cos(e.yaw - prev));
      p.raiz.rotation.y = e.yaw;
      p.raiz.rotation.x += (e.pitch - p.raiz.rotation.x) * Math.min(1, dt * 10);
      p.incl = (p.incl || 0) + (THREE.MathUtils.clamp(dyaw / Math.max(dt, 1e-3), -3, 3) - (p.incl || 0)) * Math.min(1, dt * 5);
      p.raiz.rotation.z = -p.incl * 0.08;
      this._truco(p, e);
      p.pose.fase += dt * (p.tipo === 'patines' ? 4.5 : 6);
      p.pose.aire = e.elev;
      p.pose.giro = p.incl * 0.3;
      p._t = (p._t || 0) + dt;
      const cerca = (e.x - focoX) ** 2 + (e.z - focoZ) ** 2 < 40 * 40;
      if (cerca || (this._cuadro + p.i) % 3 === 0) {
        p.h.actualizar(p._t); p._t = 0;
        if (p.pies.length) {
          p.raiz.updateMatrixWorld(true);
          for (const [m, hueso] of p.pies) {
            if (!hueso) continue;
            p.giro.worldToLocal(hueso.getWorldPosition(m.position));
            m.position.y = Math.max(0, m.position.y - 0.17);
            m.position.z -= 0.07;
          }
        }
      }
    }
  }

  _truco(p, e) {
    const en = e.salto >= 0, t = e.aire, v = en ? e.salto % 2 : -1;
    p.giro.rotation.set(0, 0, 0);
    p.equipo.rotation.set(0, 0, 0);
    p.equipo.position.set(0, 0, 0);
    if (!en) return;
    const suave = t * t * (3 - 2 * t);
    if (p.tipo === 'skate') {
      if (v === 0) { p.equipo.position.y = 0.08 * e.elev; p.equipo.rotation.z = suave * Math.PI * 2; }
      else p.giro.rotation.y = suave * Math.PI * 2;
    } else if (p.tipo === 'scooter') {
      if (v === 0) p.equipo.rotation.y = suave * Math.PI * 2; else p.giro.rotation.y = suave * Math.PI * 2;
    } else if (p.tipo === 'bmx') {
      if (v === 0) p.giro.rotation.z = e.elev * 0.7; else p.giro.rotation.y = suave * Math.PI * 2;
    } else p.giro.rotation.y = suave * Math.PI * 2;
  }

  cambiarCalidad(q) { this.calidad = q; this.limpiar(); }
  establecerEntorno(env) { this.envMap = env; for (const p of this.personas) p.h.establecerEntorno(env); }

  limpiar() {
    for (const p of this.personas) { this.grupo.remove(p.raiz); p.h.disponer(); }
    this.personas.length = 0;
    this.parque = null;
  }

  disponer() {
    this.limpiar();
    for (const g of this._geos.values()) g.dispose();
    this._geos.clear();
    this.material.dispose();
    this.grupo.parent?.remove(this.grupo);
  }
}
