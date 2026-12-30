import { enZonaIntercambiador, INTERCAMBIADOR } from './intercambiador.js';
import * as THREE from 'three';
import { CAJA_FLOTA, resolverOBB2D } from './colisiones.js';
import { ANCHO_VIA_3D } from './mallas.js';
import { construirSegmentosViales } from './redVial.js';

const COLORES = [0xd5dbe2, 0x2c333c, 0xa3262f, 0x1f5a94, 0xc4a15a, 0x2f7a55, 0xf0f2f4, 0x6b7785];
const COLORES_MOTO = [0xff621f, 0x1db863, 0xe62b2b, 0xf4bc24, 0x2284e8];
const CLAVES = ['coupe', 'pickup', 'sedan', 'suv', 'furgon'];
const NOMBRES = {
  sedan: 'Sedán Urbano',
  pickup: 'Camioneta 4×4',
  coupe: 'Coupé GT',
  suv: 'SUV Urbana',
  furgon: 'Furgón Urbano',
  moto: 'Moto Express',
};
const PERFIL = {
  sedan: 'auto',
  pickup: 'camioneta',
  coupe: 'deportivo',
  suv: 'camioneta',
  furgon: 'furgon',
  moto: 'moto',
};
const VEL = { sedan: 21, pickup: 20.5, coupe: 26.5, suv: 21, furgon: 18, moto: 23 };

function claveToma(x, z) {
  return `${Math.round(x * 2) / 2},${Math.round(z * 2) / 2}`;
}

export function estiloEstacionado(o) {
  const clave = o.clave || 'sedan';
  return {
    nombre: NOMBRES[clave] || 'Vehículo',
    perfil: PERFIL[clave] || 'auto',
    color: o.color,
    velMax: VEL[clave] || 20,
    esTaxi: false,
    flota: clave,
  };
}

function hash(x, z, k = 0) {
  const h = Math.sin(Math.round(x) * 12.9898 + Math.round(z) * 78.233 + k * 37.719) * 43758.5453;
  return h - Math.floor(h);
}

function matrizDe(o, y) {
  const q = new THREE.Quaternion().setFromAxisAngle(THREE.Object3D.DEFAULT_UP, o.yaw);
  o.matriz = new THREE.Matrix4().compose(new THREE.Vector3(o.x, y, o.z), q, new THREE.Vector3(1, 1, 1));
  return o;
}

/**
 * Autos estacionados y motos de domicilio. Se dibujan en el mismo lote instanciado
 * del tráfico y su posición, modelo y color son estables por coordenada.
 */
export class SistemaEstacionados {
  constructor(escena, mundo, calidad, envMap = null) {
    this.escena = escena;
    this.mundo = mundo;
    this.calidad = calidad;
    this.envMap = envMap;
    this.capacidad = 24;
    this.autos = [];
    this.motos = [];
    this.tomados = new Set();
    this._version = -1;
    this._cx = null;
    this._cz = null;
  }

  cambiarCalidad(calidad) {
    this.calidad = calidad;
    this._version = -1;
  }

  establecerEntorno(envMap) {
    this.envMap = envMap;
  }

  reiniciar() {
    this.autos.length = 0;
    this.motos.length = 0;
    this.tomados.clear();
    this._version = -1;
  }

  resolverColisionJugador(x, z, radioJugador = 0.85, yawJugador = null, cajaJugador = null) {
    let rx = x;
    let rz = z;
    let choco = false;
    const usarOBB = Array.isArray(cajaJugador) && yawJugador !== null;
    for (let paso = 0; paso < 2; paso++) {
      let toco = false;
      for (const lista of [this.autos, this.motos]) {
        for (const a of lista) {
          if (usarOBB) {
            const cA = CAJA_FLOTA[a.clave] || CAJA_FLOTA.sedan;
            const hit = resolverOBB2D(rx, rz, cajaJugador[0], cajaJugador[1], yawJugador, a.x, a.z, cA[0], cA[1], a.yaw || 0);
            if (hit) {
              const empuje = hit.pen + 0.04;
              rx += hit.nx * empuje;
              rz += hit.nz * empuje;
              toco = true;
              choco = true;
            }
          } else {
            const rMin = radioJugador + (a.clave === 'moto' ? 0.78 : 1.72);
            const dx = rx - a.x;
            const dz = rz - a.z;
            const d2 = dx * dx + dz * dz;
            if (d2 < rMin * rMin) {
              const d = Math.sqrt(d2) || 0.01;
              const empuje = rMin - d + 0.03;
              rx += (dx / d) * empuje;
              rz += (dz / d) * empuje;
              toco = true;
              choco = true;
            }
          }
        }
      }
      if (!toco) break;
    }
    return { x: rx, z: rz, choco };
  }

  buscarCercano(x, z, radioMax = 8.5) {
    let mejor = null;
    let mejorD2 = radioMax * radioMax;
    let lista = null;
    let indice = -1;
    for (const nombre of ['autos', 'motos']) {
      const arr = this[nombre];
      for (let i = 0; i < arr.length; i++) {
        const o = arr[i];
        const d2 = (o.x - x) ** 2 + (o.z - z) ** 2;
        if (d2 < mejorD2) {
          mejorD2 = d2;
          mejor = o;
          lista = nombre;
          indice = i;
        }
      }
    }
    if (!mejor) return null;
    return {
      origen: 'calle',
      lista,
      indice,
      distancia: Math.sqrt(mejorD2),
      x: mejor.x,
      y: mejor.matriz ? mejor.matriz.elements[13] : 0,
      z: mejor.z,
      yaw: mejor.yaw,
      clave: mejor.clave,
      color: mejor.color,
      estilo: estiloEstacionado(mejor),
    };
  }

  extraerCercano(x, z, radioMax = 8.5) {
    const info = this.buscarCercano(x, z, radioMax);
    if (!info) return null;
    this[info.lista].splice(info.indice, 1);
    this.tomados.add(claveToma(info.x, info.z));
    return info;
  }

  actualizar(focoX, focoZ) {
    if (!this.mundo.proyeccion || this.mundo.celdas.size === 0) return;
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
          candidatos.push({ x, z, yaw: sitio.rot || 0, clave: 'moto', color: COLORES_MOTO[Math.floor(hash(x, z, 3) * COLORES_MOTO.length)] });
        }
      }
    }
    const focoX = this._focoX || 0;
    const focoZ = this._focoZ || 0;
    candidatos.sort((a, b) => ((a.x - focoX) ** 2 + (a.z - focoZ) ** 2) - ((b.x - focoX) ** 2 + (b.z - focoZ) ** 2));
    const tope = Math.min(this.capacidad, Math.max(6, this.calidad.maxEstacionados ?? 8));
    this.motos = this._estabilizar(this.motos, candidatos, tope, focoX, focoZ, 1.5);
  }

  /** Verifica que el puesto de parqueo no quede encima de postes, faroles, árboles o mobiliario. */
  _chocaConObstaculoFijo(x, z, yaw, clave, celdas) {
    const caja = CAJA_FLOTA[clave] || CAJA_FLOTA.sedan;
    const r = Math.max(caja[0] + 0.55, 1.55);
    if (this.mundo.puntoDentroDeEdificio(x, z, r)) return true;
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
    const col = this.mundo.colisiones;
    if (col) {
      // Revisar centro, frente y parte trasera de la caja del vehículo contra postes, árboles y mobiliario.
      const paso = Math.max(0.8, caja[1] * 0.65);
      for (const s of [-paso, 0, paso]) {
        const px = x + fx * s;
        const pz = z + fz * s;
        if (col.ocupa(px, pz, caja[0] + 0.35, undefined, false)) return true;
      }
    }
    // Comprobación directa contra faroles y semáforos aunque la rejilla de colisiones no esté poblada.
    const rPoste2 = (caja[1] + 0.75) ** 2;
    for (const celda of celdas) {
      for (const f of celda.faroles || []) {
        const dx = x - f.x, dz = z - f.z;
        if (dx * dx + dz * dz < rPoste2) return true;
      }
      for (const sm of celda.semaforos || []) {
        const dx = x - sm.x, dz = z - sm.z;
        if (dx * dx + dz * dz < rPoste2) return true;
      }
    }
    return false;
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
      const lado = hash(mx, mz) < 0.5 ? 1 : -1;
      const off = ancho * 0.5 + 1.15;
      for (let d = 8; d < s.largo - 8; d += 22) {
        const x = s.ax + ux * d - uz * off * lado;
        const z = s.az + uz * d + ux * off * lado;
        if (this.mundo.manifest?.id === INTERCAMBIADOR.ciudad && enZonaIntercambiador(x, z)) continue;
        const yaw = Math.atan2(-ux * lado, -uz * lado);
        const clave = CLAVES[Math.floor(hash(x, z, 1) * CLAVES.length)];
        if (this._chocaConObstaculoFijo(x, z, yaw, clave, celdas)) continue;
        candidatos.push({
          x,
          z,
          yaw,
          clave,
          color: COLORES[Math.floor(hash(x, z, 2) * COLORES.length)],
        });
      }
    }
    candidatos.sort((a, b) => ((a.x - focoX) ** 2 + (a.z - focoZ) ** 2) - ((b.x - focoX) ** 2 + (b.z - focoZ) ** 2));
    this.autos = this._estabilizar(this.autos, candidatos, tope, focoX, focoZ, 6.2);
  }

  /** Conserva los vehículos ya visibles para que una celda nueva no los mueva. */
  _estabilizar(previos, candidatos, tope, focoX, focoZ, sepMin = 6.2) {
    const sep2 = sepMin * sepMin;
    const salida = previos.filter((o) => (o.x - focoX) ** 2 + (o.z - focoZ) ** 2 < 220 * 220).slice(0, tope);
    for (const c of candidatos) {
      if (salida.length >= tope) break;
      if (this.tomados.has(claveToma(c.x, c.z))) continue;
      if (salida.some((o) => (o.x - c.x) ** 2 + (o.z - c.z) ** 2 < sep2)) continue;
      salida.push(matrizDe(c, this.mundo.alturaSuperficie(c.x, c.z, true)));
    }
    return salida;
  }

  dibujarEn(flota, focoX, focoZ) {
    for (const lista of [this.autos, this.motos]) {
      for (const o of lista) {
        flota.agregar(o.clave, o, o.matriz, o.color, (o.x - focoX) ** 2 + (o.z - focoZ) ** 2, 0);
      }
    }
  }

  disponer() {
    this.reiniciar();
  }
}
