/**
 * Monitor de rendimiento GPU, detección de capacidades WebGL 2 y
 * Resolución Dinámica Adaptable (DRS) para Android y escritorio.
 *
 * Mide exclusivamente valores reales del motor WebGL (renderer.info,
 * tiempos de cuadro via performance.now y memoria JS cuando está disponible).
 */

/** Elige un perfil inicial según las capacidades del dispositivo. */
export function recomendarCalidad({ esMovil, esSoftware, maxTextureSize, memoriaDispositivoGB, nucleos, gpuRenderer = '' }) {
  if (esMovil || esSoftware || maxTextureSize < 4096) return 'bajo';
  if (memoriaDispositivoGB !== null && memoriaDispositivoGB <= 4) return 'bajo';
  if (nucleos <= 2) return 'bajo';
  const dedicada = /nvidia|geforce|rtx|gtx|radeon rx|radeon pro|apple m\d (pro|max|ultra)/i.test(gpuRenderer);
  if (dedicada && nucleos >= 8 && (memoriaDispositivoGB === null || memoriaDispositivoGB >= 8)) return 'alto';
  return 'medio';
}

export function detectarCapacidadesGPU(renderizador, esMovil = false) {
  const gl = renderizador?.getContext?.();
  let gpuRenderer = 'Desconocido';
  let gpuVendor = 'Desconocido';
  let esSoftware = false;

  if (gl) {
    try {
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      if (ext) {
        gpuRenderer = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || 'Desconocido');
        gpuVendor = String(gl.getParameter(ext.UNMASKED_VENDOR_WEBGL) || 'Desconocido');
      } else {
        gpuRenderer = String(gl.getParameter(gl.RENDERER) || 'WebGL 2');
      }
      esSoftware = /swiftshader|llvmpipe|software|mesa offscreen|basic render/i.test(gpuRenderer);
    } catch {
      gpuRenderer = 'WebGL 2';
    }
  }

  const maxTextureSize = renderizador?.capabilities?.maxTextureSize || 4096;
  const maxAnisotropia = renderizador?.capabilities?.getMaxAnisotropy?.() || 4;
  const nucleos = typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || 4 : 4;
  const memoriaDispositivoGB =
    typeof navigator !== 'undefined' && typeof navigator.deviceMemory === 'number'
      ? navigator.deviceMemory
      : null;

  const nivelRecomendado = recomendarCalidad({ esMovil, esSoftware, maxTextureSize, memoriaDispositivoGB, nucleos, gpuRenderer });

  return {
    gpuRenderer,
    gpuVendor,
    esSoftware,
    esMovil,
    maxTextureSize,
    maxAnisotropia,
    nucleos,
    memoriaDispositivoGB,
    nivelRecomendado,
  };
}

export class MonitorRendimiento {
  constructor(renderizador, esMovil = false, opciones = {}) {
    this.renderizador = renderizador;
    this.esMovil = Boolean(esMovil);
    this.capacidades = detectarCapacidadesGPU(renderizador, this.esMovil);

    this.fpsObjetivoBajo = opciones.fpsObjetivoBajo ?? (this.esMovil ? 26 : 38);
    this.fpsObjetivoAlto = opciones.fpsObjetivoAlto ?? (this.esMovil ? 44 : 54);
    this.escalaMin = opciones.escalaMin ?? (this.esMovil ? 0.72 : 0.78);
    this.escalaMax = 1.0;

    this.escalaResolucion = 1.0;
    this._prBase = 1.0;
    this._onCambioEscala = opciones.onCambioEscala || null;
    this._onBajarCalidad = opciones.onBajarCalidad || null;
    this._segsCriticos = 0;

    this._cuadrosVentana = 0;
    this._tiempoVentana = 0;
    this._segsBajos = 0;
    this._segsAltos = 0;

    this.fps = 0;
    this.frameTimeMs = 0;
    this.fpsMin = 0;
    this.fpsMax = 0;
    this._historialFps = [];
    this._ultimoCambio = 0;
  }

  establecerPixelRatioBase(prBase) {
    this._prBase = Math.max(0.75, prBase || 1.0);
    this.escalaResolucion = 1.0;
    this._segsBajos = 0;
    this._segsAltos = 0;
    this._segsCriticos = 0;
  }

  registrarCuadro(dtRealSeg, ahoraMs = performance.now()) {
    if (!Number.isFinite(dtRealSeg) || dtRealSeg <= 0 || dtRealSeg > 1.5) return false;
    this._cuadrosVentana++;
    this._tiempoVentana += dtRealSeg;

    if (this._tiempoVentana < 1.0) return false;

    const fpsMedido = this._cuadrosVentana / this._tiempoVentana;
    this.fps = Math.round(fpsMedido * 10) / 10;
    this.frameTimeMs = Math.round((this._tiempoVentana / this._cuadrosVentana) * 1000 * 10) / 10;

    this._historialFps.push(this.fps);
    if (this._historialFps.length > 20) this._historialFps.shift();
    this.fpsMin = Math.min(...this._historialFps);
    this.fpsMax = Math.max(...this._historialFps);

    this._cuadrosVentana = 0;
    this._tiempoVentana = 0;

    // Resolución dinámica (DRS): reducir suavemente si baja el FPS sostenido, recuperar si hay margen
    if (ahoraMs - this._ultimoCambio > 2400) {
      if (this.fps < this.fpsObjetivoBajo) {
        this._segsBajos++;
        this._segsAltos = 0;
        if (this._segsBajos >= 2 && this.escalaResolucion > this.escalaMin + 0.01) {
          this.escalaResolucion = Math.max(this.escalaMin, Math.round((this.escalaResolucion - 0.12) * 100) / 100);
          this._segsBajos = 0;
          this._ultimoCambio = ahoraMs;
          if (typeof this._onCambioEscala === 'function') {
            this._onCambioEscala(this.obtenerPixelRatioEfectivo(), this.escalaResolucion);
          }
        }
      } else if (this.fps >= this.fpsObjetivoAlto) {
        this._segsAltos++;
        this._segsBajos = 0;
        if (this._segsAltos >= 3 && this.escalaResolucion < this.escalaMax - 0.01) {
          this.escalaResolucion = Math.min(this.escalaMax, Math.round((this.escalaResolucion + 0.08) * 100) / 100);
          this._segsAltos = 0;
          this._ultimoCambio = ahoraMs;
          if (typeof this._onCambioEscala === 'function') {
            this._onCambioEscala(this.obtenerPixelRatioEfectivo(), this.escalaResolucion);
          }
        }
      } else {
        this._segsBajos = 0;
        this._segsAltos = 0;
      }
    }

    // Si aun con la resolución mínima el rendimiento sigue bajo, pedir un perfil inferior
    if (this.fps < this.fpsObjetivoBajo && this.escalaResolucion <= this.escalaMin + 0.01) {
      this._segsCriticos++;
      if (this._segsCriticos >= 6 && this._onBajarCalidad) {
        this._segsCriticos = 0;
        this._onBajarCalidad();
      }
    } else {
      this._segsCriticos = 0;
    }

    return true;
  }

  obtenerPixelRatioEfectivo() {
    const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    const techo = Math.min(dpr, this._prBase);
    return Math.max(0.68, Math.round(techo * this.escalaResolucion * 100) / 100);
  }

  obtenerMetricas() {
    const info = this.renderizador?.info;
    const memPerf = typeof performance !== 'undefined' ? performance.memory : null;
    const jsHeapMB = memPerf?.usedJSHeapSize
      ? Math.round((memPerf.usedJSHeapSize / (1024 * 1024)) * 10) / 10
      : null;
    const jsHeapLimiteMB = memPerf?.jsHeapSizeLimit
      ? Math.round((memPerf.jsHeapSizeLimit / (1024 * 1024)) * 10) / 10
      : null;

    return {
      fps: this.fps,
      fpsMin: this.fpsMin,
      fpsMax: this.fpsMax,
      frameTimeMs: this.frameTimeMs,
      escalaResolucion: this.escalaResolucion,
      pixelRatioEfectivo: this.obtenerPixelRatioEfectivo(),
      drawCalls: info?.render?.calls ?? 0,
      triangulos: info?.render?.triangles ?? 0,
      geometrias: info?.memory?.geometries ?? 0,
      texturas: info?.memory?.textures ?? 0,
      jsHeapMB,
      jsHeapLimiteMB,
      gpuRenderer: this.capacidades.gpuRenderer,
      esSoftwareGPU: this.capacidades.esSoftware,
      esMovil: this.esMovil,
      nivelRecomendado: this.capacidades.nivelRecomendado,
    };
  }
}
