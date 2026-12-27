import * as THREE from 'three';
import { ANCHO_VIA_3D } from './mallas.js';

const COLORES_AUTOS = [
  0xf4f5f7, // blanco perlado
  0xf2be22, // taxi amarillo colombiano
  0xd6dce2, // plata metálico
  0xb8292f, // rojo carmesí
  0x244c7a, // azul profundo
  0x3c434c, // gris grafito
  0xeae3d2, // marfil cálido
  0x1f5e4b, // verde esmeralda oscuro
];

const COLORES_CAMIONETAS = [
  0xf5f6f8, // blanco llanero (muy común en Casanare)
  0xd0d6dc, // plata titanio
  0x363d45, // gris oscuro
  0x9b2c2c, // vino tinto
  0xcbbba0, // arena / champaña
  0x233e5c, // azul petróleo
];

const COLORES_MOTOS = [
  0xd12a2a,
  0x1f242b,
  0x2458a6,
  0xf0b428,
  0xf2f4f7,
];

const VEL_VIA = {
  primaria: 12.6,
  secundaria: 10.6,
  terciaria: 8.8,
  residencial: 7.2,
};

const OFFSET_CARRIL = {
  primaria: 2.35,
  secundaria: 1.95,
  terciaria: 1.65,
  residencial: 1.38,
};

const _cTmp = new THREE.Color();
const _mat4 = new THREE.Matrix4();
const _pos = new THREE.Vector3();
const _esc = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler(0, 0, 0, 'YXZ');

function fusionarPartes(partes, conColor = false) {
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
  if (conColor) {
    out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  }
  out.computeBoundingSphere();
  return out;
}

function agregarRuedasDetalle(lista, anchoEje, zDel, zTras, radio, grosor) {
  const posiciones = [
    [-anchoEje, radio, zDel],
    [anchoEje, radio, zDel],
    [-anchoEje, radio, zTras],
    [anchoEje, radio, zTras],
  ];
  for (const [wx, wy, wz] of posiciones) {
    const gLlanta = new THREE.CylinderGeometry(radio, radio, grosor, 12);
    gLlanta.rotateZ(Math.PI * 0.5);
    lista.push({
      geo: gLlanta,
      matriz: new THREE.Matrix4().makeTranslation(wx, wy, wz),
      color: 0x1b1e22,
    });
    const gRin = new THREE.CylinderGeometry(radio * 0.58, radio * 0.58, grosor + 0.02, 10);
    gRin.rotateZ(Math.PI * 0.5);
    lista.push({
      geo: gRin,
      matriz: new THREE.Matrix4().makeTranslation(wx, wy, wz),
      color: 0xcfd6de,
    });
  }
}

/**
 * Modelo 0: Automóvil sedán/hatchback moderno (frente hacia -Z).
 */
function crearGeometriaAuto() {
  // Perfil lateral extruido para silueta aerodinámica moderna
  const s = new THREE.Shape();
  s.moveTo(-2.05, 0.24);
  s.lineTo(1.98, 0.26);
  s.lineTo(2.08, 0.58);
  s.lineTo(1.92, 0.88);
  s.lineTo(1.18, 0.94);
  s.lineTo(0.58, 1.42);
  s.lineTo(-0.76, 1.42);
  s.lineTo(-1.32, 0.94);
  s.lineTo(-1.98, 0.82);
  s.lineTo(-2.10, 0.48);
  s.closePath();

  const ext = new THREE.ExtrudeGeometry(s, {
    depth: 1.72,
    bevelEnabled: true,
    bevelThickness: 0.07,
    bevelSize: 0.06,
    bevelSegments: 2,
  });
  // Shape X -> -Z (frente es -2.10, trasera +2.08)? Ajuste: X de shape va a Z: -2.10 adelante (-Z), +2.08 atrás (+Z)
  ext.translate(0, 0, -0.86);
  ext.rotateY(-Math.PI * 0.5);
  // Con rotateY(-PI/2): (x_shape, y, z_ext) -> (-z_ext, y, x_shape): x_shape=-2.1 queda en z=-2.1 (-Z = frente)

  const carroceria = fusionarPartes([{ geo: ext }], false);

  const det = [];
  // Cabina acristalada oscura ligeramente sobresaliente para ventanales nítidos
  const cab = new THREE.BoxGeometry(1.62, 0.44, 1.82);
  det.push({
    geo: cab,
    matriz: new THREE.Matrix4().makeTranslation(0, 1.15, -0.06),
    color: 0x1c2a36,
  });
  // Parrilla frontal y parachoques inferior
  det.push({
    geo: new THREE.BoxGeometry(1.52, 0.24, 0.12),
    matriz: new THREE.Matrix4().makeTranslation(0, 0.48, -2.11),
    color: 0x1e2228,
  });
  // Faros LED delanteros
  for (const sx of [-0.62, 0.62]) {
    det.push({
      geo: new THREE.BoxGeometry(0.32, 0.13, 0.10),
      matriz: new THREE.Matrix4().makeTranslation(sx, 0.68, -2.08),
      color: 0xf8fbff,
    });
    // Stops traseros rojos
    det.push({
      geo: new THREE.BoxGeometry(0.36, 0.14, 0.10),
      matriz: new THREE.Matrix4().makeTranslation(sx, 0.76, 2.06),
      color: 0xe22b2b,
    });
  }
  // Placas amarillas colombianas
  det.push({
    geo: new THREE.BoxGeometry(0.34, 0.15, 0.06),
    matriz: new THREE.Matrix4().makeTranslation(0, 0.42, -2.13),
    color: 0xf0be32,
  });
  det.push({
    geo: new THREE.BoxGeometry(0.34, 0.15, 0.06),
    matriz: new THREE.Matrix4().makeTranslation(0, 0.54, 2.09),
    color: 0xf0be32,
  });

  agregarRuedasDetalle(det, 0.86, -1.30, 1.28, 0.33, 0.22);
  const detalle = fusionarPartes(det, true);
  return { carroceria, detalle };
}

/**
 * Modelo 1: Camioneta Pick-up 4x4 doble cabina (emblemática de Aguazul y Yopal, frente -Z).
 */
function crearGeometriaCamioneta() {
  const s = new THREE.Shape();
  s.moveTo(-2.48, 0.34);
  s.lineTo(2.46, 0.36);
  s.lineTo(2.52, 1.04);
  s.lineTo(0.86, 1.04);
  s.lineTo(0.76, 1.72);
  s.lineTo(-0.82, 1.72);
  s.lineTo(-1.36, 1.12);
  s.lineTo(-2.38, 1.02);
  s.lineTo(-2.52, 0.62);
  s.closePath();

  const ext = new THREE.ExtrudeGeometry(s, {
    depth: 1.88,
    bevelEnabled: true,
    bevelThickness: 0.07,
    bevelSize: 0.06,
    bevelSegments: 2,
  });
  ext.translate(0, 0, -0.94);
  ext.rotateY(-Math.PI * 0.5);
  const carroceria = fusionarPartes([{ geo: ext }], false);

  const det = [];
  // Vidrios oscuros de doble cabina
  det.push({
    geo: new THREE.BoxGeometry(1.78, 0.52, 1.76),
    matriz: new THREE.Matrix4().makeTranslation(0, 1.38, -0.14),
    color: 0x1a2834,
  });
  // Interior del platón trasero y barra antivuelco negra
  det.push({
    geo: new THREE.BoxGeometry(1.66, 0.14, 1.52),
    matriz: new THREE.Matrix4().makeTranslation(0, 1.05, 1.66),
    color: 0x23282e,
  });
  det.push({
    geo: new THREE.BoxGeometry(1.72, 0.58, 0.10),
    matriz: new THREE.Matrix4().makeTranslation(0, 1.38, 0.86),
    color: 0x262c33,
  });
  // Parrilla frontal robusta
  det.push({
    geo: new THREE.BoxGeometry(1.64, 0.36, 0.12),
    matriz: new THREE.Matrix4().makeTranslation(0, 0.72, -2.51),
    color: 0x20252b,
  });
  for (const sx of [-0.70, 0.70]) {
    det.push({
      geo: new THREE.BoxGeometry(0.32, 0.16, 0.10),
      matriz: new THREE.Matrix4().makeTranslation(sx, 0.86, -2.50),
      color: 0xf8fbff,
    });
    det.push({
      geo: new THREE.BoxGeometry(0.22, 0.32, 0.10),
      matriz: new THREE.Matrix4().makeTranslation(sx + (sx > 0 ? 0.12 : -0.12), 0.82, 2.50),
      color: 0xe02828,
    });
  }
  det.push({
    geo: new THREE.BoxGeometry(0.36, 0.16, 0.06),
    matriz: new THREE.Matrix4().makeTranslation(0, 0.48, -2.54),
    color: 0xf0be32,
  });
  det.push({
    geo: new THREE.BoxGeometry(0.36, 0.16, 0.06),
    matriz: new THREE.Matrix4().makeTranslation(0, 0.52, 2.53),
    color: 0xf0be32,
  });

  agregarRuedasDetalle(det, 0.94, -1.58, 1.54, 0.40, 0.26);
  const detalle = fusionarPartes(det, true);
  return { carroceria, detalle };
}

/**
 * Modelo 2: Motocicleta urbana con motociclista y casco (frente -Z).
 */
function crearGeometriaMoto() {
  const pint = [
    // Tanque y carenaje pintado + chaqueta del motociclista
    {
      geo: new THREE.BoxGeometry(0.34, 0.30, 0.76),
      matriz: new THREE.Matrix4().makeTranslation(0, 0.78, -0.14),
    },
    {
      geo: new THREE.BoxGeometry(0.42, 0.48, 0.28),
      matriz: new THREE.Matrix4()
        .makeTranslation(0, 1.18, 0.08)
        .multiply(new THREE.Matrix4().makeRotationX(-0.24)),
    },
  ];
  const carroceria = fusionarPartes(pint, false);

  const det = [];
  // Ruedas delantera y trasera
  for (const wz of [-0.72, 0.68]) {
    const r = new THREE.CylinderGeometry(0.30, 0.30, 0.13, 12);
    r.rotateZ(Math.PI * 0.5);
    det.push({
      geo: r,
      matriz: new THREE.Matrix4().makeTranslation(0, 0.30, wz),
      color: 0x1b1e22,
    });
  }
  // Chasis, asiento, manubrio, piernas y casco del motociclista
  det.push({
    geo: new THREE.BoxGeometry(0.26, 0.24, 0.88),
    matriz: new THREE.Matrix4().makeTranslation(0, 0.62, 0.16),
    color: 0x252a30,
  });
  det.push({
    geo: new THREE.BoxGeometry(0.68, 0.06, 0.08),
    matriz: new THREE.Matrix4().makeTranslation(0, 1.02, -0.46),
    color: 0x363d45,
  });
  // Piernas del conductor
  for (const sx of [-0.17, 0.17]) {
    det.push({
      geo: new THREE.BoxGeometry(0.14, 0.46, 0.18),
      matriz: new THREE.Matrix4().makeTranslation(sx, 0.72, 0.06),
      color: 0x26384c,
    });
  }
  // Casco integral
  det.push({
    geo: new THREE.SphereGeometry(0.17, 10, 8),
    matriz: new THREE.Matrix4().makeTranslation(0, 1.54, -0.02),
    color: 0x1f242a,
  });
  // Faro delantero y stop trasero
  det.push({
    geo: new THREE.BoxGeometry(0.16, 0.14, 0.10),
    matriz: new THREE.Matrix4().makeTranslation(0, 0.92, -0.58),
    color: 0xfafcff,
  });
  det.push({
    geo: new THREE.BoxGeometry(0.14, 0.10, 0.08),
    matriz: new THREE.Matrix4().makeTranslation(0, 0.82, 0.72),
    color: 0xe22828,
  });

  const detalle = fusionarPartes(det, true);
  return { carroceria, detalle };
}

function interpolarAngulo(a, b, t) {
  let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

export class SistemaTrafico {
  constructor(escena, mundo, calidad, envMap = null) {
    this.escena = escena;
    this.mundo = mundo;
    this.calidad = calidad;

    this.grupo = new THREE.Group();
    this.grupo.name = 'trafico_urbano';
    this.escena.add(this.grupo);

    this.capacidadMax = 64;
    this.objetivoActivos = calidad.maxVehiculos ?? 36;

    this.matPintura = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.28,
      metalness: 0.22,
      envMap,
      envMapIntensity: 1.05,
    });
    this.matDetalle = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      roughness: 0.45,
      metalness: 0.15,
      envMap,
      envMapIntensity: 0.65,
    });

    const gAuto = crearGeometriaAuto();
    const gCam = crearGeometriaCamioneta();
    const gMoto = crearGeometriaMoto();
    this.modelos = [gAuto, gCam, gMoto];

    this.mallas = this.modelos.map((m) => {
      const iPint = new THREE.InstancedMesh(m.carroceria, this.matPintura, this.capacidadMax);
      const iDet = new THREE.InstancedMesh(m.detalle, this.matDetalle, this.capacidadMax);
      iPint.frustumCulled = false;
      iDet.frustumCulled = false;
      iPint.castShadow = Boolean(calidad.sombras);
      iPint.receiveShadow = Boolean(calidad.sombras);
      iPint.count = 0;
      iDet.count = 0;
      // Inicializar buffer instanceColor
      _cTmp.setHex(0xffffff);
      for (let k = 0; k < this.capacidadMax; k++) {
        iPint.setColorAt(k, _cTmp);
      }
      if (iPint.instanceColor) iPint.instanceColor.needsUpdate = true;
      this.grupo.add(iPint, iDet);
      return { iPint, iDet, colores: new Uint32Array(this.capacidadMax) };
    });

    this.carriles = [];
    this.salidasNodo = new Map();
    this.vehiculos = [];
    this._versionRed = -1;
    this._centroRedCx = null;
    this._centroRedCz = null;
    this._cooldownRed = 0;
    this._semilla = 1337;
  }

  _rand() {
    this._semilla = (this._semilla * 1664525 + 1013904223) >>> 0;
    return this._semilla / 4294967296;
  }

  establecerEntorno(envMap) {
    this.matPintura.envMap = envMap;
    this.matDetalle.envMap = envMap;
    this.matPintura.needsUpdate = true;
    this.matDetalle.needsUpdate = true;
  }

  cambiarCalidad(nuevaCalidad) {
    this.calidad = nuevaCalidad;
    this.objetivoActivos = nuevaCalidad.maxVehiculos ?? 36;
    for (const m of this.mallas) {
      m.iPint.castShadow = Boolean(nuevaCalidad.sombras);
      m.iPint.receiveShadow = Boolean(nuevaCalidad.sombras);
    }
    if (this.vehiculos.length > this.objetivoActivos) {
      this.vehiculos.length = this.objetivoActivos;
    }
  }

  reiniciar() {
    this.vehiculos.length = 0;
    this.carriles.length = 0;
    this.salidasNodo.clear();
    this._versionRed = -1;
    this._centroRedCx = null;
    this._centroRedCz = null;
    for (const m of this.mallas) {
      m.iPint.count = 0;
      m.iDet.count = 0;
    }
  }

  _reconstruirRed(focoX, focoZ) {
    this.carriles.length = 0;
    this.salidasNodo.clear();
    if (!this.mundo.proyeccion || this.mundo.celdas.size === 0) return;

    const { cx, cz } = this.mundo.proyeccion.celdaDe(focoX, focoZ);
    this._centroRedCx = cx;
    this._centroRedCz = cz;
    this._versionRed = this.mundo.versionCeldas;

    const aristasVistas = new Set();
    const snap = 1.4;

    for (let dx = -3; dx <= 3; dx++) {
      for (let dz = -3; dz <= 3; dz++) {
        const celda = this.mundo.celdas.get(`${cx + dx}_${cz + dz}`);
        if (!celda || !celda.vias) continue;

        for (const [tipo, , pts] of celda.vias) {
          if (!VEL_VIA[tipo] || !pts || pts.length < 2) continue;
          const off = OFFSET_CARRIL[tipo] || 1.45;
          const velBase = VEL_VIA[tipo];

          for (let i = 0; i < pts.length - 1; i++) {
            const ax = pts[i][0], az = pts[i][1];
            const bx = pts[i + 1][0], bz = pts[i + 1][1];
            const largo = Math.hypot(bx - ax, bz - az);
            if (largo < 4.2) continue;

            const na = `${Math.round(ax / snap)}_${Math.round(az / snap)}`;
            const nb = `${Math.round(bx / snap)}_${Math.round(bz / snap)}`;
            if (na === nb) continue;

            const claveArista = na < nb ? `${na}|${nb}` : `${nb}|${na}`;
            if (aristasVistas.has(claveArista)) continue;
            aristasVistas.add(claveArista);

            const ux = (bx - ax) / largo;
            const uz = (bz - az) / largo;
            // Derecha en Colombia al avanzar en (ux, uz): (-uz, ux)
            const rx = -uz * off;
            const rz = ux * off;

            const cIda = {
              id: this.carriles.length,
              nodoIni: na,
              nodoFin: nb,
              x0: ax + rx,
              z0: az + rz,
              x1: bx + rx,
              z1: bz + rz,
              ux,
              uz,
              largo,
              velMax: velBase,
              ancho: ANCHO_VIA_3D[tipo] || 6.2,
            };
            this.carriles.push(cIda);
            if (!this.salidasNodo.has(na)) this.salidasNodo.set(na, []);
            this.salidasNodo.get(na).push(cIda);

            const cVuelta = {
              id: this.carriles.length,
              nodoIni: nb,
              nodoFin: na,
              x0: bx - rx,
              z0: bz - rz,
              x1: ax - rx,
              z1: az - rz,
              ux: -ux,
              uz: -uz,
              largo,
              velMax: velBase,
              ancho: ANCHO_VIA_3D[tipo] || 6.2,
            };
            this.carriles.push(cVuelta);
            if (!this.salidasNodo.has(nb)) this.salidasNodo.set(nb, []);
            this.salidasNodo.get(nb).push(cVuelta);
          }
        }
      }
    }
  }

  _elegirSiguienteCarril(actual) {
    const salidas = this.salidasNodo.get(actual.nodoFin);
    if (!salidas || salidas.length === 0) return null;
    if (salidas.length === 1) return salidas[0];

    const sinRetorno = salidas.filter((c) => c.nodoFin !== actual.nodoIni);
    const pool = sinRetorno.length > 0 ? sinRetorno : salidas;

    // Favorecer continuidad recta en avenidas (~65 %) permitiendo giros naturales (~35 %)
    let mejorRecto = null;
    let mejorDot = -2;
    for (let i = 0; i < pool.length; i++) {
      const dot = actual.ux * pool[i].ux + actual.uz * pool[i].uz;
      if (dot > mejorDot) {
        mejorDot = dot;
        mejorRecto = pool[i];
      }
    }
    if (mejorRecto && mejorDot > 0.72 && this._rand() < 0.68) {
      return mejorRecto;
    }
    return pool[Math.floor(this._rand() * pool.length)];
  }

  _crearVehiculoEnRed(focoX, focoZ, inicial = false) {
    if (this.carriles.length === 0) return null;
    const minD2 = inicial ? 16 * 16 : 48 * 48;
    const maxD2 = 260 * 260;

    for (let intento = 0; intento < 18; intento++) {
      const carril = this.carriles[Math.floor(this._rand() * this.carriles.length)];
      if (carril.largo < 7) continue;
      const s = 1.5 + this._rand() * Math.max(1, carril.largo - 3.0);
      const x = carril.x0 + carril.ux * s;
      const z = carril.z0 + carril.uz * s;
      const d2 = (x - focoX) ** 2 + (z - focoZ) ** 2;
      if (d2 < minD2 || d2 > maxD2) continue;

      // No aparecer encima de otro vehículo ni dentro de edificio
      let ocupado = false;
      for (let j = 0; j < this.vehiculos.length; j++) {
        const o = this.vehiculos[j];
        if ((o.x - x) ** 2 + (o.z - z) ** 2 < 8.5 * 8.5) {
          ocupado = true;
          break;
        }
      }
      if (ocupado) continue;
      if (this.mundo.puntoDentroDeEdificio(x, z, 0.9)) continue;

      const rTipo = this._rand();
      const tipo = rTipo < 0.52 ? 0 : rTipo < 0.80 ? 1 : 2;
      const paleta =
        tipo === 0 ? COLORES_AUTOS : tipo === 1 ? COLORES_CAMIONETAS : COLORES_MOTOS;
      const color = paleta[Math.floor(this._rand() * paleta.length)];
      const yaw = Math.atan2(-carril.ux, -carril.uz);
      const y = this.mundo.alturaTerreno(x, z);

      return {
        tipo,
        color,
        carril,
        s,
        x,
        y,
        z,
        yaw,
        pitch: 0,
        vel: carril.velMax * (0.75 + this._rand() * 0.25),
        factorVel: 0.86 + this._rand() * 0.26,
        radio: tipo === 1 ? 1.85 : tipo === 0 ? 1.55 : 0.85,
      };
    }
    return null;
  }

  /**
   * Evita que el jugador atraviese los vehículos del tráfico en modo a pie, bici o auto.
   */
  resolverColisionJugador(x, z, radioJugador = 0.85) {
    let rx = x;
    let rz = z;
    for (let i = 0; i < this.vehiculos.length; i++) {
      const v = this.vehiculos[i];
      const rMin = radioJugador + v.radio * 0.78;
      const dx = rx - v.x;
      const dz = rz - v.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < rMin * rMin) {
        const d = Math.sqrt(d2) || 0.01;
        const empuje = rMin - d + 0.03;
        rx += (dx / d) * empuje;
        rz += (dz / d) * empuje;
      }
    }
    return { x: rx, z: rz };
  }

  actualizar(dt, focoX, focoZ, jugador = null) {
    if (!this.mundo.manifest || this.mundo.celdas.size === 0) return;

    this._cooldownRed -= dt;
    const celdaFoco = this.mundo.proyeccion
      ? this.mundo.proyeccion.celdaDe(focoX, focoZ)
      : { cx: 0, cz: 0 };
    const cambioCelda =
      this._centroRedCx === null ||
      Math.abs(celdaFoco.cx - this._centroRedCx) >= 2 ||
      Math.abs(celdaFoco.cz - this._centroRedCz) >= 2;

    if ((this._versionRed !== this.mundo.versionCeldas || cambioCelda) && this._cooldownRed <= 0) {
      this._reconstruirRed(focoX, focoZ);
      this._cooldownRed = 0.45;
    }

    if (this.carriles.length === 0) {
      for (const m of this.mallas) {
        m.iPint.count = 0;
        m.iDet.count = 0;
      }
      return;
    }

    // Poblar vehículos faltantes de forma gradual (hasta 4 por fotograma)
    let creados = 0;
    const inicial = this.vehiculos.length < Math.min(8, this.objetivoActivos);
    while (this.vehiculos.length < this.objetivoActivos && creados < (inicial ? 12 : 3)) {
      const nv = this._crearVehiculoEnRed(focoX, focoZ, inicial);
      if (!nv) break;
      this.vehiculos.push(nv);
      creados++;
    }

    const maxDespawn2 = 305 * 305;

    for (let i = this.vehiculos.length - 1; i >= 0; i--) {
      const v = this.vehiculos[i];
      const dFoco2 = (v.x - focoX) ** 2 + (v.z - focoZ) ** 2;
      if (dFoco2 > maxDespawn2) {
        this.vehiculos.splice(i, 1);
        continue;
      }

      const fx = -Math.sin(v.yaw);
      const fz = -Math.cos(v.yaw);
      let velDeseada = v.carril.velMax * v.factorVel;

      // Reducir velocidad suavemente al aproximarse a una intersección
      const restante = v.carril.largo - v.s;
      if (restante < 6.5) {
        velDeseada *= 0.68 + (restante / 6.5) * 0.32;
      }

      // Respetar distancia de seguimiento con vehículos adelante
      for (let j = 0; j < this.vehiculos.length; j++) {
        if (i === j) continue;
        const o = this.vehiculos[j];
        const dx = o.x - v.x;
        const dz = o.z - v.z;
        const d2 = dx * dx + dz * dz;
        if (d2 > 13 * 13) continue;
        const avance = dx * fx + dz * fz;
        if (avance <= 0.5) continue;
        const lat = Math.abs(-dx * fz + dz * fx);
        if (lat < 1.95) {
          if (avance < 5.6) {
            velDeseada = 0;
            break;
          }
          velDeseada = Math.min(velDeseada, o.vel * ((avance - 5.2) / 7.5));
        }
      }

      // Frenar cortésmente ante el jugador si está en la vía
      if (jugador && velDeseada > 0) {
        const dxJ = jugador.x - v.x;
        const dzJ = jugador.z - v.z;
        const dJ2 = dxJ * dxJ + dzJ * dzJ;
        if (dJ2 < 15 * 15) {
          const avJ = dxJ * fx + dzJ * fz;
          const latJ = Math.abs(-dxJ * fz + dzJ * fx);
          if (avJ > 0.4 && latJ < 2.85) {
            if (avJ < 6.2) velDeseada = 0;
            else velDeseada = Math.min(velDeseada, velDeseada * ((avJ - 5.8) / 8.5));
          }
        }
      }

      const tasa = velDeseada < v.vel ? 7.5 : 3.4;
      v.vel = THREE.MathUtils.lerp(v.vel, velDeseada, Math.min(1, dt * tasa));
      if (v.vel < 0.04 && velDeseada === 0) v.vel = 0;

      v.s += v.vel * dt;
      let reciclar = false;
      while (v.s >= v.carril.largo) {
        const exceso = v.s - v.carril.largo;
        const sig = this._elegirSiguienteCarril(v.carril);
        if (!sig) {
          reciclar = true;
          break;
        }
        v.carril = sig;
        v.s = exceso;
      }
      if (reciclar) {
        this.vehiculos.splice(i, 1);
        continue;
      }

      const nx = v.carril.x0 + v.carril.ux * v.s;
      const nz = v.carril.z0 + v.carril.uz * v.s;
      v.x = THREE.MathUtils.lerp(v.x, nx, Math.min(1, dt * 14));
      v.z = THREE.MathUtils.lerp(v.z, nz, Math.min(1, dt * 14));

      const yawObj = Math.atan2(-v.carril.ux, -v.carril.uz);
      v.yaw = interpolarAngulo(v.yaw, yawObj, Math.min(1, dt * 7.5));

      const yCentro = this.mundo.alturaTerreno(v.x, v.z);
      const yAdel = this.mundo.alturaTerreno(v.x - Math.sin(v.yaw) * 1.6, v.z - Math.cos(v.yaw) * 1.6);
      v.y = yCentro + 0.30;
      const pitchObj = Math.atan2(yAdel - yCentro, 1.6);
      v.pitch = THREE.MathUtils.lerp(v.pitch, pitchObj, Math.min(1, dt * 8));
    }

    // Actualizar matrices e instanceColor por tipo de vehículo
    const conteos = [0, 0, 0];
    _esc.set(1, 1, 1);

    for (let i = 0; i < this.vehiculos.length; i++) {
      const v = this.vehiculos[i];
      const idxM = v.tipo;
      const slot = conteos[idxM];
      if (slot >= this.capacidadMax) continue;
      conteos[idxM]++;

      _pos.set(v.x, v.y, v.z);
      _euler.set(v.pitch, v.yaw, 0);
      _quat.setFromEuler(_euler);
      _mat4.compose(_pos, _quat, _esc);

      const batch = this.mallas[idxM];
      batch.iPint.setMatrixAt(slot, _mat4);
      batch.iDet.setMatrixAt(slot, _mat4);
      if (batch.colores[slot] !== v.color) {
        batch.colores[slot] = v.color;
        _cTmp.setHex(v.color);
        batch.iPint.setColorAt(slot, _cTmp);
        if (batch.iPint.instanceColor) batch.iPint.instanceColor.needsUpdate = true;
      }
    }

    for (let m = 0; m < 3; m++) {
      const batch = this.mallas[m];
      batch.iPint.count = conteos[m];
      batch.iDet.count = conteos[m];
      if (conteos[m] > 0) {
        batch.iPint.instanceMatrix.needsUpdate = true;
        batch.iDet.instanceMatrix.needsUpdate = true;
      }
    }
  }

  disponer() {
    this.reiniciar();
    for (const mod of this.modelos) {
      mod.carroceria.dispose();
      mod.detalle.dispose();
    }
    this.matPintura.dispose();
    this.matDetalle.dispose();
    this.escena.remove(this.grupo);
  }
}
