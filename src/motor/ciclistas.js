import * as THREE from 'three';
import { ANCHO_VIA_3D } from './mallas.js';
import { cargarPlantillaModelo, instanciarModeloAnimado } from './modelos3d.js';
import { construirSegmentosViales } from './redVial.js';
import { VidaSkatepark } from './vidaSkatepark.js';

const MODELOS = ['hombre_casual', 'hombre_verano', 'mujer_casual', 'hombre_urbano'];

function crearBiciCalle() {
  const g = new THREE.Group();
  const cuadro = new THREE.MeshStandardMaterial({ color: 0x1d4f45, roughness: 0.35, metalness: 0.4 });
  const goma = new THREE.MeshStandardMaterial({ color: 0x1a1d20, roughness: 0.9 });
  const rin = new THREE.MeshStandardMaterial({ color: 0xd5dde3, roughness: 0.28, metalness: 0.8 });
  const tubo = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.95, 6), cuadro);
  tubo.rotation.x = Math.PI / 2;
  tubo.position.set(0, 0.62, 0.02);
  g.add(tubo);
  for (const z of [-0.52, 0.52]) {
    const rueda = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.035, 6, 14), goma);
    rueda.rotation.y = Math.PI / 2;
    rueda.position.set(0, 0.34, z);
    const aro = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.012, 5, 12), rin);
    aro.rotation.y = Math.PI / 2;
    aro.position.copy(rueda.position);
    g.add(rueda, aro);
  }
  const manubrio = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.03, 0.03), cuadro);
  manubrio.position.set(0, 0.98, -0.46);
  g.add(manubrio);
  return g;
}

/**
 * Ciclistas de calle con modelo humano sentado y tope por calidad.
 * Circulan por el borde derecho de la vía y se reciclan cerca del jugador.
 */
export class SistemaCiclistas {
  constructor(escena, mundo, calidad, envMap = null) {
    this.escena = escena;
    this.mundo = mundo;
    this.calidad = calidad;
    this.envMap = envMap;
    this.grupo = new THREE.Group();
    this.grupo.name = 'ciclistas_urbanos';
    this.escena.add(this.grupo);
    this.ciclistas = [];
    this.plantillas = new Map();
    this._listo = false;
    this._semilla = 77123;
    this._version = -1;
    this.skate = new VidaSkatepark(this.grupo, mundo, calidad, this.plantillas);
    this.skate.envMap = envMap;
  }

  cargarModelos() {
    return Promise.all(MODELOS.map((k) => cargarPlantillaModelo(k).then((pl) => this.plantillas.set(k, pl)).catch(() => null))).then(() => {
      this._listo = this.plantillas.size > 0;
    });
  }

  _rand() {
    this._semilla = (this._semilla * 1664525 + 1013904223) >>> 0;
    return this._semilla / 4294967296;
  }

  cambiarCalidad(calidad) {
    this.calidad = calidad;
    this.skate.cambiarCalidad(calidad);
    const tope = calidad.maxCiclistas ?? 4;
    while (this.ciclistas.length > tope) this._quitar(this.ciclistas.pop());
  }

  establecerEntorno(envMap) {
    this.envMap = envMap;
    this.skate.establecerEntorno(envMap);
    for (const c of this.ciclistas) c.persona?.establecerEntorno?.(envMap);
  }

  reiniciar() {
    this.skate.limpiar();
    for (const c of this.ciclistas) this._quitar(c);
    this.ciclistas.length = 0;
    this._version = -1;
  }

  _quitar(c) {
    if (!c) return;
    this.grupo.remove(c.raiz);
    c.persona?.disponer?.();
  }

  actualizar(dt, focoX, focoZ, altCam = 10, camara = null) {
    if (this._listo) this.skate.actualizar(dt, focoX, focoZ, altCam, camara);
    if (!this._listo || !this.mundo.proyeccion || this.mundo.celdas.size === 0) return;
    const tope = this.calidad.maxCiclistas ?? 4;
    if (this.ciclistas.length < tope) this._crear(focoX, focoZ);
    for (let i = this.ciclistas.length - 1; i >= 0; i--) {
      const c = this.ciclistas[i];
      c.s += c.vel * dt;
      if (c.s > c.largo - 1.2) {
        c.s = 1.2;
      }
      const x = c.x0 + c.ux * c.s;
      const z = c.z0 + c.uz * c.s;
      const d2 = (x - focoX) ** 2 + (z - focoZ) ** 2;
      if (d2 > 140 * 140) {
        this._quitar(c);
        this.ciclistas.splice(i, 1);
        continue;
      }
      c.fase += c.vel * dt * 0.9;
      const y = c.paso ? c.paso.nivelCarril(x, z, this.mundo._alturaSuelo(x, z, true), c.via) : this.mundo.alturaSuperficie(x, z, true);
      c.raiz.position.set(x, y, z);
      c.raiz.rotation.y = Math.atan2(-c.ux, -c.uz);
      if (c.persona?.establecerParametros) c.persona.establecerParametros(c.fase, 0);
      c.persona?.actualizar(dt);
    }
  }

  _crear(focoX, focoZ) {
    const celdas = Array.from(this.mundo.celdas.values());
    const segmentos = construirSegmentosViales(
      celdas,
      this.mundo.proyeccion.celda,
      (t) => t === 'primaria' || t === 'secundaria' || t === 'terciaria' || t === 'residencial'
    );
    if (segmentos.length === 0) return;
    for (let intento = 0; intento < 10; intento++) {
      const s = segmentos[Math.floor(this._rand() * segmentos.length)];
      if (s.largo < 18) continue;
      const ux = (s.bx - s.ax) / s.largo;
      const uz = (s.bz - s.az) / s.largo;
      const ancho = ANCHO_VIA_3D[s.tipo] || 6.2;
      const off = ancho * 0.5 - 0.85;
      const x0 = s.ax - uz * off;
      const z0 = s.az + ux * off;
      const d2 = (x0 - focoX) ** 2 + (z0 - focoZ) ** 2;
      if (d2 < 18 * 18 || d2 > 110 * 110) continue;
      const clave = MODELOS.find((k) => this.plantillas.has(k));
      if (!clave) return;
      const raiz = new THREE.Group();
      const bici = crearBiciCalle();
      raiz.add(bici);
      const persona = instanciarModeloAnimado(this.plantillas.get(clave), {
        escalaExtra: 0.96,
        envMap: this.envMap,
        sombras: Boolean(this.calidad.sombras),
      });
      persona.raiz.position.set(0, 0.22, 0.18);
      persona.establecerEstado('sit', ['sit'], 0.1, 1);
      raiz.add(persona.raiz);
      this.grupo.add(raiz);
      const paso = this.mundo.pasoElevado?.((s.ax + s.bx) / 2, (s.az + s.bz) / 2) || null;
      this.ciclistas.push({
        paso,
        via: paso ? paso.viaDe(s.ax, s.az, s.bx, s.bz) : null,
        raiz,
        persona,
        x0,
        z0,
        ux,
        uz,
        largo: s.largo,
        s: 2 + this._rand() * Math.max(2, s.largo - 6),
        vel: 4.2 + this._rand() * 1.6,
        fase: this._rand() * 6,
      });
      return;
    }
  }

  disponer() {
    this.reiniciar();
    this.skate.disponer();
    this.escena.remove(this.grupo);
  }
}
