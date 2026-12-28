/**
 * Service Worker de Casanare 3D.
 *
 * 1. App shell y recursos compilados: se precargan al instalar. La navegación usa
 *    Network-First y los recursos con hash Cache-First.
 * 2. Índice, manifiestos y minimapas: Network-First con caché permanente.
 * 3. Modelos 3D: Cache-First.
 * 4. Celdas cartográficas: Network-First con caché acotada.
 */

const VERSION = 'casanare-3d-dev';
const RECURSOS = [];
const CACHE_SHELL = `${VERSION}-shell`;
const CACHE_DATOS = `${VERSION}-datos`;
const CACHE_MODELOS = `${VERSION}-modelos`;
const CACHE_CELDAS = `${VERSION}-celdas`;
const MAX_CELDAS_CACHE = 160;

const SHELL_URLS = ['./', './index.html', './favicon.svg', './manifest.webmanifest', './icono-192.png', ...RECURSOS];
const MODELOS_BASE = ['./modelos/llanero.glb', './modelos/auto_deportivo.glb'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const shell = await caches.open(CACHE_SHELL);
      await shell.addAll(SHELL_URLS);
      const datos = await caches.open(CACHE_DATOS);
      try {
        const resp = await fetch('./datos/indice.json');
        if (resp.ok) {
          const indice = await resp.clone().json();
          await datos.put('./datos/indice.json', resp);
          const urls = (indice.ciudades || []).flatMap((c) => [
            `./datos/${c.id}/manifest.json`,
            `./datos/${c.id}/minimapa.json.gz`,
          ]);
          await Promise.allSettled(urls.map((u) => datos.add(u)));
        }
      } catch {
        // Se completará en la siguiente visita con conexión
      }
      const modelos = await caches.open(CACHE_MODELOS);
      await Promise.allSettled(MODELOS_BASE.map((u) => modelos.add(u)));
      await self.skipWaiting();
    })()
  );
});

self.addEventListener('activate', (event) => {
  const permitidos = new Set([CACHE_SHELL, CACHE_DATOS, CACHE_MODELOS, CACHE_CELDAS]);
  event.waitUntil(
    caches
      .keys()
      .then((claves) => Promise.all(claves.filter((k) => !permitidos.has(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

async function recortarCache(cache, limite) {
  const claves = await cache.keys();
  for (let i = 0; i < claves.length - limite; i++) await cache.delete(claves[i]);
}

async function primeroRed(event, nombre, limite = 0) {
  const cache = await caches.open(nombre);
  try {
    const resp = await fetch(event.request);
    if (resp.ok) {
      const copia = resp.clone();
      event.waitUntil(
        cache.put(event.request, copia).then(() => (limite ? recortarCache(cache, limite) : null)).catch(() => {})
      );
    }
    return resp;
  } catch (err) {
    const respaldo = await cache.match(event.request, { ignoreSearch: true, ignoreVary: true });
    if (respaldo) return respaldo;
    throw err;
  }
}

async function primeroCache(event, nombre) {
  const cache = await caches.open(nombre);
  // Algunos servidores envían `Vary: Origin`; los recursos estáticos son los mismos para todos.
  const enCache = await cache.match(event.request, { ignoreVary: true });
  if (enCache) return enCache;
  const resp = await fetch(event.request);
  if (resp.ok) event.waitUntil(cache.put(event.request, resp.clone()).catch(() => {}));
  return resp;
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  const ruta = url.pathname;

  if (req.mode === 'navigate') {
    event.respondWith(
      primeroRed(event, CACHE_SHELL).catch(async () => (await caches.match('./index.html')) || Response.error())
    );
  } else if (ruta.includes('/modelos/')) {
    event.respondWith(primeroCache(event, CACHE_MODELOS));
  } else if (ruta.includes('/celdas/')) {
    event.respondWith(primeroRed(event, CACHE_CELDAS, MAX_CELDAS_CACHE));
  } else if (ruta.includes('/datos/')) {
    event.respondWith(primeroRed(event, CACHE_DATOS));
  } else if (ruta.includes('/recursos/')) {
    event.respondWith(primeroCache(event, CACHE_SHELL));
  } else {
    event.respondWith(primeroRed(event, CACHE_SHELL));
  }
});
