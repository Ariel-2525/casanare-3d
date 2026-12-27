import * as THREE from 'three';
import { ANCHO_VIA_3D } from './mallas.js';

const COLORES_CAMISA = [
  0xf6f3ea, // blanco algodón / liquiliqui claro
  0x3b72a6, // azul camisa
  0xd45b4b, // coral cálido
  0x2d7a5e, // verde esmeralda
  0xe4b248, // ocre dorado
  0x8c3746, // vino suave
  0x6ca69c, // turquesa pastel
  0x2c3b4e, // azul marino
  0xead6b8, // lino arena
];

const COLORES_PANTALON = [
  0x283e58, // jean clásico
  0x2a2e34, // pantalón oscuro
  0x6c5c48, // caqui tierra
  0x3a4d63, // índigo medio
  0x8b7b65, // beige lino
];

const _cTmp = new THREE.Color();
const _mat4 = new THREE.Matrix4();
const _pos = new THREE.Vector3();
const _esc = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _quatosc = new THREE.Quaternion();
const _euler = new THREE.Euler(0, 0, 0, 'YXZ');
const _ejeX = new THREE.Vector3(1, 0, 0);
const _ejeY = new THREE.Vector3(0, 1, 0);

function fusionarGeos(partes, conColor = false) {
  const pos = [];
  const norm = [];
  const col = [];

  for (const item of partes) {
    const g = item.geo.index ? item.geo.toNonIndexed() : item.geo.clone();
    if (item.matriz) g.applyMatrix4(item.matriz);
    g.computeVertexNormals();
    const p = g.attributes.position;
    const n = g.attributes.normal;
    _cTmp.setHex(item.color ?? 0xffffff);
    for (let i = 0; i < p.count; i++) {
      pos.push(p.getX(i), p.getY(i), p.getZ(i));
      norm.push(n.getX(i), n.getY(i), n.getZ(i));
      if (conColor) col.push(_cTmp.r, _cTmp.g, _cTmp.b);
    }
    g.dispose();
  }

  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
  if (conColor) out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  out.computeBoundingSphere();
  return out;
}

function crearGeometriasPeaton() {
  // Torso (origen en la planta de los pies y=0, torso entre 0.84 y 1.42)
  const torso = fusionarGeos(
    [
      {
        geo: new THREE.CylinderGeometry(0.18, 0.15, 0.56, 8),
        matriz: new THREE.Matrix4()
          .makeTranslation(0, 1.13, 0)
          .multiply(new THREE.Matrix4().makeScale(1.18, 1, 0.78)),
      },
    ],
    false
  );

  // Cabeza + cuello + cabello con colores por vértice (frente hacia -Z)
  const cabeza = fusionarGeos(
    [
      {
        geo: new THREE.CylinderGeometry(0.06, 0.07, 0.12, 7),
        matriz: new THREE.Matrix4().makeTranslation(0, 1.44, 0),
        color: 0xd49d74,
      },
      {
        geo: new THREE.SphereGeometry(0.145, 10, 8),
        matriz: new THREE.Matrix4().makeTranslation(0, 1.58, 0),
        color: 0xd9a37a,
      },
      {
        geo: new THREE.SphereGeometry(0.152, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.58),
        matriz: new THREE.Matrix4()
          .makeTranslation(0, 1.60, 0.02)
          .multiply(new THREE.Matrix4().makeRotationX(0.22)),
        color: 0x2c2018,
      },
    ],
    true
  );

  // Sombrero llanero estilizado para parte de los transeúntes
  const ptsSomb = [
    new THREE.Vector2(0.0, 0.14),
    new THREE.Vector2(0.12, 0.13),
    new THREE.Vector2(0.14, 0.02),
    new THREE.Vector2(0.29, 0.0),
    new THREE.Vector2(0.30, 0.02),
    new THREE.Vector2(0.15, 0.04),
  ];
  const lathe = new THREE.LatheGeometry(ptsSomb, 12);
  lathe.translate(0, 1.68, 0);
  const sombrero = fusionarGeos([{ geo: lathe, color: 0xc8aa78 }], true);

  // Pierna articulada con pivote en cadera (0, 0, 0) extendiéndose hacia abajo (-Y: -0.84)
  const pierna = fusionarGeos(
    [
      {
        geo: new THREE.CylinderGeometry(0.075, 0.062, 0.76, 7),
        matriz: new THREE.Matrix4().makeTranslation(0, -0.38, 0),
      },
      {
        geo: new THREE.BoxGeometry(0.11, 0.09, 0.21),
        matriz: new THREE.Matrix4().makeTranslation(0, -0.80, -0.03),
      },
    ],
    false
  );

  // Brazo articulado con pivote en hombro (0, 0, 0) extendiéndose hacia abajo (-Y: -0.56)
  const brazo = fusionarGeos(
    [
      {
        geo: new THREE.CylinderGeometry(0.056, 0.048, 0.26, 7),
        matriz: new THREE.Matrix4().makeTranslation(0, -0.13, 0),
      },
      {
        geo: new THREE.CylinderGeometry(0.046, 0.040, 0.26, 7),
        matriz: new THREE.Matrix4().makeTranslation(0, -0.38, -0.02),
      },
    ],
    false
  );

  return { torso, cabeza, sombrero, pierna, brazo };
}

function interpolarAngulo(a, b, t) {
  let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

export class SistemaPeatones {
  constructor(escena, mundo, calidad) {
    this.escena = escena;
    this.mundo = mundo;
    this.calidad = calidad;

    this.grupo = new THREE.Group();
    this.grupo.name = 'peatones_urbanos';
    this.escena.add(this.grupo);

    this.capacidadMax = 60;
    this.objetivoActivos = calidad.maxPeatones ?? 34;

    this.geos = crearGeometriasPeaton();
    this.matRopa = new THREE.MeshLambertMaterial({ color: 0xffffff });
    this.matCabeza = new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true });

    this.instTorso = new THREE.InstancedMesh(this.geos.torso, this.matRopa, this.capacidadMax);
    this.instCabeza = new THREE.InstancedMesh(this.geos.cabeza, this.matCabeza, this.capacidadMax);
    this.instSombrero = new THREE.InstancedMesh(this.geos.sombrero, this.matCabeza, this.capacidadMax);
    this.instPierna = new THREE.InstancedMesh(this.geos.pierna, this.matRopa, this.capacidadMax * 2);
    this.instBrazo = new THREE.InstancedMesh(this.geos.brazo, this.matRopa, this.capacidadMax * 2);

    for (const im of [
      this.instTorso,
      this.instCabeza,
      this.instSombrero,
      this.instPierna,
      this.instBrazo,
    ]) {
      im.frustumCulled = false;
      im.castShadow = Boolean(calidad.sombras);
      im.count = 0;
      this.grupo.add(im);
    }

    _cTmp.setHex(0xffffff);
    for (let i = 0; i < this.capacidadMax; i++) {
      this.instTorso.setColorAt(i, _cTmp);
    }
    for (let i = 0; i < this.capacidadMax * 2; i++) {
      this.instPierna.setColorAt(i, _cTmp);
      this.instBrazo.setColorAt(i, _cTmp);
    }

    this.tramos = [];
    this.salidasNodo = new Map();
    this.peatones = [];
    this._versionRed = -1;
    this._centroCx = null;
    this._centroCz = null;
    this._cooldownRed = 0;
    this._semilla = 4242;
  }

  _rand() {
    this._semilla = (this._semilla * 1664525 + 1013904223) >>> 0;
    return this._semilla / 4294967296;
  }

  cambiarCalidad(nuevaCalidad) {
    this.calidad = nuevaCalidad;
    this.objetivoActivos = nuevaCalidad.maxPeatones ?? 34;
    for (const im of [
      this.instTorso,
      this.instCabeza,
      this.instSombrero,
      this.instPierna,
      this.instBrazo,
    ]) {
      im.castShadow = Boolean(nuevaCalidad.sombras);
    }
    if (this.peatones.length > this.objetivoActivos) {
      this.peatones.length = this.objetivoActivos;
    }
  }

  reiniciar() {
    this.peatones.length = 0;
    this.tramos.length = 0;
    this.salidasNodo.clear();
    this._versionRed = -1;
    this._centroCx = null;
    this._centroCz = null;
    this._ocultarInstancias();
  }

  _ocultarInstancias() {
    this.instTorso.count = 0;
    this.instCabeza.count = 0;
    this.instSombrero.count = 0;
    this.instPierna.count = 0;
    this.instBrazo.count = 0;
  }

  _reconstruirRutas(focoX, focoZ) {
    this.tramos.length = 0;
    this.salidasNodo.clear();
    if (!this.mundo.proyeccion || this.mundo.celdas.size === 0) return;

    const { cx, cz } = this.mundo.proyeccion.celdaDe(focoX, focoZ);
    this._centroCx = cx;
    this._centroCz = cz;
    this._versionRed = this.mundo.versionCeldas;

    const vistos = new Set();
    const snap = 2.2;

    const registrarTramo = (x0, z0, x1, z1, yOff) => {
      const largo = Math.hypot(x1 - x0, z1 - z0);
      if (largo < 4.0) return;
      const mx = (x0 + x1) * 0.5;
      const mz = (z0 + z1) * 0.5;
      if (this.mundo.puntoDentroDeEdificio(mx, mz, 0.35)) return;

      const na = `${Math.round(x0 / snap)}_${Math.round(z0 / snap)}`;
      const nb = `${Math.round(x1 / snap)}_${Math.round(z1 / snap)}`;
      if (na === nb) return;

      const clave = na < nb ? `${na}|${nb}` : `${nb}|${na}`;
      if (vistos.has(clave)) return;
      vistos.add(clave);

      const ux = (x1 - x0) / largo;
      const uz = (z1 - z0) / largo;

      const ida = { nodoIni: na, nodoFin: nb, x0, z0, x1, z1, ux, uz, largo, yOff };
      const vuelta = { nodoIni: nb, nodoFin: na, x0: x1, z0: z1, x1: x0, z1: z0, ux: -ux, uz: -uz, largo, yOff };
      this.tramos.push(ida, vuelta);

      if (!this.salidasNodo.has(na)) this.salidasNodo.set(na, []);
      this.salidasNodo.get(na).push(ida);
      if (!this.salidasNodo.has(nb)) this.salidasNodo.set(nb, []);
      this.salidasNodo.get(nb).push(vuelta);
    };

    for (let dx = -2; dx <= 2; dx++) {
      for (let dz = -2; dz <= 2; dz++) {
        const celda = this.mundo.celdas.get(`${cx + dx}_${cz + dz}`);
        if (!celda || !celda.vias) continue;

        const tieneContextoUrbano =
          (celda.edificios && celda.edificios.length > 0) ||
          (celda.parques && celda.parques.length > 0);
        if (!tieneContextoUrbano) continue;

        for (const [tipo, , pts] of celda.vias) {
          if (!pts || pts.length < 2) continue;
          if (tipo === 'peatonal') {
            for (let i = 0; i < pts.length - 1; i++) {
              registrarTramo(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], 0.28);
            }
          } else if (
            tipo === 'primaria' ||
            tipo === 'secundaria' ||
            tipo === 'terciaria' ||
            tipo === 'residencial'
          ) {
            const despl = (ANCHO_VIA_3D[tipo] || 6.2) * 0.5 + 0.92;
            for (let i = 0; i < pts.length - 1; i++) {
              const ax = pts[i][0], az = pts[i][1];
              const bx = pts[i + 1][0], bz = pts[i + 1][1];
              const l = Math.hypot(bx - ax, bz - az);
              if (l < 4.5) continue;
              const nx = (-(bz - az) / l) * despl;
              const nz = ((bx - ax) / l) * despl;
              registrarTramo(ax + nx, az + nz, bx + nx, bz + nz, 0.41);
              registrarTramo(ax - nx, az - nz, bx - nx, bz - nz, 0.41);
            }
          }
        }
      }
    }
  }

  _siguienteTramo(actual) {
    const salidas = this.salidasNodo.get(actual.nodoFin);
    if (!salidas || salidas.length === 0) return null;
    if (salidas.length === 1) return salidas[0];
    const adelante = salidas.filter((t) => t.nodoFin !== actual.nodoIni);
    const pool = adelante.length > 0 ? adelante : salidas;
    return pool[Math.floor(this._rand() * pool.length)];
  }

  _crearPeaton(focoX, focoZ, inicial = false) {
    if (this.tramos.length === 0) return null;
    const minD2 = inicial ? 8 * 8 : 26 * 26;
    const maxD2 = 165 * 165;

    for (let intento = 0; intento < 16; intento++) {
      const tramo = this.tramos[Math.floor(this._rand() * this.tramos.length)];
      const s = this._rand() * tramo.largo;
      const x = tramo.x0 + tramo.ux * s;
      const z = tramo.z0 + tramo.uz * s;
      const d2 = (x - focoX) ** 2 + (z - focoZ) ** 2;
      if (d2 < minD2 || d2 > maxD2) continue;
      if (this.mundo.puntoDentroDeEdificio(x, z, 0.42)) continue;

      const camisa = COLORES_CAMISA[Math.floor(this._rand() * COLORES_CAMISA.length)];
      const pantalon = COLORES_PANTALON[Math.floor(this._rand() * COLORES_PANTALON.length)];

      return {
        tramo,
        s,
        x,
        y: this.mundo.alturaTerreno(x, z) + tramo.yOff,
        z,
        yaw: Math.atan2(-tramo.ux, -tramo.uz),
        velBase: 1.18 + this._rand() * 0.52,
        fase: this._rand() * Math.PI * 2,
        escala: 0.92 + this._rand() * 0.15,
        conSombrero: this._rand() < 0.36,
        camisa,
        pantalon,
        pausa: 0,
      };
    }
    return null;
  }

  actualizar(dt, focoX, focoZ, jugador = null, camaraY = 10) {
    if (!this.mundo.manifest || this.mundo.celdas.size === 0) return;

    // Si la cámara aérea está muy alta (> 520 m), los peatones son sub-píxel: ahorrar CPU/GPU
    if (camaraY > 520) {
      this._ocultarInstancias();
      return;
    }

    this._cooldownRed -= dt;
    const celdaFoco = this.mundo.proyeccion
      ? this.mundo.proyeccion.celdaDe(focoX, focoZ)
      : { cx: 0, cz: 0 };
    const cambioCelda =
      this._centroCx === null ||
      Math.abs(celdaFoco.cx - this._centroCx) >= 1 ||
      Math.abs(celdaFoco.cz - this._centroCz) >= 1;

    if ((this._versionRed !== this.mundo.versionCeldas || cambioCelda) && this._cooldownRed <= 0) {
      this._reconstruirRutas(focoX, focoZ);
      this._cooldownRed = 0.55;
    }

    if (this.tramos.length === 0) {
      this._ocultarInstancias();
      return;
    }

    const inicial = this.peatones.length < Math.min(10, this.objetivoActivos);
    let creados = 0;
    while (this.peatones.length < this.objetivoActivos && creados < (inicial ? 14 : 3)) {
      const p = this._crearPeaton(focoX, focoZ, inicial);
      if (!p) break;
      this.peatones.push(p);
      creados++;
    }

    const maxDespawn2 = 195 * 195;
    for (let i = this.peatones.length - 1; i >= 0; i--) {
      const p = this.peatones[i];
      if ((p.x - focoX) ** 2 + (p.z - focoZ) ** 2 > maxDespawn2) {
        this.peatones.splice(i, 1);
        continue;
      }

      if (p.pausa > 0) {
        p.pausa -= dt;
      } else if (this._rand() < dt * 0.035) {
        p.pausa = 1.2 + this._rand() * 2.4;
      }

      let vel = p.pausa > 0 ? 0 : p.velBase;
      if (jugador && vel > 0) {
        const dJ2 = (jugador.x - p.x) ** 2 + (jugador.z - p.z) ** 2;
        if (dJ2 < 2.6 * 2.6) {
          vel = 0;
        }
      }

      p.s += vel * dt;
      let reciclar = false;
      while (p.s >= p.tramo.largo) {
        const exc = p.s - p.tramo.largo;
        const sig = this._siguienteTramo(p.tramo);
        if (!sig) {
          reciclar = true;
          break;
        }
        p.tramo = sig;
        p.s = exc;
      }
      if (reciclar) {
        this.peatones.splice(i, 1);
        continue;
      }

      const nx = p.tramo.x0 + p.tramo.ux * p.s;
      const nz = p.tramo.z0 + p.tramo.uz * p.s;
      p.x = THREE.MathUtils.lerp(p.x, nx, Math.min(1, dt * 10));
      p.z = THREE.MathUtils.lerp(p.z, nz, Math.min(1, dt * 10));
      p.y = this.mundo.alturaTerreno(p.x, p.z) + p.tramo.yOff;

      if (vel > 0.05) {
        const yawObj = Math.atan2(-p.tramo.ux, -p.tramo.uz);
        p.yaw = interpolarAngulo(p.yaw, yawObj, Math.min(1, dt * 8));
        p.fase += vel * dt * 4.2;
      }
    }

    const n = Math.min(this.peatones.length, this.capacidadMax);
    for (let i = 0; i < n; i++) {
      const p = this.peatones[i];
      const enMov = p.pausa <= 0 ? 1 : 0;
      const osc = Math.sin(p.fase) * 0.50 * enMov;
      const rebote = Math.abs(Math.sin(p.fase)) * 0.032 * enMov;
      const e = p.escala;

      _quat.setFromAxisAngle(_ejeY, p.yaw);
      _pos.set(p.x, p.y + rebote, p.z);
      _esc.set(e, e, e);
      _mat4.compose(_pos, _quat, _esc);

      this.instTorso.setMatrixAt(i, _mat4);
      this.instCabeza.setMatrixAt(i, _mat4);

      if (p.conSombrero) {
        this.instSombrero.setMatrixAt(i, _mat4);
      } else {
        _esc.set(0, 0, 0);
        _mat4.compose(_pos, _quat, _esc);
        this.instSombrero.setMatrixAt(i, _mat4);
        _esc.set(e, e, e);
      }

      _cTmp.setHex(p.camisa);
      this.instTorso.setColorAt(i, _cTmp);

      const cy = Math.cos(p.yaw);
      const sy = Math.sin(p.yaw);

      // Piernas izquierda (-0.095) y derecha (+0.095) en cadera (y = 0.84 * e)
      _cTmp.setHex(p.pantalon);
      for (let lado = 0; lado < 2; lado++) {
        const signo = lado === 0 ? -1 : 1;
        const offX = 0.095 * signo * e;
        _pos.set(p.x + cy * offX, p.y + rebote + 0.84 * e, p.z - sy * offX);
        _euler.set(osc * signo, p.yaw, 0);
        _quatosc.setFromEuler(_euler);
        _mat4.compose(_pos, _quatosc, _esc);
        const idxP = i * 2 + lado;
        this.instPierna.setMatrixAt(idxP, _mat4);
        this.instPierna.setColorAt(idxP, _cTmp);
      }

      // Brazos izquierdo (-0.23) y derecho (+0.23) en hombro (y = 1.37 * e), oscilación opuesta
      _cTmp.setHex(p.camisa);
      for (let lado = 0; lado < 2; lado++) {
        const signo = lado === 0 ? -1 : 1;
        const offX = 0.23 * signo * e;
        _pos.set(p.x + cy * offX, p.y + rebote + 1.37 * e, p.z - sy * offX);
        _euler.set(-osc * 0.82 * signo, p.yaw, 0);
        _quatosc.setFromEuler(_euler);
        _mat4.compose(_pos, _quatosc, _esc);
        const idxB = i * 2 + lado;
        this.instBrazo.setMatrixAt(idxB, _mat4);
        this.instBrazo.setColorAt(idxB, _cTmp);
      }
    }

    this.instTorso.count = n;
    this.instCabeza.count = n;
    this.instSombrero.count = n;
    this.instPierna.count = n * 2;
    this.instBrazo.count = n * 2;

    if (n > 0) {
      this.instTorso.instanceMatrix.needsUpdate = true;
      this.instCabeza.instanceMatrix.needsUpdate = true;
      this.instSombrero.instanceMatrix.needsUpdate = true;
      this.instPierna.instanceMatrix.needsUpdate = true;
      this.instBrazo.instanceMatrix.needsUpdate = true;
      if (this.instTorso.instanceColor) this.instTorso.instanceColor.needsUpdate = true;
      if (this.instPierna.instanceColor) this.instPierna.instanceColor.needsUpdate = true;
      if (this.instBrazo.instanceColor) this.instBrazo.instanceColor.needsUpdate = true;
    }
  }

  disponer() {
    this.reiniciar();
    for (const g of Object.values(this.geos)) g.dispose();
    this.matRopa.dispose();
    this.matCabeza.dispose();
    this.escena.remove(this.grupo);
  }
}
