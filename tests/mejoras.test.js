import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { CAJA_FLOTA, cajaDeTipoTrafico, resolverOBB2D } from '../src/motor/colisiones.js';
import { SistemaEstacionados } from '../src/motor/estacionados.js';
import {
  CALIDADES_SELECTOR,
  NIVELES_CALIDAD,
  calidadInicial,
  normalizarCalidadSelector,
} from '../src/motor/calidad.js';
import { instanciarModeloAnimado } from '../src/motor/modelos3d.js';
import { SistemaSitios } from '../src/motor/sitios.js';
import { ALCALDIA_AGUAZUL } from '../src/motor/alcaldiaAguazul.js';
import { CRUCE_CALLE15 } from '../src/motor/cruceCalle15.js';

const RAIZ = process.cwd();

test('resolverOBB2D separa autos y buses sin permitir que se embeban', () => {
  // Dos sedanes (largo ~4.56 m => hz = 2.28) a 3.2 m centro-a-centro deben chocar y separarse
  const [hxS, hzS] = CAJA_FLOTA.sedan;
  const col = resolverOBB2D(0, 0, hxS, hzS, 0, 0, -3.2, hxS, hzS, 0);
  assert.ok(col, 'Dos sedanes a 3.2 m longitudinales deben colisionar');
  assert.ok(col.pen > 1.2, `Penetración esperada > 1.2 m, recibida ${col.pen}`);
  const sepX = col.nx * (col.pen + 0.02);
  const sepZ = col.nz * (col.pen + 0.02);
  assert.equal(resolverOBB2D(sepX, sepZ, hxS, hzS, 0, 0, -3.2, hxS, hzS, 0), null);

  // Dos buses (tipo 5, largo ~10.96 m) a 8.0 m centro-a-centro deben chocar (antes fallaba con radios circulares)
  const [hxB, hzB] = cajaDeTipoTrafico(5);
  const colBus = resolverOBB2D(0, 0, hxB, hzB, 0, 0, -8.0, hxB, hzB, 0);
  assert.ok(colBus, 'Dos buses a 8 m longitudinales deben colisionar por su largo real');

  // Impacto lateral en cruce perpendicular (T-bone)
  const colCruce = resolverOBB2D(0, 0, hxS, hzS, 0, 1.4, -1.2, hxS, hzS, Math.PI * 0.5);
  assert.ok(colCruce, 'Autos en cruce perpendicular deben detectarse con OBB');

  // Vehículos separados no colisionan
  assert.equal(resolverOBB2D(0, 0, hxS, hzS, 0, 0, -6.5, hxS, hzS, 0), null);
});

test('SistemaEstacionados evita farolas y resuelve colisiones OBB contra el jugador', () => {
  const escena = new THREE.Scene();
  const celdaConFarol = {
    faroles: [{ x: 10, z: 20 }],
    semaforos: [],
  };
  const mundo = {
    manifest: { id: 'aguazul' },
    celdas: new Map([['0_0', celdaConFarol]]),
    versionCeldas: 1,
    puntoDentroDeEdificio: () => false,
    colisiones: null,
  };
  const est = new SistemaEstacionados(escena, mundo, NIVELES_CALIDAD.alto, null);

  // Un auto parqueado sobre la farola (10, 20) debe ser rechazado
  assert.equal(est._chocaConObstaculoFijo(10, 20, 0, 'sedan', [celdaConFarol]), true);
  // Lejos de la farola debe ser aceptado
  assert.equal(est._chocaConObstaculoFijo(30, 40, 0, 'sedan', [celdaConFarol]), false);

  // Colisión OBB del jugador contra un auto estacionado
  est.autos.push({ clave: 'sedan', x: 0, y: 0, z: -3.0, yaw: 0, color: 0xffffff, caja: CAJA_FLOTA.sedan });
  const res = est.resolverColisionJugador(0, 0, 1.35, 0, CAJA_FLOTA.sedan);
  assert.equal(res.choco, true);
  assert.equal(resolverOBB2D(res.x, res.z, CAJA_FLOTA.sedan[0], CAJA_FLOTA.sedan[1], 0, 0, -3.0, CAJA_FLOTA.sedan[0], CAJA_FLOTA.sedan[1], 0), null);
});

test('Selector de calidad admite Media y Alta con Alta por defecto', () => {
  assert.deepEqual(CALIDADES_SELECTOR, ['medio', 'alto']);
  assert.equal(calidadInicial(), 'alto');
  assert.equal(normalizarCalidadSelector('medio'), 'medio');
  assert.equal(normalizarCalidadSelector('alto'), 'alto');
  assert.equal(normalizarCalidadSelector('bajo'), 'alto');
  assert.equal(normalizarCalidadSelector(null), 'alto');
});

test('Postura del conductor de motocicleta sienta las caderas, abre rodillas, apoya pies y toma el manubrio', async () => {
  const ruta = path.join(RAIZ, 'public', 'modelos', 'llanero.glb');
  const buf = fs.readFileSync(ruta);
  const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  const loader = new GLTFLoader();
  const gltf = await new Promise((resolve, reject) => loader.parse(ab, '', resolve, reject));
  gltf.scene.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(gltf.scene);
  const tam = new THREE.Vector3();
  box.getSize(tam);
  const escalaBase = 1.78 / tam.y;
  const offsetY = -box.min.y * escalaBase;
  const plantilla = {
    scene: gltf.scene,
    animations: gltf.animations || [],
    escalaBase,
    offsetY,
    rotY: Math.PI,
  };

  const piloto = instanciarModeloAnimado(plantilla, { escalaExtra: 0.96, sombras: false });
  piloto.establecerEstado('moto', ['SitDown', 'Idle'], 0.01, 1.0);
  piloto.raiz.position.set(0, 0.14, 0.18);
  for (let i = 0; i < 30; i++) piloto.actualizar(0.05);
  piloto.raiz.updateMatrixWorld(true);

  const posHueso = (nombre) => {
    const h = piloto.raiz.getObjectByName(nombre);
    assert.ok(h, `Falta el hueso ${nombre} en llanero.glb`);
    const v = new THREE.Vector3();
    h.getWorldPosition(v);
    return v;
  };

  const hips = posHueso('Hips');
  const kneeL = posHueso('LowerLegL');
  const kneeR = posHueso('LowerLegR');
  const footL = posHueso('FootL');
  const footR = posHueso('FootR');
  const handL = posHueso('HandL');
  const handR = posHueso('HandR');

  // Caderas sentadas sobre el sillín (y = 0.84..0.98)
  assert.ok(hips.y >= 0.84 && hips.y <= 0.98, `Caderas fuera del sillín: y=${hips.y.toFixed(3)}`);
  // Rodillas abiertas abrazando el tanque (sin cruzarse en X)
  assert.ok(kneeL.x < -0.15 && kneeR.x > 0.15, `Rodillas cruzadas o cerradas: L=${kneeL.x.toFixed(3)}, R=${kneeR.x.toFixed(3)}`);
  // Pies en los estribos (y ~ 0.34..0.44, separados del chasis)
  assert.ok(footL.x < -0.18 && footR.x > 0.18, `Pies no abiertos hacia estribos: L=${footL.x.toFixed(3)}, R=${footR.x.toFixed(3)}`);
  assert.ok(footL.y >= 0.28 && footL.y <= 0.48, `Altura de pies incoherente: y=${footL.y.toFixed(3)}`);
  // Manos en los puños del manubrio (x ≈ ±0.33, y ≈ 1.095, z ≈ -0.258)
  assert.ok(handL.x < -0.25 && handR.x > 0.25, `Manos demasiado juntas: L=${handL.x.toFixed(3)}, R=${handR.x.toFixed(3)}`);
  assert.ok(handL.y >= 1.02 && handL.y <= 1.18, `Altura de manos fuera del manubrio: y=${handL.y.toFixed(3)}`);
  assert.ok(handL.z <= -0.18 && handL.z >= -0.35, `Alcance Z de manos fuera del manubrio: z=${handL.z.toFixed(3)}`);

  piloto.disponer();
});

test('SistemaSitios soporta múltiples sitios activos y Aguazul incluye los nuevos lugares en manifest.json', () => {
  const escena = new THREE.Scene();
  const sitios = new SistemaSitios(escena);
  sitios.configurar('aguazul', NIVELES_CALIDAD.alto);
  const mundo = { alturaTerreno: () => 0 };

  sitios.actualizar(mundo, ALCALDIA_AGUAZUL.x, ALCALDIA_AGUAZUL.z);
  assert.equal(sitios.activo, 'alcaldia-aguazul');
  const choquesAlcaldia = sitios.choques.length;
  assert.ok(choquesAlcaldia >= 6);

  // Al acercarse al cruce calle 15 carga el cruce y mantiene choques combinados
  sitios.actualizar(mundo, CRUCE_CALLE15.x, CRUCE_CALLE15.z);
  assert.equal(sitios.activos.has(CRUCE_CALLE15.id), true);
  assert.ok(sitios.choques.length > 0);

  sitios.disponer();

  const manifest = JSON.parse(fs.readFileSync(path.join(RAIZ, 'public', 'datos', 'aguazul', 'manifest.json'), 'utf8'));
  const nombres = manifest.puntos.map((p) => p.nombre);
  assert.ok(nombres.some((n) => /Cruce Calle 15/i.test(n)), 'Falta Cruce Calle 15 en manifest de Aguazul');
  assert.ok(nombres.some((n) => /Parque de Skate/i.test(n)), 'Falta Parque de Skate en manifest de Aguazul');
  assert.ok(nombres.some((n) => /Intercambiador Vial/i.test(n)), 'Falta Intercambiador Vial en manifest de Aguazul');
});

test('CANCHA_CUBIERTA queda centrada sobre la cancha real de 1_-2 y las vías de Yopal no sobresalen de su celda', async () => {
  const { gunzipSync } = await import('node:zlib');
  const { CANCHA_CUBIERTA } = await import('../src/motor/cruceCalle15.js');
  const { construirCelda3D, crearGeometriasFloraYMobiliario, crearMaterialesMundo } = await import('../src/motor/mallas.js');

  const dAg = JSON.parse(gunzipSync(fs.readFileSync(path.join(RAIZ, 'public', 'datos', 'aguazul', 'celdas', '1_-2.json.gz'))));
  const canchaReal = dAg.a.find(([tipo, pts]) => {
    if (tipo !== 'cancha') return false;
    const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length;
    const cz = pts.reduce((s, p) => s + p[1], 0) / pts.length;
    return Math.hypot(cx - 361.4, cz + 464.3) < 10;
  });
  assert.ok(canchaReal, 'Debe existir la cancha real en 1_-2');
  const cxReal = canchaReal[1].reduce((s, p) => s + p[0], 0) / canchaReal[1].length;
  const czReal = canchaReal[1].reduce((s, p) => s + p[1], 0) / canchaReal[1].length;
  const cxCub = CANCHA_CUBIERTA.reduce((s, p) => s + p[0], 0) / CANCHA_CUBIERTA.length;
  const czCub = CANCHA_CUBIERTA.reduce((s, p) => s + p[1], 0) / CANCHA_CUBIERTA.length;
  assert.ok(Math.hypot(cxCub - cxReal, czCub - czReal) < 0.25, `Cubierta desfasada ${Math.hypot(cxCub - cxReal, czCub - czReal).toFixed(2)} m`);

  // En Yopal celda 1_0 (x >= 256), las calzadas construidas no deben invadir x = 250.5 dentro de la celda 0_0
  const manYo = JSON.parse(fs.readFileSync(path.join(RAIZ, 'public', 'datos', 'yopal', 'manifest.json'), 'utf8'));
  const dYo10 = JSON.parse(gunzipSync(fs.readFileSync(path.join(RAIZ, 'public', 'datos', 'yopal', 'celdas', '1_0.json.gz'))));
  const q = { ...NIVELES_CALIDAD.medio, etiquetas: false };
  const mats = crearMaterialesMundo(new Proxy({}, { get: () => null }), q);
  const c10 = construirCelda3D(dYo10, manYo, q, mats, crearGeometriasFloraYMobiliario());
  const viaMallas = c10.capas.filter((m) => m.material === mats.viaPrincipal || m.material === mats.viaLocal);
  let minX = Infinity;
  for (const m of viaMallas) {
    const pos = m.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      if (x < minX) minX = x;
    }
  }
  assert.ok(minX >= 251.5, `Calzada de celda 1_0 invade celda 0_0 hasta x=${minX.toFixed(2)}`);
});
