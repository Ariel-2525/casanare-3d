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

  const aplicar = (nombre, rx, ry, rz) => {
    const b = rig[nombre];
    if (!b) return;
    _qTmpA.identity();
    if (rz) {
      _qTmpB.setFromAxisAngle(b.axZ, rz);
      _qTmpA.multiply(_qTmpB);
    }
    if (ry) {
      _qTmpB.setFromAxisAngle(b.axY, ry);
      _qTmpA.multiply(_qTmpB);
    }
    if (rx) {
      _qTmpB.setFromAxisAngle(b.axX, rx);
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
  let fase = Math.random() * Math.PI * 2;
  let tiempo = Math.random() * 10;

  const baseClonY = clon.position.y;

  const actualizarPose = (dt) => {
    const d = Math.min(0.1, dt);
    tiempo += d;
    const suav = 1 - Math.exp(-d * 9.0);

    const objWalk = estado === 'walk' || estado === 'walk_carry' ? 1 : 0;
    const objRun = estado === 'run' ? 1 : 0;
    const objCarry = estado === 'walk_carry' ? 1 : 0;
    const objSit = estado === 'sit' ? 1 : 0;

    pesoWalk += (objWalk - pesoWalk) * suav;
    pesoRun += (objRun - pesoRun) * suav;
    pesoCarry += (objCarry - pesoCarry) * suav;
    pesoSit += (objSit - pesoSit) * suav;

    const mov = Math.min(1, pesoWalk + pesoRun);
    const freq = (pesoRun > 0.35 ? 10.2 : 6.8) * Math.max(0.5, timeScale);
    fase += d * (mov > 0.03 ? freq : 1.8);

    const s = Math.sin(fase);
    const c = Math.cos(fase);
    const resp = Math.sin(tiempo * 2.0);

    // Amplitudes anatómicas exactas para caminata y carrera realista
    const ampMuslo = (0.50 * pesoWalk + 0.88 * pesoRun);
    const ampRodilla = (0.78 * pesoWalk + 1.38 * pesoRun);
    const ampBrazo = (0.44 * pesoWalk + 0.92 * pesoRun) * (1 - pesoCarry * 0.78);
    const inclinacion = 0.06 * pesoWalk + 0.20 * pesoRun;

    // 1. Cadera: rotación pélvica orgánica y bob vertical en metros reales sobre clon.position.y (sin estirar huesos x100)
    const bobY = (Math.abs(s) * (0.032 * pesoWalk + 0.068 * pesoRun)) + resp * 0.008 * (1 - mov);
    clon.position.y = baseClonY + bobY - 0.14 * pesoSit;
    if (rig.Hips) {
      aplicar('Hips', 0.04 * mov - 0.18 * pesoSit, -s * 0.08 * mov, -s * 0.035 * mov);
    }

    // 2. Columna vertebral (contrarrotación natural de torso y pecho + respiración)
    const torsion = s * (0.09 * pesoWalk + 0.15 * pesoRun);
    aplicar('Abdomen', inclinacion * 0.45 + resp * 0.012 * (1 - mov) + 0.24 * pesoSit, torsion * 0.45, s * 0.022 * mov);
    aplicar('Torso', inclinacion * 0.35 + resp * 0.015 * (1 - mov), torsion * 0.55, 0);
    aplicar('Chest', inclinacion * 0.20 - resp * 0.014 * (1 - mov), torsion * 0.35, 0);

    // 3. Cuello y cabeza (estabilizada al caminar, mirada curiosa natural en reposo)
    const miradaIdle = (Math.sin(tiempo * 0.65) * 0.18 + Math.sin(tiempo * 0.29) * 0.09) * (1 - mov);
    aplicar('Neck', -inclinacion * 0.45 - 0.14 * pesoSit, miradaIdle * 0.4 - torsion * 0.4, 0);
    aplicar('Head', -inclinacion * 0.30 + Math.sin(tiempo * 0.9) * 0.03 * (1 - mov), miradaIdle * 0.6 - torsion * 0.35, 0);

    // 4. Piernas con flexión real de cadera, rodilla y tobillo (en espacio GLB +Z frente: -X = adelante, +X = rodilla atrás)
    if (pesoSit > 0.5) {
      const ped = Math.sin(fase * 1.1) * 0.45 * Math.min(1, timeScale);
      aplicar('UpperLegL', -1.05 + ped, 0, -0.06);
      aplicar('UpperLegR', -1.05 - ped, 0, 0.06);
      aplicar('LowerLegL', 1.15 - ped * 0.55, 0, 0);
      aplicar('LowerLegR', 1.15 + ped * 0.55, 0, 0);
      aplicar('FootL', -0.15, 0, 0);
      aplicar('FootR', -0.15, 0, 0);
    } else {
      const musloL = -s * ampMuslo;
      const musloR = s * ampMuslo;
      const rodillaL = Math.max(0, c) * ampRodilla + 0.04 * (1 - mov);
      const rodillaR = Math.max(0, -c) * ampRodilla + 0.04 * (1 - mov);
      const pieL = -Math.max(0, -c) * 0.28 * mov + Math.max(0, c) * 0.18 * mov;
      const pieR = -Math.max(0, c) * 0.28 * mov + Math.max(0, -c) * 0.18 * mov;

      aplicar('UpperLegL', musloL, 0, -0.025);
      aplicar('UpperLegR', musloR, 0, 0.025);
      aplicar('LowerLegL', rodillaL, 0, 0);
      aplicar('LowerLegR', rodillaR, 0, 0);
      aplicar('FootL', pieL, 0, 0);
      aplicar('FootR', pieR, 0, 0);
    }

    // 5. Hombros y brazos relajados naturalmente junto al cuerpo (±1.42 rad en Z) + balanceo + codos flexionados
    const bajarBrazo = 1.42 - 0.14 * pesoRun - 0.24 * pesoCarry - 0.38 * pesoSit;
    const brazoL = (s * ampBrazo) - 0.68 * pesoCarry - 0.92 * pesoSit;
    const brazoR = (-s * ampBrazo) - 0.68 * pesoCarry - 0.92 * pesoSit;
    const codoL = -(0.22 + 0.28 * pesoWalk + 1.05 * pesoRun + Math.max(0, -s) * 0.34 * mov + 0.45 * pesoCarry + 0.32 * pesoSit);
    const codoR = -(0.22 + 0.28 * pesoWalk + 1.05 * pesoRun + Math.max(0, s) * 0.34 * mov + 0.45 * pesoCarry + 0.32 * pesoSit);

    aplicar('ShoulderL', 0, 0, -0.08 + resp * 0.015 * (1 - mov));
    aplicar('ShoulderR', 0, 0, 0.08 - resp * 0.015 * (1 - mov));
    aplicar('UpperArmL', brazoL, 0, -bajarBrazo);
    aplicar('UpperArmR', brazoR, 0, bajarBrazo);
    aplicar('LowerArmL', codoL, 0, 0);
    aplicar('LowerArmR', codoR, 0, 0);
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
