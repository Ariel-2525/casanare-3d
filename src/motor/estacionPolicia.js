import * as THREE from 'three';
import { fusionarJerarquia } from './fusion.js';
import { puntoEnAnillo } from './proyeccion.js';

/**
 * Estación de Policía de Aguazul (Calle 18 con Carrera 18):
 * Edificio esquinero de dos pisos blanco con franjas gris carbón,
 * plazoleta roja con corazón metálico de tapas, torre de comunicaciones
 * roja/blanca y conos viales sobre la Carrera 18.
 */

export const ESTACION_POLICIA = {
  id: 'estacion_policia_aguazul',
  ciudad: 'aguazul',
  nombre: 'Estación de Policía de Aguazul',
  x: 591.5,
  z: -626.0,
  radioCarga: 240,
  celdas: ['2_-3'],
  cx: 2,
  cz: -3,
  altura: 6.8,
  ang: -0.68, // Alineado con Carrera 18 (NE)
};

// Polígono del lote completo (edificio + plazoleta esquinera roja)
const POLIGONO_ESTACION = [
  [577.5, -629.5],
  [587.5, -613.5],
  [608.5, -631.0],
  [597.0, -644.5],
];

export function enPoliciaAguazul(x, z) {
  return puntoEnAnillo(x, z, POLIGONO_ESTACION);
}

export function edificioEnPolicia(anillo) {
  if (!anillo || anillo.length < 3) return false;
  let sx = 0, sz = 0;
  for (const p of anillo) {
    sx += p[0];
    sz += p[1];
  }
  const cx = sx / anillo.length;
  const cz = sz / anillo.length;
  return enPoliciaAguazul(cx, cz) || (cx > 580 && cx < 606 && cz > -643 && cz < -618);
}

function crearTexturaLetreroPolicia() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 192;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#0c6b32';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.fillStyle = '#f5f7f9';
  ctx.fillRect(10, 10, c.width - 20, c.height - 20);
  ctx.fillStyle = '#0c6b32';
  ctx.fillRect(16, 16, c.width - 32, 22);
  ctx.fillRect(16, c.height - 38, c.width - 32, 22);

  ctx.fillStyle = '#0a5e2c';
  ctx.font = '900 64px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('POLICÍA NACIONAL', c.width * 0.5, 82);

  ctx.fillStyle = '#2c333b';
  ctx.font = '700 32px system-ui, -apple-system, sans-serif';
  ctx.fillText('ESTACIÓN AGUAZUL · CALLE 18 CRA 18', c.width * 0.5, 130);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function crearMaterialPoliciaSitio() {
  return new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.72,
    metalness: 0.08,
  });
}

export function crearMaterialLetreroPolicia() {
  const tex = crearTexturaLetreroPolicia();
  return new THREE.MeshStandardMaterial({
    map: tex,
    roughness: 0.35,
    metalness: 0.1,
    emissive: 0x0c4220,
    emissiveMap: tex,
    emissiveIntensity: 0.3,
  });
}

export function construirEstacionPolicia(alturaEn) {
  const cx = 592.85;
  const cz = -631.6;
  const baseY = alturaEn(cx, cz);

  // Vectores unitarios locales: +u hacia NE (Carrera 18), +v hacia SE (frente a Carrera 18)
  const ux = 0.759;
  const uz = -0.651;
  const vx = 0.651;
  const vz = 0.759;
  const ang = Math.atan2(-uz, ux);

  const raiz = new THREE.Group();
  raiz.name = 'estacion_policia_aguazul';

  const grupoEdif = new THREE.Group();
  grupoEdif.position.set(cx, baseY, cz);
  grupoEdif.rotation.y = ang;
  raiz.add(grupoEdif);

  const matBlanco = new THREE.MeshStandardMaterial({ color: 0xf1f3f6, roughness: 0.75 });
  const matGris = new THREE.MeshStandardMaterial({ color: 0x393f47, roughness: 0.65 });
  const matVidrio = new THREE.MeshStandardMaterial({ color: 0x1b2b36, roughness: 0.15, metalness: 0.55 });
  const matRojoAdoquin = new THREE.MeshStandardMaterial({ color: 0xa83834, roughness: 0.85 });
  const matBlancoSard = new THREE.MeshStandardMaterial({ color: 0xe9edf2, roughness: 0.7 });
  const matRojoTorre = new THREE.MeshStandardMaterial({ color: 0xd62d26, roughness: 0.5 });
  const matCono = new THREE.MeshStandardMaterial({ color: 0xff5a1f, roughness: 0.45 });
  const matVerde = new THREE.MeshStandardMaterial({ color: 0x0f7a3a, roughness: 0.45 });
  const matCorazon = new THREE.MeshStandardMaterial({ color: 0x2c4a66, roughness: 0.4, metalness: 0.45 });
  const matTapas = new THREE.MeshStandardMaterial({ color: 0xd9483b, roughness: 0.6 });

  // 1. Plazoleta esquinera de adoquín rojo (frente SW y esquina sur)
  const plazoleta = new THREE.Mesh(new THREE.BoxGeometry(20.6, 0.24, 9.2), matRojoAdoquin);
  plazoleta.position.set(-1.2, 0.12, 7.8);
  grupoEdif.add(plazoleta);

  // Bordillos con franjas blancas y rojas en la esquina
  for (let i = -8; i <= 7; i += 1.6) {
    const seg = new THREE.Mesh(
      new THREE.BoxGeometry(0.85, 0.27, 0.35),
      Math.floor(i) % 2 === 0 ? matBlancoSard : matRojoTorre
    );
    seg.position.set(i - 0.8, 0.14, 12.35);
    grupoEdif.add(seg);
  }

  // Corazón metálico de reciclaje de tapas en la esquina roja
  const corazon = new THREE.Group();
  corazon.position.set(-5.2, 0.24, 10.6);
  corazon.rotation.y = 0.45;
  const posteC = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.55, 6), matGris);
  posteC.position.y = 0.28;
  const lobI = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.24, 10), matTapas);
  lobI.rotation.x = Math.PI * 0.5;
  lobI.position.set(-0.34, 1.15, 0);
  const lobD = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.24, 10), matTapas);
  lobD.rotation.x = Math.PI * 0.5;
  lobD.position.set(0.34, 1.15, 0);
  const puntaC = new THREE.Mesh(new THREE.ConeGeometry(0.68, 0.95, 4), matTapas);
  puntaC.rotation.z = Math.PI;
  puntaC.rotation.y = Math.PI * 0.25;
  puntaC.scale.set(1.1, 1.0, 0.35);
  puntaC.position.set(0, 0.72, 0);
  const marcoC = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.05, 6, 12), matCorazon);
  marcoC.position.set(0, 1.02, 0);
  corazon.add(posteC, lobI, lobD, puntaC, marcoC);
  grupoEdif.add(corazon);

  // 2. Cuerpo principal del edificio (2 pisos blanco con bandas gris carbón)
  const W = 18.6;
  const D = 10.4;
  const H = 6.7;
  const cuerpo = new THREE.Mesh(new THREE.BoxGeometry(W, H, D), matBlanco);
  cuerpo.position.set(0, H * 0.5 + 0.12, 0);
  grupoEdif.add(cuerpo);

  // Bandas horizontales gris carbón (entrepiso y cornisa superior)
  const bandaMedia = new THREE.Mesh(new THREE.BoxGeometry(W + 0.35, 0.46, D + 0.35), matGris);
  bandaMedia.position.set(0, 3.4, 0);
  const cornisa = new THREE.Mesh(new THREE.BoxGeometry(W + 0.55, 0.52, D + 0.55), matGris);
  cornisa.position.set(0, H - 0.1, 0);
  grupoEdif.add(bandaMedia, cornisa);

  // Pilastras verticales gris carbón en esquinas y centro
  for (const px of [-W * 0.5, -W * 0.18, W * 0.18, W * 0.5]) {
    for (const pz of [-D * 0.5, D * 0.5]) {
      const pil = new THREE.Mesh(new THREE.BoxGeometry(0.48, H, 0.48), matGris);
      pil.position.set(px, H * 0.5 + 0.12, pz);
      grupoEdif.add(pil);
    }
  }

  // Ventanas de 1er y 2do piso en fachada frontal (+Z) y lateral (-X)
  for (const wx of [-6.8, -3.4, 0.0, 3.4, 6.8]) {
    const v2 = new THREE.Mesh(new THREE.BoxGeometry(1.45, 1.2, 0.18), matVidrio);
    v2.position.set(wx, 5.05, D * 0.5 + 0.04);
    grupoEdif.add(v2);
    if (wx > -5) {
      const v1 = new THREE.Mesh(new THREE.BoxGeometry(1.45, 1.2, 0.18), matVidrio);
      v1.position.set(wx, 1.95, D * 0.5 + 0.04);
      grupoEdif.add(v1);
    }
  }
  for (const wz of [-2.8, 0.2, 3.0]) {
    const vl2 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.2, 1.5), matVidrio);
    vl2.position.set(-W * 0.5 - 0.04, 5.05, wz);
    const vl1 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.2, 1.5), matVidrio);
    vl1.position.set(-W * 0.5 - 0.04, 1.95, wz);
    grupoEdif.add(vl2, vl1);
  }

  // Entrada principal y franja verde policial
  const puerta = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.45, 0.25), matVidrio);
  puerta.position.set(-6.6, 1.35, D * 0.5 + 0.05);
  const franjaVerde = new THREE.Mesh(new THREE.BoxGeometry(W + 0.1, 0.22, D + 0.1), matVerde);
  franjaVerde.position.set(0, 3.05, 0);
  grupoEdif.add(puerta, franjaVerde);

  // Torre de comunicaciones blanca y roja detrás del edificio
  const torre = new THREE.Group();
  torre.position.set(-2.5, H + 0.12, -2.5);
  for (let s = 0; s < 6; s++) {
    const yS = s * 1.9 + 0.95;
    const radio = 0.68 - s * 0.07;
    const tramo = new THREE.Mesh(
      new THREE.CylinderGeometry(radio * 0.85, radio, 1.9, 4),
      s % 2 === 0 ? matRojoTorre : matBlancoSard
    );
    tramo.position.y = yS;
    tramo.rotation.y = Math.PI * 0.25;
    torre.add(tramo);
  }
  const pararrayos = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.06, 2.2, 6), matBlancoSard);
  pararrayos.position.y = 12.4;
  torre.add(pararrayos);
  grupoEdif.add(torre);

  // Conos naranjas frente a la estación sobre Carrera 18
  for (const kx of [-5.5, -1.5, 2.5, 6.5]) {
    const cono = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.68, 8), matCono);
    cono.position.set(kx, 0.34, 14.5);
    const baseC = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.06, 0.46), matGris);
    baseC.position.set(kx, 0.03, 14.5);
    grupoEdif.add(cono, baseC);
  }

  // Letrero POLICÍA NACIONAL separado para material emissivo
  const grupoLetrero = new THREE.Group();
  grupoLetrero.position.set(cx, baseY, cz);
  grupoLetrero.rotation.y = ang;
  const letreroFront = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 1.05), new THREE.MeshBasicMaterial());
  letreroFront.position.set(-2.5, 3.88, D * 0.5 + 0.26);
  const letreroLat = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 0.95), new THREE.MeshBasicMaterial());
  letreroLat.position.set(-W * 0.5 - 0.26, 3.88, 1.2);
  letreroLat.rotation.y = -Math.PI * 0.5;
  grupoLetrero.add(letreroFront, letreroLat);

  raiz.updateMatrixWorld(true);
  const pos = [], nor = [], col = [];
  raiz.traverse((o) => {
    if (!o.isMesh || !o.geometry) return;
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    g.applyMatrix4(o.matrixWorld);
    if (!g.attributes.normal) g.computeVertexNormals();
    const P = g.attributes.position;
    const N = g.attributes.normal;
    const c = o.material?.color || new THREE.Color(1, 1, 1);
    for (let i = 0; i < P.count; i++) {
      pos.push(P.getX(i), P.getY(i), P.getZ(i));
      nor.push(N.getX(i), N.getY(i), N.getZ(i));
      col.push(c.r, c.g, c.b);
    }
    g.dispose();
  });
  const geometria = new THREE.BufferGeometry();
  geometria.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geometria.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geometria.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geometria.computeBoundingSphere();

  grupoLetrero.updateMatrixWorld(true);
  const lPos = [], lNor = [], lUv = [];
  grupoLetrero.traverse((o) => {
    if (!o.isMesh || !o.geometry) return;
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    g.applyMatrix4(o.matrixWorld);
    if (!g.attributes.normal) g.computeVertexNormals();
    const P = g.attributes.position;
    const N = g.attributes.normal;
    const U = g.attributes.uv;
    for (let i = 0; i < P.count; i++) {
      lPos.push(P.getX(i), P.getY(i), P.getZ(i));
      lNor.push(N.getX(i), N.getY(i), N.getZ(i));
      lUv.push(U ? U.getX(i) : 0, U ? U.getY(i) : 0);
    }
    g.dispose();
  });
  const geometriaLetrero = new THREE.BufferGeometry();
  geometriaLetrero.setAttribute('position', new THREE.Float32BufferAttribute(lPos, 3));
  geometriaLetrero.setAttribute('normal', new THREE.Float32BufferAttribute(lNor, 3));
  geometriaLetrero.setAttribute('uv', new THREE.Float32BufferAttribute(lUv, 2));
  geometriaLetrero.computeBoundingSphere();

  // Colisión OBB del edificio principal
  const choques = [
    {
      x: cx,
      z: cz,
      hx: W * 0.5,
      hz: D * 0.5,
      yaw: ang,
      y0: baseY,
      y1: baseY + H,
    },
  ];

  // Posiciones de referencia mundial
  const alFrente = (u, v) => [cx + ux * u + vx * v, cz + uz * u + vz * v];
  return {
    geometria,
    geometriaLetrero,
    choques,
    frenteCarrera18: alFrente(0, 13.8),
  };
}
