import * as THREE from 'three';
import { INTERCAMBIADOR, obtenerIntercambiador } from './intercambiador.js';
import { CacheCeldas } from './carga.js';
import { limiteCacheCeldas } from './calidad.js';
import { IndiceSuperficie, RejillaEspacial } from './superficie.js';
import { BloquesEstaticos, LotesInstanciados } from './lotes.js';
import { PALETA } from './estilo.js';
import {
  construirCelda3D,
  crearGeometriasFloraYMobiliario,
  crearMaterialesMundo,
  disponerCelda3D,
  recortarGeometriaPlaza,
  disponerGeometriasFloraYMobiliario,
  disponerMaterialesMundo,
  muestrearAlturaCelda,
} from './mallas.js';
import {
  crearProyeccion,
  puntoEnAnillo,
  puntoMasCercanoEnSegmento,
} from './proyeccion.js';

/** Celdas justo fuera del radio visible en la dirección de avance. */
export function celdasPorDelante(cx, cz, ux, uz, radio) {
  const ox = Math.round(ux * 1.4), oz = Math.round(uz * 1.4);
  const lista = [];
  for (let dx = -radio; dx <= radio; dx++) {
    for (let dz = -radio; dz <= radio; dz++) {
      const tx = dx + ox, tz = dz + oz;
      if (Math.abs(tx) <= radio && Math.abs(tz) <= radio) continue;
      const frente = tx * ux + tz * uz;
      const lateral = Math.abs(-tx * uz + tz * ux);
      if (frente <= 0 || lateral > radio) continue;
      lista.push({ cx: cx + tx, cz: cz + tz, lateral });
    }
  }
  return lista.sort((a, b) => a.lateral - b.lateral).slice(0, 2 * radio + 1);
}

export class Mundo3D {
  constructor(escena, texturas, calidad) {
    this.escena = escena;
    this.texturas = texturas;
    this.calidad = calidad;

    this.grupoCeldas = new THREE.Group();
    this.grupoCeldas.name = 'mundo_celdas';
    this.escena.add(this.grupoCeldas);
    this.bloques = new BloquesEstaticos(this.grupoCeldas, 2);
    this.lotes = new LotesInstanciados(this.grupoCeldas);
    this._lotesVersion = -1;
    this._lotesPos = new THREE.Vector3(Infinity, 0, 0);
    this._lotesDir = new THREE.Vector3();
    this._dirTmp = new THREE.Vector3();
    this._bloquesPendientes = true;

    this.grupoResaltado = new THREE.Group();
    this.grupoResaltado.name = 'resaltado_edificio';
    this.escena.add(this.grupoResaltado);

    this.envMap = null;
    this.materiales = crearMaterialesMundo(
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
    this.modoCarga = false;
    this._precarga = { x: null, z: null, t: 0 };
    this.fallidas = new Set();
    this.onEstadoCarga = null;
    this.onPrimeraCelda = null;
    this._notificoPrimera = false;
    this.versionCeldas = 0;

    // Semáforos funcionales por ejes NS / EO (ciclo realista de 20 s)
    this.estadoSemaforoNS = 'verde';
    this.estadoSemaforoEO = 'rojo';
    this._faseSemaforoActual = '';
    this._nivelNocheActual = 0;

    this._cacheCercanas = { k: null, v: -1, lista: [] };
    this._ultimaCelda = null;
    this._colaConstruccion = [];
  }

  _registrarCelda(clave, celda) {
    const rejilla = new RejillaEspacial(16);
    for (const ed of celda.edificios) rejilla.insertar(ed, ed.minX, ed.minZ, ed.maxX, ed.maxZ);
    celda.rejillaEdificios = rejilla;
    const sem = new RejillaEspacial(32);
    for (const s of celda.semaforos || []) sem.insertar(s, s.x - 15, s.z - 15, s.x + 15, s.z + 15);
    celda.rejillaSemaforos = sem;
    celda.indiceSuelo = null;
    this.celdas.set(clave, celda);
    this.bloques.agregar(celda);
    this._bloquesPendientes = true;
    this._ultimaCelda = null;
    this._recortarPlazasVecinas(celda);
  }

  _recortarPlazasVecinas(_celda) {
    // Todas las canchas cargadas: una plaza vecina puede llegar después de la celda de la cancha.
    const canchas = [];
    for (const otra of this.celdas.values()) {
      if (otra.exclusionesCancha?.length) canchas.push(otra);
    }
    if (canchas.length === 0) return;
    for (const otra of this.celdas.values()) {
      const exclusiones = [];
      for (const c of canchas) {
        if (Math.abs(c.cx - otra.cx) <= 1 && Math.abs(c.cz - otra.cz) <= 1) exclusiones.push(...c.exclusionesCancha);
      }
      if (exclusiones.length === 0) continue;
      const firma = exclusiones.map((r) => `${r.cx.toFixed(1)},${r.cz.toFixed(1)}`).sort().join('|');
      if (otra._firmaPlazas === firma) continue;
      otra._firmaPlazas = firma;
      let cambio = false;
      for (const malla of otra.capas || []) {
        if (malla.material !== this.materiales.plaza) continue;
        if (!malla.userData.geoPlazaBase) malla.userData.geoPlazaBase = malla.geometry;
        const recortada = recortarGeometriaPlaza(malla.userData.geoPlazaBase, exclusiones);
        if (malla.geometry !== malla.userData.geoPlazaBase) malla.geometry.dispose();
        malla.geometry = recortada;
        cambio = true;
      }
      if (cambio) {
        this.bloques.agregar(otra);
        this._bloquesPendientes = true;
      }
    }
  }

  _celdaEn(cx, cz) {
    const u = this._ultimaCelda;
    if (u && u.cx === cx && u.cz === cz) return u;
    const c = this.celdas.get(`${cx}_${cz}`);
    if (c) this._ultimaCelda = c;
    return c;
  }

  _indiceSuelo(celda) {
    if (celda.indiceSuelo) return celda.indiceSuelo;
    const celdaM = this.manifest.proyeccion.celda;
    const margen = 32;
    const calzada = new Set(celda.superficiesCalzada);
    const fuentes = celda.superficiesSuelo.map((m) => ({
      posiciones: m.geometry.attributes.position.array,
      indices: m.geometry.index ? m.geometry.index.array : null,
      soloSuelo: !calzada.has(m),
    }));
    if (celda.skatepark) fuentes.push({ posiciones: celda.skatepark.suelo });
    celda.indiceSuelo = new IndiceSuperficie(
      celda.cx * celdaM - margen,
      celda.cz * celdaM - margen,
      celdaM + margen * 2,
      4
    ).construir(fuentes);
    return celda.indiceSuelo;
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
      const opHalo = n > 0.08 ? THREE.MathUtils.clamp((n - 0.08) / 0.92, 0, 1) * 0.42 : 0.0;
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
      const sems = cercanas[i].rejillaSemaforos.en(x, z);
      if (sems.length === 0) continue;
      for (let j = 0; j < sems.length; j++) {
        const sem = sems[j];
        if (sem.eje !== ejeVeh) continue;
        const dx = sem.x - x;
        const dz = sem.z - z;
        const d2 = dx * dx + dz * dz;
        if (d2 > 15 * 15) continue;
        const avance = dx * ux + dz * uz;
        if (avance < 3.4 || avance > 13.5) continue;
        const lat = Math.abs(-dx * uz + dz * ux);
        if (lat < 5.6) {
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
    this.cacheCeldas = new CacheCeldas(manifest.id, './datos', limiteCacheCeldas(this.calidad), manifest.generado || '');
    this.abortador = new AbortController();
    this._notificoPrimera = false;
    this.versionCeldas++;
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
    if (this.cacheCeldas) this.cacheCeldas.limite = limiteCacheCeldas(nuevaCalidad);

    if (requiereReconstruir) {
      disponerMaterialesMundo(this.materiales);
      this.materiales = crearMaterialesMundo(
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

      // Liberar las celdas y reconstruirlas de forma escalonada desde la caché
      this.bloques.limpiar();
      this.lotes.limpiar();
      this._lotesVersion = -1;
      for (const celdaObj of this.celdas.values()) {
        this.grupoCeldas.remove(celdaObj.grupo);
        disponerCelda3D(celdaObj);
      }
      this.celdas.clear();
      this._ultimaCelda = null;
      this.versionCeldas++;
    }
    this.ultimoCentroCx = null;
    this.ultimoCentroCz = null;
  }

  _sincronizarDetalleFachada(cx, cz, maximo = Infinity) {
    if (!this.manifest) return;
    this._fachadasPendientes = false;
    let hechas = 0;
    for (const celda of [...this.celdas.values()]) {
      const dist = Math.max(Math.abs(celda.cx - cx), Math.abs(celda.cz - cz));
      const actual = Boolean(celda.detalleFachada);
      // Histéresis (<= 2 activa detalle, > 3 lo retira) para evitar reconstruir celdas en el borde al caminar/conducir.
      const quiere = Boolean(this.calidad.detalleFachada) && (actual ? dist <= 3 : dist <= 2);
      if (actual === quiere) continue;
      if (hechas >= maximo) {
        this._fachadasPendientes = true;
        return;
      }
      hechas++;
      // La celda nueva entra al bloque antes de retirar la anterior, así el bloque no queda vacío.
      const calidadCelda = { ...this.calidad, detalleFachada: quiere };
      const nueva = construirCelda3D(celda.datos, this.manifest, calidadCelda, this.materiales, this.geoFlora);
      nueva.detalleFachada = quiere;
      nueva.grupoDetalle.visible = celda.grupoDetalle.visible;
      this.grupoCeldas.add(nueva.grupo);
      this._registrarCelda(`${celda.cx}_${celda.cz}`, nueva);
      this.grupoCeldas.remove(celda.grupo);
      this.bloques.quitar(celda);
      disponerCelda3D(celda);
      this.versionCeldas++;
    }
  }

  /** Durante la pantalla de carga se construye con un presupuesto mayor. */
  establecerModoCarga(activo) {
    this.modoCarga = Boolean(activo);
    if (activo) this.fallidas.clear();
    this.maxConcurrentes = activo ? 10 : 6;
  }

  /** Celdas del mapa dentro de un radio alrededor de un punto. */
  celdasEnRadio(x, z, radio = this.calidad.radio) {
    const { cx, cz } = this.proyeccion.celdaDe(x, z);
    const lim = this.manifest.limites;
    const lista = [];
    for (let dx = -radio; dx <= radio; dx++) {
      for (let dz = -radio; dz <= radio; dz++) {
        const tx = cx + dx, tz = cz + dz;
        if (tx < lim.minCx || tx > lim.maxCx || tz < lim.minCz || tz > lim.maxCz) continue;
        lista.push({ cx: tx, cz: tz, clave: `${tx}_${tz}` });
      }
    }
    return lista;
  }

  /**
   * Espera a que las celdas pedidas estén construidas o hayan fallado.
   * Nunca espera más de `limiteMs`.
   */
  async esperarCeldas(celdas, alAvanzar = null, limiteMs = 30000, signal = null) {
    const inicio = performance.now();
    for (;;) {
      if (signal?.aborted) return;
      let listas = 0;
      for (const c of celdas) {
        if (this.celdas.has(c.clave) || (!this.pendientes.has(c.clave) && !this.cola.some((q) => q.clave === c.clave))) listas++;
      }
      alAvanzar?.(celdas.length ? listas / celdas.length : 1, listas, celdas.length);
      if (listas === celdas.length || performance.now() - inicio > limiteMs) return;
      await new Promise((r) => setTimeout(r, 30));
    }
  }

  /** Adelanta la descarga de las celdas que vienen en la dirección de avance. */
  precargarEnDireccion(x, z, ahora = performance.now()) {
    const p = this._precarga;
    if (!this.cacheCeldas || !this.abortador || this.modoCarga) return 0;
    if (p.x === null) { p.x = x; p.z = z; p.t = ahora; return 0; }
    if (ahora - p.t < 1000) return 0;
    const dx = x - p.x, dz = z - p.z;
    const dist = Math.hypot(dx, dz);
    p.x = x; p.z = z; p.t = ahora;
    if (dist < 3 || this.enCarga > 0 || this.cola.length > 0) return 0;
    const ux = dx / dist, uz = dz / dist;
    const { cx, cz } = this.proyeccion.celdaDe(x, z);
    const radio = this.calidad.radio;
    const lim = this.manifest.limites;
    let n = 0;
    for (const c of celdasPorDelante(cx, cz, ux, uz, radio)) {
      if (c.cx < lim.minCx || c.cx > lim.maxCx || c.cz < lim.minCz || c.cz > lim.maxCz) continue;
      if (this.cacheCeldas.precargar(c.cx, c.cz, this.abortador.signal)) n++;
    }
    return n;
  }

  actualizarCentro(x, z, forzar = false, radioCarga = this.calidad.radio) {
    if (!this.manifest || !this.proyeccion) return;
    const { cx, cz } = this.proyeccion.celdaDe(x, z);
    if (!forzar && cx === this.ultimoCentroCx && cz === this.ultimoCentroCz) {
      return;
    }
    this.ultimoCentroCx = cx;
    this.ultimoCentroCz = cz;

    const lim = this.manifest.limites;
    const radio = this.calidad.radio;
    // Histéresis de +1 celda al descargar en juego vivo para evitar tirones al cruzar bordes de celda.
    const radioDescarga = forzar || this.modoCarga ? radio : radio + 1;

    // Descargar celdas fuera del radio
    let descargo = false;
    for (const [clave, celda] of this.celdas.entries()) {
      const dx = Math.abs(celda.cx - cx);
      const dz = Math.abs(celda.cz - cz);
      if (dx > radioDescarga || dz > radioDescarga) {
        this.grupoCeldas.remove(celda.grupo);
        this.bloques.quitar(celda);
        disponerCelda3D(celda);
        this.celdas.delete(clave);
        this._ultimaCelda = null;
        descargo = true;
      }
    }
    if (descargo) {
      this.versionCeldas++;
      if (forzar || this.modoCarga) {
        const celdaM = this.manifest.proyeccion.celda || 256;
        this.bloques.actualizar(x, z, celdaM, (this.calidad.distCerca || 300), Infinity);
        this._bloquesPendientes = false;
      } else {
        // Reconstrucción escalonada en el bucle de render (máx. 1 bloque por cuadro) para no colgar el hilo.
        this._bloquesPendientes = true;
      }
    }
    if (forzar || this.modoCarga) {
      this._sincronizarDetalleFachada(cx, cz, Infinity);
    } else {
      this._fachadasPendientes = true;
    }

    // Planificar carga ordenada por distancia al foco
    const solicitadas = [];
    const radioPedido = Math.min(radio, radioCarga);
    for (let dx = -radioPedido; dx <= radioPedido; dx++) {
      for (let dz = -radioPedido; dz <= radioPedido; dz++) {
        const tx = cx + dx;
        const tz = cz + dz;
        if (tx < lim.minCx || tx > lim.maxCx || tz < lim.minCz || tz > lim.maxCz) {
          continue;
        }
        const clave = `${tx}_${tz}`;
        if (this.celdas.has(clave) || this.pendientes.has(clave)) continue;
        if (this.modoCarga && this.fallidas.has(clave)) continue;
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

      this.cacheCeldas
        .obtener(item.cx, item.cz, signal)
        .then((datos) => {
          // Una respuesta de un municipio anterior no debe tocar el estado actual
          if (signal.aborted) return;
          if (!datos) {
            this.fallidas.add(item.clave);
            this._terminarCarga(item);
            return;
          }
          this._colaConstruccion.push({ item, datos, signal });
          this._programarConstruccion();
        })
        .catch((err) => {
          if (signal.aborted) return;
          console.warn(`No se pudo cargar la celda ${item.clave}:`, err);
          this.fallidas.add(item.clave);
          this._terminarCarga(item);
        });
    }
    this._emitirEstadoCarga();
  }

  _terminarCarga(item) {
    this.pendientes.delete(item.clave);
    this.enCarga = Math.max(0, this.enCarga - 1);
    this._procesarCola();
  }

  _programarConstruccion() {
    if (this._construccionProgramada) return;
    this._construccionProgramada = true;
    let hecho = false;
    const turno = () => {
      if (hecho) return;
      hecho = true;
      this._construccionProgramada = false;
      this._construirPendientes();
    };
    if (typeof requestAnimationFrame === 'function') {
      // Cede al menos un cuadro de render entre celdas construidas para mantener fluidez.
      requestAnimationFrame(() => setTimeout(turno, this.modoCarga ? 0 : 12));
      setTimeout(turno, 120);
    } else {
      setTimeout(turno, 0);
    }
  }

  /** Construye celdas con un presupuesto de tiempo por turno para no congelar la interfaz. */
  _construirPendientes() {
    const inicio = performance.now();
    const presupuesto = this.modoCarga ? 40 : this.celdas.size < 9 ? 20 : 4;
    const maxPorTurno = this.modoCarga ? 8 : this.celdas.size < 9 ? 2 : 1;
    let construidas = 0;
    this._colaConstruccion.sort((p, q) => p.item.d2 - q.item.d2);
    while (this._colaConstruccion.length > 0) {
      const { item, datos, signal } = this._colaConstruccion.shift();
      if (signal.aborted) continue;
      const dx = Math.abs(item.cx - (this.ultimoCentroCx ?? item.cx));
      const dz = Math.abs(item.cz - (this.ultimoCentroCz ?? item.cz));
      if (dx <= this.calidad.radio + 1 && dz <= this.calidad.radio + 1 && !this.celdas.has(item.clave)) {
        try {
          const cerca = Math.max(dx, dz) <= 2;
          const calidadCelda = { ...this.calidad, detalleFachada: Boolean(this.calidad.detalleFachada) && cerca };
          const celdaObj = construirCelda3D(datos, this.manifest, calidadCelda, this.materiales, this.geoFlora);
          celdaObj.detalleFachada = calidadCelda.detalleFachada;
          this.grupoCeldas.add(celdaObj.grupo);
          this._registrarCelda(item.clave, celdaObj);
          this.versionCeldas++;
          construidas++;
          if (!this._notificoPrimera && typeof this.onPrimeraCelda === 'function') {
            if (item.cx === this.ultimoCentroCx && item.cz === this.ultimoCentroCz) {
              this._notificoPrimera = true;
              this.onPrimeraCelda();
            }
          }
          if (typeof this.onCeldaCargada === 'function') this.onCeldaCargada(celdaObj);
        } catch (err) {
          console.warn(`No se pudo construir la celda ${item.clave}:`, err);
        }
      }
      this._terminarCarga(item);
      if (construidas >= maxPorTurno || performance.now() - inicio > presupuesto) break;
    }
    if (this._colaConstruccion.length > 0) this._programarConstruccion();
  }

  _emitirEstadoCarga() {
    if (typeof this.onEstadoCarga === 'function') {
      const centroListo =
        this.ultimoCentroCx !== null &&
        this.ultimoCentroCz !== null &&
        this.celdas.has(`${this.ultimoCentroCx}_${this.ultimoCentroCz}`);
      this.onEstadoCarga({
        cargadas: this.celdas.size,
        pendientes: this.enCarga + this.cola.length,
        centroListo,
      });
    }
  }

  alturaTerreno(x, z) {
    if (!this.manifest || !this.proyeccion) return 0;
    const { cx, cz } = this.proyeccion.celdaDe(x, z);
    const celda = this._celdaEn(cx, cz);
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
  /** Intercambiador con dos niveles si (x, z) cae en su recinto. */
  pasoElevado(x, z) {
    if (x < 840 || x >= 1240 || z < -1730 || z >= -1330 || this.manifest?.id !== INTERCAMBIADOR.ciudad) return null;
    return obtenerIntercambiador();
  }

  /**
   * Con `yRef` se elige el nivel más cercano a la altura que traía un actor
   * donde el puente se superpone a la vía inferior.
   */
  alturaSuperficie(x, z, incluirAceras = true, yRef = undefined) {
    const base = this._alturaSuelo(x, z, incluirAceras);
    const paso = this.pasoElevado(x, z);
    return paso ? paso.nivel(x, z, base, yRef) : base;
  }

  _alturaSuelo(x, z, incluirAceras = true) {
    const yBase = this.alturaTerreno(x, z);
    const respaldo = yBase + 0.1;
    if (!this.manifest || !this.proyeccion || this.celdas.size === 0) return respaldo;

    const celdaM = this.proyeccion.celda;
    const cx = Math.floor(x / celdaM);
    const cz = Math.floor(z / celdaM);
    const lx = x - cx * celdaM;
    const lz = z - cz * celdaM;
    const margen = 2.5;
    const ox = lx < margen ? -1 : lx > celdaM - margen ? 1 : 0;
    const oz = lz < margen ? -1 : lz > celdaM - margen ? 1 : 0;
    const yMax = yBase + 4.5;

    let y = -Infinity;
    const c0 = this._celdaEn(cx, cz);
    if (c0) y = this._indiceSuelo(c0).consultar(x, z, incluirAceras, yMax);
    if (ox !== 0) {
      const c = this.celdas.get(`${cx + ox}_${cz}`);
      if (c) y = Math.max(y, this._indiceSuelo(c).consultar(x, z, incluirAceras, yMax));
    }
    if (oz !== 0) {
      const c = this.celdas.get(`${cx}_${cz + oz}`);
      if (c) y = Math.max(y, this._indiceSuelo(c).consultar(x, z, incluirAceras, yMax));
    }
    if (ox !== 0 && oz !== 0) {
      const c = this.celdas.get(`${cx + ox}_${cz + oz}`);
      if (c) y = Math.max(y, this._indiceSuelo(c).consultar(x, z, incluirAceras, yMax));
    }
    return y > -Infinity ? y : respaldo;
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
    const cache = this._cacheCercanas;
    const k = `${cx}_${cz}_${radioCeldas}`;
    if (cache.k === k && cache.v === this.versionCeldas) return cache.lista;
    const out = [];
    cache.k = k;
    cache.v = this.versionCeldas;
    cache.lista = out;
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
      const rej = cercanas[i].rejillaEdificios;
      const ix0 = Math.floor((x - holgura) / rej.tam), ix1 = Math.floor((x + holgura) / rej.tam);
      const iz0 = Math.floor((z - holgura) / rej.tam), iz1 = Math.floor((z + holgura) / rej.tam);
      for (let ix = ix0; ix <= ix1; ix++) for (let iz = iz0; iz <= iz1; iz++) {
      const edifs = rej.en(ix * rej.tam + 0.5, iz * rej.tam + 0.5);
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
              mejorVia = { x: res.x, z: res.z, yaw: Math.atan2(-(pts[k + 1][0] - pts[k][0]), -(pts[k + 1][1] - pts[k][1])) };
            }
          }
        }
      }
      if (mejorVia && mejorD2 < 240 * 240) {
        return mejorVia;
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

  actualizarEtiquetas(camara, vistaElevada, forzar = false) {
    if (!this.manifest) return;
    const distMaxCalle = vistaElevada ? 520 : 220;
    const distMaxLugar = vistaElevada ? 2800 : 900;
    const celdaM = this.manifest.proyeccion.celda || 256;
    const q = this.calidad;
    const cam = camara.position;
    const ySuelo = this.alturaTerreno(cam.x, cam.z);
    const alturaCam = Math.max(0, cam.y - ySuelo);
    const radioDetalleM = (q.radioDetalleCeldas || 1) * celdaM;
    const maxDistDetalle = vistaElevada ? radioDetalleM * 1.3 : radioDetalleM;
    const maxDistArbol = q.distArboles || 260;
    const maxDistArbolLejos = q.distArbolesLejos || 700;

    camara.getWorldDirection(this._dirTmp);
    const movido = this._lotesPos.distanceToSquared(cam) > 10 * 10;
    const girado = this._lotesDir.dot(this._dirTmp) < 0.96;
    const ahora = performance.now();
    const cambio =
      this._lotesVersion === -1 ||
      this._lotesElevada !== vistaElevada ||
      (this._lotesVersion !== this.versionCeldas && (ahora - (this._lotesT || 0) > 250 || this.enCarga === 0));
    if (cambio) this._lotesT = ahora;
    let construyoBloque = false;
    if (forzar || movido || girado || cambio || this._bloquesPendientes) {
      const distCerca = (q.distCerca || 300) + alturaCam * 0.6;
      const antes = this._bloquesPendientes;
      this._bloquesPendientes = this.bloques.actualizar(cam.x, cam.z, celdaM, distCerca, forzar ? Infinity : 4);
      construyoBloque = antes || this._bloquesPendientes;
    }
    if (
      this._fachadasPendientes &&
      this.ultimoCentroCx !== null &&
      !construyoBloque &&
      (forzar || ahora - (this._ultimaFachadaMs || 0) > 380)
    ) {
      this._ultimaFachadaMs = ahora;
      this._sincronizarDetalleFachada(this.ultimoCentroCx, this.ultimoCentroCz, forzar ? Infinity : 1);
    }
    if (forzar || movido || girado || cambio) {
      this._lotesVersion = this.versionCeldas;
      this._lotesElevada = vistaElevada;
      this._lotesPos.copy(cam);
      this._lotesDir.copy(this._dirTmp);
      const fx = this._dirTmp.x, fz = this._dirTmp.z;
      const fl = Math.hypot(fx, fz) || 1;
      const ux = fx / fl, uz = fz / fl;
      this.lotes.iniciar();
      for (const celda of this.celdas.values()) {
        const x0 = celda.cx * celdaM, z0 = celda.cz * celdaM;
        const dx = Math.max(x0 - cam.x, 0, cam.x - (x0 + celdaM));
        const dz = Math.max(z0 - cam.z, 0, cam.z - (z0 + celdaM));
        const d = Math.hypot(dx, dz, alturaCam * 0.5);
        const cx = x0 + celdaM / 2 - cam.x, cz = z0 + celdaM / 2 - cam.z;
        // Margen amplio detrás de la cámara para evitar aparición brusca al girar
        const detras = !vistaElevada && d > 180 && (cx * ux + cz * uz) < -celdaM * 1.15;
        const detalle = !detras && d <= maxDistDetalle * (celda.grupoDetalle.visible ? 1.15 : 1);
        celda.grupoDetalle.visible = detalle;
        if (detras) continue;
        if (d <= maxDistArbolLejos + alturaCam) {
          for (const i of celda.instancias) this.lotes.agregar(i);
          celda._arbolCerca = d <= maxDistArbol * (celda._arbolCerca ? 1.15 : 1);
          const arboles = celda._arbolCerca ? celda.instanciasArboles : celda.instanciasLejanas;
          for (const i of arboles) this.lotes.agregar(i);
        }
        if (detalle) {
          for (const i of celda.instanciasDetalle) {
            if (i.menor && d > maxDistDetalle * 0.72) continue;
            this.lotes.agregar(i);
          }
        }
      }
      this.lotes.finalizar();
    }

    this._cuadroEtiq = (this._cuadroEtiq || 0) + 1;
    if (!forzar && this._cuadroEtiq % 3 !== 0) return;
    for (const celda of this.celdas.values()) {
      for (let i = 0; i < celda.etiquetas.length; i++) {
        const sp = celda.etiquetas[i];
        const esCalle = sp.userData.esCalle;
        const d = cam.distanceTo(sp.position);
        const minD = esCalle ? 22 : 16;
        const maxD = esCalle ? distMaxCalle : distMaxLugar;
        sp.visible = d >= minD && d < maxD;
        if (sp.visible) {
          const factor = THREE.MathUtils.clamp(d / (esCalle ? 185 : 270), 0.55, vistaElevada ? 1.85 : 1.25);
          sp.scale.set(sp.userData.anchoBase * factor, sp.userData.altoBase * factor, 1);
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
    this._colaConstruccion = [];
    this.pendientes.clear();
    this.enCarga = 0;
    this._precarga = { x: null, z: null, t: 0 };
    this.fallidas.clear();
    this._fachadasPendientes = false;
    this._ultimaCelda = null;
    this.ultimoCentroCx = null;
    this.ultimoCentroCz = null;
    this.versionCeldas++;
    this.limpiarResaltado();

    this.bloques.limpiar();
    this.lotes.limpiar();
    this._lotesVersion = -1;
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
    this.bloques.matLejano.dispose();
    disponerGeometriasFloraYMobiliario(this.geoFlora);
    this.escena.remove(this.grupoCeldas);
    this.escena.remove(this.grupoResaltado);
  }
}
