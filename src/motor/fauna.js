import * as THREE from 'three';
import { ANCHO_VIA_3D } from './mallas.js';
import { centroideAnillo, limitesAnillo, puntoEnAnillo } from './proyeccion.js';

const PELAJES_PERRO = [
  0xd49c58, // dorado llanero
  0x9a643b, // canela cálido
  0xe8dcc8, // crema claro
  0x594234, // café oscuro
  0xc8884c, // miel
];

const PELAJES_CAPIBARA = [
  0x8b6242, // café capibara clásico
  0x9c724c, // canela sabana
  0x78543a, // castaño húmedo
  0xa67c56, // dorado llanero
];

const PELAJES_ARDILLA = [
  0xb85c28, // rojizo canela
  0x9e542a, // castaño cálido
  0xc86e34, // naranja boscoso
];

const _cTmp = new THREE.Color();
const _mat4 = new THREE.Matrix4();
const _pos = new THREE.Vector3();
const _esc = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler(0, 0, 0, 'YXZ');

function fusionarGeos(partes, conColor = false) {
  const pos = [];
  const norm = [];
  const col = [];

  for (const item of partes) {
    const g = item.geo.index ? item.geo.toNonIndexed() : item.geo.clone();
    if (item.matriz) g.applyMatrix4(item.matriz);
    g.computeVertexNormals();
    const p = g.attributes.position;
    const n = g.attributes.normal;
    _cTmp.setHex(item.color ?? 0xffffff);
    for (let i = 0; i < p.count; i++) {
      pos.push(p.getX(i), p.getY(i), p.getZ(i));
      norm.push(n.getX(i), n.getY(i), n.getZ(i));
      if (conColor) col.push(_cTmp.r, _cTmp.g, _cTmp.b);
    }
    g.dispose();
  }

  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
  if (conColor) out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  out.computeBoundingSphere();
  return out;
}

/**
 * Geometrías esculpidas de fauna urbana y llanera (frente en -Z local).
 */
function crearGeometriasFauna() {
  // 1. Perro esculpido (cuerpo + patas + cabeza + orejas + collar + cola)
  const perroCuerpo = fusionarGeos(
    [
      // Torso cilíndrico orgánico
      {
        geo: new THREE.CapsuleGeometry(0.16, 0.42, 6, 10),
        matriz: new THREE.Matrix4()
          .makeTranslation(0, 0.42, 0.02)
          .multiply(new THREE.Matrix4().makeRotationX(Math.PI * 0.5)),
      },
      // Cuello y cabeza con hocico
      {
        geo: new THREE.CylinderGeometry(0.09, 0.12, 0.22, 8),
        matriz: new THREE.Matrix4()
          .makeTranslation(0, 0.54, -0.24)
          .multiply(new THREE.Matrix4().makeRotationX(0.35)),
      },
      {
        geo: new THREE.SphereGeometry(0.135, 10, 8),
        matriz: new THREE.Matrix4().makeTranslation(0, 0.65, -0.32),
      },
      {
        geo: new THREE.BoxGeometry(0.11, 0.09, 0.18),
        matriz: new THREE.Matrix4().makeTranslation(0, 0.62, -0.45),
      },
      // Orejas triangulares amigables
      {
        geo: new THREE.ConeGeometry(0.052, 0.12, 5),
        matriz: new THREE.Matrix4()
          .makeTranslation(-0.09, 0.74, -0.29)
          .multiply(new THREE.Matrix4().makeRotationZ(0.35)),
      },
      {
        geo: new THREE.ConeGeometry(0.052, 0.12, 5),
        matriz: new THREE.Matrix4()
          .makeTranslation(0.09, 0.74, -0.29)
          .multiply(new THREE.Matrix4().makeRotationZ(-0.35)),
      },
      // 4 patas ágiles
      {
        geo: new THREE.CapsuleGeometry(0.045, 0.24, 4, 6),
        matriz: new THREE.Matrix4().makeTranslation(-0.10, 0.18, -0.20),
      },
      {
        geo: new THREE.CapsuleGeometry(0.045, 0.24, 4, 6),
        matriz: new THREE.Matrix4().makeTranslation(0.10, 0.18, -0.20),
      },
      {
        geo: new THREE.CapsuleGeometry(0.048, 0.24, 4, 6),
        matriz: new THREE.Matrix4().makeTranslation(-0.10, 0.18, 0.22),
      },
      {
        geo: new THREE.CapsuleGeometry(0.048, 0.24, 4, 6),
        matriz: new THREE.Matrix4().makeTranslation(0.10, 0.18, 0.22),
      },
      // Cola erguida curva
      {
        geo: new THREE.CapsuleGeometry(0.036, 0.24, 4, 6),
        matriz: new THREE.Matrix4()
          .makeTranslation(0, 0.56, 0.36)
          .multiply(new THREE.Matrix4().makeRotationX(-0.68)),
      },
    ],
    false
  );

  const perroDetalle = fusionarGeos(
    [
      // Nariz negra y ojos
      {
        geo: new THREE.SphereGeometry(0.032, 6, 6),
        matriz: new THREE.Matrix4().makeTranslation(0, 0.64, -0.54),
        color: 0x15181c,
      },
      {
        geo: new THREE.SphereGeometry(0.022, 6, 6),
        matriz: new THREE.Matrix4().makeTranslation(-0.065, 0.68, -0.42),
        color: 0x15181c,
      },
      {
        geo: new THREE.SphereGeometry(0.022, 6, 6),
        matriz: new THREE.Matrix4().makeTranslation(0.065, 0.68, -0.42),
        color: 0x15181c,
      },
      // Collar rojo vibrante
      {
        geo: new THREE.TorusGeometry(0.115, 0.024, 6, 12),
        matriz: new THREE.Matrix4()
          .makeTranslation(0, 0.52, -0.22)
          .multiply(new THREE.Matrix4().makeRotationX(Math.PI * 0.42)),
        color: 0xe6352e,
      },
    ],
    true
  );

  // 2. Capibara / Chigüiro llanero (cuerpo robusto, cabeza cuadrada característica, orejitas redondas)
  const capibaraCuerpo = fusionarGeos(
    [
      // Cuerpo regordete tipo barril
      {
        geo: new THREE.CapsuleGeometry(0.27, 0.44, 6, 12),
        matriz: new THREE.Matrix4()
          .makeTranslation(0, 0.44, 0.06)
          .multiply(new THREE.Matrix4().makeRotationX(Math.PI * 0.5))
          .multiply(new THREE.Matrix4().makeScale(1.06, 1.0, 0.96)),
      },
      // Cuello grueso y cabeza cuadrada/rectangular típica del chigüiro
      {
        geo: new THREE.BoxGeometry(0.24, 0.24, 0.34),
        matriz: new THREE.Matrix4()
          .makeTranslation(0, 0.57, -0.44)
          .multiply(new THREE.Matrix4().makeRotationX(0.10)),
      },
      {
        geo: new THREE.SphereGeometry(0.155, 10, 8),
        matriz: new THREE.Matrix4()
          .makeTranslation(0, 0.58, -0.32)
          .multiply(new THREE.Matrix4().makeScale(0.95, 0.92, 1.05)),
      },
      // Orejitas redondas pequeñas arriba de la cabeza
      {
        geo: new THREE.SphereGeometry(0.044, 6, 6),
        matriz: new THREE.Matrix4().makeTranslation(-0.105, 0.72, -0.32),
      },
      {
        geo: new THREE.SphereGeometry(0.044, 6, 6),
        matriz: new THREE.Matrix4().makeTranslation(0.105, 0.72, -0.32),
      },
      // 4 patas cortas y firmes
      {
        geo: new THREE.CylinderGeometry(0.062, 0.052, 0.30, 7),
        matriz: new THREE.Matrix4().makeTranslation(-0.15, 0.15, -0.18),
      },
      {
        geo: new THREE.CylinderGeometry(0.062, 0.052, 0.30, 7),
        matriz: new THREE.Matrix4().makeTranslation(0.15, 0.15, -0.18),
      },
      {
        geo: new THREE.CylinderGeometry(0.068, 0.056, 0.30, 7),
        matriz: new THREE.Matrix4().makeTranslation(-0.16, 0.15, 0.26),
      },
      {
        geo: new THREE.CylinderGeometry(0.068, 0.056, 0.30, 7),
        matriz: new THREE.Matrix4().makeTranslation(0.16, 0.15, 0.26),
      },
    ],
    false
  );

  const capibaraDetalle = fusionarGeos(
    [
      // Hocico oscuro y ojitos tranquilos característicos
      {
        geo: new THREE.BoxGeometry(0.18, 0.11, 0.05),
        matriz: new THREE.Matrix4().makeTranslation(0, 0.53, -0.61),
        color: 0x2d221c,
      },
      {
        geo: new THREE.SphereGeometry(0.024, 6, 6),
        matriz: new THREE.Matrix4().makeTranslation(-0.11, 0.64, -0.44),
        color: 0x161412,
      },
      {
        geo: new THREE.SphereGeometry(0.024, 6, 6),
        matriz: new THREE.Matrix4().makeTranslation(0.11, 0.64, -0.44),
        color: 0x161412,
      },
    ],
    true
  );

  // 3. Ardilla ágil de parque (cuerpo pequeño + gran cola esponjosa curva levantada)
  const ardillaCuerpo = fusionarGeos(
    [
      {
        geo: new THREE.CapsuleGeometry(0.095, 0.18, 5, 8),
        matriz: new THREE.Matrix4()
          .makeTranslation(0, 0.18, 0)
          .multiply(new THREE.Matrix4().makeRotationX(Math.PI * 0.44)),
      },
      {
        geo: new THREE.SphereGeometry(0.088, 8, 8),
        matriz: new THREE.Matrix4().makeTranslation(0, 0.28, -0.16),
      },
      // Orejitas puntiagudas
      {
        geo: new THREE.ConeGeometry(0.032, 0.075, 5),
        matriz: new THREE.Matrix4().makeTranslation(-0.05, 0.36, -0.14),
      },
      {
        geo: new THREE.ConeGeometry(0.032, 0.075, 5),
        matriz: new THREE.Matrix4().makeTranslation(0.05, 0.36, -0.14),
      },
      // Gran cola esponjosa en curva elegante hacia arriba
      {
        geo: new THREE.CapsuleGeometry(0.075, 0.20, 5, 8),
        matriz: new THREE.Matrix4()
          .makeTranslation(0, 0.32, 0.20)
          .multiply(new THREE.Matrix4().makeRotationX(-0.55)),
      },
      {
        geo: new THREE.SphereGeometry(0.098, 8, 8),
        matriz: new THREE.Matrix4().makeTranslation(0, 0.46, 0.24),
      },
      // Patas traseras fuertes para saltar
      {
        geo: new THREE.SphereGeometry(0.062, 6, 6),
        matriz: new THREE.Matrix4().makeTranslation(-0.07, 0.08, 0.07),
      },
      {
        geo: new THREE.SphereGeometry(0.062, 6, 6),
        matriz: new THREE.Matrix4().makeTranslation(0.07, 0.08, 0.07),
      },
    ],
    false
  );

  return { perroCuerpo, perroDetalle, capibaraCuerpo, capibaraDetalle, ardillaCuerpo };
}

function interpolarAngulo(a, b, t) {
  let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

export class SistemaFauna {
  constructor(escena, mundo, calidad) {
    this.escena = escena;
    this.mundo = mundo;
    this.calidad = calidad;

    this.grupo = new THREE.Group();
    this.grupo.name = 'fauna_urbana_llanera';
    this.escena.add(this.grupo);

    this.capPerros = 26;
    this.capCapibaras = 24;
    this.capArdillas = 22;
    this.objetivoTotal = calidad.maxFauna ?? 34;

    this.geos = crearGeometriasFauna();
    this.matPelaje = new THREE.MeshLambertMaterial({ color: 0xffffff });
    this.matDetalle = new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true });

    this.instPerro = new THREE.InstancedMesh(this.geos.perroCuerpo, this.matPelaje, this.capPerros);
    this.instPerroDet = new THREE.InstancedMesh(this.geos.perroDetalle, this.matDetalle, this.capPerros);
    this.instCapibara = new THREE.InstancedMesh(this.geos.capibaraCuerpo, this.matPelaje, this.capCapibaras);
    this.instCapibaraDet = new THREE.InstancedMesh(this.geos.capibaraDetalle, this.matDetalle, this.capCapibaras);
    this.instArdilla = new THREE.InstancedMesh(this.geos.ardillaCuerpo, this.matPelaje, this.capArdillas);

    this.todasInst = [
      this.instPerro,
      this.instPerroDet,
      this.instCapibara,
      this.instCapibaraDet,
      this.instArdilla,
    ];

    for (const im of this.todasInst) {
      im.frustumCulled = false;
      im.castShadow = Boolean(calidad.sombras);
      im.count = 0;
      this.grupo.add(im);
    }

    _cTmp.setHex(0xffffff);
    for (let i = 0; i < this.capPerros; i++) this.instPerro.setColorAt(i, _cTmp);
    for (let i = 0; i < this.capCapibaras; i++) this.instCapibara.setColorAt(i, _cTmp);
    for (let i = 0; i < this.capArdillas; i++) this.instArdilla.setColorAt(i, _cTmp);

    this.parques = [];
    this.tramosAcera = [];
    this.perros = [];
    this.capibaras = [];
    this.ardillas = [];

    this._versionRed = -1;
    this._centroCx = null;
    this._centroCz = null;
    this._cooldownRed = 0;
    this._semilla = 9091;
  }

  _rand() {
    this._semilla = (this._semilla * 1664525 + 1013904223) >>> 0;
    return this._semilla / 4294967296;
  }

  cambiarCalidad(nuevaCalidad) {
    this.calidad = nuevaCalidad;
    this.objetivoTotal = nuevaCalidad.maxFauna ?? 34;
    for (const im of this.todasInst) {
      im.castShadow = Boolean(nuevaCalidad.sombras);
    }
  }

  reiniciar() {
    this.perros.length = 0;
    this.capibaras.length = 0;
    this.ardillas.length = 0;
    this.parques.length = 0;
    this.tramosAcera.length = 0;
    this._versionRed = -1;
    this._centroCx = null;
    this._centroCz = null;
    this._ocultarInstancias();
  }

  _ocultarInstancias() {
    for (const im of this.todasInst) im.count = 0;
  }

  _reconstruirHabitats(focoX, focoZ) {
    this.parques.length = 0;
    this.tramosAcera.length = 0;
    if (!this.mundo.proyeccion || this.mundo.celdas.size === 0) return;

    const { cx, cz } = this.mundo.proyeccion.celdaDe(focoX, focoZ);
    this._centroCx = cx;
    this._centroCz = cz;
    this._versionRed = this.mundo.versionCeldas;

    for (let dx = -2; dx <= 2; dx++) {
      for (let dz = -2; dz <= 2; dz++) {
        const celda = this.mundo.celdas.get(`${cx + dx}_${cz + dz}`);
        if (!celda) continue;

        for (const [tipo, anillo] of celda.parques || []) {
          if (tipo !== 'parque' && tipo !== 'verde' && tipo !== 'plaza') continue;
          if (!anillo || anillo.length < 3) continue;
          const b = limitesAnillo(anillo);
          const span = Math.max(b.maxX - b.minX, b.maxZ - b.minZ);
          if (span < 10) continue;
          const c = centroideAnillo(anillo);
          this.parques.push({ tipo, anillo, bounds: b, cx: c.x, cz: c.z });
        }

        for (const [tipo, , pts] of celda.vias || []) {
          if (!pts || pts.length < 2) continue;
          if (tipo !== 'primaria' && tipo !== 'secundaria' && tipo !== 'terciaria' && tipo !== 'residencial') {
            continue;
          }
          const despl = (ANCHO_VIA_3D[tipo] || 6.2) * 0.5 + 1.05;
          for (let i = 0; i < pts.length - 1; i++) {
            const ax = pts[i][0], az = pts[i][1];
            const bx = pts[i + 1][0], bz = pts[i + 1][1];
            const l = Math.hypot(bx - ax, bz - az);
            if (l < 8) continue;
            const ux = (bx - ax) / l;
            const uz = (bz - az) / l;
            const nx = -uz * despl;
            const nz = ux * despl;
            this.tramosAcera.push({ x0: ax + nx, z0: az + nz, ux, uz, largo: l });
            this.tramosAcera.push({ x0: ax - nx, z0: az - nz, ux, uz, largo: l });
          }
        }
      }
    }
  }

  _puntoAleatorioEnParque(parque) {
    const b = parque.bounds;
    for (let i = 0; i < 12; i++) {
      const px = b.minX + this._rand() * (b.maxX - b.minX);
      const pz = b.minZ + this._rand() * (b.maxZ - b.minZ);
      if (!puntoEnAnillo(px, pz, parque.anillo)) continue;
      if (this.mundo.puntoDentroDeEdificio(px, pz, 0.8)) continue;
      return { x: px, z: pz };
    }
    return { x: parque.cx, z: parque.cz };
  }

  _elegirParqueCercano(focoX, focoZ) {
    if (this.parques.length === 0) return null;
    // Priorizar parques cercanos al jugador (dentro de 145 m)
    const cercanos = [];
    for (let i = 0; i < this.parques.length; i++) {
      const p = this.parques[i];
      const d2 = (p.cx - focoX) ** 2 + (p.cz - focoZ) ** 2;
      if (d2 < 155 * 155) cercanos.push(p);
    }
    const pool = cercanos.length > 0 ? cercanos : this.parques;
    return pool[Math.floor(this._rand() * pool.length)];
  }

  _crearAnimalParque(especie, focoX, focoZ) {
    const parque = this._elegirParqueCercano(focoX, focoZ);
    if (!parque) return null;
    const ini = this._puntoAleatorioEnParque(parque);
    const meta = this._puntoAleatorioEnParque(parque);

    const esCapibara = especie === 'capibara';
    const esArdilla = especie === 'ardilla';
    const pelajes = esCapibara ? PELAJES_CAPIBARA : esArdilla ? PELAJES_ARDILLA : PELAJES_PERRO;

    return {
      especie,
      parque,
      x: ini.x,
      y: this.mundo.alturaTerreno(ini.x, ini.z) + 0.21,
      z: ini.z,
      metaX: meta.x,
      metaZ: meta.z,
      yaw: Math.atan2(-(meta.x - ini.x), -(meta.z - ini.z)),
      vel: esCapibara
        ? 0.58 + this._rand() * 0.35
        : esArdilla
          ? 2.25 + this._rand() * 0.95
          : 1.55 + this._rand() * 0.65,
      fase: this._rand() * Math.PI * 2,
      escala: esCapibara
        ? 0.92 + this._rand() * 0.26
        : esArdilla
          ? 0.85 + this._rand() * 0.25
          : 0.82 + this._rand() * 0.28,
      pelaje: pelajes[Math.floor(this._rand() * pelajes.length)],
      pausa: this._rand() * 2.5,
      enAcera: false,
    };
  }

  _crearPerroAcera(focoX, focoZ) {
    if (this.tramosAcera.length === 0) return null;
    for (let i = 0; i < 12; i++) {
      const tr = this.tramosAcera[Math.floor(this._rand() * this.tramosAcera.length)];
      const s = this._rand() * tr.largo;
      const x = tr.x0 + tr.ux * s;
      const z = tr.z0 + tr.uz * s;
      const d2 = (x - focoX) ** 2 + (z - focoZ) ** 2;
      if (d2 < 8 * 8 || d2 > 145 * 145) continue;
      if (this.mundo.puntoDentroDeEdificio(x, z, 0.5)) continue;
      const dir = this._rand() > 0.5 ? 1 : -1;
      return {
        especie: 'perro',
        parque: null,
        tramo: tr,
        s,
        dir,
        x,
        y: this.mundo.alturaTerreno(x, z) + 0.41,
        z,
        yaw: Math.atan2(-(tr.ux * dir), -(tr.uz * dir)),
        vel: 1.45 + this._rand() * 0.65,
        fase: this._rand() * Math.PI * 2,
        escala: 0.80 + this._rand() * 0.28,
        pelaje: PELAJES_PERRO[Math.floor(this._rand() * PELAJES_PERRO.length)],
        pausa: 0,
        enAcera: true,
      };
    }
    return null;
  }

  _actualizarListaAnimales(lista, dt, focoX, focoZ, jugador) {
    const maxDespawn2 = 190 * 190;
    for (let i = lista.length - 1; i >= 0; i--) {
      const a = lista[i];
      if ((a.x - focoX) ** 2 + (a.z - focoZ) ** 2 > maxDespawn2) {
        lista.splice(i, 1);
        continue;
      }

      if (a.pausa > 0) {
        a.pausa -= dt;
        // Las capibaras cabecean tranquilamente pastando; los perros mueven el cuerpo/cola
        a.fase += dt * (a.especie === 'capibara' ? 2.2 : 5.0);
        continue;
      }

      if (a.enAcera && a.tramo) {
        a.s += a.vel * a.dir * dt;
        if (a.s <= 0.5 || a.s >= a.tramo.largo - 0.5) {
          a.dir = -a.dir;
          a.pausa = 1.2 + this._rand() * 2.2;
        }
        const nx = a.tramo.x0 + a.tramo.ux * a.s;
        const nz = a.tramo.z0 + a.tramo.uz * a.s;
        a.x = THREE.MathUtils.lerp(a.x, nx, Math.min(1, dt * 8));
        a.z = THREE.MathUtils.lerp(a.z, nz, Math.min(1, dt * 8));
        a.y = this.mundo.alturaTerreno(a.x, a.z) + 0.41;
        a.yaw = interpolarAngulo(a.yaw, Math.atan2(-(a.tramo.ux * a.dir), -(a.tramo.uz * a.dir)), Math.min(1, dt * 8));
        a.fase += a.vel * dt * 5.2;
        continue;
      }

      // Movimiento libre orgánico dentro del parque
      const dx = a.metaX - a.x;
      const dz = a.metaZ - a.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 1.2) {
        const nuevo = this._puntoAleatorioEnParque(a.parque);
        a.metaX = nuevo.x;
        a.metaZ = nuevo.z;
        a.pausa =
          a.especie === 'capibara'
            ? 2.2 + this._rand() * 4.5
            : a.especie === 'ardilla'
              ? 0.9 + this._rand() * 2.2
              : 1.0 + this._rand() * 2.6;
        continue;
      }

      let vel = a.vel;
      // Si el jugador se acerca mucho a una ardilla, da un pique rápido; el capibara sigue súper tranquilo
      if (jugador && a.especie === 'ardilla') {
        const dJ2 = (jugador.x - a.x) ** 2 + (jugador.z - a.z) ** 2;
        if (dJ2 < 5.0 * 5.0) vel *= 1.65;
      }

      const paso = Math.min(dist, vel * dt);
      const nx = a.x + (dx / dist) * paso;
      const nz = a.z + (dz / dist) * paso;
      if (!this.mundo.puntoDentroDeEdificio(nx, nz, 0.45)) {
        a.x = nx;
        a.z = nz;
      } else {
        const nuevo = this._puntoAleatorioEnParque(a.parque);
        a.metaX = nuevo.x;
        a.metaZ = nuevo.z;
      }
      a.y = this.mundo.alturaTerreno(a.x, a.z) + 0.21;
      a.yaw = interpolarAngulo(a.yaw, Math.atan2(-dx, -dz), Math.min(1, dt * 7));
      a.fase += vel * dt * (a.especie === 'ardilla' ? 7.5 : a.especie === 'capibara' ? 3.8 : 5.4);
    }
  }

  actualizar(dt, focoX, focoZ, jugador = null, camaraY = 10) {
    if (!this.mundo.manifest || this.mundo.celdas.size === 0) return;

    if (camaraY > 420) {
      this._ocultarInstancias();
      return;
    }

    this._cooldownRed -= dt;
    const celdaFoco = this.mundo.proyeccion
      ? this.mundo.proyeccion.celdaDe(focoX, focoZ)
      : { cx: 0, cz: 0 };
    const cambioCelda =
      this._centroCx === null ||
      Math.abs(celdaFoco.cx - this._centroCx) >= 1 ||
      Math.abs(celdaFoco.cz - this._centroCz) >= 1;

    if ((this._versionRed !== this.mundo.versionCeldas || cambioCelda) && this._cooldownRed <= 0) {
      this._reconstruirHabitats(focoX, focoZ);
      this._cooldownRed = 0.7;
    }

    const metaCapibaras = Math.min(this.capCapibaras, Math.round(this.objetivoTotal * 0.36));
    const metaPerros = Math.min(this.capPerros, Math.round(this.objetivoTotal * 0.36));
    const metaArdillas = Math.min(this.capArdillas, Math.round(this.objetivoTotal * 0.28));

    if (this.parques.length > 0) {
      let c = 0;
      while (this.capibaras.length < metaCapibaras && c < 8) {
        const a = this._crearAnimalParque('capibara', focoX, focoZ);
        if (!a) break;
        this.capibaras.push(a);
        c++;
      }
      c = 0;
      while (this.ardillas.length < metaArdillas && c < 8) {
        const a = this._crearAnimalParque('ardilla', focoX, focoZ);
        if (!a) break;
        this.ardillas.push(a);
        c++;
      }
    }

    let cp = 0;
    while (this.perros.length < metaPerros && cp < 8) {
      const a =
        this.parques.length > 0 && this._rand() < 0.55
          ? this._crearAnimalParque('perro', focoX, focoZ)
          : this._crearPerroAcera(focoX, focoZ);
      if (!a) break;
      this.perros.push(a);
      cp++;
    }

    this._actualizarListaAnimales(this.perros, dt, focoX, focoZ, jugador);
    this._actualizarListaAnimales(this.capibaras, dt, focoX, focoZ, jugador);
    this._actualizarListaAnimales(this.ardillas, dt, focoX, focoZ, jugador);

    // 1. Renderizar perros
    const nPerros = Math.min(this.perros.length, this.capPerros);
    for (let i = 0; i < nPerros; i++) {
      const a = this.perros[i];
      const mov = a.pausa <= 0 ? 1 : 0;
      const salto = Math.abs(Math.sin(a.fase)) * 0.05 * mov;
      const balanceo = Math.sin(a.fase) * (mov ? 0.08 : 0.03);
      _euler.set(Math.sin(a.fase) * 0.06 * mov, a.yaw, balanceo);
      _quat.setFromEuler(_euler);
      _pos.set(a.x, a.y + salto, a.z);
      _esc.set(a.escala, a.escala, a.escala);
      _mat4.compose(_pos, _quat, _esc);
      this.instPerro.setMatrixAt(i, _mat4);
      this.instPerroDet.setMatrixAt(i, _mat4);
      _cTmp.setHex(a.pelaje);
      this.instPerro.setColorAt(i, _cTmp);
    }
    this.instPerro.count = nPerros;
    this.instPerroDet.count = nPerros;

    // 2. Renderizar capibaras (chigüiros)
    const nCap = Math.min(this.capibaras.length, this.capCapibaras);
    for (let i = 0; i < nCap; i++) {
      const a = this.capibaras[i];
      const mov = a.pausa <= 0 ? 1 : 0;
      const cabeceo = mov ? Math.sin(a.fase) * 0.03 : 0.14 + Math.sin(a.fase) * 0.05; // pasta agachando un poco la cabeza
      const pasoY = Math.abs(Math.sin(a.fase)) * 0.025 * mov;
      _euler.set(-cabeceo, a.yaw, Math.sin(a.fase) * 0.04 * mov);
      _quat.setFromEuler(_euler);
      _pos.set(a.x, a.y + pasoY, a.z);
      _esc.set(a.escala, a.escala, a.escala);
      _mat4.compose(_pos, _quat, _esc);
      this.instCapibara.setMatrixAt(i, _mat4);
      this.instCapibaraDet.setMatrixAt(i, _mat4);
      _cTmp.setHex(a.pelaje);
      this.instCapibara.setColorAt(i, _cTmp);
    }
    this.instCapibara.count = nCap;
    this.instCapibaraDet.count = nCap;

    // 3. Renderizar ardillas (saltitos ágiles)
    const nArd = Math.min(this.ardillas.length, this.capArdillas);
    for (let i = 0; i < nArd; i++) {
      const a = this.ardillas[i];
      const mov = a.pausa <= 0 ? 1 : 0;
      const brinco = Math.abs(Math.sin(a.fase)) * 0.16 * mov;
      const pitch = mov ? Math.cos(a.fase) * 0.24 : 0.12;
      _euler.set(pitch, a.yaw, 0);
      _quat.setFromEuler(_euler);
      _pos.set(a.x, a.y + brinco, a.z);
      _esc.set(a.escala, a.escala, a.escala);
      _mat4.compose(_pos, _quat, _esc);
      this.instArdilla.setMatrixAt(i, _mat4);
      _cTmp.setHex(a.pelaje);
      this.instArdilla.setColorAt(i, _cTmp);
    }
    this.instArdilla.count = nArd;

    for (const im of this.todasInst) {
      if (im.count > 0) im.instanceMatrix.needsUpdate = true;
    }
    for (const im of [this.instPerro, this.instCapibara, this.instArdilla]) {
      if (im.count > 0 && im.instanceColor) im.instanceColor.needsUpdate = true;
    }
  }

  disponer() {
    this.reiniciar();
    for (const g of Object.values(this.geos)) g.dispose();
    this.matPelaje.dispose();
    this.matDetalle.dispose();
    this.escena.remove(this.grupo);
  }
}
