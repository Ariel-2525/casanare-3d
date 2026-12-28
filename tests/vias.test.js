import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { ANCHO_VIA_3D, NIVELES_URBANOS, construirCelda3D, crearGeometriasFloraYMobiliario, crearMaterialesMundo, crearRelieveCelda } from '../src/motor/mallas.js';
import { NIVELES_CALIDAD } from '../src/motor/calidad.js';
import { IndiceSuperficie } from '../src/motor/superficie.js';

const leer = (ciudad, k) => JSON.parse(gunzipSync(readFileSync(new URL(`../public/datos/${ciudad}/celdas/${k}.json.gz`, import.meta.url))));
const flora = crearGeometriasFloraYMobiliario();

function indice(meshes, d) {
  return new IndiceSuperficie(d.cx * 256 - 32, d.cz * 256 - 32, 320, 8).construir(
    meshes.map((m) => ({ posiciones: m.geometry.attributes.position.array, indices: m.geometry.index?.array }))
  );
}

test('los niveles urbanos suben de la calzada al parque', () => {
  const N = NIVELES_URBANOS;
  assert.ok(N.calzada < N.acera && N.acera < N.intermedio && N.intermedio < N.parque);
});

test('el relieve coincide con la malla del terreno', () => {
  const d = leer('aguazul', '0_0');
  const q = { ...NIVELES_CALIDAD.bajo, etiquetas: false };
  const mats = crearMaterialesMundo(new Proxy({}, { get: () => null }), q);
  const man = JSON.parse(readFileSync(new URL('../public/datos/aguazul/manifest.json', import.meta.url)));
  const c = construirCelda3D(d, man, q, mats, flora);
  const idx = indice([c.terrenoMesh], d);
  const r = crearRelieveCelda(d, 256, 17);
  for (const [x, z] of [[5, 7], [100.3, 41.2], [200, 230], [33, 129]]) {
    assert.ok(Math.abs(idx.consultar(x, z, true) + 0.03 - r(x, z)) < 1e-3);
  }
});

for (const nivel of ['bajo', 'medio', 'alto']) {
  test(`ninguna capa tapa la calzada en calidad ${nivel}`, () => {
    const q = { ...NIVELES_CALIDAD[nivel], etiquetas: false };
    const mats = crearMaterialesMundo(new Proxy({}, { get: () => null }), q);
    const via = new Set([mats.viaLocal, mats.viaPrincipal, mats.viaJunta, mats.viaParche, mats.pasoCebra]);
    const otras = new Set([mats.terreno, mats.manzana, mats.verde, mats.parque, mats.plaza, mats.pastoCancha, mats.viaPeatonal, mats.acera, mats.agua]);
    for (const ciudad of ['aguazul', 'yopal', 'tauramena']) {
      const man = JSON.parse(readFileSync(new URL(`../public/datos/${ciudad}/manifest.json`, import.meta.url)));
      assert.equal(man.ajuste, 1);
      for (const k of ['0_0', '-1_0', '0_-1', '1_1', '-1_-1']) {
        const d = leer(ciudad, k);
        const c = construirCelda3D(d, man, q, mats, flora);
        const iv = indice(c.capas.filter((m) => via.has(m.material)), d);
        const io = indice(c.capas.filter((m) => otras.has(m.material)), d);
        for (const [tipo, , pts] of d.v) {
          if (tipo === 'peatonal') continue;
          const hw = ANCHO_VIA_3D[tipo] / 2;
          for (let i = 0; i < pts.length - 1; i++) {
            const [x0, z0] = pts[i];
            const [x1, z1] = pts[i + 1];
            const L = Math.hypot(x1 - x0, z1 - z0);
            for (let s = 1; s < L; s += 3) {
              for (const o of [-0.7, 0, 0.7]) {
                const ux = (x1 - x0) / L, uz = (z1 - z0) / L;
                const x = x0 + ux * s - uz * hw * o, z = z0 + uz * s + ux * hw * o;
                if (x < d.cx * 256 + 2 || z < d.cz * 256 + 2 || x > d.cx * 256 + 254 || z > d.cz * 256 + 254) continue;
                const y = iv.consultar(x, z, true);
                assert.ok(y > -Infinity, `${ciudad} ${k}: hueco en ${x},${z}`);
                assert.ok(io.consultar(x, z, true) <= y + 0.005, `${ciudad} ${k}: calzada tapada en ${x},${z}`);
              }
            }
          }
        }
      }
    }
  });
}

test('los andenes quedan por encima del relieve', () => {
  const d = leer('aguazul', '-1_-1');
  const q = { ...NIVELES_CALIDAD.medio, etiquetas: false };
  const mats = crearMaterialesMundo(new Proxy({}, { get: () => null }), q);
  const man = JSON.parse(readFileSync(new URL('../public/datos/aguazul/manifest.json', import.meta.url)));
  const c = construirCelda3D(d, man, q, mats, flora);
  const r = crearRelieveCelda(d, 256, 17);
  const g = c.capas.find((m) => m.material === mats.acera).geometry;
  const p = g.attributes.position;
  const n = g.index ? g.index.count : p.count;
  let bajo = 0;
  for (let i = 0; i < n; i += 3) {
    let x = 0, y = 0, z = 0;
    for (let j = 0; j < 3; j++) {
      const k = g.index ? g.index.getX(i + j) : i + j;
      x += p.getX(k) / 3; y += p.getY(k) / 3; z += p.getZ(k) / 3;
    }
    if (y < r(x, z)) bajo++;
  }
  assert.equal(bajo, 0);
});
