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
import { ALCALDIA_AGUAZUL, construirAlcaldiaAguazul, edificioEnAlcaldia, enManzanaAlcaldia } from '../src/motor/alcaldiaAguazul.js';
import { SITIOS, SistemaSitios, edificioEnSitio } from '../src/motor/sitios.js';
import * as THREE from 'three';

const dir = new URL('../public/datos/aguazul/', import.meta.url);
const manifest = JSON.parse(readFileSync(new URL('manifest.json', dir)));
const geoFlora = crearGeometriasFloraYMobiliario();
const datosDe = (k) => JSON.parse(gunzipSync(readFileSync(new URL(`celdas/${k}.json.gz`, dir))));

test('el registro de sitios permite agregar otro sin construirlos ahora', () => {
  assert.equal(SITIOS.length, 3);
  assert.equal(SITIOS[0].id, 'alcaldia-aguazul');
  assert.equal(SITIOS[1].id, 'cruce-calle15-camilo-torres');
  assert.equal(SITIOS[2].id, 'estacion_policia_aguazul');
  assert.equal(typeof SITIOS[0].construir, 'function');
  assert.equal(typeof SITIOS[2].construir, 'function');
});

test('la Alcaldía respeta la manzana y retira los volúmenes genéricos', () => {
  assert.equal(enManzanaAlcaldia(453.7, 284.2), true);
  assert.equal(enManzanaAlcaldia(300, 200), false);
  let retirados = 0, quedan = 0;
  for (const k of ALCALDIA_AGUAZUL.celdas) {
    for (const [, anillo] of datosDe(k).e || []) {
      if (edificioEnAlcaldia(anillo) || edificioEnSitio('aguazul', anillo)) retirados++;
      else quedan++;
    }
  }
  assert.ok(retirados >= 6, `retirados ${retirados}`);
  const q = { ...resolverCalidad('alto', true), etiquetas: false };
  const mats = crearMaterialesMundo(new Proxy({}, { get: () => null }), q);
  const celda = construirCelda3D(datosDe('1_1'), manifest, q, mats, geoFlora);
  for (const ed of celda.edificios) {
    assert.equal(puntoEnAnillo(ed.centroX, ed.centroZ, ALCALDIA_AGUAZUL.manzana), false);
  }
});

test('el modelo tiene silueta, plaza, anexos, solares y el edificio en L con colisión', () => {
  const modelo = construirAlcaldiaAguazul(() => 0);
  assert.ok(modelo.piezas.principal);
  assert.ok(modelo.piezas.antena);
  assert.ok(modelo.piezas.plaza);
  assert.ok(modelo.piezas.anexoVerde && modelo.piezas.anexoAzul);
  assert.ok(modelo.piezas.solares);
  assert.ok(modelo.piezas.edificioL);
  assert.ok(modelo.piezas.ventanaL >= 30);
  assert.ok(modelo.piezas.porton);
  assert.ok(modelo.piezas.columna >= 4);
  assert.ok(modelo.piezas.alero >= 2);
  assert.ok(modelo.piezas.penthouse);
  assert.ok(modelo.piezas.reja);
  assert.ok(modelo.piezas.cubiertaL);
  assert.ok(modelo.piezas.cierre);
  assert.ok(modelo.piezas.arbol);
  assert.ok(modelo.geometriaLadrillo);
  assert.ok(modelo.triangulos < 28000, `${modelo.triangulos}`);
  assert.ok(modelo.choques.length >= 6);
  const alcaldia = modelo.choques.find((c) => c.clave === 'alcaldia');
  assert.ok(enManzanaAlcaldia(alcaldia.x, alcaldia.z));
  assert.ok(Math.hypot(alcaldia.x - 417.1, alcaldia.z - 204.3) < 70, 'queda hacia Carrera 12 con Calle 11');
  for (const q of modelo.choques.filter((c) => c.clave === 'cerca' || c.clave === 'alcaldia')) {
    assert.equal(enManzanaAlcaldia(q.x, q.z), true);
  }

  const escena = new THREE.Scene();
  const sitios = new SistemaSitios(escena);
  sitios.configurar('aguazul', resolverCalidad('alto', true));
  const mundo = {
    alturaTerreno: () => 0,
    sitios,
  };
  sitios.actualizar(mundo, 80, 80);
  assert.equal(sitios.activo, null);
  sitios.actualizar(mundo, 453.7, 284.2);
  assert.equal(sitios.activo, 'alcaldia-aguazul');
  assert.ok(sitios.choques.length >= 6);

  const celda = { cx: 1, cz: 1, edificios: [], instancias: [], instanciasDetalle: [], instanciasArboles: [] };
  const mundoCol = Object.assign(Object.create(Mundo3D.prototype), {
    manifest, proyeccion: crearProyeccion(manifest), celdas: new Map([['1_1', celda]]), versionCeldas: 1, _cacheCercanas: {}, sitios,
  });
  mundoCol.colisiones = new Colisiones(mundoCol);
  const dentro = sitios.choques.find((c) => c.clave === 'alcaldia');
  assert.ok(mundoCol.colisiones.ocupa(dentro.x, dentro.z, RADIO_AVATAR, 0));
  const ele = sitios.choques.find((c) => c.clave === 'edificioL');
  assert.ok(ele);
  assert.ok(mundoCol.colisiones.ocupa(ele.x, ele.z, RADIO_AVATAR, 0));
  sitios.actualizar(mundo, 80, 80);
  assert.equal(sitios.activo, null);
  sitios.disponer();
});
