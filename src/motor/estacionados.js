import * as THREE from 'three';
import { ANCHO_VIA_3D } from './mallas.js';
import { cargarPartesVehiculoHeroe } from './modelos3d.js';
import { construirSegmentosViales } from './redVial.js';

const COLORES = [0xf4f6f8, 0xd5dbe2, 0x2c333c, 0x8d1f28, 0x1f4e79, 0xc4a15a, 0x3d6b4f];
const CLAVES = ['auto_deportivo', 'auto_camioneta'];

/**
 * Autos estacionados junto al sardinel, con el mismo GLB detallado que el vehículo conducido.
 * Se reciclan alrededor del jugador y respetan el tope de calidad.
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
    this.lotes = new Map();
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

  async _cargar() {
    for (const clave of CLAVES) {
      try {
        const res = await cargarPartesVehiculoHeroe(clave, this.envMap);
        if (!res) continue;
        const partes = res.partes.map((p) => {
          const malla = new THREE.InstancedMesh(p.geo, p.mat, this.capacidad);
          malla.frustumCulled = false;
          malla.castShadow = Boolean(this.calidad.sombras);
          malla.receiveShadow = Boolean(this.calidad.sombras);
          malla.count = 0;
          malla.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
          this.grupo.add(malla);
          return { malla, pintura: p.pintura };
        });
        this.lotes.set(clave, partes);
      } catch {
        // Sin GLB no se colocan cajas de reemplazo: el tráfico ya cubre la calle.
      }
    }
    this._listo = this.lotes.size > 0;
  }

  cambiarCalidad(calidad) {
    this.calidad = calidad;
    for (const partes of this.lotes.values()) {
      for (const p of partes) {
        p.malla.castShadow = Boolean(calidad.sombras);
        p.malla.receiveShadow = Boolean(calidad.sombras);
      }
    }
  }

  establecerEntorno(envMap) {
    this.envMap = envMap;
    for (const partes of this.lotes.values()) {
      for (const p of partes) {
        if (p.malla.material) {
          p.malla.material.envMap = envMap;
          p.malla.material.needsUpdate = true;
        }
      }
    }
  }

  reiniciar() {
    this.autos.length = 0;
    this._version = -1;
    this._dibujar();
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
    if (this._version === this.mundo.versionCeldas && this._cx === cx && this._cz === cz) return;
    this._version = this.mundo.versionCeldas;
    this._cx = cx;
    this._cz = cz;
    this._repartir(focoX, focoZ);
    this._dibujar();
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
          clave: CLAVES[this._rand() < 0.45 ? 1 : 0],
          color: COLORES[Math.floor(this._rand() * COLORES.length)],
        });
      }
    }
    candidatos.sort((a, b) => ((a.x - focoX) ** 2 + (a.z - focoZ) ** 2) - ((b.x - focoX) ** 2 + (b.z - focoZ) ** 2));
    this.autos = candidatos.slice(0, tope);
  }

  _dibujar() {
    const conteo = new Map();
    const m4 = new THREE.Matrix4();
    const pos = new THREE.Vector3();
    const quat = new THREE.Quaternion();
    const esc = new THREE.Vector3(1, 1, 1);
    const euler = new THREE.Euler(0, 0, 0, 'YXZ');
    const color = new THREE.Color();
    for (const partes of this.lotes.values()) {
      for (const p of partes) p.malla.count = 0;
    }
    for (const a of this.autos) {
      const partes = this.lotes.get(a.clave);
      if (!partes) continue;
      const slot = conteo.get(a.clave) || 0;
      if (slot >= this.capacidad) continue;
      conteo.set(a.clave, slot + 1);
      const y = this.mundo.alturaSuperficie(a.x, a.z, false);
      pos.set(a.x, y, a.z);
      euler.set(0, a.yaw, 0);
      quat.setFromEuler(euler);
      m4.compose(pos, quat, esc);
      color.setHex(a.color);
      for (const p of partes) {
        p.malla.setMatrixAt(slot, m4);
        if (p.pintura) p.malla.setColorAt(slot, color);
        p.malla.count = slot + 1;
      }
    }
    for (const partes of this.lotes.values()) {
      for (const p of partes) {
        p.malla.instanceMatrix.needsUpdate = true;
        if (p.malla.instanceColor) p.malla.instanceColor.needsUpdate = true;
        p.malla.visible = p.malla.count > 0;
      }
    }
  }

  disponer() {
    for (const partes of this.lotes.values()) {
      for (const p of partes) p.malla.dispose();
    }
    this.lotes.clear();
    this.escena.remove(this.grupo);
  }
}
