import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { resolverCalidad } from './calidad.js';
import { cargarGLBConReintento } from './carga.js';

/**
 * Flota optimizada: un GLB glTF 2.0 estándar (sin WASM/Meshopt) por arquetipo y nivel de detalle,
 * con un solo material. Cada vértice lleva su color y una clase de superficie en `_mascara`:
 * 0 mate, 1 pintura, 2 faro, 3 freno, 4 vidrio, 5 cromo, 6 llanta.
 * Frente y faros en -Z.
 */
const archivo = (n) => ({ cerca: `./modelos/flota_${n}.glb`, lejos: `./modelos/flota_${n}_lejano.glb` });

export const CATALOGO_FLOTA = {
  sedan: archivo('sedan'),
  pickup: archivo('pickup'),
  coupe: archivo('coupe'),
  moto: archivo('moto'),
  furgon: archivo('furgon'),
  bus: archivo('bus'),
  buseta: archivo('buseta'),
  camion: archivo('camion'),
  caja: archivo('camion_caja'),
  cisterna: archivo('cisterna'),
  plataformaBaja: archivo('plataforma_baja'),
  plataformaAlta: archivo('plataforma_alta'),
  pickupCarga: archivo('pickup_carga'),
  suv: archivo('suv'),
  piloto: archivo('piloto'),
};

/** Arquetipo de flota para cada tipo de tráfico. */
export const FLOTA_POR_TIPO = [
  'sedan', 'pickup', 'coupe', 'moto', 'furgon', 'bus', 'buseta',
  'camion', 'caja', 'cisterna', 'plataformaBaja', 'plataformaAlta', 'pickupCarga', 'suv',
];

/** Arquetipos que se preparan antes de entrar al mapa. El resto llega en segundo plano. */
export const FLOTA_PRINCIPAL = ['sedan', 'pickup', 'coupe', 'moto', 'piloto', 'furgon', 'buseta', 'suv'];

const loader = new GLTFLoader();
const cache = new Map();
const listas = new Map();

function aplanar(attr, n) {
  const out = new Float32Array(attr.count * n);
  for (let i = 0; i < attr.count; i++) {
    for (let c = 0; c < n; c++) out[i * n + c] = attr.getComponent(i, c);
  }
  return new THREE.BufferAttribute(out, n);
}

export function leerGeometriaFlota(gltf) {
  let mesh = null;
  gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse((o) => {
    if (!mesh && o.isMesh) mesh = o;
  });
  if (!mesh) throw new Error('GLB de flota sin malla');
  const src = mesh.geometry;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', aplanar(src.attributes.position, 3));
  geo.setAttribute('normal', aplanar(src.attributes.normal, 3));
  geo.setAttribute('color', aplanar(src.attributes.color, 3));
  geo.setAttribute('_mascara', aplanar(src.attributes._mascara || src.attributes._MASCARA, 1));
  geo.setIndex(src.index.clone());
  geo.applyMatrix4(mesh.matrixWorld);
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  src.dispose();
  return geo;
}

export function cargarNivelFlota(clave, nivel = 'cerca') {
  const info = CATALOGO_FLOTA[clave];
  if (!info) return Promise.reject(new Error(`Flota desconocida: ${clave}`));
  const url = info[nivel] || info.cerca;
  if (cache.has(url)) return cache.get(url);
  const promesa = cargarGLBConReintento(loader, url)
    .then(leerGeometriaFlota)
    .then((geo) => {
      listas.set(url, geo);
      return geo;
    })
    .catch((err) => {
      console.warn(`No se pudo cargar ${url}:`, err);
      cache.delete(url);
      listas.delete(url);
      throw err;
    });
  cache.set(url, promesa);
  return promesa;
}

/** Geometría ya horneada, o null si el GLB todavía no llegó. */
export function geometriaFlotaLista(clave, nivel = 'cerca') {
  const info = CATALOGO_FLOTA[clave];
  if (!info) return null;
  return listas.get(info[nivel] || info.cerca) || null;
}

/**
 * Material único de la flota. El color por instancia solo tiñe la pintura;
 * vidrio, llantas, cromo y luces conservan su propio color y acabado.
 * `ligero` usa MeshStandardMaterial para el perfil Bajo.
 */
export function crearMaterialFlota(envMap = null, ligero = false) {
  const comunes = {
    color: 0xffffff,
    vertexColors: true,
    roughness: 0.35,
    metalness: 0.35,
    envMap,
    envMapIntensity: ligero ? 1.0 : 1.25,
  };
  const mat = ligero
    ? new THREE.MeshStandardMaterial(comunes)
    : new THREE.MeshPhysicalMaterial({ ...comunes, clearcoat: 0.94, clearcoatRoughness: 0.07 });
  const uNoche = { value: 0 };
  const uPintura = { value: new THREE.Color(0xffffff) };
  const uFreno = { value: 0 };
  mat.userData.uNoche = uNoche;
  mat.userData.uPintura = uPintura;
  mat.userData.uFreno = uFreno;
  mat.customProgramCacheKey = () => `casanare_flota_v5_${ligero ? 'l' : 'p'}`;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uNocheFlota = uNoche;
    shader.uniforms.uPinturaFlota = uPintura;
    shader.uniforms.uFrenoFlota = uFreno;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        attribute float _mascara;
        #ifdef USE_INSTANCING_COLOR
          attribute float aFreno;
        #endif
        uniform vec3 uPinturaFlota;
        uniform float uFrenoFlota;
        varying float vMascara;
        varying float vFreno;
        varying vec3 vPintura;`)
      .replace('#include <color_vertex>', `
        #ifdef USE_COLOR
          vColor.xyz = color.rgb;
        #endif
        vMascara = _mascara;
        #ifdef USE_INSTANCING_COLOR
          vPintura = instanceColor.rgb;
          vFreno = aFreno;
        #else
          vPintura = uPinturaFlota;
          vFreno = uFrenoFlota;
        #endif`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform float uNocheFlota;
        varying float vMascara;
        varying float vFreno;
        varying vec3 vPintura;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float clase = floor(vMascara + 0.5);
        if (clase == 1.0) diffuseColor.rgb = vPintura * 0.95;`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = clase == 1.0 ? 0.22 : clase == 4.0 ? 0.05 : clase == 5.0 ? 0.16 : clase == 6.0 ? 0.92 : 0.52;`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
        metalnessFactor = clase == 1.0 ? 0.46 : clase == 4.0 ? 0.24 : clase == 5.0 ? 0.88 : 0.02;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        if (clase == 3.0) {
          float rojo = mix(0.45 + uNocheFlota * 0.45, 1.8, vFreno);
          totalEmissiveRadiance += vec3(rojo, rojo * 0.03, rojo * 0.02);
        } else if (clase == 2.0) {
          totalEmissiveRadiance += vec3(0.92, 0.96, 1.0) * (0.35 + uNocheFlota * 1.8);
        }`);
    if (!ligero) {
      shader.fragmentShader = shader.fragmentShader.replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
        #ifdef USE_CLEARCOAT
          material.clearcoat *= (clase == 1.0 || clase == 4.0) ? 1.0 : 0.0;
        #endif`);
    }
  };
  return mat;
}

/** Presupuesto de la flota según el perfil de calidad. */
export function presupuestoFlota(calidad = {}) {
  if (calidad.flota) return calidad.flota;
  return resolverCalidad(calidad.id || 'medio', Boolean(calidad.esMovil)).flota;
}

function marcar(a, n) {
  a.clearUpdateRanges();
  a.addUpdateRange(0, n * a.itemSize);
  a.needsUpdate = true;
}

/**
 * Lote compartido de tráfico y estacionados: una InstancedMesh por arquetipo y nivel.
 * Los arquetipos se cargan bajo demanda y el nivel cercano tiene un tope por cuadro.
 */
export class FlotaInstanciada {
  constructor(padre, calidad, envMap = null, capacidad = 96) {
    this.grupo = new THREE.Group();
    this.grupo.name = 'flota_instanciada';
    padre.add(this.grupo);
    this.calidad = calidad;
    this.presupuesto = presupuestoFlota(calidad);
    this.capacidad = capacidad;
    this.mat = crearMaterialFlota(envMap, calidad.id === 'bajo');
    this.lotes = new Map();
    this._pendientes = [];
    this._pool = [];
    this._color = new THREE.Color();
    this._vivo = true;
  }

  _malla(geo, cerca) {
    const g = new THREE.BufferGeometry();
    for (const [k, a] of Object.entries(geo.attributes)) g.setAttribute(k, a);
    g.setIndex(geo.index);
    g.boundingBox = geo.boundingBox;
    g.boundingSphere = geo.boundingSphere;
    const freno = new THREE.InstancedBufferAttribute(new Float32Array(this.capacidad), 1);
    freno.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('aFreno', freno);
    const m = new THREE.InstancedMesh(g, this.mat, this.capacidad);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(this.capacidad * 3).fill(1), 3);
    m.instanceColor.setUsage(THREE.DynamicDrawUsage);
    m.frustumCulled = false;
    m.castShadow = cerca && Boolean(this.calidad.sombras);
    m.receiveShadow = Boolean(this.calidad.sombras);
    m.count = 0;
    m.visible = false;
    this.grupo.add(m);
    return m;
  }

  lote(clave) {
    let l = this.lotes.get(clave);
    if (l) {
      if (l.error && (!l.cerca || !l.lejos) && !l.cargando && performance.now() >= (l.reintentoEn || 0)) {
        l.error = false;
        l.cargando = true;
        const tareas = [];
        if (!l.lejos) {
          tareas.push(
            cargarNivelFlota(clave, 'lejos')
              .then((g) => { if (this._vivo && !l.lejos) l.lejos = this._malla(g, false); })
              .catch(() => { l.error = true; })
          );
        }
        if (!l.cerca) {
          tareas.push(
            cargarNivelFlota(clave, 'cerca')
              .then((g) => { if (this._vivo && !l.cerca) l.cerca = this._malla(g, true); })
              .catch(() => { l.error = true; })
          );
        }
        l.promesa = Promise.all(tareas).finally(() => {
          l.cargando = false;
          if (l.error && (!l.cerca || !l.lejos)) l.reintentoEn = performance.now() + 3000;
        });
      }
      return l;
    }
    l = { clave, cerca: null, lejos: null, nCerca: 0, nLejos: 0, error: false, cargando: true, reintentoEn: 0 };
    this.lotes.set(clave, l);
    l.promesa = Promise.all([
      cargarNivelFlota(clave, 'lejos').then((g) => { if (this._vivo) l.lejos = this._malla(g, false); }).catch(() => { l.error = true; }),
      cargarNivelFlota(clave, 'cerca').then((g) => { if (this._vivo) l.cerca = this._malla(g, true); }).catch(() => { l.error = true; }),
    ]).finally(() => {
      l.cargando = false;
      if (l.error && (!l.cerca || !l.lejos)) l.reintentoEn = performance.now() + 3000;
    });
    return l;
  }

  precargar(claves) {
    return Promise.all(claves.map((c) => this.lote(c).promesa));
  }

  estaLista(clave) {
    const l = this.lotes.get(clave);
    return Boolean(l && (l.cerca || l.lejos));
  }

  iniciar() {
    for (const l of this.lotes.values()) l.nCerca = l.nLejos = 0;
    this._pendientes.length = 0;
  }

  /** Encola una instancia. `obj` guarda la histéresis de LOD entre cuadros. */
  agregar(clave, obj, matriz, color, d2, freno = 0) {
    const l = this.lote(clave);
    if (l.error && !l.cerca && !l.lejos) return false;
    const p = this.presupuesto;
    if (clave === 'piloto') {
      if (d2 <= p.lejos * p.lejos) this._escribir(l, d2 <= p.moto * p.moto, matriz, color, 0);
      return true;
    }
    const lim = clave === 'moto' ? p.moto : p.cerca;
    if (d2 > p.lejos * p.lejos) return true;
    // Dentro del alcance de toma el detalle cercano no depende del cupo ni de si se conduce.
    const alcanceToma = 16;
    const umbral = obj._lodCerca ? lim * 1.22 : lim;
    const quiere = d2 <= alcanceToma * alcanceToma || d2 <= umbral * umbral;
    if (quiere) {
      const i = this._pendientes.length;
      const e = this._pool[i] || (this._pool[i] = { m: new THREE.Matrix4() });
      e.l = l; e.obj = obj; e.color = color; e.d2 = d2; e.freno = freno;
      e.m.copy(matriz);
      this._pendientes.push(e);
    } else {
      obj._lodCerca = false;
      this._escribir(l, false, matriz, color, freno);
    }
    return true;
  }

  _escribir(l, cerca, matriz, color, freno) {
    const usarCerca = cerca ? Boolean(l.cerca) : !l.lejos;
    const m = usarCerca ? l.cerca : l.lejos;
    if (!m) return;
    const slot = usarCerca ? l.nCerca : l.nLejos;
    if (slot >= this.capacidad) return;
    m.setMatrixAt(slot, matriz);
    this._color.setHex(color);
    m.instanceColor.setXYZ(slot, this._color.r, this._color.g, this._color.b);
    m.geometry.attributes.aFreno.setX(slot, freno);
    if (usarCerca) l.nCerca++;
    else l.nLejos++;
  }

  finalizar() {
    const pend = this._pendientes;
    pend.sort((a, b) => a.d2 - b.d2);
    let usados = 0;
    const extraCerca = this.calidad?.esMovil ? 3 : 6;
    const topeCerca = this.presupuesto.maxCerca + extraCerca;
    for (const e of pend) {
      const forzar = e.d2 <= 16 * 16;
      const cerca = Boolean(e.l.cerca) && (forzar ? usados < topeCerca : usados < this.presupuesto.maxCerca);
      if (cerca) usados++;
      e.obj._lodCerca = cerca;
      this._escribir(e.l, cerca, e.m, e.color, e.freno);
    }
    pend.length = 0;
    for (const l of this.lotes.values()) {
      this._cerrar(l.cerca, l.nCerca);
      this._cerrar(l.lejos, l.nLejos);
    }
  }

  _cerrar(m, n) {
    if (!m) return;
    m.count = n;
    m.visible = n > 0;
    if (!n) return;
    marcar(m.instanceMatrix, n);
    marcar(m.instanceColor, n);
    marcar(m.geometry.attributes.aFreno, n);
  }

  cambiarCalidad(calidad) {
    this.calidad = calidad;
    this.presupuesto = presupuestoFlota(calidad);
    for (const l of this.lotes.values()) {
      if (l.cerca) {
        l.cerca.castShadow = Boolean(calidad.sombras);
        l.cerca.receiveShadow = Boolean(calidad.sombras);
      }
      if (l.lejos) l.lejos.receiveShadow = Boolean(calidad.sombras);
    }
  }

  establecerEntorno(envMap) {
    this.mat.envMap = envMap;
    this.mat.needsUpdate = true;
  }

  establecerLuces(n) {
    this.mat.userData.uNoche.value = n;
  }

  disponer() {
    this._vivo = false;
    for (const l of this.lotes.values()) {
      l.cerca?.dispose();
      l.lejos?.dispose();
    }
    this.lotes.clear();
    this.mat.dispose();
    this.grupo.parent?.remove(this.grupo);
  }
}
