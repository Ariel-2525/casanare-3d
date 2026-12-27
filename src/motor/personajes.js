import * as THREE from 'three';
import gsap from 'gsap';
import { aplicarShaderPersonaje, subdividirOrganico } from './efectos.js';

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
 * Protagonista llanero contemporáneo estilo GTA VI tropical:
 * - Geometrías anatómicas torneadas y suavizadas con LoopSubdivision (three-subdivide)
 * - Vestuario acorde moderno: guayabera/camisa llanera de lino marfil con mangas arremangadas,
 *   pañuelo fino ceñido al cuello, jean índigo oscuro, cinturón de cuero, botas lustradas y sombrero pelo e' guama
 * - Shader cinematográfico rim-light + subsurface en piel y telas
 * - Locomoción fluida continua con amortiguación exponencial, flexión de rodillas/codos/tobillos y respiración
 */
function crearLlanero(texSombra, opciones = {}) {
  const { enBicicleta = false, texTela = null, texTelaRelieve = null } = opciones;
  const grupo = new THREE.Group();

  const mPiel = aplicarShaderPersonaje(
    matPbr(0xd69b72, { roughness: 0.48, metalness: 0.02 }),
    { fuerzaRim: 1.05, fuerzaWrap: 1.35, tinteSubsurface: 0xffc6a0 }
  );
  const mCabello = aplicarShaderPersonaje(
    matPbr(0x1b1512, { roughness: 0.58, metalness: 0.04 }),
    { fuerzaRim: 0.85, fuerzaWrap: 0.4 }
  );
  const mCamisa = aplicarShaderPersonaje(
    matPbr(0xf7f3e9, {
      map: texTela,
      bumpMap: texTelaRelieve,
      bumpScale: 0.012,
      roughness: 0.58,
      metalness: 0.02,
    }),
    { fuerzaRim: 0.95, fuerzaWrap: 0.95 }
  );
  const mCamisaDetalle = aplicarShaderPersonaje(
    matPbr(0xe8e0cf, {
      map: texTela,
      roughness: 0.60,
      metalness: 0.02,
    }),
    { fuerzaRim: 0.85, fuerzaWrap: 0.8 }
  );
  const mJean = aplicarShaderPersonaje(
    matPbr(0x22384e, {
      map: texTela,
      bumpMap: texTelaRelieve,
      bumpScale: 0.016,
      roughness: 0.72,
      metalness: 0.03,
    }),
    { fuerzaRim: 0.8, fuerzaWrap: 0.6 }
  );
  const mCinturon = aplicarShaderPersonaje(
    new THREE.MeshPhysicalMaterial({
      color: 0x3b2214,
      roughness: 0.30,
      metalness: 0.08,
      clearcoat: 0.58,
      clearcoatRoughness: 0.24,
    }),
    { fuerzaRim: 0.7, fuerzaWrap: 0.3 }
  );
  const mBota = aplicarShaderPersonaje(
    new THREE.MeshPhysicalMaterial({
      color: 0x4c2b18,
      roughness: 0.26,
      metalness: 0.10,
      clearcoat: 0.68,
      clearcoatRoughness: 0.22,
    }),
    { fuerzaRim: 0.85, fuerzaWrap: 0.35 }
  );
  const mSuela = matPbr(0x191716, { roughness: 0.85 });
  const mPanuelo = aplicarShaderPersonaje(
    matPbr(0x9e2124, { roughness: 0.42, metalness: 0.06 }),
    { fuerzaRim: 0.9, fuerzaWrap: 0.7 }
  );
  const mSombrero = aplicarShaderPersonaje(
    matPbr(0xefe1be, {
      map: texTela,
      bumpMap: texTelaRelieve,
      bumpScale: 0.010,
      roughness: 0.62,
      metalness: 0.02,
    }),
    { fuerzaRim: 1.0, fuerzaWrap: 0.85 }
  );
  const mCinta = matPbr(0x211813, { roughness: 0.36, metalness: 0.08 });
  const mMetal = matPbr(0xe8c15a, { roughness: 0.18, metalness: 0.92 });
  const mLente = new THREE.MeshPhysicalMaterial({
    color: 0x101824,
    metalness: 0.35,
    roughness: 0.05,
    clearcoat: 1.0,
    envMapIntensity: 2.0,
  });

  if (!enBicicleta) {
    grupo.add(crearSombraPiso(texSombra, 0.56, 0.56));
  }

  const cuerpo = new THREE.Group();
  grupo.add(cuerpo);

  // Piernas anatómicas con jean entallado y botas llaneras esculpidas
  const geoMuslo = new THREE.CapsuleGeometry(0.094, 0.31, 8, 16);
  const geoPantorrilla = new THREE.CapsuleGeometry(0.076, 0.24, 8, 16);
  const geoPieBota = subdividirOrganico(new THREE.CapsuleGeometry(0.066, 0.15, 6, 12), 1);

  const crearPierna = (xOff) => {
    const cadera = new THREE.Group();
    cadera.position.set(xOff, 0.94, 0);

    const muslo = new THREE.Mesh(geoMuslo, mJean);
    muslo.position.y = -0.22;
    muslo.scale.set(0.98, 1.0, 1.04);
    cadera.add(muslo);

    const rodilla = new THREE.Group();
    rodilla.position.set(0, -0.44, 0);
    cadera.add(rodilla);

    const pantorrilla = new THREE.Mesh(geoPantorrilla, mJean);
    pantorrilla.position.y = -0.17;
    const canaBota = new THREE.Mesh(new THREE.CylinderGeometry(0.081, 0.073, 0.21, 16), mBota);
    canaBota.position.y = -0.34;

    const tobillo = new THREE.Group();
    tobillo.position.set(0, -0.44, 0);
    const pie = new THREE.Mesh(geoPieBota, mBota);
    pie.rotation.x = Math.PI / 2;
    pie.position.set(0, -0.01, -0.052);
    const suela = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.15, 6, 10), mSuela);
    suela.rotation.x = Math.PI / 2;
    suela.scale.set(1.06, 1.02, 0.32);
    suela.position.set(0, -0.052, -0.048);
    tobillo.add(pie, suela);

    rodilla.add(pantorrilla, canaBota, tobillo);
    return { cadera, rodilla, tobillo };
  };

  const piernaIzq = crearPierna(-0.122);
  const piernaDer = crearPierna(0.122);
  cuerpo.add(piernaIzq.cadera, piernaDer.cadera);

  // Pelvis orgánica continua (sin huecos entre torso y piernas)
  const caderaBase = new THREE.Mesh(
    subdividirOrganico(new THREE.SphereGeometry(0.175, 14, 10), 1),
    mJean
  );
  caderaBase.scale.set(1.06, 0.62, 0.68);
  caderaBase.position.y = 0.91;
  cuerpo.add(caderaBase);

  const torsoGrupo = new THREE.Group();
  torsoGrupo.position.y = 0.99;
  cuerpo.add(torsoGrupo);

  // Torso esculpido en una sola silueta anatómica continua (pecho, cintura, faldón) + LoopSubdivision
  const perfilTorso = [
    new THREE.Vector2(0.0, -0.12),
    new THREE.Vector2(0.198, -0.115),
    new THREE.Vector2(0.186, 0.01),
    new THREE.Vector2(0.168, 0.12),
    new THREE.Vector2(0.182, 0.28),
    new THREE.Vector2(0.214, 0.45),
    new THREE.Vector2(0.202, 0.56),
    new THREE.Vector2(0.115, 0.60),
    new THREE.Vector2(0.092, 0.64),
    new THREE.Vector2(0.0, 0.64),
  ];
  const geoTorsoBase = new THREE.LatheGeometry(perfilTorso, 20);
  const geoTorso = subdividirOrganico(geoTorsoBase, 1);
  if (geoTorso !== geoTorsoBase) geoTorsoBase.dispose();
  const camisa = new THREE.Mesh(geoTorso, mCamisa);
  camisa.scale.set(1.16, 1.0, 0.68);
  torsoGrupo.add(camisa);

  // Tapeta fina y discreta con 4 botones perlados/dorados suaves
  const tapeta = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.52, 4, 8), mCamisaDetalle);
  tapeta.scale.set(1.25, 1.0, 0.35);
  tapeta.position.set(0, 0.28, -0.132);
  torsoGrupo.add(tapeta);

  for (let i = 0; i < 4; i++) {
    const boton = new THREE.Mesh(new THREE.SphereGeometry(0.011, 10, 8), mMetal);
    boton.position.set(0, 0.49 - i * 0.11, -0.141);
    torsoGrupo.add(boton);
  }

  // Cinturón de cuero natural con hebilla sobria y elegante
  const cinturon = new THREE.Mesh(new THREE.TorusGeometry(0.172, 0.024, 10, 24), mCinturon);
  cinturon.rotation.x = Math.PI / 2;
  cinturon.scale.set(1.14, 0.72, 1.0);
  cinturon.position.y = 0.035;
  const hebilla = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.007, 8, 16), mMetal);
  hebilla.scale.set(1.2, 0.85, 0.7);
  hebilla.position.set(0, 0.035, -0.136);
  torsoGrupo.add(cinturon, hebilla);

  // Hombros suavemente integrados y cuello natural
  for (const s of [-1, 1]) {
    const hombro = new THREE.Mesh(new THREE.SphereGeometry(0.088, 16, 12), mCamisa);
    hombro.scale.set(1.06, 0.94, 0.88);
    hombro.position.set(s * 0.205, 0.525, 0);
    torsoGrupo.add(hombro);
  }

  const cuelloPiel = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.076, 0.13, 16), mPiel);
  cuelloPiel.position.y = 0.675;
  torsoGrupo.add(cuelloPiel);

  // Pañuelo llanero moderno fino y ceñido al cuello (sin cono rígido flotante)
  const aroPanuelo = new THREE.Mesh(new THREE.TorusGeometry(0.094, 0.018, 10, 22), mPanuelo);
  aroPanuelo.rotation.x = Math.PI / 2;
  aroPanuelo.position.set(0, 0.618, 0.004);
  const nudoPanuelo = new THREE.Mesh(new THREE.SphereGeometry(0.024, 12, 10), mPanuelo);
  nudoPanuelo.scale.set(1.15, 0.8, 0.85);
  nudoPanuelo.position.set(0.012, 0.602, -0.098);
  const caidaPanuelo = new THREE.Mesh(new THREE.CapsuleGeometry(0.020, 0.065, 6, 10), mPanuelo);
  caidaPanuelo.scale.set(1.2, 1.0, 0.35);
  caidaPanuelo.rotation.z = -0.18;
  caidaPanuelo.rotation.x = -0.14;
  caidaPanuelo.position.set(0.022, 0.545, -0.114);
  torsoGrupo.add(aroPanuelo, nudoPanuelo, caidaPanuelo);

  // Brazos articulados con mangas arremangadas a medio brazo (piel real en antebrazo y mano)
  const crearBrazo = (xOff, conReloj = false) => {
    const hombro = new THREE.Group();
    hombro.position.set(xOff, 0.525, 0);
    const mangaSup = new THREE.Mesh(new THREE.CapsuleGeometry(0.064, 0.21, 8, 16), mCamisa);
    mangaSup.position.y = -0.145;
    const doblezManga = new THREE.Mesh(new THREE.TorusGeometry(0.060, 0.012, 8, 16), mCamisaDetalle);
    doblezManga.rotation.x = Math.PI / 2;
    doblezManga.position.y = -0.255;
    hombro.add(mangaSup, doblezManga);

    const codo = new THREE.Group();
    codo.position.set(0, -0.285, 0);
    hombro.add(codo);

    const antePiel = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.19, 8, 14), mPiel);
    antePiel.position.y = -0.125;
    const mano = new THREE.Mesh(new THREE.SphereGeometry(0.050, 14, 12), mPiel);
    mano.scale.set(0.82, 1.15, 0.78);
    mano.position.y = -0.258;
    codo.add(antePiel, mano);

    if (conReloj) {
      const correa = new THREE.Mesh(new THREE.TorusGeometry(0.048, 0.008, 8, 16), mCinturon);
      correa.rotation.x = Math.PI / 2;
      correa.position.y = -0.212;
      const cajaReloj = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.008, 12), mMetal);
      cajaReloj.rotation.z = Math.PI / 2;
      cajaReloj.position.set(-0.051, -0.212, -0.005);
      codo.add(correa, cajaReloj);
    }

    return { hombro, codo };
  };
  const brazoIzq = crearBrazo(-0.248, true);
  const brazoDer = crearBrazo(0.248, false);
  torsoGrupo.add(brazoIzq.hombro, brazoDer.hombro);

  // Cabeza esculpida suave + barba perfilada + gafas aviador + sombrero pelo e' guama subdividido
  const cabezaGrupo = new THREE.Group();
  cabezaGrupo.position.y = 0.82;
  torsoGrupo.add(cabezaGrupo);

  const craneo = new THREE.Mesh(new THREE.SphereGeometry(0.150, 26, 20), mPiel);
  craneo.scale.set(0.92, 1.08, 0.97);
  cabezaGrupo.add(craneo);

  const nariz = new THREE.Mesh(new THREE.CapsuleGeometry(0.014, 0.026, 6, 10), mPiel);
  nariz.rotation.x = -0.35;
  nariz.position.set(0, -0.006, -0.146);
  const barba = new THREE.Mesh(
    new THREE.SphereGeometry(0.144, 22, 14, 0, Math.PI * 2, Math.PI * 0.59, Math.PI * 0.32),
    mCabello
  );
  barba.scale.set(0.91, 1.02, 0.96);
  barba.position.set(0, -0.016, -0.011);
  cabezaGrupo.add(nariz, barba);

  for (const s of [-1, 1]) {
    const oreja = new THREE.Mesh(new THREE.SphereGeometry(0.029, 12, 10), mPiel);
    oreja.scale.set(0.52, 1.12, 0.78);
    oreja.position.set(s * 0.138, 0.004, 0.0);
    const ceja = new THREE.Mesh(new THREE.CapsuleGeometry(0.006, 0.030, 4, 8), mCabello);
    ceja.rotation.z = Math.PI * 0.5 - s * 0.09;
    ceja.position.set(s * 0.050, 0.058, -0.138);
    cabezaGrupo.add(oreja, ceja);
  }

  const cabello = new THREE.Mesh(
    new THREE.SphereGeometry(0.155, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.56),
    mCabello
  );
  cabello.rotation.x = 0.25;
  cabello.position.set(0, 0.022, 0.014);
  cabezaGrupo.add(cabello);

  // Gafas aviador estilizadas
  const puenteGafas = new THREE.Mesh(new THREE.CapsuleGeometry(0.004, 0.036, 4, 8), mMetal);
  puenteGafas.rotation.z = Math.PI / 2;
  puenteGafas.position.set(0, 0.025, -0.148);
  const puenteSup = new THREE.Mesh(new THREE.CapsuleGeometry(0.0035, 0.096, 4, 8), mMetal);
  puenteSup.rotation.z = Math.PI / 2;
  puenteSup.position.set(0, 0.044, -0.147);
  cabezaGrupo.add(puenteGafas, puenteSup);
  for (const s of [-1, 1]) {
    const lente = new THREE.Mesh(new THREE.CylinderGeometry(0.039, 0.035, 0.012, 18), mLente);
    lente.rotation.x = Math.PI / 2;
    lente.scale.set(1.12, 1, 0.84);
    lente.position.set(s * 0.053, 0.020, -0.146);
    const aro = new THREE.Mesh(new THREE.TorusGeometry(0.038, 0.0048, 8, 20), mMetal);
    aro.scale.set(1.12, 0.84, 1);
    aro.position.set(s * 0.053, 0.020, -0.148);
    cabezaGrupo.add(lente, aro);
  }

  // Sombrero llanero pelo e' guama con perfil elegante y curvatura natural
  const perfilSombrero = [
    new THREE.Vector2(0.0, 0.168),
    new THREE.Vector2(0.102, 0.184),
    new THREE.Vector2(0.156, 0.150),
    new THREE.Vector2(0.175, 0.020),
    new THREE.Vector2(0.305, 0.0),
    new THREE.Vector2(0.388, 0.028),
    new THREE.Vector2(0.405, 0.048),
  ];
  const geoSombrero = new THREE.LatheGeometry(perfilSombrero, 36);
  const posS = geoSombrero.attributes.position;
  for (let i = 0; i < posS.count; i++) {
    const x = posS.getX(i);
    const y = posS.getY(i);
    const z = posS.getZ(i);
    const r = Math.hypot(x, z);
    if (r > 0.19) {
      const factorAla = (r - 0.19) / 0.215;
      const curvaLat = (x * x) / (r * r + 1e-5);
      posS.setY(i, y + factorAla * curvaLat * 0.060 - factorAla * (1 - curvaLat) * 0.018);
    }
  }
  geoSombrero.computeVertexNormals();

  const sombrero = new THREE.Group();
  sombrero.position.set(0, 0.098, 0.005);
  sombrero.rotation.x = -0.06;
  const copaYAla = new THREE.Mesh(geoSombrero, mSombrero);
  copaYAla.material.side = THREE.DoubleSide;
  const cinta = new THREE.Mesh(new THREE.CylinderGeometry(0.173, 0.181, 0.040, 30), mCinta);
  cinta.position.y = 0.034;
  const ribeteSomb = new THREE.Mesh(new THREE.TorusGeometry(0.178, 0.0045, 6, 30), mMetal);
  ribeteSomb.rotation.x = Math.PI / 2;
  ribeteSomb.position.y = 0.016;
  sombrero.add(copaYAla, cinta, ribeteSomb);
  cabezaGrupo.add(sombrero);

  grupo.traverse((o) => {
    if (o.isMesh && o.material !== mLente) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });

  if (enBicicleta) {
    brazoIzq.hombro.rotation.x = 0.85;
    brazoDer.hombro.rotation.x = 0.85;
    brazoIzq.codo.rotation.x = 0.35;
    brazoDer.codo.rotation.x = 0.35;
    torsoGrupo.rotation.x = -0.28;
    cabezaGrupo.rotation.x = 0.24;
  }

  // Estado continuo para locomoción ultra fluida (sin saltos al arrancar, correr o detenerse)
  let movSuave = 0;
  let fasePaso = 0;
  let giroSuave = 0;

  return {
    grupo,
    animar(dt, velocidad, tiempo, giro = 0) {
      const movObj = Math.min(1.65, Math.abs(velocidad) / 7.0);
      const suav = 1 - Math.exp(-Math.min(0.1, dt) * 10.5);
      movSuave += (movObj - movSuave) * suav;
      giroSuave += ((giro || 0) - giroSuave) * (1 - Math.exp(-Math.min(0.1, dt) * 8.0));

      if (enBicicleta) {
        fasePaso += dt * (movSuave > 0.03 ? 6.5 + movSuave * 3.8 : 1.5);
        const amp = THREE.MathUtils.lerp(0.03, 0.56, Math.min(1, movSuave * 2.5));
        piernaIzq.cadera.rotation.x = 0.65 + Math.sin(fasePaso) * amp;
        piernaDer.cadera.rotation.x = 0.65 - Math.sin(fasePaso) * amp;
        piernaIzq.rodilla.rotation.x = -0.75 - Math.cos(fasePaso) * amp * 0.62;
        piernaDer.rodilla.rotation.x = -0.75 + Math.cos(fasePaso) * amp * 0.62;
        piernaIzq.tobillo.rotation.x = Math.cos(fasePaso) * 0.14;
        piernaDer.tobillo.rotation.x = -Math.cos(fasePaso) * 0.14;
        return;
      }

      // Avance continuo de fase (no salta nunca al cambiar velocidad!)
      const freq = THREE.MathUtils.lerp(1.65, 9.6 + Math.max(0, movSuave - 1) * 3.2, Math.min(1, movSuave * 1.6));
      fasePaso += dt * freq;

      const factorMov = THREE.MathUtils.smoothstep(movSuave, 0.02, 0.28);
      const amp = Math.min(0.84, movSuave * 0.56);
      const s = Math.sin(fasePaso);
      const c = Math.cos(fasePaso);
      const resp = Math.sin(tiempo * 2.1);

      // Piernas con zancada orgánica, flexión real de rodilla y despegue de tobillo
      piernaIzq.cadera.rotation.x = s * amp;
      piernaDer.cadera.rotation.x = -s * amp;
      piernaIzq.rodilla.rotation.x = -Math.max(0, -c) * amp * 1.05 * factorMov;
      piernaDer.rodilla.rotation.x = -Math.max(0, c) * amp * 1.05 * factorMov;
      piernaIzq.tobillo.rotation.x = Math.max(0, c) * amp * 0.32 * factorMov;
      piernaDer.tobillo.rotation.x = Math.max(0, -c) * amp * 0.32 * factorMov;

      // Brazos relajados con balanceo contra-rotatorio y flexión natural de codos
      brazoIzq.hombro.rotation.x = -s * amp * 0.72;
      brazoDer.hombro.rotation.x = s * amp * 0.72;
      brazoIzq.hombro.rotation.z = -0.045 - factorMov * 0.025;
      brazoDer.hombro.rotation.z = 0.045 + factorMov * 0.025;
      brazoIzq.codo.rotation.x = THREE.MathUtils.lerp(0.11, 0.22 + Math.max(0, -s) * 0.48, factorMov);
      brazoDer.codo.rotation.x = THREE.MathUtils.lerp(0.11, 0.22 + Math.max(0, s) * 0.48, factorMov);

      // Torsión natural del torso, respiración en reposo, balanceo pélvico y mirada suave
      torsoGrupo.rotation.y = s * Math.min(1.1, movSuave) * 0.095;
      torsoGrupo.rotation.x = -Math.min(1.3, movSuave) * 0.095 + resp * 0.012 * (1 - factorMov);
      torsoGrupo.rotation.z = -s * 0.032 * factorMov + giroSuave * 0.06;
      caderaBase.rotation.y = -s * 0.055 * factorMov;

      const miradaIdle = Math.sin(tiempo * 0.65) * 0.16 + Math.sin(tiempo * 0.28) * 0.08;
      cabezaGrupo.rotation.y = THREE.MathUtils.lerp(miradaIdle, -s * 0.055, factorMov);
      cabezaGrupo.rotation.x = THREE.MathUtils.lerp(Math.sin(tiempo * 0.9) * 0.035, 0.03, factorMov);
      sombrero.rotation.z = -s * 0.025 * factorMov;

      // Elevación del centro de gravedad suave (doble frecuencia del paso + respiración)
      const pasoY = Math.abs(s) * 0.062 * factorMov;
      const idleY = resp * 0.010 * (1 - factorMov);
      cuerpo.position.y = pasoY + idleY;
      cuerpo.position.x = s * 0.018 * factorMov;
    },
  };
}

/**
 * Bicicleta deportiva moderna con cuadro estilizado, frenos de disco y luces LED.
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
  pivoteDel.position.set(0, 0, -0.68);
  const ruedaDel = crearRueda(0);
  const horquillaI = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.018, 0.72, 8), mNegro);
  horquillaI.position.set(-0.065, 0.72, 0.07);
  horquillaI.rotation.x = -0.22;
  const horquillaD = horquillaI.clone();
  horquillaD.position.x = 0.065;
  const potencia = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.028, 0.24, 8), mNegro);
  potencia.position.set(0, 1.07, 0.14);
  potencia.rotation.x = -0.22;
  const manubrio = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.64, 10), mNegro);
  manubrio.rotation.z = Math.PI / 2;
  manubrio.position.set(0, 1.16, 0.13);
  const faro = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 8), mLedBlanco);
  faro.position.set(0, 1.12, 0.06);
  pivoteDel.add(ruedaDel, horquillaI, horquillaD, potencia, manubrio, faro);
  grupo.add(pivoteDel);

  const ruedaTras = crearRueda(0.68);
  grupo.add(ruedaTras);

  // Cuadro hidroformado
  const tuboDiag = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 0.92, 10), mCuadro);
  tuboDiag.position.set(0, 0.69, -0.17);
  tuboDiag.rotation.x = 0.98;
  const tuboSup = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.028, 0.84, 10), mCuadro);
  tuboSup.position.set(0, 0.98, -0.10);
  tuboSup.rotation.x = 1.44;
  const tuboSillin = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.028, 0.68, 10), mCuadro);
  tuboSillin.position.set(0, 0.78, 0.27);
  tuboSillin.rotation.x = 0.24;
  const tiranteTras = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, 0.66, 8), mCuadro);
  tiranteTras.position.set(0, 0.68, 0.50);
  tiranteTras.rotation.x = -0.78;
  const plato = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.02, 14), mOro);
  plato.rotation.z = Math.PI / 2;
  plato.position.set(0.06, 0.44, 0.18);
  const sillin = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.20, 6, 10), mNegro);
  sillin.rotation.x = Math.PI / 2;
  sillin.scale.set(1.25, 1, 0.55);
  sillin.position.set(0, 1.13, 0.34);
  const stopTras = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.03), mLedRojo);
  stopTras.position.set(0, 1.07, 0.47);
  grupo.add(tuboDiag, tuboSup, tuboSillin, tiranteTras, plato, sillin, stopTras);

  const ciclista = crearLlanero(texSombra, {
    enBicicleta: true,
    texTela: opciones.texTela || null,
    texTelaRelieve: opciones.texTelaRelieve || null,
  });
  ciclista.grupo.position.set(0, 0.34, 0.30);
  ciclista.grupo.scale.setScalar(0.88);
  grupo.add(ciclista.grupo);

  grupo.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });

  let giroRueda = 0;
  return {
    grupo,
    animar(dt, velocidad, tiempo, giro) {
      giroRueda -= velocidad * dt * 2.5;
      ruedaDel.rotation.x = giroRueda;
      ruedaTras.rotation.x = giroRueda;
      plato.rotation.x = giroRueda * 0.7;
      pivoteDel.rotation.y = THREE.MathUtils.lerp(
        pivoteDel.rotation.y,
        THREE.MathUtils.clamp((giro || 0) * 0.4, -0.45, 0.45),
        Math.min(1, dt * 10)
      );
      ciclista.animar(dt, velocidad, tiempo);
      grupo.rotation.z = THREE.MathUtils.lerp(
        grupo.rotation.z,
        (giro || 0) * 0.18,
        Math.min(1, dt * 8)
      );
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
  // Silueta del conductor al volante
  const condTorso = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.14, 0.38, 10), matPbr(0xf0eadc));
  condTorso.position.set(-0.34, 1.06, 0.04);
  const condCabeza = new THREE.Mesh(new THREE.SphereGeometry(0.115, 10, 8), matPbr(0xcf946c));
  condCabeza.position.set(-0.34, 1.32, 0.02);
  chasis.add(condTorso, condCabeza);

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

  // Techo blanco pintado con barras portaequipaje deportivas, alerón y pilares A/B/C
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
  chasis.add(techo, aleron, terceraLuz, limpiaTras, antena);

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
    const manijaDel = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.16), mCromo);
    manijaDel.position.set(s * 0.87, 0.84, -0.05);
    const manijaTras = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.15), mCromo);
    manijaTras.position.set(s * 0.87, 0.86, 0.68);
    // Doble salida de escape cromada deportiva
    const escape = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.14, 12), mCromo);
    escape.rotation.x = Math.PI / 2;
    escape.position.set(s * 0.46, 0.30, 1.88);
    chasis.add(pilarA, pilarB, pilarC, rielTecho, manijaDel, manijaTras, escape);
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

    const stop = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.24, 0.16), mStop);
    stop.position.set(s * 0.62, 0.80, 1.77);
    stop.rotation.y = -s * 0.20;

    const brazoEsp = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.04, 0.05), mNegroBrillo);
    brazoEsp.position.set(s * 0.84, 0.99, -0.58);
    const carcasaEsp = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.08, 5, 10), mPintura);
    carcasaEsp.rotation.z = Math.PI / 2;
    carcasaEsp.position.set(s * 0.93, 1.01, -0.56);

    for (const zArco of [-1.14, 1.14]) {
      const arco = new THREE.Mesh(new THREE.TorusGeometry(0.39, 0.045, 8, 16, Math.PI), mNegroBrillo);
      arco.rotation.y = Math.PI / 2;
      arco.position.set(s * 0.82, 0.35, zArco);
      chasis.add(arco);
    }

    chasis.add(faro, drl, exploradora, haz, stop, brazoEsp, carcasaEsp);
  }

  // Ruedas modernas con rin de aleación de 5 radios y mordaza roja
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

  let rotRuedas = 0;
  let velPrev = 0;
  return {
    grupo,
    establecerLuces(nivelNoche) {
      mFaro.emissiveIntensity = 1.8 + nivelNoche * 2.2;
      mDrl.emissiveIntensity = 2.0 + nivelNoche * 1.8;
      mHazLuz.opacity = nivelNoche > 0.1 ? Math.min(0.62, nivelNoche * 0.58) : 0.0;
    },
    animar(dt, velocidad, _tiempo, giro) {
      rotRuedas -= velocidad * dt * 2.95;
      rDI.eje.rotation.x = rotRuedas;
      rDD.eje.rotation.x = rotRuedas;
      rTI.eje.rotation.x = rotRuedas;
      rTD.eje.rotation.x = rotRuedas;

      const angDir = THREE.MathUtils.clamp((giro || 0) * 0.44, -0.46, 0.46);
      rDI.pivote.rotation.y = THREE.MathUtils.lerp(rDI.pivote.rotation.y, angDir, Math.min(1, dt * 11));
      rDD.pivote.rotation.y = THREE.MathUtils.lerp(rDD.pivote.rotation.y, angDir, Math.min(1, dt * 11));

      const acel = THREE.MathUtils.clamp((velocidad - velPrev) / Math.max(0.016, dt), -25, 25);
      velPrev = velocidad;
      chasis.rotation.z = THREE.MathUtils.lerp(
        chasis.rotation.z,
        -(giro || 0) * Math.min(1, Math.abs(velocidad) / 14) * 0.065,
        Math.min(1, dt * 7)
      );
      chasis.rotation.x = THREE.MathUtils.lerp(
        chasis.rotation.x,
        acel * 0.0022,
        Math.min(1, dt * 6)
      );

      const frenando = velocidad < -0.2 || acel < -4.0;
      mStop.emissiveIntensity = frenando ? 3.0 : 1.25;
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

  for (const [id, m] of Object.entries(modelos)) {
    m.grupo.visible = id === 'a_pie';
    raiz.add(m.grupo);
  }

  let actual = 'a_pie';

  return {
    raiz,
    seleccionar(vehiculo) {
      const nuevo = modelos[vehiculo] ? vehiculo : 'a_pie';
      const cambio = nuevo !== actual;
      actual = nuevo;
      for (const [id, m] of Object.entries(modelos)) {
        m.grupo.visible = id === actual;
      }
      if (cambio && modelos[actual]) {
        const g = modelos[actual].grupo;
        gsap.killTweensOf(g.scale);
        gsap.fromTo(
          g.scale,
          { x: 0.88, y: 0.88, z: 0.88 },
          { x: 1, y: 1, z: 1, duration: 0.34, ease: 'back.out(1.7)' }
        );
      }
    },
    establecerEntorno(envMap) {
      raiz.traverse((o) => {
        if (o.isMesh && o.material && (o.material.isMeshStandardMaterial || o.material.isMeshPhysicalMaterial)) {
          o.material.envMap = envMap;
          o.material.needsUpdate = true;
        }
      });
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
      }
      raiz.traverse((o) => {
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
    },
  };
}
