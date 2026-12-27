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

const COLORES_BOLSA_COMPRA = [
  0xff5c8a, // rosa boutique
  0x24b4d9, // azul almacén
  0xf2b92e, // amarillo mercado
  0x27b86a, // verde supermercado
  0xf4f0e4, // papel kraft claro
  0xef6238, // coral tienda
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
  // 1. Torso anatómico (pecho + cintura + hombros redondeados)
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

  // 5. Gorra / visera deportiva para personas haciendo running
  const gorra = fusionarGeos(
    [
      {
        geo: new THREE.SphereGeometry(0.148, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.52),
        matriz: new THREE.Matrix4().makeTranslation(0, 1.63, 0),
      },
      {
        geo: new THREE.BoxGeometry(0.20, 0.024, 0.14),
        matriz: new THREE.Matrix4()
          .makeTranslation(0, 1.64, -0.15)
          .multiply(new THREE.Matrix4().makeRotationX(0.14)),
      },
    ],
    false
  );

  // 6. Gafas de sol oscuras urbanas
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

  // 7. Maleta térmica de repartidor a domicilio / morral (en espalda +Z)
  const maleta = fusionarGeos(
    [
      {
        geo: new THREE.BoxGeometry(0.38, 0.44, 0.32),
        matriz: new THREE.Matrix4().makeTranslation(0, 1.24, 0.28),
      },
    ],
    false
  );

  // 8. Bolsa de compras colorida llevada en la mano al salir de almacenes
  const bolsaCompra = fusionarGeos(
    [
      {
        geo: new THREE.BoxGeometry(0.12, 0.32, 0.26),
        matriz: new THREE.Matrix4().makeTranslation(0.29, 0.68, -0.04),
      },
      {
        geo: new THREE.TorusGeometry(0.06, 0.012, 5, 10, Math.PI),
        matriz: new THREE.Matrix4()
          .makeTranslation(0.29, 0.84, -0.04)
          .multiply(new THREE.Matrix4().makeRotationY(Math.PI * 0.5)),
      },
    ],
    false
  );

  // 9. Carreta ambulante rodante (empujada delante del vendedor en -Z local)
  const carMovPartes = [
    // Cajón de madera cálida lleno de frutas/productos
    {
      geo: new THREE.BoxGeometry(0.86, 0.28, 1.18),
      matriz: new THREE.Matrix4().makeTranslation(0, 0.66, -1.06),
      color: 0xa96c3a,
    },
    {
      geo: new THREE.BoxGeometry(0.92, 0.07, 1.24),
      matriz: new THREE.Matrix4().makeTranslation(0, 0.82, -1.06),
      color: 0x7b4c24,
    },
    // Manijas hacia el vendedor
    {
      geo: new THREE.CylinderGeometry(0.025, 0.025, 0.56, 6),
      matriz: new THREE.Matrix4()
        .makeTranslation(-0.30, 0.84, -0.34)
        .multiply(new THREE.Matrix4().makeRotationX(Math.PI * 0.5)),
      color: 0x2c343d,
    },
    {
      geo: new THREE.CylinderGeometry(0.025, 0.025, 0.56, 6),
      matriz: new THREE.Matrix4()
        .makeTranslation(0.30, 0.84, -0.34)
        .multiply(new THREE.Matrix4().makeRotationX(Math.PI * 0.5)),
      color: 0x2c343d,
    },
    // Sombrilla pequeña de vendedor ambulante
    {
      geo: new THREE.CylinderGeometry(0.024, 0.024, 1.55, 6),
      matriz: new THREE.Matrix4().makeTranslation(0, 1.48, -1.16),
      color: 0xd4dbe0,
    },
    {
      geo: new THREE.ConeGeometry(0.88, 0.34, 8),
      matriz: new THREE.Matrix4().makeTranslation(0, 2.26, -1.16),
      color: 0xea4536,
    },
  ];
  for (const sx of [-0.48, 0.48]) {
    const gr = new THREE.CylinderGeometry(0.30, 0.30, 0.08, 12);
    gr.rotateZ(Math.PI * 0.5);
    carMovPartes.push({
      geo: gr,
      matriz: new THREE.Matrix4().makeTranslation(sx, 0.30, -1.10),
      color: 0x1c2026,
    });
  }
  for (const [fx, fy, fz, fr, colF] of [
    [-0.22, 0.94, -0.82, 0.14, 0xffbd24],
    [0.18, 0.96, -0.86, 0.15, 0xff8a1c],
    [-0.18, 0.96, -1.24, 0.16, 0x2e9448],
    [0.20, 0.94, -1.26, 0.15, 0xe83b2e],
    [0.0, 1.02, -1.04, 0.14, 0xffd630],
  ]) {
    carMovPartes.push({
      geo: new THREE.DodecahedronGeometry(fr, 0),
      matriz: new THREE.Matrix4().makeTranslation(fx, fy, fz),
      color: colF,
    });
  }
  const carretaMovil = fusionarGeos(carMovPartes, true);
  carMovPartes.forEach((p) => p.geo.dispose());

  // 10. Pierna anatómica con cápsula + tenis moderno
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

  // 11. Brazo anatómico con cápsula superior + antebrazo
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

  return {
    torso,
    piel,
    cabello,
    sombrero,
    gorra,
    gafas,
    maleta,
    bolsaCompra,
    carretaMovil,
    pierna,
    brazo,
  };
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

    this.capacidadMax = 112;
    this.objetivoActivos = calidad.maxPeatones ?? 68;

    this.geos = crearGeometriasPeatonHD();
    this.matRopa = new THREE.MeshLambertMaterial({ color: 0xffffff });
    this.matDetalle = new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true });

    this.instTorso = new THREE.InstancedMesh(this.geos.torso, this.matRopa, this.capacidadMax);
    this.instPiel = new THREE.InstancedMesh(this.geos.piel, this.matRopa, this.capacidadMax);
    this.instCabello = new THREE.InstancedMesh(this.geos.cabello, this.matRopa, this.capacidadMax);
    this.instSombrero = new THREE.InstancedMesh(this.geos.sombrero, this.matDetalle, this.capacidadMax);
    this.instGorra = new THREE.InstancedMesh(this.geos.gorra, this.matRopa, this.capacidadMax);
    this.instGafas = new THREE.InstancedMesh(this.geos.gafas, this.matDetalle, this.capacidadMax);
    this.instMaleta = new THREE.InstancedMesh(this.geos.maleta, this.matRopa, this.capacidadMax);
    this.instBolsa = new THREE.InstancedMesh(this.geos.bolsaCompra, this.matRopa, this.capacidadMax);
    this.instCarreta = new THREE.InstancedMesh(this.geos.carretaMovil, this.matDetalle, this.capacidadMax);
    this.instPierna = new THREE.InstancedMesh(this.geos.pierna, this.matRopa, this.capacidadMax * 2);
    this.instBrazo = new THREE.InstancedMesh(this.geos.brazo, this.matRopa, this.capacidadMax * 2);

    this.todasInst = [
      this.instTorso,
      this.instPiel,
      this.instCabello,
      this.instSombrero,
      this.instGorra,
      this.instGafas,
      this.instMaleta,
      this.instBolsa,
      this.instCarreta,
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

        // 1. Andenes de vías y senderos peatonales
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

        // 2. Perímetros internos de parques y plazas para paseantes y runners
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
          // Anillo interior al 76 % del perímetro del parque para correr/caminar sin salirse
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

        // 3. Puertas de almacenes y locales comerciales (para que compradores entren y salgan)
        if (this.puertasComercio.length < 180) {
          for (const ed of celda.edificios || []) {
            if (ed.u !== 'Comercio' && ed.u !== 'Edificación') continue;
            if (ed.u === 'Edificación' && ed.area < 65) continue;
            const ring = ed.anillo;
            if (!ring || ring.length < 3) continue;
            // Tomar la arista más larga como frente comercial y calcular un punto de puerta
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
            // Punto exterior frente a la vitrina y punto ligeramente hacia adentro (umbral)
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
      } else if (rRol < 0.52) {
        rol = 'corredor';
      } else if (rRol < 0.61 && !tramo.esParque) {
        rol = 'vendedor_carreta';
      } else if (rRol < 0.77) {
        rol = 'domiciliario';
      }

      const esDomiciliario = rol === 'domiciliario';
      const esCorredor = rol === 'corredor';
      const esComprador = rol === 'comprador';
      const esVendedor = rol === 'vendedor_carreta';

      const colorDelivery =
        COLORES_MALETA_DELIVERY[Math.floor(this._rand() * COLORES_MALETA_DELIVERY.length)];
      const camisa = esDomiciliario
        ? colorDelivery
        : esCorredor
          ? COLORES_DEPORTIVO[Math.floor(this._rand() * COLORES_DEPORTIVO.length)]
          : COLORES_CAMISA[Math.floor(this._rand() * COLORES_CAMISA.length)];
      const pantalon = esCorredor
        ? 0x1d232b
        : COLORES_PANTALON[Math.floor(this._rand() * COLORES_PANTALON.length)];
      const piel = TONOS_PIEL[Math.floor(this._rand() * TONOS_PIEL.length)];
      const cabello = COLORES_CABELLO[Math.floor(this._rand() * COLORES_CABELLO.length)];
      const tieneMorral = rol === 'caminante' && this._rand() < 0.28;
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
        escala: 0.92 + this._rand() * 0.14,
        conSombrero: esVendedor || (rol === 'caminante' && this._rand() < 0.34),
        conGorra: esCorredor && this._rand() < 0.72,
        conGafas: this._rand() < 0.45,
        esDomiciliario,
        tieneMorral,
        colorMaleta,
        colorGorra,
        colorBolsa,
        llevaBolsa: esComprador && this._rand() < 0.55,
        estadoCompra: 'calle', // calle | entrando | adentro | saliendo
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

      // Ciclo realista de compras: entrar a almacén -> comprar adentro -> salir con bolsa de compras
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
            // Sale del almacén con bolsa de compras nueva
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

      // Pausas naturales (los corredores no se detienen casi; los vendedores paran brevemente a ofrecer)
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

      // Inclinación atlética hacia adelante al hacer running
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

      if (p.conSombrero) {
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
      }

      _cTmp.setHex(p.camisa);
      for (let lado = 0; lado < 2; lado++) {
        const signo = lado === 0 ? -1 : 1;
        const offX = 0.228 * signo * e;
        _pos.set(p.x + cy * offX, p.y + rebote + 1.37 * e, p.z - sy * offX);
        // Vendedor extiende ambos brazos adelante empujando la carreta; corredor bracea enérgicamente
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
    this.instPiel.count = n;
    this.instCabello.count = n;
    this.instSombrero.count = n;
    this.instGorra.count = n;
    this.instGafas.count = n;
    this.instMaleta.count = n;
    this.instBolsa.count = n;
    this.instCarreta.count = n;
    this.instPierna.count = n * 2;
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
    this.matDetalle.dispose();
    this.escena.remove(this.grupo);
  }
}
