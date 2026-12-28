/**
 * Service Worker de Casanare 3D (PWA con caché inteligente y acotada).
 *
 * Estrategias:
 * 1. App shell y recursos estáticos (HTML, JS, CSS, SVG, manifest): Stale-While-Revalidate.
 * 2. Modelos 3D GLB y texturas locales (/modelos/): Cache-First (se descargan una sola vez).
 * 3. Celdas cartográficas (/datos/.../celdas/*.json.gz): Network-First con caché LRU
 *    acotada a MAX_CELDAS_CACHE (120 celdas) para permitir revisitas offline sin llenar
 *    el almacenamiento del dispositivo con todo el mundo 3D.
 */

const VERSION = 'casanare-3d-v2';
const CACHE_SHELL = `${VERSION}-shell`;
const CACHE_MODELOS = `${VERSION}-modelos`;
const CACHE_CELDAS = `${VERSION}-celdas`;
const MAX_CELDAS_CACHE = 120;

const SHELL_URLS = ['./', './index.html', './favicon.svg', './manifest.webmanifest'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_SHELL)
      .then((cache) => cache.addAll(SHELL_URLS).catch(() => {}))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  const permitidos = new Set([CACHE_SHELL, CACHE_MODELOS, CACHE_CELDAS]);
  event.waitUntil(
    caches
      .keys()
      .then((claves) =>
        Promise.all(claves.filter((k) => !permitidos.has(k)).map((k) => caches.delete(k)))
      )
      .then(() => self.clients.claim())
  );
});

async function recortarCacheLRU(nombreCache, limite) {
  const cache = await caches.open(nombreCache);
  const claves = await cache.keys();
  if (claves.length <= limite) return;
  const sobrantes = claves.length - limite;
  for (let i = 0; i < sobrantes; i++) {
    await cache.delete(claves[i]);
  }
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  const ruta = url.pathname;

  // 1. Modelos 3D GLB y texturas de vehículos/personajes: Cache-First
  if (ruta.includes('/modelos/')) {
    event.respondWith(
      caches.open(CACHE_MODELOS).then(async (cache) => {
        const enCache = await cache.match(req);
        if (enCache) return enCache;
        const resp = await fetch(req);
        if (resp && resp.ok) {
          cache.put(req, resp.clone()).catch(() => {});
        }
        return resp;
      })
    );
    return;
  }

  // 2. Celdas cartográficas y manifiestos (/datos/): Network-First con límite LRU
  if (ruta.includes('/datos/')) {
    event.respondWith(
      caches.open(CACHE_CELDAS).then(async (cache) => {
        try {
          const resp = await fetch(req);
          if (resp && resp.ok) {
            cache
              .put(req, resp.clone())
              .then(() => recortarCacheLRU(CACHE_CELDAS, MAX_CELDAS_CACHE))
              .catch(() => {});
          }
          return resp;
        } catch {
          const respaldo = await cache.match(req);
          if (respaldo) return respaldo;
          throw new Error('Sin conexión y celda no almacenada en caché local');
        }
      })
    );
    return;
  }

  // 3. App shell y bundles compilados (/recursos/, index.html, manifest): Stale-While-Revalidate
  event.respondWith(
    caches.open(CACHE_SHELL).then(async (cache) => {
      const enCache = await cache.match(req);
      const red = fetch(req)
        .then((resp) => {
          if (resp && resp.ok) {
            cache.put(req, resp.clone()).catch(() => {});
          }
          return resp;
        })
        .catch(() => enCache);
      return enCache || red;
    })
  );
});
