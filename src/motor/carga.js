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
  constructor(ciudadId, baseDatos = './datos', limite = 220) {
    this.ciudadId = ciudadId;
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
    const url = `${this.baseDatos}/${this.ciudadId}/celdas/${k}.json.gz`;
    const promesa = cargarJsonComprimido(url, signal)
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

  limpiar() {
    this.cache.clear();
    this.enVuelo.clear();
  }
}
