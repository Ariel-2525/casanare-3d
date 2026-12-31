/**
 * Service Worker de LlanoCity.
 *
 * 1. App shell y recursos compilados: se precargan al instalar. La navegación usa
 *    Network-First y los recursos con hash Cache-First.
 * 2. Índice, manifiestos y minimapas: Network-First con caché permanente.
 * 3. Modelos 3D: Cache-First.
 * 4. Celdas cartográficas: Cache-First en una caché versionada por el contenido de los datos.
 */

const VERSION = 'casanare-3d-dev';
const RECURSOS = [];
const VERSION_DATOS = 'dev';
const REVISION_CELDAS = 'r3';
const VERSION_MODELOS = 'dev';
const REVISION_MODELOS = 'r2';
const CACHE_SHELL = `${VERSION}-shell`;
const CACHE_DATOS = `${VERSION}-datos`;
const CACHE_MODELOS = `casanare-3d-modelos-${VERSION_MODELOS}-${REVISION_MODELOS}`;
const CACHE_CELDAS = `casanare-3d-celdas-${VERSION_DATOS}-${REVISION_CELDAS}`;
const MAX_CELDAS_CACHE = 240;

const SHELL_URLS = [
  './',
  './index.html',
  './favicon.ico',
  './favicon.svg',
  './favicon-32x32.png',
  './manifest.webmanifest',
  './icono-192.png',
  './icono-512.png',
  './icono-maskable-192.png',
  './apple-touch-icon.png',
  ...RECURSOS,
];
const MODELOS_BASE = [
  './modelos/llanero.glb',
  './modelos/auto_deportivo.glb',
  './modelos/flota_sedan.glb',
  './modelos/flota_coupe.glb',
  './modelos/flota_pickup.glb',
  './modelos/flota_suv.glb',
  './modelos/flota_moto.glb',
  './modelos/flota_piloto.glb',
];

function esRespuestaValida(resp, req = null) {
  if (!resp || !resp.ok || resp.status !== 200) return false;
  if (req && req.mode === 'navigate') return true;
  const ruta = req ? new URL(req.url).pathname : '';
  if (!req || /\/(modelos|celdas|datos|recursos)\//.test(ruta)) {
    const ct = (resp.headers.get('content-type') || '').toLowerCase();
    // Evita guardar el fallback HTML de la SPA como si fuera un modelo GLB, celda o bundle JS/CSS.
    if (ct.includes('text/html')) return false;
  }
  return true;
}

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
      await Promise.allSettled(
        MODELOS_BASE.map(async (u) => {
          const resp = await fetch(u);
          if (esRespuestaValida(resp)) await modelos.put(u, resp);
        })
      );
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
    if (esRespuestaValida(resp, event.request)) {
      const copia = resp.clone();
      event.waitUntil(
        cache.put(event.request, copia).then(() => (limite ? recortarCache(cache, limite) : null)).catch(() => {})
      );
    }
    return resp;
  } catch (err) {
    const respaldo = await cache.match(event.request, { ignoreSearch: true, ignoreVary: true });
    if (respaldo && esRespuestaValida(respaldo, event.request)) return respaldo;
    throw err;
  }
}

async function primeroCache(event, nombre, limite = 0) {
  const cache = await caches.open(nombre);
  // Algunos servidores envían `Vary: Origin`; los recursos estáticos son los mismos para todos.
  const enCache = await cache.match(event.request, { ignoreVary: true });
  if (enCache) {
    if (esRespuestaValida(enCache, event.request)) return enCache;
    await cache.delete(event.request, { ignoreVary: true });
  }
  const resp = await fetch(event.request);
  if (esRespuestaValida(resp, event.request)) {
    const copia = resp.clone();
    event.waitUntil(
      cache.put(event.request, copia).then(() => (limite ? recortarCache(cache, limite) : null)).catch(() => {})
    );
  }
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
    // Sin versión de datos (desarrollo) se consulta la red para no servir celdas viejas.
    event.respondWith(VERSION_DATOS === 'dev'
      ? primeroRed(event, CACHE_CELDAS, MAX_CELDAS_CACHE)
      : primeroCache(event, CACHE_CELDAS, MAX_CELDAS_CACHE));
  } else if (ruta.includes('/datos/')) {
    event.respondWith(primeroRed(event, CACHE_DATOS));
  } else if (ruta.includes('/recursos/')) {
    event.respondWith(primeroCache(event, CACHE_SHELL));
  } else {
    event.respondWith(primeroRed(event, CACHE_SHELL));
  }
});
