import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { ANCHO_VIA_3D, NIVELES_URBANOS, construirCelda3D, crearGeometriasFloraYMobiliario, crearMaterialesMundo, crearRelieveCelda } from '../src/motor/mallas.js';
import { sentidoUnicoIntercambiador } from '../src/motor/intercambiador.js';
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

test('los cruces y empalmes en pendiente de 4_-6 no generan escalones invisibles', () => {
  const d = leer('aguazul', '4_-6');
  const q = { ...NIVELES_CALIDAD.alto, etiquetas: false };
  const mats = crearMaterialesMundo(new Proxy({}, { get: () => null }), q);
  const man = JSON.parse(readFileSync(new URL('../public/datos/aguazul/manifest.json', import.meta.url)));
  const c = construirCelda3D(d, man, q, mats, flora);
  const viaSet = new Set([mats.viaLocal, mats.viaPrincipal, mats.viaUnidireccional, mats.viaJunta, mats.viaParche, mats.pasoCebra]);
  const iv = indice(c.capas.filter((m) => viaSet.has(m.material)), d);
  const rutas = [
    [[1067.3, -1412.7], [1081.9, -1450.7]],
    [[1076.8, -1413.9], [1081.9, -1450.7]],
    [[1076.8, -1413.9], [1084.0, -1431.6]],
    [[1067.3, -1412.7], [1076.8, -1413.9]],
  ];
  for (const [a, b] of rutas) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    let prev = null;
    for (let s = 0; s <= L; s += 1) {
      const f = s / L;
      const y = iv.consultar(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, true);
      assert.ok(y > -Infinity);
      if (prev !== null) assert.ok(Math.abs(y - prev) < 0.12, `salto vertical ${Math.abs(y - prev)} en s=${s}`);
      prev = y;
    }
  }
});

test('las calzadas del intercambiador en 4_-6 respetan su sentido único y su demarcación', () => {
  // Calzada occidental baja al sur (+Z)
  assert.equal(sentidoUnicoIntercambiador('aguazul', 1067.3, -1412.7, 1051.9, -1274), 1);
  assert.equal(sentidoUnicoIntercambiador('aguazul', 1081.3, -1542, 1067.3, -1412.7), 1);
  assert.equal(sentidoUnicoIntercambiador('aguazul', 1081.9, -1450.7, 1067.3, -1412.7), 1);
  // Calzada oriental sube al norte (-Z)
  assert.equal(sentidoUnicoIntercambiador('aguazul', 1058.8, -1274, 1076.8, -1413.9), 1);
  assert.equal(sentidoUnicoIntercambiador('aguazul', 1076.8, -1413.9, 1084.0, -1431.6), 1);
  assert.equal(sentidoUnicoIntercambiador('aguazul', 1076.8, -1413.9, 1081.9, -1450.7), 1);
  // Tramo invertido se detecta como -1 y el puente EJE sigue bidireccional (0)
  assert.equal(sentidoUnicoIntercambiador('aguazul', 1076.8, -1413.9, 1058.8, -1274), -1);
  assert.equal(sentidoUnicoIntercambiador('aguazul', 1081.9, -1450.7, 1110.8, -1542), 0);

  const d = leer('aguazul', '4_-6');
  const q = { ...NIVELES_CALIDAD.alto, etiquetas: false };
  const mats = crearMaterialesMundo(new Proxy({}, { get: () => null }), q);
  const man = JSON.parse(readFileSync(new URL('../public/datos/aguazul/manifest.json', import.meta.url)));
  const c = construirCelda3D(d, man, q, mats, flora);
  assert.ok(c.capas.some((m) => m.material === mats.viaUnidireccional));
});
