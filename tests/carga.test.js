import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CacheCeldas, cargarGLBConReintento, conLimite, conReintento } from '../src/motor/carga.js';
import { celdasPorDelante } from '../src/motor/mundo.js';
import { FLOTA_POR_TIPO, FLOTA_PRINCIPAL } from '../src/motor/flota.js';

test('una carga fallida se reintenta una sola vez', async () => {
  let n = 0;
  const r = await conReintento(() => { n++; if (n === 1) throw new Error('x'); return 7; }, { limiteMs: 50 });
  assert.equal(r, 7);
  assert.equal(n, 2);
  n = 0;
  await assert.rejects(conReintento(() => { n++; return new Promise(() => {}); }, { limiteMs: 20 }));
  assert.equal(n, 2);
});

test('cancelar la carga no reintenta y conLimite nunca se queda esperando', async () => {
  const ctrl = new AbortController();
  let n = 0;
  const p = conReintento(() => { n++; return new Promise(() => {}); }, { limiteMs: 1000, signal: ctrl.signal });
  await Promise.resolve();
  ctrl.abort();
  await assert.rejects(p, { name: 'AbortError' });
  assert.equal(n, 1);
  assert.equal(await conLimite(new Promise(() => {}), 10, 'sigue'), 'sigue');
});

test('las celdas se piden con versión y la precarga no repite descargas', async () => {
  const original = globalThis.fetch;
  const urls = [];
  globalThis.fetch = async (url) => { urls.push(url); return new Response(JSON.stringify({ ok: 1 })); };
  try {
    const cache = new CacheCeldas('aguazul', './datos', 10, 'v1');
    assert.equal(cache.precargar(1, 2), true);
    assert.equal(cache.precargar(1, 2), false);
    assert.deepEqual(await cache.obtener(1, 2), { ok: 1 });
    assert.deepEqual(urls, ['./datos/aguazul/celdas/1_2.json.gz?v=v1']);
  } finally {
    globalThis.fetch = original;
  }
});

test('la precarga toma celdas fuera del radio en la dirección de avance', () => {
  const lista = celdasPorDelante(0, 0, 1, 0, 3);
  assert.ok(lista.length > 0);
  for (const c of lista) assert.equal(c.cx, 4);
  assert.equal(lista[0].cz, 0);
  const diag = celdasPorDelante(5, 5, -Math.SQRT1_2, Math.SQRT1_2, 2);
  for (const c of diag) assert.ok(Math.max(Math.abs(c.cx - 5), Math.abs(c.cz - 5)) === 3);
});

test('solo la flota principal se carga antes de entrar', () => {
  assert.ok(FLOTA_PRINCIPAL.length < FLOTA_POR_TIPO.length);
  assert.ok(!FLOTA_PRINCIPAL.includes('cisterna'));
});

test('el service worker sirve las celdas desde una caché versionada', () => {
  const sw = readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8');
  assert.match(sw, /CACHE_CELDAS = `casanare-3d-celdas-\$\{VERSION_DATOS\}-\$\{REVISION_CELDAS\}`/);
  assert.match(sw, /primeroCache\(event, CACHE_CELDAS, MAX_CELDAS_CACHE\)/);
  assert.match(sw, /CACHE_MODELOS = `casanare-3d-modelos-\$\{VERSION_MODELOS\}-\$\{REVISION_MODELOS\}`/);
  assert.match(sw, /text\/html/);
});

test('cargarGLBConReintento salta la caché en el reintento tras un fallo inicial', async () => {
  const urls = [];
  const loaderFalso = {
    load(url, ok, _prog, err) {
      urls.push(url);
      if (urls.length === 1) err(new Error('HTML inesperado'));
      else ok({ scene: {} });
    },
  };
  const gltf = await cargarGLBConReintento(loaderFalso, './modelos/flota_sedan.glb', 100);
  assert.ok(gltf && gltf.scene);
  assert.equal(urls.length, 2);
  assert.equal(urls[0], './modelos/flota_sedan.glb');
  assert.match(urls[1], /^\.\/modelos\/flota_sedan\.glb\?r=\d+$/);
});
