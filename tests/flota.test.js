import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { limiteCacheCeldas, resolverCalidad } from '../src/motor/calidad.js';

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
  let geo = null;
  let mats = 0;
  gltf.scene.traverse((o) => {
    if (!o.isMesh) return;
    mats += 1;
    geo = o.geometry;
  });
  const tris = (geo.index ? geo.index.count : geo.attributes.position.count) / 3;
  const mascara = geo.attributes._mascara;
  const pos = geo.attributes.position;
  let zFaro = 0, nFaro = 0, zFreno = 0, nFreno = 0;
  for (let i = 0; i < mascara.count; i++) {
    const m = mascara.getX(i);
    if (m > 1.5 && m < 2.5) { zFaro += pos.getZ(i); nFaro += 1; }
    if (m > 2.5) { zFreno += pos.getZ(i); nFreno += 1; }
  }
  return { tris, mats, zFaro: nFaro ? zFaro / nFaro : null, zFreno: nFreno ? zFreno / nFreno : null };
}

test('la flota cercana queda entre 6k y 10k tris, la moto entre 4k y 8k, y un solo material', async () => {
  for (const archivo of ['flota_sedan.glb', 'flota_pickup.glb', 'flota_coupe.glb', 'flota_furgon.glb']) {
    const r = resumen(await cargar(archivo));
    assert.equal(r.mats, 1, archivo);
    assert.ok(r.tris >= 6000 && r.tris <= 10000, `${archivo} tris ${r.tris}`);
    assert.ok(r.zFaro < 0, `${archivo} faros`);
    assert.ok(r.zFreno > 0, `${archivo} frenos`);
  }
  const moto = resumen(await cargar('flota_moto.glb'));
  assert.equal(moto.mats, 1);
  assert.ok(moto.tris >= 4000 && moto.tris <= 8000, `moto tris ${moto.tris}`);
  assert.ok(moto.zFaro < 0 && moto.zFreno > 0);
  const lejos = resumen(await cargar('flota_pickup_lejano.glb'));
  const cerca = resumen(await cargar('flota_pickup.glb'));
  assert.ok(lejos.tris < cerca.tris);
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
