import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import {
  completarNombreOsm,
  detectarCrucesNomenclatura,
  esNombreNomenclatura,
  indexarViasNomenclatura,
  inventariarNomenclatura,
  indexarCalzadas,
  contarSenalesSobreCalzada,
  senalEnEdificio,
  anillosEdificio,
  palaLegible,
  fusionarPalasEnMundo,
} from '../src/motor/nomenclatura.js';

function cargarCiudad(cid) {
  const dir = new URL(`../public/datos/${cid}/celdas/`, import.meta.url);
  const celdas = [];
  for (const nombre of readdirSync(dir)) {
    if (!nombre.endsWith('.json.gz')) continue;
    const d = JSON.parse(gunzipSync(readFileSync(new URL(nombre, dir))));
    celdas.push({ vias: d.v || [] });
  }
  const osm = JSON.parse(readFileSync(new URL(`../public/datos/${cid}/nombres-osm.json`, import.meta.url)));
  return { celdas, osm: (osm.vias || []).map((v) => [v[0], v[1], v[2]]) };
}

test('solo acepta nombres reales de nomenclatura colombiana', () => {
  assert.equal(esNombreNomenclatura('Calle 11'), true);
  assert.equal(esNombreNomenclatura('Carrera 12'), true);
  assert.equal(esNombreNomenclatura('Avenida Calle 40'), true);
  assert.equal(esNombreNomenclatura('Diagonal 8'), true);
  assert.equal(esNombreNomenclatura('Transversal 21'), true);
  assert.equal(esNombreNomenclatura(''), false);
  assert.equal(esNombreNomenclatura('sin nombre'), false);
});

test('completa un tramo vacío con OSM y no inventa nombres', () => {
  const osm = [['Calle 11', 'residential', [[0, 0], [40, 0]]]];
  const fill = completarNombreOsm('residencial', [[2, 1], [30, 1.2]], osm);
  assert.equal(fill.nombre, 'Calle 11');
  assert.equal(fill.fuente, 'osm');
  const vacio = completarNombreOsm('residencial', [[200, 200], [240, 200]], osm);
  assert.equal(vacio.nombre, '');
});

test('la placa se lee igual por el frente y por el reverso', () => {
  const g = palaLegible(1.78, 0.38, { u0: 0, v0: 0, u1: 1, v1: 1 });
  const pos = g.attributes.position;
  const uv = g.attributes.uv;
  const nor = g.attributes.normal;
  assert.equal(pos.count, 8);
  let frente = 0, reverso = 0;
  for (let i = 0; i < pos.count; i++) {
    if (nor.getZ(i) > 0.5) frente++;
    if (nor.getZ(i) < -0.5) reverso++;
  }
  assert.equal(frente, 4);
  assert.equal(reverso, 4);
  const izquierdaFrente = [];
  const izquierdaReverso = [];
  for (let i = 0; i < 4; i++) if (pos.getX(i) < 0) izquierdaFrente.push(uv.getX(i));
  for (let i = 4; i < 8; i++) if (pos.getX(i) > 0) izquierdaReverso.push(uv.getX(i));
  assert.ok(izquierdaFrente.every((u) => u < 0.5));
  assert.ok(izquierdaReverso.every((u) => u < 0.5));
  g.dispose();
});

test('las palas fusionadas conservan frente, reverso y UV de cada placa', () => {
  const atlas = {
    mapa: new Map([
      ['Calle 11', { u0: 0, v0: 0, u1: 0.5, v1: 0.5 }],
      ['Carrera 11', { u0: 0.5, v0: 0.5, u1: 1, v1: 1 }],
    ]),
  };
  const g = fusionarPalasEnMundo(
    [{ x: 10, z: 20, rot: 0.3, nombreA: 'Calle 11', nombreB: 'Carrera 11' }],
    [1.5],
    atlas
  );
  assert.equal(g.attributes.position.count, 16);
  assert.equal(g.attributes.uv.count, 16);
  assert.ok(g.index.count >= 24);
  const n = g.attributes.normal;
  let opuestos = 0;
  for (let i = 0; i < 4; i++) {
    const ax = n.getX(i), ay = n.getY(i), az = n.getZ(i);
    const bx = n.getX(i + 4), by = n.getY(i + 4), bz = n.getZ(i + 4);
    if (ax * bx + ay * by + az * bz < -0.5) opuestos++;
  }
  assert.ok(opuestos >= 3);
  g.dispose();
});

test('un cruce de Calle 11 y Carrera 11 produce una señal con ambos nombres', () => {
  const vias = indexarViasNomenclatura([
    { vias: [['residencial', 'Calle 11', [[0, 10], [40, 10]]], ['residencial', 'Carrera 11', [[20, -10], [20, 30]]]] },
  ]);
  const cruces = detectarCrucesNomenclatura(vias);
  assert.equal(cruces.length, 1);
  const nombres = cruces[0].vias.map((v) => v.nombre).sort();
  assert.deepEqual(nombres, ['Calle 11', 'Carrera 11']);
});

for (const cid of ['tauramena', 'aguazul', 'yopal']) {
  test(`inventario de nomenclatura en ${cid} usa cartografía y OSM`, () => {
    const { celdas, osm } = cargarCiudad(cid);
    const inv = inventariarNomenclatura(celdas, osm);
    assert.ok(inv.senales.length > 20, `${cid} tiene ${inv.senales.length} señales`);
    for (const s of inv.senales) {
      assert.ok(s.nombreA && s.nombreB);
      assert.notEqual(s.nombreA, s.nombreB);
      assert.ok(esNombreNomenclatura(s.nombreA) || esNombreNomenclatura(s.nombreB));
    }
    const calzadas = indexarCalzadas(celdas);
    const sobre = contarSenalesSobreCalzada(inv.senales, calzadas);
    assert.equal(sobre, 0, `${cid} tiene ${sobre} señales sobre la calzada`);
    assert.equal(inv.sobreCalzada, 0);
    const anillos = anillosEdificio(celdas);
    let enEdificio = 0;
    for (const s of inv.senales) if (senalEnEdificio(s.x, s.z, anillos)) enEdificio++;
    assert.equal(enEdificio, 0, `${cid} tiene ${enEdificio} señales dentro de edificios`);
    console.log(cid, 'senales', inv.senales.length, inv.fuentes, 'sobreCalzada', sobre);
  });
}
