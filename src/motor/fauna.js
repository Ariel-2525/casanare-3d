import * as THREE from 'three';
import { ANCHO_VIA_3D } from './mallas.js';
import { centroideAnillo, limitesAnillo, puntoEnAnillo } from './proyeccion.js';

const PELAJES_PERRO = [
  0xd69f5c, // dorado llanero
  0x9a643b, // canela cálido
  0xebe0ce, // crema elegante
  0x543e31, // café chocolate
  0xc68649, // miel brillante
];

const PELAJES_CAPIBARA = [
  0x8c6444, // café capibara clásico
  0x9e744e, // canela sabana
  0x7a563b, // castaño ribera
  0xa87e58, // dorado llanero
];

const PELAJES_ARDILLA = [
  0xbd602c, // rojizo canela
  0xa2562b, // castaño cálido
  0xcc7438, // cobrizo boscoso
];

const _cTmp = new THREE.Color();
const _mat4 = new THREE.Matrix4();
const _pos = new THREE.Vector3();
const _esc = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler(0, 0, 0, 'YXZ');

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
          uv.push(u.getX(i) * 2.2, u.getY(i) * 2.2);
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

/**
 * Geometrías esculpidas de alta definición (alta teselación y proporciones orgánicas)
 * para perros, capibaras (chigüiros) y ardillas — frente en -Z local.
 */
function crearGeometriasFaunaHD() {
  // 1. Perro HD (pecho estilizado, cintura atlética, cabeza suave, orejas suaves, cola esponjosa y collar con placa dorada)
  const perroCuerpo = fusionarGeos(
    [
      // Pecho y torso en doble cápsula suave
      {
        geo: new THREE.SphereGeometry(0.175, 16, 12),
        matriz: new THREE.Matrix4()
          .makeTranslation(0, 0.43, -0.14)
          .multiply(new THREE.Matrix4().makeScale(0.95, 1.04, 1.18)),
      },
      {
        geo: new THREE.CapsuleGeometry(0.145, 0.34, 8, 14),
        matriz: new THREE.Matrix4()
          .makeTranslation(0, 0.42, 0.09)
          .multiply(new THREE.Matrix4().makeRotationX(Math.PI * 0.5)),
      },
      // Cuello musculoso y cráneo suave con hocico redondeado
      {
        geo: new THREE.CapsuleGeometry(0.092, 0.16, 6, 12),
        matriz: new THREE.Matrix4()
          .makeTranslation(0, 0.54, -0.25)
          .multiply(new THREE.Matrix4().makeRotationX(0.42)),
      },
      {
        geo: new THREE.SphereGeometry(0.136, 16, 14),
        matriz: new THREE.Matrix4()
          .makeTranslation(0, 0.655, -0.33)
          .multiply(new THREE.Matrix4().makeScale(0.96, 0.96, 1.08)),
      },
      {
        geo: new THREE.CapsuleGeometry(0.060, 0.11, 6, 12),
        matriz: new THREE.Matrix4()
          .makeTranslation(0, 0.618, -0.46)
          .multiply(new THREE.Matrix4().makeRotationX(Math.PI * 0.5)),
      },
      // Orejas suaves elegantes ligeramente caídas a los lados
      {
        geo: new THREE.CapsuleGeometry(0.036, 0.09, 6, 10),
        matriz: new THREE.Matrix4()
          .makeTranslation(-0.115, 0.67, -0.30)
          .multiply(new THREE.Matrix4().makeRotationZ(0.32))
          .multiply(new THREE.Matrix4().makeRotationX(0.15)),
      },
      {
        geo: new THREE.CapsuleGeometry(0.036, 0.09, 6, 10),
        matriz: new THREE.Matrix4()
          .makeTranslation(0.115, 0.67, -0.30)
          .multiply(new THREE.Matrix4().makeRotationZ(-0.32))
          .multiply(new THREE.Matrix4().makeRotationX(0.15)),
      },
      // 4 patas estilizadas con muslos y tobillos
      {
        geo: new THREE.CapsuleGeometry(0.045, 0.25, 6, 10),
        matriz: new THREE.Matrix4().makeTranslation(-0.105, 0.19, -0.20),
      },
      {
        geo: new THREE.CapsuleGeometry(0.045, 0.25, 6, 10),
        matriz: new THREE.Matrix4().makeTranslation(0.105, 0.19, -0.20),
      },
      {
        geo: new THREE.CapsuleGeometry(0.052, 0.24, 6, 10),
        matriz: new THREE.Matrix4().makeTranslation(-0.105, 0.19, 0.22),
      },
      {
        geo: new THREE.CapsuleGeometry(0.052, 0.24, 6, 10),
        matriz: new THREE.Matrix4().makeTranslation(0.105, 0.19, 0.22),
      },
      // Cola curva alegre y esponjosa
      {
        geo: new THREE.CapsuleGeometry(0.040, 0.26, 6, 10),
        matriz: new THREE.Matrix4()
          .makeTranslation(0, 0.56, 0.36)
          .multiply(new THREE.Matrix4().makeRotationX(-0.72)),
      },
    ],
    false,
    true
  );

  const perroDetalle = fusionarGeos(
    [
      // Nariz húmeda negra y ojos brillantes expresivos
      {
        geo: new THREE.SphereGeometry(0.032, 10, 8),
        matriz: new THREE.Matrix4().makeTranslation(0, 0.635, -0.545),
        color: 0x15181c,
      },
      {
        geo: new THREE.SphereGeometry(0.023, 10, 8),
        matriz: new THREE.Matrix4().makeTranslation(-0.068, 0.685, -0.43),
        color: 0x121417,
      },
      {
        geo: new THREE.SphereGeometry(0.023, 10, 8),
        matriz: new THREE.Matrix4().makeTranslation(0.068, 0.685, -0.43),
        color: 0x121417,
      },
      // Collar de cuero rojo elegante con medalla dorada metálica
      {
        geo: new THREE.TorusGeometry(0.112, 0.022, 8, 18),
        matriz: new THREE.Matrix4()
          .makeTranslation(0, 0.525, -0.23)
          .multiply(new THREE.Matrix4().makeRotationX(Math.PI * 0.40)),
        color: 0xd42b24,
      },
      {
        geo: new THREE.CylinderGeometry(0.026, 0.026, 0.012, 12),
        matriz: new THREE.Matrix4()
          .makeTranslation(0, 0.46, -0.34)
          .multiply(new THREE.Matrix4().makeRotationX(Math.PI * 0.5)),
        color: 0xf4c64e,
      },
      // Patitas oscuras suaves
      {
        geo: new THREE.SphereGeometry(0.048, 8, 6),
        matriz: new THREE.Matrix4().makeTranslation(-0.105, 0.04, -0.21),
        color: 0x241e1b,
      },
      {
        geo: new THREE.SphereGeometry(0.048, 8, 6),
        matriz: new THREE.Matrix4().makeTranslation(0.105, 0.04, -0.21),
        color: 0x241e1b,
      },
      {
        geo: new THREE.SphereGeometry(0.050, 8, 6),
        matriz: new THREE.Matrix4().makeTranslation(-0.105, 0.04, 0.21),
        color: 0x241e1b,
      },
      {
        geo: new THREE.SphereGeometry(0.050, 8, 6),
        matriz: new THREE.Matrix4().makeTranslation(0.105, 0.04, 0.21),
        color: 0x241e1b,
      },
    ],
    true,
    false
  );

  // 2. Capibara / Chigüiro HD (cuerpo orgánico robusto 18x14, cabeza esculpida sin aristas, orejitas y pezuñas)
  const capibaraCuerpo = fusionarGeos(
    [
      // Cuerpo barrilado muy suave
      {
        geo: new THREE.SphereGeometry(0.32, 18, 14),
        matriz: new THREE.Matrix4()
          .makeTranslation(0, 0.44, 0.08)
          .multiply(new THREE.Matrix4().makeScale(0.92, 0.88, 1.38)),
      },
      // Hombros y cuello robusto
      {
        geo: new THREE.SphereGeometry(0.24, 16, 12),
        matriz: new THREE.Matrix4()
          .makeTranslation(0, 0.48, -0.20)
          .multiply(new THREE.Matrix4().makeScale(0.96, 0.94, 1.05)),
      },
      // Cabeza característica ancha y redondeada (fusión de cráneo + hocico grueso suave)
      {
        geo: new THREE.SphereGeometry(0.175, 16, 12),
        matriz: new THREE.Matrix4()
          .makeTranslation(0, 0.59, -0.35)
          .multiply(new THREE.Matrix4().makeScale(0.90, 0.88, 1.15)),
      },
      {
        geo: new THREE.CapsuleGeometry(0.118, 0.14, 8, 14),
        matriz: new THREE.Matrix4()
          .makeTranslation(0, 0.555, -0.50)
          .multiply(new THREE.Matrix4().makeRotationX(Math.PI * 0.5))
          .multiply(new THREE.Matrix4().makeScale(1.06, 0.96, 0.94)),
      },
      // Orejitas redondas pequeñas en lo alto de la cabeza
      {
        geo: new THREE.SphereGeometry(0.048, 10, 8),
        matriz: new THREE.Matrix4()
          .makeTranslation(-0.105, 0.735, -0.33)
          .multiply(new THREE.Matrix4().makeScale(0.75, 1.05, 0.85)),
      },
      {
        geo: new THREE.SphereGeometry(0.048, 10, 8),
        matriz: new THREE.Matrix4()
          .makeTranslation(0.105, 0.735, -0.33)
          .multiply(new THREE.Matrix4().makeScale(0.75, 1.05, 0.85)),
      },
      // 4 patas firmes esculpidas
      {
        geo: new THREE.CapsuleGeometry(0.062, 0.22, 6, 10),
        matriz: new THREE.Matrix4().makeTranslation(-0.155, 0.17, -0.18),
      },
      {
        geo: new THREE.CapsuleGeometry(0.062, 0.22, 6, 10),
        matriz: new THREE.Matrix4().makeTranslation(0.155, 0.17, -0.18),
      },
      {
        geo: new THREE.CapsuleGeometry(0.070, 0.22, 6, 10),
        matriz: new THREE.Matrix4().makeTranslation(-0.165, 0.17, 0.28),
      },
      {
        geo: new THREE.CapsuleGeometry(0.070, 0.22, 6, 10),
        matriz: new THREE.Matrix4().makeTranslation(0.165, 0.17, 0.28),
      },
    ],
    false,
    true
  );

  const capibaraDetalle = fusionarGeos(
    [
      // Hocico oscuro satinado redondeado
      {
        geo: new THREE.SphereGeometry(0.088, 12, 10),
        matriz: new THREE.Matrix4()
          .makeTranslation(0, 0.54, -0.605)
          .multiply(new THREE.Matrix4().makeScale(1.18, 0.78, 0.42)),
        color: 0x2c2019,
      },
      // Ojitos tranquilos expresivos con brillo
      {
        geo: new THREE.SphereGeometry(0.025, 10, 8),
        matriz: new THREE.Matrix4().makeTranslation(-0.118, 0.65, -0.45),
        color: 0x12100f,
      },
      {
        geo: new THREE.SphereGeometry(0.025, 10, 8),
        matriz: new THREE.Matrix4().makeTranslation(0.118, 0.65, -0.45),
        color: 0x12100f,
      },
      // Pezuñas oscuras
      {
        geo: new THREE.CylinderGeometry(0.056, 0.062, 0.06, 10),
        matriz: new THREE.Matrix4().makeTranslation(-0.155, 0.03, -0.18),
        color: 0x261d17,
      },
      {
        geo: new THREE.CylinderGeometry(0.056, 0.062, 0.06, 10),
        matriz: new THREE.Matrix4().makeTranslation(0.155, 0.03, -0.18),
        color: 0x261d17,
      },
      {
        geo: new THREE.CylinderGeometry(0.062, 0.068, 0.06, 10),
        matriz: new THREE.Matrix4().makeTranslation(-0.165, 0.03, 0.28),
        color: 0x261d17,
      },
      {
        geo: new THREE.CylinderGeometry(0.062, 0.068, 0.06, 10),
        matriz: new THREE.Matrix4().makeTranslation(0.165, 0.03, 0.28),
        color: 0x261d17,
      },
    ],
    true,
    false
  );

  // 3. Ardilla HD (cuerpo orgánico, pancita crema, ojitos brillantes y gran cola esponjosa en S)
  const ardillaCuerpo = fusionarGeos(
    [
      {
        geo: new THREE.CapsuleGeometry(0.092, 0.18, 8, 12),
        matriz: new THREE.Matrix4()
          .makeTranslation(0, 0.19, 0.0)
          .multiply(new THREE.Matrix4().makeRotationX(Math.PI * 0.42)),
      },
      {
        geo: new THREE.SphereGeometry(0.088, 14, 10),
        matriz: new THREE.Matrix4()
          .makeTranslation(0, 0.295, -0.16)
          .multiply(new THREE.Matrix4().makeScale(0.95, 0.95, 1.12)),
      },
      // Orejitas estilizadas
      {
        geo: new THREE.CapsuleGeometry(0.022, 0.052, 5, 8),
        matriz: new THREE.Matrix4()
          .makeTranslation(-0.052, 0.375, -0.14)
          .multiply(new THREE.Matrix4().makeRotationZ(0.18)),
      },
      {
        geo: new THREE.CapsuleGeometry(0.022, 0.052, 5, 8),
        matriz: new THREE.Matrix4()
          .makeTranslation(0.052, 0.375, -0.14)
          .multiply(new THREE.Matrix4().makeRotationZ(-0.18)),
      },
      // Gran cola esponjosa curva en 3 volúmenes suaves en S
      {
        geo: new THREE.CapsuleGeometry(0.072, 0.16, 6, 10),
        matriz: new THREE.Matrix4()
          .makeTranslation(0, 0.28, 0.19)
          .multiply(new THREE.Matrix4().makeRotationX(-0.62)),
      },
      {
        geo: new THREE.SphereGeometry(0.105, 12, 10),
        matriz: new THREE.Matrix4()
          .makeTranslation(0, 0.43, 0.24)
          .multiply(new THREE.Matrix4().makeScale(0.92, 1.15, 1.05)),
      },
      {
        geo: new THREE.SphereGeometry(0.088, 10, 8),
        matriz: new THREE.Matrix4().makeTranslation(0, 0.53, 0.18),
      },
      // Patas traseras ágiles
      {
        geo: new THREE.SphereGeometry(0.064, 10, 8),
        matriz: new THREE.Matrix4().makeTranslation(-0.072, 0.085, 0.07),
      },
      {
        geo: new THREE.SphereGeometry(0.064, 10, 8),
        matriz: new THREE.Matrix4().makeTranslation(0.072, 0.085, 0.07),
      },
    ],
    false,
    true
  );

  const ardillaDetalle = fusionarGeos(
    [
      // Pancita crema suave
      {
        geo: new THREE.SphereGeometry(0.078, 10, 8),
        matriz: new THREE.Matrix4()
          .makeTranslation(0, 0.16, -0.04)
          .multiply(new THREE.Matrix4().makeScale(0.88, 0.85, 1.25)),
        color: 0xf2e4cc,
      },
      // Ojitos negros brillantes y nariz
      {
        geo: new THREE.SphereGeometry(0.018, 8, 6),
        matriz: new THREE.Matrix4().makeTranslation(-0.056, 0.315, -0.22),
        color: 0x111214,
      },
      {
        geo: new THREE.SphereGeometry(0.018, 8, 6),
        matriz: new THREE.Matrix4().makeTranslation(0.056, 0.315, -0.22),
        color: 0x111214,
      },
      {
        geo: new THREE.SphereGeometry(0.016, 8, 6),
        matriz: new THREE.Matrix4().makeTranslation(0, 0.285, -0.265),
        color: 0x1f1916,
      },
    ],
    true,
    false
  );

  return {
    perroCuerpo,
    perroDetalle,
    capibaraCuerpo,
    capibaraDetalle,
    ardillaCuerpo,
    ardillaDetalle,
  };
}

function interpolarAngulo(a, b, t) {
  let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

export class SistemaFauna {
  constructor(escena, mundo, calidad, envMap = null, texPelaje = null) {
    this.escena = escena;
    this.mundo = mundo;
    this.calidad = calidad;
    this.envMap = envMap;

    this.grupo = new THREE.Group();
    this.grupo.name = 'fauna_urbana_llanera';
    this.escena.add(this.grupo);

    this.capPerros = 26;
    this.capCapibaras = 24;
    this.capArdillas = 22;
    this.objetivoTotal = calidad.maxFauna ?? 34;

    this.geos = crearGeometriasFaunaHD();
    this.matPelaje = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: texPelaje || null,
      roughness: 0.74,
      metalness: 0.02,
      envMap,
      envMapIntensity: 0.45,
    });
    this.matDetalle = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      roughness: 0.24,
      metalness: 0.16,
      envMap,
      envMapIntensity: 1.0,
    });

    this.instPerro = new THREE.InstancedMesh(this.geos.perroCuerpo, this.matPelaje, this.capPerros);
    this.instPerroDet = new THREE.InstancedMesh(this.geos.perroDetalle, this.matDetalle, this.capPerros);
    this.instCapibara = new THREE.InstancedMesh(this.geos.capibaraCuerpo, this.matPelaje, this.capCapibaras);
    this.instCapibaraDet = new THREE.InstancedMesh(this.geos.capibaraDetalle, this.matDetalle, this.capCapibaras);
    this.instArdilla = new THREE.InstancedMesh(this.geos.ardillaCuerpo, this.matPelaje, this.capArdillas);
    this.instArdillaDet = new THREE.InstancedMesh(this.geos.ardillaDetalle, this.matDetalle, this.capArdillas);

    this.todasInst = [
      this.instPerro,
      this.instPerroDet,
      this.instCapibara,
      this.instCapibaraDet,
      this.instArdilla,
      this.instArdillaDet,
    ];

    for (const im of this.todasInst) {
      im.frustumCulled = false;
      im.castShadow = Boolean(calidad.sombras);
      im.count = 0;
      this.grupo.add(im);
    }

    _cTmp.setHex(0xffffff);
    for (let i = 0; i < this.capPerros; i++) this.instPerro.setColorAt(i, _cTmp);
    for (let i = 0; i < this.capCapibaras; i++) this.instCapibara.setColorAt(i, _cTmp);
    for (let i = 0; i < this.capArdillas; i++) this.instArdilla.setColorAt(i, _cTmp);

    this.parques = [];
    this.tramosAcera = [];
    this.perros = [];
    this.capibaras = [];
    this.ardillas = [];

    this._versionRed = -1;
    this._centroCx = null;
    this._centroCz = null;
    this._cooldownRed = 0;
    this._semilla = 9091;
  }

  establecerEntorno(envMap) {
    this.envMap = envMap;
    this.matPelaje.envMap = envMap;
    this.matPelaje.needsUpdate = true;
    this.matDetalle.envMap = envMap;
    this.matDetalle.needsUpdate = true;
  }

  _rand() {
    this._semilla = (this._semilla * 1664525 + 1013904223) >>> 0;
    return this._semilla / 4294967296;
  }

  cambiarCalidad(nuevaCalidad) {
    this.calidad = nuevaCalidad;
    this.objetivoTotal = nuevaCalidad.maxFauna ?? 34;
    for (const im of this.todasInst) {
      im.castShadow = Boolean(nuevaCalidad.sombras);
    }
  }

  reiniciar() {
    this.perros.length = 0;
    this.capibaras.length = 0;
    this.ardillas.length = 0;
    this.parques.length = 0;
    this.tramosAcera.length = 0;
    this._versionRed = -1;
    this._centroCx = null;
    this._centroCz = null;
    this._ocultarInstancias();
  }

  _ocultarInstancias() {
    for (const im of this.todasInst) im.count = 0;
  }

  _reconstruirHabitats(focoX, focoZ) {
    this.parques.length = 0;
    this.tramosAcera.length = 0;
    if (!this.mundo.proyeccion || this.mundo.celdas.size === 0) return;

    const { cx, cz } = this.mundo.proyeccion.celdaDe(focoX, focoZ);
    this._centroCx = cx;
    this._centroCz = cz;
    this._versionRed = this.mundo.versionCeldas;

    for (let dx = -2; dx <= 2; dx++) {
      for (let dz = -2; dz <= 2; dz++) {
        const celda = this.mundo.celdas.get(`${cx + dx}_${cz + dz}`);
        if (!celda) continue;

        for (const [tipo, anillo] of celda.parques || []) {
          if (tipo !== 'parque' && tipo !== 'verde' && tipo !== 'plaza') continue;
          if (!anillo || anillo.length < 3) continue;
          const b = limitesAnillo(anillo);
          const span = Math.max(b.maxX - b.minX, b.maxZ - b.minZ);
          if (span < 10) continue;
          const c = centroideAnillo(anillo);
          this.parques.push({ tipo, anillo, bounds: b, cx: c.x, cz: c.z });
        }

        for (const [tipo, , pts] of celda.vias || []) {
          if (!pts || pts.length < 2) continue;
          if (tipo !== 'primaria' && tipo !== 'secundaria' && tipo !== 'terciaria' && tipo !== 'residencial') {
            continue;
          }
          const despl = (ANCHO_VIA_3D[tipo] || 6.2) * 0.5 + 1.05;
          for (let i = 0; i < pts.length - 1; i++) {
            const ax = pts[i][0], az = pts[i][1];
            const bx = pts[i + 1][0], bz = pts[i + 1][1];
            const l = Math.hypot(bx - ax, bz - az);
            if (l < 8) continue;
            const ux = (bx - ax) / l;
            const uz = (bz - az) / l;
            const nx = -uz * despl;
            const nz = ux * despl;
            this.tramosAcera.push({ x0: ax + nx, z0: az + nz, ux, uz, largo: l });
            this.tramosAcera.push({ x0: ax - nx, z0: az - nz, ux, uz, largo: l });
          }
        }
      }
    }
  }

  _puntoAleatorioEnParque(parque) {
    const b = parque.bounds;
    for (let i = 0; i < 12; i++) {
      const px = b.minX + this._rand() * (b.maxX - b.minX);
      const pz = b.minZ + this._rand() * (b.maxZ - b.minZ);
      if (!puntoEnAnillo(px, pz, parque.anillo)) continue;
      if (this.mundo.puntoDentroDeEdificio(px, pz, 0.8)) continue;
      return { x: px, z: pz };
    }
    return { x: parque.cx, z: parque.cz };
  }

  _elegirParqueCercano(focoX, focoZ) {
    if (this.parques.length === 0) return null;
    const cercanos = [];
    for (let i = 0; i < this.parques.length; i++) {
      const p = this.parques[i];
      const d2 = (p.cx - focoX) ** 2 + (p.cz - focoZ) ** 2;
      if (d2 < 155 * 155) cercanos.push(p);
    }
    const pool = cercanos.length > 0 ? cercanos : this.parques;
    return pool[Math.floor(this._rand() * pool.length)];
  }

  _crearAnimalParque(especie, focoX, focoZ) {
    const parque = this._elegirParqueCercano(focoX, focoZ);
    if (!parque) return null;
    const ini = this._puntoAleatorioEnParque(parque);
    const meta = this._puntoAleatorioEnParque(parque);

    const esCapibara = especie === 'capibara';
    const esArdilla = especie === 'ardilla';
    const pelajes = esCapibara ? PELAJES_CAPIBARA : esArdilla ? PELAJES_ARDILLA : PELAJES_PERRO;

    return {
      especie,
      parque,
      x: ini.x,
      y: this.mundo.alturaTerreno(ini.x, ini.z) + 0.21,
      z: ini.z,
      metaX: meta.x,
      metaZ: meta.z,
      yaw: Math.atan2(-(meta.x - ini.x), -(meta.z - ini.z)),
      vel: esCapibara
        ? 0.58 + this._rand() * 0.35
        : esArdilla
          ? 2.25 + this._rand() * 0.95
          : 1.55 + this._rand() * 0.65,
      fase: this._rand() * Math.PI * 2,
      escala: esCapibara
        ? 0.94 + this._rand() * 0.24
        : esArdilla
          ? 0.90 + this._rand() * 0.24
          : 0.84 + this._rand() * 0.26,
      pelaje: pelajes[Math.floor(this._rand() * pelajes.length)],
      pausa: this._rand() * 2.5,
      enAcera: false,
    };
  }

  _crearPerroAcera(focoX, focoZ) {
    if (this.tramosAcera.length === 0) return null;
    for (let i = 0; i < 12; i++) {
      const tr = this.tramosAcera[Math.floor(this._rand() * this.tramosAcera.length)];
      const s = this._rand() * tr.largo;
      const x = tr.x0 + tr.ux * s;
      const z = tr.z0 + tr.uz * s;
      const d2 = (x - focoX) ** 2 + (z - focoZ) ** 2;
      if (d2 < 8 * 8 || d2 > 145 * 145) continue;
      if (this.mundo.puntoDentroDeEdificio(x, z, 0.5)) continue;
      const dir = this._rand() > 0.5 ? 1 : -1;
      return {
        especie: 'perro',
        parque: null,
        tramo: tr,
        s,
        dir,
        x,
        y: this.mundo.alturaTerreno(x, z) + 0.41,
        z,
        yaw: Math.atan2(-(tr.ux * dir), -(tr.uz * dir)),
        vel: 1.45 + this._rand() * 0.65,
        fase: this._rand() * Math.PI * 2,
        escala: 0.84 + this._rand() * 0.26,
        pelaje: PELAJES_PERRO[Math.floor(this._rand() * PELAJES_PERRO.length)],
        pausa: 0,
        enAcera: true,
      };
    }
    return null;
  }

  _actualizarListaAnimales(lista, dt, focoX, focoZ, jugador) {
    const maxDespawn2 = 190 * 190;
    for (let i = lista.length - 1; i >= 0; i--) {
      const a = lista[i];
      if ((a.x - focoX) ** 2 + (a.z - focoZ) ** 2 > maxDespawn2) {
        lista.splice(i, 1);
        continue;
      }

      if (a.pausa > 0) {
        a.pausa -= dt;
        a.fase += dt * (a.especie === 'capibara' ? 2.2 : 5.0);
        continue;
      }

      if (a.enAcera && a.tramo) {
        a.s += a.vel * a.dir * dt;
        if (a.s <= 0.5 || a.s >= a.tramo.largo - 0.5) {
          a.dir = -a.dir;
          a.pausa = 1.2 + this._rand() * 2.2;
        }
        const nx = a.tramo.x0 + a.tramo.ux * a.s;
        const nz = a.tramo.z0 + a.tramo.uz * a.s;
        a.x = THREE.MathUtils.lerp(a.x, nx, Math.min(1, dt * 8));
        a.z = THREE.MathUtils.lerp(a.z, nz, Math.min(1, dt * 8));
        a.y = this.mundo.alturaTerreno(a.x, a.z) + 0.41;
        a.yaw = interpolarAngulo(a.yaw, Math.atan2(-(a.tramo.ux * a.dir), -(a.tramo.uz * a.dir)), Math.min(1, dt * 8));
        a.fase += a.vel * dt * 5.2;
        continue;
      }

      const dx = a.metaX - a.x;
      const dz = a.metaZ - a.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 1.2) {
        const nuevo = this._puntoAleatorioEnParque(a.parque);
        a.metaX = nuevo.x;
        a.metaZ = nuevo.z;
        a.pausa =
          a.especie === 'capibara'
            ? 2.2 + this._rand() * 4.5
            : a.especie === 'ardilla'
              ? 0.9 + this._rand() * 2.2
              : 1.0 + this._rand() * 2.6;
        continue;
      }

      let vel = a.vel;
      if (jugador && a.especie === 'ardilla') {
        const dJ2 = (jugador.x - a.x) ** 2 + (jugador.z - a.z) ** 2;
        if (dJ2 < 5.0 * 5.0) vel *= 1.65;
      }

      const paso = Math.min(dist, vel * dt);
      const nx = a.x + (dx / dist) * paso;
      const nz = a.z + (dz / dist) * paso;
      if (!this.mundo.puntoDentroDeEdificio(nx, nz, 0.45)) {
        a.x = nx;
        a.z = nz;
      } else {
        const nuevo = this._puntoAleatorioEnParque(a.parque);
        a.metaX = nuevo.x;
        a.metaZ = nuevo.z;
      }
      a.y = this.mundo.alturaTerreno(a.x, a.z) + 0.21;
      a.yaw = interpolarAngulo(a.yaw, Math.atan2(-dx, -dz), Math.min(1, dt * 7));
      a.fase += vel * dt * (a.especie === 'ardilla' ? 7.5 : a.especie === 'capibara' ? 3.8 : 5.4);
    }
  }

  actualizar(dt, focoX, focoZ, jugador = null, camaraY = 10) {
    if (!this.mundo.manifest || this.mundo.celdas.size === 0) return;

    if (camaraY > 420) {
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
      this._reconstruirHabitats(focoX, focoZ);
      this._cooldownRed = 0.7;
    }

    const metaCapibaras = Math.min(this.capCapibaras, Math.round(this.objetivoTotal * 0.36));
    const metaPerros = Math.min(this.capPerros, Math.round(this.objetivoTotal * 0.36));
    const metaArdillas = Math.min(this.capArdillas, Math.round(this.objetivoTotal * 0.28));

    if (this.parques.length > 0) {
      let c = 0;
      while (this.capibaras.length < metaCapibaras && c < 8) {
        const a = this._crearAnimalParque('capibara', focoX, focoZ);
        if (!a) break;
        this.capibaras.push(a);
        c++;
      }
      c = 0;
      while (this.ardillas.length < metaArdillas && c < 8) {
        const a = this._crearAnimalParque('ardilla', focoX, focoZ);
        if (!a) break;
        this.ardillas.push(a);
        c++;
      }
    }

    let cp = 0;
    while (this.perros.length < metaPerros && cp < 8) {
      const a =
        this.parques.length > 0 && this._rand() < 0.55
          ? this._crearAnimalParque('perro', focoX, focoZ)
          : this._crearPerroAcera(focoX, focoZ);
      if (!a) break;
      this.perros.push(a);
      cp++;
    }

    this._actualizarListaAnimales(this.perros, dt, focoX, focoZ, jugador);
    this._actualizarListaAnimales(this.capibaras, dt, focoX, focoZ, jugador);
    this._actualizarListaAnimales(this.ardillas, dt, focoX, focoZ, jugador);

    // 1. Renderizar perros HD
    const nPerros = Math.min(this.perros.length, this.capPerros);
    for (let i = 0; i < nPerros; i++) {
      const a = this.perros[i];
      const mov = a.pausa <= 0 ? 1 : 0;
      const salto = Math.abs(Math.sin(a.fase)) * 0.05 * mov;
      const balanceo = Math.sin(a.fase) * (mov ? 0.08 : 0.03);
      _euler.set(Math.sin(a.fase) * 0.06 * mov, a.yaw, balanceo);
      _quat.setFromEuler(_euler);
      _pos.set(a.x, a.y + salto, a.z);
      _esc.set(a.escala, a.escala, a.escala);
      _mat4.compose(_pos, _quat, _esc);
      this.instPerro.setMatrixAt(i, _mat4);
      this.instPerroDet.setMatrixAt(i, _mat4);
      _cTmp.setHex(a.pelaje);
      this.instPerro.setColorAt(i, _cTmp);
    }
    this.instPerro.count = nPerros;
    this.instPerroDet.count = nPerros;

    // 2. Renderizar capibaras HD (chigüiros)
    const nCap = Math.min(this.capibaras.length, this.capCapibaras);
    for (let i = 0; i < nCap; i++) {
      const a = this.capibaras[i];
      const mov = a.pausa <= 0 ? 1 : 0;
      const cabeceo = mov ? Math.sin(a.fase) * 0.03 : 0.14 + Math.sin(a.fase) * 0.05;
      const pasoY = Math.abs(Math.sin(a.fase)) * 0.025 * mov;
      _euler.set(-cabeceo, a.yaw, Math.sin(a.fase) * 0.04 * mov);
      _quat.setFromEuler(_euler);
      _pos.set(a.x, a.y + pasoY, a.z);
      _esc.set(a.escala, a.escala, a.escala);
      _mat4.compose(_pos, _quat, _esc);
      this.instCapibara.setMatrixAt(i, _mat4);
      this.instCapibaraDet.setMatrixAt(i, _mat4);
      _cTmp.setHex(a.pelaje);
      this.instCapibara.setColorAt(i, _cTmp);
    }
    this.instCapibara.count = nCap;
    this.instCapibaraDet.count = nCap;

    // 3. Renderizar ardillas HD
    const nArd = Math.min(this.ardillas.length, this.capArdillas);
    for (let i = 0; i < nArd; i++) {
      const a = this.ardillas[i];
      const mov = a.pausa <= 0 ? 1 : 0;
      const brinco = Math.abs(Math.sin(a.fase)) * 0.16 * mov;
      const pitch = mov ? Math.cos(a.fase) * 0.24 : 0.12;
      _euler.set(pitch, a.yaw, 0);
      _quat.setFromEuler(_euler);
      _pos.set(a.x, a.y + brinco, a.z);
      _esc.set(a.escala, a.escala, a.escala);
      _mat4.compose(_pos, _quat, _esc);
      this.instArdilla.setMatrixAt(i, _mat4);
      this.instArdillaDet.setMatrixAt(i, _mat4);
      _cTmp.setHex(a.pelaje);
      this.instArdilla.setColorAt(i, _cTmp);
    }
    this.instArdilla.count = nArd;
    this.instArdillaDet.count = nArd;

    for (const im of this.todasInst) {
      if (im.count > 0) im.instanceMatrix.needsUpdate = true;
    }
    for (const im of [this.instPerro, this.instCapibara, this.instArdilla]) {
      if (im.count > 0 && im.instanceColor) im.instanceColor.needsUpdate = true;
    }
  }

  disponer() {
    this.reiniciar();
    for (const g of Object.values(this.geos)) g.dispose();
    this.matPelaje.dispose();
    this.matDetalle.dispose();
    this.escena.remove(this.grupo);
  }
}
