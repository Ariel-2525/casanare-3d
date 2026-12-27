import * as THREE from 'three';
import { ANCHO_VIA_3D } from './mallas.js';

// Vestuario urbano vibrante estilo GTA VI tropical / Casanare
const COLORES_CAMISA = [
  0xf7f4ec, // lino blanco
  0x2c82c9, // azul océano
  0xff6b6b, // coral tropical
  0x22a67c, // verde menta/esmeralda
  0xf2be38, // amarillo sol
  0x9a3d52, // vino
  0x29c7c9, // turquesa Vice
  0x2a3648, // azul marino
  0xebd6b7, // arena cálida
  0xeb5a28, // naranja energía
];

const COLORES_PANTALON = [
  0x263f5e, // denim índigo
  0x24282e, // negro urbano
  0x76644c, // caqui
  0x3b526b, // jean claro
  0x96856e, // lino beige
  0x343c44, // gris carbón
];

const TONOS_PIEL = [
  0xe4b48c,
  0xd69d72,
  0xc4875d,
  0xab6f49,
  0x8d5838,
];

const COLORES_CABELLO = [
  0x1c1512,
  0x2e2119,
  0x4a3322,
  0x221a16,
  0x6b4c30,
];

const COLORES_MALETA_DELIVERY = [
  0xff5e1a, // naranja domicilios
  0x18b360, // verde express
  0xe62929, // rojo pedidos
  0xf2ba24, // amarillo rápido
];

const COLORES_MORRAL = [
  0x2c333b,
  0x324c68,
  0x5c3e2e,
  0x2c5c48,
];

const _cTmp = new THREE.Color();
const _mat4 = new THREE.Matrix4();
const _pos = new THREE.Vector3();
const _esc = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _quatOsc = new THREE.Quaternion();
const _euler = new THREE.Euler(0, 0, 0, 'YXZ');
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

function crearGeometriasPeatonHD() {
  // 1. Torso anatómico (pecho + cintura + hombros redondeados + cuello de camisa)
  const torso = fusionarGeos(
    [
      {
        geo: new THREE.CylinderGeometry(0.185, 0.148, 0.44, 10),
        matriz: new THREE.Matrix4()
          .makeTranslation(0, 1.19, 0)
          .multiply(new THREE.Matrix4().makeScale(1.16, 1, 0.74)),
      },
      {
        geo: new THREE.CylinderGeometry(0.15, 0.168, 0.15, 10),
        matriz: new THREE.Matrix4()
          .makeTranslation(0, 0.91, 0)
          .multiply(new THREE.Matrix4().makeScale(1.14, 1, 0.76)),
      },
      {
        geo: new THREE.SphereGeometry(0.082, 8, 8),
        matriz: new THREE.Matrix4().makeTranslation(-0.205, 1.37, 0),
      },
      {
        geo: new THREE.SphereGeometry(0.082, 8, 8),
        matriz: new THREE.Matrix4().makeTranslation(0.205, 1.37, 0),
      },
    ],
    false
  );

  // 2. Cabeza + cuello + orejas + nariz (piel con instanceColor natural)
  const piel = fusionarGeos(
    [
      {
        geo: new THREE.CylinderGeometry(0.058, 0.068, 0.12, 8),
        matriz: new THREE.Matrix4().makeTranslation(0, 1.44, 0),
      },
      {
        geo: new THREE.SphereGeometry(0.138, 12, 10),
        matriz: new THREE.Matrix4()
          .makeTranslation(0, 1.59, 0)
          .multiply(new THREE.Matrix4().makeScale(0.94, 1.08, 0.98)),
      },
      {
        geo: new THREE.ConeGeometry(0.02, 0.044, 5),
        matriz: new THREE.Matrix4()
          .makeTranslation(0, 1.585, -0.14)
          .multiply(new THREE.Matrix4().makeRotationX(-Math.PI * 0.42)),
      },
      {
        geo: new THREE.SphereGeometry(0.028, 6, 6),
        matriz: new THREE.Matrix4().makeTranslation(-0.132, 1.59, 0),
      },
      {
        geo: new THREE.SphereGeometry(0.028, 6, 6),
        matriz: new THREE.Matrix4().makeTranslation(0.132, 1.59, 0),
      },
    ],
    false
  );

  // 3. Cabello moldeado
  const cabello = fusionarGeos(
    [
      {
        geo: new THREE.SphereGeometry(0.146, 12, 9, 0, Math.PI * 2, 0, Math.PI * 0.58),
        matriz: new THREE.Matrix4()
          .makeTranslation(0, 1.61, 0.015)
          .multiply(new THREE.Matrix4().makeRotationX(0.26)),
      },
      {
        geo: new THREE.BoxGeometry(0.22, 0.12, 0.08),
        matriz: new THREE.Matrix4().makeTranslation(0, 1.53, 0.105),
      },
    ],
    false
  );

  // 4. Sombrero llanero estilizado
  const ptsSomb = [
    new THREE.Vector2(0.0, 0.14),
    new THREE.Vector2(0.12, 0.13),
    new THREE.Vector2(0.145, 0.02),
    new THREE.Vector2(0.30, 0.0),
    new THREE.Vector2(0.32, 0.025),
    new THREE.Vector2(0.15, 0.04),
  ];
  const lathe = new THREE.LatheGeometry(ptsSomb, 14);
  lathe.translate(0, 1.68, 0);
  const sombrero = fusionarGeos(
    [
      { geo: lathe, color: 0xdec89c },
      {
        geo: new THREE.CylinderGeometry(0.148, 0.152, 0.032, 12),
        matriz: new THREE.Matrix4().makeTranslation(0, 1.70, 0),
        color: 0x221b17,
      },
    ],
    true
  );

  // 5. Gafas de sol oscuras urbanas (toque GTA VI)
  const gafas = fusionarGeos(
    [
      {
        geo: new THREE.BoxGeometry(0.21, 0.052, 0.045),
        matriz: new THREE.Matrix4().makeTranslation(0, 1.605, -0.132),
        color: 0x10161e,
      },
    ],
    true
  );

  // 6. Maleta térmica de repartidor a domicilio / morral (en espalda +Z)
  const maleta = fusionarGeos(
    [
      {
        geo: new THREE.BoxGeometry(0.38, 0.44, 0.32),
        matriz: new THREE.Matrix4().makeTranslation(0, 1.24, 0.28),
      },
    ],
    false
  );

  // 7. Pierna anatómica con cápsula + tenis moderno con suela
  const pierna = fusionarGeos(
    [
      {
        geo: new THREE.CapsuleGeometry(0.072, 0.28, 5, 8),
        matriz: new THREE.Matrix4().makeTranslation(0, -0.20, 0),
      },
      {
        geo: new THREE.CapsuleGeometry(0.060, 0.27, 5, 8),
        matriz: new THREE.Matrix4().makeTranslation(0, -0.56, 0.01),
      },
      {
        geo: new THREE.CapsuleGeometry(0.056, 0.12, 4, 8),
        matriz: new THREE.Matrix4()
          .makeTranslation(0, -0.80, -0.04)
          .multiply(new THREE.Matrix4().makeRotationX(Math.PI * 0.5)),
      },
    ],
    false
  );

  // 8. Brazo anatómico con cápsula superior + antebrazo
  const brazo = fusionarGeos(
    [
      {
        geo: new THREE.CapsuleGeometry(0.052, 0.20, 4, 8),
        matriz: new THREE.Matrix4().makeTranslation(0, -0.14, 0),
      },
      {
        geo: new THREE.CapsuleGeometry(0.044, 0.21, 4, 8),
        matriz: new THREE.Matrix4()
          .makeTranslation(0, -0.39, -0.025)
          .multiply(new THREE.Matrix4().makeRotationX(0.12)),
      },
    ],
    false
  );

  return { torso, piel, cabello, sombrero, gafas, maleta, pierna, brazo };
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

    this.capacidadMax = 64;
    this.objetivoActivos = calidad.maxPeatones ?? 36;

    this.geos = crearGeometriasPeatonHD();
    this.matRopa = new THREE.MeshLambertMaterial({ color: 0xffffff });
    this.matDetalle = new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true });

    this.instTorso = new THREE.InstancedMesh(this.geos.torso, this.matRopa, this.capacidadMax);
    this.instPiel = new THREE.InstancedMesh(this.geos.piel, this.matRopa, this.capacidadMax);
    this.instCabello = new THREE.InstancedMesh(this.geos.cabello, this.matRopa, this.capacidadMax);
    this.instSombrero = new THREE.InstancedMesh(this.geos.sombrero, this.matDetalle, this.capacidadMax);
    this.instGafas = new THREE.InstancedMesh(this.geos.gafas, this.matDetalle, this.capacidadMax);
    this.instMaleta = new THREE.InstancedMesh(this.geos.maleta, this.matRopa, this.capacidadMax);
    this.instPierna = new THREE.InstancedMesh(this.geos.pierna, this.matRopa, this.capacidadMax * 2);
    this.instBrazo = new THREE.InstancedMesh(this.geos.brazo, this.matRopa, this.capacidadMax * 2);

    this.todasInst = [
      this.instTorso,
      this.instPiel,
      this.instCabello,
      this.instSombrero,
      this.instGafas,
      this.instMaleta,
      this.instPierna,
      this.instBrazo,
    ];

    for (const im of this.todasInst) {
      im.frustumCulled = false;
      im.castShadow = Boolean(calidad.sombras);
      im.count = 0;
      this.grupo.add(im);
    }

    _cTmp.setHex(0xffffff);
    for (let i = 0; i < this.capacidadMax; i++) {
      this.instTorso.setColorAt(i, _cTmp);
      this.instPiel.setColorAt(i, _cTmp);
      this.instCabello.setColorAt(i, _cTmp);
      this.instMaleta.setColorAt(i, _cTmp);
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
    this.objetivoActivos = nuevaCalidad.maxPeatones ?? 36;
    for (const im of this.todasInst) {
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
    for (const im of this.todasInst) im.count = 0;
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
    const minD2 = inicial ? 7 * 7 : 24 * 24;
    const maxD2 = 165 * 165;

    for (let intento = 0; intento < 16; intento++) {
      const tramo = this.tramos[Math.floor(this._rand() * this.tramos.length)];
      const s = this._rand() * tramo.largo;
      const x = tramo.x0 + tramo.ux * s;
      const z = tramo.z0 + tramo.uz * s;
      const d2 = (x - focoX) ** 2 + (z - focoZ) ** 2;
      if (d2 < minD2 || d2 > maxD2) continue;
      if (this.mundo.puntoDentroDeEdificio(x, z, 0.42)) continue;

      const esDomiciliario = this._rand() < 0.24;
      const colorDelivery =
        COLORES_MALETA_DELIVERY[Math.floor(this._rand() * COLORES_MALETA_DELIVERY.length)];
      const camisa = esDomiciliario
        ? colorDelivery
        : COLORES_CAMISA[Math.floor(this._rand() * COLORES_CAMISA.length)];
      const pantalon = COLORES_PANTALON[Math.floor(this._rand() * COLORES_PANTALON.length)];
      const piel = TONOS_PIEL[Math.floor(this._rand() * TONOS_PIEL.length)];
      const cabello = COLORES_CABELLO[Math.floor(this._rand() * COLORES_CABELLO.length)];
      const tieneMorral = !esDomiciliario && this._rand() < 0.24;
      const colorMaleta = esDomiciliario
        ? colorDelivery
        : COLORES_MORRAL[Math.floor(this._rand() * COLORES_MORRAL.length)];

      return {
        tramo,
        s,
        x,
        y: this.mundo.alturaTerreno(x, z) + tramo.yOff,
        z,
        yaw: Math.atan2(-tramo.ux, -tramo.uz),
        velBase: (esDomiciliario ? 1.55 : 1.15) + this._rand() * 0.52,
        fase: this._rand() * Math.PI * 2,
        escala: 0.92 + this._rand() * 0.14,
        conSombrero: !esDomiciliario && this._rand() < 0.28,
        conGafas: this._rand() < 0.48,
        esDomiciliario,
        tieneMorral,
        colorMaleta,
        camisa,
        pantalon,
        piel,
        cabello,
        pausa: 0,
      };
    }
    return null;
  }

  actualizar(dt, focoX, focoZ, jugador = null, camaraY = 10) {
    if (!this.mundo.manifest || this.mundo.celdas.size === 0) return;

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

    const inicial = this.peatones.length < Math.min(12, this.objetivoActivos);
    let creados = 0;
    while (this.peatones.length < this.objetivoActivos && creados < (inicial ? 16 : 3)) {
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
      } else if (this._rand() < dt * 0.03) {
        p.pausa = 1.1 + this._rand() * 2.2;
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
        p.fase += vel * dt * 4.3;
      }
    }

    const n = Math.min(this.peatones.length, this.capacidadMax);
    for (let i = 0; i < n; i++) {
      const p = this.peatones[i];
      const enMov = p.pausa <= 0 ? 1 : 0;
      const osc = Math.sin(p.fase) * 0.52 * enMov;
      const rebote = Math.abs(Math.sin(p.fase)) * 0.034 * enMov;
      const e = p.escala;

      _quat.setFromAxisAngle(_ejeY, p.yaw);
      _pos.set(p.x, p.y + rebote, p.z);
      _esc.set(e, e, e);
      _mat4.compose(_pos, _quat, _esc);

      this.instTorso.setMatrixAt(i, _mat4);
      this.instPiel.setMatrixAt(i, _mat4);
      this.instCabello.setMatrixAt(i, _mat4);

      if (p.conSombrero) {
        this.instSombrero.setMatrixAt(i, _mat4);
      } else {
        _esc.set(0, 0, 0);
        _mat4.compose(_pos, _quat, _esc);
        this.instSombrero.setMatrixAt(i, _mat4);
        _esc.set(e, e, e);
      }

      if (p.conGafas) {
        _mat4.compose(_pos, _quat, _esc);
        this.instGafas.setMatrixAt(i, _mat4);
      } else {
        _esc.set(0, 0, 0);
        _mat4.compose(_pos, _quat, _esc);
        this.instGafas.setMatrixAt(i, _mat4);
        _esc.set(e, e, e);
      }

      if (p.esDomiciliario || p.tieneMorral) {
        const em = p.esDomiciliario ? e * 1.05 : e * 0.68;
        _esc.set(em, em, em);
        _mat4.compose(_pos, _quat, _esc);
        this.instMaleta.setMatrixAt(i, _mat4);
        _cTmp.setHex(p.colorMaleta);
        this.instMaleta.setColorAt(i, _cTmp);
        _esc.set(e, e, e);
      } else {
        _esc.set(0, 0, 0);
        _mat4.compose(_pos, _quat, _esc);
        this.instMaleta.setMatrixAt(i, _mat4);
        _esc.set(e, e, e);
      }

      _cTmp.setHex(p.camisa);
      this.instTorso.setColorAt(i, _cTmp);
      _cTmp.setHex(p.piel);
      this.instPiel.setColorAt(i, _cTmp);
      _cTmp.setHex(p.cabello);
      this.instCabello.setColorAt(i, _cTmp);

      const cy = Math.cos(p.yaw);
      const sy = Math.sin(p.yaw);

      _cTmp.setHex(p.pantalon);
      for (let lado = 0; lado < 2; lado++) {
        const signo = lado === 0 ? -1 : 1;
        const offX = 0.098 * signo * e;
        _pos.set(p.x + cy * offX, p.y + rebote + 0.84 * e, p.z - sy * offX);
        _euler.set(osc * signo, p.yaw, 0);
        _quatOsc.setFromEuler(_euler);
        _mat4.compose(_pos, _quatOsc, _esc);
        const idxP = i * 2 + lado;
        this.instPierna.setMatrixAt(idxP, _mat4);
        this.instPierna.setColorAt(idxP, _cTmp);
      }

      _cTmp.setHex(p.camisa);
      for (let lado = 0; lado < 2; lado++) {
        const signo = lado === 0 ? -1 : 1;
        const offX = 0.228 * signo * e;
        _pos.set(p.x + cy * offX, p.y + rebote + 1.37 * e, p.z - sy * offX);
        _euler.set(-osc * 0.85 * signo, p.yaw, 0);
        _quatOsc.setFromEuler(_euler);
        _mat4.compose(_pos, _quatOsc, _esc);
        const idxB = i * 2 + lado;
        this.instBrazo.setMatrixAt(idxB, _mat4);
        this.instBrazo.setColorAt(idxB, _cTmp);
      }
    }

    this.instTorso.count = n;
    this.instPiel.count = n;
    this.instCabello.count = n;
    this.instSombrero.count = n;
    this.instGafas.count = n;
    this.instMaleta.count = n;
    this.instPierna.count = n * 2;
    this.instBrazo.count = n * 2;

    if (n > 0) {
      for (const im of this.todasInst) im.instanceMatrix.needsUpdate = true;
      for (const im of [
        this.instTorso,
        this.instPiel,
        this.instCabello,
        this.instMaleta,
        this.instPierna,
        this.instBrazo,
      ]) {
        if (im.instanceColor) im.instanceColor.needsUpdate = true;
      }
    }
  }

  disponer() {
    this.reiniciar();
    for (const g of Object.values(this.geos)) g.dispose();
    this.matRopa.dispose();
    this.matDetalle.dispose();
    this.escena.remove(this.grupo);
  }
}
