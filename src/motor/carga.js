const decodificadorUtf8 = new TextDecoder('utf-8');

/**
 * Decodifica una respuesta que puede venir comprimida en gzip crudo (1f 8b)
 * o ya descomprimida por el servidor web / CDN.
 */
async function decodificarJsonPosibleGzip(respuesta) {
  const buffer = await respuesta.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  if (bytes.length >= 2 && bytes[0] === 0x1f && bytes[1] === 0x8b) {
    if (typeof DecompressionStream !== 'function') {
      throw new Error(
        'Este navegador no admite DecompressionStream para leer celdas cartográficas comprimidas.'
      );
    }
    const flujo = new Blob([bytes])
      .stream()
      .pipeThrough(new DecompressionStream('gzip'));
    const texto = await new Response(flujo).text();
    return JSON.parse(texto);
  }
  const texto = decodificadorUtf8.decode(bytes);
  return JSON.parse(texto);
}

export const LIMITE_CARGA_MS = 12000;

function errorAbortado() {
  const e = new Error('Carga cancelada');
  e.name = 'AbortError';
  return e;
}

/**
 * Ejecuta una carga con límite de tiempo y un único reintento.
 * `tarea(signal)` recibe una señal que se cancela al vencer el plazo.
 */
export async function conReintento(tarea, { limiteMs = LIMITE_CARGA_MS, signal = null, reintentos = 1 } = {}) {
  let ultimo;
  for (let intento = 0; intento <= reintentos; intento++) {
    if (signal?.aborted) throw errorAbortado();
    const ctrl = new AbortController();
    let timer;
    let alAbortar;
    try {
      return await Promise.race([
        Promise.resolve().then(() => tarea(ctrl.signal, intento)),
        new Promise((_, rej) => {
          timer = setTimeout(() => {
            ctrl.abort();
            rej(new Error('Tiempo de carga agotado'));
          }, limiteMs);
          if (signal) {
            alAbortar = () => { ctrl.abort(); rej(errorAbortado()); };
            signal.addEventListener('abort', alAbortar, { once: true });
          }
        }),
      ]);
    } catch (err) {
      if (signal?.aborted) throw errorAbortado();
      ultimo = err;
    } finally {
      clearTimeout(timer);
      if (alAbortar) signal.removeEventListener('abort', alAbortar);
    }
  }
  throw ultimo;
}

/** Espera una promesa como máximo `ms`; devuelve `respaldo` si falla o se demora. */
export function conLimite(promesa, ms, respaldo = null) {
  let timer;
  return Promise.race([
    Promise.resolve(promesa).catch(() => respaldo),
    new Promise((res) => { timer = setTimeout(() => res(respaldo), ms); }),
  ]).finally(() => clearTimeout(timer));
}

/** Carga un GLB con límite de tiempo y un reintento (el reintento salta caché vieja). */
export function cargarGLBConReintento(loader, url, limiteMs = 15000) {
  return conReintento((signal, intento) => new Promise((res, rej) => {
    signal.addEventListener('abort', () => rej(errorAbortado()), { once: true });
    const destino = intento > 0 ? `${url}${url.includes('?') ? '&' : '?'}r=${Date.now()}` : url;
    loader.load(destino, res, undefined, rej);
  }), { limiteMs });
}

export async function cargarJson(url, signal) {
  const resp = await fetch(url, { signal });
  if (!resp.ok) {
    throw new Error(`No se pudo cargar ${url} (HTTP ${resp.status}).`);
  }
  return resp.json();
}

export async function cargarJsonComprimido(url, signal) {
  const resp = await fetch(url, { signal });
  if (resp.status === 404) return null;
  if (!resp.ok) {
    throw new Error(`No se pudo cargar ${url} (HTTP ${resp.status}).`);
  }
  return decodificarJsonPosibleGzip(resp);
}

export async function cargarIndice(baseDatos = './datos') {
  return cargarJson(`${baseDatos}/indice.json`);
}

export async function cargarManifest(ciudadId, baseDatos = './datos', signal) {
  return cargarJson(`${baseDatos}/${ciudadId}/manifest.json`, signal);
}

export async function cargarMinimapa(ciudadId, baseDatos = './datos', signal) {
  return cargarJsonComprimido(`${baseDatos}/${ciudadId}/minimapa.json.gz`, signal);
}

export class CacheCeldas {
  constructor(ciudadId, baseDatos = './datos', limite = 220, version = '') {
    this.ciudadId = ciudadId;
    this.version = version ? `?v=${encodeURIComponent(version)}` : '';
    this.baseDatos = baseDatos;
    this.limite = limite;
    this.cache = new Map();
    this.enVuelo = new Map();
  }

  clave(cx, cz) {
    return `${cx}_${cz}`;
  }

  obtener(cx, cz, signal) {
    const k = this.clave(cx, cz);
    if (this.cache.has(k)) {
      const val = this.cache.get(k);
      this.cache.delete(k);
      this.cache.set(k, val);
      return Promise.resolve(val);
    }
    if (this.enVuelo.has(k)) {
      return this.enVuelo.get(k);
    }
    const url = `${this.baseDatos}/${this.ciudadId}/celdas/${k}.json.gz${this.version}`;
    const promesa = conReintento((s) => cargarJsonComprimido(url, s), { limiteMs: this.limiteMs || LIMITE_CARGA_MS, signal })
      .then((datos) => {
        this.enVuelo.delete(k);
        if (datos) {
          this.cache.set(k, datos);
          while (this.cache.size > this.limite) {
            const primera = this.cache.keys().next().value;
            this.cache.delete(primera);
          }
        }
        return datos;
      })
      .catch((err) => {
        this.enVuelo.delete(k);
        if (err && err.name === 'AbortError') return null;
        throw err;
      });

    this.enVuelo.set(k, promesa);
    return promesa;
  }

  /** Descarga una celda por adelantado sin construirla. */
  precargar(cx, cz, signal) {
    const k = this.clave(cx, cz);
    if (this.cache.has(k) || this.enVuelo.has(k)) return false;
    this.obtener(cx, cz, signal).catch(() => {});
    return true;
  }

  limpiar() {
    this.cache.clear();
    this.enVuelo.clear();
  }
}
