import { esViaElevada } from './intercambiador.js';
import * as THREE from 'three';
import { ANCHO_VIA_3D } from './mallas.js';
import { FaunaRiberena } from './faunaRiberena.js';
import { centroideAnillo, limitesAnillo, puntoEnAnillo } from './proyeccion.js';
import { aplicarShaderPersonaje } from './efectos.js';
import { fusionarJerarquia } from './fusion.js';
import {
  cargarPlantillaModelo,
  instanciarModeloAnimado,
} from './modelos3d.js';

const MODELOS_FAUNA_GLB = ['perro_shiba', 'perro_husky', 'zorro', 'caballo'];

const PELAJES_CAPIBARA = [
  0x8c6444, // café capibara clásico
  0x9c724c, // canela sabana
  0x7a5539, // castaño ribera
  0xa67c56, // dorado llanero
];

const PELAJES_CABALLO = [0x824c28, 0x5c3620, 0xb88652, 0x3b2a22];

function interpolarAngulo(a, b, t) {
  let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

/**
 * Capibara (chigüiro) 3D jerárquico con extremidades flexibles en 2 segmentos
 * (hombro/cadera + rodilla/tobillo), cuello y cabeza articulados para pastar y orejas móviles.
 */
export function crearCapibaraArticulado(colorPelaje, texPelaje, envMap, sombras) {
  const raiz = new THREE.Group();

  const mPelaje = aplicarShaderPersonaje(
    new THREE.MeshStandardMaterial({
      color: colorPelaje,
      map: texPelaje || null,
      roughness: 0.74,
      metalness: 0.02,
      envMap,
      envMapIntensity: 0.42,
    }),
    { fuerzaRim: 1.15, fuerzaWrap: 1.15, tinteSubsurface: 0xffe4c4 }
  );
  const mOscuro = aplicarShaderPersonaje(
    new THREE.MeshStandardMaterial({
      color: 0x261d17,
      roughness: 0.36,
      metalness: 0.08,
      envMap,
      envMapIntensity: 0.75,
    }),
    { fuerzaRim: 0.8, fuerzaWrap: 0.4 }
  );
  const mOjo = new THREE.MeshStandardMaterial({
    color: 0x101112,
    roughness: 0.08,
    metalness: 0.25,
    envMap,
    envMapIntensity: 1.4,
  });

  const cuerpoGrupo = new THREE.Group();
  cuerpoGrupo.position.y = 0.44;
  raiz.add(cuerpoGrupo);

  // Tronco barrilado suavizado con LoopSubdivision
  const geoTronco = new THREE.SphereGeometry(0.31, 8, 6);
  const tronco = new THREE.Mesh(geoTronco, mPelaje);
  tronco.scale.set(0.92, 0.86, 1.38);
  tronco.position.set(0, 0.0, 0.08);
  cuerpoGrupo.add(tronco);

  const pecho = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 6), mPelaje);
  pecho.scale.set(0.96, 0.94, 1.05);
  pecho.position.set(0, 0.04, -0.20);
  cuerpoGrupo.add(pecho);

  // Cuello y cabeza articulados para bajar a pastar y mirar a los lados
  const cuelloGrupo = new THREE.Group();
  cuelloGrupo.position.set(0, 0.11, -0.32);
  cuerpoGrupo.add(cuelloGrupo);

  const craneo = new THREE.Mesh(new THREE.SphereGeometry(0.17, 8, 6), mPelaje);
  craneo.scale.set(0.90, 0.88, 1.15);
  craneo.position.set(0, 0.04, -0.05);
  const hocico = new THREE.Mesh(new THREE.CapsuleGeometry(0.115, 0.14, 2, 6), mPelaje);
  hocico.rotation.x = Math.PI * 0.5;
  hocico.scale.set(1.06, 0.96, 0.94);
  hocico.position.set(0, 0.01, -0.19);
  const nariz = new THREE.Mesh(new THREE.SphereGeometry(0.082, 8, 6), mOscuro);
  nariz.scale.set(1.16, 0.76, 0.42);
  nariz.position.set(0, 0.0, -0.295);
  cuelloGrupo.add(craneo, hocico, nariz);

  for (const s of [-1, 1]) {
    const ojo = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 6), mOjo);
    ojo.position.set(s * 0.114, 0.095, -0.14);
    const oreja = new THREE.Mesh(new THREE.SphereGeometry(0.046, 8, 6), mPelaje);
    oreja.scale.set(0.75, 1.08, 0.85);
    oreja.position.set(s * 0.105, 0.185, -0.02);
    cuelloGrupo.add(ojo, oreja);
  }

  // 4 patas articuladas en 2 segmentos reales (muslo/hombro + rodilla/tobillo flexible + pezuña)
  const geoSup = new THREE.CapsuleGeometry(0.066, 0.14, 2, 6);
  const geoInf = new THREE.CapsuleGeometry(0.050, 0.14, 2, 6);
  const geoPezuna = new THREE.CylinderGeometry(0.048, 0.056, 0.055, 6);

  const patas = [];
  const anclas = [
    [-0.155, -0.08, -0.20, 1, true],
    [0.155, -0.08, -0.20, -1, true],
    [-0.165, -0.08, 0.27, -1, false],
    [0.165, -0.08, 0.27, 1, false],
  ];

  for (const [lx, ly, lz, diag, delantera] of anclas) {
    const cadera = new THREE.Group();
    cadera.position.set(lx, ly, lz);

    const sup = new THREE.Mesh(geoSup, mPelaje);
    sup.position.y = -0.09;
    cadera.add(sup);

    const rodilla = new THREE.Group();
    rodilla.position.set(0, -0.19, 0);
    const inf = new THREE.Mesh(geoInf, mPelaje);
    inf.position.y = -0.08;
    const pezuna = new THREE.Mesh(geoPezuna, mOscuro);
    pezuna.position.y = -0.17;
    rodilla.add(inf, pezuna);
    cadera.add(rodilla);

    cuerpoGrupo.add(cadera);
    patas.push({ cadera, rodilla, diag, delantera });
  }

  raiz.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = Boolean(sombras);
      o.receiveShadow = Boolean(sombras);
    }
  });
  const mFusion = aplicarShaderPersonaje(
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0.02, envMap, envMapIntensity: 0.42 }),
    { fuerzaRim: 1.1, fuerzaWrap: 1.1, tinteSubsurface: 0xffe4c4 }
  );
  fusionarJerarquia(raiz, mFusion);
  mPelaje.dispose();
  mOscuro.dispose();
  mOjo.dispose();

  return {
    raiz,
    animar(fase, movSuave, tiempo, semilla) {
      const s = Math.sin(fase);
      const c = Math.cos(fase);

      // Flexión real de las 4 patas en 2 segmentos (hombro/cadera + rodilla)
      for (const p of patas) {
        const osc = s * p.diag * 0.56 * movSuave;
        const levanta = Math.max(0, (p.diag > 0 ? c : -c)) * movSuave;
        p.cadera.rotation.x = osc;
        // Las delanteras doblan hacia atrás, las traseras compensan el impulso
        p.rodilla.rotation.x = (p.delantera ? -0.82 : 0.65) * levanta;
      }

      // Balanceo orgánico del lomo y elevación suave del paso
      cuerpoGrupo.position.y = 0.44 + Math.abs(s) * 0.028 * movSuave;
      cuerpoGrupo.rotation.z = s * 0.048 * movSuave;
      cuerpoGrupo.rotation.x = s * 0.025 * movSuave;

      // Cabeza y cuello: al detenerse baja suavemente hasta el pasto y mastica
      const pastar = 1 - movSuave;
      const masticar = Math.sin(tiempo * 4.2 + semilla) * 0.09 * pastar;
      cuelloGrupo.rotation.x = -(0.52 * pastar + masticar) + s * 0.04 * movSuave;
      cuelloGrupo.rotation.y = Math.sin(tiempo * 0.75 + semilla) * 0.24 * pastar - s * 0.06 * movSuave;

    },
    establecerEntorno(env) {
      mFusion.envMap = env;
      mFusion.needsUpdate = true;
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
      raiz.traverse((o) => {
        if (o.isMesh && o.geometry) o.geometry.dispose();
      });
      mFusion.dispose();
    },
  };
}

export class SistemaFauna {
  constructor(escena, mundo, calidad, envMap = null, texPelaje = null) {
    this.escena = escena;
    this.mundo = mundo;
    this.calidad = calidad;
    this.envMap = envMap;
    this.texPelaje = texPelaje;

    this.grupo = new THREE.Group();
    this.grupo.name = 'fauna_urbana_llanera';
    this.escena.add(this.grupo);

    this.objetivoTotal = this._calcularObjetivo(calidad);
    this.plantillas = new Map();

    this.parques = [];
    this.tramosAcera = [];
    this.animales = [];

    this._versionRed = -1;
    this._centroCx = null;
    this._centroCz = null;
    this._cooldownRed = 0;
    this._semilla = 9091;
    this._tiempo = 0;
    this._cuadro = 0;

    this._habilitada = false;
    this.ribera = new FaunaRiberena(this.grupo, mundo, calidad, crearCapibaraArticulado, envMap);
  }

  /** La fauna se descarga en segundo plano después de entrar al mapa. */
  tareasFondo() {
    return MODELOS_FAUNA_GLB.map((k) => () => cargarPlantillaModelo(k).then((pl) => this.plantillas.set(k, pl)).catch(() => {}));
  }

  habilitar() {
    this._habilitada = true;
  }

  _calcularObjetivo(calidad) {
    return calidad?.maxFauna ?? 12;
  }

  establecerEntorno(envMap) {
    this.envMap = envMap;
    this.ribera.establecerEntorno(envMap);
    for (const a of this.animales) {
      if (a.instancia) a.instancia.establecerEntorno(envMap);
    }
  }

  _rand() {
    this._semilla = (this._semilla * 1664525 + 1013904223) >>> 0;
    return this._semilla / 4294967296;
  }

  _pick(arr) {
    return arr[Math.floor(this._rand() * arr.length)];
  }

  cambiarCalidad(nuevaCalidad) {
    this.calidad = nuevaCalidad;
    this.ribera.cambiarCalidad(nuevaCalidad);
    this.objetivoTotal = this._calcularObjetivo(nuevaCalidad);
    while (this.animales.length > this.objetivoTotal) {
      const quitado = this.animales.pop();
      this._destruirAnimal(quitado);
    }
    for (const a of this.animales) {
      if (a.instancia) a.instancia.establecerSombras(Boolean(nuevaCalidad.sombras));
    }
  }

  _destruirAnimal(a) {
    if (!a || !a.instancia) return;
    this.grupo.remove(a.instancia.raiz);
    a.instancia.disponer();
    a.instancia = null;
  }

  reiniciar() {
    this.ribera.reiniciar();
    for (const a of this.animales) this._destruirAnimal(a);
    this.animales.length = 0;
    this.parques.length = 0;
    this.tramosAcera.length = 0;
    this._versionRed = -1;
    this._centroCx = null;
    this._centroCz = null;
    this._cooldownRed = 0;
  }

  _reconstruirHabitats(focoX, focoZ) {
    this.parques.length = 0;
    this.tramosAcera.length = 0;
    if (!this.mundo.proyeccion || this.mundo.celdas.size === 0) return;

    const { cx, cz } = this.mundo.proyeccion.celdaDe(focoX, focoZ);
    this._centroCx = cx;
    this._centroCz = cz;
    this._versionRed = this.mundo.versionCeldas;

    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        const celda = this.mundo.celdas.get(`${cx + dx}_${cz + dz}`);
        if (!celda) continue;

        for (const [tipo, anillo] of celda.parques || []) {
          if (tipo !== 'parque' && tipo !== 'verde' && tipo !== 'plaza') continue;
          if (!anillo || anillo.length < 3) continue;
          const b = limitesAnillo(anillo);
          const span = Math.max(b.maxX - b.minX, b.maxZ - b.minZ);
          if (span < 10) continue;
          const c = centroideAnillo(anillo);
          this.parques.push({ tipo, anillo, bounds: b, cx: c.x, cz: c.z, span });
        }

        for (const [tipo, , pts] of celda.vias || []) {
          if (!pts || pts.length < 2) continue;
          if (tipo !== 'primaria' && tipo !== 'secundaria' && tipo !== 'terciaria' && tipo !== 'residencial') {
            continue;
          }
          if (celda.intercambiador && esViaElevada(pts)) continue;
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

  _elegirParqueCercano(focoX, focoZ, soloGrandes = false) {
    if (this.parques.length === 0) return null;
    const candidatos = soloGrandes ? this.parques.filter((p) => p.span > 24) : this.parques;
    if (candidatos.length === 0) return null;
    const ordenados = candidatos
      .map((p) => ({ p, d2: (p.cx - focoX) ** 2 + (p.cz - focoZ) ** 2 }))
      .sort((a, b) => a.d2 - b.d2);
    const cercanos = ordenados.filter((x) => x.d2 < 95 * 95);
    const top = cercanos.length > 0 ? cercanos.slice(0, 2) : ordenados.slice(0, 3);
    return this._pick(top).p;
  }

  _crearAnimal(focoX, focoZ) {
    const r = this._rand();
    let especie = 'capibara';
    if (r < 0.48) {
      especie = 'perro';
    } else if (r < 0.74) {
      especie = 'capibara';
    } else if (r < 0.90) {
      especie = 'zorro';
    } else {
      especie = 'caballo';
    }

    // Más mascotas (perros) corriendo activamente por las calles y parques
    const enAcera =
      especie === 'perro' &&
      this.tramosAcera.length > 0 &&
      (this.parques.length === 0 || this._rand() < 0.65);

    let x = 0;
    let z = 0;
    let yOff = 0.21;
    let parque = null;
    let metaX = 0;
    let metaZ = 0;
    let tramo = null;
    let s = 0;
    let dir = 1;
    let yaw = 0;

    if (enAcera) {
      let ok = false;
      for (let i = 0; i < 12; i++) {
        const tr = this._pick(this.tramosAcera);
        s = this._rand() * tr.largo;
        x = tr.x0 + tr.ux * s;
        z = tr.z0 + tr.uz * s;
        const d2 = (x - focoX) ** 2 + (z - focoZ) ** 2;
        if (d2 < 7 * 7 || d2 > 115 * 115) continue;
        if (this.mundo.puntoDentroDeEdificio(x, z, 0.5)) continue;
        tramo = tr;
        dir = this._rand() > 0.5 ? 1 : -1;
        yaw = Math.atan2(-(tr.ux * dir), -(tr.uz * dir));
        yOff = 0.41;
        ok = true;
        break;
      }
      if (!ok) return null;
    } else {
      parque = this._elegirParqueCercano(focoX, focoZ, especie === 'caballo');
      if (!parque) return null;
      const ini = this._puntoAleatorioEnParque(parque);
      const meta = this._puntoAleatorioEnParque(parque);
      x = ini.x;
      z = ini.z;
      metaX = meta.x;
      metaZ = meta.z;
      yaw = Math.atan2(-(metaX - x), -(metaZ - z));
    }

    let instancia = null;
    let esGLB = false;

    if (especie === 'capibara') {
      instancia = crearCapibaraArticulado(
        this._pick(PELAJES_CAPIBARA),
        this.texPelaje,
        this.envMap,
        Boolean(this.calidad.sombras)
      );
      instancia.raiz.scale.setScalar(0.95 + this._rand() * 0.22);
    } else {
      const clave =
        especie === 'perro'
          ? this._rand() < 0.55
            ? 'perro_shiba'
            : 'perro_husky'
          : especie === 'zorro'
            ? 'zorro'
            : 'caballo';
      const plantilla = this.plantillas.get(clave);
      if (!plantilla) return null;

      const colores =
        especie === 'caballo'
          ? { main: this._pick(PELAJES_CABALLO) }
          : null;
      instancia = instanciarModeloAnimado(plantilla, {
        escalaExtra: 0.92 + this._rand() * 0.16,
        colores,
        envMap: this.envMap,
        sombras: Boolean(this.calidad.sombras),
        fuerzaRim: 1.1,
        fuerzaWrap: 1.0,
      });
      instancia.establecerEstado('walk', ['AnimalArmature|Walk', 'Walk'], 0.05, 1.0);
      instancia.actualizar(this._rand() * 1.4);
      esGLB = true;
    }

    const y = this.mundo.alturaSuperficie(x, z, true);
    instancia.raiz.position.set(x, y, z);
    instancia.raiz.rotation.y = yaw;
    this.grupo.add(instancia.raiz);

    const esPerroCorredor = especie === 'perro' && this._rand() < 0.72;
    const vel =
      especie === 'capibara'
        ? 0.72 + this._rand() * 0.35
        : especie === 'zorro'
          ? 2.25 + this._rand() * 0.85
          : especie === 'caballo'
            ? 1.40 + this._rand() * 0.45
            : esPerroCorredor
              ? 2.15 + this._rand() * 0.65
              : 1.65 + this._rand() * 0.55;

    return {
      especie,
      esGLB,
      instancia,
      parque,
      tramo,
      s,
      dir,
      enAcera,
      x,
      y,
      z,
      yOff,
      metaX,
      metaZ,
      yaw,
      vel,
      movSuave: 1,
      fase: this._rand() * Math.PI * 2,
      semilla: this._rand() * 10,
      pausa: esPerroCorredor ? 0 : this._rand() * 1.4,
      corriendoActivo: esPerroCorredor,
      carreraTimer: esPerroCorredor ? 4.5 + this._rand() * 5.0 : 2.0 + this._rand() * 3.5,
      estadoAnim: 'walk',
    };
  }

  _actualizarAnimacionGLB(a, dt, corriendo, dist2) {
    const moviendo = a.movSuave > 0.15;
    if (!moviendo) {
      const esPastoreo = a.especie === 'caballo' || a.especie === 'zorro' || this._rand() < 0.01;
      const objetivo = esPastoreo ? 'eat' : 'idle';
      if (a.estadoAnim !== objetivo && a.estadoAnim !== 'eat' && a.estadoAnim !== 'idle') {
        const clips =
          objetivo === 'eat'
            ? ['AnimalArmature|Eating', 'AnimalArmature|Idle_2', 'AnimalArmature|Idle']
            : ['AnimalArmature|Idle_2', 'AnimalArmature|Idle'];
        a.instancia.establecerEstado(objetivo, clips, 0.32, 0.95);
        a.estadoAnim = objetivo;
      }
    } else if (corriendo) {
      if (a.estadoAnim !== 'gallop') {
        a.instancia.establecerEstado('gallop', ['AnimalArmature|Gallop', 'AnimalArmature|Walk'], 0.18, 1.24);
        a.estadoAnim = 'gallop';
      }
    } else {
      const ts = THREE.MathUtils.clamp(a.vel / 1.5, 0.75, 1.38);
      if (a.estadoAnim !== 'walk') {
        a.instancia.establecerEstado('walk', ['AnimalArmature|Walk'], 0.24, ts);
        a.estadoAnim = 'walk';
      } else {
        a.instancia.ajustarVelocidad(ts);
      }
    }

    const paso = dist2 < 30 * 30 ? 1 : dist2 < 70 * 70 ? 2 : 4;
    a._acumAnim = (a._acumAnim || 0) + dt;
    if ((this._cuadro + Math.floor(a.semilla)) % paso === 0) {
      a.instancia.actualizar(a._acumAnim);
      a._acumAnim = 0;
    }
  }

  actualizar(dt, focoX, focoZ, jugador = null, camaraY = 10) {
    if (!this._habilitada || !this.mundo.manifest || this.mundo.celdas.size === 0) return;

    if (camaraY > 360) {
      this.grupo.visible = false;
      return;
    }
    this.grupo.visible = true;
    this._tiempo += dt;
    this.ribera.actualizar(dt, focoX, focoZ);
    this._cuadro++;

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
      this._cooldownRed = 1.2;
    }

    let creados = 0;
    this._esperaCrear = (this._esperaCrear || 0) - dt;
    while (this._esperaCrear <= 0 && this.animales.length < this.objetivoTotal && creados < 2) {
      const a = this._crearAnimal(focoX, focoZ);
      if (!a) {
        this._esperaCrear = 0.25;
        break;
      }
      this.animales.push(a);
      creados++;
    }

    const suavMov = 1 - Math.exp(-Math.min(0.1, dt) * 6.5);
    const maxDespawn2 = 140 * 140;

    for (let i = this.animales.length - 1; i >= 0; i--) {
      const a = this.animales[i];
      const dFoco2 = (a.x - focoX) ** 2 + (a.z - focoZ) ** 2;
      if (dFoco2 > maxDespawn2) {
        this._destruirAnimal(a);
        this.animales.splice(i, 1);
        continue;
      }

      // Alternar rachas de carrera alegre en mascotas (perros) por calles y parques
      if (a.especie === 'perro') {
        a.carreraTimer -= dt;
        if (a.carreraTimer <= 0) {
          a.corriendoActivo = !a.corriendoActivo;
          a.carreraTimer = a.corriendoActivo
            ? 4.0 + this._rand() * 5.0
            : 2.2 + this._rand() * 3.0;
        }
      }

      let corriendo = Boolean(a.corriendoActivo);
      if (a.pausa > 0) {
        a.pausa -= dt;
        a.movSuave += (0 - a.movSuave) * suavMov;
        a.fase += dt * 2.2;
        corriendo = false;
      } else {
        a.movSuave += (1 - a.movSuave) * suavMov;

        if (a.enAcera && a.tramo) {
          let velActual = a.vel * a.movSuave * (corriendo ? 1.85 : 1.0);
          if (jugador) {
            const dJ2 = (jugador.x - a.x) ** 2 + (jugador.z - a.z) ** 2;
            if (dJ2 < 7.5 * 7.5) {
              velActual = Math.max(velActual, a.vel * 2.05);
              corriendo = true;
            }
          }
          a.s += velActual * a.dir * dt;
          if (a.s <= 0.5 || a.s >= a.tramo.largo - 0.5) {
            a.s = THREE.MathUtils.clamp(a.s, 0.5, a.tramo.largo - 0.5);
            a.dir = -a.dir;
            a.pausa = a.corriendoActivo ? 0.35 + this._rand() * 0.6 : 1.1 + this._rand() * 1.8;
          }
          const nx = a.tramo.x0 + a.tramo.ux * a.s;
          const nz = a.tramo.z0 + a.tramo.uz * a.s;
          a.x = THREE.MathUtils.lerp(a.x, nx, Math.min(1, dt * 9));
          a.z = THREE.MathUtils.lerp(a.z, nz, Math.min(1, dt * 9));
          if (a._yObj === undefined || ((i + this._cuadro) % 4 === 0)) {
            a._yObj = this.mundo.alturaSuperficie(a.x, a.z, true, a._yInit ? a.y : undefined);
            if (a._yInit !== true) {
              a.y = a._yObj;
              a._yInit = true;
            }
          }
          a.y += (a._yObj - a.y) * Math.min(1, dt * 15);
          a.yaw = interpolarAngulo(a.yaw, Math.atan2(-(a.tramo.ux * a.dir), -(a.tramo.uz * a.dir)), Math.min(1, dt * 9));
          a.fase += velActual * dt * 5.2;
        } else {
          const dx = a.metaX - a.x;
          const dz = a.metaZ - a.z;
          const dist = Math.hypot(dx, dz);
          if (dist < 1.2) {
            const nuevo = this._puntoAleatorioEnParque(a.parque);
            a.metaX = nuevo.x;
            a.metaZ = nuevo.z;
            a.pausa =
              a.especie === 'capibara' || a.especie === 'caballo'
                ? 2.8 + this._rand() * 4.5
                : a.corriendoActivo
                  ? 0.4 + this._rand() * 0.8
                  : 1.0 + this._rand() * 2.0;
          } else {
            let vel = a.vel * a.movSuave * (corriendo ? 1.80 : 1.0);
            if (jugador && (a.especie === 'zorro' || a.especie === 'perro')) {
              const dJ2 = (jugador.x - a.x) ** 2 + (jugador.z - a.z) ** 2;
              if (dJ2 < 7.0 * 7.0) {
                vel = Math.max(vel, a.vel * 2.0);
                corriendo = true;
              }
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
            if (a._yObj === undefined || ((i + this._cuadro) % 4 === 0)) {
              a._yObj = this.mundo.alturaSuperficie(a.x, a.z, true, a._yInit ? a.y : undefined);
              if (a._yInit !== true) {
                a.y = a._yObj;
                a._yInit = true;
              }
            }
            a.y += (a._yObj - a.y) * Math.min(1, dt * 15);
            a.yaw = interpolarAngulo(a.yaw, Math.atan2(-dx, -dz), Math.min(1, dt * 8));
            a.fase += Math.max(0.2, vel) * dt * 5.2;
          }
        }
      }

      a.instancia.raiz.position.set(a.x, a.y, a.z);
      a.instancia.raiz.rotation.y = a.yaw;

      if (a.esGLB) {
        this._actualizarAnimacionGLB(a, dt, corriendo, dFoco2);
      } else {
        a.instancia.animar(a.fase, a.movSuave, this._tiempo, a.semilla);
      }
    }
  }

  disponer() {
    this.reiniciar();
    this.ribera.disponer();
    this.escena.remove(this.grupo);
  }
}
