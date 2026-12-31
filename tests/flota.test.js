import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { esMovilSegun, escalaTexturas, limiteCacheCeldas, resolverCalidad } from '../src/motor/calidad.js';
import { CATALOGO_FLOTA, FLOTA_POR_TIPO, FlotaInstanciada, leerGeometriaFlota, presupuestoFlota } from '../src/motor/flota.js';

globalThis.self = globalThis;
const loader = new GLTFLoader();
loader.setMeshoptDecoder(MeshoptDecoder);

async function cargar(archivo) {
  await MeshoptDecoder.ready;
  const buf = readFileSync(new URL(`../public/modelos/${archivo}`, import.meta.url));
  const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  return await new Promise((resolve, reject) => loader.parse(ab, '', resolve, reject));
}

function resumen(gltf) {
  let mats = 0;
  gltf.scene.traverse((o) => { if (o.isMesh) mats += 1; });
  const geo = leerGeometriaFlota(gltf);
  const mascara = geo.attributes._mascara;
  const pos = geo.attributes.position;
  const clases = new Map();
  for (let i = 0; i < mascara.count; i++) {
    const m = Math.round(mascara.getX(i));
    const c = clases.get(m) || { n: 0, z: 0 };
    c.n += 1;
    c.z += pos.getZ(i);
    clases.set(m, c);
  }
  const z = (m) => (clases.has(m) ? clases.get(m).z / clases.get(m).n : null);
  return { tris: geo.index.count / 3, mats, clases, zFaro: z(2), zFreno: z(3), caja: geo.boundingBox };
}

test('cada arquetipo de la flota trae pintura, vidrio, llantas y luces dentro de su presupuesto', async () => {
  for (const clave of FLOTA_POR_TIPO) {
    const info = CATALOGO_FLOTA[clave];
    const cerca = resumen(await cargar(info.cerca.split('/').pop()));
    const lejos = resumen(await cargar(info.lejos.split('/').pop()));
    for (const r of [cerca, lejos]) {
      assert.equal(r.mats, 1, clave);
      for (const clase of [1, 2, 3, 4, 6]) assert.ok(r.clases.has(clase), `${clave} sin clase ${clase}`);
      assert.ok(r.zFaro < 0, `${clave} faros`);
      assert.ok(r.zFreno > 0, `${clave} frenos`);
      assert.ok(Math.abs(r.caja.min.y) < 0.05, `${clave} apoyado en el suelo`);
      assert.ok(r.caja.max.z - r.caja.min.z > 1.8, `${clave} en metros`);
    }
    assert.ok(cerca.tris >= 2500 && cerca.tris <= 6000, `${clave} cerca ${cerca.tris}`);
    assert.ok(lejos.tris <= 1100, `${clave} lejos ${lejos.tris}`);
  }
});

test('los GLB de flota son glTF 2.0 estándar y cargan sin Meshopt ni WebAssembly', async () => {
  const loaderPuro = new GLTFLoader();
  for (const clave of ['sedan', 'moto', 'coupe', 'pickup', 'suv', 'piloto']) {
    const archivo = CATALOGO_FLOTA[clave].cerca.split('/').pop();
    const buf = readFileSync(new URL(`../public/modelos/${archivo}`, import.meta.url));
    const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
    const gltf = await new Promise((resolve, reject) => loaderPuro.parse(ab, '', resolve, reject));
    const geo = leerGeometriaFlota(gltf);
    assert.ok(geo.index.count >= 300, `${clave} sin geometría válida`);
    geo.dispose();
  }
});

test('el presupuesto de la flota crece con la calidad y se recorta en el teléfono', () => {
  const bajo = presupuestoFlota(resolverCalidad('bajo', false));
  const medio = presupuestoFlota(resolverCalidad('medio', false));
  const alto = presupuestoFlota(resolverCalidad('alto', false));
  const movil = presupuestoFlota(resolverCalidad('medio', true));
  const altoMovil = presupuestoFlota(resolverCalidad('alto', true));
  assert.ok(bajo.maxCerca < medio.maxCerca && medio.maxCerca < alto.maxCerca);
  assert.ok(movil.maxCerca <= bajo.maxCerca && movil.lejos < medio.lejos && movil.carga < medio.carga);
  assert.ok(altoMovil.maxCerca > movil.maxCerca && altoMovil.maxCerca < alto.maxCerca);
});

test('la flota instanciada limita el nivel cercano y comparte un lote por arquetipo', () => {
  const flota = new FlotaInstanciada(new THREE.Group(), resolverCalidad('alto', true));
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const lote = { clave: 'sedan', cerca: flota._malla(geo, true), lejos: flota._malla(geo, false), nCerca: 0, nLejos: 0 };
  flota.lotes.set('sedan', lote);
  flota.iniciar();
  const m = new THREE.Matrix4();
  for (let i = 0; i < 12; i++) flota.agregar('sedan', {}, m, 0xc62a34, (i + 1) ** 2);
  flota.agregar('sedan', {}, m, 0xc62a34, 1000 ** 2);
  flota.finalizar();
  const topeCerca = flota.presupuesto.maxCerca + 3;
  assert.equal(lote.cerca.count, Math.min(12, topeCerca));
  assert.equal(lote.lejos.count, 12 - Math.min(12, topeCerca));
  assert.equal(lote.lejos.castShadow, false);
  flota.disponer();
});

test('Alto en el teléfono usa su propio perfil, mejor que Medio y más liviano que el de escritorio', () => {
  const alto = resolverCalidad('alto', false);
  assert.equal(alto.radio, 3);
  assert.equal(alto.pixelRatio, 1.75);
  const movil = resolverCalidad('alto', true);
  const medio = resolverCalidad('medio', true);
  assert.equal(movil.id, 'alto');
  assert.equal(movil.nombre, 'Alto');
  assert.ok(movil.altoMovil && movil.esMovil);
  for (const k of ['pixelRatio', 'anisotropia', 'radioDetalleCeldas', 'distCerca', 'distArboles', 'densidadArboles', 'densidadUrbana', 'maxVehiculos']) {
    assert.ok(movil[k] > medio[k], k);
  }
  assert.ok(escalaTexturas(movil, true) > escalaTexturas(medio, true));
  assert.equal(escalaTexturas(resolverCalidad('alto'), false), 1);
  assert.ok(movil.pixelRatio < alto.pixelRatio && movil.maxVehiculos < alto.maxVehiculos && movil.tamanoMapaSombras < alto.tamanoMapaSombras);
  assert.equal(limiteCacheCeldas({ radio: 3 }), 81);
});

test('la detección de celular no confunde un computador táctil con un teléfono', () => {
  const win = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/130';
  assert.equal(esMovilSegun({ ua: win, tactil: 10, punteroFino: true, conHover: true, ancho: 1280, alto: 720 }), false);
  assert.equal(esMovilSegun({ ua: win, tactil: 10, punteroFino: true, conHover: true, ancho: 700, alto: 600 }), false);
  assert.equal(esMovilSegun({ ua: win, tactil: 10, punteroGrueso: true, punteroFino: true, conHover: true }), false);
  assert.equal(esMovilSegun({ ua: 'Mozilla/5.0 (Linux; Android 13; SM-A546E) Mobile', punteroGrueso: true, tactil: 5, ancho: 390 }), true);
  assert.equal(esMovilSegun({ ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)', punteroGrueso: true, tactil: 5 }), true);
  assert.equal(esMovilSegun({ ua: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', punteroGrueso: true, tactil: 5 }), true);
  assert.equal(esMovilSegun({ ua: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', punteroFino: true, conHover: true }), false);
});
