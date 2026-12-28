import * as THREE from 'three';
import { CacheCeldas } from './carga.js';
import { PALETA } from './estilo.js';
import {
  construirCelda3D,
  crearGeometriasFloraYMobiliario,
  crearMaterialesMundo,
  disponerCelda3D,
  disponerGeometriasFloraYMobiliario,
  disponerMaterialesMundo,
  muestrearAlturaCelda,
} from './mallas.js';
import {
  crearProyeccion,
  puntoEnAnillo,
  puntoMasCercanoEnSegmento,
} from './proyeccion.js';

export class Mundo3D {
  constructor(escena, gradienteToon, texturas, calidad) {
    this.escena = escena;
    this.gradienteToon = gradienteToon;
    this.texturas = texturas;
    this.calidad = calidad;

    this.grupoCeldas = new THREE.Group();
    this.grupoCeldas.name = 'mundo_celdas';
    this.escena.add(this.grupoCeldas);

    this.grupoResaltado = new THREE.Group();
    this.grupoResaltado.name = 'resaltado_edificio';
    this.escena.add(this.grupoResaltado);

    this.envMap = null;
    this.materiales = crearMaterialesMundo(
      gradienteToon,
      texturas,
      calidad,
      this.envMap
    );
    this.geoFlora = crearGeometriasFloraYMobiliario();

    this.manifest = null;
    this.proyeccion = null;
    this.cacheCeldas = null;
    this.celdas = new Map();
    this.pendientes = new Set();
    this.abortador = null;

    this.ultimoCentroCx = null;
    this.ultimoCentroCz = null;
    this.enCarga = 0;
    this.cola = [];
    this.maxConcurrentes = 6;
    this.onEstadoCarga = null;
    this.onPrimeraCelda = null;
    this._notificoPrimera = false;
    this.versionCeldas = 0;

    // Semáforos funcionales por ejes NS / EO (ciclo realista de 20 s)
    this.estadoSemaforoNS = 'verde';
    this.estadoSemaforoEO = 'rojo';
    this._faseSemaforoActual = '';
    this._nivelNocheActual = 0;

    // Raycaster vertical reutilizable para planimetría exacta contra mallas reales de suelo/vía/andén
    this._raySuelo = new THREE.Raycaster();
    this._raySueloOrigen = new THREE.Vector3();
    this._raySueloDir = new THREE.Vector3(0, -1, 0);
    this._raySuelo.far = 36;
  }

  establecerEntorno(envMap) {
    this.envMap = envMap;
    if (!this.materiales) return;
    const conRef = Boolean(this.calidad.mapasRelieve);
    for (const clave of ['agua', 'posteMetal']) {
      if (this.materiales[clave]) {
        this.materiales[clave].envMap = envMap;
        this.materiales[clave].needsUpdate = true;
      }
    }
    for (const clave of [
      'fachadaVivienda',
      'fachadaComercio',
      'fachadaEquipamiento',
      'cubiertaZinc',
      'mobiliarioColor',
      'copaArbol',
      'copaPalma',
    ]) {
      if (this.materiales[clave]) {
        this.materiales[clave].envMap = conRef ? envMap : null;
        this.materiales[clave].needsUpdate = true;
      }
    }
  }

  establecerLuzFarolas(intensidad) {
    if (this.materiales?.luminaria) {
      this.materiales.luminaria.emissiveIntensity = intensidad;
    }
  }

  establecerNivelNoche(nivelNoche, luzFarola = null, luzNeon = null, luzVentana = null) {
    const n = THREE.MathUtils.clamp(nivelNoche, 0, 1);
    this._nivelNocheActual = n;
    if (!this.materiales) return;

    const intFarola = luzFarola !== null ? luzFarola : THREE.MathUtils.lerp(0.08, 3.85, Math.pow(n, 0.72));
    const intNeon = luzNeon !== null ? luzNeon : THREE.MathUtils.lerp(0.32, 3.2, Math.pow(n, 0.8));
    const intVentana = luzVentana !== null ? luzVentana : THREE.MathUtils.lerp(0.0, 0.56, Math.pow(n, 0.9));

    if (this.materiales.luminaria) {
      this.materiales.luminaria.emissiveIntensity = intFarola;
    }
    if (this.materiales.luzFarolaSuelo) {
      const opHalo = n > 0.08 ? THREE.MathUtils.clamp((n - 0.08) / 0.92, 0, 1) * 0.84 : 0.0;
      this.materiales.luzFarolaSuelo.opacity = opHalo;
      this.materiales.luzFarolaSuelo.visible = opHalo > 0.01;
    }
    if (this.materiales.letreroDomicilios) {
      this.materiales.letreroDomicilios.emissiveIntensity = intNeon;
    }
    if (this.materiales.totemNeon) {
      this.materiales.totemNeon.emissiveIntensity = intNeon * 1.05;
    }
    for (const kv of ['valla0', 'valla1', 'valla2', 'valla3']) {
      if (this.materiales[kv]) {
        this.materiales[kv].emissiveIntensity = intNeon * 0.85;
      }
    }
    if (this.materiales.fachadaComercio) {
      this.materiales.fachadaComercio.emissiveIntensity = intVentana * 1.18;
    }
    if (this.materiales.fachadaVivienda) {
      this.materiales.fachadaVivienda.emissiveIntensity = intVentana * 0.70;
    }
    if (this.materiales.fachadaEquipamiento) {
      this.materiales.fachadaEquipamiento.emissiveIntensity = intVentana * 0.88;
    }
  }

  establecerAmbienteLuz(amb) {
    this._ultimoAmbiente = amb;
    if (!this.materiales || !amb) return;
    const nivel = amb.esNoche ?? 0.0;
    // En atardecer ya se empiezan a encender los faroles con un halo cálido parcial
    const nivelFaroles = amb.id === 'atardecer' ? Math.max(nivel, 0.42) : nivel;
    this.establecerNivelNoche(
      nivelFaroles,
      amb.luzFarola ?? 0.08,
      amb.luzNeon ?? 0.35,
      amb.luzVentana ?? 0.0
    );
  }

  actualizarSemaforos(tiempoSeg) {
    const t = ((tiempoSeg % 20) + 20) % 20;
    let ns = 'verde';
    let eo = 'rojo';
    if (t < 8.5) {
      ns = 'verde';
      eo = 'rojo';
    } else if (t < 10.5) {
      ns = 'amarillo';
      eo = 'rojo';
    } else if (t < 18.5) {
      ns = 'rojo';
      eo = 'verde';
    } else {
      ns = 'rojo';
      eo = 'amarillo';
    }
    this.estadoSemaforoNS = ns;
    this.estadoSemaforoEO = eo;

    const clave = `${ns}_${eo}`;
    if (clave === this._faseSemaforoActual || !this.materiales) return;
    this._faseSemaforoActual = clave;

    const enc = 4.2;
    const apa = 0.05;
    if (this.materiales.semaforoNSRojo) {
      this.materiales.semaforoNSRojo.emissiveIntensity = ns === 'rojo' ? enc : apa;
      this.materiales.semaforoNSAmarillo.emissiveIntensity = ns === 'amarillo' ? enc : apa;
      this.materiales.semaforoNSVerde.emissiveIntensity = ns === 'verde' ? enc : apa;
      this.materiales.semaforoEORojo.emissiveIntensity = eo === 'rojo' ? enc : apa;
      this.materiales.semaforoEOAmarillo.emissiveIntensity = eo === 'amarillo' ? enc : apa;
      this.materiales.semaforoEOVerde.emissiveIntensity = eo === 'verde' ? enc : apa;
    }
  }

  estadoSemaforoEn(x, z, ux, uz) {
    const cercanas = this._celdasCercanas(x, z, 1);
    const ejeVeh = Math.abs(uz) >= Math.abs(ux) ? 'NS' : 'EO';
    for (let i = 0; i < cercanas.length; i++) {
      const sems = cercanas[i].semaforos;
      if (!sems || sems.length === 0) continue;
      for (let j = 0; j < sems.length; j++) {
        const sem = sems[j];
        if (sem.eje !== ejeVeh) continue;
        const dx = sem.x - x;
        const dz = sem.z - z;
        const d2 = dx * dx + dz * dz;
        if (d2 > 15 * 15) continue;
        const avance = dx * ux + dz * uz;
        if (avance < 1.8 || avance > 13.5) continue;
        const lat = Math.abs(-dx * uz + dz * ux);
        if (lat < 6.4) {
          return sem.eje === 'NS' ? this.estadoSemaforoNS : this.estadoSemaforoEO;
        }
      }
    }
    return null;
  }

  buscarFarolesCercanos(x, z, maxCount = 4, radioMax = 58) {
    const cercanas = this._celdasCercanas(x, z, 1);
    const r2Max = radioMax * radioMax;
    const lista = [];
    for (let i = 0; i < cercanas.length; i++) {
      const faroles = cercanas[i].faroles;
      if (!faroles || faroles.length === 0) continue;
      for (let j = 0; j < faroles.length; j++) {
        const f = faroles[j];
        const d2 = (f.x - x) ** 2 + (f.z - z) ** 2;
        if (d2 <= r2Max) {
          lista.push({ x: f.x, y: f.y, z: f.z, d2 });
        }
      }
    }
    if (lista.length <= maxCount) return lista;
    lista.sort((a, b) => a.d2 - b.d2);
    return lista.slice(0, maxCount);
  }

  configurarMunicipio(manifest) {
    this.limpiar();
    this.manifest = manifest;
    this.proyeccion = crearProyeccion(manifest);
    this.cacheCeldas = new CacheCeldas(manifest.id, './datos', 260);
    this.abortador = new AbortController();
    this._notificoPrimera = false;
    this.versionCeldas = 0;
  }

  cambiarCalidad(nuevaCalidad) {
    const requiereReconstruir =
      this.calidad.segmentosTerreno !== nuevaCalidad.segmentosTerreno ||
      this.calidad.detalleFachada !== nuevaCalidad.detalleFachada ||
      this.calidad.mapasRelieve !== nuevaCalidad.mapasRelieve ||
      this.calidad.sombras !== nuevaCalidad.sombras ||
      this.calidad.densidadArboles !== nuevaCalidad.densidadArboles ||
      this.calidad.densidadUrbana !== nuevaCalidad.densidadUrbana;

    const luzActual = this.materiales?.luminaria?.emissiveIntensity ?? 0.08;
    const nivelNochePrev = this._nivelNocheActual;
    this.calidad = nuevaCalidad;

    if (requiereReconstruir) {
      disponerMaterialesMundo(this.materiales);
      this.materiales = crearMaterialesMundo(
        this.gradienteToon,
        this.texturas,
        this.calidad,
        this.envMap
      );
      this._faseSemaforoActual = '';
      if (this._ultimoAmbiente) {
        this.establecerAmbienteLuz(this._ultimoAmbiente);
      } else {
        this.establecerNivelNoche(nivelNochePrev, luzActual);
      }

      // Reconstruir mallas de las celdas ya cargadas en memoria
      const actuales = Array.from(this.celdas.entries());
      for (const [clave, celdaObj] of actuales) {
        this.grupoCeldas.remove(celdaObj.grupo);
        disponerCelda3D(celdaObj);
        const nueva = construirCelda3D(
          celdaObj.datos,
          this.manifest,
          this.calidad,
          this.materiales,
          this.geoFlora
        );
        this.grupoCeldas.add(nueva.grupo);
        this.celdas.set(clave, nueva);
      }
      this.versionCeldas++;
    }
    this.ultimoCentroCx = null;
    this.ultimoCentroCz = null;
  }

  actualizarCentro(x, z, forzar = false) {
    if (!this.manifest || !this.proyeccion) return;
    const { cx, cz } = this.proyeccion.celdaDe(x, z);
    if (!forzar && cx === this.ultimoCentroCx && cz === this.ultimoCentroCz) {
      return;
    }
    this.ultimoCentroCx = cx;
    this.ultimoCentroCz = cz;

    const lim = this.manifest.limites;
    const radio = this.calidad.radio;
    const radioDescarga = radio + 1;

    // Descargar celdas fuera del radio
    let descargo = false;
    for (const [clave, celda] of this.celdas.entries()) {
      const dx = Math.abs(celda.cx - cx);
      const dz = Math.abs(celda.cz - cz);
      if (dx > radioDescarga || dz > radioDescarga) {
        this.grupoCeldas.remove(celda.grupo);
        disponerCelda3D(celda);
        this.celdas.delete(clave);
        descargo = true;
      }
    }
    if (descargo) this.versionCeldas++;

    // Planificar carga ordenada por distancia al foco
    const solicitadas = [];
    for (let dx = -radio; dx <= radio; dx++) {
      for (let dz = -radio; dz <= radio; dz++) {
        const tx = cx + dx;
        const tz = cz + dz;
        if (tx < lim.minCx || tx > lim.maxCx || tz < lim.minCz || tz > lim.maxCz) {
          continue;
        }
        const clave = `${tx}_${tz}`;
        if (this.celdas.has(clave) || this.pendientes.has(clave)) continue;
        solicitadas.push({ cx: tx, cz: tz, clave, d2: dx * dx + dz * dz });
      }
    }
    solicitadas.sort((a, b) => a.d2 - b.d2);

    this.cola = solicitadas;
    this._procesarCola();
  }

  _procesarCola() {
    if (!this.abortador || this.abortador.signal.aborted) return;
    const signal = this.abortador.signal;

    while (this.enCarga < this.maxConcurrentes && this.cola.length > 0) {
      const item = this.cola.shift();
      if (this.celdas.has(item.clave) || this.pendientes.has(item.clave)) continue;
      this.pendientes.add(item.clave);
      this.enCarga++;
      this._emitirEstadoCarga();

      this.cacheCeldas
        .obtener(item.cx, item.cz, signal)
        .then((datos) => {
          this.pendientes.delete(item.clave);
          this.enCarga = Math.max(0, this.enCarga - 1);
          if (signal.aborted || !datos) {
            this._emitirEstadoCarga();
            this._procesarCola();
            return;
          }

          // Comprobar que todavía sigue dentro del radio actual
          const dx = Math.abs(item.cx - (this.ultimoCentroCx ?? item.cx));
          const dz = Math.abs(item.cz - (this.ultimoCentroCz ?? item.cz));
          if (dx <= this.calidad.radio + 1 && dz <= this.calidad.radio + 1) {
            const celdaObj = construirCelda3D(
              datos,
              this.manifest,
              this.calidad,
              this.materiales,
              this.geoFlora
            );
            this.grupoCeldas.add(celdaObj.grupo);
            this.celdas.set(item.clave, celdaObj);
            this.versionCeldas++;

            if (!this._notificoPrimera && typeof this.onPrimeraCelda === 'function') {
              if (item.cx === this.ultimoCentroCx && item.cz === this.ultimoCentroCz) {
                this._notificoPrimera = true;
                this.onPrimeraCelda();
              }
            }
          }
          this._emitirEstadoCarga();
          this._procesarCola();
        })
        .catch(() => {
          this.pendientes.delete(item.clave);
          this.enCarga = Math.max(0, this.enCarga - 1);
          this._emitirEstadoCarga();
          this._procesarCola();
        });
    }
    this._emitirEstadoCarga();
  }

  _emitirEstadoCarga() {
    if (typeof this.onEstadoCarga === 'function') {
      this.onEstadoCarga({
        cargadas: this.celdas.size,
        pendientes: this.enCarga + this.cola.length,
      });
    }
  }

  alturaTerreno(x, z) {
    if (!this.manifest || !this.proyeccion) return 0;
    const { cx, cz } = this.proyeccion.celdaDe(x, z);
    const celda = this.celdas.get(`${cx}_${cz}`);
    if (celda) {
      return muestrearAlturaCelda(
        celda.datos,
        this.manifest.proyeccion.celda,
        this.manifest.proyeccion.muestrasTerreno,
        x,
        z
      );
    }
    // Buscar celda vecina cargada para una aproximación continua mientras llega
    let mejor = null;
    let mejorD2 = Infinity;
    const celdaM = this.manifest.proyeccion.celda;
    for (const c of this.celdas.values()) {
      const mx = (c.cx + 0.5) * celdaM;
      const mz = (c.cz + 0.5) * celdaM;
      const d2 = (mx - x) ** 2 + (mz - z) ** 2;
      if (d2 < mejorD2) {
        mejorD2 = d2;
        mejor = c;
      }
    }
    if (mejor) {
      return muestrearAlturaCelda(
        mejor.datos,
        celdaM,
        this.manifest.proyeccion.muestrasTerreno,
        x,
        z
      );
    }
    return 0;
  }

  /**
   * Devuelve la cota Y exacta de la superficie visible más alta en (x, z)
   * mediante raycast vertical contra las mallas renderizadas (terreno, vías,
   * pasos cebra, plazas, parques y andenes), garantizando que autos, bicicletas,
   * peatones y fauna jamás se hundan ni floten sobre ninguna capa.
   */
  alturaSuperficie(x, z, incluirAceras = true) {
    const yBase = this.alturaTerreno(x, z);
    if (!this.manifest || !this.proyeccion || this.celdas.size === 0) {
      return yBase + (incluirAceras ? 0.385 : 0.32);
    }

    const celdaM = this.manifest.proyeccion.celda;
    const { cx, cz } = this.proyeccion.celdaDe(x, z);
    const lx = x - cx * celdaM;
    const lz = z - cz * celdaM;

    // Incluir la celda actual y solo las vecinas inmediatas si (x, z) está en el margen de borde (<= 30 m)
    const margen = 30;
    const dxs = [0];
    if (lx < margen) dxs.push(-1);
    else if (lx > celdaM - margen) dxs.push(1);
    const dzs = [0];
    if (lz < margen) dzs.push(-1);
    else if (lz > celdaM - margen) dzs.push(1);

    const objetivos = [];
    for (let i = 0; i < dxs.length; i++) {
      for (let j = 0; j < dzs.length; j++) {
        const c = this.celdas.get(`${cx + dxs[i]}_${cz + dzs[j]}`);
        if (!c) continue;
        const lista = incluirAceras ? c.superficiesSuelo : c.superficiesCalzada;
        if (lista) {
          for (let k = 0; k < lista.length; k++) objetivos.push(lista[k]);
        }
      }
    }

    if (objetivos.length === 0) {
      return yBase + (incluirAceras ? 0.385 : 0.32);
    }

    this._raySueloOrigen.set(x, yBase + 16, z);
    this._raySuelo.set(this._raySueloOrigen, this._raySueloDir);
    const hits = this._raySuelo.intersectObjects(objetivos, false);
    if (hits.length > 0) {
      // Tomar la superficie más alta real dentro de una banda plausible (evitar artefactos extremos)
      let yMax = -Infinity;
      for (let i = 0; i < hits.length; i++) {
        const hy = hits[i].point.y;
        if (hy <= yBase + 4.5 && hy > yMax) {
          yMax = hy;
        }
      }
      if (yMax > -Infinity) return yMax;
    }

    return yBase + (incluirAceras ? 0.385 : 0.32);
  }

  limitarAlMapa(x, z, margen = 14) {
    if (!this.manifest) return { x, z };
    const l = this.manifest.limites;
    return {
      x: Math.max(l.minX + margen, Math.min(l.maxX - margen, x)),
      z: Math.max(l.minZ + margen, Math.min(l.maxZ - margen, z)),
    };
  }

  _celdasCercanas(x, z, radioCeldas = 1) {
    if (!this.proyeccion) return [];
    const { cx, cz } = this.proyeccion.celdaDe(x, z);
    const out = [];
    for (let dx = -radioCeldas; dx <= radioCeldas; dx++) {
      for (let dz = -radioCeldas; dz <= radioCeldas; dz++) {
        const c = this.celdas.get(`${cx + dx}_${cz + dz}`);
        if (c) out.push(c);
      }
    }
    return out;
  }

  puntoDentroDeEdificio(x, z, holgura = 0.5) {
    const cercanas = this._celdasCercanas(x, z, 1);
    for (let i = 0; i < cercanas.length; i++) {
      const edifs = cercanas[i].edificios;
      for (let j = 0; j < edifs.length; j++) {
        const ed = edifs[j];
        if (
          x < ed.minX - holgura ||
          x > ed.maxX + holgura ||
          z < ed.minZ - holgura ||
          z > ed.maxZ + holgura
        ) {
          continue;
        }
        if (puntoEnAnillo(x, z, ed.anillo)) return ed;
        if (holgura > 0) {
          const an = ed.anillo;
          const h2 = holgura * holgura;
          for (let k = 0; k < an.length; k++) {
            const a = an[k];
            const b = an[(k + 1) % an.length];
            const res = puntoMasCercanoEnSegmento(x, z, a[0], a[1], b[0], b[1]);
            if (res.dist2 < h2) return ed;
          }
        }
      }
    }
    return null;
  }

  resolverColision2D(x, z, radio = 0.75) {
    let rx = x;
    let rz = z;
    const lim = this.limitarAlMapa(rx, rz, 14);
    rx = lim.x;
    rz = lim.z;

    const cercanas = this._celdasCercanas(rx, rz, 1);
    const r2 = radio * radio;

    for (let iter = 0; iter < 2; iter++) {
      for (let i = 0; i < cercanas.length; i++) {
        const edifs = cercanas[i].edificios;
        for (let j = 0; j < edifs.length; j++) {
          const ed = edifs[j];
          if (
            rx < ed.minX - radio ||
            rx > ed.maxX + radio ||
            rz < ed.minZ - radio ||
            rz > ed.maxZ + radio
          ) {
            continue;
          }
          const an = ed.anillo;
          const dentro = puntoEnAnillo(rx, rz, an);
          let mejor = null;
          for (let k = 0; k < an.length; k++) {
            const a = an[k];
            const b = an[(k + 1) % an.length];
            const res = puntoMasCercanoEnSegmento(rx, rz, a[0], a[1], b[0], b[1]);
            if (!mejor || res.dist2 < mejor.dist2) {
              mejor = res;
            }
          }
          if (!mejor) continue;
          if (dentro) {
            // Expulsar hacia el borde más cercano + radio
            const dx = mejor.x - rx;
            const dz = mejor.z - rz;
            const d = Math.hypot(dx, dz) || 1;
            rx = mejor.x + (dx / d) * (radio + 0.12);
            rz = mejor.z + (dz / d) * (radio + 0.12);
          } else if (mejor.dist2 < r2) {
            const d = Math.sqrt(mejor.dist2);
            if (d > 1e-5) {
              const empuje = radio - d + 0.04;
              rx += ((rx - mejor.x) / d) * empuje;
              rz += ((rz - mejor.z) / d) * empuje;
            } else {
              const dx = rx - ed.centroX;
              const dz = rz - ed.centroZ;
              const dl = Math.hypot(dx, dz) || 1;
              rx += (dx / dl) * radio;
              rz += (dz / dl) * radio;
            }
          }
        }
      }
    }
    return this.limitarAlMapa(rx, rz, 14);
  }

  techoSobrePunto(x, z, margen = 0.6) {
    const ed = this.puntoDentroDeEdificio(x, z, margen);
    return ed ? ed.yTecho : null;
  }

  /**
   * Busca el punto libre más cercano sobre una vía (nunca dentro de un edificio).
   */
  buscarViaLibreCercana(x, z, preferirVia = true) {
    const lim = this.limitarAlMapa(x, z, 18);
    const cercanas = this._celdasCercanas(lim.x, lim.z, 2);

    if (preferirVia) {
      let mejorVia = null;
      let mejorD2 = Infinity;
      for (let i = 0; i < cercanas.length; i++) {
        const vias = cercanas[i].vias;
        for (let j = 0; j < vias.length; j++) {
          const [tipo, , pts] = vias[j];
          const pesoTipo = tipo === 'peatonal' ? 1.4 : 1.0;
          for (let k = 0; k < pts.length - 1; k++) {
            const res = puntoMasCercanoEnSegmento(
              lim.x,
              lim.z,
              pts[k][0],
              pts[k][1],
              pts[k + 1][0],
              pts[k + 1][1]
            );
            const score = res.dist2 * pesoTipo;
            if (score < mejorD2 && !this.puntoDentroDeEdificio(res.x, res.z, 1.4)) {
              mejorD2 = score;
              mejorVia = res;
            }
          }
        }
      }
      if (mejorVia && mejorD2 < 240 * 240) {
        return { x: mejorVia.x, z: mejorVia.z };
      }
    }

    if (!this.puntoDentroDeEdificio(lim.x, lim.z, 1.5)) {
      return lim;
    }

    // Búsqueda radial en espiral si no hay vía cercana cargada todavía
    for (let r = 4; r <= 120; r += 4) {
      const pasos = Math.max(12, Math.floor(r * 1.6));
      for (let i = 0; i < pasos; i++) {
        const a = (i / pasos) * Math.PI * 2;
        const cx = lim.x + Math.cos(a) * r;
        const cz = lim.z + Math.sin(a) * r;
        if (!this.puntoDentroDeEdificio(cx, cz, 1.5)) {
          return this.limitarAlMapa(cx, cz, 18);
        }
      }
    }
    return lim;
  }

  raycastTerreno(raycaster) {
    const mallas = [];
    for (const c of this.celdas.values()) {
      if (c.terrenoMesh) mallas.push(c.terrenoMesh);
    }
    if (mallas.length > 0) {
      const hits = raycaster.intersectObjects(mallas, false);
      if (hits.length > 0) {
        return hits[0].point.clone();
      }
    }
    // Respaldo: plano horizontal Y = 0
    const plano = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const punto = new THREE.Vector3();
    if (raycaster.ray.intersectPlane(plano, punto)) {
      return punto;
    }
    return null;
  }

  /**
   * Interseca el rayo de cámara contra el volumen 3D de edificios cargados.
   */
  buscarEdificioPorRayo(raycaster, toleranciaSnap = 0) {
    const origen = raycaster.ray.origin;
    const dir = raycaster.ray.direction;
    const cajaTmp = new THREE.Box3();
    const hitTmp = new THREE.Vector3();
    let mejor = null;
    let mejorDist = Infinity;

    for (const celda of this.celdas.values()) {
      for (let i = 0; i < celda.edificios.length; i++) {
        const ed = celda.edificios[i];
        cajaTmp.min.set(ed.minX, ed.yBase - 0.5, ed.minZ);
        cajaTmp.max.set(ed.maxX, ed.yTecho + 0.4, ed.maxZ);
        if (!raycaster.ray.intersectBox(cajaTmp, hitTmp)) continue;

        // Comprobar intersección precisa con techo o cuerpo del prisma
        let tHit = null;
        if (Math.abs(dir.y) > 1e-5) {
          const tTop = (ed.yTecho - origen.y) / dir.y;
          if (tTop > 0) {
            const px = origen.x + dir.x * tTop;
            const pz = origen.z + dir.z * tTop;
            if (puntoEnAnillo(px, pz, ed.anillo)) {
              tHit = tTop;
            }
          }
          const tMid = ((ed.yBase + ed.yTecho) * 0.5 - origen.y) / dir.y;
          if (tMid > 0 && (tHit === null || tMid < tHit)) {
            const px = origen.x + dir.x * tMid;
            const pz = origen.z + dir.z * tMid;
            if (puntoEnAnillo(px, pz, ed.anillo)) {
              tHit = tMid;
            }
          }
        }
        if (tHit === null) {
          const dHit = origen.distanceTo(hitTmp);
          if (puntoEnAnillo(hitTmp.x, hitTmp.z, ed.anillo)) {
            tHit = dHit;
          }
        }
        if (tHit !== null && tHit < mejorDist) {
          mejorDist = tHit;
          mejor = ed;
        }
      }
    }

    if (mejor) return mejor;

    // Respaldo: impacto contra el terreno y búsqueda exacta o cercana
    const pTerreno = this.raycastTerreno(raycaster);
    if (!pTerreno) return null;

    const exacto = this.puntoDentroDeEdificio(pTerreno.x, pTerreno.z, 0.2);
    if (exacto) return exacto;

    if (toleranciaSnap > 0) {
      return this.buscarEdificioMasCercano(pTerreno.x, pTerreno.z, toleranciaSnap);
    }
    return null;
  }

  buscarEdificioMasCercano(x, z, radioMax = 45) {
    const cercanas = this._celdasCercanas(x, z, 1);
    let mejor = null;
    let mejorD2 = radioMax * radioMax;
    for (let i = 0; i < cercanas.length; i++) {
      const edifs = cercanas[i].edificios;
      for (let j = 0; j < edifs.length; j++) {
        const ed = edifs[j];
        const d2 = (ed.centroX - x) ** 2 + (ed.centroZ - z) ** 2;
        if (d2 < mejorD2) {
          mejorD2 = d2;
          mejor = ed;
        }
      }
    }
    return mejor;
  }

  resaltarEdificio(edificio) {
    this.limpiarResaltado();
    if (!edificio || !edificio.anillo || edificio.anillo.length < 3) return;

    const an = edificio.anillo;
    const y = edificio.yTecho + 0.32;

    // Contorno sutil sobre el techo
    const ptsLinea = an.map((p) => new THREE.Vector3(p[0], y + 0.06, p[1]));
    const geoLinea = new THREE.BufferGeometry().setFromPoints(ptsLinea);
    const matLinea = new THREE.LineBasicMaterial({
      color: PALETA.resaltadoContorno,
      transparent: true,
      opacity: 0.96,
      depthTest: false,
    });
    const linea = new THREE.LineLoop(geoLinea, matLinea);
    linea.renderOrder = 20;

    // Relleno translúcido sobre el techo
    const contour = an.map((p) => new THREE.Vector2(p[0], p[1]));
    const tris = THREE.ShapeUtils.triangulateShape(contour, []);
    const pos = [];
    for (let t = 0; t < tris.length; t++) {
      const [ia, ib, ic] = tris[t];
      const a = an[ia];
      const b = an[ib];
      const c = an[ic];
      const crossY = (b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1]);
      if (crossY >= 0) {
        pos.push(a[0], y, a[1], b[0], y, b[1], c[0], y, c[1]);
      } else {
        pos.push(a[0], y, a[1], c[0], y, c[1], b[0], y, b[1]);
      }
    }
    const geoRelleno = new THREE.BufferGeometry();
    geoRelleno.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    const matRelleno = new THREE.MeshBasicMaterial({
      color: PALETA.resaltadoRelleno,
      transparent: true,
      opacity: 0.36,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const relleno = new THREE.Mesh(geoRelleno, matRelleno);
    relleno.renderOrder = 19;

    this.grupoResaltado.add(relleno, linea);
  }

  limpiarResaltado() {
    while (this.grupoResaltado.children.length > 0) {
      const ch = this.grupoResaltado.children[0];
      this.grupoResaltado.remove(ch);
      if (ch.geometry) ch.geometry.dispose();
      if (ch.material) ch.material.dispose();
    }
  }

  actualizarEtiquetas(camara, vistaElevada) {
    const distMaxCalle = vistaElevada ? 520 : 280;
    const distMaxLugar = vistaElevada ? 2800 : 1200;
    const celdaM = this.manifest?.proyeccion?.celda || 256;
    const radioDetalleM = (this.calidad.radioDetalleCeldas || 3) * celdaM;
    const maxDistDetalle2 = (vistaElevada ? radioDetalleM * 1.15 : radioDetalleM) ** 2;

    for (const celda of this.celdas.values()) {
      if (celda.grupoDetalle) {
        const cxM = (celda.cx + 0.5) * celdaM;
        const czM = (celda.cz + 0.5) * celdaM;
        const d2Celda =
          (camara.position.x - cxM) ** 2 +
          (camara.position.z - czM) ** 2 +
          (camara.position.y * 0.65) ** 2;
        celda.grupoDetalle.visible = d2Celda <= maxDistDetalle2;
      }

      for (let i = 0; i < celda.etiquetas.length; i++) {
        const sp = celda.etiquetas[i];
        const esCalle = sp.userData.esCalle;
        const d = camara.position.distanceTo(sp.position);
        const minD = esCalle ? 22 : 16;
        const maxD = esCalle ? distMaxCalle : distMaxLugar;
        sp.visible = d >= minD && d < maxD;
        if (sp.visible) {
          const factor = THREE.MathUtils.clamp(
            d / (esCalle ? 185 : 270),
            0.55,
            vistaElevada ? 1.85 : 1.25
          );
          sp.scale.set(
            sp.userData.anchoBase * factor,
            sp.userData.altoBase * factor,
            1
          );
        }
      }
    }
  }

  limpiar() {
    if (this.abortador) {
      this.abortador.abort();
      this.abortador = null;
    }
    this.cola = [];
    this.pendientes.clear();
    this.enCarga = 0;
    this.ultimoCentroCx = null;
    this.ultimoCentroCz = null;
    this.versionCeldas++;
    this.limpiarResaltado();

    for (const celda of this.celdas.values()) {
      this.grupoCeldas.remove(celda.grupo);
      disponerCelda3D(celda);
    }
    this.celdas.clear();
    if (this.cacheCeldas) {
      this.cacheCeldas.limpiar();
      this.cacheCeldas = null;
    }
  }

  disponer() {
    this.limpiar();
    disponerMaterialesMundo(this.materiales);
    disponerGeometriasFloraYMobiliario(this.geoFlora);
    this.escena.remove(this.grupoCeldas);
    this.escena.remove(this.grupoResaltado);
  }
}
