import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { aplicarShaderPersonaje } from './efectos.js';
import { cargarGLBConReintento } from './carga.js';

/**
 * Catálogo de modelos 3D GLB reales con esqueleto (SkinnedMesh, licencia CC0 Quaternius).
 * Humanos de proporciones adultas realistas (49 huesos) + animales con animaciones esqueléticas embebidas.
 */
export const CATALOGO_MODELOS = {
  llanero: { archivo: './modelos/llanero.glb', altura: 1.80, rotY: Math.PI },
  hombre_casual: { archivo: './modelos/hombre_casual.glb', altura: 1.77, rotY: Math.PI },
  hombre_urbano: { archivo: './modelos/hombre_urbano.glb', altura: 1.78, rotY: Math.PI },
  hombre_verano: { archivo: './modelos/hombre_verano.glb', altura: 1.76, rotY: Math.PI },
  hombre_elegante: { archivo: './modelos/hombre_elegante.glb', altura: 1.79, rotY: Math.PI },
  hombre_trabajador: { archivo: './modelos/hombre_trabajador.glb', altura: 1.77, rotY: Math.PI },
  mujer_casual: { archivo: './modelos/mujer_casual.glb', altura: 1.68, rotY: Math.PI },
  mujer_elegante: { archivo: './modelos/mujer_elegante.glb', altura: 1.69, rotY: Math.PI },
  mujer_urbana: { archivo: './modelos/mujer_urbana.glb', altura: 1.70, rotY: Math.PI },
  perro_shiba: { archivo: './modelos/perro_shiba.glb', altura: 0.62, rotY: Math.PI },
  perro_husky: { archivo: './modelos/perro_husky.glb', altura: 0.72, rotY: Math.PI },
  zorro: { archivo: './modelos/zorro.glb', altura: 0.48, rotY: Math.PI },
  caballo: { archivo: './modelos/caballo.glb', altura: 1.68, rotY: Math.PI },
};

/**
 * Catálogo de vehículos héroe comprimidos con Meshopt (CC-BY 4.0, ver créditos en README).
 * Todos se normalizan a metros reales (frente en -Z, base de llantas en y = 0).
 */
export const CATALOGO_VEHICULOS = {
  auto_camioneta: {
    archivo: './modelos/auto_camioneta.glb',
    largo: 5.05,
    // El GLB de la Navara trae la parrilla y los faros en +Z. Media vuelta deja el frente en -Z.
    rotY: Math.PI,
    pintura: ['navara'],
    vidrio: ['glass1', 'glass2', 'glass3', '9___default'],
    faroDel: [],
    faroTras: [],
    cromo: ['mat57', 'mat58', 'mat59'],
    alturaTechoTaxi: 1.88,
  },
  auto_deportivo: {
    archivo: './modelos/auto_deportivo.glb',
    largo: 4.36,
    rotY: Math.PI,
    pintura: ['car_paint'],
    vidrio: ['window_glass'],
    faroDel: ['lampu'],
    faroTras: [],
    cromo: ['velg', 'material.001'],
    alturaTechoTaxi: 1.38,
  },
};

/**
 * Catálogo de flota de tráfico instanciado (Kenney Car Kit, CC0 1.0, ultra ligero para Android/PC).
 */
export const CATALOGO_TRAFICO_GLB = {
  // `pintura` es la casilla [columna, fila] del atlas 8×4 que corresponde a la carrocería
  trafico_sedan: { archivo: './modelos/trafico_sedan.glb', largo: 4.32, rotY: Math.PI, pintura: [5, 1] },
  trafico_suv: { archivo: './modelos/trafico_suv.glb', largo: 4.65, rotY: Math.PI, pintura: [2, 1] },
  trafico_deportivo: { archivo: './modelos/trafico_deportivo.glb', largo: 4.38, rotY: Math.PI, pintura: [5, 1] },
  trafico_furgon: { archivo: './modelos/trafico_furgon.glb', largo: 5.12, rotY: Math.PI, pintura: [2, 1] },
};

const _loader = new GLTFLoader();
if (MeshoptDecoder?.supported) _loader.setMeshoptDecoder(MeshoptDecoder);

const _meshoptListo = Promise.resolve(MeshoptDecoder?.ready).catch(() => {});
const _cache = new Map();
const _promesas = new Map();
const _cacheVehiculos = new Map();
const _promesasVehiculos = new Map();
const _cacheTrafico = new Map();
const _promesasTrafico = new Map();

const _axisX = new THREE.Vector3(1, 0, 0);
const _axisY = new THREE.Vector3(0, 1, 0);
const _axisZ = new THREE.Vector3(0, 0, 1);
const _qTmpA = new THREE.Quaternion();
const _qTmpB = new THREE.Quaternion();
const _qTmpC = new THREE.Quaternion();

/**
 * Suaviza normales en mallas GLB / SkinnedMesh exportadas con facetas planas
 * promediando las normales de vértices que comparten la misma posición 3D,
 * sin alterar índices, UVs ni pesos de skinning.
 */
function suavizarNormalesMalla(geo) {
  if (!geo || !geo.attributes?.position) return;
  if (!geo.attributes.normal) geo.computeVertexNormals();
  const pos = geo.attributes.position;
  const norm = geo.attributes.normal;
  const n = pos.count;
  if (n === 0) return;

  const mapa = new Map();
  const claves = new Array(n);

  for (let i = 0; i < n; i++) {
    const k = `${Math.round(pos.getX(i) * 2000)}_${Math.round(pos.getY(i) * 2000)}_${Math.round(pos.getZ(i) * 2000)}`;
    claves[i] = k;
    let acc = mapa.get(k);
    if (!acc) {
      acc = [0, 0, 0];
      mapa.set(k, acc);
    }
    acc[0] += norm.getX(i);
    acc[1] += norm.getY(i);
    acc[2] += norm.getZ(i);
  }

  for (let i = 0; i < n; i++) {
    const acc = mapa.get(claves[i]);
    const len = Math.hypot(acc[0], acc[1], acc[2]);
    if (len > 1e-6) {
      norm.setXYZ(i, acc[0] / len, acc[1] / len, acc[2] / len);
    }
  }
  norm.needsUpdate = true;
}

/**
 * Fusiona todas las piezas con esqueleto de un modelo en una sola SkinnedMesh.
 * Cada vértice guarda el índice de su material original (`aRanura`) y la instancia
 * resuelve el color con una paleta uniforme, de modo que un personaje cuesta una
 * sola llamada de dibujo y un único esqueleto.
 */
export function fusionarMallasEsqueleto(escena) {
  escena.updateMatrixWorld(true);
  const piezas = [];
  escena.traverse((o) => {
    if (o.isSkinnedMesh) piezas.push(o);
  });
  if (piezas.length < 2) return null;
  const base = piezas[0];
  const huesos = base.skeleton.bones;
  const indiceHueso = new Map(huesos.map((h, i) => [h, i]));
  for (const pz of piezas) {
    const g = pz.geometry;
    if (Array.isArray(pz.material) || pz.material.map || pz.material.transparent) return null;
    if (!g.attributes.skinIndex || !g.attributes.skinWeight || !g.attributes.normal) return null;
    for (let i = 0; i < pz.skeleton.bones.length; i++) {
      const j = indiceHueso.get(pz.skeleton.bones[i]);
      if (j === undefined) return null;
      const a = pz.skeleton.boneInverses[i].elements;
      const b = base.skeleton.boneInverses[j].elements;
      for (let e = 0; e < 16; e++) if (Math.abs(a[e] - b[e]) > 1e-4) return null;
    }
  }

  const ranuras = [];
  const porNombre = new Map();
  let nV = 0;
  let nI = 0;
  for (const pz of piezas) {
    const g = pz.geometry;
    nV += g.attributes.position.count;
    nI += g.index ? g.index.count : g.attributes.position.count;
  }
  const pos = new Float32Array(nV * 3);
  const nor = new Float32Array(nV * 3);
  const sIdx = new Uint16Array(nV * 4);
  const sW = new Float32Array(nV * 4);
  const ranura = new Float32Array(nV);
  const idx = new Uint32Array(nI);
  const baseInv = base.bindMatrix.clone().invert();
  const m = new THREE.Matrix4();
  const nm = new THREE.Matrix3();
  const v = new THREE.Vector3();
  let ov = 0;
  let oi = 0;
  const huesosMano = new Set();
  base.skeleton.bones.forEach((h, i) => {
    if (/^(hand|index|middle|ring|pinky|thumb)/i.test(h.name.replace(/[._]/g, ''))) huesosMano.add(i);
  });
  let ranuraPiel = -1;
  if (huesosMano.size) {
    const piel = piezas.find((pz) => (pz.material.name || '').toLowerCase() === 'skin');
    ranuraPiel = ranuras.length;
    porNombre.set('skin', ranuraPiel);
    ranuras.push({ nombre: 'skin', color: piel ? piel.material.color.clone() : new THREE.Color(0xd69b72) });
  }
  for (const pz of piezas) {
    const g = pz.geometry;
    const mat = pz.material;
    const nombre = (mat.name || '').toLowerCase();
    let r = porNombre.get(nombre);
    if (r === undefined) {
      r = ranuras.length;
      porNombre.set(nombre, r);
      ranuras.push({ nombre, color: mat.color.clone() });
    }
    m.multiplyMatrices(baseInv, pz.bindMatrix);
    nm.getNormalMatrix(m);
    const remap = pz.skeleton.bones.map((h) => indiceHueso.get(h));
    const { position: P, normal: N, skinIndex: SI, skinWeight: SW } = g.attributes;
    for (let i = 0; i < P.count; i++) {
      const k = ov + i;
      v.fromBufferAttribute(P, i).applyMatrix4(m).toArray(pos, k * 3);
      v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize().toArray(nor, k * 3);
      for (let c = 0; c < 4; c++) {
        sIdx[k * 4 + c] = remap[SI.getComponent(i, c)] ?? 0;
        sW[k * 4 + c] = SW.getComponent(i, c);
      }
      // Las manos vienen pintadas como tela o guante: los vértices de la mano pasan a piel.
      let ranuraVert = r;
      if (ranuraPiel >= 0 && nombre !== 'skin') {
        let pesoMano = 0;
        for (let c = 0; c < 4; c++) if (huesosMano.has(sIdx[k * 4 + c])) pesoMano += sW[k * 4 + c];
        if (pesoMano > 0.35) ranuraVert = ranuraPiel;
      }
      ranura[k] = ranuraVert;
    }
    if (g.index) {
      for (let i = 0; i < g.index.count; i++) idx[oi++] = g.index.getX(i) + ov;
    } else {
      for (let i = 0; i < P.count; i++) idx[oi++] = i + ov;
    }
    ov += P.count;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setAttribute('skinIndex', new THREE.BufferAttribute(sIdx, 4));
  geo.setAttribute('skinWeight', new THREE.BufferAttribute(sW, 4));
  geo.setAttribute('aRanura', new THREE.BufferAttribute(ranura, 1));
  geo.setIndex(new THREE.BufferAttribute(nV > 65535 ? idx : Uint16Array.from(idx), 1));
  geo.computeBoundingSphere();

  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.62, metalness: 0.04 });
  mat.name = 'fusionado';
  for (const pz of piezas) {
    if (pz !== base) pz.parent.remove(pz);
    pz.geometry.dispose();
  }
  base.geometry = geo;
  base.material = mat;
  escena.updateMatrixWorld(true);
  base.skeleton.update();
  base.computeBoundingSphere();
  base.boundingSphere.radius *= 1.5;
  geo.userData.esfera = base.boundingSphere.clone();
  return ranuras;
}

/**
 * Carga y normaliza una plantilla GLB en caché (una sola descarga por archivo).
 */
export function cargarPlantillaModelo(clave) {
  if (_cache.has(clave)) return Promise.resolve(_cache.get(clave));
  if (_promesas.has(clave)) return _promesas.get(clave);

  const info = CATALOGO_MODELOS[clave];
  if (!info) return Promise.reject(new Error(`Modelo desconocido: ${clave}`));

  const prom = new Promise((resolve, reject) => {
    cargarGLBConReintento(_loader, info.archivo).then(
      (gltf) => {
        const escena = gltf.scene;
        escena.traverse((o) => {
          if (o.isMesh && o.geometry) {
            suavizarNormalesMalla(o.geometry);
          }
        });
        escena.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(escena);
        const tam = new THREE.Vector3();
        box.getSize(tam);
        const escalaBase = tam.y > 0.05 ? info.altura / tam.y : 1;
        const offsetY = -box.min.y * escalaBase;
        const ranuras = fusionarMallasEsqueleto(escena);

        const plantilla = {
          clave,
          ranuras,
          scene: escena,
          animations: gltf.animations || [],
          escalaBase,
          offsetY,
          rotY: info.rotY ?? Math.PI,
        };
        _cache.set(clave, plantilla);
        _promesas.delete(clave);
        resolve(plantilla);
      },
      (err) => {
        _promesas.delete(clave);
        reject(err);
      }
    ).catch((err) => {
      _promesas.delete(clave);
      reject(err);
    });
  });

  _promesas.set(clave, prom);
  return prom;
}

export function precargarModelos(claves) {
  return Promise.allSettled(claves.map((k) => cargarPlantillaModelo(k)));
}

export function buscarClip(animations, nombresPreferidos) {
  if (!animations || animations.length === 0) return null;
  for (const pref of nombresPreferidos) {
    const exacto = animations.find((a) => a.name.toLowerCase() === pref.toLowerCase());
    if (exacto) return exacto;
  }
  for (const pref of nombresPreferidos) {
    const pLow = pref.toLowerCase();
    const parcial = animations.find((a) => {
      const n = a.name.toLowerCase();
      return n.endsWith(`|${pLow}`) || n.endsWith(`_${pLow}`) || n.includes(pLow);
    });
    if (parcial) return parcial;
  }
  return animations[0] || null;
}

/**
 * Animador esquelético anatómico para los modelos humanos realistas de 49 huesos (SkinnedMesh).
 * Transforma los ejes del personaje (X=flexión/extensión, Y=giro, Z=abducción) al espacio local
 * del padre de cada hueso en pose de reposo, garantizando deformación orgánica exacta en
 * brazos, codos, piernas, rodillas, tobillos, cadera, columna y cabeza.
 */
function crearAnimadorEsqueletoHumano(clon) {
  // Medir ejes exactos en el espacio del modelo sin rotar (frente = +Z, izq = +X, arriba = +Y)
  const rotPrev = clon.rotation.y;
  const escPrev = clon.scale.clone();
  const posPrev = clon.position.clone();
  clon.rotation.set(0, 0, 0);
  clon.scale.set(1, 1, 1);
  clon.position.set(0, 0, 0);
  clon.updateMatrixWorld(true);

  const nombres = [
    'Hips',
    'Abdomen',
    'Torso',
    'Chest',
    'Neck',
    'Head',
    'ShoulderL',
    'UpperArmL',
    'LowerArmL',
    'HandL',
    'ShoulderR',
    'UpperArmR',
    'LowerArmR',
    'HandR',
    'UpperLegL',
    'LowerLegL',
    'FootL',
    'UpperLegR',
    'LowerLegR',
    'FootR',
  ];

  const dedos = [];
  for (const lado of ['L', 'R']) {
    const s = lado === 'L' ? 1 : -1;
    [['Index', 0.8, 0.05], ['Middle', 1, 0], ['Ring', 1.12, -0.04], ['Pinky', 1.25, -0.08]].forEach(([d, k, abre]) => {
      dedos.push({ n: `${d}2${lado}`, s, k, abre });
      dedos.push({ n: `${d}3${lado}`, s, k: k * 1.15, abre: 0 });
    });
  }
  for (const d of dedos) nombres.push(d.n);
  nombres.push('Thumb2L', 'Thumb2R');

  const rig = {};
  const qInvParent = new THREE.Quaternion();

  clon.traverse((o) => {
    if (!o.isBone) return;
    const normNombre = o.name.replace(/[._]/g, '');
    if (!nombres.includes(normNombre)) return;

    if (o.parent) {
      o.parent.getWorldQuaternion(qInvParent).invert();
    } else {
      qInvParent.identity();
    }

    rig[normNombre] = {
      bone: o,
      qRest: o.quaternion.clone(),
      pRest: o.position.clone(),
      axX: _axisX.clone().applyQuaternion(qInvParent).normalize(),
      axY: _axisY.clone().applyQuaternion(qInvParent).normalize(),
      axZ: _axisZ.clone().applyQuaternion(qInvParent).normalize(),
    };
  });

  // Restaurar transform del contenedor
  clon.rotation.y = rotPrev;
  clon.scale.copy(escPrev);
  clon.position.copy(posPrev);
  clon.updateMatrixWorld(true);

  // Orden Rx * Ry * Rz: primero Rz baja el brazo desde pose T, luego Ry orienta hacia delante y Rx balancea adelante/atrás
  const aplicar = (nombre, rx, ry, rz) => {
    const b = rig[nombre];
    if (!b) return;
    _qTmpA.identity();
    if (rx) {
      _qTmpB.setFromAxisAngle(b.axX, rx);
      _qTmpA.multiply(_qTmpB);
    }
    if (ry) {
      _qTmpB.setFromAxisAngle(b.axY, ry);
      _qTmpA.multiply(_qTmpB);
    }
    if (rz) {
      _qTmpB.setFromAxisAngle(b.axZ, rz);
      _qTmpA.multiply(_qTmpB);
    }
    b.bone.quaternion.copy(_qTmpA).multiply(b.qRest);
  };

  // En la pose T la palma mira hacia abajo: girar sobre Z curva los dedos hacia la palma.
  let curvaDedos = -1;
  const posarDedos = (curva) => {
    if (Math.abs(curva - curvaDedos) < 0.01) return;
    curvaDedos = curva;
    for (const d of dedos) aplicar(d.n, 0, -d.abre * d.s, -curva * d.k * d.s);
    aplicar('Thumb2L', 0, 0.12, -curva * 0.6);
    aplicar('Thumb2R', 0, -0.12, curva * 0.6);
  };

  let estado = 'idle';
  let timeScale = 1.0;
  let pesoWalk = 0;
  let pesoRun = 0;
  let pesoCarry = 0;
  let pesoSit = 0;
  let pesoDrive = 0;
  let pesoMoto = 0;
  let fase = Math.random() * Math.PI * 2;
  let tiempo = Math.random() * 10;
  let fasePedalExt = null;
  let giroExt = 0;

  const baseClonY = clon.position.y;
  const baseClonX = clon.position.x;

  // Curva biomecánica humana real (choque de talón -> amortiguación -> apoyo medio -> despegue -> flexión de rodilla en balanceo)
  const curvaPierna = (ph, wWalk, wRun) => {
    const mov = Math.min(1, wWalk + wRun);
    if (mov < 0.005) return { muslo: 0, rodilla: 0, pie: 0 };
    const t = (((ph / (Math.PI * 2)) % 1) + 1) % 1;
    const c0 = Math.cos(ph);
    const s2 = Math.sin(ph * 2 - 0.5);

    const ampAdel = 0.46 * wWalk + 1.0 * wRun;
    const ampAtras = 0.34 * wWalk + 0.66 * wRun;
    const amp = ampAtras + (ampAdel - ampAtras) * (0.5 + 0.5 * c0);
    const muslo =
      -c0 * amp -
      s2 * (0.045 * wWalk + 0.085 * wRun) -
      (0.05 * wWalk + 0.14 * wRun);

    const gauss = (centro, ancho) => {
      let d = t - centro;
      if (d > 0.5) d -= 1;
      if (d < -0.5) d += 1;
      return Math.exp(-(d * d) / (2 * ancho * ancho));
    };

    // Doble pico anatómico de rodilla: amortiguación suave tras choque de talón + flexión amplia en fase de balanceo
    const picoCarga = gauss(0.14, 0.095) * (0.2 * wWalk + 0.36 * wRun);
    const picoSwing = gauss(0.72, 0.15) * (0.78 * wWalk + 1.35 * wRun);
    const rodilla = (0.05 * wWalk + 0.12 * wRun) + picoCarga + picoSwing;

    // Tobillo con dorsiflexión en contacto y empuje plantar al despegar
    const empuje = gauss(0.52, 0.095) * (0.38 * wWalk + 0.54 * wRun);
    const talon = gauss(0.02, 0.085) * (-0.18 * wWalk - 0.14 * wRun);
    const despeje = gauss(0.76, 0.11) * (-0.16 * wWalk - 0.22 * wRun);
    // El tobillo compensa la inclinación de la pierna para que el pie apoye plano.
    const apoyo = gauss(0.25, 0.16);
    const pie = empuje + talon + despeje - (muslo + rodilla) * (0.35 + 0.45 * apoyo);

    return { muslo, rodilla, pie };
  };

  // Pose de los deportistas del parque de skate.
  let pose = null;
  const posarDeportista = (dt) => {
    tiempo += Math.min(0.1, dt);
    const { tipo, fase: ph = 0, aire = 0, giro = 0 } = pose;
    const s = Math.sin(ph), c = Math.cos(ph);
    const pierna = (l, muslo, rodilla, abre = 0) => {
      const sg = l === 'L' ? -1 : 1;
      aplicar(`UpperLeg${l}`, muslo, 0, sg * abre);
      aplicar(`LowerLeg${l}`, rodilla, 0, 0);
      aplicar(`Foot${l}`, -(muslo + rodilla), 0, 0);
    };
    // Flexión común: las piernas se doblan y el cuerpo baja lo que acortan.
    const flex = (tipo === 'bmx' ? 0.55 : tipo === 'patines' ? 0.45 : tipo === 'scooter' ? 0.18 : 0.35) + aire * 0.55;
    const caida = 0.9 * (1 - Math.cos(flex * 0.5));
    clon.position.x = baseClonX;
    clon.position.y = baseClonY - caida + (tipo === 'bmx' ? 0.12 : 0);
    const incl = (tipo === 'bmx' ? 0.55 : tipo === 'patines' ? 0.35 : tipo === 'scooter' ? 0.15 : 0.3) + aire * 0.15;
    aplicar('Hips', 0, 0, -giro * 0.08);
    aplicar('Abdomen', incl * 0.4, 0, 0);
    aplicar('Torso', incl * 0.35, 0, 0);
    aplicar('Chest', incl * 0.25, 0, 0);
    const mira = tipo === 'skate' ? 1.1 : 0;
    aplicar('Neck', -incl * 0.45, mira * 0.45 + giro * 0.15, 0);
    aplicar('Head', -incl * 0.4, mira * 0.55 + giro * 0.2, 0);
    const m0 = -flex * 0.5 - 0.1, r0 = flex;
    if (tipo === 'bmx') {
      pierna('L', m0 - 0.35 - s * 0.25 * (1 - aire), r0 + 0.4 + c * 0.2 * (1 - aire), 0.08);
      pierna('R', m0 - 0.35 + s * 0.25 * (1 - aire), r0 + 0.4 - c * 0.2 * (1 - aire), 0.08);
    } else if (tipo === 'patines') {
      const k = 1 - aire;
      pierna('L', m0 - s * 0.35 * k, r0 + Math.max(0, c) * 0.4 * k, 0.08 + Math.max(0, -s) * 0.25 * k);
      pierna('R', m0 + s * 0.35 * k, r0 + Math.max(0, -c) * 0.4 * k, 0.08 + Math.max(0, s) * 0.25 * k);
    } else {
      // Impulso ocasional con la pierna de atrás.
      const imp = (1 - aire) * Math.max(0, Math.sin(ph * 0.5)) ** 2 * 0.5;
      const abre = tipo === 'skate' ? 0.16 : 0.04;
      pierna('L', m0, r0 + 0.1, abre);
      pierna('R', m0 + imp, r0 + 0.1 + imp * 0.6, abre);
    }
    if (tipo === 'bmx' || tipo === 'scooter') {
      const alto = tipo === 'bmx' ? 0.45 : 0.55;
      aplicar('ShoulderL', 0.04, -0.16, -0.06);
      aplicar('ShoulderR', 0.04, 0.16, 0.06);
      aplicar('UpperArmL', alto, -1.25, -0.28);
      aplicar('UpperArmR', alto, 1.25, 0.28);
      aplicar('LowerArmL', -0.3, -0.12, 0);
      aplicar('LowerArmR', -0.3, 0.12, 0);
      posarDedos(0.85);
    } else {
      const abrir = tipo === 'skate' ? 0.75 - aire * 0.45 : 1.05 - aire * 0.6;
      const vaiven = tipo === 'patines' ? s * 0.4 * (1 - aire) : Math.sin(tiempo * 1.7) * 0.08;
      aplicar('ShoulderL', 0, 0, -0.08);
      aplicar('ShoulderR', 0, 0, 0.08);
      aplicar('UpperArmL', vaiven, -0.2, -abrir);
      aplicar('UpperArmR', -vaiven, 0.2, abrir);
      aplicar('LowerArmL', 0, -0.35, 0);
      aplicar('LowerArmR', 0, 0.35, 0);
      posarDedos(0.2);
    }
    aplicar('HandL', 0, 0, 0);
    aplicar('HandR', 0, 0, 0);
  };

  const actualizarPose = (dt) => {
    if (pose) { posarDeportista(dt); return; }
    const d = Math.min(0.1, dt);
    tiempo += d;
    // Transición más lenta entre reposo, caminata y carrera para que el cambio no salte
    const suav = 1 - Math.exp(-d * 5.2);

    const objWalk = estado === 'walk' || estado === 'walk_carry' ? 1 : 0;
    const objRun = estado === 'run' ? 1 : 0;
    const objCarry = estado === 'walk_carry' ? 1 : 0;
    const objSit = estado === 'sit' ? 1 : 0;
    const objDrive = estado === 'drive' ? 1 : 0;
    const objMoto = estado === 'moto' ? 1 : 0;

    pesoWalk += (objWalk - pesoWalk) * suav;
    pesoRun += (objRun - pesoRun) * suav;
    pesoCarry += (objCarry - pesoCarry) * suav;
    pesoSit += (objSit - pesoSit) * suav;
    pesoDrive += (objDrive - pesoDrive) * suav;
    pesoMoto += (objMoto - pesoMoto) * suav;

    const mov = Math.min(1, pesoWalk + pesoRun);
    const idleW = Math.max(0, 1 - mov - pesoSit - pesoDrive - pesoMoto);
    const mezclaRun = mov > 0.001 ? pesoRun / (pesoWalk + pesoRun) : 0;
    const freq = (6.2 + 3.6 * mezclaRun) * Math.max(0.5, timeScale);
    fase = (fase + d * (mov > 0.03 ? freq : 1.45)) % (Math.PI * 2000);

    const c = Math.cos(fase);
    const s = Math.sin(fase);
    const c2 = Math.cos(fase * 2);
    const resp = Math.sin(tiempo * 1.9);
    const vaivenIdle = Math.sin(tiempo * 0.62);

    // 1. Cadera / pelvis: desplazamiento lateral real de peso + descenso suave en apoyo doble + contrapposto en reposo
    const bobY =
      (-c2 * 0.5 + 0.5) * (0.028 * pesoWalk + 0.075 * pesoRun) -
      (0.018 * pesoWalk + 0.042 * pesoRun) +
      resp * 0.006 * idleW;
    const shiftX =
      s * (0.024 * pesoWalk + 0.018 * pesoRun) +
      vaivenIdle * 0.016 * idleW;

    clon.position.x = baseClonX + shiftX * (1 - pesoSit) * (1 - pesoDrive) * (1 - pesoMoto);
    clon.position.y = baseClonY + bobY - 0.02 * pesoSit - 0.18 * pesoDrive - 0.06 * pesoMoto;

    const inclColumna =
      0.07 * pesoWalk +
      0.27 * pesoRun +
      0.52 * pesoSit +
      0.16 * pesoDrive +
      0.56 * pesoMoto +
      0.03 * idleW;

    const yawPelvis = -c * (0.1 * pesoWalk + 0.16 * pesoRun) + vaivenIdle * 0.04 * idleW;
    const tiltPelvis =
      s * (0.048 * pesoWalk + 0.064 * pesoRun) +
      (pesoSit > 0.45 && fasePedalExt !== null ? Math.sin(fasePedalExt) * 0.045 : 0) +
      vaivenIdle * 0.035 * idleW;

    if (rig.Hips) {
      aplicar(
        'Hips',
        0.05 * mov - 0.08 * pesoSit - 0.14 * pesoDrive - 0.06 * pesoMoto,
        yawPelvis,
        tiltPelvis
      );
    }

    // 2. Columna flexible en 3 segmentos (Abdomen, Torso, Chest) con contrarrotación orgánica estilo GTA VI
    const contraYaw = c * (0.12 * pesoWalk + 0.19 * pesoRun) - vaivenIdle * 0.03 * idleW;
    const contraTilt = -s * (0.036 * pesoWalk + 0.046 * pesoRun) - vaivenIdle * 0.022 * idleW;
    const reboteTorso = Math.sin(fase * 2 - 0.4) * (0.022 * pesoWalk + 0.045 * pesoRun);

    aplicar(
      'Abdomen',
      inclColumna * 0.42 + reboteTorso + resp * 0.012 * idleW,
      contraYaw * 0.40,
      contraTilt * 0.55
    );
    aplicar(
      'Torso',
      inclColumna * 0.36 + resp * 0.018 * idleW,
      contraYaw * 0.62,
      contraTilt * 0.65
    );
    aplicar(
      'Chest',
      inclColumna * 0.22 - resp * 0.016 * idleW,
      contraYaw * 0.48,
      contraTilt * 0.35
    );

    // 3. Cuello y cabeza: estabilización natural de mirada + giro sutil hacia la curva
    const miradaIdle = (Math.sin(tiempo * 0.55) * 0.16 + Math.sin(tiempo * 0.27) * 0.09) * idleW;
    const giroMirada = THREE.MathUtils.clamp(giroExt * 0.24, -0.35, 0.35);
    aplicar(
      'Neck',
      -inclColumna * 0.52,
      miradaIdle * 0.42 - contraYaw * 0.55 + giroMirada * 0.45,
      -contraTilt * 0.5
    );
    aplicar(
      'Head',
      -inclColumna * 0.38 + Math.sin(tiempo * 0.85) * 0.025 * idleW,
      miradaIdle * 0.58 - contraYaw * 0.45 + giroMirada * 0.55,
      -contraTilt * 0.4
    );

    // 4. Piernas: bicicleta sincronizada 1:1 con bielas/pedales o caminata/carrera biomecánica real
    if (pesoMoto > 0.45) {
      // Muslos abiertos abrazando el tanque (signo Z positivo en L / negativo en R por rotación Y=PI del rig),
      // rodillas flexionadas hacia atrás y botas apoyadas sobre los estribos.
      aplicar('UpperLegL', -0.88, -0.14, 0.24);
      aplicar('UpperLegR', -0.88, 0.14, -0.24);
      aplicar('LowerLegL', 1.36, 0, -0.06);
      aplicar('LowerLegR', 1.36, 0, 0.06);
      aplicar('FootL', -0.26, 0, 0);
      aplicar('FootR', -0.26, 0, 0);
    } else if (pesoSit > 0.45 || pesoDrive > 0.45) {
      const phP = fasePedalExt !== null ? fasePedalExt : fase * 1.15;
      const pedL = pesoSit > 0.45 ? Math.sin(phP) : 0;
      const pedR = pesoSit > 0.45 ? Math.sin(phP + Math.PI) : 0;
      const cosL = pesoSit > 0.45 ? Math.cos(phP) : 0;
      const cosR = pesoSit > 0.45 ? Math.cos(phP + Math.PI) : 0;

      // Sentado en el sillín con muslos abiertos ligeramente para librar el cuadro y pies siguiendo los pedales
      aplicar('UpperLegL', -0.86 - pedL * 0.42 - cosL * 0.10, 0, -0.06);
      aplicar('UpperLegR', -0.86 - pedR * 0.42 - cosR * 0.10, 0, 0.06);
      aplicar('LowerLegL', 0.98 + pedL * 0.48 - cosL * 0.14, 0, 0);
      aplicar('LowerLegR', 0.98 + pedR * 0.48 - cosR * 0.14, 0, 0);
      aplicar('FootL', -0.14 - pedL * 0.12 + cosL * 0.14, 0, 0);
      aplicar('FootR', -0.14 - pedR * 0.12 + cosR * 0.14, 0, 0);
    } else {
      const pL = curvaPierna(fase, pesoWalk, pesoRun);
      const pR = curvaPierna(fase + Math.PI, pesoWalk, pesoRun);

      // En reposo (idle): postura contrapposto relajada (una rodilla levemente destrabada, nunca soldado rígido)
      const idleMusloL = -0.05 * idleW;
      const idleRodL = 0.09 * idleW;
      const idleMusloR = 0.03 * idleW;
      const idleRodR = 0.03 * idleW;

      // Las piernas compensan el giro de la pelvis para avanzar en línea recta.
      aplicar('UpperLegL', pL.muslo + idleMusloL, -yawPelvis * 0.8, -0.03 - 0.015 * idleW);
      aplicar('UpperLegR', pR.muslo + idleMusloR, -yawPelvis * 0.8, 0.03 + 0.015 * idleW);
      aplicar('LowerLegL', pL.rodilla + idleRodL, 0, 0);
      aplicar('LowerLegR', pR.rodilla + idleRodR, 0, 0);
      aplicar('FootL', pL.pie - 0.03 * idleW, 0, 0);
      aplicar('FootR', pR.pie, 0, 0);
    }

    // 5. Brazos: agarre real al manubrio en bicicleta / moto / volante en auto, o balanceo en caminata
    if (pesoMoto > 0.45) {
      const giroB = THREE.MathUtils.clamp(giroExt, -0.6, 0.6);
      aplicar('ShoulderL', 0.06, -0.14 - giroB * 0.15, -0.04);
      aplicar('ShoulderR', 0.06, 0.14 - giroB * 0.15, 0.04);
      aplicar('UpperArmL', 0.05 + giroB * 0.12, -0.80 - giroB * 0.18, -0.20);
      aplicar('UpperArmR', 0.05 - giroB * 0.12, 0.80 - giroB * 0.18, 0.20);
      aplicar('LowerArmL', 0, -0.20 - giroB * 0.18, 0);
      aplicar('LowerArmR', 0, 0.20 - giroB * 0.18, 0);
      aplicar('HandL', 0.12, giroB * 0.22, 0);
      aplicar('HandR', 0.12, giroB * 0.22, 0);
    } else if (pesoSit > 0.45 || pesoDrive > 0.45) {
      const esBici = pesoSit >= pesoDrive;
      const giroB = THREE.MathUtils.clamp(giroExt, -0.6, 0.6);
      // Brazos al frente: en bicicleta ambas manos siguen los puños del manubrio al girar
      // (el brazo interior se flexiona y el exterior se estira) con los codos algo abiertos.
      const angY = esBici ? 1.22 : 1.24;
      const angX = esBici ? 0.34 : 0.14;
      const angZ = esBici ? 0.26 : 0.22;
      aplicar('ShoulderL', 0.04, -0.16 - giroB * 0.22, -0.06);
      aplicar('ShoulderR', 0.04, 0.16 - giroB * 0.22, 0.06);
      aplicar('UpperArmL', angX + giroB * 0.2, -angY - giroB * 0.24, -angZ);
      aplicar('UpperArmR', angX - giroB * 0.2, angY - giroB * 0.24, angZ);
      aplicar('LowerArmL', esBici ? -0.34 - giroB * 0.22 : -0.30, -0.12, 0);
      aplicar('LowerArmR', esBici ? -0.34 + giroB * 0.22 : -0.30, 0.12, 0);
      aplicar('HandL', esBici ? 0.42 : 0.16, esBici ? giroB * 0.3 : 0, 0);
      aplicar('HandR', esBici ? 0.42 : 0.16, esBici ? giroB * 0.3 : 0, 0);
    } else if (pesoCarry > 0.45) {
      // Vendedor empujando carreta con ambas manos al frente sobre las manijas
      aplicar('ShoulderL', 0.06, -0.08, -0.08);
      aplicar('ShoulderR', 0.06, 0.08, 0.08);
      aplicar('UpperArmL', 0.32, -1.24, -0.32);
      aplicar('UpperArmR', 0.32, 1.24, 0.32);
      aplicar('LowerArmL', -0.22, -0.14, 0);
      aplicar('LowerArmR', -0.22, 0.14, 0);
    } else {
      const ampBrazo = (0.34 * pesoWalk + 0.7 * pesoRun) * (1 - pesoCarry * 0.8);
      const bajarBrazo = 1.35 - 0.14 * pesoRun - 0.03 * idleW;
      // Oposición natural a las piernas (cuando pierna L avanza c>0, brazo R avanza rx<0 y brazo L retrocede rx>0)
      const cArm = Math.cos(fase - 0.12);
      const cCodo = Math.cos(fase - 0.52); // Desfase de antebrazo (látigo orgánico humano)
      const brazoL = cArm * ampBrazo + Math.sin(tiempo * 1.15) * 0.03 * idleW;
      const brazoR = -cArm * ampBrazo - Math.sin(tiempo * 1.15 + 1.1) * 0.03 * idleW;

      const codoL = -(
        0.18 * idleW +
        (0.2 + Math.max(0, -cCodo) * 0.34) * pesoWalk +
        (0.9 + Math.max(0, -cCodo) * 0.42) * pesoRun
      );
      const codoR = -(
        0.18 * idleW +
        (0.2 + Math.max(0, cCodo) * 0.34) * pesoWalk +
        (0.9 + Math.max(0, cCodo) * 0.42) * pesoRun
      );

      aplicar('ShoulderL', -cArm * 0.09 * mov, c * 0.06 * mov, -0.08 + resp * 0.018 * idleW);
      aplicar('ShoulderR', cArm * 0.09 * mov, c * 0.06 * mov, 0.08 - resp * 0.018 * idleW);
      aplicar('UpperArmL', brazoL, 0.06 * mov, -bajarBrazo);
      aplicar('UpperArmR', brazoR, -0.06 * mov, bajarBrazo);
      // En la pose T el codo flexiona sobre Y; X solo gira el antebrazo.
      aplicar('LowerArmL', 0, codoL, 0);
      aplicar('LowerArmR', 0, -codoR, 0);
      const muneca = Math.cos(fase - 0.9) * 0.06 * mov;
      aplicar('HandL', 0, -0.04 - muneca, -0.04);
      aplicar('HandR', 0, 0.04 - muneca, 0.04);
    }
    // Manos abiertas y relajadas al caminar; agarre al conducir o empujar.
    const agarre = Math.max(pesoSit, pesoDrive, pesoMoto, pesoCarry);
    posarDedos(0.16 + 0.06 * pesoWalk + 0.3 * pesoRun + 0.7 * agarre);
  };

  // Aplicar pose relajada inicial de inmediato (nunca se verá en pose T!)
  actualizarPose(0.016);

  return {
    establecerEstado(nuevoEstado, _candidatos, _fade = 0.24, ts = 1.0) {
      estado = nuevoEstado || 'idle';
      timeScale = ts;
    },
    ajustarVelocidad(ts) {
      timeScale = ts;
    },
    establecerPose(p) {
      pose = p;
    },
    establecerParametros(fasePedal = null, giro = 0) {
      fasePedalExt = fasePedal;
      giroExt = giro;
    },
    actualizar(dt) {
      actualizarPose(dt);
    },
    disponer() {
      // No requiere limpieza extra de AnimationMixer
    },
  };
}

/**
 * Clona un modelo 3D animado con su propio esqueleto (SkeletonUtils.clone),
 * aplica colores personalizados por material, shader rim-light/subsurface y crea
 * un controlador fluido (AnimationMixer para clips embebidos o animador esquelético humano de 49 huesos).
 */
export function instanciarModeloAnimado(plantilla, opciones = {}) {
  const {
    escalaExtra = 1.0,
    colores = null,
    envMap = null,
    sombras = false,
    fuerzaRim = 0.95,
    fuerzaWrap = 0.9,
  } = opciones;

  const contenedor = new THREE.Group();
  const clon = SkeletonUtils.clone(plantilla.scene);
  const esc = plantilla.escalaBase * escalaExtra;
  clon.scale.setScalar(esc);
  clon.position.y = plantilla.offsetY * escalaExtra;
  clon.rotation.y = plantilla.rotY;
  contenedor.add(clon);

  const materialesPropios = [];
  const coloresLower = {};
  if (colores) {
    for (const [k, v] of Object.entries(colores)) {
      coloresLower[k.toLowerCase()] = v;
    }
  }

  const esqueletos = new Set();
  clon.traverse((obj) => {
    if (!obj.isMesh) return;
    obj.castShadow = Boolean(sombras);
    obj.receiveShadow = Boolean(sombras);
      if (obj.isSkinnedMesh) {
        esqueletos.add(obj.skeleton);
        // Esfera amplia centrada en la cadera: la pose animada nunca la desborda, así el
        // peatón no desaparece al acercarse la cámara ni parpadea en el borde de la vista.
        obj.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9 / Math.max(0.01, esc), 0), 2.4 / Math.max(0.01, esc));
        // La esfera del esqueleto no sigue la pose: el recorte por frustum hacía desaparecer al peatón al acercarse.
        obj.frustumCulled = false;
      }
    if (plantilla.ranuras && obj.isSkinnedMesh) {
      const paleta = plantilla.ranuras.map((rn) =>
        rn.nombre in coloresLower ? new THREE.Color(coloresLower[rn.nombre]) : rn.color.clone()
      );
      const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.62, metalness: 0.04 });
      mat.name = 'fusionado';
      if (envMap) {
        mat.envMap = envMap;
        mat.envMapIntensity = 0.65;
      }
      aplicarShaderPersonaje(mat, { fuerzaRim, fuerzaWrap, paleta });
      materialesPropios.push(mat);
      obj.material = mat;
      return;
    }

    const procesarMat = (matOrig) => {
      if (!matOrig) return matOrig;
      const mat = matOrig.clone();
      materialesPropios.push(mat);

      const nombreMat = (mat.name || '').toLowerCase();
      if (colores && nombreMat in coloresLower) {
        mat.color.setHex(coloresLower[nombreMat]);
      }

      if (mat.isMeshStandardMaterial || mat.isMeshPhysicalMaterial) {
        mat.flatShading = false;
        mat.roughness = Math.min(0.86, Math.max(0.32, mat.roughness ?? 0.62));
        mat.metalness = Math.min(0.35, mat.metalness ?? 0.04);
        if (envMap) {
          mat.envMap = envMap;
          mat.envMapIntensity = 0.65;
        }
        const esPiel = nombreMat.includes('skin') || nombreMat.includes('face');
        aplicarShaderPersonaje(mat, {
          fuerzaRim: esPiel ? fuerzaRim * 1.05 : fuerzaRim,
          fuerzaWrap: esPiel ? fuerzaWrap * 1.35 : fuerzaWrap,
          tinteSubsurface: esPiel ? 0xffcaa6 : 0xfff0dd,
        });
      }
      return mat;
    };

    if (Array.isArray(obj.material)) {
      obj.material = obj.material.map(procesarMat);
    } else if (obj.material) {
      obj.material = procesarMat(obj.material);
    }
  });

  // Si el GLB trae clips esqueléticos (animales), usar AnimationMixer + crossFadeTo;
  // si es un humano realista de 49 huesos sin clips embebidos, usar animador esquelético anatómico.
  let controladorAnim;
  if (plantilla.animations && plantilla.animations.length > 0) {
    const mixer = new THREE.AnimationMixer(clon);
    const acciones = new Map();
    let estadoActual = null;
    let accionActual = null;

    const obtenerAccion = (estado, candidatos) => {
      if (acciones.has(estado)) return acciones.get(estado);
      const clip = buscarClip(plantilla.animations, candidatos);
      if (!clip) return null;
      const act = mixer.clipAction(clip);
      act.setLoop(THREE.LoopRepeat, Infinity);
      acciones.set(estado, act);
      return act;
    };

    controladorAnim = {
      establecerEstado(estado, candidatos, fade = 0.24, timeScale = 1.0) {
        const nueva = obtenerAccion(estado, candidatos);
        if (!nueva) return;
        nueva.timeScale = timeScale;
        if (estadoActual === estado && accionActual === nueva) return;

        nueva.enabled = true;
        nueva.setEffectiveWeight(1);
        if (!accionActual) {
          nueva.reset().play();
        } else {
          nueva.reset().play();
          accionActual.crossFadeTo(nueva, fade, true);
        }
        estadoActual = estado;
        accionActual = nueva;
      },
      ajustarVelocidad(timeScale) {
        if (accionActual) accionActual.timeScale = timeScale;
      },
      actualizar(dt) {
        mixer.update(dt);
      },
      disponer() {
        mixer.stopAllAction();
        mixer.uncacheRoot(clon);
      },
    };
  } else {
    controladorAnim = crearAnimadorEsqueletoHumano(clon);
  }

  return {
    raiz: contenedor,
    modelo: clon,
    materialesPropios,
    establecerEstado: controladorAnim.establecerEstado,
    ajustarVelocidad: controladorAnim.ajustarVelocidad,
    establecerParametros: controladorAnim.establecerParametros || null,
    establecerPose: controladorAnim.establecerPose || null,
    actualizar: controladorAnim.actualizar,
    establecerEntorno(nuevoEnv) {
      for (const m of materialesPropios) {
        if (m.isMeshStandardMaterial || m.isMeshPhysicalMaterial) {
          m.envMap = nuevoEnv;
          m.needsUpdate = true;
        }
      }
    },
    establecerSombras(activas) {
      clon.traverse((o) => {
        if (o.isMesh) {
          o.castShadow = Boolean(activas);
          o.receiveShadow = Boolean(activas);
        }
      });
    },
    disponer() {
      controladorAnim.disponer();
      for (const m of materialesPropios) {
        m.dispose();
      }
      materialesPropios.length = 0;
      for (const esq of esqueletos) esq.dispose();
      esqueletos.clear();
    },
  };
}

/**
 * Carga y normaliza en caché un vehículo héroe GLB comprimido con Meshopt.
 * Devuelve la escena base sin mutar junto con la escala exacta en metros y el centroide XZ/Y.
 */
export function cargarVehiculoGLB(clave) {
  if (_cacheVehiculos.has(clave)) return Promise.resolve(_cacheVehiculos.get(clave));
  if (_promesasVehiculos.has(clave)) return _promesasVehiculos.get(clave);

  const info = CATALOGO_VEHICULOS[clave];
  if (!info) return Promise.reject(new Error(`Vehículo GLB desconocido: ${clave}`));

  const prom = _meshoptListo.then(
    () =>
      new Promise((resolve, reject) => {
        cargarGLBConReintento(_loader, info.archivo).then(
          (gltf) => {
            const escena = gltf.scene;
            escena.rotation.set(0, info.rotY || 0, 0);
            escena.updateMatrixWorld(true);

            const box = new THREE.Box3().setFromObject(escena);
            const tam = new THREE.Vector3();
            const centro = new THREE.Vector3();
            box.getSize(tam);
            box.getCenter(centro);

            const ejeLargo = Math.max(tam.z, tam.x, 0.01);
            const escalaBase = info.largo / ejeLargo;

            const plantilla = {
              clave,
              info,
              scene: escena,
              escalaBase,
              offsetX: -centro.x * escalaBase,
              offsetY: -box.min.y * escalaBase,
              offsetZ: -centro.z * escalaBase,
              alturaReal: tam.y * escalaBase,
            };
            _cacheVehiculos.set(clave, plantilla);
            _promesasVehiculos.delete(clave);
            resolve(plantilla);
          },
          (err) => {
            _promesasVehiculos.delete(clave);
            reject(err);
          }
        ).catch((err) => {
          _promesasVehiculos.delete(clave);
          reject(err);
        });
      })
  );

  _promesasVehiculos.set(clave, prom);
  return prom;
}

/**
 * Instancia un vehículo héroe GLB con pintura automotriz MeshPhysicalMaterial (clearcoat),
 * cristales reflectantes oscuros, cromados metálicos, luces emisivas y control de ruedas.
 */
export function instanciarVehiculoGLB(
  plantilla,
  { colorHex = 0xf5f7fa, envMap = null, sombras = true } = {}
) {
  const { info } = plantilla;
  const raiz = new THREE.Group();
  const clon = plantilla.scene.clone(true);
  clon.scale.setScalar(plantilla.escalaBase);
  clon.position.set(plantilla.offsetX, plantilla.offsetY, plantilla.offsetZ);
  raiz.add(clon);

  const pinturaSet = new Set((info.pintura || []).map((s) => s.toLowerCase()));
  const vidrioSet = new Set((info.vidrio || []).map((s) => s.toLowerCase()));
  const faroDelSet = new Set((info.faroDel || []).map((s) => s.toLowerCase()));
  const faroTrasSet = new Set((info.faroTras || []).map((s) => s.toLowerCase()));
  const cromoSet = new Set((info.cromo || []).map((s) => s.toLowerCase()));

  const matsPintura = [];
  const matsFaroDel = [];
  const matsFaroTras = [];
  const matsPropios = [];

  // Un solo acabado para todos los autos: carrocería, goma, vidrio, cromo y luces.
  const matPintura = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(colorHex),
    metalness: 0.48,
    roughness: 0.27,
    clearcoat: 0.92,
    clearcoatRoughness: 0.08,
    envMap,
    envMapIntensity: 1.18,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const matGoma = new THREE.MeshStandardMaterial({
    color: 0x141618,
    metalness: 0.02,
    roughness: 0.94,
    envMap,
    envMapIntensity: 0.22,
  });
  const matVidrio = new THREE.MeshPhysicalMaterial({
    color: 0x0b1620,
    metalness: 0.18,
    roughness: 0.04,
    clearcoat: 1,
    clearcoatRoughness: 0.03,
    transparent: true,
    opacity: 0.78,
    envMap,
    envMapIntensity: 1.75,
    depthWrite: true,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const matCromo = new THREE.MeshStandardMaterial({
    color: 0xd5dbe1,
    metalness: 0.9,
    roughness: 0.18,
    envMap,
    envMapIntensity: 1.28,
  });
  // LED blanco: MeshBasic sin tone mapping para que el ACES no lo vuelva crema.
  const matFaro = new THREE.MeshBasicMaterial({
    color: 0xf4f8ff,
    toneMapped: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  matFaro.userData.faro = true;
  // Luz básica: el rojo no pasa por ACES del material y no se vuelve naranja al frenar.
  const matFreno = new THREE.MeshBasicMaterial({
    color: 0xff1410,
    toneMapped: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  matFreno.userData.freno = true;
  const matAmbar = new THREE.MeshStandardMaterial({
    color: 0xffb24a,
    emissive: new THREE.Color(0xff9a22),
    emissiveIntensity: 0.85,
    roughness: 0.2,
    metalness: 0.05,
    envMap,
    envMapIntensity: 0.7,
  });
  const matPlastico = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.58,
    metalness: 0.08,
    envMap,
    envMapIntensity: 0.55,
    side: THREE.DoubleSide,
  });
  const matInterior = matPlastico.clone();
  matInterior.polygonOffset = true;
  matInterior.polygonOffsetFactor = 3;
  matInterior.polygonOffsetUnits = 3;
  matsPintura.push(matPintura);
  matsFaroDel.push(matFaro);
  matsFaroTras.push(matFreno);
  matsPropios.push(matPintura, matGoma, matVidrio, matCromo, matFaro, matFreno, matAmbar, matPlastico, matInterior);

  clon.updateMatrixWorld(true);
  const cajaAuto = new THREE.Box3().setFromObject(clon);
  const tamAuto = new THREE.Vector3();
  cajaAuto.getSize(tamAuto);

  const rolDeMalla = (mesh, orig) => {
    const nom = (orig?.name || '').toLowerCase();
    const meshNom = (mesh.name || '').toLowerCase();
    if (pinturaSet.has(nom)) return 'pintura';
    const col = orig?.color;
    const caja = new THREE.Box3().setFromObject(mesh);
    const centro = new THREE.Vector3();
    const tam = new THREE.Vector3();
    caja.getCenter(centro);
    caja.getSize(tam);
    const zRel = (centro.z - cajaAuto.min.z) / Math.max(0.01, tamAuto.z);
    const enFrente = zRel < 0.2;
    const enAtras = zRel > 0.8;
    if (vidrioSet.has(nom) || orig?.transparent) {
      if (col && col.r > 0.75 && col.g > 0.4 && col.b < 0.4) return zRel > 0.58 ? 'freno' : 'ambar';
      return 'vidrio';
    }
    if (cromoSet.has(nom) || nom === 'velg') return 'cromo';
    const esLuz = faroDelSet.has(nom) || faroTrasSet.has(nom) || nom === 'lampu' || meshNom.includes('lampu');
    if (esLuz) return enFrente || (!enAtras && zRel < 0.5) ? 'faro' : 'freno';
    const lum = col ? col.r * 0.3 + col.g * 0.59 + col.b * 0.11 : 0.5;
    if (col && col.r > 0.32 && col.g < 0.14 && col.b < 0.14 && zRel > 0.62) return 'freno';
    if (enFrente && lum > 0.74 && tam.x < 1.5 && tam.y < 0.75 && nom !== 'plate') return 'faro';
    const cercaSuelo = caja.min.y < cajaAuto.min.y + 0.32;
    if ((nom === 'material.005' || nom === 'black' || lum < 0.08) && cercaSuelo && tam.y > 0.16 && tam.y < 1.05) return 'goma';
    if (/(instance_0|metall|mat29|interior|plast_0)/i.test(nom)) return 'interior';
    return 'plastico';
  };

  const matDeRol = (rol, orig) => {
    if (rol === 'pintura') return matPintura;
    if (rol === 'goma') return matGoma;
    if (rol === 'vidrio') return matVidrio;
    if (rol === 'cromo') return matCromo;
    if (rol === 'faro') return matFaro;
    if (rol === 'freno') return matFreno;
    if (rol === 'ambar') return matAmbar;
    if (rol === 'interior') return matInterior;
    if (orig?.map) {
      const propio = new THREE.MeshStandardMaterial({
        color: orig.color ? orig.color.clone() : new THREE.Color(0xffffff),
        map: orig.map,
        roughness: 0.5,
        metalness: 0.06,
        envMap,
        envMapIntensity: 0.55,
      });
      matsPropios.push(propio);
      return propio;
    }
    return matPlastico;
  };

  // Fusionar piezas por categoría para reducir llamadas de dibujo
  raiz.updateMatrixWorld(true);
  const raizInv = raiz.matrixWorld.clone().invert();
  const grupos = new Map();
  const m4 = new THREE.Matrix4();
  const m3 = new THREE.Matrix3();
  const v3 = new THREE.Vector3();
  clon.traverse((o) => {
    if (!o.isMesh) return;
    const orig = Array.isArray(o.material) ? o.material[0] : o.material;
    const rol = rolDeMalla(o, orig);
    const mat = matDeRol(rol, orig);
    const destino = mat;
    let gr = grupos.get(destino);
    if (!gr) grupos.set(destino, (gr = { pos: [], nor: [], col: [], uv: [], idx: [], n: 0 }));
    m4.multiplyMatrices(raizInv, o.matrixWorld);
    m3.getNormalMatrix(m4);
    const g = o.geometry;
    if (!g.attributes.normal) g.computeVertexNormals();
    const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv;
    const c = mat.vertexColors && orig?.color ? orig.color : mat.color || new THREE.Color(1, 1, 1);
    for (let i = 0; i < P.count; i++) {
      v3.fromBufferAttribute(P, i).applyMatrix4(m4);
      gr.pos.push(v3.x, v3.y, v3.z);
      if (N) v3.fromBufferAttribute(N, i).applyMatrix3(m3).normalize();
      else v3.set(0, 1, 0);
      gr.nor.push(v3.x, v3.y, v3.z);
      gr.col.push(c.r, c.g, c.b);
      gr.uv.push(U ? U.getX(i) : 0, U ? U.getY(i) : 0);
    }
    const espejo = m4.determinant() < 0;
    const total = g.index ? g.index.count : P.count;
    for (let i = 0; i < total; i += 3) {
      const a = g.index ? g.index.getX(i) : i;
      const b = g.index ? g.index.getX(i + 1) : i + 1;
      const d = g.index ? g.index.getX(i + 2) : i + 2;
      gr.idx.push(a + gr.n, (espejo ? d : b) + gr.n, (espejo ? b : d) + gr.n);
    }
    gr.n += P.count;
  });
  raiz.remove(clon);
  const geosPropias = [];
  for (const [mat, gr] of grupos) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(gr.pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(gr.nor, 3));
    if (mat.vertexColors) geo.setAttribute('color', new THREE.Float32BufferAttribute(gr.col, 3));
    if (mat.map || mat.normalMap || mat.roughnessMap || mat.metalnessMap || mat.emissiveMap) geo.setAttribute('uv', new THREE.Float32BufferAttribute(gr.uv, 2));
    geo.setIndex(gr.idx);
    suavizarNormalesMalla(geo);
    geo.computeBoundingSphere();
    geosPropias.push(geo);
    const malla = new THREE.Mesh(geo, mat);
    malla.castShadow = Boolean(sombras);
    malla.receiveShadow = Boolean(sombras);
    raiz.add(malla);
  }

  // Si el GLB no trae ópticas separadas, se montan LED blancos delante y freno rojo detrás.
  raiz.updateMatrixWorld(true);
  const cajaFinal = new THREE.Box3().setFromObject(raiz);
  const ponerLuz = (mat, x, y, z) => {
    const luz = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.1, 0.05), mat);
    luz.position.set(x, y, z);
    luz.castShadow = false;
    luz.receiveShadow = false;
    raiz.add(luz);
  };
  let tieneFaro = false;
  let tieneFreno = false;
  raiz.traverse((o) => {
    if (o.material === matFaro) tieneFaro = true;
    if (o.material === matFreno) tieneFreno = true;
  });
  const yLuz = cajaFinal.min.y + Math.min(0.72, (cajaFinal.max.y - cajaFinal.min.y) * 0.42);
  // LED blanco delante aunque el GLB ya traiga ópticas, para un mismo faro en todos los autos.
  ponerLuz(matFaro, -0.62, yLuz, cajaFinal.min.z - 0.012);
  ponerLuz(matFaro, 0.62, yLuz, cajaFinal.min.z - 0.012);
  if (!tieneFaro) {
    ponerLuz(matFaro, -0.62, yLuz * 0.92, cajaFinal.min.z - 0.006);
    ponerLuz(matFaro, 0.62, yLuz * 0.92, cajaFinal.min.z - 0.006);
  }
  // Freno rojo propio detrás, para que se lea rojo aunque la óptica del GLB sea ámbar.
  ponerLuz(matFreno, -0.58, yLuz, cajaFinal.max.z + 0.012);
  ponerLuz(matFreno, 0.58, yLuz, cajaFinal.max.z + 0.012);
  if (!tieneFreno) {
    ponerLuz(matFreno, -0.64, yLuz * 0.92, cajaFinal.max.z + 0.008);
    ponerLuz(matFreno, 0.64, yLuz * 0.92, cajaFinal.max.z + 0.008);
  }

  matFaro.color.setRGB(0.78, 0.772, 0.796);
  matFreno.color.setRGB(0.78, 0.031, 0.023);

  return {
    raiz,
    clave: plantilla.clave,
    alturaTechoTaxi: info.alturaTechoTaxi || plantilla.alturaReal + 0.04,
    aplicarColor(hex) {
      for (const m of matsPintura) {
        m.color.setHex(hex);
      }
    },
    establecerEntorno(nuevoEnv) {
      for (const m of matsPropios) {
        if (m.isMeshStandardMaterial || m.isMeshPhysicalMaterial) {
          m.envMap = nuevoEnv;
          m.needsUpdate = true;
        }
      }
    },
    establecerLuces(nivelNoche, frenando = false) {
      const n = nivelNoche || 0;
      // LED blanco por encima de 1 de noche para que el bloom lo lea como faro, no como crema.
      const blanco = 0.84 + n * 0.52;
      for (const m of matsFaroDel) m.color.setRGB(blanco, blanco * 0.995, blanco * 1.03);
      // Reposo diurno < reposo nocturno < frenado. El verde y el azul quedan casi en cero
      // para que el ACES del compositor no empuje el rojo hacia el naranja.
      const rojo = frenando ? 1.72 : 0.86 + n * 0.36;
      for (const m of matsFaroTras) m.color.setRGB(rojo, rojo * 0.018, rojo * 0.012);
    },
    establecerSombras(activas) {
      raiz.traverse((o) => {
        if (o.isMesh) {
          o.castShadow = Boolean(activas);
          o.receiveShadow = Boolean(activas);
        }
      });
    },
    disponer() {
      for (const m of matsPropios) m.dispose();
      for (const g of geosPropias) g.dispose();
      matsPropios.length = 0;
      geosPropias.length = 0;
    },
  };
}

const _cachePartes = new Map();

/**
 * Piezas instanciables del mismo GLB detallado que conduce el jugador.
 * Cada pieza comparte geometría y material entre todas las instancias; la pintura
 * recibe el color por instancia. Se construye una sola vez por modelo.
 */
export function cargarPartesVehiculoHeroe(clave, envMap = null) {
  if (_cachePartes.has(clave)) return _cachePartes.get(clave);
  const prom = cargarVehiculoGLB(clave).then((plantilla) => {
    const muestra = instanciarVehiculoGLB(plantilla, { colorHex: 0xffffff, envMap, sombras: false });
    muestra.raiz.updateMatrixWorld(true);
    const partes = [];
    const mats = [];
    muestra.raiz.traverse((o) => {
      if (!o.isMesh) return;
      const geo = o.geometry.clone().applyMatrix4(o.matrixWorld);
      geo.computeBoundingSphere();
      const mat = o.material.clone();
      const pintura = Boolean(o.material.isMeshPhysicalMaterial && o.material.clearcoat > 0.5 && !o.material.transparent);
      if (pintura) mat.color.setHex(0xffffff);
      const freno = Boolean(o.material.userData?.freno);
      const faro = Boolean(o.material.userData?.faro) && !freno;
      mat.userData = { freno, faro };
      if (freno) {
        mat.toneMapped = false;
        mat.customProgramCacheKey = () => 'casanare_freno_inst_v2';
        mat.onBeforeCompile = (shader) => {
          shader.vertexShader = shader.vertexShader
            .replace('#include <common>', '#include <common>\nattribute float aFreno;\nvarying float vFreno;')
            .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFreno = aFreno;');
          shader.fragmentShader = shader.fragmentShader
            .replace('#include <common>', '#include <common>\nvarying float vFreno;')
            .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= (1.0 + vFreno * 0.85);');
        };
      }
      mats.push(mat);
      partes.push({ geo, mat, pintura });
    });
    return { partes, mats, muestra };
  });
  _cachePartes.set(clave, prom);
  return prom;
}

/**
 * Carga un vehículo ligero CC0 (Kenney Car Kit) y fusiona todas sus piezas (carrocería + ruedas)
 * en una sola BufferGeometry normalizada en metros (frente en -Z, y=0 al ras del asfalto)
 * lista para renderizar toda la flota de tráfico en 1 único InstancedMesh por arquetipo.
 */
export function cargarGeometriaTraficoGLB(clave) {
  if (_cacheTrafico.has(clave)) return Promise.resolve(_cacheTrafico.get(clave));
  if (_promesasTrafico.has(clave)) return _promesasTrafico.get(clave);

  const info = CATALOGO_TRAFICO_GLB[clave];
  if (!info) return Promise.reject(new Error(`Vehículo tráfico GLB desconocido: ${clave}`));

  const prom = _meshoptListo.then(
    () =>
      new Promise((resolve, reject) => {
        cargarGLBConReintento(_loader, info.archivo).then(
          (gltf) => {
            const escena = gltf.scene;
            escena.rotation.set(0, info.rotY || 0, 0);
            escena.updateMatrixWorld(true);

            const box = new THREE.Box3().setFromObject(escena);
            const tam = new THREE.Vector3();
            const centro = new THREE.Vector3();
            box.getSize(tam);
            box.getCenter(centro);
            const escala = info.largo / Math.max(tam.z, tam.x, 0.01);

            const matNorm = new THREE.Matrix4()
              .makeTranslation(-centro.x * escala, -box.min.y * escala, -centro.z * escala)
              .multiply(new THREE.Matrix4().makeScale(escala, escala, escala));

            const pos = [];
            const norm = [];
            const uv = [];
            const mascara = [];
            let texturaMapa = null;

            escena.traverse((o) => {
              if (!o.isMesh || !o.geometry) return;
              if (!texturaMapa) {
                const mat0 = Array.isArray(o.material) ? o.material[0] : o.material;
                if (mat0 && mat0.map) texturaMapa = mat0.map;
              }
              const base = o.geometry.clone();
              const mTotal = matNorm.clone().multiply(o.matrixWorld);
              base.applyMatrix4(mTotal);
              if (!base.attributes.normal) base.computeVertexNormals();
              const g = base.index ? base.toNonIndexed() : base;
              if (g !== base) base.dispose();
              const p = g.attributes.position;
              const n = g.attributes.normal;
              const u = g.attributes.uv;
              const esCarroceria = o.name === 'body' || o.parent?.name === 'body';
              for (let i = 0; i < p.count; i++) {
                pos.push(p.getX(i), p.getY(i), p.getZ(i));
                norm.push(n.getX(i), n.getY(i), n.getZ(i));
                if (u) {
                  const uu = u.getX(i), vv = u.getY(i);
                  uv.push(uu, vv);
                  const col = Math.floor(uu * 8), fil = Math.floor(vv * 4);
                  let m = 0;
                  if (esCarroceria && col === info.pintura[0] && fil === info.pintura[1]) m = 1;
                  else if (esCarroceria && col === 1 && fil === 3) m = 2;
                  mascara.push(m);
                } else {
                  uv.push(0, 0);
                  mascara.push(0);
                }
              }
              g.dispose();
            });

            const geometria = new THREE.BufferGeometry();
            geometria.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
            geometria.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
            geometria.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
            geometria.setAttribute('aMascara', new THREE.Float32BufferAttribute(mascara, 1));
            geometria.computeBoundingSphere();

            const resultado = { clave, geometria, texturaMapa };
            _cacheTrafico.set(clave, resultado);
            _promesasTrafico.delete(clave);
            resolve(resultado);
          },
          undefined,
          (err) => {
            _promesasTrafico.delete(clave);
            reject(err);
          }
        );
      })
  );

  _promesasTrafico.set(clave, prom);
  return prom;
}

