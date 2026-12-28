import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';

/** Huella del contenido de una carpeta, para versionar sus cachés. */
function huellaCarpeta(dir) {
  const h = createHash('sha1');
  const recorrer = (d) => {
    for (const n of readdirSync(d).sort()) {
      const ruta = resolve(d, n);
      if (statSync(ruta).isDirectory()) recorrer(ruta);
      else h.update(ruta.slice(dir.length)).update(readFileSync(ruta));
    }
  };
  recorrer(dir);
  return h.digest('hex').slice(0, 12);
}

/** Inyecta en sw.js la lista de recursos compilados y una versión derivada de ellos. */
function precargaServiceWorker() {
  let outDir = 'dist';
  let recursos = [];
  return {
    name: 'precarga-sw',
    apply: 'build',
    configResolved(cfg) {
      outDir = resolve(cfg.root, cfg.build.outDir);
    },
    generateBundle(_opts, bundle) {
      recursos = Object.keys(bundle).filter((f) => /\.(js|css)$/.test(f)).map((f) => `./${f}`);
    },
    closeBundle() {
      const ruta = resolve(outDir, 'sw.js');
      const original = readFileSync(ruta, 'utf8');
      const datos = huellaCarpeta(resolve(outDir, 'datos'));
      const modelos = huellaCarpeta(resolve(outDir, 'modelos'));
      const version = createHash('sha1')
        .update(datos)
        .update(modelos)
        .update(recursos.join('|'))
        .update(original)
        .update(readFileSync(resolve(outDir, 'index.html')))
        .digest('hex')
        .slice(0, 10);
      const src = original
        .replace("const VERSION = 'casanare-3d-dev';", `const VERSION = 'casanare-3d-${version}';`)
        .replace("const VERSION_DATOS = 'dev';", `const VERSION_DATOS = '${datos}';`)
        .replace("const VERSION_MODELOS = 'dev';", `const VERSION_MODELOS = '${modelos}';`)
        .replace('const RECURSOS = [];', `const RECURSOS = ${JSON.stringify(recursos)};`);
      writeFileSync(ruta, src);
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [precargaServiceWorker()],
  build: {
    outDir: 'dist',
    assetsDir: 'recursos',
    sourcemap: false,
    target: 'es2020',
    chunkSizeWarningLimit: 1200,
    rollupOptions: {
      output: {
        manualChunks: {
          three: ['three'],
          efectos: ['postprocessing', 'gsap'],
        },
      },
    },
  },
  server: {
    port: 5173,
  },
  preview: {
    port: 4173,
  },
});
