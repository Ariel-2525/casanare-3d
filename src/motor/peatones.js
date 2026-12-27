import * as THREE from 'three';
import { ANCHO_VIA_3D } from './mallas.js';
import { aplicarShaderPersonaje, subdividirOrganico } from './efectos.js';

// Paletas coherentes de moda tropical moderna y llanera contemporánea (Casanare / GTA VI)
const COLORES_CASUAL_HOMBRE = [
  0xf6f3ec, // blanco lino fresco
  0xe7dec9, // arena sabana
  0x2c4a66, // azul marino moderno
  0x3d6b5e, // verde salvia tropical
  0x5c7ea0, // azul cielo denim
  0x2b3038, // gris carbón urbano
  0xb8684c, // terracota suave
  0xd8b98a, // beige guayabera
  0x485848, // oliva claro
];

const COLORES_VESTIDO_MUJER = [
  0xe66a5c, // coral tropical
  0xf4ece0, // crema veraniego
  0x2e8c82, // turquesa caribe
  0xd9a036, // mostaza sol
  0x8b2f45, // vino elegante
  0x4e79a7, // azul brisa
  0x3c7d5a, // verde esmeralda
  0xd9809c, // rosa palo suave
];

const COLORES_LLANERO = [
  0xf8f4ea, // liquiliqui / camisa marfil
  0xefe6d4, // crema lino
  0xded2bc, // arena elegante
  0xeaf0f5, // blanco camisa
  0x2f4b5e, // azul llanero sobrio
];

const COLORES_DEPORTIVO = [
  0x18c4a4, // turquesa running
  0xe8486c, // fucsia deportivo
  0xf27628, // naranja atlético
  0x2a8ae6, // azul eléctrico
  0x8dc63f, // verde lima
  0xf0c22e, // amarillo deportivo
];

const COLORES_PANTALON = [
  0x243b55, // jean índigo clásico
  0x365578, // jean azul medio
  0x23272e, // negro urbano
  0x6e5c47, // chino caqui
  0x223830, // verde bosque oscuro
  0x8c7d68, // dril arena
];

const TONOS_PIEL = [
  0xe3b18a,
  0xd59b72,
  0xc4865c,
  0xab6f49,
  0x8d5738,
];

const COLORES_CABELLO = [
  0x181310,
  0x2a1e16,
  0x422d1e,
  0x1f1814,
  0x5e4128,
];

const COLORES_MALETA_DELIVERY = [
  0xf05a1a, // naranja domicilios
  0x18a65a, // verde express
  0xd92b2b, // rojo pedidos
  0xebb224, // amarillo rápido
];

const COLORES_BOLSA_COMPRA = [
  0xd64f78, // rosa boutique
  0x2284ad, // azul galería
  0xdba62a, // dorado elegante
  0x208454, // esmeralda
  0xeee5d5, // papel kraft crema
  0xcf5638, // coral tienda
];

const COLORES_MORRAL = [
  0x3e2a1e, // cuero café
  0x262d36, // negro urbano
  0x573c2a, // cuero miel
  0x2b453a, // verde oscuro
];

const _cTmp = new THREE.Color();
const _mat4 = new THREE.Matrix4();
const _pos = new THREE.Vector3();
const _esc = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _quat2 = new THREE.Quaternion();
const _euler = new THREE.Euler(0, 0, 0, 'YXZ');
const _ejeY = new THREE.Vector3(0, 1, 0);
const _vLocal = new THREE.Vector3();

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
          uv.push(u.getX(i) * 1.8, u.getY(i) * 1.8);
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
  // 1. Torso masculino anatómico (Lathe esculpido + LoopSubdivision: hombros, pecho, cintura y cadera continua)
  const perfilHombre = [
    new THREE.Vector2(0.0, 0.80),
    new THREE.Vector2(0.168, 0.82),
    new THREE.Vector2(0.164, 0.94),
    new THREE.Vector2(0.150, 1.06),
    new THREE.Vector2(0.168, 1.21),
    new THREE.Vector2(0.196, 1.35),
    new THREE.Vector2(0.184, 1.43),
    new THREE.Vector2(0.105, 1.465),
    new THREE.Vector2(0.078, 1.485),
    new THREE.Vector2(0.0, 1.485),
  ];
  const latheHBase = new THREE.LatheGeometry(perfilHombre, 18);
  const latheH = subdividirOrganico(latheHBase, 1);
  if (latheH !== latheHBase) latheHBase.dispose();

  const torsoHombre = fusionarGeos(
    [
      {
        geo: latheH,
        matriz: new THREE.Matrix4().makeScale(1.16, 1.0, 0.70),
      },
      {
        geo: new THREE.SphereGeometry(0.080, 14, 10),
        matriz: new THREE.Matrix4()
          .makeTranslation(-0.190, 1.385, 0)
          .multiply(new THREE.Matrix4().makeScale(1.06, 0.94, 0.86)),
      },
      {
        geo: new THREE.SphereGeometry(0.080, 14, 10),
        matriz: new THREE.Matrix4()
          .makeTranslation(0.190, 1.385, 0)
          .multiply(new THREE.Matrix4().makeScale(1.06, 0.94, 0.86)),
      },
    ],
    false,
    true
  );
  latheH.dispose();

  // 2. Silueta femenina con vestido veraniego fluido (cintura estilizada + falda con vuelo suave + LoopSubdivision)
  const perfilVestido = [
    new THREE.Vector2(0.0, 0.50),
    new THREE.Vector2(0.245, 0.51),
    new THREE.Vector2(0.215, 0.68),
    new THREE.Vector2(0.180, 0.86),
    new THREE.Vector2(0.132, 1.03),
    new THREE.Vector2(0.158, 1.19),
    new THREE.Vector2(0.168, 1.32),
    new THREE.Vector2(0.152, 1.41),
    new THREE.Vector2(0.088, 1.445),
    new THREE.Vector2(0.0, 1.445),
  ];
  const latheVBase = new THREE.LatheGeometry(perfilVestido, 20);
  const latheV = subdividirOrganico(latheVBase, 1);
  if (latheV !== latheVBase) latheVBase.dispose();

  const torsoVestido = fusionarGeos(
    [
      {
        geo: latheV,
        matriz: new THREE.Matrix4().makeScale(1.08, 1.0, 0.78),
      },
      {
        geo: new THREE.SphereGeometry(0.068, 14, 10),
        matriz: new THREE.Matrix4()
          .makeTranslation(-0.164, 1.365, 0)
          .multiply(new THREE.Matrix4().makeScale(1.02, 0.92, 0.86)),
      },
      {
        geo: new THREE.SphereGeometry(0.068, 14, 10),
        matriz: new THREE.Matrix4()
          .makeTranslation(0.164, 1.365, 0)
          .multiply(new THREE.Matrix4().makeScale(1.02, 0.92, 0.86)),
      },
    ],
    false,
    true
  );
  latheV.dispose();

  // 3. Cinturón fino de cuero con hebilla metálica discreta (sin cono rojo gigante)
  const cinturon = fusionarGeos(
    [
      {
        geo: new THREE.TorusGeometry(0.160, 0.021, 8, 22),
        matriz: new THREE.Matrix4()
          .makeTranslation(0, 0.955, 0)
          .multiply(new THREE.Matrix4().makeRotationX(Math.PI * 0.5))
          .multiply(new THREE.Matrix4().makeScale(1.16, 0.74, 1.0)),
        color: 0x3b2316,
      },
      {
        geo: new THREE.TorusGeometry(0.023, 0.006, 6, 14),
        matriz: new THREE.Matrix4()
          .makeTranslation(0, 0.955, -0.124)
          .multiply(new THREE.Matrix4().makeScale(1.15, 0.85, 0.7)),
        color: 0xe8c15a,
      },
    ],
    true,
    false
  );

  // 4. Cabeza orgánica suavizada (cuello + cráneo + nariz suave + orejas)
  const piel = fusionarGeos(
    [
      {
        geo: new THREE.CylinderGeometry(0.056, 0.066, 0.13, 14),
        matriz: new THREE.Matrix4().makeTranslation(0, 1.485, 0),
      },
      {
        geo: new THREE.SphereGeometry(0.134, 22, 16),
        matriz: new THREE.Matrix4()
          .makeTranslation(0, 1.61, 0)
          .multiply(new THREE.Matrix4().makeScale(0.92, 1.07, 0.97)),
      },
      {
        geo: new THREE.CapsuleGeometry(0.013, 0.022, 5, 8),
        matriz: new THREE.Matrix4()
          .makeTranslation(0, 1.602, -0.132)
          .multiply(new THREE.Matrix4().makeRotationX(-0.32)),
      },
      {
        geo: new THREE.SphereGeometry(0.026, 10, 8),
        matriz: new THREE.Matrix4()
          .makeTranslation(-0.125, 1.61, 0)
          .multiply(new THREE.Matrix4().makeScale(0.55, 1.08, 0.78)),
      },
      {
        geo: new THREE.SphereGeometry(0.026, 10, 8),
        matriz: new THREE.Matrix4()
          .makeTranslation(0.125, 1.61, 0)
          .multiply(new THREE.Matrix4().makeScale(0.55, 1.08, 0.78)),
      },
    ],
    false,
    false
  );

  // 5. Cabello corto moderno suavizado
  const cabelloCorto = fusionarGeos(
    [
      {
        geo: new THREE.SphereGeometry(0.142, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.56),
        matriz: new THREE.Matrix4()
          .makeTranslation(0, 1.63, 0.014)
          .multiply(new THREE.Matrix4().makeRotationX(0.24)),
      },
      {
        geo: new THREE.SphereGeometry(0.112, 16, 10),
        matriz: new THREE.Matrix4()
          .makeTranslation(0, 1.56, 0.052)
          .multiply(new THREE.Matrix4().makeScale(1.04, 0.80, 0.74)),
      },
    ],
    false,
    false
  );

  // 6. Cabello largo ondulado orgánico (para mujeres)
  const cabelloLargo = fusionarGeos(
    [
      {
        geo: new THREE.SphereGeometry(0.146, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.62),
        matriz: new THREE.Matrix4()
          .makeTranslation(0, 1.632, 0.016)
          .multiply(new THREE.Matrix4().makeRotationX(0.18)),
      },
      {
        geo: new THREE.CapsuleGeometry(0.095, 0.24, 8, 14),
        matriz: new THREE.Matrix4()
          .makeTranslation(0, 1.44, 0.075)
          .multiply(new THREE.Matrix4().makeScale(1.28, 1.0, 0.65))
          .multiply(new THREE.Matrix4().makeRotationX(0.16)),
      },
      {
        geo: new THREE.CapsuleGeometry(0.044, 0.21, 6, 12),
        matriz: new THREE.Matrix4()
          .makeTranslation(-0.105, 1.48, 0.025)
          .multiply(new THREE.Matrix4().makeRotationZ(0.12)),
      },
      {
        geo: new THREE.CapsuleGeometry(0.044, 0.21, 6, 12),
        matriz: new THREE.Matrix4()
          .makeTranslation(0.105, 1.48, 0.025)
          .multiply(new THREE.Matrix4().makeRotationZ(-0.12)),
      },
    ],
    false,
    false
  );

  // 7. Sombrero llanero pelo e' guama (28 segs suaves con curva lateral natural)
  const ptsSomb = [
    new THREE.Vector2(0.0, 0.148),
    new THREE.Vector2(0.095, 0.162),
    new THREE.Vector2(0.140, 0.128),
    new THREE.Vector2(0.155, 0.018),
    new THREE.Vector2(0.270, 0.0),
    new THREE.Vector2(0.342, 0.025),
    new THREE.Vector2(0.356, 0.042),
  ];
  const latheSomb = new THREE.LatheGeometry(ptsSomb, 28);
  const posS = latheSomb.attributes.position;
  for (let i = 0; i < posS.count; i++) {
    const sx = posS.getX(i);
    const sy = posS.getY(i);
    const sz = posS.getZ(i);
    const r = Math.hypot(sx, sz);
    if (r > 0.17) {
      const f = (r - 0.17) / 0.186;
      const cl = (sx * sx) / (r * r + 1e-5);
      posS.setY(i, sy + f * cl * 0.048 - f * (1 - cl) * 0.014);
    }
  }
  latheSomb.computeVertexNormals();
  latheSomb.translate(0, 1.695, 0);
  const sombrero = fusionarGeos(
    [
      { geo: latheSomb, color: 0xeee0ba },
      {
        geo: new THREE.CylinderGeometry(0.154, 0.160, 0.034, 24),
        matriz: new THREE.Matrix4().makeTranslation(0, 1.722, 0),
        color: 0x201914,
      },
      {
        geo: new THREE.TorusGeometry(0.158, 0.0045, 6, 24),
        matriz: new THREE.Matrix4()
          .makeTranslation(0, 1.706, 0)
          .multiply(new THREE.Matrix4().makeRotationX(Math.PI * 0.5)),
        color: 0xe8c15a,
      },
    ],
    true,
    false
  );
  latheSomb.dispose();

  // 8. Gorra deportiva curvada suave (sin visera cuadrada)
  const gorra = fusionarGeos(
    [
      {
        geo: new THREE.SphereGeometry(0.145, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.52),
        matriz: new THREE.Matrix4().makeTranslation(0, 1.648, 0),
      },
      {
        geo: new THREE.CylinderGeometry(0.115, 0.125, 0.016, 16, 1, false, -Math.PI * 0.42, Math.PI * 0.84),
        matriz: new THREE.Matrix4()
          .makeTranslation(0, 1.652, -0.105)
          .multiply(new THREE.Matrix4().makeRotationY(Math.PI))
          .multiply(new THREE.Matrix4().makeRotationX(-0.14))
          .multiply(new THREE.Matrix4().makeScale(1.0, 1.0, 1.25)),
      },
    ],
    false,
    false
  );

  // 9. Gafas de sol modernas
  const gafas = fusionarGeos(
    [
      {
        geo: new THREE.CapsuleGeometry(0.004, 0.032, 4, 8),
        matriz: new THREE.Matrix4()
          .makeTranslation(0, 1.628, -0.136)
          .multiply(new THREE.Matrix4().makeRotationZ(Math.PI * 0.5)),
        color: 0xe8c15a,
      },
      {
        geo: new THREE.CylinderGeometry(0.034, 0.030, 0.012, 14),
        matriz: new THREE.Matrix4()
          .makeTranslation(-0.046, 1.624, -0.132)
          .multiply(new THREE.Matrix4().makeRotationX(Math.PI * 0.5)),
        color: 0x0f1824,
      },
      {
        geo: new THREE.CylinderGeometry(0.034, 0.030, 0.012, 14),
        matriz: new THREE.Matrix4()
          .makeTranslation(0.046, 1.624, -0.132)
          .multiply(new THREE.Matrix4().makeRotationX(Math.PI * 0.5)),
        color: 0x0f1824,
      },
    ],
    true,
    false
  );

  // 10. Maleta térmica redondeada / morral urbano (subdividido suavemente)
  const malBase = subdividirOrganico(new THREE.BoxGeometry(0.36, 0.42, 0.26, 2, 2, 2), 1);
  const maleta = fusionarGeos(
    [{ geo: malBase, matriz: new THREE.Matrix4().makeTranslation(0, 1.22, 0.25) }],
    false,
    false
  );
  malBase.dispose();

  // 11. Bolsa boutique elegante de compras (pivota con la mano derecha)
  const bolBase = subdividirOrganico(new THREE.BoxGeometry(0.12, 0.30, 0.26, 2, 2, 2), 1);
  const bolsaCompra = fusionarGeos(
    [
      { geo: bolBase, matriz: new THREE.Matrix4().makeTranslation(0.285, 0.67, -0.04) },
      {
        geo: new THREE.TorusGeometry(0.058, 0.010, 8, 14, Math.PI),
        matriz: new THREE.Matrix4()
          .makeTranslation(0.285, 0.82, -0.04)
          .multiply(new THREE.Matrix4().makeRotationY(Math.PI * 0.5)),
      },
    ],
    false,
    false
  );
  bolBase.dispose();

  // 12. Carreta ambulante rodante HD (ruedas de radios, toldo curvo y frutas suaves)
  const carMovPartes = [
    {
      geo: new THREE.BoxGeometry(0.86, 0.26, 1.20),
      matriz: new THREE.Matrix4().makeTranslation(0, 0.66, -1.08),
      color: 0xa46636,
    },
    {
      geo: new THREE.BoxGeometry(0.92, 0.06, 1.26),
      matriz: new THREE.Matrix4().makeTranslation(0, 0.81, -1.08),
      color: 0x734521,
    },
    {
      geo: new THREE.CylinderGeometry(0.022, 0.022, 0.56, 10),
      matriz: new THREE.Matrix4()
        .makeTranslation(-0.29, 0.84, -0.36)
        .multiply(new THREE.Matrix4().makeRotationX(Math.PI * 0.5)),
      color: 0x262d36,
    },
    {
      geo: new THREE.CylinderGeometry(0.022, 0.022, 0.56, 10),
      matriz: new THREE.Matrix4()
        .makeTranslation(0.29, 0.84, -0.36)
        .multiply(new THREE.Matrix4().makeRotationX(Math.PI * 0.5)),
      color: 0x262d36,
    },
    {
      geo: new THREE.CylinderGeometry(0.022, 0.024, 1.56, 10),
      matriz: new THREE.Matrix4().makeTranslation(0, 1.48, -1.16),
      color: 0xd8dfe6,
    },
    {
      geo: new THREE.ConeGeometry(0.92, 0.34, 20),
      matriz: new THREE.Matrix4().makeTranslation(0, 2.28, -1.16),
      color: 0xd63a30,
    },
    {
      geo: new THREE.TorusGeometry(0.90, 0.028, 8, 22),
      matriz: new THREE.Matrix4()
        .makeTranslation(0, 2.12, -1.16)
        .multiply(new THREE.Matrix4().makeRotationX(Math.PI * 0.5)),
      color: 0xf6ebd4,
    },
  ];
  for (const sx of [-0.48, 0.48]) {
    const gr = new THREE.TorusGeometry(0.28, 0.040, 10, 22);
    gr.rotateY(Math.PI * 0.5);
    carMovPartes.push({
      geo: gr,
      matriz: new THREE.Matrix4().makeTranslation(sx, 0.32, -1.10),
      color: 0x1b2026,
    });
    for (let r = 0; r < 4; r++) {
      const sp = new THREE.CylinderGeometry(0.011, 0.011, 0.52, 6);
      sp.rotateX((r * Math.PI) / 4);
      carMovPartes.push({
        geo: sp,
        matriz: new THREE.Matrix4().makeTranslation(sx, 0.32, -1.10),
        color: 0xd6dde4,
      });
    }
  }
  for (const [fx, fy, fz, fr, colF] of [
    [-0.22, 0.93, -0.82, 0.135, 0xffbd24],
    [0.18, 0.95, -0.86, 0.145, 0xff8a1c],
    [-0.18, 0.95, -1.24, 0.155, 0x2a8e46],
    [0.20, 0.93, -1.26, 0.145, 0xe83b2e],
    [0.0, 1.01, -1.04, 0.135, 0xffd630],
    [-0.02, 0.93, -1.42, 0.130, 0x72b838],
  ]) {
    carMovPartes.push({
      geo: new THREE.SphereGeometry(fr, 14, 10),
      matriz: new THREE.Matrix4().makeTranslation(fx, fy, fz),
      color: colF,
    });
  }
  const carretaMovil = fusionarGeos(carMovPartes, true, false);
  carMovPartes.forEach((p) => p.geo.dispose());

  // 13. Extremidades en 2 SEGMENTOS ARTICULADOS (pivote en cadera/rodilla y hombro/codo)
  // Muslo: pivote en cadera (0,0,0), longitud hasta rodilla = 0.42
  const muslo = fusionarGeos(
    [
      {
        geo: new THREE.CapsuleGeometry(0.078, 0.28, 8, 14),
        matriz: new THREE.Matrix4().makeTranslation(0, -0.21, 0),
      },
    ],
    false,
    true
  );

  // Pantorrilla: pivote en rodilla (0,0,0), llega hasta tobillo (-0.38)
  const pantorrilla = fusionarGeos(
    [
      {
        geo: new THREE.CapsuleGeometry(0.060, 0.24, 8, 14),
        matriz: new THREE.Matrix4().makeTranslation(0, -0.18, 0),
      },
    ],
    false,
    true
  );

  // Calzado moderno (tenis urbanos / botas llaneras): pivote en rodilla, ubicado en el pie (-0.39)
  const calzadoTenis = fusionarGeos(
    [
      {
        geo: new THREE.CapsuleGeometry(0.056, 0.135, 8, 12),
        matriz: new THREE.Matrix4()
          .makeTranslation(0, -0.375, -0.044)
          .multiply(new THREE.Matrix4().makeRotationX(Math.PI * 0.5)),
        color: 0xf4f5f7,
      },
      {
        geo: new THREE.CapsuleGeometry(0.048, 0.14, 6, 10),
        matriz: new THREE.Matrix4()
          .makeTranslation(0, -0.415, -0.042)
          .multiply(new THREE.Matrix4().makeRotationX(Math.PI * 0.5))
          .multiply(new THREE.Matrix4().makeScale(1.06, 1.02, 0.34)),
        color: 0x262b32,
      },
    ],
    true,
    false
  );

  const calzadoBota = fusionarGeos(
    [
      {
        geo: new THREE.CylinderGeometry(0.064, 0.058, 0.16, 12),
        matriz: new THREE.Matrix4().makeTranslation(0, -0.295, 0.002),
        color: 0x452817,
      },
      {
        geo: new THREE.CapsuleGeometry(0.054, 0.135, 8, 12),
        matriz: new THREE.Matrix4()
          .makeTranslation(0, -0.38, -0.042)
          .multiply(new THREE.Matrix4().makeRotationX(Math.PI * 0.5)),
        color: 0x452817,
      },
      {
        geo: new THREE.CapsuleGeometry(0.048, 0.14, 6, 10),
        matriz: new THREE.Matrix4()
          .makeTranslation(0, -0.418, -0.040)
          .multiply(new THREE.Matrix4().makeRotationX(Math.PI * 0.5))
          .multiply(new THREE.Matrix4().makeScale(1.06, 1.02, 0.34)),
        color: 0x1a1715,
      },
    ],
    true,
    false
  );

  // Brazo superior (manga): pivote en hombro (0,0,0), llega hasta codo (-0.27)
  const brazoSup = fusionarGeos(
    [
      {
        geo: new THREE.CapsuleGeometry(0.055, 0.17, 8, 14),
        matriz: new THREE.Matrix4().makeTranslation(0, -0.135, 0),
      },
    ],
    false,
    true
  );

  // Antebrazo + mano en tono de piel real: pivote en codo (0,0,0)
  const antebrazo = fusionarGeos(
    [
      {
        geo: new THREE.CapsuleGeometry(0.044, 0.18, 8, 14),
        matriz: new THREE.Matrix4().makeTranslation(0, -0.12, 0),
      },
      {
        geo: new THREE.SphereGeometry(0.046, 12, 10),
        matriz: new THREE.Matrix4()
          .makeTranslation(0, -0.245, 0)
          .multiply(new THREE.Matrix4().makeScale(0.82, 1.12, 0.78)),
      },
    ],
    false,
    false
  );

  return {
    torsoHombre,
    torsoVestido,
    cinturon,
    piel,
    cabelloCorto,
    cabelloLargo,
    sombrero,
    gorra,
    gafas,
    maleta,
    bolsaCompra,
    carretaMovil,
    muslo,
    pantorrilla,
    calzadoTenis,
    calzadoBota,
    brazoSup,
    antebrazo,
  };
}

function interpolarAngulo(a, b, t) {
  let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

export class SistemaPeatones {
  constructor(escena, mundo, calidad, envMap = null, texTela = null, texTelaRelieve = null) {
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
    this.matRopa = aplicarShaderPersonaje(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: texTela || null,
        bumpMap: texTelaRelieve || null,
        bumpScale: 0.012,
        roughness: 0.60,
        metalness: 0.03,
        envMap,
        envMapIntensity: 0.55,
      }),
      { fuerzaRim: 0.92, fuerzaWrap: 0.85 }
    );
    this.matPiel = aplicarShaderPersonaje(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.48,
        metalness: 0.02,
        envMap,
        envMapIntensity: 0.38,
      }),
      { fuerzaRim: 1.05, fuerzaWrap: 1.35, tinteSubsurface: 0xffc6a0 }
    );
    this.matDetalle = aplicarShaderPersonaje(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        vertexColors: true,
        roughness: 0.38,
        metalness: 0.18,
        envMap,
        envMapIntensity: 0.85,
      }),
      { fuerzaRim: 0.85, fuerzaWrap: 0.65 }
    );

    this.instTorsoHombre = new THREE.InstancedMesh(this.geos.torsoHombre, this.matRopa, this.capacidadMax);
    this.instTorsoVestido = new THREE.InstancedMesh(this.geos.torsoVestido, this.matRopa, this.capacidadMax);
    this.instCinturon = new THREE.InstancedMesh(this.geos.cinturon, this.matDetalle, this.capacidadMax);
    this.instPiel = new THREE.InstancedMesh(this.geos.piel, this.matPiel, this.capacidadMax);
    this.instCabelloCorto = new THREE.InstancedMesh(this.geos.cabelloCorto, this.matPiel, this.capacidadMax);
    this.instCabelloLargo = new THREE.InstancedMesh(this.geos.cabelloLargo, this.matPiel, this.capacidadMax);
    this.instSombrero = new THREE.InstancedMesh(this.geos.sombrero, this.matDetalle, this.capacidadMax);
    this.instGorra = new THREE.InstancedMesh(this.geos.gorra, this.matRopa, this.capacidadMax);
    this.instGafas = new THREE.InstancedMesh(this.geos.gafas, this.matDetalle, this.capacidadMax);
    this.instMaleta = new THREE.InstancedMesh(this.geos.maleta, this.matRopa, this.capacidadMax);
    this.instBolsa = new THREE.InstancedMesh(this.geos.bolsaCompra, this.matRopa, this.capacidadMax);
    this.instCarreta = new THREE.InstancedMesh(this.geos.carretaMovil, this.matDetalle, this.capacidadMax);

    // Extremidades en 2 segmentos articulados (muslo + pantorrilla + calzado; brazo superior + antebrazo de piel)
    this.instMuslo = new THREE.InstancedMesh(this.geos.muslo, this.matRopa, this.capacidadMax * 2);
    this.instPantorrilla = new THREE.InstancedMesh(this.geos.pantorrilla, this.matRopa, this.capacidadMax * 2);
    this.instTenis = new THREE.InstancedMesh(this.geos.calzadoTenis, this.matDetalle, this.capacidadMax * 2);
    this.instBotas = new THREE.InstancedMesh(this.geos.calzadoBota, this.matDetalle, this.capacidadMax * 2);
    this.instBrazoSup = new THREE.InstancedMesh(this.geos.brazoSup, this.matRopa, this.capacidadMax * 2);
    this.instAntebrazo = new THREE.InstancedMesh(this.geos.antebrazo, this.matPiel, this.capacidadMax * 2);

    this.todasInst = [
      this.instTorsoHombre,
      this.instTorsoVestido,
      this.instCinturon,
      this.instPiel,
      this.instCabelloCorto,
      this.instCabelloLargo,
      this.instSombrero,
      this.instGorra,
      this.instGafas,
      this.instMaleta,
      this.instBolsa,
      this.instCarreta,
      this.instMuslo,
      this.instPantorrilla,
      this.instTenis,
      this.instBotas,
      this.instBrazoSup,
      this.instAntebrazo,
    ];

    for (const im of this.todasInst) {
      im.frustumCulled = false;
      im.castShadow = Boolean(calidad.sombras);
      im.count = 0;
      this.grupo.add(im);
    }

    _cTmp.setHex(0xffffff);
    for (let i = 0; i < this.capacidadMax; i++) {
      this.instTorsoHombre.setColorAt(i, _cTmp);
      this.instTorsoVestido.setColorAt(i, _cTmp);
      this.instPiel.setColorAt(i, _cTmp);
      this.instCabelloCorto.setColorAt(i, _cTmp);
      this.instCabelloLargo.setColorAt(i, _cTmp);
      this.instGorra.setColorAt(i, _cTmp);
      this.instMaleta.setColorAt(i, _cTmp);
      this.instBolsa.setColorAt(i, _cTmp);
    }
    for (let i = 0; i < this.capacidadMax * 2; i++) {
      this.instMuslo.setColorAt(i, _cTmp);
      this.instPantorrilla.setColorAt(i, _cTmp);
      this.instBrazoSup.setColorAt(i, _cTmp);
      this.instAntebrazo.setColorAt(i, _cTmp);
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
    this._tiempo = 0;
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
      } else if (rRol < 0.72) {
        rol = 'domiciliario';
      }

      const esDomiciliario = rol === 'domiciliario';
      const esCorredor = rol === 'corredor';
      const esComprador = rol === 'comprador';
      const esVendedor = rol === 'vendedor_carreta';

      // Variedad realista de vestuario tropical moderno + mujeres con vestido + llaneros auténticos
      const esMujer = !esDomiciliario && !esVendedor && this._rand() < 0.44;
      const usaVestido = esMujer && !esCorredor && this._rand() < 0.72;
      const esLlanero = !esMujer && !esDomiciliario && !esCorredor && (esVendedor || this._rand() < 0.36);

      const colorDelivery =
        COLORES_MALETA_DELIVERY[Math.floor(this._rand() * COLORES_MALETA_DELIVERY.length)];
      const camisa = esDomiciliario
        ? colorDelivery
        : esCorredor
          ? COLORES_DEPORTIVO[Math.floor(this._rand() * COLORES_DEPORTIVO.length)]
          : usaVestido
            ? COLORES_VESTIDO_MUJER[Math.floor(this._rand() * COLORES_VESTIDO_MUJER.length)]
            : esLlanero
              ? COLORES_LLANERO[Math.floor(this._rand() * COLORES_LLANERO.length)]
              : COLORES_CASUAL_HOMBRE[Math.floor(this._rand() * COLORES_CASUAL_HOMBRE.length)];

      const piel = TONOS_PIEL[Math.floor(this._rand() * TONOS_PIEL.length)];
      const pantalon = esCorredor
        ? 0x1d232b
        : usaVestido
          ? piel
          : COLORES_PANTALON[Math.floor(this._rand() * COLORES_PANTALON.length)];
      // Pantorrilla en tono de piel real para runners (pantaloneta) y vestidos veraniegos
      const colorPantorrilla = esCorredor || usaVestido ? piel : pantalon;
      const cabello = COLORES_CABELLO[Math.floor(this._rand() * COLORES_CABELLO.length)];

      const tieneMorral = rol === 'caminante' && !usaVestido && this._rand() < 0.24;
      const colorMaleta = esDomiciliario
        ? colorDelivery
        : COLORES_MORRAL[Math.floor(this._rand() * COLORES_MORRAL.length)];
      const colorBolsa =
        COLORES_BOLSA_COMPRA[Math.floor(this._rand() * COLORES_BOLSA_COMPRA.length)];
      const colorGorra =
        COLORES_DEPORTIVO[Math.floor(this._rand() * COLORES_DEPORTIVO.length)];

      const velBase = esCorredor
        ? 3.3 + this._rand() * 0.85
        : esVendedor
          ? 0.88 + this._rand() * 0.24
          : esDomiciliario
            ? 1.55 + this._rand() * 0.42
            : 1.18 + this._rand() * 0.45;

      return {
        rol,
        tramo,
        s,
        x,
        y: this.mundo.alturaTerreno(x, z) + tramo.yOff,
        z,
        yaw: Math.atan2(-tramo.ux, -tramo.uz),
        velBase,
        velSuave: velBase,
        fase: this._rand() * Math.PI * 2,
        escala: esMujer ? 0.90 + this._rand() * 0.08 : 0.96 + this._rand() * 0.11,
        esMujer,
        usaVestido,
        esLlanero,
        usaBotas: esLlanero || (!esCorredor && !usaVestido && this._rand() < 0.22),
        conCinturon: !usaVestido && !esCorredor,
        conSombrero: esVendedor || (esLlanero && this._rand() < 0.78),
        conGorra: (esCorredor && this._rand() < 0.74) || (esDomiciliario && this._rand() < 0.55),
        conGafas: this._rand() < 0.42,
        esDomiciliario,
        tieneMorral,
        colorMaleta,
        colorGorra,
        colorBolsa,
        llevaBolsa: (esComprador && this._rand() < 0.62) || (esMujer && !esCorredor && this._rand() < 0.35),
        estadoCompra: 'calle',
        tienda: null,
        temporizadorTienda: 2.0 + this._rand() * 5.0,
        camisa,
        pantalon,
        colorPantorrilla,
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

    this._tiempo += dt;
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

    const suavVel = 1 - Math.exp(-Math.min(0.1, dt) * 7.5);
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
            p.velSuave += (p.velBase - p.velSuave) * suavVel;
            const paso = Math.min(dist, p.velSuave * dt);
            p.x += (dxT / dist) * paso;
            p.z += (dzT / dist) * paso;
            p.y = this.mundo.alturaTerreno(p.x, p.z) + 0.41;
            p.yaw = interpolarAngulo(p.yaw, Math.atan2(-dxT, -dzT), Math.min(1, dt * 9));
            p.fase += p.velSuave * dt * 4.5;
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
            p.velSuave += (p.velBase - p.velSuave) * suavVel;
            const paso = Math.min(dist, p.velSuave * dt);
            p.x += (dxS / dist) * paso;
            p.z += (dzS / dist) * paso;
            p.y = this.mundo.alturaTerreno(p.x, p.z) + 0.41;
            p.yaw = interpolarAngulo(p.yaw, Math.atan2(-dxS, -dzS), Math.min(1, dt * 9));
            p.fase += p.velSuave * dt * 4.5;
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

      let velObj = p.pausa > 0 ? 0 : p.velBase;
      if (jugador && velObj > 0) {
        const dJ2 = (jugador.x - p.x) ** 2 + (jugador.z - p.z) ** 2;
        if (dJ2 < 2.6 * 2.6) {
          velObj = 0;
        }
      }

      // Amortiguación exponencial de velocidad para arranques y paradas sin tirones
      p.velSuave += (velObj - p.velSuave) * suavVel;
      if (p.velSuave < 0.02 && velObj === 0) p.velSuave = 0;

      p.s += p.velSuave * dt;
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
      const suavPos = 1 - Math.exp(-Math.min(0.1, dt) * 12);
      p.x += (nx - p.x) * suavPos;
      p.z += (nz - p.z) * suavPos;
      p.y = this.mundo.alturaTerreno(p.x, p.z) + p.tramo.yOff;

      if (p.velSuave > 0.05) {
        const yawObj = Math.atan2(-p.tramo.ux, -p.tramo.uz);
        p.yaw = interpolarAngulo(p.yaw, yawObj, 1 - Math.exp(-Math.min(0.1, dt) * 8.5));
        p.fase += p.velSuave * dt * (p.rol === 'corredor' ? 3.6 : 4.5);
      }
    }

    const n = Math.min(this.peatones.length, this.capacidadMax);
    const ocultarIndice = (inst, idx) => {
      _esc.set(0, 0, 0);
      _quat.identity();
      _pos.set(0, -100, 0);
      _mat4.compose(_pos, _quat, _esc);
      inst.setMatrixAt(idx, _mat4);
    };

    for (let i = 0; i < n; i++) {
      const p = this.peatones[i];
      if (p.estadoCompra === 'adentro') {
        for (const im of [
          this.instTorsoHombre,
          this.instTorsoVestido,
          this.instCinturon,
          this.instPiel,
          this.instCabelloCorto,
          this.instCabelloLargo,
          this.instSombrero,
          this.instGorra,
          this.instGafas,
          this.instMaleta,
          this.instBolsa,
          this.instCarreta,
        ]) {
          ocultarIndice(im, i);
        }
        for (const im of [
          this.instMuslo,
          this.instPantorrilla,
          this.instTenis,
          this.instBotas,
          this.instBrazoSup,
          this.instAntebrazo,
        ]) {
          ocultarIndice(im, i * 2);
          ocultarIndice(im, i * 2 + 1);
        }
        continue;
      }

      const esCorredor = p.rol === 'corredor';
      const esVendedor = p.rol === 'vendedor_carreta';
      const factorMov = THREE.MathUtils.clamp(p.velSuave / Math.max(0.6, p.velBase), 0, 1);
      const sPaso = Math.sin(p.fase);
      const cPaso = Math.cos(p.fase);
      const resp = Math.sin(this._tiempo * 2.0 + i * 0.9);
      const ampCadera = (esCorredor ? 0.78 : 0.48) * factorMov;
      const rebote = Math.abs(sPaso) * (esCorredor ? 0.088 : 0.036) * factorMov + resp * 0.008 * (1 - factorMov);
      const e = p.escala;

      // Torsión natural del torso + inclinación atlética en carrera + balanceo lateral sutil
      const pitchTorso = (esCorredor ? -0.15 : -0.04) * factorMov;
      const yawTorso = p.yaw + sPaso * (esCorredor ? 0.11 : 0.065) * factorMov;
      const rollTorso = -sPaso * 0.028 * factorMov;

      _euler.set(pitchTorso, yawTorso, rollTorso);
      _quat.setFromEuler(_euler);
      _pos.set(p.x, p.y + rebote, p.z);
      _esc.set(e, e, e);
      _mat4.compose(_pos, _quat, _esc);

      if (p.usaVestido) {
        this.instTorsoVestido.setMatrixAt(i, _mat4);
        _cTmp.setHex(p.camisa);
        this.instTorsoVestido.setColorAt(i, _cTmp);
        ocultarIndice(this.instTorsoHombre, i);
      } else {
        this.instTorsoHombre.setMatrixAt(i, _mat4);
        _cTmp.setHex(p.camisa);
        this.instTorsoHombre.setColorAt(i, _cTmp);
        ocultarIndice(this.instTorsoVestido, i);
      }

      if (p.conCinturon) {
        this.instCinturon.setMatrixAt(i, _mat4);
      } else {
        ocultarIndice(this.instCinturon, i);
      }

      // Cabeza ligeramente estabilizada con mirada curiosa cuando el peatón se detiene
      const miradaIdle = Math.sin(this._tiempo * 0.8 + i * 1.7) * 0.18 * (1 - factorMov);
      _euler.set(pitchTorso * 0.3, p.yaw + miradaIdle, 0);
      _quat2.setFromEuler(_euler);
      _mat4.compose(_pos, _quat2, _esc);

      this.instPiel.setMatrixAt(i, _mat4);
      _cTmp.setHex(p.piel);
      this.instPiel.setColorAt(i, _cTmp);

      _cTmp.setHex(p.cabello);
      if (p.esMujer) {
        this.instCabelloLargo.setMatrixAt(i, _mat4);
        this.instCabelloLargo.setColorAt(i, _cTmp);
        ocultarIndice(this.instCabelloCorto, i);
      } else {
        this.instCabelloCorto.setMatrixAt(i, _mat4);
        this.instCabelloCorto.setColorAt(i, _cTmp);
        ocultarIndice(this.instCabelloLargo, i);
      }

      if (p.conSombrero) {
        this.instSombrero.setMatrixAt(i, _mat4);
      } else {
        ocultarIndice(this.instSombrero, i);
      }

      if (p.conGorra) {
        this.instGorra.setMatrixAt(i, _mat4);
        _cTmp.setHex(p.colorGorra);
        this.instGorra.setColorAt(i, _cTmp);
      } else {
        ocultarIndice(this.instGorra, i);
      }

      if (p.conGafas) {
        this.instGafas.setMatrixAt(i, _mat4);
      } else {
        ocultarIndice(this.instGafas, i);
      }

      // Maleta/morral y bolsa siguen el torso
      if (p.esDomiciliario || p.tieneMorral) {
        const em = p.esDomiciliario ? e * 1.02 : e * 0.66;
        _esc.set(em, em, em);
        _mat4.compose(_pos, _quat, _esc);
        this.instMaleta.setMatrixAt(i, _mat4);
        _cTmp.setHex(p.colorMaleta);
        this.instMaleta.setColorAt(i, _cTmp);
        _esc.set(e, e, e);
      } else {
        ocultarIndice(this.instMaleta, i);
      }

      if (p.llevaBolsa) {
        _mat4.compose(_pos, _quat, _esc);
        this.instBolsa.setMatrixAt(i, _mat4);
        _cTmp.setHex(p.colorBolsa);
        this.instBolsa.setColorAt(i, _cTmp);
      } else {
        ocultarIndice(this.instBolsa, i);
      }

      if (esVendedor) {
        _quat2.setFromAxisAngle(_ejeY, p.yaw);
        _pos.set(p.x, p.y, p.z);
        _mat4.compose(_pos, _quat2, _esc);
        this.instCarreta.setMatrixAt(i, _mat4);
      } else {
        ocultarIndice(this.instCarreta, i);
      }

      // Articulación real en 2 segmentos: Cadera -> Rodilla (con flexión orgánica en fase de balanceo)
      const cy = Math.cos(p.yaw);
      const sy = Math.sin(p.yaw);
      const lMuslo = 0.41 * e;
      const caderaY = p.y + rebote + 0.85 * e;

      for (let lado = 0; lado < 2; lado++) {
        const signo = lado === 0 ? -1 : 1;
        const idxP = i * 2 + lado;
        const offX = (p.usaVestido ? 0.088 : 0.102) * signo * e;
        const cxHip = p.x + cy * offX;
        const czHip = p.z - sy * offX;

        const angCadera = sPaso * ampCadera * signo;
        // Flexión de rodilla hacia atrás al levantar la pierna
        const faseRodilla = signo < 0 ? -cPaso : cPaso;
        const flexRodilla = -Math.max(0, faseRodilla) * (esCorredor ? 1.08 : 0.62) * factorMov;

        _pos.set(cxHip, caderaY, czHip);
        _euler.set(angCadera, p.yaw, 0);
        _quat2.setFromEuler(_euler);
        _mat4.compose(_pos, _quat2, _esc);
        this.instMuslo.setMatrixAt(idxP, _mat4);
        _cTmp.setHex(p.pantalon);
        this.instMuslo.setColorAt(idxP, _cTmp);

        // Posición exacta de la rodilla rotada por la cadera
        _vLocal.set(0, -lMuslo, 0).applyQuaternion(_quat2);
        _pos.set(cxHip + _vLocal.x, caderaY + _vLocal.y, czHip + _vLocal.z);
        _euler.set(angCadera + flexRodilla, p.yaw, 0);
        _quat2.setFromEuler(_euler);
        _mat4.compose(_pos, _quat2, _esc);
        this.instPantorrilla.setMatrixAt(idxP, _mat4);
        _cTmp.setHex(p.colorPantorrilla);
        this.instPantorrilla.setColorAt(idxP, _cTmp);

        if (p.usaBotas) {
          this.instBotas.setMatrixAt(idxP, _mat4);
          ocultarIndice(this.instTenis, idxP);
        } else {
          this.instTenis.setMatrixAt(idxP, _mat4);
          ocultarIndice(this.instBotas, idxP);
        }
      }

      // Articulación real en 2 segmentos: Hombro (manga) -> Codo (antebrazo y mano en tono de piel real)
      const lBrazoSup = 0.27 * e;
      const hombroY = p.y + rebote + (p.usaVestido ? 1.35 : 1.38) * e;
      const radioHombro = (p.usaVestido ? 0.185 : 0.212) * e;
      const cyT = Math.cos(yawTorso);
      const syT = Math.sin(yawTorso);

      for (let lado = 0; lado < 2; lado++) {
        const signo = lado === 0 ? -1 : 1;
        const idxB = i * 2 + lado;
        const offX = radioHombro * signo;
        const hx = p.x + cyT * offX;
        const hz = p.z - syT * offX;

        let angHombro;
        let flexCodo;
        if (esVendedor) {
          angHombro = 0.62;
          flexCodo = 0.45;
        } else if (p.llevaBolsa && lado === 1) {
          angHombro = 0.08 + sPaso * 0.06 * factorMov;
          flexCodo = 0.18;
        } else {
          angHombro = -sPaso * (esCorredor ? 0.96 : 0.54) * factorMov * signo;
          const faseCodo = signo < 0 ? -sPaso : sPaso;
          flexCodo = esCorredor
            ? 0.92 + Math.max(0, faseCodo) * 0.42 * factorMov
            : 0.16 + Math.max(0, faseCodo) * 0.34 * factorMov;
        }

        _pos.set(hx, hombroY, hz);
        _euler.set(angHombro, yawTorso, signo * 0.055);
        _quat2.setFromEuler(_euler);
        _mat4.compose(_pos, _quat2, _esc);
        this.instBrazoSup.setMatrixAt(idxB, _mat4);
        _cTmp.setHex(p.camisa);
        this.instBrazoSup.setColorAt(idxB, _cTmp);

        // Posición exacta del codo para unir el antebrazo de piel
        _vLocal.set(0, -lBrazoSup, 0).applyQuaternion(_quat2);
        _pos.set(hx + _vLocal.x, hombroY + _vLocal.y, hz + _vLocal.z);
        _euler.set(angHombro + flexCodo, yawTorso, signo * 0.03);
        _quat2.setFromEuler(_euler);
        _mat4.compose(_pos, _quat2, _esc);
        this.instAntebrazo.setMatrixAt(idxB, _mat4);
        _cTmp.setHex(p.piel);
        this.instAntebrazo.setColorAt(idxB, _cTmp);
      }
    }

    this.instTorsoHombre.count = n;
    this.instTorsoVestido.count = n;
    this.instCinturon.count = n;
    this.instPiel.count = n;
    this.instCabelloCorto.count = n;
    this.instCabelloLargo.count = n;
    this.instSombrero.count = n;
    this.instGorra.count = n;
    this.instGafas.count = n;
    this.instMaleta.count = n;
    this.instBolsa.count = n;
    this.instCarreta.count = n;
    this.instMuslo.count = n * 2;
    this.instPantorrilla.count = n * 2;
    this.instTenis.count = n * 2;
    this.instBotas.count = n * 2;
    this.instBrazoSup.count = n * 2;
    this.instAntebrazo.count = n * 2;

    if (n > 0) {
      for (const im of this.todasInst) im.instanceMatrix.needsUpdate = true;
      for (const im of [
        this.instTorsoHombre,
        this.instTorsoVestido,
        this.instPiel,
        this.instCabelloCorto,
        this.instCabelloLargo,
        this.instGorra,
        this.instMaleta,
        this.instBolsa,
        this.instMuslo,
        this.instPantorrilla,
        this.instBrazoSup,
        this.instAntebrazo,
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
