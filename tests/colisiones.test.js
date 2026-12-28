import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import * as THREE from 'three';
import { Colisiones, RADIO_AVATAR, RADIO_PEATON, FORMAS_MOBILIARIO } from '../src/motor/colisiones.js';
import { construirCelda3D, crearGeometriasFloraYMobiliario, crearMaterialesMundo } from '../src/motor/mallas.js';
import { resolverCalidad } from '../src/motor/calidad.js';
import { SistemaPeatones } from '../src/motor/peatones.js';
import { puntoEnAnillo } from '../src/motor/proyeccion.js';

const geoFlora = crearGeometriasFloraYMobiliario();

function matriz(x, z, rot = 0, esc = 1) {
  return Float32Array.from(new THREE.Matrix4().compose(new THREE.Vector3(x, 0, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rot), new THREE.Vector3(esc, esc, esc)).elements);
}

function mundoPrueba({ edificios = [], props = [] } = {}) {
  const celda = { cx: 0, cz: 0, edificios, instancias: props.map(([k, x, z, r]) => ({ geo: geoFlora[k], matrices: matriz(x, z, r) })) };
  const mundo = { geoFlora, proyeccion: { celda: 256 }, celdas: new Map([['0_0', celda]]) };
  mundo.colisiones = new Colisiones(mundo);
  return mundo;
}

function edificio(x0, z0, x1, z1) {
  return { anillo: [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], minX: x0, maxX: x1, minZ: z0, maxZ: z1, centroX: (x0 + x1) / 2, centroZ: (z0 + z1) / 2, yBase: 0 };
}

function caminar(col, x, z, dx, dz, n = 60, paso = 0.2) {
  for (let i = 0; i < n; i++) {
    const r = col.mover(x, z, x + dx * paso, z + dz * paso, RADIO_AVATAR, 0);
    x = r.x; z = r.z;
    assert.equal(col.ocupa(x, z, RADIO_AVATAR - 0.02, 0), null);
  }
  return { x, z };
}

test('el avatar no entra en un carro, un árbol, una banca ni un edificio y se desliza por el borde', () => {
  const { colisiones: col } = mundoPrueba({ props: [['troncoArbol', 50, 50], ['bancaParque', 80, 50]], edificios: [edificio(120, 40, 130, 60)] });
  col.agregarVehiculo('sedan', 20, 0, 50, 0);
  const carro = caminar(col, 15, 50, 1, 0);
  assert.ok(carro.x < 20 - 0.95 - RADIO_AVATAR + 0.01);
  const arbol = caminar(col, 46, 50, 1, 0);
  assert.ok(Math.hypot(arbol.x - 50, arbol.z - 50) >= 0.32 + RADIO_AVATAR - 0.01);
  const banca = caminar(col, 80, 54, 0, -1);
  assert.ok(banca.z > 50.24 + RADIO_AVATAR - 0.01);
  const muro = caminar(col, 116, 46, 0.8, 0.6, 30);
  assert.ok(muro.x < 120 && muro.z > 48);
});

test('una caja girada sigue la orientación de su instancia y un paso largo no salta postes', () => {
  const { colisiones: col } = mundoPrueba({ props: [['bancaParque', 50, 50, Math.PI / 2], ['posteSenal', 70, 50]] });
  assert.ok(col.ocupa(50, 50.8, 0.05, 0));
  assert.equal(col.ocupa(50.8, 50, 0.05, 0), null);
  const r = col.mover(69, 50, 71.5, 50, RADIO_AVATAR, 0);
  assert.ok(r.x < 70);
});

test('quien aparece dentro de un obstáculo sale al punto libre más cercano', () => {
  const { colisiones: col } = mundoPrueba({ edificios: [edificio(10, 10, 20, 20)] });
  col.agregarVehiculo('bus', 60, 0, 60, 0.4);
  const l = col.puntoLibre(60, 60, RADIO_AVATAR, 0);
  assert.equal(col.ocupa(l.x, l.z, RADIO_AVATAR, 0), null);
  assert.ok(Math.hypot(l.x - 60, l.z - 60) < 2);
  const e = col.puntoLibre(19, 15, RADIO_AVATAR, 0);
  assert.ok(e.x > 20 && e.x < 21);
});

test('las celdas reales del Alto móvil tienen colisión para árboles, mobiliario y edificios', () => {
  for (const k of Object.keys(FORMAS_MOBILIARIO)) assert.ok(geoFlora[k], k);
  const q = { ...resolverCalidad('alto', true), etiquetas: false };
  const mats = crearMaterialesMundo(new Proxy({}, { get: () => null }), q);
  const man = JSON.parse(readFileSync(new URL('../public/datos/aguazul/manifest.json', import.meta.url)));
  const d = JSON.parse(gunzipSync(readFileSync(new URL('../public/datos/aguazul/celdas/0_0.json.gz', import.meta.url))));
  const celda = construirCelda3D(d, man, q, mats, geoFlora);
  const col = new Colisiones({ geoFlora, proyeccion: { celda: 256 }, celdas: new Map([['0_0', celda]]) });
  const formas = col.estaticas(celda).formas;
  const claves = new Set(formas.map((f) => f.clave));
  for (const k of ['troncoArbol', 'bancaParque', 'posteFarola']) assert.ok(claves.has(k), k);
  assert.equal(formas.filter((f) => f.ed).length, celda.edificios.length);
});

function peaton(tramo, s) {
  const raiz = new THREE.Object3D();
  return {
    rol: 'caminante', _fase: 0, tramo, s, x: tramo.x0 + tramo.ux * s, y: 0, z: tramo.z0 + tramo.uz * s, yaw: 0,
    velBase: 1.4, velSuave: 1.4, pausa: 0, estadoCompra: 'calle', lateral: 0, lateralObj: 0, espera: 0, atasco: 0, desvio: false,
    instancia: { raiz, establecerEstado() {}, ajustarVelocidad() {}, actualizar() {}, disponer() {} },
  };
}

test('un peatón rodea un carro estacionado y un árbol sin atravesarlos ni quedarse atascado', () => {
  const mundo = mundoPrueba({ props: [['troncoArbol', 40, 100]] });
  mundo.manifest = {};
  mundo.versionCeldas = 0;
  mundo.alturaSuperficie = () => 0;
  mundo.puntoDentroDeEdificio = (x, z) => mundo.celdas.get('0_0').edificios.find((e) => puntoEnAnillo(x, z, e.anillo)) || null;
  mundo.colisiones.agregarVehiculo('sedan', 25, 0, 100.2, Math.PI / 2);
  const sis = Object.create(SistemaPeatones.prototype);
  const ida = { nodoIni: 'a', nodoFin: 'b', x0: 15, z0: 100, x1: 80, z1: 100, ux: 1, uz: 0, largo: 65 };
  const vuelta = { nodoIni: 'b', nodoFin: 'a', x0: 80, z0: 100, x1: 15, z1: 100, ux: -1, uz: 0, largo: 65 };
  Object.assign(sis, {
    mundo, _listo: true, grupo: new THREE.Group(), _cuadro: 0, _cooldownRed: 1e9, _centroCx: 0, _focoRedX: 40, _focoRedZ: 100,
    _versionRed: 0, tramos: [ida, vuelta], salidasNodo: new Map([['a', [ida]], ['b', [vuelta]]]), puertasComercio: [],
    objetivoActivos: 1, _semilla: 7, peatones: [peaton(ida, 0)],
  });
  const p = sis.peatones[0];
  for (let i = 0; i < 60 * 30; i++) {
    p.pausa = 0;
    sis.actualizar(1 / 60, 40, 100, null);
    assert.equal(mundo.colisiones.ocupa(p.x, p.z, RADIO_PEATON - 0.02, 0), null);
  }
  assert.ok(p.x > 45, `avanzó hasta ${p.x.toFixed(1)}`);
  assert.ok(Math.abs(p.z - 100) < 0.4, 'vuelve a su ruta');
});
