import * as THREE from 'three';
import { ANCHO_VIA_3D } from './mallas.js';
import { fusionarJerarquia } from './fusion.js';
import { construirSegmentosViales, orientarSegmentos } from './redVial.js';
import {
  cargarPlantillaModelo,
  instanciarModeloAnimado,
} from './modelos3d.js';

const MODELOS_PEATON = [
  'hombre_casual',
  'hombre_urbano',
  'hombre_verano',
  'hombre_elegante',
  'hombre_trabajador',
  'llanero',
  'mujer_casual',
  'mujer_elegante',
  'mujer_urbana',
];

export const PEATONES_PRINCIPALES = ['hombre_casual', 'mujer_casual', 'hombre_urbano', 'mujer_urbana', 'hombre_verano'];

const COLORES_CAMISA_URBANA = [
  0xf5f2ea, // blanco lino
  0xe6dcc8, // crema arena
  0x2c4f70, // azul marino moderno
  0x346b5c, // verde salvia
  0x557fa3, // azul cielo
  0xc86448, // terracota tropical
  0x2c323b, // carbón urbano
  0xd89f38, // ocre dorado
  0x8c3448, // vino elegante
  0x3e887e, // turquesa caribe
];

const COLORES_DEPORTIVO = [
  0x18c4a4, // menta running
  0xe6456c, // fucsia deportivo
  0xf27628, // naranja atlético
  0x2a8ae6, // azul eléctrico
  0x8dc63f, // lima neón
  0xf0c22e, // amarillo running
];

const COLORES_PANTALON = [
  0x223850, // jean índigo
  0x355375, // jean medio
  0x22262d, // negro urbano
  0x6b5a46, // caqui chino
  0x233830, // verde bosque
  0x877864, // dril arena
];

const TONOS_PIEL = [0xe3b18a, 0xd59b72, 0xc4865c, 0xab6f49, 0x8d5738];
const COLORES_CABELLO = [0x181310, 0x2b1e16, 0x452e1e, 0x201915, 0x62442a];
const COLORES_DELIVERY = [0xf05a1a, 0x18a65a, 0xd92b2b, 0xebb224];
const COLORES_BOLSA = [0xd64f78, 0x2284ad, 0xdba62a, 0x208454, 0xeee5d5, 0xcf5638];

function interpolarAngulo(a, b, t) {
  let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

/**
 * Crea una bolsa boutique 3D ligera para compradores.
 */
function crearBolsa3D(colorHex) {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: colorHex,
    roughness: 0.55,
    metalness: 0.05,
  });
  const cuerpo = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.30, 0.26), mat);
  const asa = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.011, 3, 6, Math.PI), mat);
  asa.rotation.y = Math.PI * 0.5;
  asa.position.y = 0.15;
  g.add(cuerpo, asa);
  g.position.set(0.32, 0.62, -0.08);
  return hornearProp(g);
}

/**
 * Crea una maleta térmica 3D para domiciliarios a domicilio.
 */
function crearMaletaDelivery3D(colorHex) {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: colorHex,
    roughness: 0.42,
    metalness: 0.08,
  });
  const matTira = new THREE.MeshStandardMaterial({
    color: 0xeaf0f6,
    roughness: 0.25,
    metalness: 0.35,
  });
  const caja = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.44, 0.30), mat);
  const franja = new THREE.Mesh(new THREE.BoxGeometry(0.39, 0.055, 0.31), matTira);
  franja.position.y = 0.08;
  g.add(caja, franja);
  g.position.set(0, 1.24, 0.26);
  return hornearProp(g);
}

/**
 * Crea una carreta rodante 3D de vendedor ambulante de frutas del Llano.
 */
function crearCarreta3D() {
  const g = new THREE.Group();
  const mMadera = new THREE.MeshStandardMaterial({ color: 0xa46636, roughness: 0.72 });
  const mBorde = new THREE.MeshStandardMaterial({ color: 0x6f4220, roughness: 0.68 });
  const mMetal = new THREE.MeshStandardMaterial({ color: 0x303842, roughness: 0.35, metalness: 0.6 });
  const mCromo = new THREE.MeshStandardMaterial({ color: 0xd8dfe6, roughness: 0.28, metalness: 0.75 });
  const mToldo = new THREE.MeshStandardMaterial({ color: 0xd63a30, roughness: 0.65 });
  const mVolante = new THREE.MeshStandardMaterial({ color: 0xf6ebd4, roughness: 0.7 });

  const caja = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.26, 1.18), mMadera);
  caja.position.set(0, 0.66, -1.16);
  const borde = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.06, 1.24), mBorde);
  borde.position.set(0, 0.81, -1.16);
  g.add(caja, borde);

  for (const sx of [-0.28, 0.28]) {
    const mango = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.56, 8), mMetal);
    mango.rotation.x = Math.PI * 0.5;
    mango.position.set(sx, 0.86, -0.44);
    g.add(mango);
  }

  for (const sx of [-0.48, 0.48]) {
    const rueda = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.038, 4, 10), mMetal);
    rueda.rotation.y = Math.PI * 0.5;
    rueda.position.set(sx, 0.32, -1.18);
    g.add(rueda);
  }

  const mastil = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 1.56, 8), mCromo);
  mastil.position.set(0, 1.48, -1.24);
  const toldo = new THREE.Mesh(new THREE.ConeGeometry(0.92, 0.34, 8), mToldo);
  toldo.position.set(0, 2.28, -1.24);
  const volante = new THREE.Mesh(new THREE.TorusGeometry(0.90, 0.026, 3, 10), mVolante);
  volante.rotation.x = Math.PI * 0.5;
  volante.position.set(0, 2.12, -1.24);
  g.add(mastil, toldo, volante);

  for (const [fx, fy, fz, fr, colF] of [
    [-0.22, 0.93, -0.90, 0.13, 0xffbd24],
    [0.18, 0.95, -0.94, 0.14, 0xff8a1c],
    [-0.18, 0.95, -1.32, 0.15, 0x2a8e46],
    [0.20, 0.93, -1.34, 0.14, 0xe83b2e],
    [0.0, 1.01, -1.12, 0.13, 0xffd630],
  ]) {
    const fruta = new THREE.Mesh(
      new THREE.SphereGeometry(fr, 5, 4),
      new THREE.MeshStandardMaterial({ color: colF, roughness: 0.48 })
    );
    fruta.position.set(fx, fy, fz);
    g.add(fruta);
  }
  return hornearProp(g);
}

const _matProp = new THREE.MeshLambertMaterial({ vertexColors: true });

/** Une las piezas de un accesorio en una sola malla con color por vértice. */
function hornearProp(grupo) {
  const mats = new Set();
  grupo.traverse((o) => o.isMesh && mats.add(o.material));
  fusionarJerarquia(grupo, _matProp);
  for (const m of mats) m.dispose();
  return grupo;
}

function disponerGrupoProp(grupo) {
  if (!grupo) return;
  grupo.traverse((o) => {
    if (o.isMesh) {
      if (o.geometry) o.geometry.dispose();
      if (o.material && o.material !== _matProp) o.material.dispose();
    }
  });
}

export class SistemaPeatones {
  constructor(escena, mundo, calidad, envMap = null) {
    this.escena = escena;
    this.mundo = mundo;
    this.calidad = calidad;
    this.envMap = envMap;

    this.grupo = new THREE.Group();
    this.grupo.name = 'peatones_urbanos';
    this.escena.add(this.grupo);

    this.objetivoActivos = this._calcularObjetivo(calidad);
    this.plantillas = new Map();
    this._listo = false;

    this.tramos = [];
    this.salidasNodo = new Map();
    this.puertasComercio = [];
    this.peatones = [];
    this._versionRed = -1;
    this._centroCx = null;
    this._centroCz = null;
    this._cooldownRed = 0;
    this._semilla = 4242;
    this._cuadro = 0;

    this.promesaBase = Promise.all(PEATONES_PRINCIPALES.map((k) => this._cargarModelo(k)));
  }

  _cargarModelo(k) {
    return cargarPlantillaModelo(k)
      .then((pl) => {
        this.plantillas.set(k, pl);
        this._listo = true;
      })
      .catch(() => {});
  }

  /** Modelos de peatón menos usados, para cargarlos en segundo plano. */
  modelosSecundarios() {
    return MODELOS_PEATON.filter((k) => !this.plantillas.has(k)).map((k) => () => this._cargarModelo(k));
  }

  /** Coloca un grupo inicial de peatones alrededor del punto de aparición. */
  poblarInicial(focoX, focoZ, cantidad) {
    if (!this._listo || this.mundo.celdas.size === 0) return 0;
    this._reconstruirRutas(focoX, focoZ);
    this._cooldownRed = 1.2;
    const meta = Math.min(cantidad, this.objetivoActivos);
    let fallos = 0;
    while (this.peatones.length < meta && fallos < 6) {
      const p = this._crearPeaton(focoX, focoZ, true);
      if (p) this.peatones.push(p);
      else fallos++;
    }
    return this.peatones.length;
  }

  _calcularObjetivo(calidad) {
    return calidad?.maxPeatones ?? 16;
  }

  establecerEntorno(envMap) {
    this.envMap = envMap;
    for (const p of this.peatones) {
      if (p.instancia) p.instancia.establecerEntorno(envMap);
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
    this.objetivoActivos = this._calcularObjetivo(nuevaCalidad);
    while (this.peatones.length > this.objetivoActivos) {
      const quitado = this.peatones.pop();
      this._destruirPeaton(quitado);
    }
    for (const p of this.peatones) {
      if (p.instancia) p.instancia.establecerSombras(Boolean(nuevaCalidad.sombras));
    }
  }

  _destruirPeaton(p) {
    if (!p) return;
    if (p.propExtra) {
      disponerGrupoProp(p.propExtra);
      p.propExtra = null;
    }
    if (p.bolsaMesh) {
      disponerGrupoProp(p.bolsaMesh);
      p.bolsaMesh = null;
    }
    if (p.instancia) {
      this.grupo.remove(p.instancia.raiz);
      p.instancia.disponer();
      p.instancia = null;
    }
  }

  reiniciar() {
    for (const p of this.peatones) this._destruirPeaton(p);
    this.peatones.length = 0;
    this.tramos.length = 0;
    this.puertasComercio.length = 0;
    this.salidasNodo.clear();
    this._versionRed = -1;
    this._centroCx = null;
    this._centroCz = null;
    this._cooldownRed = 0;
    this._tramosCercanos = null;
  }

  _reconstruirRutas(focoX, focoZ) {
    this.tramos.length = 0;
    this.puertasComercio.length = 0;
    this.salidasNodo.clear();
    this._tramosCercanos = null;
    if (!this.mundo.proyeccion || this.mundo.celdas.size === 0) return;

    const { cx, cz } = this.mundo.proyeccion.celdaDe(focoX, focoZ);
    this._centroCx = cx;
    this._centroCz = cz;
    this._versionRed = this.mundo.versionCeldas;

    const vistos = new Set();
    const snap = 2.2;
    const nodo = (x, z) => `${Math.round(x / snap)}_${Math.round(z / snap)}`;
    const registrarTramo = (x0, z0, x1, z1, yOff, esParque = false, na = nodo(x0, z0), nb = nodo(x1, z1)) => {
      const largo = Math.hypot(x1 - x0, z1 - z0);
      if (largo < 1.0 || na === nb) return;
      const clave = na < nb ? `${na}|${nb}` : `${nb}|${na}`;
      if (vistos.has(clave)) return;
      if (this.mundo.puntoDentroDeEdificio((x0 + x1) * 0.5, (z0 + z1) * 0.5, 0.35)) return;
      vistos.add(clave);
      const ux = (x1 - x0) / largo;
      const uz = (z1 - z0) / largo;
      const ida = { nodoIni: na, nodoFin: nb, x0, z0, x1, z1, ux, uz, largo, yOff, esParque };
      const vuelta = { nodoIni: nb, nodoFin: na, x0: x1, z0: z1, x1: x0, z1: z0, ux: -ux, uz: -uz, largo, yOff, esParque };
      for (const t of [ida, vuelta]) {
        this.tramos.push(t);
        let sal = this.salidasNodo.get(t.nodoIni);
        if (!sal) this.salidasNodo.set(t.nodoIni, (sal = []));
        sal.push(t);
      }
    };

    const celdas = [];
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        const celda = this.mundo.celdas.get(`${cx + dx}_${cz + dz}`);
        if (!celda) continue;
        if ((celda.edificios && celda.edificios.length > 0) || (celda.parques && celda.parques.length > 0)) celdas.push(celda);
      }
    }

    const segmentos = orientarSegmentos(construirSegmentosViales(celdas, this.mundo.proyeccion.celda, (t) => t !== 'servicio'));
    for (const sg of segmentos) {
      if (sg.tipo === 'peatonal') {
        registrarTramo(sg.ax, sg.az, sg.bx, sg.bz, 0.28, true, sg.na, sg.nb);
        continue;
      }
      const despl = (ANCHO_VIA_3D[sg.tipo] || 6.2) * 0.5 + 0.92;
      const ux = (sg.bx - sg.ax) / sg.largo, uz = (sg.bz - sg.az) / sg.largo;
      const nx = -uz * despl, nz = ux * despl;
      for (const lado of [1, -1]) {
        registrarTramo(
          sg.ax + nx * lado, sg.az + nz * lado, sg.bx + nx * lado, sg.bz + nz * lado,
          0.41, false, `${sg.na}:${lado}`, `${sg.nb}:${lado}`
        );
      }
    }

    const puertas = [];
    for (const celda of celdas) {
      for (const [tipoA, anillo] of celda.parques || []) {
        if (tipoA !== 'parque' && tipoA !== 'plaza' && tipoA !== 'concha_canchas') continue;
        if (!anillo || anillo.length < 3) continue;
        let cxP = 0, czP = 0;
        for (const pt of anillo) { cxP += pt[0]; czP += pt[1]; }
        cxP /= anillo.length;
        czP /= anillo.length;
        const ptsInt = anillo.map((pt) => [cxP + (pt[0] - cxP) * 0.76, czP + (pt[1] - czP) * 0.76]);
        for (let k = 0; k < ptsInt.length; k++) {
          const a = ptsInt[k];
          const b = ptsInt[(k + 1) % ptsInt.length];
          if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 4) continue;
          registrarTramo(a[0], a[1], b[0], b[1], 0.22, true);
        }
      }

      for (const ed of celda.edificios || []) {
        if (ed.u !== 'Comercio' && ed.u !== 'Edificación') continue;
        if (ed.u === 'Edificación' && ed.area < 65) continue;
        const d2 = (ed.centroX - focoX) ** 2 + (ed.centroZ - focoZ) ** 2;
        if (d2 > 260 * 260) continue;
        const ring = ed.anillo;
        let mejorLen = 0, bestA = null, bestB = null;
        for (let k = 0; k < ring.length; k++) {
          const a = ring[k];
          const b = ring[(k + 1) % ring.length];
          const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
          if (l > mejorLen) { mejorLen = l; bestA = a; bestB = b; }
        }
        if (!bestA || mejorLen < 4.0) continue;
        const mx = (bestA[0] + bestB[0]) * 0.5;
        const mz = (bestA[1] + bestB[1]) * 0.5;
        const nxE = -(bestB[1] - bestA[1]) / mejorLen;
        const nzE = (bestB[0] - bestA[0]) / mejorLen;
        const fx = mx + nxE * 1.15;
        const fz = mz + nzE * 1.15;
        if (this.mundo.puntoDentroDeEdificio(fx, fz, 0.2)) continue;
        puertas.push({ fx, fz, px: mx - nxE * 0.35, pz: mz - nzE * 0.35, d2 });
      }
    }
    puertas.sort((a, b) => a.d2 - b.d2);
    this.puertasComercio = puertas.slice(0, 180);
    this._focoRedX = focoX;
    this._focoRedZ = focoZ;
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
    const inicio = Math.floor(this._rand() * salidas.length);
    for (let i = 0; i < salidas.length; i++) {
      const t = salidas[(inicio + i) % salidas.length];
      if (t.nodoFin !== actual.nodoIni) return t;
    }
    return salidas[0];
  }

  _elegirModeloYColores(rol) {
    const disponibles = Array.from(this.plantillas.keys());
    if (disponibles.length === 0) return null;

    const elegirEntre = (preferidos) => {
      const validos = preferidos.filter((k) => this.plantillas.has(k));
      return validos.length > 0 ? this._pick(validos) : this._pick(disponibles);
    };

    const piel = this._pick(TONOS_PIEL);
    const cabello = this._pick(COLORES_CABELLO);
    const pantalon = this._pick(COLORES_PANTALON);

    if (rol === 'corredor') {
      const clave = elegirEntre(['hombre_verano', 'hombre_casual', 'mujer_casual']);
      const ropaDep = this._pick(COLORES_DEPORTIVO);
      return {
        clave,
        colores: {
          skin: piel,
          hair: cabello,
          hair_blond: cabello,
          hair_brown: cabello,
          purple: ropaDep,
          red_dark: ropaDep,
          orange: ropaDep,
          grey: 0x1d232b,
          lightblue: 0x1d232b,
        },
      };
    }

    if (rol === 'domiciliario') {
      const clave = elegirEntre(['hombre_trabajador', 'hombre_urbano', 'hombre_casual']);
      const colDel = this._pick(COLORES_DELIVERY);
      return {
        clave,
        colorMaleta: colDel,
        colores: {
          skin: piel,
          hair: cabello,
          worker_vest: colDel,
          worker_yellow: colDel,
          purple: colDel,
          red_dark: colDel,
          lightblue: 0x222831,
          grey: 0x222831,
        },
      };
    }

    if (rol === 'vendedor_carreta') {
      const clave = elegirEntre(['llanero', 'hombre_trabajador', 'hombre_casual']);
      return {
        clave,
        colores: {
          skin: piel,
          hair: cabello,
          red: 0xf7f1e3,
          beige: 0xecdab4,
          lightblue: pantalon,
          brown: 0x4b2a17,
          purple: 0xf7f1e3,
        },
      };
    }

    // Caminantes y compradores: mezcla natural de hombres casual/urbano/verano/elegante, mujeres con vestido y llaneros
    const clave = elegirEntre([
      'hombre_casual',
      'hombre_urbano',
      'hombre_verano',
      'hombre_elegante',
      'llanero',
      'mujer_casual',
      'mujer_elegante',
      'mujer_urbana',
    ]);
    const prenda = this._pick(COLORES_CAMISA_URBANA);
    const vestido = this._pick([0xd9584e, 0x2e8c82, 0xd8a034, 0x8b2f45, 0x4b77a6, 0x3b7d5a, 0xd87e9a]);
    return {
      clave,
      colores: {
        skin: piel,
        hair: cabello,
        hair_blond: cabello,
        hair_brown: cabello,
        purple: prenda,
        red_dark: prenda,
        orange: prenda,
        red: 0xf7f1e3,
        beige: 0xecdab4,
        limegreen: vestido,
        suit: this._pick([0x243447, 0x2c3038, 0x3b483d, 0x523b2c]),
        lightblue: pantalon,
        grey: pantalon,
        brown: 0x482a19,
      },
    };
  }

  _crearPeaton(focoX, focoZ, inicial = false) {
    if (this.tramos.length === 0 || this.plantillas.size === 0) return null;
    const minD2 = inicial ? 5 * 5 : 18 * 18;
    const maxD2 = 115 * 115;

    if (!this._tramosCercanos || Math.hypot(focoX - this._txC, focoZ - this._tzC) > 30) {
      this._txC = focoX;
      this._tzC = focoZ;
      this._tramosCercanos = this.tramos.filter((t) => {
        const lim = 145 + t.largo * 0.5;
        return ((t.x0 + t.x1) * 0.5 - focoX) ** 2 + ((t.z0 + t.z1) * 0.5 - focoZ) ** 2 < lim * lim;
      });
    }
    if (this._tramosCercanos.length === 0) return null;

    for (let intento = 0; intento < 20; intento++) {
      const tramo = this._tramosCercanos[Math.floor(this._rand() * this._tramosCercanos.length)];
      const s = this._rand() * tramo.largo;
      const x = tramo.x0 + tramo.ux * s;
      const z = tramo.z0 + tramo.uz * s;
      const d2 = (x - focoX) ** 2 + (z - focoZ) ** 2;
      if (d2 < minD2 || d2 > maxD2) continue;
      if (this.mundo.puntoDentroDeEdificio(x, z, 0.42)) continue;

      const rRol = this._rand();
      let rol = 'caminante';
      if (rRol < 0.30) {
        rol = 'comprador';
      } else if (rRol < 0.48) {
        rol = 'corredor';
      } else if (rRol < 0.56 && !tramo.esParque) {
        rol = 'vendedor_carreta';
      } else if (rRol < 0.68) {
        rol = 'domiciliario';
      }

      const sel = this._elegirModeloYColores(rol);
      if (!sel) return null;
      const plantilla = this.plantillas.get(sel.clave);
      if (!plantilla) return null;

      const escalaExtra = 0.94 + this._rand() * 0.11;
      const instancia = instanciarModeloAnimado(plantilla, {
        escalaExtra,
        colores: sel.colores,
        envMap: this.envMap,
        sombras: Boolean(this.calidad.sombras),
        fuerzaRim: 0.95,
        fuerzaWrap: 0.95,
      });

      const esCorredor = rol === 'corredor';
      const esVendedor = rol === 'vendedor_carreta';
      const esDomiciliario = rol === 'domiciliario';
      const esComprador = rol === 'comprador';

      let propExtra = null;
      let bolsaMesh = null;
      if (esDomiciliario) {
        propExtra = crearMaletaDelivery3D(sel.colorMaleta || 0xf05a1a);
        instancia.raiz.add(propExtra);
      } else if (esVendedor) {
        propExtra = crearCarreta3D();
        instancia.raiz.add(propExtra);
      }

      const llevaBolsa = esComprador && this._rand() < 0.55;
      if (llevaBolsa) {
        bolsaMesh = crearBolsa3D(this._pick(COLORES_BOLSA));
        instancia.raiz.add(bolsaMesh);
      }

      const velBase = esCorredor
        ? 3.45 + this._rand() * 0.75
        : esVendedor
          ? 0.92 + this._rand() * 0.22
          : esDomiciliario
            ? 1.65 + this._rand() * 0.40
            : 1.25 + this._rand() * 0.42;

      const yaw = Math.atan2(-tramo.ux, -tramo.uz);
      const y = this.mundo.alturaTerreno(x, z) + tramo.yOff;
      instancia.raiz.position.set(x, y, z);
      instancia.raiz.rotation.y = yaw;

      const estadoIni = esCorredor ? 'run' : esVendedor ? 'walk_carry' : 'walk';
      const clipsIni =
        estadoIni === 'run'
          ? ['Run']
          : estadoIni === 'walk_carry'
            ? ['Walk_Carry', 'Walk']
            : ['Walk'];
      instancia.establecerEstado(estadoIni, clipsIni, 0.05, esCorredor ? 1.05 : 1.0);
      instancia.actualizar(this._rand() * 1.4); // Desfase de ciclo para que no caminen sincronizados

      this.grupo.add(instancia.raiz);

      return {
        rol,
        _fase: Math.floor(this._rand() * 4),
        instancia,
        propExtra,
        bolsaMesh,
        tramo,
        s,
        x,
        y,
        z,
        yaw,
        velBase,
        velSuave: velBase,
        estadoAnim: estadoIni,
        llevaBolsa,
        estadoCompra: 'calle',
        tienda: null,
        temporizadorTienda: 2.5 + this._rand() * 5.5,
        pausa: 0,
      };
    }
    return null;
  }

  _actualizarAnimacionPeaton(p, dt, dist2) {
    if (!p.instancia) return;
    const esCorredor = p.rol === 'corredor';
    const esVendedor = p.rol === 'vendedor_carreta';
    const moviendo = p.velSuave > 0.14;

    if (!moviendo) {
      if (p.estadoAnim !== 'idle') {
        p.instancia.establecerEstado('idle', ['Idle'], 0.28, 1.0);
        p.estadoAnim = 'idle';
      }
    } else if (esCorredor) {
      const ts = THREE.MathUtils.clamp(p.velSuave / 3.4, 0.85, 1.35);
      if (p.estadoAnim !== 'run') {
        p.instancia.establecerEstado('run', ['Run'], 0.22, ts);
        p.estadoAnim = 'run';
      } else {
        p.instancia.ajustarVelocidad(ts);
      }
    } else if (esVendedor) {
      const ts = THREE.MathUtils.clamp(p.velSuave / 1.25, 0.65, 1.15);
      if (p.estadoAnim !== 'walk_carry') {
        p.instancia.establecerEstado('walk_carry', ['Walk_Carry', 'Walk'], 0.24, ts);
        p.estadoAnim = 'walk_carry';
      } else {
        p.instancia.ajustarVelocidad(ts);
      }
    } else {
      const ts = THREE.MathUtils.clamp(p.velSuave / 1.45, 0.72, 1.35);
      if (p.estadoAnim !== 'walk') {
        p.instancia.establecerEstado('walk', ['Walk'], 0.24, ts);
        p.estadoAnim = 'walk';
      } else {
        p.instancia.ajustarVelocidad(ts);
      }
    }

    // Los peatones lejanos actualizan el esqueleto con menos frecuencia, con histéresis
    // para que el cambio de nivel de detalle no parpadee al acercarse la cámara.
    const d = Math.sqrt(dist2);
    let paso = p._pasoLod || 1;
    if (paso === 1 && d > 34) paso = 2;
    else if (paso === 2 && d < 28) paso = 1;
    else if (paso === 2 && d > 74) paso = 4;
    else if (paso === 4 && d < 66) paso = 2;
    p._pasoLod = paso;
    p._acumAnim = (p._acumAnim || 0) + dt;
    if ((this._cuadro + (p._fase || 0)) % paso === 0) {
      p.instancia.actualizar(p._acumAnim);
      p._acumAnim = 0;
    }
  }

  actualizar(dt, focoX, focoZ, jugador = null, camaraY = 10) {
    if (!this.mundo.manifest || this.mundo.celdas.size === 0 || !this._listo) return;

    if (camaraY > 420) {
      this.grupo.visible = false;
      return;
    }
    this.grupo.visible = true;
    this._cuadro++;

    this._cooldownRed -= dt;
    const cambioCelda =
      this._centroCx === null ||
      Math.hypot(focoX - this._focoRedX, focoZ - this._focoRedZ) > 120;

    if ((this._versionRed !== this.mundo.versionCeldas || cambioCelda) && this._cooldownRed <= 0) {
      this._reconstruirRutas(focoX, focoZ);
      this._cooldownRed = 1.2;
    }

    if (this.tramos.length === 0) {
      for (const p of this.peatones) this._destruirPeaton(p);
      this.peatones.length = 0;
      return;
    }

    const inicial = this.peatones.length < Math.min(10, this.objetivoActivos);
    let creados = 0;
    while (this.peatones.length < this.objetivoActivos && creados < (inicial ? 2 : 1)) {
      const p = this._crearPeaton(focoX, focoZ, inicial);
      if (!p) break;
      this.peatones.push(p);
      creados++;
    }

    const suavVel = 1 - Math.exp(-Math.min(0.1, dt) * 7.5);
    const maxDespawn2 = 135 * 135;

    for (let i = this.peatones.length - 1; i >= 0; i--) {
      const p = this.peatones[i];
      const dFoco2 = (p.x - focoX) ** 2 + (p.z - focoZ) ** 2;
      if (dFoco2 > maxDespawn2) {
        this._destruirPeaton(p);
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
            p.temporizadorTienda = 2.6 + this._rand() * 3.5;
            p.instancia.raiz.visible = false;
          } else {
            p.velSuave += (p.velBase - p.velSuave) * suavVel;
            const paso = Math.min(dist, p.velSuave * dt);
            p.x += (dxT / dist) * paso;
            p.z += (dzT / dist) * paso;
            p.y = this.mundo.alturaSuperficie
              ? this.mundo.alturaSuperficie(p.x, p.z, true)
              : this.mundo.alturaTerreno(p.x, p.z) + 0.39;
            p.yaw = interpolarAngulo(p.yaw, Math.atan2(-dxT, -dzT), Math.min(1, dt * 9));
            p.instancia.raiz.position.set(p.x, p.y, p.z);
            p.instancia.raiz.rotation.y = p.yaw;
            this._actualizarAnimacionPeaton(p, dt, dFoco2);
          }
          continue;
        } else if (p.estadoCompra === 'adentro') {
          p.temporizadorTienda -= dt;
          if (p.temporizadorTienda <= 0) {
            p.instancia.raiz.visible = true;
            if (!p.bolsaMesh) {
              p.bolsaMesh = crearBolsa3D(this._pick(COLORES_BOLSA));
              p.instancia.raiz.add(p.bolsaMesh);
            }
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
            p.y = this.mundo.alturaSuperficie
              ? this.mundo.alturaSuperficie(p.x, p.z, true)
              : this.mundo.alturaTerreno(p.x, p.z) + 0.39;
            p.yaw = interpolarAngulo(p.yaw, Math.atan2(-dxS, -dzS), Math.min(1, dt * 9));
            p.instancia.raiz.position.set(p.x, p.y, p.z);
            p.instancia.raiz.rotation.y = p.yaw;
            this._actualizarAnimacionPeaton(p, dt, dFoco2);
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
      } else if (p.rol !== 'corredor' && this._rand() < dt * 0.025) {
        p.pausa = 1.2 + this._rand() * 2.2;
      }

      let velObj = p.pausa > 0 ? 0 : p.velBase;
      if (jugador && velObj > 0) {
        const dJ2 = (jugador.x - p.x) ** 2 + (jugador.z - p.z) ** 2;
        if (dJ2 < 2.5 * 2.5) velObj = 0;
      }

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
        this._destruirPeaton(p);
        this.peatones.splice(i, 1);
        continue;
      }

      const nx = p.tramo.x0 + p.tramo.ux * p.s;
      const nz = p.tramo.z0 + p.tramo.uz * p.s;
      const suavPos = 1 - Math.exp(-Math.min(0.1, dt) * 12);
      p.x += (nx - p.x) * suavPos;
      p.z += (nz - p.z) * suavPos;
      if (p._yObj === undefined || ((i + this._cuadro) % 4 === 0 && p.velSuave > 0.05)) {
        p._yObj = this.mundo.alturaSuperficie(p.x, p.z, true);
        if (p._yInit !== true) {
          p.y = p._yObj;
          p._yInit = true;
        }
      }
      p.y += (p._yObj - p.y) * Math.min(1, dt * 16);

      if (p.velSuave > 0.05) {
        const yawObj = Math.atan2(-p.tramo.ux, -p.tramo.uz);
        p.yaw = interpolarAngulo(p.yaw, yawObj, 1 - Math.exp(-Math.min(0.1, dt) * 8.5));
      }

      p.instancia.raiz.position.set(p.x, p.y, p.z);
      p.instancia.raiz.rotation.y = p.yaw;
      this._actualizarAnimacionPeaton(p, dt, dFoco2);
    }
  }

  disponer() {
    this.reiniciar();
    this.escena.remove(this.grupo);
  }
}
