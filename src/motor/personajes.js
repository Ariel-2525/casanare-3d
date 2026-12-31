import * as THREE from 'three';
import gsap from 'gsap';
import { fusionarJerarquia } from './fusion.js';
import { crearGeometriaVehiculoProcedural } from './trafico.js';
import { cargarNivelFlota, crearMaterialFlota, geometriaFlotaLista } from './flota.js';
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
    opacity: texSombra ? 0.96 : 0.32,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.03;
  mesh.renderOrder = 2;
  return mesh;
}

/** Protagonista llanero con esqueleto GLB y animación procedural. */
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

  const promesaAvatar = cargarPlantillaModelo('llanero')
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
    .catch((err) => {
      console.warn('No se pudo cargar el modelo del protagonista:', err);
      if (eliminado) return;
      const cuerpo = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 1.0, 4, 8), matPbr(0xf7f2e7));
      cuerpo.position.y = 0.8;
      const cabeza = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), matPbr(0xd69b72));
      cabeza.position.y = 1.62;
      grupo.add(cuerpo, cabeza);
    });

  return {
    grupo,
    listo: promesaAvatar,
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
    if (o.isMesh && !o.material.transparent) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  // Los pedales se mantienen horizontales, así que se fusionan por separado
  for (const b of [bielaI, bielaD]) {
    const piv = new THREE.Group();
    piv.position.copy(b.pedal.position);
    b.piv.remove(b.pedal);
    b.pedal.position.set(0, 0, 0);
    piv.add(b.pedal);
    b.piv.add(piv);
    b.pedal = piv;
  }
  fusionarJerarquia(grupo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.3 }));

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

/** Vehículo del jugador: modelos GLB para autos y geometría procedural para moto y furgón. */
function crearSparkGT(texSombra, calidad = null) {
  const grupo = new THREE.Group();
  const sombra = crearSombraPiso(texSombra, 1.25, 2.2);
  grupo.add(sombra);
  const chasis = new THREE.Group();
  grupo.add(chasis);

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
      data[idx] = 244;
      data[idx + 1] = 248;
      data[idx + 2] = 255;
      data[idx + 3] = Math.round(a * 255);
    }
  }
  ctxHaz.putImageData(imgData, 0, 0);
  const texHaz = new THREE.CanvasTexture(canvasHaz);
  texHaz.colorSpace = THREE.SRGBColorSpace;

  const mHazLuz = new THREE.MeshBasicMaterial({
    map: texHaz,
    color: 0xf4f8ff,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    toneMapped: false,
  });

  const haces = [-1, 1].map((s) => {
    const haz = new THREE.Mesh(new THREE.PlaneGeometry(2.85, 9.6), mHazLuz);
    haz.rotation.x = -Math.PI / 2;
    haz.position.set(s * 0.56, 0.08, -6.55);
    haz.renderOrder = 3;
    haz.visible = false;
    chasis.add(haz);
    return haz;
  });

  const letreroTaxi = new THREE.Mesh(
    new THREE.BoxGeometry(0.52, 0.16, 0.2),
    new THREE.MeshStandardMaterial({ color: 0xffd224, emissive: 0xffb800, emissiveIntensity: 0.9 })
  );
  letreroTaxi.visible = false;
  chasis.add(letreroTaxi);

  const contenedor = new THREE.Group();
  chasis.add(contenedor);
  const instancias = new Map();
  let activo = null;
  let claveObjetivo = 'auto_deportivo';
  let colorActual = 0xf7f9fc;
  let envMapActual = null;
  let nivelNoche = 0;
  let vivo = true;
  let velPrev = 0;
  let frenandoActual = false;
  const ligero = calidad?.id === 'bajo';
  const pilotoGrupo = new THREE.Group();
  pilotoGrupo.visible = false;
  chasis.add(pilotoGrupo);
  let piloto = null;
  cargarPlantillaModelo('llanero')
    .then((plantilla) => {
      if (!vivo) return;
      piloto = instanciarModeloAnimado(plantilla, {
        escalaExtra: 0.96,
        colores: {
          brown: 0xf7f2e7,
          red: 0xb82424,
          lightblue: 0x223850,
          beige: 0xecdab4,
          brown2: 0x4b2a17,
          skin: 0xd69b72,
        },
        envMap: envMapActual,
        sombras: Boolean(calidad?.sombras),
      });
      piloto.establecerEstado('moto', ['SitDown', 'Idle'], 0.08, 1.0);
      piloto.raiz.position.set(0, 0.14, 0.18);
      pilotoGrupo.add(piloto.raiz);
    })
    .catch(() => {});

  const montarFlota = (inst, geo, mat) => {
    const malla = new THREE.Mesh(geo, mat);
    malla.castShadow = true;
    malla.receiveShadow = true;
    inst.raiz.clear();
    inst.raiz.add(malla);
    inst.alturaTechoTaxi = geo.boundingBox.max.y + 0.06;
    if (activo === inst) letreroTaxi.position.set(0, inst.alturaTechoTaxi, 0.12);
  };

  const crearProcedural = (perfil, claveFlota) => {
    const g = crearGeometriaVehiculoProcedural(perfil);
    const raiz = new THREE.Group();
    const mPint = new THREE.MeshPhysicalMaterial({
      color: colorActual, roughness: 0.27, metalness: 0.48, clearcoat: 0.92, clearcoatRoughness: 0.08,
      envMap: envMapActual, envMapIntensity: 1.18,
    });
    const mDet = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.2, envMap: envMapActual, envMapIntensity: 0.55 });
    const mLuz = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
    for (const [geo, mat] of [[g.carroceria, mPint], [g.detalle, mDet], [g.luces, mLuz]]) {
      const m = new THREE.Mesh(geo, mat);
      m.castShadow = mat !== mLuz;
      raiz.add(m);
    }
    g.carroceria.computeBoundingBox();
    const flota = claveFlota || { moto: 'moto', bus: 'bus', furgon: 'furgon' }[perfil];
    const mat = crearMaterialFlota(envMapActual, ligero);
    mat.userData.uPintura.value.setHex(colorActual);
    const inst = {
      raiz,
      clave: `proc_${perfil}`,
      alturaTechoTaxi: g.carroceria.boundingBox.max.y + 0.06,
      aplicarColor: (hex) => { mPint.color.setHex(hex); mat.userData.uPintura.value.setHex(hex); },
      establecerEntorno: (env) => {
        for (const m of [mPint, mDet, mat]) { m.envMap = env; m.needsUpdate = true; }
      },
      establecerLuces: (n, frenando) => {
        const k = frenando ? 1.85 : 0.92 + n * 0.55;
        mLuz.color.setRGB(k, k, k);
        mat.userData.uNoche.value = n || 0;
        mat.userData.uFreno.value = frenando ? 1 : 0;
      },
      disponer: () => { Object.values(g).forEach((x) => x.dispose()); [mPint, mDet, mLuz, mat].forEach((x) => x.dispose()); },
    };
    if (flota) {
      const lista = geometriaFlotaLista(flota, 'cerca');
      if (lista) montarFlota(inst, lista, mat);
      else {
        const cargarConReintento = (restantes) => {
          cargarNivelFlota(flota, 'cerca')
            .then((geo) => {
              if (!vivo) return;
              montarFlota(inst, geo, mat);
            })
            .catch(() => {
              if (vivo && restantes > 0) setTimeout(() => cargarConReintento(restantes - 1), 2200);
            });
        };
        cargarConReintento(3);
      }
    }
    return inst;
  };

  const resolverClave = (estilo) => {
    if (estilo.flota) return `flota_${estilo.flota}`;
    if (estilo.perfil === 'moto') return 'flota_moto';
    if (estilo.perfil === 'bus') return 'flota_bus';
    if (estilo.perfil === 'furgon') return 'flota_furgon';
    if (estilo.perfil === 'camioneta') return 'auto_camioneta';
    return 'auto_deportivo';
  };

  const mostrar = (inst) => {
    for (const i of instancias.values()) i.raiz.visible = i === inst;
    activo = inst;
    inst.aplicarColor(colorActual);
    inst.establecerLuces(nivelNoche, false);
    letreroTaxi.position.set(0, inst.alturaTechoTaxi, 0.12);
    const moto = inst.clave === 'proc_moto' || inst.clave === 'flota_moto';
    const camioneta = inst.clave === 'auto_camioneta' || inst.clave === 'flota_pickup' || inst.clave === 'flota_suv' || inst.clave === 'flota_pickupCarga';
    const bus = inst.clave === 'proc_bus' || /^flota_(bus|camion|caja|cisterna|plataforma)/.test(inst.clave);
    sombra.scale.set(moto ? 0.45 : bus ? 1.28 : camioneta ? 1.18 : 1.02, 1, moto ? 0.55 : bus ? 1.85 : camioneta ? 1.22 : 1.05);
    haces[0].position.x = moto ? 0 : -0.56;
    haces[1].userData.oculta = moto;
    haces[1].visible = !moto && mHazLuz.opacity > 0;
    pilotoGrupo.visible = moto && pilotoGrupo.userData.montar === true;
  };

  const registrar = (clave, inst) => {
    inst.raiz.visible = false;
    contenedor.add(inst.raiz);
    instancias.set(clave, inst);
    return inst;
  };

  const activar = (clave, perfil) => {
    claveObjetivo = clave;
    const existente = instancias.get(clave);
    if (existente) return mostrar(existente);
    if (clave.startsWith('proc_')) return mostrar(registrar(clave, crearProcedural(perfil)));
    if (clave.startsWith('flota_')) {
      const perfilFlota = clave === 'flota_moto' ? 'moto' : clave === 'flota_bus' || clave === 'flota_buseta' ? 'bus' : perfil;
      const inst = crearProcedural(perfilFlota, clave.slice(6));
      inst.clave = clave;
      return mostrar(registrar(clave, inst));
    }
    cargarVehiculoGLB(clave)
      .then((plantilla) => {
        if (!vivo) return;
        const inst = instancias.get(clave) || registrar(clave, instanciarVehiculoGLB(plantilla, { colorHex: colorActual, envMap: envMapActual, sombras: true }));
        if (claveObjetivo === clave) mostrar(inst);
      })
      .catch((err) => {
        console.warn(`No se pudo cargar ${clave}:`, err);
        if (!vivo) return;
        const inst = instancias.get(clave) || registrar(clave, crearProcedural(perfil));
        if (claveObjetivo === clave) mostrar(inst);
      });
  };

  activar('auto_deportivo', 'auto');

  return {
    grupo,
    abrirPuerta(_angulo = 1.12, duracion = 0.28) {
      gsap.to(chasis.rotation, { z: -0.042, duration: duracion * 0.75, ease: 'power2.out' });
    },
    cerrarPuerta(duracion = 0.24) {
      gsap.to(chasis.rotation, { z: 0, duration: duracion * 1.1, ease: 'back.out(1.8)' });
    },
    aplicarEstiloVehiculo(estilo = {}) {
      colorActual = estilo.color ?? 0xf7f9fc;
      letreroTaxi.visible = Boolean(estilo.esTaxi);
      activar(resolverClave(estilo), estilo.perfil || 'auto');
    },
    establecerEntorno(env) {
      envMapActual = env;
      for (const inst of instancias.values()) inst.establecerEntorno(env);
      if (piloto) piloto.establecerEntorno(env);
    },
    establecerPilotoMoto(visible) {
      pilotoGrupo.userData.montar = Boolean(visible);
      const moto = activo?.clave === 'proc_moto' || activo?.clave === 'flota_moto';
      pilotoGrupo.visible = Boolean(visible) && moto;
    },
    establecerLuces(n, frenando) {
      nivelNoche = n || 0;
      if (typeof frenando === 'boolean') frenandoActual = frenando;
      mHazLuz.opacity = nivelNoche > 0.1 ? Math.min(0.72, nivelNoche * 0.66) : 0;
      for (const h of haces) h.visible = mHazLuz.opacity > 0 && !h.userData.oculta;
      if (activo) activo.establecerLuces(nivelNoche, frenandoActual);
    },
    get nivelNoche() {
      return nivelNoche;
    },
    animar(dt, velocidad, tiempo, giro, _ascenso, frenando = false) {
      const acel = THREE.MathUtils.clamp((velocidad - velPrev) / Math.max(0.016, dt), -25, 25);
      velPrev = velocidad;
      const vib = Math.abs(velocidad) > 0.4
        ? Math.sin(tiempo * 22) * Math.min(0.014, Math.abs(velocidad) * 0.0007)
        : Math.sin(tiempo * 34) * 0.0018;
      const moto = activo?.clave === 'proc_moto' || activo?.clave === 'flota_moto';
      chasis.position.y = THREE.MathUtils.lerp(chasis.position.y, vib, Math.min(1, dt * 14));
      chasis.rotation.z = THREE.MathUtils.lerp(chasis.rotation.z, -(giro || 0) * Math.min(1, Math.abs(velocidad) / 14) * (moto ? -0.3 : 0.058), Math.min(1, dt * 7));
      chasis.rotation.x = THREE.MathUtils.lerp(chasis.rotation.x, acel * 0.0021, Math.min(1, dt * 6));
      frenandoActual = Boolean(frenando) || velocidad < -0.2 || acel < -4.0;
      if (activo) activo.establecerLuces(nivelNoche, frenandoActual);
      if (piloto && pilotoGrupo.visible) {
        if (piloto.establecerParametros) piloto.establecerParametros(null, giro || 0);
        piloto.actualizar(dt);
      }
    },
    disponer() {
      vivo = false;
      contenedor.parent?.remove(contenedor);
      for (const inst of instancias.values()) inst.disponer();
      instancias.clear();
      if (piloto) {
        piloto.disponer();
        piloto = null;
      }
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
  // Ventanillas laterales de cabina ejecutiva, con marco oscuro
  for (const s of [-1, 1]) {
    for (const z of [-0.85, -0.28, 0.28]) {
      const marco = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.28, 0.42), mMetal);
      marco.position.set(s * 0.58, 1.28, z);
      const vidrio = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.22, 0.34), mCabina);
      vidrio.position.set(s * 0.61, 1.28, z);
      fuselajeGrupo.add(marco, vidrio);
    }
  }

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
  fusionarJerarquia(grupo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.2 }));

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
          grupo.position.y = alturaSuperficieFn(grupo.position.x, grupo.position.z, grupo.position.y);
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

export function crearGestorPersonajes(texturas, calidad = null) {
  const texSombra = texturas?.sombraContacto || null;
  const texTela = texturas?.telaElegante || null;
  const texTelaRelieve = texturas?.telaRelieve || null;
  const raiz = new THREE.Group();
  const modelos = {
    a_pie: crearLlanero(texSombra, { texTela, texTelaRelieve }),
    bicicleta: crearBicicleta(texSombra, { texTela, texTelaRelieve }),
    auto: crearSparkGT(texSombra, calidad),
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
    avatarListo: modelos.a_pie.listo,
    seleccionar(vehiculo, opciones = {}) {
      const { animarPop = true, mantenerAutoVisible = false } = opciones;
      const nuevo = modelos[vehiculo] ? vehiculo : 'a_pie';
      const cambio = nuevo !== actual;
      actual = nuevo;
      for (const id of ['a_pie', 'bicicleta', 'avioneta']) {
        modelos[id].grupo.visible = id === actual;
      }
      autoGrupo.visible = actual === 'auto' || mantenerAutoVisible;
      if (typeof modelos.auto.establecerPilotoMoto === 'function') {
        modelos.auto.establecerPilotoMoto(actual === 'auto');
      }
      if (cambio && animarPop && modelos[actual]) {
        const g = modelos[actual].grupo;
        const escObj = [1, 1, 1];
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
      if (typeof modelos.auto.establecerPilotoMoto === 'function') {
        modelos.auto.establecerPilotoMoto(actual === 'auto');
      }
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
    actualizar(dt, velocidad, tiempo, giro = 0, ascenso = 0, frenando = false) {
      const m = modelos[actual];
      if (m) m.animar(dt, velocidad, tiempo, giro, ascenso, frenando);
      // El auto estacionado sigue visible al caminar: mantiene faros y freno según la hora.
      if (actual !== 'auto' && autoGrupo.visible && modelos.auto?.establecerLuces) {
        modelos.auto.establecerLuces(modelos.auto.nivelNoche ?? 0, false);
      }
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
