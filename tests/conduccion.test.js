import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { avanzarVehiculo, frenteVehiculo, yawTrasGiro } from '../src/motor/conduccion.js';
import { CATALOGO_VEHICULOS } from '../src/motor/modelos3d.js';
import { crearGeometriaVehiculoProcedural } from '../src/motor/trafico.js';

globalThis.self = globalThis;
if (typeof globalThis.document === 'undefined') {
  globalThis.document = {
    createElementNS: () => ({ style: {}, getContext: () => null }),
    createElement: () => ({ style: {}, getContext: () => null }),
  };
}

const loader = new GLTFLoader();
loader.setMeshoptDecoder(MeshoptDecoder);

async function cargarGlb(archivo) {
  const buf = readFileSync(new URL(`../public/modelos/${archivo}`, import.meta.url));
  const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  return await new Promise((resolve, reject) => loader.parse(ab, '', resolve, reject));
}

function centroMaterial(escena, nombres) {
  const buscados = new Set(nombres.map((n) => n.toLowerCase()));
  const acc = new THREE.Vector3();
  let n = 0;
  escena.traverse((o) => {
    if (!o.isMesh) return;
    const mat = Array.isArray(o.material) ? o.material[0] : o.material;
    const nom = (mat?.name || '').toLowerCase();
    if (!buscados.has(nom) && !buscados.has((o.name || '').toLowerCase())) return;
    const caja = new THREE.Box3().setFromObject(o);
    const c = new THREE.Vector3();
    caja.getCenter(c);
    acc.add(c);
    n += 1;
  });
  assert.ok(n > 0, `sin mallas para ${nombres.join(', ')}`);
  return acc.multiplyScalar(1 / n);
}

function centroLuces(geo, predicado) {
  const pos = geo.attributes.position;
  const col = geo.attributes.color;
  let z = 0;
  let n = 0;
  for (let i = 0; i < pos.count; i++) {
    if (!predicado(col.getX(i), col.getY(i), col.getZ(i))) continue;
    z += pos.getZ(i);
    n += 1;
  }
  assert.ok(n > 0, 'la geometría de luces no tiene el color esperado');
  return z / n;
}

test('acelerar avanza hacia el frente y reversa retrocede', () => {
  for (const yaw of [0, 0.7, -1.2, Math.PI / 2, Math.PI]) {
    const frente = frenteVehiculo(yaw);
    const adelante = avanzarVehiculo(4, -3, yaw, 12, 0.25);
    const atras = avanzarVehiculo(4, -3, yaw, -6, 0.25);
    const dxA = adelante.x - 4;
    const dzA = adelante.z + 3;
    const dxR = atras.x - 4;
    const dzR = atras.z + 3;
    assert.ok(dxA * frente.x + dzA * frente.z > 0, `adelante yaw ${yaw}`);
    assert.ok(dxR * frente.x + dzR * frente.z < 0, `reversa yaw ${yaw}`);
  }
  const norte = avanzarVehiculo(0, 0, 0, 10, 0.4);
  assert.ok(norte.z < 0, 'yaw 0 avanza al norte (-Z), donde están los faros');
  const reversa = avanzarVehiculo(0, 0, 0, -8, 0.4);
  assert.ok(reversa.z > 0, 'la reversa sale hacia +Z');
});

test('el timón a la derecha y a la izquierda gira hacia el lado pedido', () => {
  const derecha = yawTrasGiro(0, 1, 1.85, 0.2);
  const izquierda = yawTrasGiro(0, -1, 1.85, 0.2);
  assert.ok(frenteVehiculo(derecha).x > 0, 'derecha lleva el morro hacia +X');
  assert.ok(frenteVehiculo(izquierda).x < 0, 'izquierda lleva el morro hacia -X');
});

test('la camioneta y el deportivo dejan faros en -Z y la cola en +Z', async () => {
  const camioneta = await cargarGlb('auto_camioneta.glb');
  camioneta.scene.rotation.y = CATALOGO_VEHICULOS.auto_camioneta.rotY;
  camioneta.scene.updateMatrixWorld(true);
  const colaRoja = centroMaterial(camioneta.scene, ['mat68', 'mat71']);
  const frenteAmbar = centroMaterial(camioneta.scene, ['glass3', '9___default']);
  assert.ok(frenteAmbar.z < 0, `frente de la camioneta en z=${frenteAmbar.z}`);
  assert.ok(colaRoja.z > 0, `cola de la camioneta en z=${colaRoja.z}`);
  assert.ok(frenteAmbar.z < colaRoja.z);

  const deportivo = await cargarGlb('auto_deportivo.glb');
  deportivo.scene.rotation.y = CATALOGO_VEHICULOS.auto_deportivo.rotY;
  deportivo.scene.updateMatrixWorld(true);
  const faroDel = centroMaterial(deportivo.scene, ['lampudepan_lampu_0']);
  const defensaTras = centroMaterial(deportivo.scene, ['rear_bumper_car_paint_0']);
  assert.ok(faroDel.z < 0, `faro del deportivo en z=${faroDel.z}`);
  assert.ok(defensaTras.z > 0, `defensa trasera en z=${defensaTras.z}`);
});

test('sedán, camioneta procedural, deportivo, moto y furgón tienen faros en -Z', () => {
  for (const perfil of ['auto', 'camioneta', 'deportivo', 'moto', 'furgon', 'bus']) {
    const geo = crearGeometriaVehiculoProcedural(perfil);
    const zFaros = centroLuces(geo.luces, (r, g, b) => r > 0.75 && g > 0.75 && b > 0.7);
    const zFreno = centroLuces(geo.luces, (r, g, b) => r > 0.7 && g < 0.35 && b < 0.35);
    assert.ok(zFaros < 0, `${perfil}: faros en z=${zFaros}`);
    assert.ok(zFreno > 0, `${perfil}: freno en z=${zFreno}`);
    geo.carroceria.dispose();
    geo.detalle.dispose();
    geo.luces.dispose();
  }
});
