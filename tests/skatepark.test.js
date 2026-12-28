import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { ANCHO_VIA_3D, construirCelda3D, crearGeometriasFloraYMobiliario, crearMaterialesMundo, crearRelieveCelda } from '../src/motor/mallas.js';
import { resolverCalidad } from '../src/motor/calidad.js';
import { Mundo3D } from '../src/motor/mundo.js';
import { Colisiones, RADIO_AVATAR } from '../src/motor/colisiones.js';
import { IndiceSuperficie, RejillaEspacial } from '../src/motor/superficie.js';
import { crearProyeccion, puntoEnAnillo, puntoMasCercanoEnSegmento } from '../src/motor/proyeccion.js';
import * as THREE from 'three';
import { SKATEPARK, aMundo, dentroDeSkatepark } from '../src/motor/skatepark.js';
import { VIDA_SKATEPARK, VidaSkatepark, estadoDeportista, presupuestoVida } from '../src/motor/vidaSkatepark.js';

const dir = new URL('../public/datos/aguazul/', import.meta.url);
const manifest = JSON.parse(readFileSync(new URL('manifest.json', dir)));
const clave = `${SKATEPARK.cx}_${SKATEPARK.cz}`;
const datos = JSON.parse(gunzipSync(readFileSync(new URL(`celdas/${clave}.json.gz`, dir))));
const geoFlora = crearGeometriasFloraYMobiliario();
const relieve = crearRelieveCelda(datos, 256, 17);

function armar(q0, d = datos) {
  const q = { ...q0, etiquetas: false };
  const materiales = crearMaterialesMundo(new Proxy({}, { get: () => null }), q);
  const celda = construirCelda3D(d, manifest, q, materiales, geoFlora);
  celda.rejillaEdificios = new RejillaEspacial(16);
  for (const ed of celda.edificios) celda.rejillaEdificios.insertar(ed, ed.minX, ed.minZ, ed.maxX, ed.maxZ);
  const mundo = Object.assign(Object.create(Mundo3D.prototype), {
    geoFlora, manifest, materiales, proyeccion: crearProyeccion(manifest), celdas: new Map([[`${d.cx}_${d.cz}`, celda]]), versionCeldas: 1, _cacheCercanas: {},
  });
  mundo.colisiones = new Colisiones(mundo);
  return { mundo, celda, materiales };
}

test('el skate park queda sobre la zona verde, lejos de vías, canchas y edificios', () => {
  const { celda } = armar(resolverCalidad('bajo', true));
  const p = celda.skatepark.geometria.attributes.position.array;
  const verde = datos.a.filter(([t]) => t === 'verde').map((e) => e[1]);
  const canchas = datos.a.filter(([t]) => t === 'cancha').map((e) => e[1]);
  for (let i = 0; i < p.length; i += 9) {
    const x = p[i], z = p[i + 2];
    assert.ok(verde.some((a) => puntoEnAnillo(x, z, a)), `${x},${z}`);
    assert.ok(!canchas.some((a) => puntoEnAnillo(x, z, a)));
  }
  for (const ed of celda.edificios) for (const [x, z] of ed.anillo) assert.ok(!dentroDeSkatepark(x, z, 15));
  for (const [tipo, , pts] of datos.v) {
    for (let i = 0; i < pts.length - 1; i++) {
      for (let t = 0; t <= 1; t += 0.05) {
        const x = pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t, z = pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t;
        assert.ok(!dentroDeSkatepark(x, z, (ANCHO_VIA_3D[tipo] || 6) / 2 + 8));
      }
      assert.ok(puntoMasCercanoEnSegmento(SKATEPARK.x, SKATEPARK.z, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]).dist2 > 40 * 40);
    }
  }
  // Centro de la marca "1" en la captura de referencia.
  assert.ok(dentroDeSkatepark(896.5, -1426.9, -2));
});

for (const [nombre, q] of [['móvil bajo', resolverCalidad('bajo', true)], ['móvil alto', resolverCalidad('alto', true)], ['medio', resolverCalidad('medio')], ['alto', resolverCalidad('alto')]]) {
  test(`el skate park se asienta, despeja su huella y choca en ${nombre}`, () => {
    const { mundo, celda, materiales } = armar(q);
    const sk = celda.skatepark;
    assert.ok(celda.capas.includes(sk.malla));
    assert.equal(sk.malla.material, materiales.skatepark);
    assert.ok((sk.geometria.attributes.position.count + sk.grafiti.attributes.position.count) / 3 < 13000);
    assert.ok(sk.grafiti.attributes.position.count > 600);
    for (const e of ['rampa', 'plataforma', 'escalera', 'baranda', 'bordillo', 'cajon', 'bowl', 'circulo', 'calistenia', 'banca', 'jardinera', 'palmera', 'grafiti', 'muroMural', 'puesto']) assert.ok(sk.elementos[e] > 0, e);

    // El pasto nunca asoma por encima de la losa.
    const pasto = celda.capas.find((m) => m.material === materiales.verde);
    const idxPasto = new IndiceSuperficie(736, -1568, 320, 4).construir([{ posiciones: pasto.geometry.attributes.position.array }]);
    const s = sk.suelo;
    for (let i = 0; i < s.length; i += 9 * 3) {
      const x = (s[i] + s[i + 3] + s[i + 6]) / 3, y = (s[i + 1] + s[i + 4] + s[i + 7]) / 3, z = (s[i + 2] + s[i + 5] + s[i + 8]) / 3;
      assert.ok(y > idxPasto.consultar(x, z) + 0.02 && y > relieve(x, z), `${x},${z}`);
    }
    const suelo = mundo.alturaSuperficie(SKATEPARK.x, SKATEPARK.z, true);
    assert.ok(suelo > idxPasto.consultar(SKATEPARK.x, SKATEPARK.z));

    const propias = new Set(sk.palmas.map((p) => `${p.x.toFixed(1)},${p.z.toFixed(1)}`));
    let pals = 0;
    for (const g of [celda.instancias, celda.instanciasDetalle, celda.instanciasArboles, celda.instanciasLejanas]) {
      for (const inst of g) for (let o = 0; o < inst.matrices.length; o += 16) {
        const x = inst.matrices[o + 12], z = inst.matrices[o + 14];
        if (propias.has(`${x.toFixed(1)},${z.toFixed(1)}`)) { if (inst.geo === geoFlora.troncoPalma) pals++; continue; }
        assert.ok(!dentroDeSkatepark(x, z, 1), `${x},${z}`);
      }
    }
    assert.equal(pals, sk.palmas.length);

    for (const c of sk.choques) {
      const f = mundo.colisiones.ocupa(c.x, c.z, 0.05, c.y);
      assert.ok(f && (f.clave.startsWith('skate_') || f.clave === 'troncoPalma'), c.clave);
    }
    const [ax, az] = aMundo(60, 0);
    assert.ok(!mundo.colisiones.ocupa(ax, az, RADIO_AVATAR)?.clave?.startsWith('skate_'));
  });
}

test('las demás celdas no cargan el skate park', () => {
  const otra = JSON.parse(gunzipSync(readFileSync(new URL('celdas/3_-5.json.gz', dir))));
  assert.equal(armar(resolverCalidad('bajo', true), otra).celda.skatepark, null);
});

test('los deportistas recorren el parque sobre la superficie y sin atravesar obstáculos', () => {
  const { mundo, celda } = armar(resolverCalidad('alto', true));
  const sk = celda.skatepark;
  assert.deepEqual(new Set(sk.recorridos.map((r) => r.tipo)), new Set(['skate', 'scooter', 'bmx', 'patines']));
  for (const r of sk.recorridos) {
    assert.ok(r.saltos.length >= 2);
    for (let d = 0; d < r.largo; d += 0.5) {
      const e = estadoDeportista(r, r.tipo, d);
      assert.ok(Number.isFinite(e.y) && e.y >= e.suelo - 1e-6 && e.y < e.suelo + 2.2);
      const f = mundo.colisiones.ocupa(e.x, e.z, 0.42, e.suelo);
      assert.equal(f?.clave, undefined, `${r.tipo} ${d}`);
      assert.ok(Math.abs(mundo.alturaSuperficie(e.x, e.z, true) - e.suelo) < 0.25);
    }
  }
  assert.equal(sk.puestos.length, 4);
  for (const p of sk.puestos) assert.ok(!mundo.colisiones.ocupa(p.x, p.z, 0.2, p.y));
});

test('la vida del parque respeta la calidad y solo existe cerca del jugador', () => {
  const { mundo } = armar(resolverCalidad('bajo', true));
  for (const q of Object.values(VIDA_SKATEPARK)) assert.ok(q.deportistas >= 4 && q.vendedores >= 2 && q.vendedores <= 4);
  assert.ok(VIDA_SKATEPARK.bajo.deportistas < VIDA_SKATEPARK.altoMovil.deportistas && VIDA_SKATEPARK.altoMovil.deportistas < VIDA_SKATEPARK.alto.deportistas);
  const plantilla = { scene: new THREE.Group(), escalaBase: 1, offsetY: 0, rotY: 0, animations: [] };
  const vida = new VidaSkatepark(new THREE.Group(), mundo, resolverCalidad('bajo', true), new Map([['hombre_casual', plantilla]]));
  vida.actualizar(0.016, 0, 0);
  assert.equal(vida.personas.length, 0);
  vida.actualizar(0.016, SKATEPARK.x, SKATEPARK.z);
  const pr = presupuestoVida(vida.calidad);
  assert.equal(vida.personas.length, pr.deportistas + pr.vendedores);
  assert.deepEqual(new Set(vida.personas.map((p) => p.tipo)), new Set(['skate', 'scooter', 'patines', 'bmx', 'vendedor']));
  const x0 = vida.personas[0].raiz.position.x;
  vida.actualizar(0.1, SKATEPARK.x, SKATEPARK.z);
  assert.notEqual(vida.personas[0].raiz.position.x, x0);
  vida.actualizar(0.016, 0, 0);
  assert.equal(vida.personas.length, 0);
});
