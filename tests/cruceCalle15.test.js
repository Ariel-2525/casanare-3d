import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { construirCelda3D, crearGeometriasFloraYMobiliario, crearMaterialesMundo } from '../src/motor/mallas.js';
import { resolverCalidad } from '../src/motor/calidad.js';
import { Mundo3D } from '../src/motor/mundo.js';
import { Colisiones, RADIO_AVATAR } from '../src/motor/colisiones.js';
import { crearProyeccion, puntoEnAnillo } from '../src/motor/proyeccion.js';
import {
  CANCHA_CUBIERTA,
  CANCHA_FUTBOL,
  CERCA_COLEGIO,
  CRUCE_CALLE15,
  ENTRADA_COLEGIO,
  ESQUINAS,
  construirCruceCalle15,
  edificioEnCruce,
  nombreEtiqueta,
  ocupaCruce,
} from '../src/motor/cruceCalle15.js';
import { SistemaSitios } from '../src/motor/sitios.js';
import * as THREE from 'three';

const dir = new URL('../public/datos/aguazul/', import.meta.url);
const manifest = JSON.parse(readFileSync(new URL('manifest.json', dir)));
const datos = JSON.parse(gunzipSync(readFileSync(new URL('celdas/1_-2.json.gz', dir))));

const MANZANA = {
  occidente: datos.m[1],
  sur: datos.m[3],
  norte: datos.m[8],
  oriente: datos.m[15],
};

function distVia(px, pz) {
  let best = Infinity;
  for (const via of datos.v) {
    const pts = via[2];
    for (let i = 0; i < pts.length - 1; i++) {
      const ax = pts[i][0], az = pts[i][1], bx = pts[i + 1][0], bz = pts[i + 1][1];
      const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
      const t = l2 > 0 ? Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l2)) : 0;
      best = Math.min(best, Math.hypot(px - (ax + t * dx), pz - (az + t * dz)));
    }
  }
  return best;
}

test('cada edificio del cruce queda en su esquina y dentro de la manzana', () => {
  assert.equal(ESQUINAS.oriente.id, 'institucional');
  assert.equal(ESQUINAS.sur.id, 'drogueria');
  assert.equal(ESQUINAS.norte.id, 'bodega');
  assert.equal(ESQUINAS.occidente.id, 'casa');
  assert.equal(puntoEnAnillo(ESQUINAS.oriente.x, ESQUINAS.oriente.z, MANZANA.oriente), true);
  assert.equal(puntoEnAnillo(ESQUINAS.sur.x, ESQUINAS.sur.z, MANZANA.sur), true);
  assert.equal(puntoEnAnillo(ESQUINAS.norte.x, ESQUINAS.norte.z, MANZANA.norte), true);
  assert.equal(puntoEnAnillo(ESQUINAS.occidente.x, ESQUINAS.occidente.z, MANZANA.occidente), true);
  for (const esquina of Object.values(ESQUINAS)) {
    assert.ok(distVia(esquina.x, esquina.z) > 7, `${esquina.id} invade la vía`);
    assert.equal(puntoEnAnillo(esquina.x, esquina.z, CANCHA_CUBIERTA), false);
  }
});

test('el cruce retira los volúmenes genéricos de las esquinas y corrige la cancha', () => {
  let retirados = 0;
  for (const [, anillo] of datos.e) {
    if (edificioEnCruce(anillo)) retirados++;
  }
  assert.ok(retirados >= 6, `retirados ${retirados}`);
  assert.equal(nombreEtiqueta('Cancha Cuerta'), 'Cancha Cubierta');
  assert.equal(datos.n.some((n) => n[0] === 'Cancha Cuerta'), true);
  const q = { ...resolverCalidad('alto', true), etiquetas: false };
  const mats = crearMaterialesMundo(new Proxy({}, { get: () => null }), q);
  const celda = construirCelda3D(datos, manifest, q, mats, crearGeometriasFloraYMobiliario());
  for (const ed of celda.edificios) {
    assert.equal(edificioEnCruce([[ed.centroX, ed.centroZ], [ed.centroX, ed.centroZ], [ed.centroX, ed.centroZ]]), false);
  }
});

test('la malla, la cubierta y las colisiones cierran el colegio sin cruzar la vía', () => {
  const modelo = construirCruceCalle15(() => 0);
  assert.equal(modelo.piezas.institucional, 1);
  assert.equal(modelo.piezas.bodega, 1);
  assert.equal(modelo.piezas.drogueria, 1);
  assert.equal(modelo.piezas.casa, 1);
  assert.equal(modelo.piezas.semaforo, 4);
  assert.ok(modelo.piezas.columna >= 8);
  assert.ok(modelo.piezas.posteMalla >= 20);
  assert.ok(modelo.geometriaMalla);
  assert.ok(modelo.triangulos < 22000, `${modelo.triangulos}`);
  assert.ok(modelo.geometriaMalla.attributes.position.count > 1200);
  assert.ok(modelo.cercaInstancias?.count > 600, `${modelo.cercaInstancias?.count}`);
  assert.ok(modelo.piezas.poste >= 6);
  assert.ok(modelo.piezas.arbol >= 6);
  assert.equal(modelo.piezas.entrada, 1);
  assert.equal(modelo.piezas.canchaFutbol, 1);
  assert.ok(modelo.geometriaLetrero);
  assert.equal(ocupaCruce(454.2, -635.0), true);
  assert.ok(Math.hypot(ENTRADA_COLEGIO.x - 334, ENTRADA_COLEGIO.z + 452) < 8);
  const viasColegio = [];
  for (const clave of ['1_-2', '1_-3', '2_-3', '0_-3']) {
    const celdaVia = JSON.parse(gunzipSync(readFileSync(new URL(`celdas/${clave}.json.gz`, dir))));
    viasColegio.push(...celdaVia.v);
  }
  const distViaColegio = (px, pz) => {
    let best = Infinity;
    for (const via of viasColegio) {
      const pts = via[2];
      for (let i = 0; i < pts.length - 1; i++) {
        const ax = pts[i][0], az = pts[i][1], bx = pts[i + 1][0], bz = pts[i + 1][1];
        const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
        const t = l2 > 0 ? Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l2)) : 0;
        best = Math.min(best, Math.hypot(px - (ax + t * dx), pz - (az + t * dz)));
      }
    }
    return best;
  };
  for (let i = 0; i < CERCA_COLEGIO.length; i++) {
    const a = CERCA_COLEGIO[i], b = CERCA_COLEGIO[(i + 1) % CERCA_COLEGIO.length];
    for (const t of [0, 0.5, 1]) {
      const x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t;
      assert.ok(distViaColegio(x, z) > 7.4, `la malla invade la vía o el andén en ${x.toFixed(1)},${z.toFixed(1)}`);
    }
  }
  for (const p of CANCHA_FUTBOL) {
    assert.equal(puntoEnAnillo(p[0], p[1], CERCA_COLEGIO), true);
  }
  for (const p of CANCHA_CUBIERTA) {
    assert.equal(puntoEnAnillo(p[0], p[1], MANZANA.norte), true);
    assert.ok(distVia(p[0], p[1]) > 8);
  }
  const claves = new Set(modelo.choques.map((c) => c.clave));
  for (const clave of ['institucional', 'drogueria', 'bodega', 'casa', 'malla', 'columnaCancha', 'porton', 'muroEntrada']) {
    assert.equal(claves.has(clave), true, clave);
  }

  const escena = new THREE.Scene();
  const sitios = new SistemaSitios(escena);
  sitios.configurar('aguazul', resolverCalidad('alto', false));
  const mundo = { alturaTerreno: () => 0, sitios };
  sitios.actualizar(mundo, 80, 80);
  assert.equal(sitios.activo, null);
  sitios.actualizar(mundo, CRUCE_CALLE15.x, CRUCE_CALLE15.z);
  assert.equal(sitios.activo, CRUCE_CALLE15.id);
  assert.ok(sitios.mallaCerca);
  assert.ok(sitios.cercaInst);
  assert.equal(sitios.cercaInst.count, modelo.cercaInstancias.count);

  const celda = { cx: 1, cz: -2, edificios: [], instancias: [], instanciasDetalle: [], instanciasArboles: [] };
  const mundoCol = Object.assign(Object.create(Mundo3D.prototype), {
    manifest, proyeccion: crearProyeccion(manifest), celdas: new Map([['1_-2', celda]]), versionCeldas: 1, _cacheCercanas: {}, sitios,
  });
  mundoCol.colisiones = new Colisiones(mundoCol);
  const casa = sitios.choques.find((c) => c.clave === 'casa');
  assert.ok(mundoCol.colisiones.ocupa(casa.x, casa.z, RADIO_AVATAR, 0));
  const columna = sitios.choques.find((c) => c.clave === 'columnaCancha');
  assert.ok(mundoCol.colisiones.ocupa(columna.x, columna.z, RADIO_AVATAR, 0));
  const malla = sitios.choques.find((c) => c.clave === 'malla');
  assert.ok(mundoCol.colisiones.ocupa(malla.x, malla.z, RADIO_AVATAR, 0));
  sitios.actualizar(mundo, 80, 80);
  assert.equal(sitios.activo, null);

  sitios.configurar('aguazul', resolverCalidad('alto', true));
  sitios.actualizar(mundo, CRUCE_CALLE15.x, CRUCE_CALLE15.z);
  assert.equal(sitios.cercaInst, null);
  assert.ok(sitios.malla.geometry.attributes.position.count > modelo.geometria.attributes.position.count);
  sitios.disponer();
});
