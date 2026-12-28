import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { aplicarShaderPersonaje } from './efectos.js';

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

const _loader = new GLTFLoader();
const _cache = new Map();
const _promesas = new Map();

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
 * Carga y normaliza una plantilla GLB en caché (una sola descarga por archivo).
 */
export function cargarPlantillaModelo(clave) {
  if (_cache.has(clave)) return Promise.resolve(_cache.get(clave));
  if (_promesas.has(clave)) return _promesas.get(clave);

  const info = CATALOGO_MODELOS[clave];
  if (!info) return Promise.reject(new Error(`Modelo desconocido: ${clave}`));

  const prom = new Promise((resolve, reject) => {
    _loader.load(
      info.archivo,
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

        const plantilla = {
          clave,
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
      undefined,
      (err) => {
        _promesas.delete(clave);
        reject(err);
      }
    );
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

  let estado = 'idle';
  let timeScale = 1.0;
  let pesoWalk = 0;
  let pesoRun = 0;
  let pesoCarry = 0;
  let pesoSit = 0;
  let pesoDrive = 0;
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

    const ampAdel = 0.54 * wWalk + 1.06 * wRun;
    const ampAtras = 0.40 * wWalk + 0.70 * wRun;
    const muslo =
      -c0 * (c0 > 0 ? ampAdel : ampAtras) -
      s2 * (0.045 * wWalk + 0.085 * wRun) -
      (0.05 * wWalk + 0.14 * wRun);

    const gauss = (centro, ancho) => {
      let d = t - centro;
      if (d > 0.5) d -= 1;
      if (d < -0.5) d += 1;
      return Math.exp(-(d * d) / (2 * ancho * ancho));
    };

    // Doble pico anatómico de rodilla: amortiguación suave tras choque de talón + flexión amplia en fase de balanceo
    const picoCarga = gauss(0.14, 0.085) * (0.26 * wWalk + 0.44 * wRun);
    const picoSwing = gauss(0.73, 0.125) * (1.14 * wWalk + 1.72 * wRun);
    const rodilla = (0.06 * wWalk + 0.16 * wRun) + picoCarga + picoSwing;

    // Tobillo con dorsiflexión en contacto y empuje plantar al despegar
    const empuje = gauss(0.52, 0.095) * (0.38 * wWalk + 0.54 * wRun);
    const talon = gauss(0.02, 0.085) * (-0.18 * wWalk - 0.14 * wRun);
    const despeje = gauss(0.76, 0.11) * (-0.16 * wWalk - 0.22 * wRun);
    const pie = empuje + talon + despeje;

    return { muslo, rodilla, pie };
  };

  const actualizarPose = (dt) => {
    const d = Math.min(0.1, dt);
    tiempo += d;
    const suav = 1 - Math.exp(-d * 9.5);

    const objWalk = estado === 'walk' || estado === 'walk_carry' ? 1 : 0;
    const objRun = estado === 'run' ? 1 : 0;
    const objCarry = estado === 'walk_carry' ? 1 : 0;
    const objSit = estado === 'sit' ? 1 : 0;
    const objDrive = estado === 'drive' ? 1 : 0;

    pesoWalk += (objWalk - pesoWalk) * suav;
    pesoRun += (objRun - pesoRun) * suav;
    pesoCarry += (objCarry - pesoCarry) * suav;
    pesoSit += (objSit - pesoSit) * suav;
    pesoDrive += (objDrive - pesoDrive) * suav;

    const mov = Math.min(1, pesoWalk + pesoRun);
    const idleW = Math.max(0, 1 - mov - pesoSit - pesoDrive);
    const freq = (pesoRun > 0.35 ? 10.2 : 6.6) * Math.max(0.5, timeScale);
    fase += d * (mov > 0.03 ? freq : 1.6);

    const c = Math.cos(fase);
    const s = Math.sin(fase);
    const c2 = Math.cos(fase * 2);
    const resp = Math.sin(tiempo * 1.9);
    const vaivenIdle = Math.sin(tiempo * 0.62);

    // 1. Cadera / pelvis: desplazamiento lateral real de peso + descenso suave en apoyo doble + contrapposto en reposo
    const bobY =
      (-c2 * 0.5 + 0.5) * (0.036 * pesoWalk + 0.082 * pesoRun) -
      (0.018 * pesoWalk + 0.042 * pesoRun) +
      resp * 0.006 * idleW;
    const shiftX =
      s * (0.036 * pesoWalk + 0.022 * pesoRun) +
      vaivenIdle * 0.016 * idleW;

    clon.position.x = baseClonX + shiftX * (1 - pesoSit) * (1 - pesoDrive);
    clon.position.y = baseClonY + bobY - 0.02 * pesoSit - 0.18 * pesoDrive;

    const inclColumna =
      0.11 * pesoWalk +
      0.27 * pesoRun +
      0.52 * pesoSit +
      0.16 * pesoDrive +
      0.03 * idleW;

    const yawPelvis = -c * (0.14 * pesoWalk + 0.21 * pesoRun) + vaivenIdle * 0.04 * idleW;
    const tiltPelvis =
      s * (0.065 * pesoWalk + 0.085 * pesoRun) +
      (pesoSit > 0.45 && fasePedalExt !== null ? Math.sin(fasePedalExt) * 0.045 : 0) +
      vaivenIdle * 0.035 * idleW;

    if (rig.Hips) {
      aplicar(
        'Hips',
        0.05 * mov - 0.08 * pesoSit - 0.14 * pesoDrive,
        yawPelvis,
        tiltPelvis
      );
    }

    // 2. Columna flexible en 3 segmentos (Abdomen, Torso, Chest) con contrarrotación orgánica estilo GTA VI
    const contraYaw = c * (0.17 * pesoWalk + 0.26 * pesoRun) - vaivenIdle * 0.03 * idleW;
    const contraTilt = -s * (0.048 * pesoWalk + 0.062 * pesoRun) - vaivenIdle * 0.022 * idleW;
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
    if (pesoSit > 0.45 || pesoDrive > 0.45) {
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

      aplicar('UpperLegL', pL.muslo + idleMusloL, 0, -0.035 - 0.015 * idleW);
      aplicar('UpperLegR', pR.muslo + idleMusloR, 0, 0.035 + 0.015 * idleW);
      aplicar('LowerLegL', pL.rodilla + idleRodL, 0, 0);
      aplicar('LowerLegR', pR.rodilla + idleRodR, 0, 0);
      aplicar('FootL', pL.pie - 0.03 * idleW, 0, 0);
      aplicar('FootR', pR.pie, 0, 0);
    }

    // 5. Brazos: agarre real al manubrio en bicicleta / volante en auto, o balanceo con desfase natural en caminata
    if (pesoSit > 0.45 || pesoDrive > 0.45) {
      const esBici = pesoSit >= pesoDrive;
      const giroB = THREE.MathUtils.clamp(giroExt, -0.5, 0.5);
      // Punto exacto calibrado: brazos inclinados abajo-adelante apoyando ambas manos sobre los puños del manubrio
      const angY = esBici ? 1.34 : 1.24;
      const angX = esBici ? 0.16 : 0.14;
      const angZ = esBici ? 0.18 : 0.22;
      aplicar('ShoulderL', 0.04, -0.16 - giroB * 0.14, -0.06);
      aplicar('ShoulderR', 0.04, 0.16 - giroB * 0.14, 0.06);
      aplicar('UpperArmL', angX + giroB * 0.12, -angY - giroB * 0.16, -angZ);
      aplicar('UpperArmR', angX - giroB * 0.12, angY - giroB * 0.16, angZ);
      aplicar('LowerArmL', esBici ? 0.06 - giroB * 0.10 : -0.30, -0.12, 0);
      aplicar('LowerArmR', esBici ? 0.06 + giroB * 0.10 : -0.30, 0.12, 0);
      aplicar('HandL', 0.16, 0, 0);
      aplicar('HandR', 0.16, 0, 0);
    } else if (pesoCarry > 0.45) {
      // Vendedor empujando carreta con ambas manos al frente sobre las manijas
      aplicar('ShoulderL', 0.06, -0.08, -0.08);
      aplicar('ShoulderR', 0.06, 0.08, 0.08);
      aplicar('UpperArmL', 0.32, -1.24, -0.32);
      aplicar('UpperArmR', 0.32, 1.24, 0.32);
      aplicar('LowerArmL', -0.22, -0.14, 0);
      aplicar('LowerArmR', -0.22, 0.14, 0);
    } else {
      const ampBrazo = (0.56 * pesoWalk + 1.06 * pesoRun) * (1 - pesoCarry * 0.8);
      const bajarBrazo = 1.35 - 0.14 * pesoRun - 0.03 * idleW;
      // Oposición natural a las piernas (cuando pierna L avanza c>0, brazo R avanza rx<0 y brazo L retrocede rx>0)
      const cArm = Math.cos(fase - 0.12);
      const cCodo = Math.cos(fase - 0.52); // Desfase de antebrazo (látigo orgánico humano)
      const brazoL = cArm * ampBrazo + Math.sin(tiempo * 1.15) * 0.03 * idleW;
      const brazoR = -cArm * ampBrazo - Math.sin(tiempo * 1.15 + 1.1) * 0.03 * idleW;

      const codoL = -(
        0.18 * idleW +
        (0.24 + Math.max(0, -cCodo) * 0.46) * pesoWalk +
        (1.08 + Math.max(0, -cCodo) * 0.54) * pesoRun
      );
      const codoR = -(
        0.18 * idleW +
        (0.24 + Math.max(0, cCodo) * 0.46) * pesoWalk +
        (1.08 + Math.max(0, cCodo) * 0.54) * pesoRun
      );

      aplicar('ShoulderL', -cArm * 0.09 * mov, c * 0.06 * mov, -0.08 + resp * 0.018 * idleW);
      aplicar('ShoulderR', cArm * 0.09 * mov, c * 0.06 * mov, 0.08 - resp * 0.018 * idleW);
      aplicar('UpperArmL', brazoL, 0.06 * mov, -bajarBrazo);
      aplicar('UpperArmR', brazoR, -0.06 * mov, bajarBrazo);
      aplicar('LowerArmL', codoL, -0.08 * mov, 0);
      aplicar('LowerArmR', codoR, 0.08 * mov, 0);
      aplicar('HandL', -0.08 * mov, 0, -0.06 * idleW);
      aplicar('HandR', -0.08 * mov, 0, 0.06 * idleW);
    }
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

  clon.traverse((obj) => {
    if (!obj.isMesh) return;
    obj.frustumCulled = false;
    obj.castShadow = Boolean(sombras);
    obj.receiveShadow = Boolean(sombras);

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
    },
  };
}
