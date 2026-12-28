import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import * as THREE from 'three';
import { ANCHO_VIA_3D, construirCelda3D, crearGeometriasFloraYMobiliario, crearMaterialesMundo } from '../src/motor/mallas.js';
import { resolverCalidad } from '../src/motor/calidad.js';
import { presupuestoNaturaleza } from '../src/motor/naturaleza.js';
import { SistemaFauna } from '../src/motor/fauna.js';
import { Mundo3D } from '../src/motor/mundo.js';
import { Colisiones } from '../src/motor/colisiones.js';
import { RejillaEspacial } from '../src/motor/superficie.js';
import { crearProyeccion, puntoEnAnillo, puntoMasCercanoEnSegmento } from '../src/motor/proyeccion.js';

const dir = (c) => new URL(`../public/datos/${c}/`, import.meta.url);
const leer = (c, k) => JSON.parse(gunzipSync(readFileSync(new URL(`celdas/${k}.json.gz`, dir(c)))));
const geoFlora = crearGeometriasFloraYMobiliario();

function sobreVia(d, x, z) {
  for (const [tipo, , pts] of d.v) {
    if (tipo === 'peatonal') continue;
    const hw = ANCHO_VIA_3D[tipo] / 2;
    for (let i = 0; i < pts.length - 1; i++) if (puntoMasCercanoEnSegmento(x, z, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]).dist2 < hw * hw) return true;
  }
  return false;
}

test('las tres ciudades tienen orillas de río y laguna y moriches fuera de la calzada', () => {
  for (const c of ['tauramena', 'aguazul', 'yopal']) {
    const clases = new Set();
    let moriches = 0;
    for (const f of readdirSync(new URL('celdas/', dir(c)))) {
      const d = leer(c, f.split('.')[0]);
      for (const o of d.rb?.o || []) clases.add(o[4]);
      for (const [x, z] of d.rb?.p || []) {
        moriches++;
        assert.ok(!sobreVia(d, x, z), `${c} ${x},${z}`);
      }
    }
    assert.ok(clases.has(0) && clases.has(2), c);
    assert.ok(moriches > 50, c);
  }
});

function mundoEn(ciudad, k, q) {
  const manifest = JSON.parse(readFileSync(new URL('manifest.json', dir(ciudad))));
  const materiales = crearMaterialesMundo(new Proxy({}, { get: () => null }), q);
  const celda = construirCelda3D(leer(ciudad, k), manifest, q, materiales, geoFlora);
  celda.rejillaEdificios = new RejillaEspacial(16);
  for (const ed of celda.edificios) celda.rejillaEdificios.insertar(ed, ed.minX, ed.minZ, ed.maxX, ed.maxZ);
  const mundo = Object.assign(Object.create(Mundo3D.prototype), {
    geoFlora, manifest, materiales, proyeccion: crearProyeccion(manifest), celdas: new Map([[k, celda]]), versionCeldas: 1, _cacheCercanas: {},
  });
  mundo.colisiones = new Colisiones(mundo);
  return { mundo, celda };
}

for (const [nombre, q0] of [['móvil bajo', resolverCalidad('bajo', true)], ['móvil alto', resolverCalidad('alto', true)], ['escritorio', resolverCalidad('alto', false)]]) {
  test(`la fauna ribereña aparece junto al agua con el tope de ${nombre}`, () => {
    const q = { ...q0, etiquetas: false };
    const pr = presupuestoNaturaleza(q);
    const { mundo, celda } = mundoEn('aguazul', '-5_2', q);
    assert.ok(celda.moriches.length > 0 && celda.moriches.length <= pr.moriches);
    const m = celda.moriches[0];
    assert.equal(mundo.colisiones.ocupa(m.x, m.z, 0.1)?.clave, 'moricheTronco');

    const fauna = new SistemaFauna(new THREE.Scene(), mundo, q);
    const o = celda.datos.rb.o.find((p) => p[6] >= 8);
    fauna.actualizar(0.1, o[0], o[1], null);
    assert.equal(fauna.ribera.mallas, null, 'espera a que termine la carga');
    fauna.habilitar();
    fauna.actualizar(0.1, o[0], o[1], null);
    const r = fauna.ribera;
    for (const [esp, tope] of [['garza', pr.garzas], ['pato', pr.patos], ['chiguiro', pr.chiguiros], ['pez', pr.peces]]) {
      const lista = r.animales.filter((a) => a.esp === esp);
      assert.ok(lista.length > 0 && lista.length <= tope, `${esp} ${lista.length}`);
      for (const a of lista) {
        assert.ok(!sobreVia(celda.datos, a.x, a.z));
        const agua = celda.datos.w.some((w) => puntoEnAnillo(a.x, a.z, w));
        assert.equal(agua, esp === 'pez' || Boolean(a.agua), esp);
      }
    }
    fauna.actualizar(1, o[0] + 2000, o[1], null);
    assert.equal(r.animales.length, 0);
    fauna.disponer();
  });
}
