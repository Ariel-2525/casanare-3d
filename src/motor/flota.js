import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

/**
 * Flota optimizada: un GLB por arquetipo, un material con clearcoat y color por vértice.
 * LOD cercano 6k–10k tris (moto 4k–8k). LOD lejano más liviano.
 * Frente y faros en -Z.
 */
export const CATALOGO_FLOTA = {
  sedan: { cerca: './modelos/flota_sedan.glb', lejos: './modelos/flota_sedan_lejano.glb' },
  pickup: { cerca: './modelos/flota_pickup.glb', lejos: './modelos/flota_pickup_lejano.glb' },
  coupe: { cerca: './modelos/flota_coupe.glb', lejos: './modelos/flota_coupe_lejano.glb' },
  furgon: { cerca: './modelos/flota_furgon.glb', lejos: './modelos/flota_furgon_lejano.glb' },
  moto: { cerca: './modelos/flota_moto.glb', lejos: './modelos/flota_moto_lejano.glb' },
  bus: { cerca: './modelos/flota_bus.glb', lejos: './modelos/flota_bus_lejano.glb' },
  buseta: { cerca: './modelos/flota_buseta.glb', lejos: './modelos/flota_buseta_lejano.glb' },
  camion: { cerca: './modelos/flota_camion.glb', lejos: './modelos/flota_camion_lejano.glb' },
  caja: { cerca: './modelos/flota_camion_caja.glb', lejos: './modelos/flota_camion_caja_lejano.glb' },
  cisterna: { cerca: './modelos/flota_cisterna.glb', lejos: './modelos/flota_cisterna_lejano.glb' },
  plataformaBaja: { cerca: './modelos/flota_plataforma_baja.glb', lejos: './modelos/flota_plataforma_baja_lejano.glb' },
  plataformaAlta: { cerca: './modelos/flota_plataforma_alta.glb', lejos: './modelos/flota_plataforma_alta_lejano.glb' },
};

const loader = new GLTFLoader();
loader.setMeshoptDecoder(MeshoptDecoder);
const cache = new Map();

function leerGeometria(gltf) {
  let geo = null;
  gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse((o) => {
    if (geo || !o.isMesh) return;
    // meshopt deja escala y traslado en el nodo: hay que hornearlos en metros.
    geo = o.geometry.clone();
    for (const nombre of ['position', 'normal']) {
      const attr = geo.attributes[nombre];
      if (!attr || (!attr.normalized && attr.array instanceof Float32Array)) continue;
      const plano = new Float32Array(attr.count * 3);
      for (let i = 0; i < attr.count; i++) {
        plano[i * 3] = attr.getX(i);
        plano[i * 3 + 1] = attr.getY(i);
        plano[i * 3 + 2] = attr.getZ(i);
      }
      geo.setAttribute(nombre, new THREE.BufferAttribute(plano, 3));
    }
    geo.applyMatrix4(o.matrixWorld);
    const color = geo.attributes.color;
    if (color && (color.normalized || !(color.array instanceof Float32Array))) {
      const plano = new Float32Array(color.count * 3);
      for (let i = 0; i < color.count; i++) {
        plano[i * 3] = color.getX(i);
        plano[i * 3 + 1] = color.getY(i);
        plano[i * 3 + 2] = color.getZ(i);
      }
      geo.setAttribute('color', new THREE.BufferAttribute(plano, 3));
    }
  });
  if (!geo) throw new Error('GLB de flota sin malla');
  if (!geo.attributes._mascara && geo.attributes._MASCARA) {
    geo.setAttribute('_mascara', geo.attributes._MASCARA);
  }
  const mascara = geo.attributes._mascara;
  if (mascara && !(mascara.array instanceof Float32Array)) {
    const plano = new Float32Array(mascara.count);
    for (let i = 0; i < mascara.count; i++) plano[i] = mascara.getX(i);
    geo.setAttribute('_mascara', new THREE.BufferAttribute(plano, 1));
  }
  geo.computeBoundingBox();
  const caja = geo.boundingBox;
  const largo = Math.max(0.01, caja.max.z - caja.min.z);
  const mascaraLuces = geo.attributes._mascara;
  if (mascaraLuces) {
    const pos = geo.attributes.position;
    for (let i = 0; i < mascara.count; i++) {
      const z = pos.getZ(i);
      const m = mascaraLuces.getX(i);
      if (m > 1.5 && m < 2.5 && z > caja.min.z + largo * 0.32) mascaraLuces.setX(i, 0);
      if (m > 2.5 && z < caja.max.z - largo * 0.32) mascaraLuces.setX(i, 0);
    }
    mascaraLuces.needsUpdate = true;
  }
  geo.computeBoundingSphere();
  return geo;
}

export function cargarNivelFlota(clave, nivel = 'cerca') {
  const info = CATALOGO_FLOTA[clave];
  if (!info) return Promise.reject(new Error(`Flota desconocida: ${clave}`));
  const url = info[nivel] || info.cerca;
  if (cache.has(url)) return cache.get(url);
  const promesa = new Promise((resolve, reject) => {
    loader.load(url, (gltf) => resolve(leerGeometria(gltf)), undefined, reject);
  });
  cache.set(url, promesa);
  return promesa;
}

export function crearMaterialFlota(envMap = null) {
  const mat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    vertexColors: true,
    roughness: 0.34,
    metalness: 0.38,
    clearcoat: 0.9,
    clearcoatRoughness: 0.1,
    envMap,
    envMapIntensity: 1.05,
  });
  const uNoche = { value: 0 };
  mat.userData.uNoche = uNoche;
  mat.customProgramCacheKey = () => 'casanare_flota_atlas_v1';
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uNocheFlota = uNoche;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float _mascara;\nattribute float aFreno;\nvarying float vMascara;\nvarying float vFreno;\nvarying vec3 vPintura;')
      .replace('#include <color_vertex>', `#include <color_vertex>
        vMascara = _mascara;
        vFreno = aFreno;
        #ifdef USE_INSTANCING_COLOR
          vPintura = instanceColor;
        #else
          vPintura = vec3(1.0);
        #endif`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uNocheFlota;\nvarying float vMascara;\nvarying float vFreno;\nvarying vec3 vPintura;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        if (vMascara > 0.5 && vMascara < 1.5) {
          float brillo = clamp(dot(diffuseColor.rgb, vec3(0.30, 0.59, 0.11)) * 1.8, 0.55, 1.2);
          diffuseColor.rgb = vPintura * brillo;
        } else if (vMascara < 0.5 && diffuseColor.r > 0.92 && diffuseColor.g > 0.92 && diffuseColor.b > 0.92) {
          diffuseColor.rgb = vec3(0.08, 0.09, 0.10);
        }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        if (vMascara > 2.5) {
          float rojo = mix(0.55 + uNocheFlota * 0.35, 1.65, vFreno);
          totalEmissiveRadiance += vec3(rojo, rojo * 0.03, rojo * 0.02);
        } else if (vMascara > 1.5) {
          totalEmissiveRadiance += vec3(0.92, 0.96, 1.0) * (0.25 + uNocheFlota * 1.8);
        }`);
  };
  return mat;
}

export function distanciaLodCerca(esMovil) {
  return esMovil ? 20 : 25;
}
