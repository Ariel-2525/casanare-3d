import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { crearGeometriasFloraYMobiliario } from '../src/motor/mallas.js';
import { resolucionTexturaAspecto } from '../src/motor/aspecto.js';
import { AMBIENTES } from '../src/motor/estilo.js';

const raiz = new URL('../', import.meta.url);

test('las texturas CC0 existen en 512 para celular y 1024 para computador', () => {
  for (const nombre of ['asfalto', 'acera', 'revoque', 'ladrillo']) {
    for (const lado of [512, 1024]) {
      const ruta = new URL(`public/texturas/${nombre}-${lado}.jpg`, raiz);
      const st = statSync(ruta);
      assert.ok(st.size > 4000, `${nombre}-${lado}`);
      if (lado === 512) assert.ok(st.size < 120000, `${nombre}-512 pesa ${st.size}`);
    }
  }
  assert.equal(resolucionTexturaAspecto(true, true), 1024);
  assert.equal(resolucionTexturaAspecto(true, false), 512);
  assert.equal(resolucionTexturaAspecto(false, true), 1024);
});

test('los créditos registran Poly Haven y la licencia CC0', () => {
  const txt = readFileSync(new URL('CREDITOS.md', raiz), 'utf8');
  assert.match(txt, /Poly Haven/);
  assert.match(txt, /CC0/);
  assert.match(txt, /Asphalt 02/);
  assert.match(txt, /Red Brick 03/);
});

test('las copas cercanas y lejanas usan hojas con UV, y la lejana es más liviana', () => {
  const flora = crearGeometriasFloraYMobiliario();
  const cerca = flora.copaArbol;
  const lejos = flora.copasLejanas.copaArbol;
  assert.ok(cerca.attributes.uv);
  assert.ok(cerca.attributes.color);
  assert.ok(lejos.attributes.uv);
  assert.ok(lejos.attributes.position.count < cerca.attributes.position.count);
  assert.ok(flora.copaPalma.attributes.position.count > 12 * 4 * 3);
  flora.copaArbol.dispose();
});

test('el selector de calidad ofrece únicamente Media y Alta con Alta por defecto', async () => {
  const { calidadInicial } = await import('../src/motor/calidad.js');
  assert.equal(calidadInicial(), 'alto');
  const html = readFileSync(new URL('index.html', raiz), 'utf8');
  assert.equal(html.includes('data-calidad="medio"'), true);
  assert.equal(html.includes('data-calidad="alto"'), true);
  assert.equal(html.includes('data-calidad="bajo"'), false);
  assert.equal(html.includes('data-calidad="auto"'), false);
  assert.equal(html.includes('id="pop-calidad"'), true);
});

test('el día tiene cielo azul con contraste y la noche sigue oscura', () => {
  assert.equal(AMBIENTES.dia.cenit, 0x3d86b8);
  assert.ok(AMBIENTES.noche.cenit < 0x102030);
  assert.ok(AMBIENTES.atardecer.cenit !== AMBIENTES.dia.cenit);
});
