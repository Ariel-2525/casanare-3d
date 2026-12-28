import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { construirCelda3D, crearGeometriasFloraYMobiliario, crearMaterialesMundo, crearRelieveCelda } from '../src/motor/mallas.js';
import { resolverCalidad } from '../src/motor/calidad.js';
import { Mundo3D } from '../src/motor/mundo.js';
import { Colisiones, RADIO_AVATAR } from '../src/motor/colisiones.js';
import { IndiceSuperficie, RejillaEspacial } from '../src/motor/superficie.js';
import { crearProyeccion } from '../src/motor/proyeccion.js';
import { SistemaTrafico } from '../src/motor/trafico.js';
import { INTERCAMBIADOR, enZonaIntercambiador, esViaElevada, obtenerIntercambiador, relieve } from '../src/motor/intercambiador.js';

const dir = new URL('../public/datos/aguazul/', import.meta.url);
const manifest = JSON.parse(readFileSync(new URL('manifest.json', dir)));
const geoFlora = crearGeometriasFloraYMobiliario();
const datosDe = (k) => JSON.parse(gunzipSync(readFileSync(new URL(`celdas/${k}.json.gz`, dir))));
const I = obtenerIntercambiador();

function armar(q0) {
  const q = { ...q0, etiquetas: false };
  const materiales = crearMaterialesMundo(new Proxy({}, { get: () => null }), q);
  const celdas = new Map();
  for (const k of INTERCAMBIADOR.celdas) {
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
  return { mundo, materiales };
}

const { mundo, materiales } = armar(resolverCalidad('alto', true));

for (const [nombre, q] of [['bajo', resolverCalidad('bajo', true)], ['medio', resolverCalidad('medio')], ['alto', resolverCalidad('alto')]]) {
  test(`el intercambiador aparece en calidad ${nombre}`, () => {
    const cal = { ...q, etiquetas: false };
    const mats = crearMaterialesMundo(new Proxy({}, { get: () => null }), cal);
    const celda = construirCelda3D(datosDe('4_-7'), manifest, cal, mats, geoFlora);
    assert.equal(celda.intercambiador.mallas.length, 3);
    for (const m of celda.intercambiador.mallas) assert.ok(celda.capas.includes(m));
  });
}

test('la obra tiene puente, terraplenes, demarcación, postes solares y césped', () => {
  for (const e of ['puente', 'estribo', 'pila', 'muro', 'talud', 'baranda', 'anden', 'dobleAmarilla', 'lineaBlanca', 'flecha', 'chevron', 'posteSolar']) {
    assert.ok(I.elementos[e] > 0, e);
  }
  assert.ok(I.triangulos < 14000, `${I.triangulos}`);
  let elevadas = 0;
  for (const celda of mundo.celdas.values()) {
    const alt = crearRelieveCelda(celda.datos, 256, 17);
    const ic = celda.intercambiador;
    assert.ok(ic.mallas.some((m) => m.material === materiales.verde) && ic.mallas.some((m) => m.material === materiales.skatepark));
    elevadas += celda.vias.filter((v) => esViaElevada(v[2])).length;
    for (const s of celda.semaforos) assert.ok(!enZonaIntercambiador(s.x, s.z));
    const cebra = celda.capas.find((m) => m.material === materiales.pasoCebra);
    if (cebra) {
      const p = cebra.geometry.attributes.position.array;
      for (let i = 0; i < p.length; i += 3) assert.ok(!enZonaIntercambiador(p[i], p[i + 2]));
    }
    const manzana = celda.capas.find((m) => m.material === materiales.manzana);
    if (manzana) {
      const idx = new IndiceSuperficie(celda.cx * 256 - 8, celda.cz * 256 - 8, 272, 4).construir([{ posiciones: manzana.geometry.attributes.position.array }]);
      assert.equal(idx.consultar(990, -1630), -Infinity);
    }
    for (let x = celda.cx * 256 + 4; x < celda.cx * 256 + 256; x += 37) {
      for (let z = celda.cz * 256 + 4; z < celda.cz * 256 + 256; z += 41) {
        if (x > 870 && x < 1210 && z > -1710 && z < -1430) assert.ok(Math.abs(relieve(x, z) - alt(x, z)) < 0.03);
      }
    }
  }
  assert.equal(elevadas, 7);
});

function recorrer(via, desde, hasta, offset, radio, y) {
  let x0, z0;
  const paso = desde < hasta ? 0.4 : -0.4;
  const out = { x: 0, z: 0 };
  for (let s = desde; paso > 0 ? s <= hasta : s >= hasta; s += paso) {
    const P = via.piezas;
    let i = 0;
    while (i < P.length - 2 && P[i + 1].s < s) i++;
    const a = P[i], b = P[i + 1], t = (s - a.s) / (b.s - a.s);
    const x = a.x + (b.x - a.x) * t + a.nx * offset, z = a.z + (b.z - a.z) * t + a.nz * offset;
    if (x0 !== undefined) {
      if (radio === RADIO_AVATAR) mundo.colisiones.mover(x0, z0, x, z, radio, y, false, out);
      else I.colision(x0, z0, x, z, radio, y, out);
      assert.ok(Math.hypot(out.x - x, out.z - z) < 0.05, `${via.id} bloqueado en s=${s.toFixed(1)}`);
    }
    const ny = mundo.alturaSuperficie(x, z, true, y);
    if (x0 !== undefined) assert.ok(Math.abs(ny - y) < 0.35, `${via.id} salto en s=${s.toFixed(1)}: ${ny - y}`);
    y = ny; x0 = x; z0 = z;
  }
  return y;
}

test('auto, bicicleta y peatón suben por los ramales y cruzan el puente', () => {
  const [eje, oeste, oreja] = I.vias;
  for (const radio of [1.35, 0.85, RADIO_AVATAR]) {
    for (const off of [-1.4, 1.4]) {
      const inicio = mundo.alturaSuperficie(eje.pts[0][0], eje.pts[0][1], true);
      const fin = recorrer(eje, 1, eje.largo - 1, off, radio, inicio);
      assert.ok(fin > relieve(959.7, -1661.8) + 2);
      for (const r of [oeste, oreja]) {
        // Entra desde la doble calzada y sube hasta la horquilla.
        const p = r.pts[r.pts.length - 1];
        const y0 = mundo.alturaSuperficie(p[0], p[1], true);
        const sube = recorrer(r, r.largo - 1, 1, off, radio, y0);
        assert.ok(Math.abs(sube - fin) < 0.4, `${r.id} ${sube} ${fin}`);
      }
    }
  }
});

test('por debajo de la autopista el nivel se mantiene y el puente queda libre', () => {
  const out = { x: 0, z: 0 };
  for (const [a, b] of [[[1018.0, -1575.3], [1258.2, -1662.7]], [[1018.0, -1595.7], [1251.3, -1681.0]]]) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L;
    for (const o of [-3.5, 0, 3.5]) {
      let x = a[0] + ux * 20 - uz * o, z = a[1] + uz * 20 + ux * o;
      let y = mundo.alturaSuperficie(x, z, true);
      let bajoPuente = false;
      for (let s = 20; s < 110; s += 0.4) {
        const nx = a[0] + ux * s - uz * o, nz = a[1] + uz * s + ux * o;
        I.colision(x, z, nx, nz, 1.35, y, out);
        assert.ok(Math.hypot(out.x - nx, out.z - nz) < 0.05);
        const ny = mundo.alturaSuperficie(nx, nz, true, y);
        assert.ok(Math.abs(ny - y) < 0.2);
        if (I.enPuente(nx, nz)) {
          bajoPuente = true;
          assert.ok(I.yLosa - ny > 5);
          assert.ok(Math.abs(mundo.alturaSuperficie(nx, nz, true, I.yPuente) - I.yPuente) < 0.05);
        }
        x = nx; z = nz; y = ny;
      }
      assert.ok(bajoPuente);
    }
  }
});

test('barandas, estribos y pila detienen a vehículos y peatones de su nivel', () => {
  const eje = I.vias[0];
  const st = eje.piezas.find((p) => p.s > I.limites.sSur - 5);
  const out = { x: 0, z: 0 };
  const tx = st.x + st.nx * 7, tz = st.z + st.nz * 7;
  I.colision(st.x, st.z, tx, tz, 1.35, I.yPuente, out);
  assert.ok(Math.hypot(out.x - st.x, out.z - st.z) < 4.2);
  mundo.colisiones.mover(st.x, st.z, tx, tz, RADIO_AVATAR, I.yPuente, false, out);
  assert.ok(Math.hypot(out.x - st.x, out.z - st.z) < 5);
  // La pila central y los estribos frenan abajo.
  const cx = INTERCAMBIADOR.x, cz = INTERCAMBIADOR.z;
  const yb = mundo.alturaSuperficie(cx - st.tx * 6, cz - st.tz * 6, true);
  I.colision(cx - st.tx * 6, cz - st.tz * 6, cx + st.tx * 3, cz + st.tz * 3, 1.35, yb, out);
  assert.ok((out.x - cx) * st.tx + (out.z - cz) * st.tz < -0.5);
  const est = I.choques.filter((q) => q.clave === 'estribo');
  assert.ok(est.length >= 2);
  for (const e of est.slice(0, 2)) assert.ok(mundo.colisiones.ocupa(e.x, e.z, RADIO_AVATAR, relieve(e.x, e.z) + 0.2));
});

test('el tráfico usa el carril de su nivel', () => {
  const t = Object.assign(Object.create(SistemaTrafico.prototype), { mundo, carriles: [], salidasNodo: new Map(), vehiculos: [] });
  t._reconstruirRed(INTERCAMBIADOR.x, INTERCAMBIADOR.z);
  let arriba = 0, abajo = 0;
  for (const c of t.carriles) {
    if (!c.paso) continue;
    let prev = null;
    for (let s = 0; s <= c.largo; s += 1) {
      const x = c.x0 + c.ux * s, z = c.z0 + c.uz * s;
      const y = t.cotaCarril(c, x, z);
      if (prev !== null) {
        const salto = Math.abs(y - prev);
        assert.ok(salto < 0.4 || (!c.via && Math.abs(salto - Math.abs(mundo._alturaSuelo(x, z, false) - prev)) < 0.01), `${x},${z} ${prev}->${y} ${c.via?.id}`);
      }
      prev = y;
      if (I.enPuente(x, z)) {
        if (c.via) { arriba++; assert.ok(Math.abs(y - I.yPuente) < 0.05); }
        else { abajo++; assert.ok(y < I.yLosa - 4.5); }
      }
    }
  }
  assert.ok(arriba > 50 && abajo > 20);
  // Al cambiar de carril no hay saltos de altura.
  for (const c of t.carriles) {
    for (const n of t.salidasNodo.get(c.nodoFin) || []) {
      if (n.nodoFin === c.nodoIni || !(c.paso || n.paso)) continue;
      const ya = t.cotaCarril(c, c.x1, c.z1), yb = t.cotaCarril(n, c.x1, c.z1);
      assert.ok(Math.abs(ya - yb) < 0.8, `${c.x1},${c.z1} ${ya} ${yb}`);
    }
  }
});

test('los peatones que caminan por el puente tienen piso y siguen su nivel', async () => {
  const { SistemaPeatones } = await import('../src/motor/peatones.js');
  const sp = Object.assign(Object.create(SistemaPeatones.prototype), { mundo, tramos: [], puertasComercio: [], salidasNodo: new Map(), peatones: [] });
  sp._reconstruirRutas(INTERCAMBIADOR.x, INTERCAMBIADOR.z);
  let n = 0;
  for (const t of sp.tramos) {
    if (!t.via) continue;
    for (let s = 0; s <= t.largo; s += 2) {
      const x = t.x0 + t.ux * s, z = t.z0 + t.uz * s;
      if (!I.enPuente(x, z)) continue;
      n++;
      assert.ok(Math.abs(sp._cotaPeaton(t, x, z) - I.yPuente) < 0.2);
      assert.equal(mundo.colisiones.ocupa(x, z, 0.3, I.yPuente), null);
    }
  }
  assert.ok(n > 20);
});
