import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { limiteCacheCeldas, resolverCalidad } from '../src/motor/calidad.js';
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

test('el presupuesto de la flota crece con la calidad y se recorta en el teléfono', () => {
  const bajo = presupuestoFlota(resolverCalidad('bajo', false));
  const medio = presupuestoFlota(resolverCalidad('medio', false));
  const alto = presupuestoFlota(resolverCalidad('alto', false));
  const movil = presupuestoFlota(resolverCalidad('alto', true));
  assert.ok(bajo.maxCerca < medio.maxCerca && medio.maxCerca < alto.maxCerca);
  assert.ok(movil.maxCerca <= bajo.maxCerca && movil.lejos < medio.lejos && movil.carga < medio.carga);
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
  assert.equal(lote.cerca.count, flota.presupuesto.maxCerca);
  assert.equal(lote.lejos.count, 12 - flota.presupuesto.maxCerca);
  assert.equal(lote.lejos.castShadow, false);
  flota.disponer();
});

test('Alto usa radio 3 y en el teléfono queda limitado', () => {
  assert.equal(resolverCalidad('alto', false).radio, 3);
  const movil = resolverCalidad('alto', true);
  assert.equal(movil.id, 'medio');
  assert.equal(movil.radio, 3);
  assert.equal(movil.limitadaDesde, 'alto');
  assert.ok(movil.maxVehiculos < resolverCalidad('alto', false).maxVehiculos);
  assert.equal(limiteCacheCeldas({ radio: 3 }), 81);
});
