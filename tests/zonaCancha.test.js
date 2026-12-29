import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { construirCelda3D, crearGeometriasFloraYMobiliario, crearMaterialesMundo } from '../src/motor/mallas.js';
import { resolverCalidad } from '../src/motor/calidad.js';
import { Mundo3D } from '../src/motor/mundo.js';
import { Colisiones, RADIO_AVATAR } from '../src/motor/colisiones.js';
import { RejillaEspacial } from '../src/motor/superficie.js';
import { crearProyeccion, puntoEnAnillo } from '../src/motor/proyeccion.js';
import { dentroDeSkatepark } from '../src/motor/skatepark.js';
import { ZONA_CANCHA, obtenerZonaCancha } from '../src/motor/zonaCancha.js';

const dir = new URL('../public/datos/aguazul/', import.meta.url);
const manifest = JSON.parse(readFileSync(new URL('manifest.json', dir)));
const geoFlora = crearGeometriasFloraYMobiliario();
const datosDe = (k) => JSON.parse(gunzipSync(readFileSync(new URL(`celdas/${k}.json.gz`, dir))));
const centro = (a) => [a.reduce((s, p) => s + p[0], 0) / a.length, a.reduce((s, p) => s + p[1], 0) / a.length];
const CLAVES = ['3_-6', '4_-6', '3_-5', '4_-7', '4_-5'];

function armar(q0, claves = CLAVES) {
  const q = { ...q0, etiquetas: false };
  const materiales = crearMaterialesMundo(new Proxy({}, { get: () => null }), q);
  const celdas = new Map();
  for (const k of claves) {
    const celda = construirCelda3D(datosDe(k), manifest, q, materiales, geoFlora);
    celda.rejillaEdificios = new RejillaEspacial(16);
    celda.rejillaSemaforos = new RejillaEspacial(32);
    for (const ed of celda.edificios) celda.rejillaEdificios.insertar(ed, ed.minX, ed.minZ, ed.maxX, ed.maxZ);
    celdas.set(k, celda);
  }
  const mundo = Object.assign(Object.create(Mundo3D.prototype), {
    geoFlora, manifest, materiales, proyeccion: crearProyeccion(manifest), celdas, versionCeldas: 1, _cacheCercanas: {},
  });
  mundo.colisiones = new Colisiones(mundo);
  return { mundo, materiales, celdas };
}

const instancias = (celda) => [celda.instancias, celda.instanciasDetalle, celda.instanciasArboles, celda.instanciasLejanas].flatMap((l) => l || [])
  .filter((o) => o.geo.type === 'IcosahedronGeometry' || o.geo.attributes.position.count === 1200 || o.geo.type === 'CylinderGeometry').flatMap((o) => Array.from({ length: o.matrices.length / 16 }, (_, i) => [o.matrices[i * 16 + 12], o.matrices[i * 16 + 14]]));

for (const [nombre, q] of [['bajo', resolverCalidad('bajo', true)], ['alto móvil', resolverCalidad('alto', true)], ['alto', resolverCalidad('alto')]]) {
  test(`la zona de la cancha queda ajustada en calidad ${nombre}`, () => {
    const { mundo, celdas } = armar(q);
    // Dieciséis viviendas del intercambiador y dos edificaciones frente a la cancha.
    let total = 0;
    for (const k of ['4_-7', '4_-6']) {
      assert.equal(celdas.get(k).edificios.length, 0, k);
      total += datosDe(k).e.length;
    }
    assert.equal(total, 16);
    const c36 = celdas.get('3_-6');
    assert.equal(datosDe('3_-6').e.length - c36.edificios.length, 2);
    assert.ok(c36.edificios.some((e) => Math.hypot(...centro(e.anillo).map((v, i) => v - [991.0, -1358.3][i])) < 4));
    assert.ok(c36.edificios.some((e) => Math.hypot(...centro(e.anillo).map((v, i) => v - [984.9, -1312.6][i])) < 4));
    assert.ok(!c36.edificios.some((e) => Math.hypot(...centro(e.anillo).map((v, i) => v - [958.9, -1438.9][i])) < 4));
    assert.ok(!c36.edificios.some((e) => Math.hypot(...centro(e.anillo).map((v, i) => v - [939.8, -1387.2][i])) < 4));
    // Sin árboles dentro de la cancha sintética.
    const pista = [[984.5, -1447.5], [1004.5, -1413.5]];
    for (const celda of celdas.values()) for (const [x, z] of instancias(celda)) {
      assert.ok(!(x > pista[0][0] - 1 && x < pista[1][0] + 1 && z > pista[0][1] - 1 && z < pista[1][1] + 1), `${x},${z}`);
    }
    // Cerramiento y graderías visibles, fuera del skate park.
    const zona = c36.zonaCancha;
    assert.equal(zona.mallas.length, 3);
    for (const m of zona.mallas) assert.ok(c36.capas.includes(m));
    const z = obtenerZonaCancha((x, zz) => mundo.alturaTerreno(x, zz));
    assert.ok(z.largoMalla > 330 && z.largoMalla < 370);
    const p = z.postes.attributes.position.array;
    for (let i = 0; i < p.length; i += 3) assert.ok(!dentroDeSkatepark(p[i], p[i + 2], 0.5));
    const gpos = z.gradas.attributes.position.array;
    for (let i = 0; i < gpos.length; i += 3) assert.ok(!dentroDeSkatepark(gpos[i], gpos[i + 2], 0.4));
    // El cerramiento rodea la cancha a distancia y deja un acceso.
    const R = ZONA_CANCHA.recinto;
    for (const q of z.choques.filter((c) => c.clave === 'malla')) {
      assert.ok(!puntoEnAnillo(q.x, q.z, [[984.5, -1447.5], [1004.5, -1447.5], [1004.5, -1413.5], [984.5, -1413.5]]));
      let d = Infinity;
      for (let i = 0; i < R.length; i++) {
        const a = R[i], b = R[(i + 1) % R.length];
        const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((q.x - a[0]) * dx + (q.z - a[1]) * dz) / (dx * dx + dz * dz)));
        d = Math.min(d, Math.hypot(q.x - a[0] - dx * t, q.z - a[1] - dz * t));
      }
      assert.ok(d < 0.3);
    }
    const [ax, az] = z.acceso;
    assert.equal(mundo.colisiones.ocupa(ax, az, RADIO_AVATAR, mundo.alturaSuperficie(ax, az, true)), null);
    // La malla detiene al peatón.
    const m = z.choques.find((c) => c.clave === 'malla' && c.x < 965);
    const nx = Math.cos(m.yaw), nz = -Math.sin(m.yaw);
    const out = { x: 0, z: 0 };
    mundo.colisiones.mover(m.x + nz * 1.5, m.z - nx * 1.5, m.x - nz * 1.5, m.z + nx * 1.5, RADIO_AVATAR, m.y + 0.2, false, out);
    assert.ok(Math.hypot(out.x - m.x, out.z - m.z) < 1.2);
    // Graderías con colisión, UPTC BI intacto y sin rastro del edificio oeste ni de la casita.
    assert.ok(mundo.colisiones.ocupa(961.2, -1438.6, RADIO_AVATAR, mundo.alturaTerreno(961.2, -1438.6) + 0.8));
    assert.ok(mundo.colisiones.ocupa(941.6, -1387.0, RADIO_AVATAR, mundo.alturaTerreno(941.6, -1387.0) + 0.6));
    assert.ok(mundo.colisiones.ocupa(991.0, -1358.3, RADIO_AVATAR, mundo.alturaTerreno(991.0, -1358.3) + 1.0));
    assert.ok(!mundo.puntoDentroDeEdificio || !mundo.puntoDentroDeEdificio(958.9, -1438.9, 0.5));
  });
}

test('los taludes del intercambiador ya no chocan con muros por las viviendas retiradas', async () => {
  const { obtenerIntercambiador } = await import('../src/motor/intercambiador.js');
  const I = obtenerIntercambiador();
  const { mundo } = armar(resolverCalidad('alto', true), ['4_-7', '4_-6', '3_-7']);
  for (const [x, z] of [[1125, -1541], [1126, -1562], [1126, -1575], [1180, -1556]]) {
    assert.equal(mundo.colisiones.ocupa(x, z, RADIO_AVATAR, mundo.alturaTerreno(x, z) + 0.3), null, `${x},${z}`);
  }
  assert.ok(I.triangulos < 14000);
});
