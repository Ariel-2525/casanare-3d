import * as THREE from 'three';
import { ANCHO_VIA_3D } from './mallas.js';

// Vestuario elegante y llanero de gala / casual chic (lino, liquiliqui, sastrería tropical)
const COLORES_ELEGANTE = [
  0xf8f3e6, // liquiliqui marfil clásico
  0xefe6d2, // lino crema sabana
  0x1d354f, // azul medianoche sastrería
  0x20473a, // verde esmeralda llanero
  0x7c2939, // vino tinto elegante
  0xd8c3a5, // camel / beige lino
  0xf4f6f9, // blanco puro camisa/guayabera
  0x2c3645, // azul pizarra gala
  0x3b4d3e, // oliva señorial
  0xc86446, // terracota elegante
];

// Ropa deportiva llamativa para personas haciendo running
const COLORES_DEPORTIVO = [
  0x1de6b5, // menta neón
  0xff4f7b, // fucsia running
  0xff7b24, // naranja deportivo
  0x2aa8ff, // azul eléctrico
  0xb9e826, // lima neón
  0xffd22e, // amarillo fosforescente
];

const COLORES_PANTALON = [
  0x1d2b3a, // azul marino vestir
  0x1f362d, // verde bosque llanero
  0x23262c, // negro sastre
  0x6b5842, // caqui elegante
  0x324558, // azul pizarra
  0x8c7b65, // lino arena
];

const TONOS_PIEL = [
  0xe4b48c,
  0xd69d72,
  0xc4875d,
  0xab6f49,
  0x8d5838,
];

const COLORES_CABELLO = [
  0x1a1410,
  0x2c1f17,
  0x463020,
  0x211915,
  0x63462c,
];

const COLORES_MALETA_DELIVERY = [
  0xff5e1a, // naranja domicilios
  0x18b360, // verde express
  0xe62929, // rojo pedidos
  0xf2ba24, // amarillo rápido
];

const COLORES_BOLSA_COMPRA = [
  0xd94878, // rosa boutique
  0x1f8fb8, // azul galería
  0xdfa826, // dorado elegante
  0x1e8f58, // esmeralda mercado
  0xf2ebe0, // papel kraft crema
  0xd45234, // coral tienda
];

const COLORES_MORRAL = [
  0x3d281c, // cuero café
  0x252c35, // negro ejecutivo
  0x543827, // cuero miel
  0x264438, // verde oscuro
];

const _cTmp = new THREE.Color();
const _mat4 = new THREE.Matrix4();
const _pos = new THREE.Vector3();
const _esc = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _quatOsc = new THREE.Quaternion();
const _euler = new THREE.Euler(0, 0, 0, 'YXZ');
const _ejeY = new THREE.Vector3(0, 1, 0);

function fusionarGeos(partes, conColor = false, conUv = false) {
  const pos = [];
  const norm = [];
  const uv = [];
  const col = [];

  for (const item of partes) {
    const base = item.geo.clone();
    if (!base.attributes.normal) base.computeVertexNormals();
    if (item.matriz) base.applyMatrix4(item.matriz);
    const g = base.index ? base.toNonIndexed() : base;
    if (g !== base) base.dispose();
    const p = g.attributes.position;
    const n = g.attributes.normal;
    const u = g.attributes.uv;
    _cTmp.setHex(item.color ?? 0xffffff);
    for (let i = 0; i < p.count; i++) {
      pos.push(p.getX(i), p.getY(i), p.getZ(i));
      norm.push(n.getX(i), n.getY(i), n.getZ(i));
      if (conUv) {
        if (u) {
          uv.push(u.getX(i) * 2.0, u.getY(i) * 2.0);
        } else {
          uv.push(0, 0);
        }
      }
      if (conColor) col.push(_cTmp.r, _cTmp.g, _cTmp.b);
    }
    g.dispose();
  }

  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
  if (conUv) out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  if (conColor) out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  out.computeBoundingSphere();
  return out;
}

function crearGeometriasPeatonHD() {
  // 1. Torso de alta costura / liquiliqui llanero entallado (16 segs, cuello Mao, hombros suaves y faldón)
  const torso = fusionarGeos(
    [
      {
        geo: new THREE.CylinderGeometry(0.190, 0.148, 0.45, 16),
        matriz: new THREE.Matrix4()
          .makeTranslation(0, 1.20, 0)
          .multiply(new THREE.Matrix4().makeScale(1.16, 1, 0.72)),
      },
      {
        geo: new THREE.CylinderGeometry(0.152, 0.178, 0.18, 16),
        matriz: new THREE.Matrix4()
          .makeTranslation(0, 0.90, 0)
          .multiply(new THREE.Matrix4().makeScale(1.16, 1, 0.74)),
      },
      {
        geo: new THREE.CylinderGeometry(0.088, 0.106, 0.082, 14),
        matriz: new THREE.Matrix4().makeTranslation(0, 1.445, 0),
      },
      {
        geo: new THREE.SphereGeometry(0.082, 12, 10),
        matriz: new THREE.Matrix4()
          .makeTranslation(-0.195, 1.38, 0)
          .multiply(new THREE.Matrix4().makeScale(1.0, 0.94, 0.9)),
      },
      {
        geo: new THREE.SphereGeometry(0.082, 12, 10),
        matriz: new THREE.Matrix4()
          .makeTranslation(0.195, 1.38, 0)
          .multiply(new THREE.Matrix4().makeScale(1.0, 0.94, 0.9)),
      },
    ],
    false,
    true
  );

  // 2. Detalles de sastrería llanera elegante (cinturón de cuero, hebilla dorada, botones dorados y pañuelo rabo e' gallo)
  const galaPartes = [
    {
      geo: new THREE.CylinderGeometry(0.160, 0.160, 0.052, 16),
      matriz: new THREE.Matrix4()
        .makeTranslation(0, 0.96, 0)
        .multiply(new THREE.Matrix4().makeScale(1.16, 1, 0.76)),
      color: 0x3b2214,
    },
    {
      geo: new THREE.BoxGeometry(0.072, 0.054, 0.028),
      matriz: new THREE.Matrix4().makeTranslation(0, 0.96, -0.125),
      color: 0xf0c248,
    },
    // Pañuelo elegante de seda rojo rabo e' gallo al cuello
    {
      geo: new THREE.TorusGeometry(0.090, 0.022, 8, 16),
      matriz: new THREE.Matrix4()
        .makeTranslation(0, 1.445, 0)
        .multiply(new THREE.Matrix4().makeRotationX(Math.PI * 0.5)),
      color: 0xd02a24,
    },
    {
      geo: new THREE.ConeGeometry(0.092, 0.19, 10),
      matriz: new THREE.Matrix4()
        .makeTranslation(0, 1.34, -0.126)
        .multiply(new THREE.Matrix4().makeRotationX(Math.PI - 0.16))
        .multiply(new THREE.Matrix4().makeScale(1.12, 1, 0.38)),
      color: 0xd02a24,
    },
  ];
  for (let b = 0; b < 4; b++) {
    galaPartes.push({
      geo: new THREE.SphereGeometry(0.013, 8, 6),
      matriz: new THREE.Matrix4().makeTranslation(0, 1.34 - b * 0.092, -0.138),
      color: 0xf0c248,
    });
  }
  const detalleGala = fusionarGeos(galaPartes, true, false);
  galaPartes.forEach((p) => p.geo.dispose());

  // 3. Cabeza esculpida suave HD (18x14 segs + cuello + nariz + orejas)
  const piel = fusionarGeos(
    [
      {
        geo: new THREE.CylinderGeometry(0.058, 0.068, 0.12, 12),
        matriz: new THREE.Matrix4().makeTranslation(0, 1.46, 0),
      },
      {
        geo: new THREE.SphereGeometry(0.138, 18, 14),
        matriz: new THREE.Matrix4()
          .makeTranslation(0, 1.60, 0)
          .multiply(new THREE.Matrix4().makeScale(0.94, 1.08, 0.98)),
      },
      {
        geo: new THREE.ConeGeometry(0.019, 0.044, 7),
        matriz: new THREE.Matrix4()
          .makeTranslation(0, 1.595, -0.14)
          .multiply(new THREE.Matrix4().makeRotationX(-Math.PI * 0.42)),
      },
      {
        geo: new THREE.SphereGeometry(0.028, 8, 8),
        matriz: new THREE.Matrix4()
          .makeTranslation(-0.132, 1.60, 0)
          .multiply(new THREE.Matrix4().makeScale(0.6, 1.1, 0.8)),
      },
      {
        geo: new THREE.SphereGeometry(0.028, 8, 8),
        matriz: new THREE.Matrix4()
          .makeTranslation(0.132, 1.60, 0)
          .multiply(new THREE.Matrix4().makeScale(0.6, 1.1, 0.8)),
      },
    ],
    false,
    false
  );

  // 4. Cabello suave redondeado (sin bloques cuadrados)
  const cabello = fusionarGeos(
    [
      {
        geo: new THREE.SphereGeometry(0.146, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.58),
        matriz: new THREE.Matrix4()
          .makeTranslation(0, 1.62, 0.014)
          .multiply(new THREE.Matrix4().makeRotationX(0.24)),
      },
      {
        geo: new THREE.SphereGeometry(0.118, 14, 10),
        matriz: new THREE.Matrix4()
          .makeTranslation(0, 1.545, 0.055)
          .multiply(new THREE.Matrix4().makeScale(1.06, 0.84, 0.78)),
      },
    ],
    false,
    false
  );

  // 5. Sombrero llanero pelo e' guama HD (24 segmentos con ala curvada, cinta negra y ribete dorado)
  const ptsSomb = [
    new THREE.Vector2(0.0, 0.155),
    new THREE.Vector2(0.105, 0.168),
    new THREE.Vector2(0.148, 0.132),
    new THREE.Vector2(0.162, 0.018),
    new THREE.Vector2(0.285, 0.0),
    new THREE.Vector2(0.358, 0.026),
    new THREE.Vector2(0.372, 0.044),
  ];
  const lathe = new THREE.LatheGeometry(ptsSomb, 24);
  const posS = lathe.attributes.position;
  for (let i = 0; i < posS.count; i++) {
    const sx = posS.getX(i);
    const sy = posS.getY(i);
    const sz = posS.getZ(i);
    const r = Math.hypot(sx, sz);
    if (r > 0.18) {
      const f = (r - 0.18) / 0.19;
      const cl = (sx * sx) / (r * r + 1e-5);
      posS.setY(i, sy + f * cl * 0.048 - f * (1 - cl) * 0.014);
    }
  }
  lathe.translate(0, 1.685, 0);
  const sombrero = fusionarGeos(
    [
      { geo: lathe, color: 0xeee0ba },
      {
        geo: new THREE.CylinderGeometry(0.160, 0.166, 0.036, 20),
        matriz: new THREE.Matrix4().makeTranslation(0, 1.714, 0),
        color: 0x1a1512,
      },
      {
        geo: new THREE.TorusGeometry(0.164, 0.005, 6, 20),
        matriz: new THREE.Matrix4()
          .makeTranslation(0, 1.698, 0)
          .multiply(new THREE.Matrix4().makeRotationX(Math.PI * 0.5)),
        color: 0xf0c248,
      },
    ],
    true,
    false
  );

  // 6. Gorra / visera deportiva para runners
  const gorra = fusionarGeos(
    [
      {
        geo: new THREE.SphereGeometry(0.148, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52),
        matriz: new THREE.Matrix4().makeTranslation(0, 1.64, 0),
      },
      {
        geo: new THREE.BoxGeometry(0.20, 0.022, 0.14),
        matriz: new THREE.Matrix4()
          .makeTranslation(0, 1.65, -0.15)
          .multiply(new THREE.Matrix4().makeRotationX(0.14)),
      },
    ],
    false,
    false
  );

  // 7. Gafas de sol aviador con marco dorado elegante
  const gafas = fusionarGeos(
    [
      {
        geo: new THREE.BoxGeometry(0.04, 0.01, 0.012),
        matriz: new THREE.Matrix4().makeTranslation(0, 1.62, -0.140),
        color: 0xf0c248,
      },
      {
        geo: new THREE.CylinderGeometry(0.036, 0.032, 0.014, 12),
        matriz: new THREE.Matrix4()
          .makeTranslation(-0.048, 1.615, -0.136)
          .multiply(new THREE.Matrix4().makeRotationX(Math.PI * 0.5)),
        color: 0x0f1924,
      },
      {
        geo: new THREE.CylinderGeometry(0.036, 0.032, 0.014, 12),
        matriz: new THREE.Matrix4()
          .makeTranslation(0.048, 1.615, -0.136)
          .multiply(new THREE.Matrix4().makeRotationX(Math.PI * 0.5)),
        color: 0x0f1924,
      },
    ],
    true,
    false
  );

  // 8. Maleta térmica de repartidor a domicilio / morral de cuero
  const maleta = fusionarGeos(
    [
      {
        geo: new THREE.BoxGeometry(0.38, 0.44, 0.30),
        matriz: new THREE.Matrix4().makeTranslation(0, 1.24, 0.27),
      },
    ],
    false,
    false
  );

  // 9. Bolsa boutique elegante de compras con asas redondeadas
  const bolsaCompra = fusionarGeos(
    [
      {
        geo: new THREE.BoxGeometry(0.13, 0.33, 0.28),
        matriz: new THREE.Matrix4().makeTranslation(0.295, 0.67, -0.04),
      },
      {
        geo: new THREE.TorusGeometry(0.062, 0.011, 6, 12, Math.PI),
        matriz: new THREE.Matrix4()
          .makeTranslation(0.295, 0.835, -0.04)
          .multiply(new THREE.Matrix4().makeRotationY(Math.PI * 0.5)),
      },
    ],
    false,
    false
  );

  // 10. Carreta ambulante rodante HD (ruedas con radios, toldo curvo rayado, frutas esféricas suaves)
  const carMovPartes = [
    {
      geo: new THREE.BoxGeometry(0.88, 0.28, 1.22),
      matriz: new THREE.Matrix4().makeTranslation(0, 0.66, -1.08),
      color: 0xa46636,
    },
    {
      geo: new THREE.BoxGeometry(0.94, 0.07, 1.28),
      matriz: new THREE.Matrix4().makeTranslation(0, 0.82, -1.08),
      color: 0x734521,
    },
    {
      geo: new THREE.CylinderGeometry(0.025, 0.025, 0.58, 8),
      matriz: new THREE.Matrix4()
        .makeTranslation(-0.30, 0.84, -0.35)
        .multiply(new THREE.Matrix4().makeRotationX(Math.PI * 0.5)),
      color: 0x262d36,
    },
    {
      geo: new THREE.CylinderGeometry(0.025, 0.025, 0.58, 8),
      matriz: new THREE.Matrix4()
        .makeTranslation(0.30, 0.84, -0.35)
        .multiply(new THREE.Matrix4().makeRotationX(Math.PI * 0.5)),
      color: 0x262d36,
    },
    // Toldo elegante de vendedor ambulante con mastil cromado
    {
      geo: new THREE.CylinderGeometry(0.024, 0.026, 1.58, 8),
      matriz: new THREE.Matrix4().makeTranslation(0, 1.48, -1.16),
      color: 0xd8dfe6,
    },
    {
      geo: new THREE.ConeGeometry(0.92, 0.34, 14),
      matriz: new THREE.Matrix4().makeTranslation(0, 2.28, -1.16),
      color: 0xd9382e,
    },
    {
      geo: new THREE.TorusGeometry(0.90, 0.032, 6, 16),
      matriz: new THREE.Matrix4()
        .makeTranslation(0, 2.12, -1.16)
        .multiply(new THREE.Matrix4().makeRotationX(Math.PI * 0.5)),
      color: 0xf6ebd4,
    },
  ];
  for (const sx of [-0.49, 0.49]) {
    const gr = new THREE.TorusGeometry(0.28, 0.042, 8, 18);
    gr.rotateY(Math.PI * 0.5);
    carMovPartes.push({
      geo: gr,
      matriz: new THREE.Matrix4().makeTranslation(sx, 0.32, -1.10),
      color: 0x1b2026,
    });
    for (let r = 0; r < 4; r++) {
      const sp = new THREE.CylinderGeometry(0.012, 0.012, 0.52, 5);
      sp.rotateX((r * Math.PI) / 4);
      carMovPartes.push({
        geo: sp,
        matriz: new THREE.Matrix4().makeTranslation(sx, 0.32, -1.10),
        color: 0xd6dde4,
      });
    }
  }
  for (const [fx, fy, fz, fr, colF] of [
    [-0.22, 0.94, -0.82, 0.135, 0xffbd24],
    [0.18, 0.96, -0.86, 0.145, 0xff8a1c],
    [-0.18, 0.96, -1.24, 0.160, 0x2a8e46],
    [0.20, 0.94, -1.26, 0.145, 0xe83b2e],
    [0.0, 1.02, -1.04, 0.135, 0xffd630],
    [-0.02, 0.94, -1.42, 0.130, 0x72b838],
  ]) {
    carMovPartes.push({
      geo: new THREE.SphereGeometry(fr, 10, 8),
      matriz: new THREE.Matrix4().makeTranslation(fx, fy, fz),
      color: colF,
    });
  }
  const carretaMovil = fusionarGeos(carMovPartes, true, false);
  carMovPartes.forEach((p) => p.geo.dispose());

  // 11. Pierna anatómica suave HD (12 segmentos) + calzado de cuero separado en instCalzado
  const pierna = fusionarGeos(
    [
      {
        geo: new THREE.CapsuleGeometry(0.074, 0.29, 6, 12),
        matriz: new THREE.Matrix4().makeTranslation(0, -0.20, 0),
      },
      {
        geo: new THREE.CapsuleGeometry(0.060, 0.25, 6, 12),
        matriz: new THREE.Matrix4().makeTranslation(0, -0.53, 0.008),
      },
    ],
    false,
    true
  );

  // Calzado elegante / bota de cuero llanero bruñido (acompaña cada pierna)
  const calzado = fusionarGeos(
    [
      {
        geo: new THREE.CylinderGeometry(0.066, 0.060, 0.17, 10),
        matriz: new THREE.Matrix4().makeTranslation(0, -0.71, 0.005),
        color: 0x3b2214,
      },
      {
        geo: new THREE.CapsuleGeometry(0.056, 0.13, 6, 10),
        matriz: new THREE.Matrix4()
          .makeTranslation(0, -0.80, -0.042)
          .multiply(new THREE.Matrix4().makeRotationX(Math.PI * 0.5)),
        color: 0x3b2214,
      },
      {
        geo: new THREE.BoxGeometry(0.095, 0.026, 0.23),
        matriz: new THREE.Matrix4().makeTranslation(0, -0.838, -0.038),
        color: 0x171514,
      },
    ],
    true,
    false
  );

  // 12. Brazo anatómico suave HD con mano esculpida
  const brazo = fusionarGeos(
    [
      {
        geo: new THREE.CapsuleGeometry(0.052, 0.20, 6, 12),
        matriz: new THREE.Matrix4().makeTranslation(0, -0.14, 0),
      },
      {
        geo: new THREE.CapsuleGeometry(0.044, 0.21, 6, 12),
        matriz: new THREE.Matrix4()
          .makeTranslation(0, -0.39, -0.022)
          .multiply(new THREE.Matrix4().makeRotationX(0.12)),
      },
    ],
    false,
    true
  );

  return {
    torso,
    detalleGala,
    piel,
    cabello,
    sombrero,
    gorra,
    gafas,
    maleta,
    bolsaCompra,
    carretaMovil,
    pierna,
    calzado,
    brazo,
  };
}

function interpolarAngulo(a, b, t) {
  let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

export class SistemaPeatones {
  constructor(escena, mundo, calidad, envMap = null, texTela = null) {
    this.escena = escena;
    this.mundo = mundo;
    this.calidad = calidad;
    this.envMap = envMap;

    this.grupo = new THREE.Group();
    this.grupo.name = 'peatones_urbanos';
    this.escena.add(this.grupo);

    this.capacidadMax = 112;
    this.objetivoActivos = calidad.maxPeatones ?? 68;

    this.geos = crearGeometriasPeatonHD();
    this.matRopa = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: texTela || null,
      roughness: 0.56,
      metalness: 0.04,
      envMap,
      envMapIntensity: 0.65,
    });
    this.matPiel = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.50,
      metalness: 0.02,
      envMap,
      envMapIntensity: 0.42,
    });
    this.matDetalle = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      roughness: 0.34,
      metalness: 0.22,
      envMap,
      envMapIntensity: 0.95,
    });

    this.instTorso = new THREE.InstancedMesh(this.geos.torso, this.matRopa, this.capacidadMax);
    this.instGala = new THREE.InstancedMesh(this.geos.detalleGala, this.matDetalle, this.capacidadMax);
    this.instPiel = new THREE.InstancedMesh(this.geos.piel, this.matPiel, this.capacidadMax);
    this.instCabello = new THREE.InstancedMesh(this.geos.cabello, this.matPiel, this.capacidadMax);
    this.instSombrero = new THREE.InstancedMesh(this.geos.sombrero, this.matDetalle, this.capacidadMax);
    this.instGorra = new THREE.InstancedMesh(this.geos.gorra, this.matRopa, this.capacidadMax);
    this.instGafas = new THREE.InstancedMesh(this.geos.gafas, this.matDetalle, this.capacidadMax);
    this.instMaleta = new THREE.InstancedMesh(this.geos.maleta, this.matRopa, this.capacidadMax);
    this.instBolsa = new THREE.InstancedMesh(this.geos.bolsaCompra, this.matRopa, this.capacidadMax);
    this.instCarreta = new THREE.InstancedMesh(this.geos.carretaMovil, this.matDetalle, this.capacidadMax);
    this.instPierna = new THREE.InstancedMesh(this.geos.pierna, this.matRopa, this.capacidadMax * 2);
    this.instCalzado = new THREE.InstancedMesh(this.geos.calzado, this.matDetalle, this.capacidadMax * 2);
    this.instBrazo = new THREE.InstancedMesh(this.geos.brazo, this.matRopa, this.capacidadMax * 2);

    this.todasInst = [
      this.instTorso,
      this.instGala,
      this.instPiel,
      this.instCabello,
      this.instSombrero,
      this.instGorra,
      this.instGafas,
      this.instMaleta,
      this.instBolsa,
      this.instCarreta,
      this.instPierna,
      this.instCalzado,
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
      this.instGorra.setColorAt(i, _cTmp);
      this.instMaleta.setColorAt(i, _cTmp);
      this.instBolsa.setColorAt(i, _cTmp);
    }
    for (let i = 0; i < this.capacidadMax * 2; i++) {
      this.instPierna.setColorAt(i, _cTmp);
      this.instBrazo.setColorAt(i, _cTmp);
    }

    this.tramos = [];
    this.salidasNodo = new Map();
    this.puertasComercio = [];
    this.peatones = [];
    this._versionRed = -1;
    this._centroCx = null;
    this._centroCz = null;
    this._cooldownRed = 0;
    this._semilla = 4242;
  }

  establecerEntorno(envMap) {
    this.envMap = envMap;
    for (const mat of [this.matRopa, this.matPiel, this.matDetalle]) {
      mat.envMap = envMap;
      mat.needsUpdate = true;
    }
  }

  _rand() {
    this._semilla = (this._semilla * 1664525 + 1013904223) >>> 0;
    return this._semilla / 4294967296;
  }

  cambiarCalidad(nuevaCalidad) {
    this.calidad = nuevaCalidad;
    this.objetivoActivos = nuevaCalidad.maxPeatones ?? 68;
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
    this.puertasComercio.length = 0;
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
    this.puertasComercio.length = 0;
    this.salidasNodo.clear();
    if (!this.mundo.proyeccion || this.mundo.celdas.size === 0) return;

    const { cx, cz } = this.mundo.proyeccion.celdaDe(focoX, focoZ);
    this._centroCx = cx;
    this._centroCz = cz;
    this._versionRed = this.mundo.versionCeldas;

    const vistos = new Set();
    const snap = 2.2;

    const registrarTramo = (x0, z0, x1, z1, yOff, esParque = false) => {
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

      const ida = { nodoIni: na, nodoFin: nb, x0, z0, x1, z1, ux, uz, largo, yOff, esParque };
      const vuelta = {
        nodoIni: nb,
        nodoFin: na,
        x0: x1,
        z0: z1,
        x1: x0,
        z1: z0,
        ux: -ux,
        uz: -uz,
        largo,
        yOff,
        esParque,
      };
      this.tramos.push(ida, vuelta);

      if (!this.salidasNodo.has(na)) this.salidasNodo.set(na, []);
      this.salidasNodo.get(na).push(ida);
      if (!this.salidasNodo.has(nb)) this.salidasNodo.set(nb, []);
      this.salidasNodo.get(nb).push(vuelta);
    };

    for (let dx = -2; dx <= 2; dx++) {
      for (let dz = -2; dz <= 2; dz++) {
        const celda = this.mundo.celdas.get(`${cx + dx}_${cz + dz}`);
        if (!celda) continue;

        const tieneContextoUrbano =
          (celda.edificios && celda.edificios.length > 0) ||
          (celda.parques && celda.parques.length > 0);
        if (!tieneContextoUrbano) continue;

        for (const [tipo, , pts] of celda.vias || []) {
          if (!pts || pts.length < 2) continue;
          if (tipo === 'peatonal') {
            for (let i = 0; i < pts.length - 1; i++) {
              registrarTramo(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], 0.28, true);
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
              registrarTramo(ax + nx, az + nz, bx + nx, bz + nz, 0.41, false);
              registrarTramo(ax - nx, az - nz, bx - nx, bz - nz, 0.41, false);
            }
          }
        }

        for (const [tipoA, anillo] of celda.parques || []) {
          if (tipoA !== 'parque' && tipoA !== 'plaza' && tipoA !== 'concha_canchas') continue;
          if (!anillo || anillo.length < 3) continue;
          let cxP = 0;
          let czP = 0;
          for (let k = 0; k < anillo.length; k++) {
            cxP += anillo[k][0];
            czP += anillo[k][1];
          }
          cxP /= anillo.length;
          czP /= anillo.length;
          const ptsInt = anillo.map((pt) => [
            cxP + (pt[0] - cxP) * 0.76,
            czP + (pt[1] - czP) * 0.76,
          ]);
          for (let k = 0; k < ptsInt.length; k++) {
            const a = ptsInt[k];
            const b = ptsInt[(k + 1) % ptsInt.length];
            registrarTramo(a[0], a[1], b[0], b[1], 0.22, true);
          }
        }

        if (this.puertasComercio.length < 180) {
          for (const ed of celda.edificios || []) {
            if (ed.u !== 'Comercio' && ed.u !== 'Edificación') continue;
            if (ed.u === 'Edificación' && ed.area < 65) continue;
            const ring = ed.anillo;
            if (!ring || ring.length < 3) continue;
            let mejorLen = 0;
            let bestA = null;
            let bestB = null;
            for (let k = 0; k < ring.length; k++) {
              const a = ring[k];
              const b = ring[(k + 1) % ring.length];
              const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
              if (l > mejorLen) {
                mejorLen = l;
                bestA = a;
                bestB = b;
              }
            }
            if (!bestA || mejorLen < 4.0) continue;
            const mx = (bestA[0] + bestB[0]) * 0.5;
            const mz = (bestA[1] + bestB[1]) * 0.5;
            const dxE = bestB[0] - bestA[0];
            const dzE = bestB[1] - bestA[1];
            const nxE = -dzE / mejorLen;
            const nzE = dxE / mejorLen;
            const fx = mx + nxE * 1.15;
            const fz = mz + nzE * 1.15;
            if (this.mundo.puntoDentroDeEdificio(fx, fz, 0.2)) continue;
            this.puertasComercio.push({
              fx,
              fz,
              px: mx - nxE * 0.35,
              pz: mz - nzE * 0.35,
              nx: nxE,
              nz: nzE,
            });
            if (this.puertasComercio.length >= 180) break;
          }
        }
      }
    }
  }

  _buscarAlmacenCercano(x, z) {
    let mejor = null;
    let mejorD2 = 12 * 12;
    for (let i = 0; i < this.puertasComercio.length; i++) {
      const pt = this.puertasComercio[i];
      const d2 = (pt.fx - x) ** 2 + (pt.fz - z) ** 2;
      if (d2 < mejorD2) {
        mejorD2 = d2;
        mejor = pt;
      }
    }
    return mejor;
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
    const minD2 = inicial ? 6 * 6 : 22 * 22;
    const maxD2 = 165 * 165;

    for (let intento = 0; intento < 18; intento++) {
      const tramo = this.tramos[Math.floor(this._rand() * this.tramos.length)];
      const s = this._rand() * tramo.largo;
      const x = tramo.x0 + tramo.ux * s;
      const z = tramo.z0 + tramo.uz * s;
      const d2 = (x - focoX) ** 2 + (z - focoZ) ** 2;
      if (d2 < minD2 || d2 > maxD2) continue;
      if (this.mundo.puntoDentroDeEdificio(x, z, 0.42)) continue;

      const rRol = this._rand();
      let rol = 'caminante';
      if (rRol < 0.32) {
        rol = 'comprador';
      } else if (rRol < 0.50) {
        rol = 'corredor';
      } else if (rRol < 0.60 && !tramo.esParque) {
        rol = 'vendedor_carreta';
      } else if (rRol < 0.74) {
        rol = 'domiciliario';
      }

      const esDomiciliario = rol === 'domiciliario';
      const esCorredor = rol === 'corredor';
      const esComprador = rol === 'comprador';
      const esVendedor = rol === 'vendedor_carreta';
      const esLlaneroElegante = !esDomiciliario && !esCorredor && (esVendedor || this._rand() < 0.65);

      const colorDelivery =
        COLORES_MALETA_DELIVERY[Math.floor(this._rand() * COLORES_MALETA_DELIVERY.length)];
      const camisa = esDomiciliario
        ? colorDelivery
        : esCorredor
          ? COLORES_DEPORTIVO[Math.floor(this._rand() * COLORES_DEPORTIVO.length)]
          : COLORES_ELEGANTE[Math.floor(this._rand() * COLORES_ELEGANTE.length)];
      const pantalon = esCorredor
        ? 0x1b2129
        : COLORES_PANTALON[Math.floor(this._rand() * COLORES_PANTALON.length)];
      const piel = TONOS_PIEL[Math.floor(this._rand() * TONOS_PIEL.length)];
      const cabello = COLORES_CABELLO[Math.floor(this._rand() * COLORES_CABELLO.length)];
      const tieneMorral = rol === 'caminante' && this._rand() < 0.22;
      const colorMaleta = esDomiciliario
        ? colorDelivery
        : COLORES_MORRAL[Math.floor(this._rand() * COLORES_MORRAL.length)];
      const colorBolsa =
        COLORES_BOLSA_COMPRA[Math.floor(this._rand() * COLORES_BOLSA_COMPRA.length)];
      const colorGorra =
        COLORES_DEPORTIVO[Math.floor(this._rand() * COLORES_DEPORTIVO.length)];

      const velBase = esCorredor
        ? 3.25 + this._rand() * 0.85
        : esVendedor
          ? 0.85 + this._rand() * 0.25
          : esDomiciliario
            ? 1.55 + this._rand() * 0.45
            : 1.15 + this._rand() * 0.48;

      return {
        rol,
        tramo,
        s,
        x,
        y: this.mundo.alturaTerreno(x, z) + tramo.yOff,
        z,
        yaw: Math.atan2(-tramo.ux, -tramo.uz),
        velBase,
        fase: this._rand() * Math.PI * 2,
        escala: 0.93 + this._rand() * 0.13,
        esLlaneroElegante,
        conSombrero: esVendedor || (esLlaneroElegante && this._rand() < 0.68),
        conGorra: esCorredor && this._rand() < 0.72,
        conGafas: this._rand() < 0.56,
        esDomiciliario,
        tieneMorral,
        colorMaleta,
        colorGorra,
        colorBolsa,
        llevaBolsa: esComprador && this._rand() < 0.58,
        estadoCompra: 'calle',
        tienda: null,
        temporizadorTienda: 2.0 + this._rand() * 5.0,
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

    const inicial = this.peatones.length < Math.min(24, this.objetivoActivos);
    let creados = 0;
    while (this.peatones.length < this.objetivoActivos && creados < (inicial ? 28 : 4)) {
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

      if (p.rol === 'comprador' && p.estadoCompra !== 'calle') {
        const tnd = p.tienda;
        if (!tnd) {
          p.estadoCompra = 'calle';
        } else if (p.estadoCompra === 'entrando') {
          const dxT = tnd.px - p.x;
          const dzT = tnd.pz - p.z;
          const dist = Math.hypot(dxT, dzT);
          if (dist < 0.45) {
            p.estadoCompra = 'adentro';
            p.temporizadorTienda = 2.8 + this._rand() * 3.8;
          } else {
            const paso = Math.min(dist, p.velBase * dt);
            p.x += (dxT / dist) * paso;
            p.z += (dzT / dist) * paso;
            p.y = this.mundo.alturaTerreno(p.x, p.z) + 0.41;
            p.yaw = interpolarAngulo(p.yaw, Math.atan2(-dxT, -dzT), Math.min(1, dt * 10));
            p.fase += p.velBase * dt * 4.3;
          }
          continue;
        } else if (p.estadoCompra === 'adentro') {
          p.temporizadorTienda -= dt;
          if (p.temporizadorTienda <= 0) {
            p.llevaBolsa = true;
            p.colorBolsa =
              COLORES_BOLSA_COMPRA[Math.floor(this._rand() * COLORES_BOLSA_COMPRA.length)];
            p.estadoCompra = 'saliendo';
          }
          continue;
        } else if (p.estadoCompra === 'saliendo') {
          const dxS = tnd.fx - p.x;
          const dzS = tnd.fz - p.z;
          const dist = Math.hypot(dxS, dzS);
          if (dist < 0.55) {
            p.estadoCompra = 'calle';
            p.tienda = null;
            p.temporizadorTienda = 10.0 + this._rand() * 12.0;
          } else {
            const paso = Math.min(dist, p.velBase * dt);
            p.x += (dxS / dist) * paso;
            p.z += (dzS / dist) * paso;
            p.y = this.mundo.alturaTerreno(p.x, p.z) + 0.41;
            p.yaw = interpolarAngulo(p.yaw, Math.atan2(-dxS, -dzS), Math.min(1, dt * 10));
            p.fase += p.velBase * dt * 4.3;
          }
          continue;
        }
      }

      if (p.rol === 'comprador' && this.puertasComercio.length > 0) {
        p.temporizadorTienda -= dt;
        if (p.temporizadorTienda <= 0) {
          const tnd = this._buscarAlmacenCercano(p.x, p.z);
          if (tnd) {
            p.tienda = tnd;
            p.estadoCompra = 'entrando';
            continue;
          }
          p.temporizadorTienda = 4.0 + this._rand() * 5.0;
        }
      }

      if (p.pausa > 0) {
        p.pausa -= dt;
      } else if (p.rol === 'vendedor_carreta' && this._rand() < dt * 0.08) {
        p.pausa = 2.4 + this._rand() * 3.2;
      } else if (p.rol !== 'corredor' && this._rand() < dt * 0.028) {
        p.pausa = 1.0 + this._rand() * 2.0;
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
        p.fase += vel * dt * (p.rol === 'corredor' ? 3.5 : 4.3);
      }
    }

    const n = Math.min(this.peatones.length, this.capacidadMax);
    for (let i = 0; i < n; i++) {
      const p = this.peatones[i];
      const oculto = p.estadoCompra === 'adentro';
      if (oculto) {
        _esc.set(0, 0, 0);
        _pos.set(p.x, p.y, p.z);
        _quat.identity();
        _mat4.compose(_pos, _quat, _esc);
        for (const im of [
          this.instTorso,
          this.instGala,
          this.instPiel,
          this.instCabello,
          this.instSombrero,
          this.instGorra,
          this.instGafas,
          this.instMaleta,
          this.instBolsa,
          this.instCarreta,
        ]) {
          im.setMatrixAt(i, _mat4);
        }
        this.instPierna.setMatrixAt(i * 2, _mat4);
        this.instPierna.setMatrixAt(i * 2 + 1, _mat4);
        this.instCalzado.setMatrixAt(i * 2, _mat4);
        this.instCalzado.setMatrixAt(i * 2 + 1, _mat4);
        this.instBrazo.setMatrixAt(i * 2, _mat4);
        this.instBrazo.setMatrixAt(i * 2 + 1, _mat4);
        continue;
      }

      const esCorredor = p.rol === 'corredor';
      const esVendedor = p.rol === 'vendedor_carreta';
      const enMov = p.pausa <= 0 ? 1 : 0;
      const ampOsc = esCorredor ? 0.86 : 0.52;
      const osc = Math.sin(p.fase) * ampOsc * enMov;
      const rebote = Math.abs(Math.sin(p.fase)) * (esCorredor ? 0.095 : 0.034) * enMov;
      const e = p.escala;

      _euler.set(esCorredor && enMov ? -0.14 : 0, p.yaw, 0);
      _quat.setFromEuler(_euler);
      _pos.set(p.x, p.y + rebote, p.z);
      _esc.set(e, e, e);
      _mat4.compose(_pos, _quat, _esc);

      this.instTorso.setMatrixAt(i, _mat4);
      this.instPiel.setMatrixAt(i, _mat4);
      this.instCabello.setMatrixAt(i, _mat4);

      const ponerOculto = (inst) => {
        _esc.set(0, 0, 0);
        _mat4.compose(_pos, _quat, _esc);
        inst.setMatrixAt(i, _mat4);
        _esc.set(e, e, e);
      };

      if (p.esLlaneroElegante) {
        this.instGala.setMatrixAt(i, _mat4);
      } else {
        ponerOculto(this.instGala);
      }

      if (p.conSombrero) {
        _mat4.compose(_pos, _quat, _esc);
        this.instSombrero.setMatrixAt(i, _mat4);
      } else {
        ponerOculto(this.instSombrero);
      }

      if (p.conGorra) {
        _mat4.compose(_pos, _quat, _esc);
        this.instGorra.setMatrixAt(i, _mat4);
        _cTmp.setHex(p.colorGorra);
        this.instGorra.setColorAt(i, _cTmp);
      } else {
        ponerOculto(this.instGorra);
      }

      if (p.conGafas) {
        _mat4.compose(_pos, _quat, _esc);
        this.instGafas.setMatrixAt(i, _mat4);
      } else {
        ponerOculto(this.instGafas);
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
        ponerOculto(this.instMaleta);
      }

      if (p.llevaBolsa) {
        _mat4.compose(_pos, _quat, _esc);
        this.instBolsa.setMatrixAt(i, _mat4);
        _cTmp.setHex(p.colorBolsa);
        this.instBolsa.setColorAt(i, _cTmp);
      } else {
        ponerOculto(this.instBolsa);
      }

      if (esVendedor) {
        _quatOsc.setFromAxisAngle(_ejeY, p.yaw);
        _pos.set(p.x, p.y, p.z);
        _mat4.compose(_pos, _quatOsc, _esc);
        this.instCarreta.setMatrixAt(i, _mat4);
      } else {
        ponerOculto(this.instCarreta);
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
        this.instCalzado.setMatrixAt(idxP, _mat4);
      }

      _cTmp.setHex(p.camisa);
      for (let lado = 0; lado < 2; lado++) {
        const signo = lado === 0 ? -1 : 1;
        const offX = 0.218 * signo * e;
        _pos.set(p.x + cy * offX, p.y + rebote + 1.37 * e, p.z - sy * offX);
        const angBrazo = esVendedor
          ? 0.92
          : p.llevaBolsa && lado === 1
            ? 0.14
            : -osc * (esCorredor ? 1.15 : 0.85) * signo;
        _euler.set(angBrazo, p.yaw, 0);
        _quatOsc.setFromEuler(_euler);
        _mat4.compose(_pos, _quatOsc, _esc);
        const idxB = i * 2 + lado;
        this.instBrazo.setMatrixAt(idxB, _mat4);
        this.instBrazo.setColorAt(idxB, _cTmp);
      }
    }

    this.instTorso.count = n;
    this.instGala.count = n;
    this.instPiel.count = n;
    this.instCabello.count = n;
    this.instSombrero.count = n;
    this.instGorra.count = n;
    this.instGafas.count = n;
    this.instMaleta.count = n;
    this.instBolsa.count = n;
    this.instCarreta.count = n;
    this.instPierna.count = n * 2;
    this.instCalzado.count = n * 2;
    this.instBrazo.count = n * 2;

    if (n > 0) {
      for (const im of this.todasInst) im.instanceMatrix.needsUpdate = true;
      for (const im of [
        this.instTorso,
        this.instPiel,
        this.instCabello,
        this.instGorra,
        this.instMaleta,
        this.instBolsa,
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
    this.matPiel.dispose();
    this.matDetalle.dispose();
    this.escena.remove(this.grupo);
  }
}
