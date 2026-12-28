import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Mundo3D } from '../src/motor/mundo.js';
import { obtenerCalidad } from '../src/motor/calidad.js';

const manifest = (id) => ({
  id,
  origen: { lat: 5, lon: -72 },
  proyeccion: { celda: 256, muestrasTerreno: 17 },
  limites: { minX: -512, maxX: 512, minZ: -512, maxZ: 512, minCx: -2, maxCx: 1, minCz: -2, maxCz: 1 },
});

test('cambiar de municipio ignora las cargas pendientes del anterior', async () => {
  const original = globalThis.fetch;
  const pendientes = [];
  globalThis.fetch = (url, { signal } = {}) =>
    new Promise((resolve, reject) => {
      pendientes.push({ url, resolve });
      signal?.addEventListener('abort', () => reject(Object.assign(new Error('abort'), { name: 'AbortError' })));
    });
  try {
    const mundo = new Mundo3D(new THREE.Scene(), {}, obtenerCalidad('bajo'));
    mundo.configurarMunicipio(manifest('a'));
    mundo.actualizarCentro(0, 0, true);
    assert.equal(mundo.enCarga, mundo.maxConcurrentes);
    mundo.configurarMunicipio(manifest('b'));
    mundo.actualizarCentro(0, 0, true);
    await new Promise((r) => setTimeout(r, 10));
    assert.equal(mundo.enCarga, mundo.maxConcurrentes);
    assert.equal(mundo.pendientes.size, mundo.maxConcurrentes);
    mundo.disponer();
  } finally {
    globalThis.fetch = original;
  }
});
