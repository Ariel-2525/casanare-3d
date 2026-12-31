import * as THREE from 'three';
import { ANCHO_VIA_3D } from './mallas.js';
import { frenteVehiculo } from './conduccion.js';
import { FLOTA_POR_TIPO, FLOTA_PRINCIPAL, FlotaInstanciada } from './flota.js';
import { construirSegmentosViales } from './redVial.js';
import { cajaDeTipoTrafico, resolverOBB2D } from './colisiones.js';
import { sentidoUnicoIntercambiador } from './intercambiador.js';
import { ESPEC_POLICIA, SistemaKitsPolicia } from './policia.js';

// Paletas automotrices tropicales y urbanas inspiradas en GTA VI / Casanare
const COLORES_SEDAN = [
  0xeef1f4, // blanco perlado
  0xf2be22, // taxi amarillo colombiano
  0x9aa6b2, // plata metálico
  0xc62a34, // rojo cereza
  0x22548a, // azul océano
  0x363d46, // gris grafito
  0xc9a86a, // arena dorada
  0x1e6652, // verde esmeralda
];

const COLORES_CAMIONETA = [
  0xe6e9ed, // blanco llanero
  0x8c98a4, // plata titanio
  0x303740, // antracita
  0x8f262c, // vino metálico
  0xc8b89d, // champaña
  0x1f3f60, // azul profundo
];

const COLORES_DEPORTIVO = [
  0xff5d6c, // coral Vice
  0x1fd0c8, // turquesa tropical
  0xf7c52b, // amarillo solar
  0x2fbf5a, // verde lima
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
  0x2e8b57,
  0xe07a1f,
  0x2f6fad,
  0xc23b32,
  0xf0c14a,
];

const COLORES_FURGON = [
  0xe8ebee, // blanco reparto
  0xb8322c, // rojo comercial
  0xf2c94c, // amarillo transporte
  0x2c6e8f, // azul logístico
  0x3f8f6a, // verde reparto
];

const COLORES_CARGA = [0xc0392b, 0x2c6e8f, 0xe0a020, 0x2f7d4f, 0xdfe3e7, 0xe06a1b];

// Medio largo y medio ancho de la sombra de contacto por tipo.
const HUELLA = [
  [2.25, 1.0], [2.6, 1.05], [2.25, 1.0], [1.1, 0.5], [2.7, 1.1], [5.6, 1.3], [3.6, 1.15],
  [3.9, 1.25], [3.9, 1.25], [4.4, 1.25], [3.9, 1.25], [3.9, 1.25], [2.6, 1.05], [2.4, 1.05],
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
    }
  );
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

    this.capacidadMax = 80;
    this.objetivoActivos = calidad.maxVehiculos ?? 36;

    this.envMap = envMap;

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
    this.mallaSombra = new THREE.InstancedMesh(geoSombra, this.matSombra, this.capacidadMax);
    this.mallaSombra.frustumCulled = false;
    this.mallaSombra.renderOrder = 3;
    this.mallaSombra.count = 0;
    this.grupo.add(this.mallaSombra);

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
    this.estacionados = null;
    this._ultimoTiempoBocina = 0;
    this.kitsPolicia = new SistemaKitsPolicia(this.grupo);
    this._tiempoPolicia = 0;
  }

  _cargarFlotaGLB() {
    // Tráfico y estacionados comparten un lote instanciado por arquetipo y nivel de detalle.
    this.flota = new FlotaInstanciada(this.grupo, this.calidad, this.envMap || null, this.capacidadMax + 56);
    this.promesaBase = this.flota.precargar(FLOTA_PRINCIPAL);
  }

  /** Arquetipos poco frecuentes para descargar en segundo plano. */
  tareasFondo() {
    return FLOTA_POR_TIPO.filter((k) => !FLOTA_PRINCIPAL.includes(k)).map((k) => () => this.flota.precargar([k]));
  }

  /** Llena la calle alrededor del punto de aparición antes de mostrar el mapa. */
  poblarInicial(focoX, focoZ, cantidad) {
    if (!this.mundo.manifest || this.mundo.celdas.size === 0) return 0;
    this._reconstruirRed(focoX, focoZ);
    this._cooldownRed = 1.0;
    const meta = Math.min(cantidad, this.objetivoActivos);
    let fallos = 0;
    while (this.vehiculos.length < meta && fallos < 8) {
      const v = this._crearVehiculoEnRed(focoX, focoZ, true);
      if (v) this.vehiculos.push(v);
      else fallos++;
    }
    this.actualizar(0.016, focoX, focoZ, null);
    return this.vehiculos.length;
  }

  _rand() {
    this._semilla = (this._semilla * 1664525 + 1013904223) >>> 0;
    return this._semilla / 4294967296;
  }

  establecerEntorno(envMap) {
    this.envMap = envMap;
    this.flota.establecerEntorno(envMap);
  }

  establecerLuces(nivelNoche) {
    this.flota.establecerLuces(Math.min(1, nivelNoche || 0));
  }

  cambiarCalidad(nuevaCalidad) {
    this.calidad = nuevaCalidad;
    this.objetivoActivos = Math.min(this.capacidadMax, nuevaCalidad.maxVehiculos ?? 36);
    this.flota.cambiarCalidad(nuevaCalidad);
    if (this.vehiculos.length > this.objetivoActivos) {
      this.vehiculos.length = this.objetivoActivos;
    }
  }

  reiniciar() {
    this.vehiculos.length = 0;
    this.flota.iniciar();
    this.flota.finalizar();
    this.mallaSombra.count = 0;
    this.mallaSombra.visible = false;
    this.carriles.length = 0;
    this.salidasNodo.clear();
    this._versionRed = -1;
    this._centroRedCx = null;
    this._centroRedCz = null;
    this._cooldownRed = 0;
    this._carrilesCercanos = null;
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
    const ciudadId = this.mundo.manifest?.id;
    for (const s of segmentos) {
      const off = OFFSET_CARRIL[s.tipo] || 1.45;
      const velBase = VEL_VIA[s.tipo];
      let { ax, az, bx, bz, na, nb, largo } = s;
      const sentido = sentidoUnicoIntercambiador(ciudadId, ax, az, bx, bz);
      if (sentido < 0) {
        [ax, bx] = [bx, ax];
        [az, bz] = [bz, az];
        [na, nb] = [nb, na];
      }
      const ux = (bx - ax) / largo;
      const uz = (bz - az) / largo;
      const rx = -uz * off;
      const rz = ux * off;
      const ancho = ANCHO_VIA_3D[s.tipo] || 6.2;
      const carrilesTramo = sentido !== 0
        ? [
            {
              id: this.carriles.length, nodoIni: na, nodoFin: nb,
              x0: ax + rx, z0: az + rz, x1: bx + rx, z1: bz + rz,
              ux, uz, largo, velMax: velBase, ancho, tipo: s.tipo,
            },
            {
              id: this.carriles.length + 1, nodoIni: na, nodoFin: nb,
              x0: ax - rx, z0: az - rz, x1: bx - rx, z1: bz - rz,
              ux, uz, largo, velMax: velBase, ancho, tipo: s.tipo,
            },
          ]
        : [
            {
              id: this.carriles.length, nodoIni: na, nodoFin: nb,
              x0: ax + rx, z0: az + rz, x1: bx + rx, z1: bz + rz,
              ux, uz, largo, velMax: velBase, ancho, tipo: s.tipo,
            },
            {
              id: this.carriles.length + 1, nodoIni: nb, nodoFin: na,
              x0: bx - rx, z0: bz - rz, x1: ax - rx, z1: az - rz,
              ux: -ux, uz: -uz, largo, velMax: velBase, ancho, tipo: s.tipo,
            },
          ];
      const paso = this.mundo.pasoElevado?.((ax + bx) / 2, (az + bz) / 2);
      if (paso) {
        const viaPaso = paso.viaDe(ax, az, bx, bz);
        for (const c of carrilesTramo) {
          c.paso = paso;
          c.via = viaPaso;
        }
      }
      for (const c of carrilesTramo) {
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
    const poolSuave = [];
    for (let i = 0; i < salidas.length; i++) {
      const s = salidas[i];
      if (s.nodoFin === actual.nodoIni) continue;
      pool.push(s);
      const dot = actual.ux * s.ux + actual.uz * s.uz;
      // Evitar giros en horquilla (>110°) hacia ramales opuestos en bifurcaciones en Y
      if (dot > -0.35) poolSuave.push(s);
    }
    const candidatos = poolSuave.length > 0 ? poolSuave : pool;
    if (candidatos.length === 0) return salidas[0];

    let mejorRecto = null;
    let mejorDot = -2;
    for (let i = 0; i < candidatos.length; i++) {
      const dot = actual.ux * candidatos[i].ux + actual.uz * candidatos[i].uz;
      if (dot > mejorDot) {
        mejorDot = dot;
        mejorRecto = candidatos[i];
      }
    }
    if (mejorRecto && mejorDot > 0.72 && this._rand() < 0.72) {
      return mejorRecto;
    }
    return candidatos[Math.floor(this._rand() * candidatos.length)];
  }

  _crearVehiculoEnRed(focoX, focoZ, inicial = false, camDir = null) {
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
    const elegido = this._intentarVehiculoEnCarriles(viasBus && viasBus.length ? viasBus : candidatos, focoX, focoZ, inicial, buses, camDir);
    if (elegido || !viasBus || viasBus.length === 0) return elegido;
    return this._intentarVehiculoEnCarriles(candidatos, focoX, focoZ, inicial, buses, camDir);
  }

  _intentarVehiculoEnCarriles(candidatos, focoX, focoZ, inicial, buses, camDir = null) {
    const minD2 = inicial ? 15 * 15 : 75 * 75;
    const minFrente2 = 125 * 125;
    const maxD2 = inicial && this.vehiculos.length < 12 ? 120 * 120 : 260 * 260;
    for (let intento = 0; intento < 22; intento++) {
      const carril = candidatos[Math.floor(this._rand() * candidatos.length)];
      if (carril.largo < 7) continue;
      const s = 1.5 + this._rand() * Math.max(1, carril.largo - 3.0);
      const x = carril.x0 + carril.ux * s;
      const z = carril.z0 + carril.uz * s;
      const dxF = x - focoX;
      const dzF = z - focoZ;
      const d2 = dxF * dxF + dzF * dzF;
      if (d2 < minD2 || d2 > maxD2) continue;
      // En juego vivo nunca crear vehículos dentro del campo frontal cercano de la cámara
      if (!inicial && camDir && d2 < minFrente2) {
        const inv = 1 / (Math.sqrt(d2) || 1);
        if (dxF * inv * camDir.x + dzF * inv * camDir.z > 0.22) continue;
      }

      let ocupado = false;
      for (let j = 0; j < this.vehiculos.length; j++) {
        const o = this.vehiculos[j];
        if ((o.x - x) ** 2 + (o.z - z) ** 2 < 13.5 * 13.5) {
          ocupado = true;
          break;
        }
      }
      if (ocupado) continue;
      if (this.mundo.puntoDentroDeEdificio(x, z, 0.9)) continue;

      // Distribución urbana de Casanare: sedanes, 4×4, SUV, coupés, motos de domicilio y furgones.
      const rTipo = this._rand();
      let tipo = 0;
      let paleta = COLORES_SEDAN;
      let radio = 1.62;
      if (rTipo < 0.24) {
        tipo = 0; paleta = COLORES_SEDAN; radio = 1.62;
      } else if (rTipo < 0.38) {
        tipo = 1; paleta = COLORES_CAMIONETA; radio = 1.92;
      } else if (rTipo < 0.46) {
        tipo = 12; paleta = COLORES_CAMIONETA; radio = 1.92;
      } else if (rTipo < 0.58) {
        tipo = 13; paleta = COLORES_CAMIONETA; radio = 1.85;
      } else if (rTipo < 0.64) {
        tipo = 2; paleta = COLORES_DEPORTIVO; radio = 1.72;
      } else if (rTipo < 0.88) {
        tipo = 3; paleta = COLORES_DELIVERY; radio = 0.92;
      } else {
        tipo = 4; paleta = COLORES_FURGON; radio = 2.05;
      }

      const motos = this.vehiculos.reduce((n, v) => n + (v.tipo === 3 ? 1 : 0), 0);
      if (motos === 0 && this.flota.estaLista('moto')) {
        tipo = 3; paleta = COLORES_DELIVERY; radio = 0.92;
      }

      const viaBus = carril.tipo === 'primaria' || carril.tipo === 'secundaria';
      const viaCarga = viaBus || carril.tipo === 'terciaria';
      const carga = this.vehiculos.reduce((n, v) => n + (v.tipo >= 7 && v.tipo <= 11 ? 1 : 0), 0);
      if (viaBus && buses < (this.calidad.maxBuses ?? 3) && (buses === 0 || this._rand() < 0.34)) {
        tipo = this._rand() < 0.5 ? 6 : 5;
        paleta = COLORES_BUS;
        radio = tipo === 6 ? 2.35 : 2.85;
      } else if (viaCarga && carga < this.flota.presupuesto.carga && this._rand() < (carga === 0 ? 0.5 : 0.18)) {
        // Rota entre los arquetipos de carga para que no se repitan.
        this._turnoCarga = ((this._turnoCarga ?? Math.floor(this._rand() * 5)) + 1) % 5;
        tipo = 7 + this._turnoCarga;
        paleta = COLORES_CARGA;
        radio = 2.6;
      }

      if (!this.flota.estaLista(FLOTA_POR_TIPO[tipo])) {
        // Mientras el arquetipo llega en segundo plano se usa uno ya preparado.
        if (tipo === 5 && this.flota.estaLista('buseta')) {
          tipo = 6; radio = 2.35;
        } else if (tipo >= 7 && tipo <= 11) {
          tipo = 4; paleta = COLORES_FURGON; radio = 2.05;
        } else if (tipo === 12) {
          tipo = 1;
        }
      }
      if (motos === 0 && this.flota.estaLista('moto')) {
        tipo = 3; paleta = COLORES_DELIVERY; radio = 0.92;
      }

      let color = paleta[Math.floor(this._rand() * paleta.length)];
      let policia = null;
      const policias = this.vehiculos.reduce((n, v) => n + (v.policia ? 1 : 0), 0);
      if (policias < 3 || this._rand() < 0.15) {
        const rPol = this._rand();
        let clavePol = 'patrulla';
        if (rPol < 0.46) clavePol = 'patrulla';
        else if (rPol < 0.72) clavePol = 'moto_policia';
        else if (rPol < 0.88) clavePol = 'swat';
        else if (viaBus && this.flota.estaLista('bus')) clavePol = 'bus_policia';

        const esp = ESPEC_POLICIA[clavePol];
        if (esp && this.flota.estaLista(esp.flota)) {
          policia = clavePol;
          tipo = esp.tipo;
          color = esp.color;
          radio = clavePol === 'bus_policia' ? 2.85 : clavePol === 'moto_policia' ? 0.92 : clavePol === 'swat' ? 2.05 : 1.92;
        }
      }
      const yaw = Math.atan2(-carril.ux, -carril.uz);

      // Comprobar que no aparezca encima de un vehículo estacionado
      if (this.estacionados?.autos?.length) {
        const [hxN, hzN] = cajaDeTipoTrafico(tipo);
        let chocaEst = false;
        for (let k = 0; k < this.estacionados.autos.length; k++) {
          const e = this.estacionados.autos[k];
          if ((e.x - x) ** 2 + (e.z - z) ** 2 > 144) continue;
          const [hxE, hzE] = e.caja || [0.95, 2.25];
          if (resolverOBB2D(x, z, hxN + 0.25, hzN + 0.35, yaw, e.x, e.z, hxE, hzE, e.yaw)) {
            chocaEst = true;
            break;
          }
        }
        if (chocaEst) continue;
      }

      const y = this.cotaCarril(carril, x, z);
      const boostTipo = policia ? 1.12 : tipo === 2 ? 1.18 : tipo === 3 ? 1.08 : tipo >= 5 && tipo <= 11 ? 0.76 : tipo === 4 ? 0.86 : 1.0;

      return {
        tipo,
        color,
        policia,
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
        _pausaChoque: 0,
      };
    }
    return null;
  }

  cotaCarril(carril, x, z) {
    const paso = carril.paso || this.mundo.pasoElevado?.(x, z);
    if (!paso) return this.mundo.alturaSuperficie(x, z, false);
    return paso.nivelCarril(x, z, this.mundo._alturaSuelo(x, z, false), carril.via);
  }

  _describirVehiculo(v) {
    const flota = FLOTA_POR_TIPO[v.tipo] || 'sedan';
    if (v.tipo === 0 && v.color === 0xf2be22) {
      return { nombre: 'Taxi Llanero', perfil: 'auto', velMax: 21.0, esTaxi: true, flota };
    }
    if (v.tipo === 0) {
      return { nombre: 'Sedán Urbano', perfil: 'auto', velMax: 21.0, esTaxi: false, flota };
    }
    if (v.tipo === 1) {
      return { nombre: 'Camioneta 4×4', perfil: 'camioneta', velMax: 20.5, esTaxi: false, flota };
    }
    if (v.tipo === 2) {
      return { nombre: 'Coupé GT', perfil: 'deportivo', velMax: 26.5, esTaxi: false, flota };
    }
    if (v.tipo === 3) {
      return { nombre: 'Moto Express', perfil: 'moto', velMax: 23.0, esTaxi: false, flota };
    }
    if (v.tipo === 5) return { nombre: 'Bus Urbano', perfil: 'bus', velMax: 15.5, esTaxi: false, flota };
    if (v.tipo === 6) return { nombre: 'Buseta Urbana', perfil: 'bus', velMax: 16.5, esTaxi: false, flota };
    if (v.tipo === 7) return { nombre: 'Camión', perfil: 'furgon', velMax: 15.0, esTaxi: false, flota };
    if (v.tipo === 8) return { nombre: 'Camión de Caja', perfil: 'furgon', velMax: 15.5, esTaxi: false, flota };
    if (v.tipo === 9) return { nombre: 'Carrotanque', perfil: 'furgon', velMax: 14.5, esTaxi: false, flota };
    if (v.tipo === 10) return { nombre: 'Plataforma Baja', perfil: 'camioneta', velMax: 16.0, esTaxi: false, flota };
    if (v.tipo === 11) return { nombre: 'Plataforma Alta', perfil: 'camioneta', velMax: 15.5, esTaxi: false, flota };
    if (v.tipo === 12) return { nombre: 'Pickup de Carga', perfil: 'camioneta', velMax: 19.5, esTaxi: false, flota };
    if (v.tipo === 13) return { nombre: 'SUV Urbana', perfil: 'camioneta', velMax: 21.0, esTaxi: false, flota };
    return { nombre: 'Furgón Urbano', perfil: 'furgon', velMax: 18.0, esTaxi: false, flota };
  }

  buscarVehiculoCercano(x, z, radioMax = 7.5, y = null) {
    let mejor = null;
    let mejorD2 = radioMax * radioMax;
    let mejorIdx = -1;
    const capas = y !== null && Boolean(this.mundo.pasoElevado?.(x, z));
    for (let i = 0; i < this.vehiculos.length; i++) {
      const v = this.vehiculos[i];
      if (capas && Math.abs(v.y - y) > 3) continue;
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
      pitch: mejor.pitch || 0,
      flota: desc.flota || FLOTA_POR_TIPO[mejor.tipo] || 'sedan',
      ...desc,
    };
  }

  extraerVehiculoCercano(x, z, radioMax = 7.5, y = null) {
    const info = this.buscarVehiculoCercano(x, z, radioMax, y);
    if (!info || info.indice < 0) return null;
    this.vehiculos.splice(info.indice, 1);
    return info;
  }

  _sonarBocinaSuave() {
    if (typeof this.onBocinaTrafico !== 'function') return;
    const ahora = performance.now();
    if (ahora - this._ultimoTiempoBocina < 1600) return;
    this._ultimoTiempoBocina = ahora;
    this.onBocinaTrafico();
  }

  resolverColisionJugador(x, z, radioJugador = 0.85, y = null, yawJugador = null, cajaJugador = null) {
    let rx = x;
    let rz = z;
    let choco = false;
    let nx = 0;
    let nz = 0;
    const usarOBB = Array.isArray(cajaJugador) && yawJugador !== null && yawJugador !== undefined;
    const capas = y !== null && Boolean(this.mundo.pasoElevado?.(x, z));

    for (let paso = 0; paso < 2; paso++) {
      let impactoPaso = false;
      for (let i = 0; i < this.vehiculos.length; i++) {
        const v = this.vehiculos[i];
        if (capas && Math.abs(v.y - y) > 3) continue;
        const dx = rx - v.x;
        const dz = rz - v.z;
        if (dx * dx + dz * dz > 196) continue;
        const [hxV, hzV] = cajaDeTipoTrafico(v.tipo);
        const col = usarOBB
          ? resolverOBB2D(rx, rz, cajaJugador[0], cajaJugador[1], yawJugador, v.x, v.z, hxV, hzV, v.yaw)
          : resolverOBB2D(rx, rz, radioJugador, radioJugador, v.yaw, v.x, v.z, hxV, hzV, v.yaw);
        if (col) {
          const empuje = col.pen + 0.03;
          rx += col.nx * empuje;
          rz += col.nz * empuje;
          nx = col.nx;
          nz = col.nz;
          choco = true;
          impactoPaso = true;
          // El vehículo golpeado frena de inmediato y suena bocina en lugar de atravesar al jugador
          if (v.vel > 1.8) this._sonarBocinaSuave();
          v.vel = Math.min(v.vel, 0.2);
          v.frenando = true;
          v._pausaChoque = Math.max(v._pausaChoque || 0, 0.95);
        }
      }
      if (!impactoPaso) break;
    }
    return { x: rx, z: rz, choco, nx, nz };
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
      this.mallaSombra.count = 0;
      this.mallaSombra.visible = false;
      this.flota.iniciar();
      this.alDibujarFlota?.(this.flota, focoX, focoZ);
      this.flota.finalizar();
      return;
    }

    let creados = 0;
    const camDir = jugador && jugador.camUx !== undefined ? { x: jugador.camUx, z: jugador.camUz } : null;
    while (this.vehiculos.length < this.objetivoActivos && creados < 2) {
      const nv = this._crearVehiculoEnRed(focoX, focoZ, false, camDir);
      if (!nv) break;
      this.vehiculos.push(nv);
      creados++;
    }

    if (
      this.objetivoActivos >= 8 &&
      this.vehiculos.length >= this.objetivoActivos &&
      this.vehiculos.every((v) => v.tipo !== 3) &&
      this.flota.estaLista('moto') &&
      (this._cuposMoto || 0) < 6
    ) {
      this.vehiculos.pop();
      this._cuposMoto = (this._cuposMoto || 0) + 1;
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
    const estacionados = this.estacionados?.autos || null;

    for (let i = this.vehiculos.length - 1; i >= 0; i--) {
      const v = this.vehiculos[i];
      const dFoco2 = (v.x - focoX) ** 2 + (v.z - focoZ) ** 2;
      if (dFoco2 > maxDespawn2) {
        this.vehiculos.splice(i, 1);
        continue;
      }

      const [hxV, hzV] = cajaDeTipoTrafico(v.tipo);
      const frente = frenteVehiculo(v.yaw);
      const fx = frente.x;
      const fz = frente.z;
      let velDeseada = v.carril.velMax * v.factorVel;

      if (v._pausaChoque > 0) {
        v._pausaChoque = Math.max(0, v._pausaChoque - dt);
        velDeseada = 0;
      }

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

      // Seguimiento de atasco fuera de semáforo en rojo para destrabar cruces congestionados
      if (v.vel < 0.45 && luzSem !== 'rojo' && !(v._pausaChoque > 0)) {
        v._tiempoAtascado = (v._tiempoAtascado || 0) + dt;
      } else if (v.vel > 1.0 || luzSem === 'rojo') {
        v._tiempoAtascado = 0;
      }
      const rompiendoAtasco = (v._tiempoAtascado || 0) > 2.2;

      if (velDeseada > 0) {
        for (let j = 0; j < this.vehiculos.length; j++) {
          if (i === j) continue;
          const o = this.vehiculos[j];
          const dx = o.x - v.x;
          const dz = o.z - v.z;
          const d2 = dx * dx + dz * dz;
          if (d2 > 22 * 22) continue;
          if ((v.carril.paso || o.carril.paso) && Math.abs(o.y - v.y) > 3) continue;
          const avance = dx * fx + dz * fz;
          if (avance <= 0.15) continue;
          const lat = Math.abs(-dx * fz + dz * fx);

          const [hxO, hzO] = cajaDeTipoTrafico(o.tipo);
          const fo = frenteVehiculo(o.yaw);
          const alin = fx * fo.x + fz * fo.z;
          const avO = -(dx * fo.x + dz * fo.z);

          if (alin > 0.45) {
            // Mismo carril o empalme en Y: solo ceder si `v` va claramente detrás de `o` (evita bloqueo mutuo lado a lado)
            const esDetras = avance > avO + 0.25 || (Math.abs(avance - avO) <= 0.25 && j < i);
            if (!esDetras) continue;
            const latMax = hxV + hxO + 0.36;
            const distParada = hzV + hzO + 1.65;
            if (lat < latMax) {
              if (avance < distParada) {
                velDeseada = 0;
                break;
              }
              if (avance < distParada + 8.0) {
                velDeseada = Math.min(velDeseada, Math.max(0, o.vel * ((avance - distParada) / 8.0)));
              }
            }
          } else if (alin > -0.65) {
            // Cruce / intersección perpendicular: ceder al vehículo que ya ocupa o cruza primero
            const extAdel = Math.abs(fo.x * fx + fo.z * fz) * hzO + Math.abs(-fo.z * fx + fo.x * fz) * hxO;
            const extLat = Math.abs(-fo.x * fz + fo.z * fx) * hzO + Math.abs(fo.z * fz + fo.x * fx) * hxO;
            const distCruce = hzV + extAdel + 1.9;
            if (avance < distCruce + 3.0 && lat < hxV + extLat + 0.65) {
              const oEnCamino = avance < hzV + extAdel + 0.65 && lat < hxV + extLat + 0.15;
              const oTienePrioridad =
                oEnCamino ||
                (!rompiendoAtasco && (o.vel > 0.5 || avO < avance - 0.45 || (Math.abs(avO - avance) <= 0.45 && j < i)));
              if (oTienePrioridad) {
                if (avance < distCruce) {
                  velDeseada = 0;
                  break;
                }
                velDeseada = Math.min(velDeseada, velDeseada * ((avance - distCruce) / 3.0));
              }
            }
          }
        }
      }

      // Evitar atravesar vehículos estacionados solo si invaden de verdad el carril activo
      if (estacionados && velDeseada > 0) {
        for (let k = 0; k < estacionados.length; k++) {
          const e = estacionados[k];
          const dx = e.x - v.x;
          const dz = e.z - v.z;
          if (dx * dx + dz * dz > 12 * 12) continue;
          const avance = dx * fx + dz * fz;
          if (avance <= 0.25 || avance > hzV + 4.0) continue;
          const lat = Math.abs(-dx * fz + dz * fx);
          const [hxE, hzE] = e.caja || [0.95, 2.25];
          if (lat < hxV + hxE - 0.18 && avance < hzV + hzE + 1.1) {
            velDeseada = 0;
            break;
          }
        }
      }

      if (jugador && velDeseada > 0) {
        const dxJ = jugador.x - v.x;
        const dzJ = jugador.z - v.z;
        const dJ2 = dxJ * dxJ + dzJ * dzJ;
        if (dJ2 < 18 * 18 && !(v.carril.paso && Math.abs(jugador.y - v.y) > 3)) {
          const avJ = dxJ * fx + dzJ * fz;
          const latJ = Math.abs(-dxJ * fz + dzJ * fx);
          const [hxJ, hzJ] = jugador.caja || [0.85, 0.85];
          const rDiagJ = Math.hypot(hxJ, hzJ);
          const distParadaJ = hzV + rDiagJ + 2.1;
          if (avJ > 0.2 && latJ < hxV + rDiagJ + 0.55) {
            if (avJ < distParadaJ) {
              if (v.vel > 3.2) this._sonarBocinaSuave();
              velDeseada = 0;
            } else if (avJ < distParadaJ + 8.5) {
              velDeseada = Math.min(velDeseada, velDeseada * ((avJ - distParadaJ) / 8.5));
            }
          }
        }
      }

      // Si un vehículo sigue bloqueado demasiado tiempo lejos de un semáforo en rojo, ceder avance suave
      if (velDeseada === 0 && (v._tiempoAtascado || 0) > 4.2 && luzSem !== 'rojo') {
        velDeseada = Math.min(2.6, v.carril.velMax * 0.35);
      }

      const tasa = velDeseada < v.vel ? 8.5 : 3.4;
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

      // Planimetría exacta sobre la calzada renderizada en cada cuadro para evitar saltos en pendientes
      if (v._yObj === undefined || v.vel > 0.05) {
        const yCentro = this.cotaCarril(v.carril, v.x, v.z);
        const frenteAdel = frenteVehiculo(v.yaw);
        const yAdel = this.cotaCarril(v.carril, v.x + frenteAdel.x * 1.65, v.z + frenteAdel.z * 1.65);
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

    // Pase sólido de no penetración OBB entre vehículos del tráfico y contra el vehículo del jugador
    for (let i = 0; i < this.vehiculos.length; i++) {
      const v = this.vehiculos[i];
      const [hxV, hzV] = cajaDeTipoTrafico(v.tipo);
      const fV = frenteVehiculo(v.yaw);
      for (let j = i + 1; j < this.vehiculos.length; j++) {
        const o = this.vehiculos[j];
        const dx = o.x - v.x;
        const dz = o.z - v.z;
        if (dx * dx + dz * dz > 196) continue;
        if ((v.carril.paso || o.carril.paso) && Math.abs(o.y - v.y) > 3) continue;
        const [hxO, hzO] = cajaDeTipoTrafico(o.tipo);
        const col = resolverOBB2D(v.x, v.z, hxV, hzV, v.yaw, o.x, o.z, hxO, hzO, o.yaw);
        if (!col) continue;
        const empuje = col.pen + 0.04;
        const fO = frenteVehiculo(o.yaw);
        const vDetras = dx * fV.x + dz * fV.z > 0.35;
        const oDetras = -(dx * fO.x + dz * fO.z) > 0.35;
        if (vDetras && !oDetras) {
          v.x += col.nx * empuje;
          v.z += col.nz * empuje;
          v.s = Math.max(0, v.s - empuje);
          if ((v._tiempoAtascado || 0) <= 2.2) {
            v.vel = 0;
            v.frenando = true;
          }
        } else if (oDetras && !vDetras) {
          o.x -= col.nx * empuje;
          o.z -= col.nz * empuje;
          o.s = Math.max(0, o.s - empuje);
          if ((o._tiempoAtascado || 0) <= 2.2) {
            o.vel = 0;
            o.frenando = true;
          }
        } else {
          // Roce lateral en empalme: separar sin frenar a ambos a la vez para mantener el flujo
          v.x += col.nx * empuje * 0.5;
          v.z += col.nz * empuje * 0.5;
          o.x -= col.nx * empuje * 0.5;
          o.z -= col.nz * empuje * 0.5;
          if (v.vel < o.vel - 0.2 && (v._tiempoAtascado || 0) <= 2.2) {
            v.vel = Math.min(v.vel, 0.6);
            v.frenando = true;
          } else if ((o._tiempoAtascado || 0) <= 2.2) {
            o.vel = Math.min(o.vel, 0.6);
            o.frenando = true;
          }
        }
      }

      if (jugador && Array.isArray(jugador.caja) && !(v.carril.paso && Math.abs(jugador.y - v.y) > 3)) {
        const dxJ = v.x - jugador.x;
        const dzJ = v.z - jugador.z;
        if (dxJ * dxJ + dzJ * dzJ < 196) {
          const colJ = resolverOBB2D(v.x, v.z, hxV, hzV, v.yaw, jugador.x, jugador.z, jugador.caja[0], jugador.caja[1], jugador.yaw);
          if (colJ) {
            const empuje = colJ.pen + 0.04;
            v.x += colJ.nx * empuje;
            v.z += colJ.nz * empuje;
            v.s = Math.max(0, v.s - empuje);
            v.vel = 0;
            v.frenando = true;
            v._pausaChoque = Math.max(v._pausaChoque || 0, 0.7);
          }
        }
      }
    }

    this._cuadroTrafico = (this._cuadroTrafico || 0) + 1;
    this._tiempoPolicia += dt;
    const flota = this.flota;
    flota.iniciar();
    this.kitsPolicia.iniciar();
    let nSombra = 0;
    const limSombra2 = Math.min(flota.presupuesto.lejos, 120) ** 2;
    const limPol2 = flota.presupuesto.cerca ** 2;
    for (const v of this.vehiculos) {
      _esc.set(1, 1, 1);
      _pos.set(v.x, v.y, v.z);
      _euler.set(v.pitch, v.yaw, 0);
      _quat.setFromEuler(_euler);
      _mat4.compose(_pos, _quat, _esc);
      const d2 = (v.x - focoX) ** 2 + (v.z - focoZ) ** 2;
      flota.agregar(FLOTA_POR_TIPO[v.tipo] || 'sedan', v, _mat4, v.color, d2, v.frenando ? 1 : 0);
      if (v.tipo === 3) {
        const piloto = v._piloto || (v._piloto = {});
        flota.agregar('piloto', piloto, _mat4, v.color, d2);
      }
      if (v.policia && d2 < limPol2) {
        this.kitsPolicia.colocar(v.policia, v.x, v.y, v.z, v.yaw, v.pitch);
      }
      if (d2 < limSombra2 && nSombra < this.capacidadMax) {
        const [largo, ancho] = HUELLA[v.tipo] || HUELLA[0];
        _pos.y += 0.028;
        _esc.set(ancho * 2.15, 1, largo * 2.2);
        _mat4.compose(_pos, _quat, _esc);
        this.mallaSombra.setMatrixAt(nSombra++, _mat4);
      }
    }
    if (this.estacionados) {
      for (const lista of [this.estacionados.autos, this.estacionados.motos]) {
        for (const e of lista || []) {
          if (!e.policia) continue;
          const d2 = (e.x - focoX) ** 2 + (e.z - focoZ) ** 2;
          if (d2 < limPol2) this.kitsPolicia.colocar(e.policia, e.x, e.y || 0, e.z, e.yaw, e.pitch || 0);
        }
      }
    }
    this.kitsPolicia.finalizar(this._tiempoPolicia);
    this.alDibujarFlota?.(flota, focoX, focoZ);
    flota.finalizar();
    this.mallaSombra.count = nSombra;
    this.mallaSombra.visible = nSombra > 0;
    if (nSombra > 0) this.mallaSombra.instanceMatrix.needsUpdate = true;
  }

  disponer() {
    this._dispuesto = true;
    this.reiniciar();
    this.kitsPolicia?.dispose();
    this.flota.disponer();
    this.mallaSombra.geometry.dispose();
    this.matSombra.map?.dispose();
    this.matSombra.dispose();
    this.mallaSombra.dispose();
    this.escena.remove(this.grupo);
  }
}
