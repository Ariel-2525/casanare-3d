import * as THREE from 'three';
import gsap from 'gsap';
import { aplicarShaderPersonaje, subdividirOrganico } from './efectos.js';
import {
  cargarPlantillaModelo,
  instanciarModeloAnimado,
  cargarVehiculoGLB,
  instanciarVehiculoGLB,
} from './modelos3d.js';

function matPbr(color, extra = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: 0.65,
    metalness: 0.04,
    ...extra,
  });
}

function crearSombraPiso(texSombra, radioX, radioZ) {
  const geo = new THREE.PlaneGeometry(radioX * 2, radioZ * 2);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    map: texSombra || null,
    color: 0x0b1610,
    transparent: true,
    opacity: texSombra ? 0.68 : 0.24,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.03;
  mesh.renderOrder = 2;
  return mesh;
}

function crearPlacaColombianaTex() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#f2be26';
  ctx.fillRect(0, 0, 128, 64);
  ctx.strokeStyle = '#181a1c';
  ctx.lineWidth = 5;
  ctx.strokeRect(4, 4, 120, 56);
  ctx.fillStyle = '#141618';
  ctx.font = '800 30px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('CAS·3D', 64, 30);
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.fillText('CASANARE', 64, 52);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Protagonista Llanero 3D real basado en modelo esquelético GLB (llanero.glb / SkinnedMesh)
 * con 17 animaciones de captura de movimiento (Idle, Walk, Run, SitDown) mezcladas
 * con crossFadeTo y vestuario estilizado del Llano casanareño.
 */
function crearLlanero(texSombra, opciones = {}) {
  const { enBicicleta = false } = opciones;
  const grupo = new THREE.Group();

  if (!enBicicleta) {
    grupo.add(crearSombraPiso(texSombra, 0.56, 0.56));
  }

  let instancia3d = null;
  let envMapActual = null;
  let eliminado = false;
  let estadoAnim = null;
  let inclinacionSuave = 0;

  cargarPlantillaModelo('llanero')
    .then((plantilla) => {
      if (eliminado) return;
      instancia3d = instanciarModeloAnimado(plantilla, {
        escalaExtra: enBicicleta ? 0.96 : 1.0,
        colores: {
          brown: 0xf7f2e7, // camisa llanera blanca marfil
          red: 0xb82424, // acento / pañuelo carmesí
          lightblue: 0x223850, // jean índigo oscuro moderno
          beige: 0xecdab4, // sombrero pelo e' guama arena crema
          brown2: 0x4b2a17, // botas y cinta de cuero café bruñido
          skin: 0xd69b72,
        },
        envMap: envMapActual,
        sombras: true,
        fuerzaRim: 1.05,
        fuerzaWrap: 1.0,
      });

      if (enBicicleta) {
        instancia3d.raiz.position.set(0, 0, 0);
        instancia3d.raiz.rotation.x = 0;
        instancia3d.establecerEstado('sit', ['SitDown', 'Idle'], 0.08, 1.0);
      } else {
        instancia3d.establecerEstado('idle', ['Idle'], 0.1, 1.0);
      }
      estadoAnim = enBicicleta ? 'sit' : 'idle';
      grupo.add(instancia3d.raiz);

      gsap.fromTo(
        instancia3d.raiz.scale,
        { x: 0.92, y: 0.92, z: 0.92 },
        { x: 1, y: 1, z: 1, duration: 0.35, ease: 'power2.out' }
      );
    })
    .catch(() => {
      // Silencio si el modelo no logra cargarse
    });

  return {
    grupo,
    establecerEntorno(envMap) {
      envMapActual = envMap;
      if (instancia3d) instancia3d.establecerEntorno(envMap);
    },
    animar(dt, velocidad, tiempo, giro = 0, fasePedal = null) {
      if (!instancia3d) return;
      const velAbs = Math.abs(velocidad);
      const suav = 1 - Math.exp(-Math.min(0.1, dt) * 8.5);
      inclinacionSuave += ((giro || 0) - inclinacionSuave) * suav;

      if (typeof instancia3d.establecerParametros === 'function') {
        instancia3d.establecerParametros(enBicicleta ? fasePedal : null, inclinacionSuave);
      }

      if (enBicicleta) {
        instancia3d.raiz.rotation.z = inclinacionSuave * 0.06;
        instancia3d.actualizar(dt);
        return;
      }

      if (velAbs < 0.25) {
        if (estadoAnim !== 'idle') {
          instancia3d.establecerEstado('idle', ['Idle'], 0.28, 1.0);
          estadoAnim = 'idle';
        }
        instancia3d.ajustarVelocidad(1.0);
      } else if (velAbs < 8.4) {
        const escalaPaso = THREE.MathUtils.clamp(velAbs / 4.4, 0.68, 1.65);
        if (estadoAnim !== 'walk') {
          instancia3d.establecerEstado('walk', ['Walk'], 0.22, escalaPaso);
          estadoAnim = 'walk';
        } else {
          instancia3d.ajustarVelocidad(escalaPaso);
        }
      } else {
        const escalaCarrera = THREE.MathUtils.clamp(velAbs / 9.2, 0.92, 1.55);
        if (estadoAnim !== 'run') {
          instancia3d.establecerEstado('run', ['Run'], 0.20, escalaCarrera);
          estadoAnim = 'run';
        } else {
          instancia3d.ajustarVelocidad(escalaCarrera);
        }
      }

      // Inclinación dinámica suave al virar (estilo GTA)
      instancia3d.raiz.rotation.z = THREE.MathUtils.clamp(inclinacionSuave * 0.11, -0.16, 0.16);
      instancia3d.actualizar(dt);
    },
    disponer() {
      eliminado = true;
      if (instancia3d) {
        gsap.killTweensOf(instancia3d.raiz.scale);
        instancia3d.disponer();
        instancia3d = null;
      }
    },
  };
}

// Placeholder de compatibilidad interna (no se ejecuta, el resto del archivo continúa con crearBicicleta)
function _compatMantener() {
  return { aplicarShaderPersonaje, subdividirOrganico };
}

/**
 * Bicicleta deportiva moderna con cuadro estilizado, bielas/pedales giratorios,
 * manubrio ergonómico y ciclista sentado exactamente sobre el sillín agarrando ambos puños.
 */
function crearBicicleta(texSombra, opciones = {}) {
  const grupo = new THREE.Group();
  grupo.add(crearSombraPiso(texSombra, 0.55, 1.05));

  const mCuadro = new THREE.MeshPhysicalMaterial({
    color: 0x166849,
    metalness: 0.45,
    roughness: 0.22,
    clearcoat: 0.9,
  });
  const mLlanta = matPbr(0x1e2226, { roughness: 0.86 });
  const mRin = matPbr(0xdce2e6, { roughness: 0.25, metalness: 0.82 });
  const mDisco = matPbr(0xb9c2c8, { roughness: 0.22, metalness: 0.9 });
  const mNegro = matPbr(0x24292e, { roughness: 0.52, metalness: 0.3 });
  const mPuno = matPbr(0x16191d, { roughness: 0.82, metalness: 0.08 });
  const mOro = matPbr(0xe4b242, { roughness: 0.25, metalness: 0.85 });
  const mLedBlanco = matPbr(0xffffff, { emissive: 0xfff3c8, emissiveIntensity: 1.4 });
  const mLedRojo = matPbr(0xe02820, { emissive: 0xd9261e, emissiveIntensity: 1.2 });

  const crearRueda = (zPos) => {
    const rGrupo = new THREE.Group();
    rGrupo.position.set(0, 0.41, zPos);
    const llanta = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.048, 12, 26), mLlanta);
    llanta.rotation.y = Math.PI / 2;
    const rin = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.022, 8, 24), mRin);
    rin.rotation.y = Math.PI / 2;
    const disco = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.018, 14), mDisco);
    disco.rotation.z = Math.PI / 2;
    const buje = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.11, 10), mNegro);
    buje.rotation.z = Math.PI / 2;
    rGrupo.add(llanta, rin, disco, buje);

    for (let i = 0; i < 6; i++) {
      const rayo = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.60, 5), mRin);
      rayo.rotation.x = (i / 6) * Math.PI;
      rGrupo.add(rayo);
    }
    return rGrupo;
  };

  const pivoteDel = new THREE.Group();
  pivoteDel.position.set(0, 0, -0.66);
  const ruedaDel = crearRueda(0);
  // Horquilla delantera conectada limpiamente desde el eje (0, 0.41, 0) hacia el tubo de dirección (+Z)
  const horquillaI = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.017, 0.58, 8), mNegro);
  horquillaI.position.set(-0.062, 0.68, 0.08);
  horquillaI.rotation.x = 0.28;
  const horquillaD = horquillaI.clone();
  horquillaD.position.x = 0.062;
  // Potencia ergonómica en línea con la horquilla hasta el manubrio
  const potencia = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.026, 0.34, 8), mNegro);
  potencia.position.set(0, 1.09, 0.20);
  potencia.rotation.x = 0.28;
  const manubrio = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.60, 10), mNegro);
  manubrio.rotation.z = Math.PI / 2;
  manubrio.position.set(0, 1.24, 0.25);
  // Puños ergonómicos ligeramente barridos hacia atrás (X = ±0.25, Z mundo = -0.38)
  for (const sx of [-1, 1]) {
    const puno = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.14, 10), mPuno);
    puno.rotation.z = Math.PI / 2;
    puno.rotation.y = sx * 0.22;
    puno.position.set(sx * 0.25, 1.24, 0.28);
    pivoteDel.add(puno);
  }
  const faro = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 8), mLedBlanco);
  faro.position.set(0, 1.18, 0.15);
  pivoteDel.add(ruedaDel, horquillaI, horquillaD, potencia, manubrio, faro);
  grupo.add(pivoteDel);

  const ruedaTras = crearRueda(0.68);
  grupo.add(ruedaTras);

  // Cuadro hidroformado
  const tuboDiag = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 0.90, 10), mCuadro);
  tuboDiag.position.set(0, 0.68, -0.15);
  tuboDiag.rotation.x = 0.96;
  const tuboSup = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.026, 0.80, 10), mCuadro);
  tuboSup.position.set(0, 0.96, -0.08);
  tuboSup.rotation.x = 1.44;
  const tuboSillin = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.028, 0.68, 10), mCuadro);
  tuboSillin.position.set(0, 0.78, 0.27);
  tuboSillin.rotation.x = 0.24;
  const tiranteTras = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, 0.66, 8), mCuadro);
  tiranteTras.position.set(0, 0.68, 0.50);
  tiranteTras.rotation.x = -0.78;

  // Eje de centro con plato, bielas opuestas y pedales horizontales reales
  const ejePedal = new THREE.Group();
  ejePedal.position.set(0, 0.44, 0.18);
  const plato = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.02, 14), mOro);
  plato.rotation.z = Math.PI / 2;
  plato.position.x = 0.06;
  ejePedal.add(plato);

  const crearBiela = (ladoX, angIni) => {
    const piv = new THREE.Group();
    piv.rotation.x = angIni;
    const brazo = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.17, 0.032), mNegro);
    brazo.position.set(ladoX * 0.09, 0.08, 0);
    const pedal = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.024, 0.11), mPuno);
    pedal.position.set(ladoX * 0.145, 0.16, 0);
    piv.add(brazo, pedal);
    ejePedal.add(piv);
    return { piv, pedal };
  };
  const bielaI = crearBiela(-1, 0);
  const bielaD = crearBiela(1, Math.PI);

  const sillin = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.22, 6, 10), mNegro);
  sillin.rotation.x = Math.PI / 2;
  sillin.scale.set(1.25, 1, 0.55);
  sillin.position.set(0, 1.13, 0.34);
  const stopTras = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.03), mLedRojo);
  stopTras.position.set(0, 1.07, 0.47);
  grupo.add(tuboDiag, tuboSup, tuboSillin, tiranteTras, ejePedal, sillin, stopTras);

  // Ciclista sentado exactamente sobre el sillín (Z = +0.42 compensa la inclinación delantera del torso)
  const ciclista = crearLlanero(texSombra, {
    enBicicleta: true,
    texTela: opciones.texTela || null,
    texTelaRelieve: opciones.texTelaRelieve || null,
  });
  ciclista.grupo.position.set(0, 0.29, 0.42);
  grupo.add(ciclista.grupo);

  grupo.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });

  let giroRueda = 0;
  let fasePedal = 0.6;
  return {
    grupo,
    animar(dt, velocidad, tiempo, giro) {
      giroRueda -= velocidad * dt * 2.5;
      fasePedal += velocidad * dt * 0.92;
      ruedaDel.rotation.x = giroRueda;
      ruedaTras.rotation.x = giroRueda;
      ejePedal.rotation.x = -fasePedal;
      // Mantener las plataformas de los pedales horizontales mientras giran
      bielaI.pedal.rotation.x = fasePedal;
      bielaD.pedal.rotation.x = fasePedal - Math.PI;

      const angManubrio = THREE.MathUtils.clamp((giro || 0) * 0.42, -0.45, 0.45);
      pivoteDel.rotation.y = THREE.MathUtils.lerp(
        pivoteDel.rotation.y,
        angManubrio,
        Math.min(1, dt * 10)
      );
      ciclista.animar(dt, velocidad, tiempo, giro, fasePedal);
      grupo.rotation.z = THREE.MathUtils.lerp(
        grupo.rotation.z,
        (giro || 0) * Math.min(1, Math.abs(velocidad) / 8) * 0.16,
        Math.min(1, dt * 8)
      );
    },
    establecerEntorno(envMap) {
      if (ciclista.establecerEntorno) ciclista.establecerEntorno(envMap);
    },
    disponer() {
      if (ciclista.disponer) ciclista.disponer();
    },
  };
}

/**
 * Spark GT blanco moderno esculpido con carrocería aerodinámica (ExtrudeGeometry biselada),
 * pintura perlada clearcoat, vidrios panorámicos oscuros, luces LED, placa colombiana y rines deportivos.
 */
function crearSparkGT(texSombra) {
  const grupo = new THREE.Group();
  grupo.add(crearSombraPiso(texSombra, 1.25, 2.2));

  const chasis = new THREE.Group();
  grupo.add(chasis);

  const mPintura = new THREE.MeshPhysicalMaterial({
    color: 0xf7f9fc,
    metalness: 0.16,
    roughness: 0.18,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    envMapIntensity: 1.4,
  });
  const mVidrio = new THREE.MeshPhysicalMaterial({
    color: 0x162634,
    metalness: 0.14,
    roughness: 0.05,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    envMapIntensity: 1.85,
    transparent: true,
    opacity: 0.72,
  });
  const mInterior = matPbr(0x1b1e23, { roughness: 0.85 });
  const mPantalla = new THREE.MeshStandardMaterial({
    color: 0x5be2ff,
    emissive: 0x2ec8f0,
    emissiveIntensity: 1.1,
    roughness: 0.2,
  });
  const mNegroBrillo = new THREE.MeshPhysicalMaterial({
    color: 0x1b2025,
    metalness: 0.25,
    roughness: 0.22,
    clearcoat: 0.8,
  });
  const mCromo = matPbr(0xe4e9ed, { roughness: 0.14, metalness: 0.94 });
  const mCaucho = matPbr(0x1c2024, { roughness: 0.88, metalness: 0.02 });
  const mCaliper = matPbr(0xd42b24, { roughness: 0.3, metalness: 0.45 });
  const mFaro = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xfff5d4,
    emissiveIntensity: 1.9,
    roughness: 0.1,
  });
  const mDrl = new THREE.MeshStandardMaterial({
    color: 0xeef8ff,
    emissive: 0xdaf2ff,
    emissiveIntensity: 2.3,
    roughness: 0.1,
  });
  const mStop = new THREE.MeshStandardMaterial({
    color: 0xe4251e,
    emissive: 0xd91b14,
    emissiveIntensity: 1.35,
    roughness: 0.14,
  });

  // Textura procedural de cono luminoso suave (sin bordes rectangulares en el asfalto)
  const canvasHaz = document.createElement('canvas');
  canvasHaz.width = 128;
  canvasHaz.height = 256;
  const ctxHaz = canvasHaz.getContext('2d');
  ctxHaz.clearRect(0, 0, 128, 256);
  const imgData = ctxHaz.createImageData(128, 256);
  const data = imgData.data;
  for (let py = 0; py < 256; py++) {
    // v=0 cerca del faro (y=255), v=1 extremo lejano del haz (y=0)
    const v = 1 - py / 255;
    // Ancho del cono se abre progresivamente al alejarse del faro
    const medioAncho = 0.10 + v * 0.38;
    // Atenuación longitudinal suave con entrada suave en los primeros px junto al faro
    const entrada = Math.min(1, v / 0.08);
    const caida = Math.pow(1 - v, 1.55);
    const longAlpha = entrada * caida;
    for (let px = 0; px < 128; px++) {
      const dx = Math.abs(px / 127 - 0.5) / medioAncho;
      const lat = dx >= 1 ? 0 : Math.pow(1 - dx * dx, 2.2);
      const a = Math.max(0, Math.min(1, lat * longAlpha));
      const idx = (py * 128 + px) * 4;
      data[idx] = 255;
      data[idx + 1] = 242;
      data[idx + 2] = 200;
      data[idx + 3] = Math.round(a * 255);
    }
  }
  ctxHaz.putImageData(imgData, 0, 0);
  const texHaz = new THREE.CanvasTexture(canvasHaz);
  texHaz.colorSpace = THREE.SRGBColorSpace;

  const mHazLuz = new THREE.MeshBasicMaterial({
    map: texHaz,
    color: 0xfff3cc,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });

  // Carrocería baja aerodinámica (frente en -Z, trasera en +Z)
  const siluetaBaja = new THREE.Shape();
  siluetaBaja.moveTo(-1.84, 0.28);
  siluetaBaja.quadraticCurveTo(-1.90, 0.56, -1.72, 0.74);
  siluetaBaja.quadraticCurveTo(-1.32, 0.90, -0.78, 0.95);
  siluetaBaja.lineTo(1.56, 0.97);
  siluetaBaja.quadraticCurveTo(1.76, 0.86, 1.78, 0.58);
  siluetaBaja.quadraticCurveTo(1.80, 0.36, 1.68, 0.27);
  siluetaBaja.lineTo(-1.84, 0.28);

  const geoCarroceria = new THREE.ExtrudeGeometry(siluetaBaja, {
    depth: 1.44,
    bevelEnabled: true,
    bevelThickness: 0.14,
    bevelSize: 0.08,
    bevelSegments: 4,
    curveSegments: 16,
  });
  geoCarroceria.translate(0, 0, -0.72);
  geoCarroceria.rotateY(-Math.PI / 2);
  geoCarroceria.computeVertexNormals();
  const carroceria = new THREE.Mesh(geoCarroceria, mPintura);
  chasis.add(carroceria);

  // Interior detallado visible a través del polarizado (tablero, pantalla, asientos y conductor)
  const tablero = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.22, 0.38), mInterior);
  tablero.position.set(0, 0.98, -0.52);
  const pantalla = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.03), mPantalla);
  pantalla.position.set(0, 1.07, -0.44);
  const volante = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.022, 8, 16), mInterior);
  volante.position.set(-0.34, 1.08, -0.35);
  volante.rotation.x = 0.32;
  chasis.add(tablero, pantalla, volante);

  for (const sx of [-0.34, 0.34]) {
    const asiento = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.48, 0.16), mInterior);
    asiento.position.set(sx, 1.08, 0.22);
    asiento.rotation.x = -0.18;
    const cabezal = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 0.10), mInterior);
    cabezal.position.set(sx, 1.35, 0.27);
    chasis.add(asiento, cabezal);
  }
  // Silueta del conductor al volante (visible solo cuando alguien conduce)
  const grupoConductor = new THREE.Group();
  const condTorso = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.14, 0.38, 10), matPbr(0xf7f2e7));
  condTorso.position.set(-0.34, 1.06, 0.04);
  const condCabeza = new THREE.Mesh(new THREE.SphereGeometry(0.115, 10, 8), matPbr(0xd69b72));
  condCabeza.position.set(-0.34, 1.31, 0.02);
  const condSombrero = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.21, 0.06, 12), matPbr(0xecdab4));
  condSombrero.position.set(-0.34, 1.40, 0.02);
  grupoConductor.add(condTorso, condCabeza, condSombrero);
  chasis.add(grupoConductor);

  // Cabina acristalada panorámica
  const siluetaCabina = new THREE.Shape();
  siluetaCabina.moveTo(-0.84, 0.94);
  siluetaCabina.lineTo(-0.20, 1.44);
  siluetaCabina.quadraticCurveTo(0.46, 1.49, 1.24, 1.42);
  siluetaCabina.lineTo(1.58, 0.94);
  siluetaCabina.closePath();

  const geoCabina = new THREE.ExtrudeGeometry(siluetaCabina, {
    depth: 1.26,
    bevelEnabled: true,
    bevelThickness: 0.10,
    bevelSize: 0.04,
    bevelSegments: 3,
    curveSegments: 12,
  });
  geoCabina.translate(0, 0, -0.63);
  geoCabina.rotateY(-Math.PI / 2);
  const posCab = geoCabina.attributes.position;
  for (let i = 0; i < posCab.count; i++) {
    const y = posCab.getY(i);
    const t = THREE.MathUtils.clamp((y - 0.94) / 0.54, 0, 1);
    posCab.setX(i, posCab.getX(i) * (1.0 - t * 0.12));
  }
  geoCabina.computeVertexNormals();
  const cabina = new THREE.Mesh(geoCabina, mVidrio);
  chasis.add(cabina);

  // Techo pintado con barras portaequipaje deportivas, alerón, letrero TAXI opcional y pilares A/B/C
  const techo = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.07, 1.54), mPintura);
  techo.position.set(0, 1.47, 0.52);
  const aleron = new THREE.Mesh(new THREE.BoxGeometry(1.30, 0.06, 0.30), mPintura);
  aleron.position.set(0, 1.46, 1.35);
  aleron.rotation.x = -0.14;
  const terceraLuz = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.028, 0.04), mStop);
  terceraLuz.position.set(0, 1.44, 1.48);
  const limpiaTras = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.02, 0.03), mNegroBrillo);
  limpiaTras.position.set(0.08, 1.04, 1.59);
  limpiaTras.rotation.z = 0.18;
  const antena = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.15, 6), mNegroBrillo);
  antena.position.set(0, 1.54, 0.98);
  antena.rotation.x = 0.48;

  // Letrero luminoso TAXI (visible solo cuando el jugador toma un Taxi Llanero)
  const letreroTaxi = new THREE.Group();
  letreroTaxi.position.set(0, 1.59, 0.25);
  const mTaxiLuz = new THREE.MeshStandardMaterial({
    color: 0xffd224,
    emissive: 0xffb800,
    emissiveIntensity: 0.9,
    roughness: 0.25,
  });
  const baseTaxi = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.05, 0.24), mNegroBrillo);
  baseTaxi.position.y = -0.05;
  const cajaTaxi = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.16, 0.20), mTaxiLuz);
  cajaTaxi.position.y = 0.04;
  letreroTaxi.add(baseTaxi, cajaTaxi);
  letreroTaxi.visible = false;

  chasis.add(techo, aleron, terceraLuz, limpiaTras, antena, letreroTaxi);

  // Puerta articulada del conductor (bisagra delantera en x = -0.84, z = -0.56; gira en -Y hacia afuera)
  const puertaConductor = new THREE.Group();
  puertaConductor.position.set(-0.84, 0.70, -0.56);
  const panelPuertaExt = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.62, 0.94), mPintura);
  panelPuertaExt.position.set(-0.015, -0.06, 0.47);
  const panelPuertaInt = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.54, 0.86), mInterior);
  panelPuertaInt.position.set(0.045, -0.06, 0.47);
  const marcoVentana = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.055, 0.84), mPintura);
  marcoVentana.position.set(0.11, 0.66, 0.52);
  const vidrioPuerta = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.42, 0.80), mVidrio);
  vidrioPuerta.position.set(0.055, 0.44, 0.49);
  vidrioPuerta.rotation.z = -0.15;
  const postePuertaTras = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.46, 0.06), mNegroBrillo);
  postePuertaTras.position.set(0.06, 0.44, 0.90);
  postePuertaTras.rotation.z = -0.15;
  const manijaPuerta = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.042, 0.16), mCromo);
  manijaPuerta.position.set(-0.055, 0.14, 0.72);
  const brazoEspIzq = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.04, 0.05), mNegroBrillo);
  brazoEspIzq.position.set(-0.04, 0.29, 0.04);
  const carcasaEspIzq = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.08, 5, 10), mPintura);
  carcasaEspIzq.rotation.z = Math.PI / 2;
  carcasaEspIzq.position.set(-0.13, 0.31, 0.06);
  puertaConductor.add(
    panelPuertaExt,
    panelPuertaInt,
    marcoVentana,
    vidrioPuerta,
    postePuertaTras,
    manijaPuerta,
    brazoEspIzq,
    carcasaEspIzq
  );
  chasis.add(puertaConductor);

  for (const s of [-1, 1]) {
    const pilarA = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.64, 0.085), mPintura);
    pilarA.position.set(s * 0.67, 1.20, -0.50);
    pilarA.rotation.x = 0.88;
    pilarA.rotation.z = -s * 0.16;
    const pilarB = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.48, 0.09), mNegroBrillo);
    pilarB.position.set(s * 0.67, 1.20, 0.40);
    pilarB.rotation.z = -s * 0.14;
    const pilarC = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.56, 0.16), mPintura);
    pilarC.position.set(s * 0.68, 1.20, 1.36);
    pilarC.rotation.x = -0.55;
    pilarC.rotation.z = -s * 0.14;
    // Barras de techo y manijas cromadas
    const rielTecho = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.045, 1.28), mNegroBrillo);
    rielTecho.position.set(s * 0.56, 1.515, 0.54);
    if (s > 0) {
      const manijaDel = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.16), mCromo);
      manijaDel.position.set(s * 0.87, 0.84, -0.05);
      chasis.add(manijaDel);
    }
    const manijaTras = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.15), mCromo);
    manijaTras.position.set(s * 0.87, 0.86, 0.68);
    // Doble salida de escape cromada deportiva
    const escape = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.14, 12), mCromo);
    escape.rotation.x = Math.PI / 2;
    escape.position.set(s * 0.46, 0.30, 1.88);
    chasis.add(pilarA, pilarB, pilarC, rielTecho, manijaTras, escape);
  }

  // Parrilla frontal deportiva doble con marco cromado y difusor trasero
  const parrillaSup = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.15, 0.09), mNegroBrillo);
  parrillaSup.position.set(0, 0.66, -1.86);
  const parrillaInf = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.21, 0.10), mNegroBrillo);
  parrillaInf.position.set(0, 0.42, -1.87);
  const barraCromo = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.03, 0.11), mCromo);
  barraCromo.position.set(0, 0.66, -1.87);
  const bandaTras = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.04, 0.06), mCromo);
  bandaTras.position.set(0, 0.90, 1.80);
  const difusorTras = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.20, 0.12), mNegroBrillo);
  difusorTras.position.set(0, 0.34, 1.82);
  const faldones = new THREE.Mesh(new THREE.BoxGeometry(1.70, 0.10, 1.98), mNegroBrillo);
  faldones.position.set(0, 0.25, 0.02);
  chasis.add(parrillaSup, parrillaInf, barraCromo, bandaTras, difusorTras, faldones);

  // Placas amarillas de Casanare (delantera y trasera)
  const texPlaca = crearPlacaColombianaTex();
  const matPlaca = matPbr(0xffffff, { map: texPlaca, roughness: 0.4 });
  const placaDel = new THREE.Mesh(new THREE.PlaneGeometry(0.38, 0.18), matPlaca);
  placaDel.rotation.y = Math.PI;
  placaDel.position.set(0, 0.47, -1.93);
  const placaTras = new THREE.Mesh(new THREE.PlaneGeometry(0.40, 0.19), matPlaca);
  placaTras.position.set(0, 0.56, 1.88);
  chasis.add(placaDel, placaTras);

  // Faros LED afilados + haces proyectados sobre el pavimento en atardecer/noche
  for (const s of [-1, 1]) {
    const faro = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.13, 0.22), mFaro);
    faro.position.set(s * 0.58, 0.72, -1.78);
    faro.rotation.y = s * 0.28;
    faro.rotation.x = 0.16;

    const drl = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.032, 0.24), mDrl);
    drl.position.set(s * 0.59, 0.65, -1.80);
    drl.rotation.y = s * 0.28;

    const exploradora = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.06, 12), mDrl);
    exploradora.rotation.x = Math.PI / 2;
    exploradora.position.set(s * 0.64, 0.42, -1.87);

    // Cono luminoso degradado sobre el asfalto (visible al atardecer y noche)
    const haz = new THREE.Mesh(new THREE.PlaneGeometry(2.85, 9.6), mHazLuz);
    haz.rotation.x = -Math.PI / 2;
    haz.position.set(s * 0.56, 0.08, -6.55);
    haz.renderOrder = 3;
    haz.userData.esHazLuz = true;

    const stop = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.24, 0.16), mStop);
    stop.position.set(s * 0.62, 0.80, 1.77);
    stop.rotation.y = -s * 0.20;

    if (s > 0) {
      const brazoEsp = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.04, 0.05), mNegroBrillo);
      brazoEsp.position.set(s * 0.84, 0.99, -0.58);
      const carcasaEsp = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.08, 5, 10), mPintura);
      carcasaEsp.rotation.z = Math.PI / 2;
      carcasaEsp.position.set(s * 0.93, 1.01, -0.56);
      chasis.add(brazoEsp, carcasaEsp);
    }

    for (const zArco of [-1.14, 1.14]) {
      const arco = new THREE.Mesh(new THREE.TorusGeometry(0.39, 0.045, 8, 16, Math.PI), mNegroBrillo);
      arco.rotation.y = Math.PI / 2;
      arco.position.set(s * 0.82, 0.35, zArco);
      chasis.add(arco);
    }

    chasis.add(faro, drl, exploradora, haz, stop);
  }

  // Ruedas modernas con rin de aleación de 5 radios y mordaza roja (respaldo procedural)
  const crearRuedaDeportiva = (x, z) => {
    const pivote = new THREE.Group();
    pivote.position.set(x, 0.34, z);
    const eje = new THREE.Group();

    const llanta = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.23, 22), mCaucho);
    llanta.rotation.z = Math.PI / 2;
    const flanco = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.072, 10, 22), mCaucho);
    flanco.rotation.y = Math.PI / 2;
    const aro = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.24, 18), mNegroBrillo);
    aro.rotation.z = Math.PI / 2;
    const bordeRin = new THREE.Mesh(new THREE.TorusGeometry(0.215, 0.018, 8, 20), mCromo);
    bordeRin.rotation.y = Math.PI / 2;
    bordeRin.position.x = x > 0 ? 0.11 : -0.11;
    const centro = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.25, 12), mCromo);
    centro.rotation.z = Math.PI / 2;
    eje.add(llanta, flanco, aro, bordeRin, centro);

    for (let i = 0; i < 5; i++) {
      const radio = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.21, 0.042), mCromo);
      const a = (i / 5) * Math.PI * 2;
      radio.position.set(x > 0 ? 0.108 : -0.108, Math.sin(a) * 0.105, Math.cos(a) * 0.105);
      radio.rotation.x = -a;
      eje.add(radio);
    }

    const caliper = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.11, 0.09), mCaliper);
    caliper.position.set(x > 0 ? 0.04 : -0.04, 0.06, 0.11);
    pivote.add(eje, caliper);
    grupo.add(pivote);
    return { pivote, eje };
  };

  const rDI = crearRuedaDeportiva(-0.82, -1.14);
  const rDD = crearRuedaDeportiva(0.82, -1.14);
  const rTI = crearRuedaDeportiva(-0.82, 1.14);
  const rTD = crearRuedaDeportiva(0.82, 1.14);

  grupo.traverse((o) => {
    if (o.isMesh && o.geometry.type !== 'PlaneGeometry') {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });

  // Piezas del respaldo procedural (se ocultan automáticamente cuando el modelo GLB real está cargado)
  const piezasFallback = [
    ...chasis.children.filter((c) => c !== letreroTaxi && !c.userData?.esHazLuz),
    rDI.pivote,
    rDD.pivote,
    rTI.pivote,
    rTD.pivote,
  ];
  const contenedorGLB = new THREE.Group();
  contenedorGLB.name = 'vehiculo_glb_heroe';
  chasis.add(contenedorGLB);

  const instanciasGLB = new Map();
  let glbActivo = null;
  let claveGLBObjetivo = 'auto_compacto';
  let colorActualHex = 0xf7f9fc;
  let envMapActual = null;
  let nivelNocheActual = 0;
  let activo = true;
  let rotRuedas = 0;
  let velPrev = 0;
  let escalaBase = [1, 1, 1];
  let escalaFallback = [1, 1, 1];

  const resolverClaveGLB = (estilo = {}) => {
    if (estilo.esTaxi || estilo.perfil === 'sedan') return 'auto_sedan';
    if (estilo.perfil === 'camioneta' || estilo.perfil === 'furgon') return 'auto_camioneta';
    if (estilo.perfil === 'deportivo') return 'auto_deportivo';
    return 'auto_compacto';
  };

  const activarGLB = (clave) => {
    claveGLBObjetivo = clave;
    const existente = instanciasGLB.get(clave);
    if (existente) {
      for (const [k, inst] of instanciasGLB.entries()) {
        inst.raiz.visible = k === clave;
      }
      glbActivo = existente;
      glbActivo.aplicarColor(colorActualHex);
      glbActivo.establecerLuces(nivelNocheActual, false);
      for (const p of piezasFallback) p.visible = false;
      letreroTaxi.position.set(0, glbActivo.alturaTechoTaxi, 0.12);
      escalaBase = [1, 1, 1];
      grupo.scale.set(1, 1, 1);
      return;
    }

    cargarVehiculoGLB(clave)
      .then((plantilla) => {
        if (!activo) return;
        let inst = instanciasGLB.get(clave);
        if (!inst) {
          inst = instanciarVehiculoGLB(plantilla, {
            colorHex: colorActualHex,
            envMap: envMapActual,
            sombras: true,
          });
          inst.raiz.visible = false;
          contenedorGLB.add(inst.raiz);
          instanciasGLB.set(clave, inst);
        }
        if (claveGLBObjetivo === clave) {
          activarGLB(clave);
        }
      })
      .catch(() => {
        // Si falla la descarga, mantener respaldo procedural sin romper la conducción
      });
  };

  // Precargar inmediatamente el compacto GLB (Chevrolet Onix Meshopt) para que aparezca sin demora
  activarGLB('auto_compacto');

  return {
    grupo,
    puertaConductor,
    abrirPuerta(anguloRad = 1.12, duracion = 0.28) {
      gsap.killTweensOf(puertaConductor.rotation);
      // En el costado izquierdo (-X), un ángulo negativo abre la puerta hacia afuera
      gsap.to(puertaConductor.rotation, {
        y: -Math.abs(anguloRad),
        duration: duracion,
        ease: anguloRad > 0.05 ? 'power2.out' : 'power2.in',
      });
      // Hundimiento físico de suspensión al subir/bajar del vehículo GLB
      if (glbActivo) {
        gsap.to(chasis.rotation, { z: -0.042, duration: duracion * 0.75, ease: 'power2.out' });
      }
    },
    cerrarPuerta(duracion = 0.24) {
      gsap.killTweensOf(puertaConductor.rotation);
      gsap.to(puertaConductor.rotation, {
        y: 0,
        duration: duracion,
        ease: 'power2.in',
      });
      if (glbActivo) {
        gsap.to(chasis.rotation, { z: 0, duration: duracion * 1.1, ease: 'back.out(1.8)' });
      }
    },
    establecerConductorVisible(visible) {
      grupoConductor.visible = Boolean(visible) && !glbActivo;
    },
    aplicarEstiloVehiculo(estilo = {}) {
      colorActualHex = estilo.color !== undefined ? estilo.color : 0xf7f9fc;
      mPintura.color.setHex(colorActualHex);
      letreroTaxi.visible = Boolean(estilo.esTaxi);
      const esc = Array.isArray(estilo.escala) && estilo.escala.length === 3 ? estilo.escala : [1, 1, 1];
      escalaFallback = [esc[0], esc[1], esc[2]];

      const clave = resolverClaveGLB(estilo);
      activarGLB(clave);
      if (glbActivo && glbActivo.clave === clave) {
        glbActivo.aplicarColor(colorActualHex);
        letreroTaxi.position.set(0, glbActivo.alturaTechoTaxi, 0.12);
        escalaBase = [1, 1, 1];
        grupo.scale.set(1, 1, 1);
      } else {
        letreroTaxi.position.set(0, 1.59, 0.25);
        escalaBase = [...escalaFallback];
        grupo.scale.set(escalaBase[0], escalaBase[1], escalaBase[2]);
      }
    },
    obtenerEscalaBase() {
      return escalaBase;
    },
    establecerEntorno(nuevoEnv) {
      envMapActual = nuevoEnv;
      for (const inst of instanciasGLB.values()) {
        inst.establecerEntorno(nuevoEnv);
      }
    },
    establecerLuces(nivelNoche) {
      nivelNocheActual = nivelNoche || 0;
      mFaro.emissiveIntensity = 1.8 + nivelNocheActual * 2.2;
      mDrl.emissiveIntensity = 2.0 + nivelNocheActual * 1.8;
      mHazLuz.opacity = nivelNocheActual > 0.1 ? Math.min(0.62, nivelNocheActual * 0.58) : 0.0;
      if (glbActivo) {
        glbActivo.establecerLuces(nivelNocheActual, false);
      }
    },
    animar(dt, velocidad, tiempo, giro) {
      rotRuedas -= velocidad * dt * 2.95;

      const angDir = THREE.MathUtils.clamp((giro || 0) * 0.44, -0.46, 0.46);
      if (!glbActivo) {
        rDI.eje.rotation.x = rotRuedas;
        rDD.eje.rotation.x = rotRuedas;
        rTI.eje.rotation.x = rotRuedas;
        rTD.eje.rotation.x = rotRuedas;
        rDI.pivote.rotation.y = THREE.MathUtils.lerp(rDI.pivote.rotation.y, angDir, Math.min(1, dt * 11));
        rDD.pivote.rotation.y = THREE.MathUtils.lerp(rDD.pivote.rotation.y, angDir, Math.min(1, dt * 11));
        volante.rotation.z = THREE.MathUtils.lerp(volante.rotation.z, angDir * 2.1, Math.min(1, dt * 12));
      }

      const acel = THREE.MathUtils.clamp((velocidad - velPrev) / Math.max(0.016, dt), -25, 25);
      velPrev = velocidad;
      // Suspensión dinámica (balanceo en curva + cabeceo al acelerar/frenar + vibración sutil de motor/asfalto)
      const vib = Math.abs(velocidad) > 0.4
        ? Math.sin(tiempo * 22) * Math.min(0.014, Math.abs(velocidad) * 0.0007)
        : Math.sin(tiempo * 34) * 0.0018;
      chasis.position.y = THREE.MathUtils.lerp(chasis.position.y, vib, Math.min(1, dt * 14));
      chasis.rotation.z = THREE.MathUtils.lerp(
        chasis.rotation.z,
        -(giro || 0) * Math.min(1, Math.abs(velocidad) / 14) * 0.058,
        Math.min(1, dt * 7)
      );
      chasis.rotation.x = THREE.MathUtils.lerp(
        chasis.rotation.x,
        acel * 0.0021,
        Math.min(1, dt * 6)
      );

      const frenando = velocidad < -0.2 || acel < -4.0;
      mStop.emissiveIntensity = frenando ? 3.0 : 1.25;
      if (glbActivo) {
        glbActivo.establecerLuces(nivelNocheActual, frenando);
      }
    },
    disponer() {
      activo = false;
      contenedorGLB.parent?.remove(contenedorGLB);
      for (const inst of instanciasGLB.values()) {
        inst.disponer();
      }
      instanciasGLB.clear();
    },
  };
}

/**
 * Avioneta moderna estilizada con fuselaje torneado (LatheGeometry), alas con perfil aerodinámico,
 * winglets, cabina panorámica reflectante, luces de navegación y disco de hélice difuminado.
 */
function crearAvioneta() {
  const grupo = new THREE.Group();
  const fuselajeGrupo = new THREE.Group();
  grupo.add(fuselajeGrupo);

  const mBlanco = new THREE.MeshPhysicalMaterial({
    color: 0xf8f8f5,
    metalness: 0.14,
    roughness: 0.2,
    clearcoat: 0.95,
    clearcoatRoughness: 0.08,
    envMapIntensity: 1.35,
  });
  const mVerde = new THREE.MeshPhysicalMaterial({
    color: 0x175c40,
    metalness: 0.25,
    roughness: 0.25,
    clearcoat: 0.85,
  });
  const mOro = matPbr(0xe8b644, { roughness: 0.24, metalness: 0.82 });
  const mCabina = new THREE.MeshPhysicalMaterial({
    color: 0x182e3b,
    metalness: 0.2,
    roughness: 0.05,
    clearcoat: 1.0,
    envMapIntensity: 1.8,
  });
  const mMetal = matPbr(0x475058, { roughness: 0.34, metalness: 0.78 });
  const mLuzRoja = matPbr(0xff3b30, { emissive: 0xff2d20, emissiveIntensity: 2.5 });
  const mLuzVerde = matPbr(0x34c759, { emissive: 0x24d14c, emissiveIntensity: 2.5 });
  const mLuzBlanca = matPbr(0xffffff, { emissive: 0xffffff, emissiveIntensity: 2.5 });

  // Fuselaje aerodinámico torneado (nariz en -Z)
  const perfilFus = [
    new THREE.Vector2(0.0, 2.25), // nariz
    new THREE.Vector2(0.28, 2.12),
    new THREE.Vector2(0.54, 1.68),
    new THREE.Vector2(0.64, 0.85),
    new THREE.Vector2(0.60, -0.35),
    new THREE.Vector2(0.38, -1.85),
    new THREE.Vector2(0.16, -3.55),
    new THREE.Vector2(0.0, -3.72), // cola
  ];
  const geoFus = new THREE.LatheGeometry(perfilFus, 20);
  geoFus.rotateX(-Math.PI / 2); // +Y del torno apunta a -Z (nariz)
  geoFus.scale(0.95, 1.02, 1.0);
  const fuselaje = new THREE.Mesh(geoFus, mBlanco);
  fuselaje.position.y = 1.05;
  fuselajeGrupo.add(fuselaje);

  // Franja decorativa llanera (verde + oro) a ambos lados
  for (const s of [-1, 1]) {
    const franjaV = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.16, 4.1), mVerde);
    franjaV.position.set(s * 0.56, 1.02, 0.45);
    franjaV.rotation.y = -s * 0.08;
    const franjaO = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.05, 4.0), mOro);
    franjaO.position.set(s * 0.565, 1.13, 0.45);
    franjaO.rotation.y = -s * 0.08;
    fuselajeGrupo.add(franjaV, franjaO);
  }

  // Cabina panorámica aerodinámica
  const cabina = new THREE.Mesh(new THREE.SphereGeometry(0.58, 18, 14), mCabina);
  cabina.scale.set(0.94, 0.72, 1.95);
  cabina.position.set(0, 1.38, -0.45);
  fuselajeGrupo.add(cabina);

  // Ala alta con perfil aerodinámico (NACA cambered airfoil) y winglets
  const perfilAla = new THREE.Shape();
  perfilAla.moveTo(-0.68, 0.0);
  perfilAla.quadraticCurveTo(-0.35, 0.15, 0.18, 0.08);
  perfilAla.lineTo(0.68, -0.01);
  perfilAla.quadraticCurveTo(0.05, -0.04, -0.68, 0.0);

  const geoAla = new THREE.ExtrudeGeometry(perfilAla, {
    depth: 9.2,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.03,
    bevelSegments: 2,
  });
  geoAla.translate(0, 0, -4.6);
  geoAla.rotateY(-Math.PI / 2); // profundidad a lo largo de X (envergadura), borde de ataque en -Z
  const ala = new THREE.Mesh(geoAla, mBlanco);
  ala.position.set(0, 1.66, -0.35);
  fuselajeGrupo.add(ala);

  for (const s of [-1, 1]) {
    // Winglet elevado con acento dorado y luz de navegación
    const winglet = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.62, 0.78), mOro);
    winglet.position.set(s * 4.66, 1.92, -0.22);
    winglet.rotation.z = -s * 0.28;
    const luzNav = new THREE.Mesh(
      new THREE.SphereGeometry(0.075, 10, 10),
      s < 0 ? mLuzRoja : mLuzVerde
    );
    luzNav.position.set(s * 4.72, 1.72, -0.48);

    // Montante aerodinámico del ala
    const montante = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.042, 2.25, 8), mMetal);
    montante.position.set(s * 1.48, 1.12, -0.32);
    montante.rotation.z = s * 0.94;
    fuselajeGrupo.add(winglet, luzNav, montante);
  }

  // Empenaje de cola esculpido (deriva flechada + estabilizador)
  const derivaShape = new THREE.Shape();
  derivaShape.moveTo(0, 0);
  derivaShape.lineTo(1.25, 0);
  derivaShape.lineTo(1.42, 1.28);
  derivaShape.lineTo(0.82, 1.28);
  derivaShape.closePath();
  const geoDeriva = new THREE.ExtrudeGeometry(derivaShape, {
    depth: 0.10,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.02,
    bevelSegments: 2,
  });
  geoDeriva.translate(0, 0, -0.05);
  geoDeriva.rotateY(-Math.PI / 2);
  const deriva = new THREE.Mesh(geoDeriva, mVerde);
  deriva.position.set(0, 1.15, 2.35);
  const luzCola = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 8), mLuzBlanca);
  luzCola.position.set(0, 2.42, 3.74);

  const estabH = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.09, 0.72), mBlanco);
  estabH.position.set(0, 1.18, 3.22);
  fuselajeGrupo.add(deriva, luzCola, estabH);

  // Tren de aterrizaje triciclo con carenados aerodinámicos ("pantalones")
  for (const [rx, rz] of [[-0.95, -0.15], [0.95, -0.15], [0, -1.72]]) {
    const pata = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 0.76, 8), mMetal);
    pata.position.set(rx, 0.54, rz);
    const carenado = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.42, 6, 12), mBlanco);
    carenado.rotation.x = Math.PI / 2;
    carenado.position.set(rx, 0.22, rz);
    fuselajeGrupo.add(pata, carenado);
  }

  // Hélice tripala + disco translúcido de giro
  const helice = new THREE.Group();
  helice.position.set(0, 1.05, -2.30);
  const cono = new THREE.Mesh(new THREE.ConeGeometry(0.21, 0.42, 16), mOro);
  cono.rotation.x = -Math.PI / 2;
  helice.add(cono);

  for (let i = 0; i < 3; i++) {
    const pala = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.94, 0.035), mMetal);
    const a = (i / 3) * Math.PI * 2;
    pala.position.set(Math.cos(a) * 0.48, Math.sin(a) * 0.48, -0.02);
    pala.rotation.z = a - Math.PI / 2;
    helice.add(pala);
  }
  const discoGiro = new THREE.Mesh(
    new THREE.CircleGeometry(0.95, 24),
    new THREE.MeshBasicMaterial({
      color: 0xe6ecf0,
      transparent: true,
      opacity: 0.18,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  discoGiro.position.z = -0.03;
  helice.add(discoGiro);
  fuselajeGrupo.add(helice);

  grupo.traverse((o) => {
    if (o.isMesh && o !== discoGiro) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });

  return {
    grupo,
    animar(dt, velocidad, tiempo, giro, ascenso) {
      helice.rotation.z += dt * (28 + Math.abs(velocidad) * 0.65);
      const alabeo = THREE.MathUtils.clamp((giro || 0) * 0.48, -0.52, 0.52);
      const cabeceo = THREE.MathUtils.clamp((ascenso || 0) * 0.24, -0.26, 0.26);
      fuselajeGrupo.rotation.z = THREE.MathUtils.lerp(fuselajeGrupo.rotation.z, alabeo, Math.min(1, dt * 6));
      fuselajeGrupo.rotation.x = THREE.MathUtils.lerp(fuselajeGrupo.rotation.x, cabeceo, Math.min(1, dt * 6));
      fuselajeGrupo.position.y = Math.sin(tiempo * 2.4) * 0.06;
    },
  };
}

/**
 * Conductor expulsado (estilo GTA) al tomar un vehículo del tráfico:
 * aparece al lado de la puerta del conductor y sale corriendo por la calle unos segundos.
 */
export function crearNpcExpulsado(escena, x, y, z, yawAuto, envMap = null) {
  const grupo = new THREE.Group();
  // Lado izquierdo de la puerta del conductor en coordenadas mundo
  const izqX = -Math.cos(yawAuto);
  const izqZ = Math.sin(yawAuto);
  grupo.position.set(x + izqX * 1.45, y, z + izqZ * 1.45);
  // Corre hacia afuera y ligeramente hacia atrás del auto
  const dirX = izqX * 0.85 + Math.sin(yawAuto) * 0.52;
  const dirZ = izqZ * 0.85 + Math.cos(yawAuto) * 0.52;
  const mag = Math.hypot(dirX, dirZ) || 1;
  const vx = (dirX / mag) * 4.9;
  const vz = (dirZ / mag) * 4.9;
  grupo.rotation.y = Math.atan2(-vx, -vz);
  escena.add(grupo);

  let instancia = null;
  let activo = true;
  let tiempoVida = 0;
  const duracionMax = 4.2;
  const clave = Math.random() < 0.5 ? 'hombre_casual' : 'mujer_casual';

  cargarPlantillaModelo(clave)
    .then((plantilla) => {
      if (!activo) return;
      instancia = instanciarModeloAnimado(plantilla, {
        escalaExtra: 1.0,
        envMap,
        sombras: false,
      });
      instancia.establecerEstado('run', ['Run', 'Walk'], 0.08, 1.18);
      grupo.add(instancia.raiz);
    })
    .catch(() => {});

  return {
    get activo() {
      return activo;
    },
    actualizar(dt, alturaSuperficieFn) {
      if (!activo) return;
      tiempoVida += dt;
      // Pausa breve de sobresalto (0.18s) y luego sale corriendo
      if (tiempoVida > 0.18) {
        grupo.position.x += vx * dt;
        grupo.position.z += vz * dt;
        if (alturaSuperficieFn) {
          grupo.position.y = alturaSuperficieFn(grupo.position.x, grupo.position.z);
        }
      }
      if (instancia) {
        instancia.actualizar(dt);
      }
      if (tiempoVida >= duracionMax) {
        this.disponer();
      }
    },
    disponer() {
      if (!activo) return;
      activo = false;
      escena.remove(grupo);
      if (instancia) {
        instancia.disponer();
        instancia = null;
      }
    },
  };
}

export function crearGestorPersonajes(_gradiente, texturas) {
  const texSombra = texturas?.sombraContacto || null;
  const texTela = texturas?.telaElegante || null;
  const texTelaRelieve = texturas?.telaRelieve || null;
  const raiz = new THREE.Group();
  const modelos = {
    a_pie: crearLlanero(texSombra, { texTela, texTelaRelieve }),
    bicicleta: crearBicicleta(texSombra, { texTela, texTelaRelieve }),
    auto: crearSparkGT(texSombra),
    avioneta: crearAvioneta(),
  };

  // a_pie, bicicleta y avioneta viven en raiz; el auto vive en su propio grupo mundo (autoGrupo)
  // para poder permanecer estacionado en la calle o abrir su puerta mientras el llanero entra/sale.
  for (const id of ['a_pie', 'bicicleta', 'avioneta']) {
    modelos[id].grupo.visible = id === 'a_pie';
    raiz.add(modelos[id].grupo);
  }
  const autoGrupo = modelos.auto.grupo;
  autoGrupo.visible = false;

  let actual = 'a_pie';

  return {
    raiz,
    autoGrupo,
    seleccionar(vehiculo, opciones = {}) {
      const { animarPop = true, mantenerAutoVisible = false } = opciones;
      const nuevo = modelos[vehiculo] ? vehiculo : 'a_pie';
      const cambio = nuevo !== actual;
      actual = nuevo;
      for (const id of ['a_pie', 'bicicleta', 'avioneta']) {
        modelos[id].grupo.visible = id === actual;
      }
      if (actual === 'auto') {
        autoGrupo.visible = true;
        modelos.auto.establecerConductorVisible(true);
      } else if (!mantenerAutoVisible) {
        autoGrupo.visible = false;
      }
      if (cambio && animarPop && modelos[actual]) {
        const g = modelos[actual].grupo;
        const escObj =
          actual === 'auto' && modelos.auto.obtenerEscalaBase
            ? modelos.auto.obtenerEscalaBase()
            : [1, 1, 1];
        gsap.killTweensOf(g.scale);
        gsap.fromTo(
          g.scale,
          { x: escObj[0] * 0.90, y: escObj[1] * 0.90, z: escObj[2] * 0.90 },
          { x: escObj[0], y: escObj[1], z: escObj[2], duration: 0.30, ease: 'back.out(1.5)' }
        );
      }
    },
    abrirPuertaAuto(angulo = 1.12, duracion = 0.28) {
      modelos.auto.abrirPuerta(angulo, duracion);
    },
    cerrarPuertaAuto(duracion = 0.24) {
      modelos.auto.cerrarPuerta(duracion);
    },
    aplicarEstiloAuto(estilo) {
      modelos.auto.aplicarEstiloVehiculo(estilo);
    },
    establecerConductorAutoVisible(visible) {
      modelos.auto.establecerConductorVisible(visible);
    },
    colocarAutoMundo(x, y, z, yaw, visible = true, pitch = 0, roll = 0) {
      autoGrupo.position.set(x, y, z);
      autoGrupo.rotation.order = 'YXZ';
      autoGrupo.rotation.set(pitch, yaw, roll);
      autoGrupo.visible = visible;
    },
    establecerEntorno(envMap) {
      for (const m of Object.values(modelos)) {
        if (typeof m.establecerEntorno === 'function') m.establecerEntorno(envMap);
      }
      const aplicar = (obj) => {
        obj.traverse((o) => {
          if (o.isMesh && o.material && (o.material.isMeshStandardMaterial || o.material.isMeshPhysicalMaterial)) {
            o.material.envMap = envMap;
            o.material.needsUpdate = true;
          }
        });
      };
      aplicar(raiz);
      aplicar(autoGrupo);
    },
    establecerLuces(nivelNoche) {
      if (modelos.auto && typeof modelos.auto.establecerLuces === 'function') {
        modelos.auto.establecerLuces(nivelNoche);
      }
    },
    actualizar(dt, velocidad, tiempo, giro = 0, ascenso = 0) {
      const m = modelos[actual];
      if (m) m.animar(dt, velocidad, tiempo, giro, ascenso);
    },
    disponer() {
      for (const m of Object.values(modelos)) {
        gsap.killTweensOf(m.grupo.scale);
        if (typeof m.disponer === 'function') m.disponer();
      }
      const limpiar = (obj) => {
        obj.traverse((o) => {
          if (o.isMesh) {
            if (o.geometry) o.geometry.dispose();
            if (o.material) {
              if (
                o.material.map &&
                o.material.map !== texSombra &&
                o.material.map !== texTela
              ) {
                o.material.map.dispose();
              }
              if (o.material.bumpMap && o.material.bumpMap !== texTelaRelieve) {
                o.material.bumpMap.dispose();
              }
              o.material.dispose();
            }
          }
        });
      };
      limpiar(raiz);
      limpiar(autoGrupo);
    },
  };
}
