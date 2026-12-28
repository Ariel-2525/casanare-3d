import * as THREE from 'three';
import { ANCHO_VIA_3D } from './mallas.js';
import { construirSegmentosViales } from './redVial.js';
import { cargarNivelFlota, crearMaterialFlota, distanciaLodCerca } from './flota.js';

const COLORES = [0xf4f6f8, 0xd5dbe2, 0x2c333c, 0x8d1f28, 0x1f4e79, 0xc4a15a, 0x3d6b4f];
const CLAVES = ['coupe', 'pickup', 'sedan'];

/**
 * Autos estacionados y motos de domicilio con la flota optimizada.
 * LOD cercano bajo 20 m en móvil y 25 m en PC; malla liviana más lejos.
 */
export class SistemaEstacionados {
  constructor(escena, mundo, calidad, envMap = null) {
    this.escena = escena;
    this.mundo = mundo;
    this.calidad = calidad;
    this.envMap = envMap;
    this.grupo = new THREE.Group();
    this.grupo.name = 'autos_estacionados';
    this.escena.add(this.grupo);
    this.capacidad = 24;
    this.autos = [];
    this.motos = [];
    this.lotes = new Map();
    this.mat = crearMaterialFlota(envMap);
    this._version = -1;
    this._cx = null;
    this._cz = null;
    this._listo = false;
    this._semilla = 90210;
    this._cargar();
  }

  _rand() {
    this._semilla = (this._semilla * 1664525 + 1013904223) >>> 0;
    return this._semilla / 4294967296;
  }

  _malla(geo) {
    if (!geo.attributes.aFreno) {
      geo = geo.clone();
      geo.setAttribute('aFreno', new THREE.InstancedBufferAttribute(new Float32Array(this.capacidad), 1));
    }
    const malla = new THREE.InstancedMesh(geo, this.mat, this.capacidad);
    malla.frustumCulled = false;
    malla.castShadow = Boolean(this.calidad.sombras);
    malla.receiveShadow = Boolean(this.calidad.sombras);
    malla.count = 0;
    malla.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const blanco = new THREE.Color(0xffffff);
    for (let k = 0; k < this.capacidad; k++) malla.setColorAt(k, blanco);
    this.grupo.add(malla);
    return malla;
  }

  async _cargar() {
    try {
      for (const clave of [...CLAVES, 'moto']) {
        const [cerca, lejos] = await Promise.all([cargarNivelFlota(clave, 'cerca'), cargarNivelFlota(clave, 'lejos')]);
        this.lotes.set(clave, { cerca: this._malla(cerca), lejos: this._malla(lejos) });
      }
      this._listo = this.lotes.size > 0;
    } catch {
      this._listo = false;
    }
  }

  cambiarCalidad(calidad) {
    this.calidad = calidad;
    for (const lod of this.lotes.values()) {
      lod.cerca.castShadow = Boolean(calidad.sombras);
      lod.lejos.castShadow = Boolean(calidad.sombras);
    }
  }

  establecerEntorno(envMap) {
    this.envMap = envMap;
    this.mat.envMap = envMap;
    this.mat.needsUpdate = true;
  }

  reiniciar() {
    this.autos.length = 0;
    this.motos.length = 0;
    this._version = -1;
  }

  resolverColisionJugador(x, z, radioJugador = 0.85) {
    let rx = x;
    let rz = z;
    for (const a of this.autos) {
      const rMin = radioJugador + 1.55;
      const dx = rx - a.x;
      const dz = rz - a.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < rMin * rMin) {
        const d = Math.sqrt(d2) || 0.01;
        const empuje = rMin - d + 0.03;
        rx += (dx / d) * empuje;
        rz += (dz / d) * empuje;
      }
    }
    return { x: rx, z: rz };
  }

  actualizar(focoX, focoZ) {
    if (!this._listo || !this.mundo.proyeccion || this.mundo.celdas.size === 0) return;
    const { cx, cz } = this.mundo.proyeccion.celdaDe(focoX, focoZ);
    if (this._version !== this.mundo.versionCeldas || this._cx !== cx || this._cz !== cz) {
      this._version = this.mundo.versionCeldas;
      this._cx = cx;
      this._cz = cz;
      this._focoX = focoX;
      this._focoZ = focoZ;
      this._repartir(focoX, focoZ);
      this._juntarMotos();
    }
    this._dibujar(focoX, focoZ);
  }

  _juntarMotos() {
    this.motos.length = 0;
    const candidatos = [];
    for (const celda of this.mundo.celdas.values()) {
      for (const sitio of celda.domicilios || []) {
        const c = Math.cos(sitio.rot || 0);
        const s = Math.sin(sitio.rot || 0);
        for (const lx of [0.18, 1.26]) {
          const x = sitio.x + lx * c;
          const z = sitio.z - lx * s;
          candidatos.push({ x, z, yaw: sitio.rot || 0 });
        }
      }
    }
    const focoX = this._focoX || 0;
    const focoZ = this._focoZ || 0;
    candidatos.sort((a, b) => ((a.x - focoX) ** 2 + (a.z - focoZ) ** 2) - ((b.x - focoX) ** 2 + (b.z - focoZ) ** 2));
    const tope = Math.min(this.capacidad, Math.max(6, this.calidad.maxEstacionados ?? 8));
    this.motos = candidatos.slice(0, tope);
  }

  _repartir(focoX, focoZ) {
    const celdas = [];
    for (const celda of this.mundo.celdas.values()) celdas.push(celda);
    const segmentos = construirSegmentosViales(
      celdas,
      this.mundo.proyeccion.celda,
      (t) => t === 'primaria' || t === 'secundaria' || t === 'terciaria' || t === 'residencial'
    );
    const tope = Math.min(this.capacidad, this.calidad.maxEstacionados ?? 8);
    const candidatos = [];
    for (const s of segmentos) {
      if (s.largo < 16) continue;
      const mx = (s.ax + s.bx) * 0.5;
      const mz = (s.az + s.bz) * 0.5;
      if ((mx - focoX) ** 2 + (mz - focoZ) ** 2 > 150 * 150) continue;
      const ux = (s.bx - s.ax) / s.largo;
      const uz = (s.bz - s.az) / s.largo;
      const ancho = ANCHO_VIA_3D[s.tipo] || 6.2;
      const lado = this._rand() < 0.5 ? 1 : -1;
      const off = ancho * 0.5 + 1.15;
      for (let d = 8; d < s.largo - 8; d += 22) {
        const x = s.ax + ux * d - uz * off * lado;
        const z = s.az + uz * d + ux * off * lado;
        if (this.mundo.puntoDentroDeEdificio(x, z, 1.2)) continue;
        candidatos.push({
          x,
          z,
          yaw: Math.atan2(-ux * lado, -uz * lado),
          clave: CLAVES[Math.floor(this._rand() * CLAVES.length)],
          color: COLORES[Math.floor(this._rand() * COLORES.length)],
        });
      }
    }
    candidatos.sort((a, b) => ((a.x - focoX) ** 2 + (a.z - focoZ) ** 2) - ((b.x - focoX) ** 2 + (b.z - focoZ) ** 2));
    this.autos = candidatos.slice(0, tope);
  }

  _dibujar(focoX, focoZ) {
    const lim = distanciaLodCerca(Boolean(this.calidad.esMovil));
    const conteo = new Map();
    const m4 = new THREE.Matrix4();
    const pos = new THREE.Vector3();
    const quat = new THREE.Quaternion();
    const esc = new THREE.Vector3(1, 1, 1);
    const euler = new THREE.Euler(0, 0, 0, 'YXZ');
    const color = new THREE.Color();
    for (const lod of this.lotes.values()) {
      lod.cerca.count = 0;
      lod.lejos.count = 0;
    }
    const poner = (clave, x, z, yaw, hex, moto) => {
      const lod = this.lotes.get(clave);
      if (!lod) return;
      const d2 = (x - focoX) ** 2 + (z - focoZ) ** 2;
      const cerca = moto ? d2 <= 60 * 60 : d2 <= lim * lim;
      const malla = cerca ? lod.cerca : lod.lejos;
      const slot = malla.count;
      if (slot >= this.capacidad) return;
      const y = this.mundo.alturaSuperficie(x, z, false);
      pos.set(x, y, z);
      euler.set(0, yaw, 0);
      quat.setFromEuler(euler);
      m4.compose(pos, quat, esc);
      malla.setMatrixAt(slot, m4);
      color.setHex(hex);
      malla.setColorAt(slot, color);
      malla.count = slot + 1;
      conteo.set(clave, (conteo.get(clave) || 0) + 1);
    };
    for (const a of this.autos) poner(a.clave, a.x, a.z, a.yaw, a.color, false);
    for (const m of this.motos) poner('moto', m.x, m.z, m.yaw, 0xf0f2f4, true);
    for (const lod of this.lotes.values()) {
      for (const malla of [lod.cerca, lod.lejos]) {
        malla.instanceMatrix.needsUpdate = true;
        if (malla.instanceColor) malla.instanceColor.needsUpdate = true;
        malla.visible = malla.count > 0;
      }
    }
  }

  disponer() {
    for (const lod of this.lotes.values()) {
      lod.cerca.dispose();
      lod.lejos.dispose();
    }
    this.lotes.clear();
    this.mat.dispose();
    this.escena.remove(this.grupo);
  }
}
