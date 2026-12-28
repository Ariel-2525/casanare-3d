import * as THREE from 'three';
import { ANCHO_VIA_3D } from './mallas.js';
import { frenteVehiculo } from './conduccion.js';
import { cargarNivelFlota, crearMaterialFlota, distanciaLodCerca } from './flota.js';
import { construirSegmentosViales } from './redVial.js';

// Paletas automotrices tropicales y urbanas inspiradas en GTA VI / Casanare
const COLORES_SEDAN = [
  0xf5f7fa, // blanco perlado
  0xf2be22, // taxi amarillo colombiano
  0xd5dce3, // plata metálico
  0xc62a34, // rojo cereza
  0x22548a, // azul océano
  0x363d46, // gris grafito
  0xe8dfd0, // arena perla
  0x1e6652, // verde esmeralda
];

const COLORES_CAMIONETA = [
  0xf6f7f9, // blanco llanero
  0xced5dc, // plata titanio
  0x303740, // antracita
  0x8f262c, // vino metálico
  0xc8b89d, // champaña
  0x1f3f60, // azul profundo
];

const COLORES_DEPORTIVO = [
  0xff5d6c, // coral Vice
  0x1fd0c8, // turquesa tropical
  0xf7c52b, // amarillo solar
  0xf8f9fc, // blanco glaciar
  0xd63694, // magenta atardecer
  0xe02828, // rojo deportivo
  0x2874ff, // azul eléctrico
];

const COLORES_DELIVERY = [
  0xff621f, // naranja domicilios
  0x1db863, // verde express
  0xe62b2b, // rojo pedidos
  0xf4bc24, // amarillo rápido
  0x2284e8, // azul mensajería
];

const COLORES_BUS = [
  0xf2f4f6,
  0xe7eef4,
  0x2f6fad,
  0xc23b32,
  0xf0c14a,
];

const COLORES_FURGON = [
  0xf4f5f7, // blanco reparto
  0xe9eef2, // gris claro comercial
  0xf2c94c, // amarillo transporte
  0x2c6e8f, // azul logístico
  0xd9e8df, // menta suave
];

const VEL_VIA = {
  primaria: 13.0,
  secundaria: 10.8,
  terciaria: 9.0,
  residencial: 7.4,
};

const OFFSET_CARRIL = {
  primaria: 2.38,
  secundaria: 1.96,
  terciaria: 1.66,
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

function extruirPerfilAuto(shape, ancho, bisel = 0.07, estrecharY0 = null, factorEstrechar = 0.14) {
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: ancho,
    bevelEnabled: true,
    bevelThickness: bisel,
    bevelSize: bisel * 0.72,
    bevelSegments: 2,
    curveSegments: 10,
  });
  g.translate(0, 0, -ancho * 0.5);
  g.rotateY(-Math.PI * 0.5);
  if (estrecharY0 !== null) {
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      const t = THREE.MathUtils.clamp((y - estrecharY0) / 0.56, 0, 1);
      pos.setX(i, pos.getX(i) * (1 - t * factorEstrechar));
    }
  }
  g.computeVertexNormals();
  return g;
}

function agregarRuedasHD(lista, anchoEje, zDel, zTras, radio, grosor, conCaliper = true) {
  const posiciones = [
    [-anchoEje, radio, zDel],
    [anchoEje, radio, zDel],
    [-anchoEje, radio, zTras],
    [anchoEje, radio, zTras],
  ];
  for (const [wx, wy, wz] of posiciones) {
    const gLlanta = new THREE.CylinderGeometry(radio, radio, grosor, 14);
    gLlanta.rotateZ(Math.PI * 0.5);
    lista.push({
      geo: gLlanta,
      matriz: new THREE.Matrix4().makeTranslation(wx, wy, wz),
      color: 0x181b1f,
    });
    const gRin = new THREE.CylinderGeometry(radio * 0.62, radio * 0.62, grosor + 0.025, 12);
    gRin.rotateZ(Math.PI * 0.5);
    lista.push({
      geo: gRin,
      matriz: new THREE.Matrix4().makeTranslation(wx, wy, wz),
      color: 0xd8dfe6,
    });
    const gCentro = new THREE.CylinderGeometry(radio * 0.24, radio * 0.24, grosor + 0.04, 8);
    gCentro.rotateZ(Math.PI * 0.5);
    lista.push({
      geo: gCentro,
      matriz: new THREE.Matrix4().makeTranslation(wx, wy, wz),
      color: 0x262c33,
    });
    if (conCaliper) {
      lista.push({
        geo: new THREE.BoxGeometry(grosor * 0.45, radio * 0.34, radio * 0.32),
        matriz: new THREE.Matrix4().makeTranslation(wx * 0.94, wy + 0.02, wz + 0.08),
        color: 0xd42c24,
      });
    }
  }
}

/**
 * Modelo 0: Sedán Fastback moderno (cabina estilizada, retrovisores, alerón discreto y luces LED).
 */
function crearGeometriaSedan() {
  const sBaja = new THREE.Shape();
  sBaja.moveTo(-2.14, 0.24);
  sBaja.quadraticCurveTo(-2.22, 0.54, -2.02, 0.78);
  sBaja.lineTo(-1.18, 0.92);
  sBaja.lineTo(1.74, 0.94);
  sBaja.quadraticCurveTo(2.12, 0.88, 2.16, 0.56);
  sBaja.lineTo(2.04, 0.24);
  sBaja.closePath();

  const sCab = new THREE.Shape();
  sCab.moveTo(-1.14, 0.90);
  sCab.lineTo(-0.46, 1.40);
  sCab.quadraticCurveTo(0.28, 1.44, 0.96, 1.36);
  sCab.lineTo(1.66, 0.90);
  sCab.closePath();

  const pint = [
    { geo: extruirPerfilAuto(sBaja, 1.66, 0.08) },
    {
      geo: new THREE.BoxGeometry(1.36, 0.06, 1.44),
      matriz: new THREE.Matrix4().makeTranslation(0, 1.41, 0.24),
    },
    {
      geo: new THREE.BoxGeometry(1.48, 0.05, 0.22),
      matriz: new THREE.Matrix4().makeTranslation(0, 0.97, 1.98),
    },
  ];
  for (const sx of [-0.94, 0.94]) {
    pint.push({
      geo: new THREE.BoxGeometry(0.14, 0.08, 0.14),
      matriz: new THREE.Matrix4().makeTranslation(sx, 0.98, -0.78),
    });
  }
  const carroceria = fusionarPartes(pint, false);

  const det = [
    { geo: extruirPerfilAuto(sCab, 1.46, 0.05, 0.90, 0.16), color: 0x162432 },
    {
      geo: new THREE.BoxGeometry(1.44, 0.26, 0.10),
      matriz: new THREE.Matrix4().makeTranslation(0, 0.48, -2.19),
      color: 0x1a1e24,
    },
    {
      geo: new THREE.BoxGeometry(1.52, 0.18, 0.10),
      matriz: new THREE.Matrix4().makeTranslation(0, 0.34, 2.14),
      color: 0x1a1e24,
    },
    {
      geo: new THREE.BoxGeometry(0.36, 0.15, 0.06),
      matriz: new THREE.Matrix4().makeTranslation(0, 0.42, -2.23),
      color: 0xf2be28,
    },
    {
      geo: new THREE.BoxGeometry(0.36, 0.15, 0.06),
      matriz: new THREE.Matrix4().makeTranslation(0, 0.56, 2.18),
      color: 0xf2be28,
    },
  ];
  agregarRuedasHD(det, 0.87, -1.34, 1.32, 0.33, 0.23, true);
  const detalle = fusionarPartes(det, true);

  const luz = [];
  for (const sx of [-0.62, 0.62]) {
    luz.push({
      geo: new THREE.BoxGeometry(0.38, 0.11, 0.10),
      matriz: new THREE.Matrix4().makeTranslation(sx, 0.68, -2.16),
      color: 0xf4f8ff,
    });
  }
  // Barra trasera LED continua estilo auto moderno
  luz.push({
    geo: new THREE.BoxGeometry(1.56, 0.11, 0.09),
    matriz: new THREE.Matrix4().makeTranslation(0, 0.78, 2.14),
    color: 0xff2824,
  });
  const luces = fusionarPartes(luz, true);

  return { carroceria, detalle, luces };
}

/**
 * Modelo 1: Camioneta 4×4 Doble Cabina moderna (barra antivuelco, estribos, rieles y LED).
 */
function crearGeometriaCamioneta() {
  const sBaja = new THREE.Shape();
  sBaja.moveTo(-2.52, 0.36);
  sBaja.lineTo(2.48, 0.38);
  sBaja.lineTo(2.56, 1.08);
  sBaja.lineTo(-2.44, 1.08);
  sBaja.quadraticCurveTo(-2.60, 0.88, -2.56, 0.56);
  sBaja.closePath();

  const sCab = new THREE.Shape();
  sCab.moveTo(-1.32, 1.06);
  sCab.lineTo(-0.78, 1.72);
  sCab.lineTo(0.76, 1.72);
  sCab.lineTo(0.88, 1.06);
  sCab.closePath();

  const pint = [
    { geo: extruirPerfilAuto(sBaja, 1.84, 0.08) },
    {
      geo: new THREE.BoxGeometry(1.58, 0.08, 1.56),
      matriz: new THREE.Matrix4().makeTranslation(0, 1.73, -0.02),
    },
  ];
  for (const sx of [-1.03, 1.03]) {
    pint.push({
      geo: new THREE.BoxGeometry(0.15, 0.11, 0.16),
      matriz: new THREE.Matrix4().makeTranslation(sx, 1.24, -0.84),
    });
  }
  const carroceria = fusionarPartes(pint, false);

  const det = [
    { geo: extruirPerfilAuto(sCab, 1.66, 0.05, 1.06, 0.14), color: 0x162534 },
    // Platón oscuro + barra antivuelco + estribos laterales
    {
      geo: new THREE.BoxGeometry(1.66, 0.12, 1.56),
      matriz: new THREE.Matrix4().makeTranslation(0, 1.09, 1.68),
      color: 0x1f242a,
    },
    {
      geo: new THREE.BoxGeometry(1.68, 0.58, 0.10),
      matriz: new THREE.Matrix4().makeTranslation(0, 1.40, 0.90),
      color: 0x252b32,
    },
    {
      geo: new THREE.BoxGeometry(1.68, 0.38, 0.12),
      matriz: new THREE.Matrix4().makeTranslation(0, 0.72, -2.56),
      color: 0x1d2228,
    },
    {
      geo: new THREE.BoxGeometry(0.38, 0.16, 0.06),
      matriz: new THREE.Matrix4().makeTranslation(0, 0.46, -2.60),
      color: 0xf2be28,
    },
    {
      geo: new THREE.BoxGeometry(0.38, 0.16, 0.06),
      matriz: new THREE.Matrix4().makeTranslation(0, 0.56, 2.58),
      color: 0xf2be28,
    },
  ];
  for (const sx of [-0.96, 0.96]) {
    det.push({
      geo: new THREE.BoxGeometry(0.14, 0.08, 1.98),
      matriz: new THREE.Matrix4().makeTranslation(sx, 0.36, -0.02),
      color: 0x2a3038,
    });
    det.push({
      geo: new THREE.BoxGeometry(0.06, 0.07, 1.40),
      matriz: new THREE.Matrix4().makeTranslation(sx * 0.74, 1.79, -0.02),
      color: 0x262c33,
    });
  }
  agregarRuedasHD(det, 0.96, -1.60, 1.56, 0.41, 0.28, true);
  const detalle = fusionarPartes(det, true);

  const luz = [];
  for (const sx of [-0.70, 0.70]) {
    luz.push({
      geo: new THREE.BoxGeometry(0.36, 0.16, 0.10),
      matriz: new THREE.Matrix4().makeTranslation(sx, 0.88, -2.55),
      color: 0xf4f8ff,
    });
    luz.push({
      geo: new THREE.BoxGeometry(0.22, 0.36, 0.10),
      matriz: new THREE.Matrix4().makeTranslation(sx * 1.15, 0.84, 2.55),
      color: 0xff2824,
    });
  }
  const luces = fusionarPartes(luz, true);

  return { carroceria, detalle, luces };
}

/**
 * Modelo 2: Deportivo Coupé estilo GTA VI (bajo, ancho, fastback, alerón GT, tomas de aire y LED).
 */
function crearGeometriaDeportivo() {
  const sBaja = new THREE.Shape();
  sBaja.moveTo(-2.22, 0.19);
  sBaja.quadraticCurveTo(-2.30, 0.44, -2.02, 0.64);
  sBaja.lineTo(-1.08, 0.78);
  sBaja.lineTo(1.78, 0.86);
  sBaja.quadraticCurveTo(2.16, 0.80, 2.18, 0.48);
  sBaja.lineTo(2.04, 0.20);
  sBaja.closePath();

  const sCab = new THREE.Shape();
  sCab.moveTo(-0.98, 0.76);
  sCab.lineTo(-0.24, 1.19);
  sCab.quadraticCurveTo(0.42, 1.22, 1.12, 1.06);
  sCab.lineTo(1.78, 0.82);
  sCab.closePath();

  const pint = [
    { geo: extruirPerfilAuto(sBaja, 1.84, 0.08) },
    // Alerón trasero deportivo GT
    {
      geo: new THREE.BoxGeometry(1.74, 0.055, 0.28),
      matriz: new THREE.Matrix4()
        .makeTranslation(0, 1.06, 1.98)
        .multiply(new THREE.Matrix4().makeRotationX(-0.12)),
    },
    // Techo fastback pintado
    {
      geo: new THREE.BoxGeometry(1.22, 0.05, 0.92),
      matriz: new THREE.Matrix4().makeTranslation(0, 1.20, 0.20),
    },
  ];
  const carroceria = fusionarPartes(pint, false);

  const det = [
    { geo: extruirPerfilAuto(sCab, 1.56, 0.05, 0.76, 0.22), color: 0x13202e },
    // Splitter delantero, difusor agresivo y soportes de alerón
    {
      geo: new THREE.BoxGeometry(1.86, 0.08, 0.26),
      matriz: new THREE.Matrix4().makeTranslation(0, 0.20, -2.18),
      color: 0x181c22,
    },
    {
      geo: new THREE.BoxGeometry(1.78, 0.20, 0.14),
      matriz: new THREE.Matrix4().makeTranslation(0, 0.28, 2.16),
      color: 0x181c22,
    },
    // Toma de aire central sobre el capó
    {
      geo: new THREE.BoxGeometry(0.62, 0.06, 0.44),
      matriz: new THREE.Matrix4().makeTranslation(0, 0.74, -1.36),
      color: 0x1d2228,
    },
  ];
  for (const sx of [-0.56, 0.56]) {
    det.push({
      geo: new THREE.BoxGeometry(0.06, 0.22, 0.18),
      matriz: new THREE.Matrix4().makeTranslation(sx, 0.94, 1.94),
      color: 0x181c22,
    });
    // Cuádruple escape cromado
    det.push({
      geo: new THREE.CylinderGeometry(0.048, 0.048, 0.14, 10),
      matriz: new THREE.Matrix4()
        .makeTranslation(sx, 0.28, 2.22)
        .multiply(new THREE.Matrix4().makeRotationX(Math.PI * 0.5)),
      color: 0xdde3e8,
    });
  }
  agregarRuedasHD(det, 0.95, -1.38, 1.36, 0.34, 0.27, true);
  const detalle = fusionarPartes(det, true);

  const luz = [];
  for (const sx of [-0.68, 0.68]) {
    luz.push({
      geo: new THREE.BoxGeometry(0.42, 0.08, 0.14),
      matriz: new THREE.Matrix4().makeTranslation(sx, 0.56, -2.16),
      color: 0xe6fbff,
    });
  }
  luz.push({
    geo: new THREE.BoxGeometry(1.74, 0.09, 0.10),
    matriz: new THREE.Matrix4().makeTranslation(0, 0.68, 2.16),
    color: 0xff1e38,
  });
  const luces = fusionarPartes(luz, true);

  return { carroceria, detalle, luces };
}

/**
 * Modelo 3: Moto de Repartidor a Domicilio (Delivery GTA VI / Colombia)
 * Incluye maleta térmica grande en parrilla trasera y repartidor con casco integral y chaqueta.
 */
function crearGeometriaMotoDelivery() {
  const pint = [
    // Carenaje frontal + tanque
    {
      geo: new THREE.BoxGeometry(0.38, 0.34, 0.72),
      matriz: new THREE.Matrix4().makeTranslation(0, 0.80, -0.22),
    },
    // Chaqueta del repartidor
    {
      geo: new THREE.CylinderGeometry(0.19, 0.16, 0.48, 9),
      matriz: new THREE.Matrix4()
        .makeTranslation(0, 1.20, 0.02)
        .multiply(new THREE.Matrix4().makeRotationX(-0.22))
        .multiply(new THREE.Matrix4().makeScale(1.15, 1, 0.78)),
    },
    // Maleta térmica de domicilios sobre parrilla trasera (cubo moderno biselado)
    {
      geo: new THREE.BoxGeometry(0.56, 0.52, 0.54),
      matriz: new THREE.Matrix4().makeTranslation(0, 1.18, 0.66),
    },
  ];
  const carroceria = fusionarPartes(pint, false);

  const det = [];
  for (const wz of [-0.74, 0.68]) {
    const r = new THREE.CylinderGeometry(0.30, 0.30, 0.14, 12);
    r.rotateZ(Math.PI * 0.5);
    det.push({
      geo: r,
      matriz: new THREE.Matrix4().makeTranslation(0, 0.30, wz),
      color: 0x191d22,
    });
    const rin = new THREE.CylinderGeometry(0.18, 0.18, 0.16, 10);
    rin.rotateZ(Math.PI * 0.5);
    det.push({
      geo: rin,
      matriz: new THREE.Matrix4().makeTranslation(0, 0.30, wz),
      color: 0xcfd6dd,
    });
  }
  det.push(
    {
      geo: new THREE.BoxGeometry(0.28, 0.24, 0.96),
      matriz: new THREE.Matrix4().makeTranslation(0, 0.62, 0.14),
      color: 0x242a30,
    },
    // Parrilla metálica + banda reflectiva blanca en la maleta térmica
    {
      geo: new THREE.BoxGeometry(0.58, 0.07, 0.56),
      matriz: new THREE.Matrix4().makeTranslation(0, 0.90, 0.66),
      color: 0x343b42,
    },
    {
      geo: new THREE.BoxGeometry(0.58, 0.08, 0.56),
      matriz: new THREE.Matrix4().makeTranslation(0, 1.18, 0.66),
      color: 0xf4f6f8,
    },
    // Manubrio y espejo
    {
      geo: new THREE.BoxGeometry(0.72, 0.06, 0.08),
      matriz: new THREE.Matrix4().makeTranslation(0, 1.04, -0.48),
      color: 0x363d45,
    },
    // Casco integral moderno con visera oscura
    {
      geo: new THREE.SphereGeometry(0.175, 12, 10),
      matriz: new THREE.Matrix4().makeTranslation(0, 1.56, -0.05),
      color: 0x1d2229,
    },
    {
      geo: new THREE.BoxGeometry(0.24, 0.10, 0.12),
      matriz: new THREE.Matrix4().makeTranslation(0, 1.55, -0.18),
      color: 0x0d1720,
    }
  );
  for (const sx of [-0.18, 0.18]) {
    det.push({
      geo: new THREE.CapsuleGeometry(0.072, 0.36, 5, 8),
      matriz: new THREE.Matrix4().makeTranslation(sx, 0.72, 0.04),
      color: 0x24364a,
    });
  }
  const detalle = fusionarPartes(det, true);

  const luz = [
    {
      geo: new THREE.BoxGeometry(0.18, 0.14, 0.10),
      matriz: new THREE.Matrix4().makeTranslation(0, 0.94, -0.60),
      color: 0xf4f8ff,
    },
    {
      geo: new THREE.BoxGeometry(0.22, 0.09, 0.08),
      matriz: new THREE.Matrix4().makeTranslation(0, 0.80, 0.84),
      color: 0xff2824,
    },
  ];
  const luces = fusionarPartes(luz, true);

  return { carroceria, detalle, luces };
}

/**
 * Modelo 4: Furgón / Buseta urbana moderna de reparto y transporte local.
 */
function crearGeometriaFurgon() {
  const s = new THREE.Shape();
  s.moveTo(-2.62, 0.30);
  s.lineTo(2.58, 0.32);
  s.lineTo(2.64, 2.24);
  s.quadraticCurveTo(2.56, 2.38, 2.34, 2.38);
  s.lineTo(-1.58, 2.38);
  s.quadraticCurveTo(-2.08, 2.32, -2.38, 1.52);
  s.quadraticCurveTo(-2.68, 1.18, -2.66, 0.56);
  s.closePath();

  const carroceria = fusionarPartes([{ geo: extruirPerfilAuto(s, 1.96, 0.09) }], false);

  const det = [
    // Parabrisas panorámico oscuro adelantado sobre el frente inclinado
    {
      geo: new THREE.BoxGeometry(1.92, 0.78, 0.24),
      matriz: new THREE.Matrix4()
        .makeTranslation(0, 1.78, -2.30)
        .multiply(new THREE.Matrix4().makeRotationX(0.36)),
      color: 0x152534,
    },
    // Ventanas laterales panorámicas (sobresalen del ancho biselado 2.14 m)
    {
      geo: new THREE.BoxGeometry(2.19, 0.64, 3.68),
      matriz: new THREE.Matrix4().makeTranslation(0, 1.76, -0.02),
      color: 0x182a3b,
    },
    // Ventana trasera oscura
    {
      geo: new THREE.BoxGeometry(1.64, 0.64, 0.12),
      matriz: new THREE.Matrix4().makeTranslation(0, 1.76, 2.65),
      color: 0x152534,
    },
    // Moldura protectora lateral oscura y parales de ventana
    {
      geo: new THREE.BoxGeometry(2.19, 0.14, 4.42),
      matriz: new THREE.Matrix4().makeTranslation(0, 0.78, 0.04),
      color: 0x262c34,
    },
    // Unidad de aire acondicionado sobre el techo
    {
      geo: new THREE.BoxGeometry(1.18, 0.22, 1.54),
      matriz: new THREE.Matrix4().makeTranslation(0, 2.48, 0.35),
      color: 0xdce2e6,
    },
    // Parrilla delantera y defensa
    {
      geo: new THREE.BoxGeometry(1.80, 0.44, 0.14),
      matriz: new THREE.Matrix4().makeTranslation(0, 0.72, -2.66),
      color: 0x1f242a,
    },
    {
      geo: new THREE.BoxGeometry(0.40, 0.16, 0.06),
      matriz: new THREE.Matrix4().makeTranslation(0, 0.44, -2.72),
      color: 0xf2be28,
    },
    {
      geo: new THREE.BoxGeometry(0.40, 0.16, 0.06),
      matriz: new THREE.Matrix4().makeTranslation(0, 0.56, 2.68),
      color: 0xf2be28,
    },
  ];
  // Espejos retrovisores laterales altos de buseta/furgón
  for (const sx of [-1.15, 1.15]) {
    det.push({
      geo: new THREE.BoxGeometry(0.14, 0.28, 0.12),
      matriz: new THREE.Matrix4().makeTranslation(sx, 1.54, -2.14),
      color: 0x1e2329,
    });
  }
  agregarRuedasHD(det, 1.02, -1.66, 1.58, 0.39, 0.26, false);
  const detalle = fusionarPartes(det, true);

  const luz = [];
  for (const sx of [-0.74, 0.74]) {
    luz.push({
      geo: new THREE.BoxGeometry(0.34, 0.18, 0.10),
      matriz: new THREE.Matrix4().makeTranslation(sx, 0.84, -2.65),
      color: 0xf4f8ff,
    });
    luz.push({
      geo: new THREE.BoxGeometry(0.24, 0.44, 0.10),
      matriz: new THREE.Matrix4().makeTranslation(sx * 1.12, 0.96, 2.64),
      color: 0xff2824,
    });
  }
  const luces = fusionarPartes(luz, true);

  return { carroceria, detalle, luces };
}

/**
 * Buseta urbana: carrocería larga, ventanas corridas y letrero de ruta.
 * Frente y faros en -Z, igual que el resto de la flota.
 */
function crearGeometriaBus() {
  const carroceria = fusionarPartes(
    [
      {
        geo: new THREE.BoxGeometry(2.28, 1.55, 7.4),
        matriz: new THREE.Matrix4().makeTranslation(0, 1.18, 0.05),
      },
      {
        geo: new THREE.BoxGeometry(2.22, 0.42, 7.15),
        matriz: new THREE.Matrix4().makeTranslation(0, 2.12, 0.02),
      },
    ],
    false
  );
  const det = [
    {
      geo: new THREE.BoxGeometry(2.32, 0.72, 5.6),
      matriz: new THREE.Matrix4().makeTranslation(0, 1.78, 0.15),
      color: 0x152434,
    },
    {
      geo: new THREE.BoxGeometry(2.05, 0.78, 0.12),
      matriz: new THREE.Matrix4().makeTranslation(0, 1.72, -3.62),
      color: 0x10202c,
    },
    {
      geo: new THREE.BoxGeometry(1.7, 0.28, 0.08),
      matriz: new THREE.Matrix4().makeTranslation(0, 2.28, -3.55),
      color: 0xf0c14a,
    },
    {
      geo: new THREE.BoxGeometry(2.1, 0.55, 0.1),
      matriz: new THREE.Matrix4().makeTranslation(0, 1.55, 3.72),
      color: 0x15202a,
    },
  ];
  agregarRuedasHD(det, 1.02, -2.35, 2.15, 0.42, 0.28, false);
  const detalle = fusionarPartes(det, true);
  const luz = [];
  for (const sx of [-0.78, 0.78]) {
    luz.push({
      geo: new THREE.BoxGeometry(0.36, 0.16, 0.1),
      matriz: new THREE.Matrix4().makeTranslation(sx, 0.78, -3.68),
      color: 0xf4f8ff,
    });
    luz.push({
      geo: new THREE.BoxGeometry(0.28, 0.22, 0.1),
      matriz: new THREE.Matrix4().makeTranslation(sx, 0.92, 3.74),
      color: 0xff2824,
    });
  }
  return { carroceria, detalle, luces: fusionarPartes(luz, true) };
}

export function crearGeometriaVehiculoProcedural(perfil) {
  if (perfil === 'moto') return crearGeometriaMotoDelivery();
  if (perfil === 'bus') return crearGeometriaBus();
  if (perfil === 'furgon') return crearGeometriaFurgon();
  if (perfil === 'camioneta') return crearGeometriaCamioneta();
  if (perfil === 'deportivo') return crearGeometriaDeportivo();
  return crearGeometriaSedan();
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

    this.matPintura = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.27,
      metalness: 0.48,
      clearcoat: 0.92,
      clearcoatRoughness: 0.08,
      envMap,
      envMapIntensity: 1.18,
    });
    this.matTraficoGLB = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.27,
      metalness: 0.48,
      clearcoat: 0.92,
      clearcoatRoughness: 0.08,
      envMap,
      envMapIntensity: 1.18,
    });
    this._uNocheTrafico = { value: 0 };
    this.matTraficoGLB.customProgramCacheKey = () => 'casanare_trafico_glb_v1';
    this.matTraficoGLB.onBeforeCompile = (shader) => {
      shader.uniforms.uNocheTrafico = this._uNocheTrafico;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float aMascara;\nvarying float vMascara;\nvarying vec3 vPintura;')
        .replace('#include <color_vertex>', `#include <color_vertex>
          vMascara = aMascara;
          #ifdef USE_INSTANCING_COLOR
            vPintura = instanceColor;
            vColor = vec3(1.0);
          #else
            vPintura = vec3(1.0);
          #endif`);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uNocheTrafico;\nvarying float vMascara;\nvarying vec3 vPintura;')
        .replace('#include <map_fragment>', `#include <map_fragment>
          if (vMascara > 0.5 && vMascara < 1.5) {
            float brillo = clamp(dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11)) * 2.4, 0.72, 1.15);
            diffuseColor.rgb = vPintura * brillo;
          }`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          if (vMascara > 1.5) totalEmissiveRadiance += vec3(0.94, 0.97, 1.0) * (0.18 + uNocheTrafico * 2.4);`);
    };
    this.matDetalle = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      roughness: 0.38,
      metalness: 0.2,
      envMap,
      envMapIntensity: 0.85,
    });
    this.matLuces = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      vertexColors: true,
      toneMapped: false,
    });
    this._uFrenoTrafico = { value: 0 };
    this.matLuces.customProgramCacheKey = () => 'casanare_luces_proc_v1';
    this.matLuces.onBeforeCompile = (shader) => {
      shader.uniforms.uNocheProc = this._uNocheTrafico;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float aFreno;\nvarying float vFreno;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFreno = aFreno;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uNocheProc;\nvarying float vFreno;')
        .replace('#include <color_fragment>', `#include <color_fragment>
          float esFreno = step(diffuseColor.g, 0.42) * step(0.55, diffuseColor.r);
          float rojo = mix(0.86 + uNocheProc * 0.36, 1.72, vFreno);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(rojo, rojo * 0.018, rojo * 0.012), esFreno);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.96, 0.985, 1.0) * (0.9 + uNocheProc * 0.7), 1.0 - esFreno);`);
    };

    this.modelos = [
      crearGeometriaSedan(),
      crearGeometriaCamioneta(),
      crearGeometriaDeportivo(),
      crearGeometriaMotoDelivery(),
      crearGeometriaFurgon(),
      crearGeometriaBus(),
      crearGeometriaBus(),
      crearGeometriaFurgon(),
      crearGeometriaFurgon(),
      crearGeometriaFurgon(),
      crearGeometriaCamioneta(),
      crearGeometriaCamioneta(),
    ];

    // Sombra de contacto bajo cada vehículo para que ninguno parezca flotar
    const geoSombra = new THREE.PlaneGeometry(1, 1);
    geoSombra.rotateX(-Math.PI / 2);
    const lienzoSombra = document.createElement('canvas');
    lienzoSombra.width = 64;
    lienzoSombra.height = 64;
    const ctxSombra = lienzoSombra.getContext('2d');
    const gradSombra = ctxSombra.createRadialGradient(32, 32, 4, 32, 32, 30);
    gradSombra.addColorStop(0, 'rgba(0,0,0,0.88)');
    gradSombra.addColorStop(0.48, 'rgba(0,0,0,0.46)');
    gradSombra.addColorStop(1, 'rgba(0,0,0,0)');
    ctxSombra.fillStyle = gradSombra;
    ctxSombra.fillRect(0, 0, 64, 64);
    const texSombra = new THREE.CanvasTexture(lienzoSombra);
    this.matSombra = new THREE.MeshBasicMaterial({ map: texSombra, color: 0x000000, transparent: true, opacity: 0.96, depthWrite: false });
    this.mallaSombra = new THREE.InstancedMesh(geoSombra, this.matSombra, this.capacidadMax * 5);
    this.mallaSombra.frustumCulled = false;
    this.mallaSombra.renderOrder = 3;
    this.mallaSombra.count = 0;
    this.grupo.add(this.mallaSombra);

    this.mallas = this.modelos.map((m) => {
      const iPint = new THREE.InstancedMesh(m.carroceria, this.matPintura, this.capacidadMax);
      const iDet = new THREE.InstancedMesh(m.detalle, this.matDetalle, this.capacidadMax);
      m.luces.setAttribute('aFreno', new THREE.InstancedBufferAttribute(new Float32Array(this.capacidadMax), 1));
      const iLuz = new THREE.InstancedMesh(m.luces, this.matLuces, this.capacidadMax);
      iPint.frustumCulled = false;
      iDet.frustumCulled = false;
      iLuz.frustumCulled = false;
      iPint.castShadow = Boolean(calidad.sombras);
      iPint.receiveShadow = Boolean(calidad.sombras);
      iPint.count = 0;
      iDet.count = 0;
      iLuz.count = 0;
      _cTmp.setHex(0xffffff);
      for (let k = 0; k < this.capacidadMax; k++) {
        iPint.setColorAt(k, _cTmp);
      }
      if (iPint.instanceColor) iPint.instanceColor.needsUpdate = true;
      this.grupo.add(iPint, iDet, iLuz);
      return {
        iPint,
        iDet,
        iLuz,
        iGlb: null,
        usaGLB: false,
        colores: new Uint32Array(this.capacidadMax),
      };
    });

    this._dispuesto = false;
    this._cargarFlotaGLB();

    this.carriles = [];
    this.salidasNodo = new Map();
    this.vehiculos = [];
    this._versionRed = -1;
    this._centroRedCx = null;
    this._centroRedCz = null;
    this._cooldownRed = 0;
    this._semilla = 1337;
    this._cuadroTrafico = 0;
  }

  _mallaFlota(geo) {
    if (!geo.attributes.aFreno) {
      geo.setAttribute('aFreno', new THREE.InstancedBufferAttribute(new Float32Array(this.capacidadMax), 1));
    }
    const malla = new THREE.InstancedMesh(geo, this.matFlota, this.capacidadMax);
    malla.frustumCulled = false;
    malla.castShadow = Boolean(this.calidad.sombras);
    malla.receiveShadow = Boolean(this.calidad.sombras);
    malla.count = 0;
    _cTmp.setHex(0xffffff);
    for (let k = 0; k < this.capacidadMax; k++) malla.setColorAt(k, _cTmp);
    if (malla.instanceColor) malla.instanceColor.needsUpdate = true;
    this.grupo.add(malla);
    return malla;
  }

  _cargarFlotaGLB() {
    // Tráfico con GLB horneado de un material. Nunca se instancia la camioneta héroe de 41k tris.
    this.matFlota = crearMaterialFlota(this.envMap || null);
    const mapa = [
      [0, 'sedan'],
      [1, 'pickup'],
      [2, 'coupe'],
      [3, 'moto'],
      [4, 'furgon'],
      [5, 'bus'],
      [6, 'buseta'],
      [7, 'camion'],
      [8, 'caja'],
      [9, 'cisterna'],
      [10, 'plataformaBaja'],
      [11, 'plataformaAlta'],
    ];
    for (const [idx, clave] of mapa) {
      Promise.all([cargarNivelFlota(clave, 'cerca'), cargarNivelFlota(clave, 'lejos')])
        .then(([cerca, lejos]) => {
          if (this._dispuesto) return;
          const batch = this.mallas[idx];
          if (!batch || batch.lod) return;
          batch.lod = { cerca: this._mallaFlota(cerca), lejos: this._mallaFlota(lejos) };
          batch.usaGLB = true;
          batch.iPint.visible = batch.iDet.visible = batch.iLuz.visible = false;
        })
        .catch(() => {
          // Si el GLB no carga, queda la malla procedural de respaldo.
        });
    }
  }

  _rand() {
    this._semilla = (this._semilla * 1664525 + 1013904223) >>> 0;
    return this._semilla / 4294967296;
  }

  establecerEntorno(envMap) {
    if (this.matFlota) {
      this.matFlota.envMap = envMap;
      this.matFlota.needsUpdate = true;
    }
    this.matPintura.envMap = envMap;
    this.matTraficoGLB.envMap = envMap;
    this.matDetalle.envMap = envMap;
    this.matPintura.needsUpdate = true;
    this.matTraficoGLB.needsUpdate = true;
    this.matDetalle.needsUpdate = true;
    for (const batch of this.mallas) {
      for (const p of batch.partes || []) {
        if (p.mat.isMeshStandardMaterial || p.mat.isMeshPhysicalMaterial) {
          p.mat.envMap = envMap;
          p.mat.needsUpdate = true;
        }
      }
    }
  }

  establecerLuces(nivelNoche) {
    const n = Math.min(1, nivelNoche || 0);
    // Luces siempre nítidas de día y brillantes de noche
    const brillo = 0.92 + n * 0.45;
    this.matLuces.color.setRGB(brillo, brillo, brillo);
    this._uNocheTrafico.value = n;
    if (this.matFlota?.userData?.uNoche) this.matFlota.userData.uNoche.value = n;
    for (const batch of this.mallas) {
      for (const p of batch.partes || []) {
        if (p.mat.userData.freno) {
          const rojo = 0.86 + n * 0.36;
          p.mat.color.setRGB(rojo, rojo * 0.018, rojo * 0.012);
        } else if (p.mat.userData.faro) {
          const blanco = 0.84 + n * 0.52;
          p.mat.color.setRGB(blanco, blanco * 0.995, blanco * 1.03);
        }
      }
    }
  }

  cambiarCalidad(nuevaCalidad) {
    this.calidad = nuevaCalidad;
    this.objetivoActivos = nuevaCalidad.maxVehiculos ?? 36;
    for (const m of this.mallas) {
      m.iPint.castShadow = Boolean(nuevaCalidad.sombras);
      m.iPint.receiveShadow = Boolean(nuevaCalidad.sombras);
      for (const p of m.partes || []) {
        p.malla.castShadow = Boolean(nuevaCalidad.sombras);
        p.malla.receiveShadow = Boolean(nuevaCalidad.sombras);
      }
      if (m.lod) {
        m.lod.cerca.castShadow = Boolean(nuevaCalidad.sombras);
        m.lod.lejos.castShadow = Boolean(nuevaCalidad.sombras);
      }
      if (m.iGlb) {
        m.iGlb.castShadow = Boolean(nuevaCalidad.sombras);
        m.iGlb.receiveShadow = Boolean(nuevaCalidad.sombras);
      }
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
    this._cooldownRed = 0;
    this._carrilesCercanos = null;
    for (const m of this.mallas) {
      m.iPint.count = 0;
      m.iDet.count = 0;
      m.iLuz.count = 0;
      if (m.iGlb) m.iGlb.count = 0;
      for (const p of m.partes || []) p.malla.count = 0;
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
    this._cuposBus = 0;

    const celdas = [];
    for (let dx = -2; dx <= 2; dx++) {
      for (let dz = -2; dz <= 2; dz++) {
        const celda = this.mundo.celdas.get(`${cx + dx}_${cz + dz}`);
        if (celda) celdas.push(celda);
      }
    }
    const segmentos = construirSegmentosViales(celdas, this.mundo.proyeccion.celda, (t) => Boolean(VEL_VIA[t]));
    const porClave = new Map();
    for (const s of segmentos) {
      const off = OFFSET_CARRIL[s.tipo] || 1.45;
      const velBase = VEL_VIA[s.tipo];
      const { ax, az, bx, bz, na, nb, largo } = s;
      const ux = (bx - ax) / largo;
      const uz = (bz - az) / largo;
      const rx = -uz * off;
      const rz = ux * off;
      const ancho = ANCHO_VIA_3D[s.tipo] || 6.2;
      const cIda = {
        id: this.carriles.length, nodoIni: na, nodoFin: nb,
        x0: ax + rx, z0: az + rz, x1: bx + rx, z1: bz + rz,
        ux, uz, largo, velMax: velBase, ancho, tipo: s.tipo,
      };
      const cVuelta = {
        id: this.carriles.length + 1, nodoIni: nb, nodoFin: na,
        x0: bx - rx, z0: bz - rz, x1: ax - rx, z1: az - rz,
        ux: -ux, uz: -uz, largo, velMax: velBase, ancho, tipo: s.tipo,
      };
      for (const c of [cIda, cVuelta]) {
        this.carriles.push(c);
        porClave.set(`${c.nodoIni}>${c.nodoFin}`, c);
        let sal = this.salidasNodo.get(c.nodoIni);
        if (!sal) this.salidasNodo.set(c.nodoIni, (sal = []));
        sal.push(c);
      }
    }
    // Reasignar vehículos a los carriles equivalentes de la red nueva
    for (const v of this.vehiculos) {
      const nuevo = porClave.get(`${v.carril.nodoIni}>${v.carril.nodoFin}`);
      if (nuevo) v.carril = nuevo;
    }
    this._carrilesCercanos = null;
  }

  _elegirSiguienteCarril(actual) {
    const salidas = this.salidasNodo.get(actual.nodoFin);
    if (!salidas || salidas.length === 0) return null;
    if (salidas.length === 1) return salidas[0];

    const pool = this._pool || (this._pool = []);
    pool.length = 0;
    for (let i = 0; i < salidas.length; i++) {
      if (salidas[i].nodoFin !== actual.nodoIni) pool.push(salidas[i]);
    }
    if (pool.length === 0) return salidas[0];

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

    if (!this._carrilesCercanos || Math.hypot(focoX - this._cxCerc, focoZ - this._czCerc) > 40) {
      this._cxCerc = focoX;
      this._czCerc = focoZ;
      this._carrilesCercanos = this.carriles.filter((c) => {
        if (c.largo < 7) return false;
        const mx = (c.x0 + c.x1) * 0.5 - focoX;
        const mz = (c.z0 + c.z1) * 0.5 - focoZ;
        const lim = 300 + c.largo * 0.5;
        return mx * mx + mz * mz < lim * lim;
      });
    }
    const candidatos = this._carrilesCercanos;
    if (candidatos.length === 0) return null;

    const buses = this.vehiculos.reduce((n, v) => n + (v.tipo === 5 || v.tipo === 6 ? 1 : 0), 0);
    const faltaBus = buses === 0 && (this.calidad.maxBuses ?? 3) > 0;
    const viasBus = faltaBus
      ? candidatos.filter((c) => c.tipo === 'primaria' || c.tipo === 'secundaria')
      : null;

    // Primero intenta una vía de buseta. Si esa vía no deja un hueco libre,
    // el resto de la flota sigue saliendo por cualquier carril cercano.
    const elegido = this._intentarVehiculoEnCarriles(viasBus && viasBus.length ? viasBus : candidatos, focoX, focoZ, inicial, buses);
    if (elegido || !viasBus || viasBus.length === 0) return elegido;
    return this._intentarVehiculoEnCarriles(candidatos, focoX, focoZ, inicial, buses);
  }

  _intentarVehiculoEnCarriles(candidatos, focoX, focoZ, inicial, buses) {
    const minD2 = inicial ? 14 * 14 : 44 * 44;
    const maxD2 = 260 * 260;
    for (let intento = 0; intento < 18; intento++) {
      const carril = candidatos[Math.floor(this._rand() * candidatos.length)];
      if (carril.largo < 7) continue;
      const s = 1.5 + this._rand() * Math.max(1, carril.largo - 3.0);
      const x = carril.x0 + carril.ux * s;
      const z = carril.z0 + carril.uz * s;
      const d2 = (x - focoX) ** 2 + (z - focoZ) ** 2;
      if (d2 < minD2 || d2 > maxD2) continue;

      let ocupado = false;
      for (let j = 0; j < this.vehiculos.length; j++) {
        const o = this.vehiculos[j];
        if ((o.x - x) ** 2 + (o.z - z) ** 2 < 9.0 * 9.0) {
          ocupado = true;
          break;
        }
      }
      if (ocupado) continue;
      if (this.mundo.puntoDentroDeEdificio(x, z, 0.9)) continue;

      // Distribución realista GTA VI + Casanare: sedanes, 4×4, deportivos, motos delivery, furgones
      const rTipo = this._rand();
      let tipo = 0;
      let paleta = COLORES_SEDAN;
      let radio = 1.6;
      if (rTipo < 0.30) {
        tipo = 0; paleta = COLORES_SEDAN; radio = 1.62;
      } else if (rTipo < 0.54) {
        tipo = 1; paleta = COLORES_CAMIONETA; radio = 1.92;
      } else if (rTipo < 0.72) {
        tipo = 2; paleta = COLORES_DEPORTIVO; radio = 1.72;
      } else if (rTipo < 0.90) {
        tipo = 3; paleta = COLORES_DELIVERY; radio = 0.92;
      } else {
        tipo = 4; paleta = COLORES_FURGON; radio = 2.05;
      }

      const viaBus = carril.tipo === 'primaria' || carril.tipo === 'secundaria';
      if (viaBus && buses < (this.calidad.maxBuses ?? 3) && (buses === 0 || this._rand() < 0.34)) {
        tipo = this._rand() < 0.45 ? 6 : 5;
        paleta = COLORES_BUS;
        radio = tipo === 6 ? 2.35 : 2.85;
      } else if (viaBus && this._rand() < (this.calidad.esMovil ? 0.08 : 0.16)) {
        const carga = this._rand();
        tipo = carga < 0.28 ? 7 : carga < 0.5 ? 8 : carga < 0.68 ? 9 : carga < 0.84 ? 10 : 11;
        paleta = COLORES_CAMIONETA;
        radio = tipo >= 10 ? 2.3 : 2.6;
      }

      const color = paleta[Math.floor(this._rand() * paleta.length)];
      const yaw = Math.atan2(-carril.ux, -carril.uz);
      const y = this.mundo.alturaTerreno(x, z);
      const boostTipo = tipo === 2 ? 1.18 : tipo === 3 ? 1.08 : tipo >= 5 ? 0.76 : tipo === 4 ? 0.86 : 1.0;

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
        vel: carril.velMax * boostTipo * (0.76 + this._rand() * 0.22),
        factorVel: boostTipo * (0.86 + this._rand() * 0.24),
        radio,
      };
    }
    return null;
  }

  _describirVehiculo(v) {
    if (v.tipo === 0 && v.color === 0xf2be22) {
      return { nombre: 'Taxi Llanero', perfil: 'auto', velMax: 21.0, esTaxi: true };
    }
    if (v.tipo === 0) {
      return { nombre: 'Sedán Urbano', perfil: 'auto', velMax: 21.0, esTaxi: false };
    }
    if (v.tipo === 1) {
      return { nombre: 'Camioneta 4×4', perfil: 'camioneta', velMax: 20.5, esTaxi: false };
    }
    if (v.tipo === 2) {
      return { nombre: 'Coupé GT', perfil: 'deportivo', velMax: 26.5, esTaxi: false };
    }
    if (v.tipo === 3) {
      return { nombre: 'Moto Express', perfil: 'moto', velMax: 23.0, esTaxi: false };
    }
    if (v.tipo === 5) return { nombre: 'Bus Urbano', perfil: 'bus', velMax: 15.5, esTaxi: false };
    if (v.tipo === 6) return { nombre: 'Buseta Urbana', perfil: 'bus', velMax: 16.5, esTaxi: false };
    if (v.tipo === 7) return { nombre: 'Camión', perfil: 'furgon', velMax: 15.0, esTaxi: false };
    if (v.tipo === 8) return { nombre: 'Camión de Caja', perfil: 'furgon', velMax: 15.5, esTaxi: false };
    if (v.tipo === 9) return { nombre: 'Carrotanque', perfil: 'furgon', velMax: 14.5, esTaxi: false };
    if (v.tipo === 10) return { nombre: 'Plataforma Baja', perfil: 'camioneta', velMax: 16.0, esTaxi: false };
    if (v.tipo === 11) return { nombre: 'Plataforma Alta', perfil: 'camioneta', velMax: 15.5, esTaxi: false };
    return { nombre: 'Furgón Urbano', perfil: 'furgon', velMax: 18.0, esTaxi: false };
  }

  buscarVehiculoCercano(x, z, radioMax = 7.5) {
    let mejor = null;
    let mejorD2 = radioMax * radioMax;
    let mejorIdx = -1;
    for (let i = 0; i < this.vehiculos.length; i++) {
      const v = this.vehiculos[i];
      const d2 = (v.x - x) ** 2 + (v.z - z) ** 2;
      if (d2 < mejorD2) {
        mejorD2 = d2;
        mejor = v;
        mejorIdx = i;
      }
    }
    if (!mejor) return null;
    const desc = this._describirVehiculo(mejor);
    return {
      indice: mejorIdx,
      distancia: Math.sqrt(mejorD2),
      tipo: mejor.tipo,
      color: mejor.color,
      x: mejor.x,
      y: mejor.y,
      z: mejor.z,
      yaw: mejor.yaw,
      ...desc,
    };
  }

  extraerVehiculoCercano(x, z, radioMax = 7.5) {
    const info = this.buscarVehiculoCercano(x, z, radioMax);
    if (!info || info.indice < 0) return null;
    this.vehiculos.splice(info.indice, 1);
    return info;
  }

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
      this._cooldownRed = 1.0;
    }

    if (this.carriles.length === 0) {
      this.vehiculos.length = 0;
      for (const m of this.mallas) {
        m.iPint.count = 0;
        m.iDet.count = 0;
        m.iLuz.count = 0;
        if (m.iGlb) m.iGlb.count = 0;
        for (const p of m.partes || []) p.malla.count = 0;
        if (m.lod) {
          m.lod.cerca.count = 0;
          m.lod.lejos.count = 0;
        }
      }
      return;
    }

    let creados = 0;
    const inicial = this.vehiculos.length < Math.min(10, this.objetivoActivos);
    while (this.vehiculos.length < this.objetivoActivos && creados < (inicial ? 14 : 3)) {
      const nv = this._crearVehiculoEnRed(focoX, focoZ, inicial);
      if (!nv) break;
      this.vehiculos.push(nv);
      creados++;
    }

    // Si la flota se llenó antes de encontrar una vía de buseta, se libera un cupo
    // para que el siguiente cuadro pueda colocar al menos una.
    const topeBuses = this.calidad.maxBuses ?? 3;
    if (
      topeBuses > 0 &&
      this.vehiculos.length >= this.objetivoActivos &&
      this.vehiculos.every((v) => v.tipo !== 5 && v.tipo !== 6) &&
      this.carriles.some((c) => c.tipo === 'primaria' || c.tipo === 'secundaria') &&
      (this._cuposBus || 0) < 6
    ) {
      this.vehiculos.pop();
      this._cuposBus = (this._cuposBus || 0) + 1;
    }

    const maxDespawn2 = 305 * 305;

    for (let i = this.vehiculos.length - 1; i >= 0; i--) {
      const v = this.vehiculos[i];
      const dFoco2 = (v.x - focoX) ** 2 + (v.z - focoZ) ** 2;
      if (dFoco2 > maxDespawn2) {
        this.vehiculos.splice(i, 1);
        continue;
      }

      const frente = frenteVehiculo(v.yaw);
      const fx = frente.x;
      const fz = frente.z;
      let velDeseada = v.carril.velMax * v.factorVel;

      const restante = v.carril.largo - v.s;
      if (restante < 6.5 && v.carril.largo > 12) {
        velDeseada *= 0.68 + (restante / 6.5) * 0.32;
      }

      // Respetar semáforos reales en las intersecciones (rojo detiene, amarillo frena si va despacio)
      if (v._luzSem === undefined || (i + this._cuadroTrafico) % 4 === 0) {
        v._luzSem = this.mundo.estadoSemaforoEn(v.x, v.z, fx, fz);
      }
      const luzSem = v._luzSem;
      if (luzSem === 'rojo' || (luzSem === 'amarillo' && v.vel < 8.5)) {
        velDeseada = 0;
      }

      for (let j = 0; j < this.vehiculos.length; j++) {
        if (i === j) continue;
        const o = this.vehiculos[j];
        const dx = o.x - v.x;
        const dz = o.z - v.z;
        const d2 = dx * dx + dz * dz;
        if (d2 > 14 * 14) continue;
        const avance = dx * fx + dz * fz;
        if (avance <= 0.5) continue;
        const lat = Math.abs(-dx * fz + dz * fx);
        if (lat < 2.05) {
          if (avance < 6.0) {
            velDeseada = 0;
            break;
          }
          velDeseada = Math.min(velDeseada, o.vel * ((avance - 5.5) / 8.0));
        }
      }

      if (jugador && velDeseada > 0) {
        const dxJ = jugador.x - v.x;
        const dzJ = jugador.z - v.z;
        const dJ2 = dxJ * dxJ + dzJ * dzJ;
        if (dJ2 < 15 * 15) {
          const avJ = dxJ * fx + dzJ * fz;
          const latJ = Math.abs(-dxJ * fz + dzJ * fx);
          if (avJ > 0.4 && latJ < 2.85) {
            if (avJ < 6.4) {
              if (v.vel > 3.2 && typeof this.onBocinaTrafico === 'function') {
                this.onBocinaTrafico();
              }
              velDeseada = 0;
            } else {
              velDeseada = Math.min(velDeseada, velDeseada * ((avJ - 6.0) / 8.5));
            }
          }
        }
      }

      const tasa = velDeseada < v.vel ? 7.5 : 3.4;
      v.frenando = velDeseada < v.vel - 0.12 || (velDeseada === 0 && v.vel < 2.4);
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

      // Planimetría exacta sobre la calzada renderizada (refresco escalonado cada 3 cuadros por vehículo)
      if (v._yObj === undefined || ((i + this._cuadroTrafico) % 4 === 0 && v.vel > 0.05)) {
        const yCentro = this.mundo.alturaSuperficie(v.x, v.z, false);
        const frenteAdel = frenteVehiculo(v.yaw);
        const yAdel = this.mundo.alturaSuperficie(v.x + frenteAdel.x * 1.65, v.z + frenteAdel.z * 1.65, false);
        v._yObj = yCentro;
        v._pitchObj = Math.atan2(yAdel - yCentro, 1.65);
        if (v._yInit !== true) {
          v.y = yCentro;
          v.pitch = v._pitchObj;
          v._yInit = true;
        }
      }
      v.y = THREE.MathUtils.lerp(v.y, v._yObj, Math.min(1, dt * 16));
      v.pitch = THREE.MathUtils.lerp(v.pitch, v._pitchObj, Math.min(1, dt * 10));
    }
    this._cuadroTrafico = (this._cuadroTrafico || 0) + 1;
    for (const batch of this.mallas) {
      batch._nCerca = 0;
      batch._nLejos = 0;
    }

    const nModelos = this.mallas.length;
    const conteos = this._conteos || (this._conteos = new Int32Array(nModelos));
    conteos.fill(0);
    const lodCerca = distanciaLodCerca(Boolean(this.calidad.esMovil));
    const lodCerca2 = lodCerca * lodCerca;
    _esc.set(1, 1, 1);

    for (let i = 0; i < this.vehiculos.length; i++) {
      const v = this.vehiculos[i];
      const idxM = v.tipo;
      const batch = this.mallas[idxM];
      if (batch.lod) {
        const d2 = (v.x - focoX) ** 2 + (v.z - focoZ) ** 2;
        const cerca = v.tipo === 3 ? d2 <= 60 * 60 : d2 <= lodCerca2;
        const malla = cerca ? batch.lod.cerca : batch.lod.lejos;
        const slot = cerca ? (batch._nCerca || 0) : (batch._nLejos || 0);
        if (slot >= this.capacidadMax) continue;
        if (cerca) batch._nCerca = slot + 1;
        else batch._nLejos = slot + 1;
        _pos.set(v.x, v.y, v.z);
        _euler.set(v.pitch, v.yaw, 0);
        _quat.setFromEuler(_euler);
        _mat4.compose(_pos, _quat, _esc);
        malla.setMatrixAt(slot, _mat4);
        const frenos = malla.geometry.attributes.aFreno;
        if (frenos) {
          frenos.setX(slot, v.frenando ? 1 : 0);
          frenos.needsUpdate = true;
        }
        _cTmp.setHex(v.color);
        malla.setColorAt(slot, _cTmp);
        if (malla.instanceColor) malla.instanceColor.needsUpdate = true;
        continue;
      }
      const slot = conteos[idxM];
      if (slot >= this.capacidadMax) continue;
      conteos[idxM]++;

      _pos.set(v.x, v.y, v.z);
      _euler.set(v.pitch, v.yaw, 0);
      _quat.setFromEuler(_euler);
      _mat4.compose(_pos, _quat, _esc);

      if (batch.usaGLB && batch.partes) {
        for (const p of batch.partes) {
          p.malla.setMatrixAt(slot, _mat4);
          const frenos = p.malla.geometry.attributes.aFreno;
          if (frenos) {
            frenos.setX(slot, v.frenando ? 1 : 0);
            frenos.needsUpdate = true;
          }
        }
        if (batch.colores[slot] !== v.color) {
          batch.colores[slot] = v.color;
          _cTmp.setHex(v.color);
          for (const p of batch.partes) {
            if (!p.pintura) continue;
            p.malla.setColorAt(slot, _cTmp);
            p.malla.instanceColor.needsUpdate = true;
          }
        }
      } else {
        batch.iPint.setMatrixAt(slot, _mat4);
        batch.iDet.setMatrixAt(slot, _mat4);
        batch.iLuz.setMatrixAt(slot, _mat4);
        const frenosProc = batch.iLuz.geometry.attributes.aFreno;
        if (frenosProc) {
          frenosProc.setX(slot, v.frenando ? 1 : 0);
          frenosProc.needsUpdate = true;
        }
        if (batch.colores[slot] !== v.color) {
          batch.colores[slot] = v.color;
          _cTmp.setHex(v.color);
          batch.iPint.setColorAt(slot, _cTmp);
          if (batch.iPint.instanceColor) batch.iPint.instanceColor.needsUpdate = true;
        }
      }
    }

    let nSombra = 0;
    for (let i = 0; i < this.vehiculos.length && nSombra < this.capacidadMax * 5; i++) {
      const v = this.vehiculos[i];
      const largo = v.tipo === 3 ? 1.1 : v.tipo === 5 ? 5.4 : v.tipo === 6 ? 4.1 : v.tipo >= 7 ? 4.4 : v.tipo === 4 ? 2.7 : 2.25;
      const ancho = v.tipo === 3 ? 0.5 : v.tipo >= 5 ? 1.2 : 1.0;
      _pos.set(v.x, v.y + 0.028, v.z);
      _euler.set(0, v.yaw, 0);
      _quat.setFromEuler(_euler);
      _esc.set(ancho * 2.15, 1, largo * 2.2);
      _mat4.compose(_pos, _quat, _esc);
      this.mallaSombra.setMatrixAt(nSombra++, _mat4);
    }
    this.mallaSombra.count = nSombra;
    this.mallaSombra.visible = nSombra > 0;
    if (nSombra > 0) this.mallaSombra.instanceMatrix.needsUpdate = true;

    for (let m = 0; m < nModelos; m++) {
      const batch = this.mallas[m];
      const c = conteos[m];
      if (batch.lod) {
        batch.lod.cerca.count = batch._nCerca || 0;
        batch.lod.lejos.count = batch._nLejos || 0;
        batch.lod.cerca.visible = batch.lod.cerca.count > 0;
        batch.lod.lejos.visible = batch.lod.lejos.count > 0;
        if (batch.lod.cerca.count) batch.lod.cerca.instanceMatrix.needsUpdate = true;
        if (batch.lod.lejos.count) batch.lod.lejos.instanceMatrix.needsUpdate = true;
        batch.iPint.visible = batch.iDet.visible = batch.iLuz.visible = false;
      } else if (batch.usaGLB && batch.partes) {
        for (const p of batch.partes) {
          p.malla.count = c;
          p.malla.visible = c > 0;
          if (c > 0) p.malla.instanceMatrix.needsUpdate = true;
        }
      } else {
        batch.iPint.visible = batch.iDet.visible = batch.iLuz.visible = c > 0;
        batch.iPint.count = c;
        batch.iDet.count = c;
        batch.iLuz.count = c;
        if (c > 0) {
          batch.iPint.instanceMatrix.needsUpdate = true;
          batch.iDet.instanceMatrix.needsUpdate = true;
          batch.iLuz.instanceMatrix.needsUpdate = true;
        }
      }
    }
  }

  disponer() {
    this._dispuesto = true;
    this.reiniciar();
    for (const mod of this.modelos) {
      mod.carroceria.dispose();
      mod.detalle.dispose();
      mod.luces.dispose();
    }
    for (const m of this.mallas) {
      m.iPint.dispose();
      m.iDet.dispose();
      m.iLuz.dispose();
      if (m.iGlb) m.iGlb.dispose();
      for (const p of m.partes || []) p.malla.dispose();
      if (m.lod) {
        m.lod.cerca.dispose();
        m.lod.lejos.dispose();
      }
    }
    this.matPintura.dispose();
    this.matTraficoGLB.dispose();
    this.matDetalle.dispose();
    this.matLuces.dispose();
    if (this.matFlota) this.matFlota.dispose();
    this.escena.remove(this.grupo);
  }
}
