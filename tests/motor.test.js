import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import * as THREE from 'three';
import { IndiceSuperficie, RejillaEspacial } from '../src/motor/superficie.js';
import { construirSegmentosViales, orientarSegmentos, recortarSegmento } from '../src/motor/redVial.js';
import { agruparCruces, ejeDeAngulo, esCorteDeCelda, contarCortesInternos } from '../src/motor/mallas.js';
import { recomendarCalidad } from '../src/motor/rendimiento.js';
import { intersectaVista } from '../src/motor/minimapa.js';
import { fusionarGeometrias } from '../src/motor/lotes.js';
import { fusionarJerarquia } from '../src/motor/fusion.js';
import { fusionarMallasEsqueleto } from '../src/motor/modelos3d.js';
import { crearProyeccion, puntoEnAnillo } from '../src/motor/proyeccion.js';

const celda = (ciudad, cx, cz) => {
  const d = JSON.parse(gunzipSync(readFileSync(new URL(`../public/datos/${ciudad}/celdas/${cx}_${cz}.json.gz`, import.meta.url))));
  return { cx, cz, vias: d.v, x: d.x };
};

test('el índice de superficie devuelve la capa más alta y respeta el filtro de aceras', () => {
  const quad = (y, x0, x1) => [x0, y, 0, x1, y, 0, x1, y, 10, x0, y, 0, x1, y, 10, x0, y, 10];
  const idx = new IndiceSuperficie(0, 0, 16, 4).construir([
    { posiciones: quad(0, 0, 10) },
    { posiciones: quad(0.3, 0, 6) },
    { posiciones: quad(0.4, 0, 3), soloSuelo: true },
  ]);
  assert.ok(Math.abs(idx.consultar(1, 5, true) - 0.4) < 1e-6);
  assert.ok(Math.abs(idx.consultar(1, 5, false) - 0.3) < 1e-6);
  assert.ok(Math.abs(idx.consultar(5, 5, true) - 0.3) < 1e-6);
  assert.equal(idx.consultar(8, 5, true), 0);
  assert.equal(idx.consultar(1, 5, true, 0.35) > 0.29, true);
  assert.equal(idx.consultar(12, 5, true), -Infinity);
});

test('la rejilla espacial encuentra elementos por posición', () => {
  const r = new RejillaEspacial(16);
  r.insertar('a', -10, -10, 5, 5);
  assert.deepEqual(r.en(-5, -5), ['a']);
  assert.deepEqual(r.en(2, 2), ['a']);
  assert.equal(r.en(40, 40).length, 0);
});

test('las vías recortadas con solape quedan conectadas entre celdas', () => {
  const celdas = [
    { cx: 0, cz: 0, vias: [['residencial', '', [[100, 50], [262, 50]]]] },
    { cx: 1, cz: 0, vias: [['residencial', '', [[250, 50], [400, 50]]]] },
  ];
  const segs = construirSegmentosViales(celdas, 256, () => true);
  assert.equal(segs.length, 2);
  assert.equal(segs[0].nb, segs[1].na);
  assert.equal(segs[0].bx, 256);
});

test('los cruces en T parten el segmento principal', () => {
  const celdas = [{ cx: 0, cz: 0, vias: [
    ['residencial', '', [[10, 100], [200, 100]]],
    ['residencial', '', [[100, 20], [100, 99.7]]],
  ] }];
  const segs = construirSegmentosViales(celdas, 256, () => true);
  assert.equal(segs.length, 3);
  const grados = new Map();
  for (const s of segs) for (const n of [s.na, s.nb]) grados.set(n, (grados.get(n) || 0) + 1);
  assert.ok([...grados.values()].includes(3));
});

test('la red real de Yopal no se corta en los bordes de celda', () => {
  const celdas = [];
  for (let x = -1; x <= 1; x++) for (let z = -1; z <= 1; z++) celdas.push(celda('yopal', x, z));
  const segs = construirSegmentosViales(celdas, 256, (t) => t !== 'peatonal' && t !== 'servicio');
  const grados = new Map();
  const pos = new Map();
  for (const s of segs) {
    grados.set(s.na, (grados.get(s.na) || 0) + 1);
    grados.set(s.nb, (grados.get(s.nb) || 0) + 1);
    pos.set(s.na, [s.ax, s.az]);
    pos.set(s.nb, [s.bx, s.bz]);
  }
  const enBordeInterno = (v) => v === 0 || v === 256;
  let bordes = 0;
  let sueltos = 0;
  for (const [n, g] of grados) {
    const [x, z] = pos.get(n);
    if ((enBordeInterno(x) || enBordeInterno(z)) && x > -250 && x < 500 && z > -250 && z < 500) {
      bordes++;
      if (g === 1) sueltos++;
    }
  }
  assert.ok(bordes > 20);
  assert.ok(sueltos / bordes < 0.05, `${sueltos} de ${bordes} nodos de borde sueltos`);
});

test('orientarSegmentos encadena tramos en el mismo sentido', () => {
  const segs = orientarSegmentos(construirSegmentosViales([{ cx: 0, cz: 0, vias: [
    ['residencial', '', [[10, 10], [50, 10]]],
    ['residencial', '', [[90, 10], [50, 10]]],
  ] }], 256, () => true));
  assert.equal(segs[0].nb, segs[1].na);
});

test('recortarSegmento descarta segmentos exteriores', () => {
  assert.equal(recortarSegmento(-10, -10, -5, -5, 0, 0, 10, 10), null);
  assert.deepEqual(recortarSegmento(-5, 5, 15, 5, 0, 0, 10, 10), [0, 5, 10, 5]);
});

test('agruparCruces reúne las ramas de una intersección', () => {
  const c = celda('tauramena', 0, 0);
  const cruces = agruparCruces(c.x);
  assert.ok(cruces.length > 0 && cruces.length < c.x.length);
  assert.ok(cruces.some((k) => new Set(k.ramas.map((r) => ejeDeAngulo(r[2]))).size === 2));
});

test('se detectan los cortes artificiales de polígonos', () => {
  const corte = { x0: -2, z0: -2, x1: 258, z1: 258, internos: contarCortesInternos([[[10, 10], [50, 10], [50, 40]], [[50, 10], [80, 10], [50, 40]]]) };
  assert.ok(esCorteDeCelda([-2, 0], [-2, 40], corte));
  assert.ok(esCorteDeCelda([50, 10], [50, 40], corte));
  assert.ok(!esCorteDeCelda([10, 10], [50, 40], corte));
});

test('la calidad recomendada depende del dispositivo', () => {
  const base = { esMovil: false, esSoftware: false, maxTextureSize: 16384, memoriaDispositivoGB: 8, nucleos: 8, gpuRenderer: 'Intel Iris Xe' };
  assert.equal(recomendarCalidad(base), 'medio');
  assert.equal(recomendarCalidad({ ...base, esMovil: true }), 'bajo');
  assert.equal(recomendarCalidad({ ...base, esSoftware: true }), 'bajo');
  assert.equal(recomendarCalidad({ ...base, gpuRenderer: 'ANGLE (NVIDIA GeForce RTX 3060)' }), 'alto');
});

test('el minimapa conserva vías largas que cruzan la vista', () => {
  assert.ok(intersectaVista([-2000, -5, 2000, 5], 0, 0, 300));
  assert.ok(!intersectaVista([1000, 1000, 1100, 1100], 0, 0, 300));
});

test('fusionarGeometrias conserva índices y vértices', () => {
  const a = new THREE.PlaneGeometry(1, 1);
  const g = fusionarGeometrias([a, a.clone()]);
  assert.equal(g.attributes.position.count, 8);
  assert.equal(g.index.count, 12);
  assert.equal(Math.max(...g.index.array), 7);
});

test('fusionarJerarquia deja una malla por grupo', () => {
  const raiz = new THREE.Group();
  const hijo = new THREE.Group();
  raiz.add(hijo);
  for (const p of [raiz, raiz, hijo, hijo]) p.add(new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial({ color: 0xff0000 })));
  fusionarJerarquia(raiz, new THREE.MeshBasicMaterial({ vertexColors: true }));
  let n = 0;
  raiz.traverse((o) => o.isMesh && n++);
  assert.equal(n, 2);
});

test('fusionarMallasEsqueleto une piezas que comparten huesos', () => {
  const escena = new THREE.Group();
  const hueso = new THREE.Bone();
  escena.add(hueso);
  for (const nombre of ['Skin', 'Red']) {
    const g = new THREE.BoxGeometry();
    const n = g.attributes.position.count;
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(new Uint16Array(n * 4), 4));
    g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(new Float32Array(n * 4).map((_, i) => (i % 4 === 0 ? 1 : 0)), 4));
    const m = new THREE.SkinnedMesh(g, new THREE.MeshStandardMaterial({ name: nombre }));
    escena.add(m);
    m.bind(new THREE.Skeleton([hueso]), new THREE.Matrix4());
  }
  const ranuras = fusionarMallasEsqueleto(escena);
  assert.deepEqual(ranuras.map((r) => r.nombre), ['skin', 'red']);
  let n = 0;
  escena.traverse((o) => o.isSkinnedMesh && n++);
  assert.equal(n, 1);
});

test('la proyección local es reversible', () => {
  const p = crearProyeccion({ origen: { lat: 5, lon: -72.7 }, proyeccion: { celda: 256 } });
  const l = p.geoALocal(5.01, -72.69);
  const g = p.localAGeo(l.x, l.z);
  assert.ok(Math.abs(g.lat - 5.01) < 1e-9 && Math.abs(g.lon + 72.69) < 1e-9);
  assert.ok(puntoEnAnillo(1, 1, [[0, 0], [2, 0], [2, 2], [0, 2]]));
});
