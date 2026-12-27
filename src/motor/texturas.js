import * as THREE from 'three';

function crearCanvasTex(ancho, alto, dibujar, opciones = {}) {
  const {
    wrapS = THREE.RepeatWrapping,
    wrapT = THREE.RepeatWrapping,
    srgb = true,
    anisotropia = 8,
  } = opciones;
  const canvas = document.createElement('canvas');
  canvas.width = ancho;
  canvas.height = alto;
  const ctx = canvas.getContext('2d');
  dibujar(ctx, ancho, alto);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = wrapS;
  tex.wrapT = wrapT;
  tex.anisotropy = anisotropia;
  tex.needsUpdate = true;
  return tex;
}

function prng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Terreno de sabana y piedemonte en alta definición (1024x1024, repeat 1x1, UV en metros).
 * Sin manchas grandes repetitivas para evitar aspecto pixelado o de cuadrícula.
 */
function texturaTerreno(anisotropia) {
  const mapa = crearCanvasTex(
    1024,
    1024,
    (ctx, w, h) => {
      const rand = prng(101);
      ctx.fillStyle = '#dce2cb';
      ctx.fillRect(0, 0, w, h);

      // Variación orgánica muy suave de humedad y pradera (sin bordes duros)
      for (let i = 0; i < 180; i++) {
        const x = rand() * w;
        const y = rand() * h;
        const r = 45 + rand() * 95;
        const g = ctx.createRadialGradient(x, y, 4, x, y, r);
        const calido = rand() > 0.52;
        g.addColorStop(0, calido ? 'rgba(232, 224, 188, 0.10)' : 'rgba(116, 146, 86, 0.10)');
        g.addColorStop(1, 'rgba(220, 226, 203, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(x - r, y - r, r * 2, r * 2);
      }

      // Micro-grano fino de pastizal natural
      for (let i = 0; i < 9500; i++) {
        const x = rand() * w;
        const y = rand() * h;
        const s = 1 + rand() * 2.2;
        ctx.fillStyle =
          rand() > 0.48 ? 'rgba(84, 112, 58, 0.11)' : 'rgba(244, 238, 208, 0.10)';
        ctx.fillRect(x, y, s, s * 1.4);
      }
    },
    { anisotropia }
  );

  const relieve = crearCanvasTex(
    256,
    256,
    (ctx, w, h) => {
      const rand = prng(102);
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 2400; i++) {
        const v = Math.floor(110 + rand() * 38);
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        ctx.fillRect(rand() * w, rand() * h, 2, 2);
      }
    },
    { srgb: false, anisotropia }
  );

  return { mapa, relieve };
}

/**
 * Césped cuidado para parques urbanos y zonas verdes municipales.
 */
function texturaPastoParque(anisotropia) {
  return crearCanvasTex(
    512,
    512,
    (ctx, w, h) => {
      const rand = prng(145);
      ctx.fillStyle = '#d4e2c2';
      ctx.fillRect(0, 0, w, h);

      // Franjas sutiles de poda de parque urbano
      for (let x = 0; x < w; x += 64) {
        ctx.fillStyle = (x / 64) % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(55,90,42,0.035)';
        ctx.fillRect(x, 0, 64, h);
      }

      for (let i = 0; i < 5200; i++) {
        const x = rand() * w;
        const y = rand() * h;
        ctx.fillStyle = rand() > 0.5 ? 'rgba(72, 112, 54, 0.11)' : 'rgba(232, 240, 206, 0.10)';
        ctx.fillRect(x, y, 1.6, 2.4);
      }
    },
    { anisotropia }
  );
}

/**
 * Superficie interior de manzana urbana (patios pavimentados, concreto claro y solares).
 * Evita que las casas parezcan puestas sobre una alfombra verde tipo LEGO.
 */
function texturaLoteUrbano(anisotropia) {
  return crearCanvasTex(
    512,
    512,
    (ctx, w, h) => {
      const rand = prng(177);
      ctx.fillStyle = '#ddd6c8';
      ctx.fillRect(0, 0, w, h);

      // Placas grandes de patio / paramento urbano con ligera variación tonal
      const paso = 128;
      for (let y = 0; y < h; y += paso) {
        for (let x = 0; x < w; x += paso) {
          const d = Math.floor((rand() - 0.5) * 12);
          ctx.fillStyle = `rgb(${220 + d},${213 + d},${200 + d})`;
          ctx.fillRect(x + 2, y + 2, paso - 4, paso - 4);
        }
      }

      ctx.strokeStyle = 'rgba(122, 112, 96, 0.22)';
      ctx.lineWidth = 2;
      for (let i = 0; i <= w; i += paso) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i, h);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, i);
        ctx.lineTo(w, i);
        ctx.stroke();
      }

      for (let i = 0; i < 3600; i++) {
        ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(90,82,70,0.06)';
        ctx.fillRect(rand() * w, rand() * h, 2, 2);
      }
    },
    { anisotropia }
  );
}

function crearAsfaltoBase(ctx, w, h, oscuro, seed) {
  const rand = prng(seed);
  ctx.fillStyle = oscuro ? '#2d3239' : '#3a4048';
  ctx.fillRect(0, 0, w, h);

  // Rodadura realista en carriles izquierdo y derecho
  const g = ctx.createLinearGradient(0, 0, w, 0);
  g.addColorStop(0.0, 'rgba(14, 16, 20, 0.24)');
  g.addColorStop(0.10, 'rgba(255, 255, 255, 0.02)');
  g.addColorStop(0.27, 'rgba(255, 255, 255, 0.055)');
  g.addColorStop(0.46, 'rgba(16, 18, 22, 0.08)');
  g.addColorStop(0.54, 'rgba(16, 18, 22, 0.08)');
  g.addColorStop(0.73, 'rgba(255, 255, 255, 0.055)');
  g.addColorStop(0.90, 'rgba(255, 255, 255, 0.02)');
  g.addColorStop(1.0, 'rgba(14, 16, 20, 0.24)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  // Agregado mineral fino de asfalto en alta resolución
  for (let i = 0; i < 9500; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const s = 1 + rand() * 1.8;
    ctx.fillStyle = rand() > 0.48 ? 'rgba(255,255,255,0.055)' : 'rgba(10,12,16,0.11)';
    ctx.fillRect(x, y, s, s);
  }
}

function texturaAsfaltoPrincipal(anisotropia) {
  const mapa = crearCanvasTex(
    1024,
    1024,
    (ctx, w, h) => {
      crearAsfaltoBase(ctx, w, h, true, 201);

      // Cuneta de concreto junto al sardinel
      ctx.fillStyle = '#8d887d';
      ctx.fillRect(0, 0, 30, h);
      ctx.fillRect(w - 30, 0, 30, h);
      ctx.fillStyle = 'rgba(20, 22, 26, 0.35)';
      ctx.fillRect(30, 0, 6, h);
      ctx.fillRect(w - 36, 0, 6, h);

      // Líneas blancas continuas de berma
      ctx.fillStyle = '#ece8dc';
      ctx.fillRect(52, 0, 14, h);
      ctx.fillRect(w - 66, 0, 14, h);

      // Demarcación central amarilla colombiana (doble eje: continua + segmentada)
      ctx.fillStyle = '#f0be3d';
      ctx.fillRect(w / 2 - 15, 0, 10, h);
      for (let y = 28; y < h; y += 170) {
        ctx.fillRect(w / 2 + 5, y, 10, 98);
      }
    },
    { anisotropia }
  );

  const relieve = crearCanvasTex(
    256,
    256,
    (ctx, w, h) => {
      const rand = prng(202);
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 3600; i++) {
        const v = Math.floor(106 + rand() * 44);
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        ctx.fillRect(rand() * w, rand() * h, 2, 2);
      }
    },
    { srgb: false, anisotropia }
  );

  return { mapa, relieve };
}

function texturaAsfaltoLocal(anisotropia) {
  return crearCanvasTex(
    1024,
    1024,
    (ctx, w, h) => {
      crearAsfaltoBase(ctx, w, h, false, 211);

      // Cuneta lateral de drenaje junto al bordillo
      ctx.fillStyle = '#979184';
      ctx.fillRect(0, 0, 26, h);
      ctx.fillRect(w - 26, 0, 26, h);
      ctx.fillStyle = 'rgba(18, 20, 24, 0.28)';
      ctx.fillRect(26, 0, 5, h);
      ctx.fillRect(w - 31, 0, 5, h);

      // Líneas laterales discretas
      ctx.fillStyle = 'rgba(236, 232, 222, 0.62)';
      ctx.fillRect(42, 0, 9, h);
      ctx.fillRect(w - 51, 0, 9, h);

      // Guía central blanca discontinua
      ctx.fillStyle = 'rgba(240, 236, 226, 0.72)';
      for (let y = 36; y < h; y += 204) {
        ctx.fillRect(w / 2 - 5, y, 10, 96);
      }
    },
    { anisotropia }
  );
}

/**
 * Paso peatonal tipo cebra colombiana con línea de pare.
 */
function texturaPasoCebra(anisotropia) {
  return crearCanvasTex(
    512,
    256,
    (ctx, w, h) => {
      crearAsfaltoBase(ctx, w, h, true, 245);

      // Línea transversal blanca de pare
      ctx.fillStyle = '#efece2';
      ctx.fillRect(22, 18, w - 44, 22);

      // Barras longitudinales blancas de la cebra
      const margen = 32;
      const nBarras = 7;
      const espTotal = w - margen * 2;
      const paso = espTotal / nBarras;
      const anchoBarra = paso * 0.56;
      for (let i = 0; i < nBarras; i++) {
        const bx = margen + i * paso + (paso - anchoBarra) * 0.5;
        ctx.fillStyle = '#f2efe5';
        ctx.fillRect(bx, 62, anchoBarra, h - 82);
        // Desgaste sutil de neumáticos sobre pintura termoplástica
        ctx.fillStyle = 'rgba(52, 58, 66, 0.16)';
        ctx.fillRect(bx, 118, anchoBarra, 36);
      }
    },
    {
      wrapS: THREE.ClampToEdgeWrapping,
      wrapT: THREE.ClampToEdgeWrapping,
      anisotropia,
    }
  );
}

function texturaAcera(anisotropia) {
  const mapa = crearCanvasTex(
    512,
    512,
    (ctx, w, h) => {
      const rand = prng(301);
      ctx.fillStyle = '#e4ddd0';
      ctx.fillRect(0, 0, w, h);

      // Losetas urbanas de concreto arquitectónico (8x8 = losetas de 60 cm con escalaUv ~0.21)
      const paso = 64;
      for (let y = 0; y < h; y += paso) {
        for (let x = 0; x < w; x += paso) {
          const d = Math.floor((rand() - 0.5) * 11);
          ctx.fillStyle = `rgb(${228 + d},${221 + d},${208 + d})`;
          ctx.fillRect(x + 2, y + 2, paso - 3, paso - 3);
          // Luz de bisel superior
          ctx.fillStyle = 'rgba(255,255,255,0.22)';
          ctx.fillRect(x + 2, y + 2, paso - 3, 2);
        }
      }

      ctx.strokeStyle = 'rgba(116, 108, 94, 0.36)';
      ctx.lineWidth = 1.6;
      for (let i = 0; i <= w; i += paso) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i, h);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, i);
        ctx.lineTo(w, i);
        ctx.stroke();
      }

      for (let i = 0; i < 2400; i++) {
        ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.07)' : 'rgba(88,80,68,0.06)';
        ctx.fillRect(rand() * w, rand() * h, 1.8, 1.8);
      }
    },
    { anisotropia }
  );

  const relieve = crearCanvasTex(
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#cfcfcf';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#5a5a5a';
      ctx.lineWidth = 1.5;
      for (let i = 0; i <= w; i += 32) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i, h);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, i);
        ctx.lineTo(w, i);
        ctx.stroke();
      }
    },
    { srgb: false, anisotropia }
  );

  return { mapa, relieve };
}

function texturaPlaza(anisotropia) {
  return crearCanvasTex(
    512,
    512,
    (ctx, w, h) => {
      const rand = prng(320);
      ctx.fillStyle = '#dfd1b8';
      ctx.fillRect(0, 0, w, h);

      const tw = 64;
      const th = 32;
      for (let row = 0; row < h / th; row++) {
        const off = (row % 2) * (tw * 0.5);
        for (let col = -1; col <= w / tw; col++) {
          const x = col * tw + off;
          const y = row * th;
          const esBanda = row % 8 === 0;
          const delta = Math.floor((rand() - 0.5) * 12);
          ctx.fillStyle = esBanda
            ? `rgb(${188 + delta},${134 + delta},${102 + delta})`
            : `rgb(${222 + delta},${208 + delta},${186 + delta})`;
          ctx.fillRect(x + 2, y + 2, tw - 3, th - 3);
        }
      }
      ctx.strokeStyle = 'rgba(112, 94, 74, 0.25)';
      ctx.lineWidth = 1.6;
      for (let y = 0; y <= h; y += th) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
    },
    { anisotropia }
  );
}

function texturaAgua(anisotropia) {
  const mapa = crearCanvasTex(
    512,
    512,
    (ctx, w, h) => {
      const grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, '#368aa4');
      grad.addColorStop(0.5, '#469cb4');
      grad.addColorStop(1, '#368aa4');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      for (let i = 0; i < 42; i++) {
        const y = (i / 42) * h;
        ctx.strokeStyle = i % 2 === 0 ? 'rgba(218, 245, 250, 0.16)' : 'rgba(20, 74, 92, 0.14)';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        for (let x = 0; x <= w; x += 16) {
          const dy = Math.sin((x / w) * Math.PI * 4 + i * 0.7) * 5;
          if (x === 0) ctx.moveTo(x, y + dy);
          else ctx.lineTo(x, y + dy);
        }
        ctx.stroke();
      }
    },
    { anisotropia }
  );

  const relieve = crearCanvasTex(
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 8) {
        ctx.strokeStyle = y % 16 === 0 ? '#a8a8a8' : '#585858';
        ctx.lineWidth = 3;
        ctx.beginPath();
        for (let x = 0; x <= w; x += 16) {
          const dy = Math.sin((x / w) * Math.PI * 4 + y * 0.12) * 3.5;
          if (x === 0) ctx.moveTo(x, y + dy);
          else ctx.lineTo(x, y + dy);
        }
        ctx.stroke();
      }
    },
    { srgb: false, anisotropia }
  );

  return { mapa, relieve };
}

function texturaTejaTerracota(anisotropia) {
  const mapa = crearCanvasTex(
    512,
    512,
    (ctx, w, h) => {
      const rand = prng(401);
      ctx.fillStyle = '#9a583e';
      ctx.fillRect(0, 0, w, h);

      const filas = 14;
      const cols = 14;
      const fh = h / filas;
      const cw = w / cols;

      for (let r = 0; r < filas; r++) {
        const y = r * fh;
        for (let c = 0; c < cols; c++) {
          const x = c * cw + (r % 2 ? cw * 0.25 : 0);
          const v = Math.floor((rand() - 0.5) * 20);
          const g = ctx.createLinearGradient(x, y, x + cw, y);
          g.addColorStop(0, `rgb(${120 + v},${64 + Math.floor(v * 0.4)},${44 + Math.floor(v * 0.3)})`);
          g.addColorStop(0.45, `rgb(${174 + v},${102 + Math.floor(v * 0.5)},${72 + Math.floor(v * 0.35)})`);
          g.addColorStop(0.82, `rgb(${154 + v},${88 + Math.floor(v * 0.45)},${62 + Math.floor(v * 0.3)})`);
          g.addColorStop(1, `rgb(${106 + v},${56 + Math.floor(v * 0.4)},${38 + Math.floor(v * 0.3)})`);
          ctx.fillStyle = g;
          ctx.fillRect(x, y + 1, cw, fh - 1);
          if (x + cw > w) ctx.fillRect(x - w, y + 1, cw, fh - 1);
        }
        const gRow = ctx.createLinearGradient(0, y + fh - 6, 0, y + fh);
        gRow.addColorStop(0, 'rgba(42, 20, 12, 0)');
        gRow.addColorStop(1, 'rgba(42, 20, 12, 0.38)');
        ctx.fillStyle = gRow;
        ctx.fillRect(0, y + fh - 6, w, 6);
      }
    },
    { anisotropia }
  );

  const relieve = crearCanvasTex(
    256,
    256,
    (ctx, w, h) => {
      const filas = 14;
      const cols = 14;
      const fh = h / filas;
      const cw = w / cols;
      for (let r = 0; r < filas; r++) {
        const y = r * fh;
        for (let c = 0; c < cols; c++) {
          const x = c * cw;
          const g = ctx.createLinearGradient(x, y, x + cw, y);
          g.addColorStop(0, '#5a5a5a');
          g.addColorStop(0.5, '#dcdcdc');
          g.addColorStop(1, '#5a5a5a');
          ctx.fillStyle = g;
          ctx.fillRect(x, y, cw, fh);
        }
        ctx.fillStyle = '#3c3c3c';
        ctx.fillRect(0, y + fh - 2, w, 2);
      }
    },
    { srgb: false, anisotropia }
  );

  return { mapa, relieve };
}

/**
 * Cubierta metálica arquitectónica / teja de zinc acanalada (muy común en Casanare).
 */
function texturaCubiertaZinc(anisotropia) {
  return crearCanvasTex(
    512,
    512,
    (ctx, w, h) => {
      const rand = prng(418);
      ctx.fillStyle = '#b9bfc4';
      ctx.fillRect(0, 0, w, h);

      for (let x = 0; x < w; x += 16) {
        const g = ctx.createLinearGradient(x, 0, x + 16, 0);
        g.addColorStop(0, '#8e959c');
        g.addColorStop(0.45, '#d6dce0');
        g.addColorStop(0.75, '#b6bdc3');
        g.addColorStop(1, '#848b92');
        ctx.fillStyle = g;
        ctx.fillRect(x, 0, 16, h);
      }

      // Traslapos transversales y pátina suave
      ctx.fillStyle = 'rgba(54, 60, 66, 0.22)';
      ctx.fillRect(0, 170, w, 4);
      ctx.fillRect(0, 340, w, 4);
      for (let i = 0; i < 1600; i++) {
        ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(70,64,58,0.06)';
        ctx.fillRect(rand() * w, rand() * h, 3, 3);
      }
    },
    { anisotropia }
  );
}

function texturaTechoModerno(anisotropia) {
  return crearCanvasTex(
    512,
    512,
    (ctx, w, h) => {
      const rand = prng(412);
      ctx.fillStyle = '#d3cbbd';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(110, 102, 88, 0.22)';
      ctx.lineWidth = 2;
      for (let i = 0; i <= w; i += 64) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i, h);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, i);
        ctx.lineTo(w, i);
        ctx.stroke();
      }
      for (let i = 0; i < 1800; i++) {
        ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(85,78,68,0.06)';
        ctx.fillRect(rand() * w, rand() * h, 3, 3);
      }
    },
    { anisotropia }
  );
}

/**
 * Muro medianero / lateral en pañete arquitectónico con juntas y celosía alta discreta.
 * Evita puertas falsas cortadas en muros colindantes entre casas.
 */
function texturaMedianera(anisotropia) {
  return crearCanvasTex(
    512,
    512,
    (ctx, w, h) => {
      const rand = prng(488);
      ctx.fillStyle = '#eee8dc';
      ctx.fillRect(0, 0, w, h);

      // Juntas horizontales suaves de mampostería pañetada
      ctx.strokeStyle = 'rgba(120, 110, 96, 0.16)';
      ctx.lineWidth = 2;
      for (let y = 64; y < h; y += 128) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }

      // Columnata / dilatación vertical sutil
      ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
      ctx.fillRect(0, 0, 14, h);
      ctx.fillRect(w - 14, 0, 14, h);

      for (let i = 0; i < 3200; i++) {
        ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.07)' : 'rgba(104,94,78,0.055)';
        ctx.fillRect(rand() * w, rand() * h, 3, 2);
      }
    },
    { anisotropia }
  );
}

function dibujarVentanaHD(ctx, x, y, vw, vh, opciones = {}) {
  const {
    conBalcon = false,
    estiloModerno = false,
    conPersiana = false,
    colorMarco = null,
  } = opciones;

  // Vano hundido con sombra proyectada superior e izquierda
  ctx.fillStyle = 'rgba(28, 24, 20, 0.30)';
  ctx.fillRect(x - 5, y - 5, vw + 10, vh + 10);

  // Marco perimetral
  ctx.fillStyle = colorMarco || (estiloModerno ? '#2c353d' : '#f6f1e6');
  ctx.fillRect(x - 3, y - 3, vw + 6, vh + 6);

  // Cristal con reflejo del cielo e interior cálido realista
  const gGlass = ctx.createLinearGradient(x, y, x + vw, y + vh);
  gGlass.addColorStop(0, '#274251');
  gGlass.addColorStop(0.36, '#568196');
  gGlass.addColorStop(0.58, '#2f4e5e');
  gGlass.addColorStop(1, '#232e35');
  ctx.fillStyle = gGlass;
  ctx.fillRect(x, y, vw, vh);

  // Cortina / ambiente interior
  ctx.fillStyle = 'rgba(238, 226, 200, 0.19)';
  ctx.fillRect(x + 3, y + 3, vw * 0.22, vh - 6);
  ctx.fillStyle = 'rgba(255, 250, 238, 0.22)';
  ctx.beginPath();
  ctx.moveTo(x + vw * 0.18, y);
  ctx.lineTo(x + vw * 0.44, y);
  ctx.lineTo(x + vw * 0.18, y + vh);
  ctx.lineTo(x, y + vh);
  ctx.closePath();
  ctx.fill();

  if (conPersiana) {
    ctx.fillStyle = 'rgba(218, 206, 184, 0.28)';
    for (let py = y + 4; py < y + vh * 0.42; py += 5) {
      ctx.fillRect(x + 2, py, vw - 4, 2);
    }
  }

  // Perfilería divisoria
  ctx.fillStyle = colorMarco || (estiloModerno ? '#20272d' : '#d6ccba');
  ctx.fillRect(x + vw * 0.5 - 2, y, 4, vh);
  ctx.fillRect(x, y + vh * 0.58, vw, 3);

  // Alféizar con sombra
  ctx.fillStyle = '#e3dac8';
  ctx.fillRect(x - 6, y + vh + 1, vw + 12, 5);
  ctx.fillStyle = 'rgba(26, 20, 14, 0.24)';
  ctx.fillRect(x - 6, y + vh + 6, vw + 12, 4);

  if (conBalcon) {
    ctx.fillStyle = '#cec4b2';
    ctx.fillRect(x - 14, y + vh + 2, vw + 28, 7);
    ctx.fillStyle = 'rgba(18, 16, 14, 0.28)';
    ctx.fillRect(x - 14, y + vh + 9, vw + 28, 5);
    ctx.fillStyle = 'rgba(136, 182, 202, 0.34)';
    ctx.fillRect(x - 11, y + vh - 22, vw + 22, 24);
    ctx.strokeStyle = '#323a42';
    ctx.lineWidth = 2;
    ctx.strokeRect(x - 11, y + vh - 22, vw + 22, 24);
    for (let bx = x - 11; bx <= x + vw + 11; bx += 16) {
      ctx.beginPath();
      ctx.moveTo(bx, y + vh - 22);
      ctx.lineTo(bx, y + vh + 2);
      ctx.stroke();
    }
  }
}

/**
 * Atlas HD 1024x1024 con 4 tipologías residenciales colombianas/llaneras (bandas V de 256 px).
 * U (wrapS=Repeat) permite repetir bahías completas sin cortar puertas ni ventanas en las esquinas.
 * V (wrapT=Clamp) elige tipología [0..3] y número de pisos (1 piso = mitad inferior, 2 pisos = banda completa).
 */
function texturaFachadaVivienda(anisotropia) {
  const glassRects = [];

  const mapa = crearCanvasTex(
    1024,
    1024,
    (ctx, w, h) => {
      const rand = prng(501);
      ctx.fillStyle = '#f4f0e7';
      ctx.fillRect(0, 0, w, h);

      // Grano fino de estuco arquitectónico en todo el atlas
      for (let i = 0; i < 9000; i++) {
        ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(116,102,82,0.045)';
        ctx.fillRect(rand() * w, rand() * h, 3, 2);
      }

      const addVentana = (x, y, vw, vh, opts) => {
        dibujarVentanaHD(ctx, x, y, vw, vh, opts);
        glassRects.push([x, y, vw, vh]);
      };

      // Para cada variante idx (0..3), yTop = (3 - idx) * 256, yBot = yTop + 256
      // Piso 2: [yTop .. yTop + 128], Piso 1 (calle): [yTop + 128 .. yTop + 256]
      for (let idx = 0; idx < 4; idx++) {
        const yTop = (3 - idx) * 256;
        const yMid = yTop + 128;
        const yBot = yTop + 256;

        // Cornisa superior y placa de entrepiso (sirve también de cornisa para casas de 1 piso)
        ctx.fillStyle = '#dfd6c5';
        ctx.fillRect(0, yTop, w, 10);
        ctx.fillStyle = 'rgba(34, 26, 18, 0.22)';
        ctx.fillRect(0, yTop + 10, w, 5);

        ctx.fillStyle = '#ded4c2';
        ctx.fillRect(0, yMid - 4, w, 10);
        ctx.fillStyle = 'rgba(34, 26, 18, 0.20)';
        ctx.fillRect(0, yMid + 6, w, 5);

        if (idx === 0) {
          // Variante 0: Casa contemporánea llanera con balcones de vidrio y portal en madera
          for (const offX of [0, 512]) {
            addVentana(offX + 52, yTop + 26, 168, 76, { conBalcon: true, estiloModerno: true });
            addVentana(offX + 292, yTop + 26, 168, 76, { conBalcon: true, estiloModerno: true });

            // Puerta principal en madera noble con marquesina
            const px = offX + 64;
            const py = yMid + 26;
            ctx.fillStyle = '#dcd2bf';
            ctx.fillRect(px - 8, py - 8, 92, 110);
            ctx.fillStyle = '#6e4226';
            ctx.fillRect(px, py, 76, 102);
            ctx.fillStyle = '#865332';
            ctx.fillRect(px + 8, py + 10, 60, 38);
            ctx.fillRect(px + 8, py + 54, 60, 40);
            ctx.fillStyle = '#e2bc56';
            ctx.fillRect(px + 62, py + 50, 5, 14);
            ctx.fillStyle = '#3b434a';
            ctx.fillRect(px - 14, py - 13, 104, 7);

            addVentana(offX + 216, yMid + 30, 232, 68, { conPersiana: true });
          }
        } else if (idx === 1) {
          // Variante 1: Vivienda urbana moderna con acentos de ladrillo a la vista y garaje
          for (const offX of [0, 512]) {
            // Franja decorativa de ladrillo prensado colombiano
            ctx.fillStyle = 'rgba(164, 92, 64, 0.36)';
            ctx.fillRect(offX + 24, yTop + 16, 180, 104);
            addVentana(offX + 46, yTop + 28, 136, 74, { estiloModerno: true, conBalcon: false });
            addVentana(offX + 248, yTop + 26, 214, 76, { estiloModerno: true, conBalcon: true });

            // Portón de garaje moderno + puerta peatonal
            const gx = offX + 44;
            const gy = yMid + 28;
            ctx.fillStyle = '#363e45';
            ctx.fillRect(gx - 4, gy - 4, 206, 104);
            ctx.fillStyle = '#535c64';
            ctx.fillRect(gx, gy, 198, 98);
            ctx.strokeStyle = 'rgba(28,32,36,0.45)';
            ctx.lineWidth = 2;
            for (let ly = gy + 16; ly < yBot - 4; ly += 16) {
              ctx.beginPath();
              ctx.moveTo(gx, ly);
              ctx.lineTo(gx + 198, ly);
              ctx.stroke();
            }
            // Ventanillas superiores del portón
            ctx.fillStyle = '#395a6b';
            for (let vx = gx + 14; vx < gx + 184; vx += 44) {
              ctx.fillRect(vx, gy + 8, 32, 12);
            }

            // Acceso peatonal junto al garaje + ventana
            ctx.fillStyle = '#5d3a24';
            ctx.fillRect(offX + 278, gy, 62, 100);
            addVentana(offX + 366, yMid + 32, 108, 64, { estiloModerno: true });
          }
        } else if (idx === 2) {
          // Variante 2: Casa tradicional casanareña con cenefa cálida, portales gemelos y rejas sobrias
          ctx.fillStyle = 'rgba(182, 118, 72, 0.25)';
          ctx.fillRect(0, yMid + 112, w, 16);
          ctx.fillRect(0, yTop + 14, w, 8);
          for (const offX of [0, 512]) {
            addVentana(offX + 48, yTop + 30, 124, 70, { conPersiana: true });
            addVentana(offX + 206, yTop + 30, 124, 70, { conPersiana: true });
            addVentana(offX + 360, yTop + 30, 112, 70, { conPersiana: true });

            addVentana(offX + 44, yMid + 32, 134, 66, { conPersiana: true });
            // Puerta doble tradicional en madera con montante
            const px = offX + 216;
            const py = yMid + 24;
            ctx.fillStyle = '#d9ceb9';
            ctx.fillRect(px - 6, py - 6, 98, 110);
            ctx.fillStyle = '#78482a';
            ctx.fillRect(px, py, 86, 104);
            ctx.fillStyle = '#406375';
            ctx.fillRect(px + 6, py + 6, 74, 18);
            ctx.fillStyle = '#915a36';
            ctx.fillRect(px + 8, py + 30, 32, 66);
            ctx.fillRect(px + 46, py + 30, 32, 66);

            addVentana(offX + 340, yMid + 32, 134, 66, { conPersiana: true });
          }
        } else {
          // Variante 3: Edificio residencial / multifamiliar limpio con ventanales amplios
          for (const offX of [0, 512]) {
            ctx.fillStyle = 'rgba(70, 78, 86, 0.10)';
            ctx.fillRect(offX + 16, yTop + 14, 12, 236);
            addVentana(offX + 54, yTop + 24, 182, 80, { estiloModerno: true, conBalcon: true });
            addVentana(offX + 280, yTop + 24, 182, 80, { estiloModerno: true, conBalcon: true });

            addVentana(offX + 54, yMid + 28, 166, 72, { estiloModerno: true });
            // Acceso residencial acristalado
            const px = offX + 256;
            const py = yMid + 24;
            ctx.fillStyle = '#2d363e';
            ctx.fillRect(px, py, 84, 104);
            ctx.fillStyle = '#4e798d';
            ctx.fillRect(px + 8, py + 10, 68, 88);
            glassRects.push([px + 8, py + 10, 68, 88]);
            addVentana(offX + 368, yMid + 28, 102, 72, { estiloModerno: true });
          }
        }
      }
    },
    {
      wrapS: THREE.RepeatWrapping,
      wrapT: THREE.ClampToEdgeWrapping,
      anisotropia,
    }
  );

  const rugosidad = crearCanvasTex(
    512,
    512,
    (ctx, w, h) => {
      ctx.fillStyle = 'rgb(224,224,224)';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgb(26,26,26)';
      for (const [gx, gy, gw, gh] of glassRects) {
        ctx.fillRect(gx * 0.5, gy * 0.5, gw * 0.5, gh * 0.5);
      }
    },
    {
      wrapS: THREE.RepeatWrapping,
      wrapT: THREE.ClampToEdgeWrapping,
      srgb: false,
      anisotropia,
    }
  );

  return { mapa, rugosidad, relieve: rugosidad };
}

/**
 * Atlas HD 1024x1024 con 4 estilos de comercio urbano (locales, vitrinas, cafés, oficinas).
 */
function texturaFachadaComercio(anisotropia) {
  const glassRects = [];
  const franjasToldo = [
    ['#1e523e', '#e2b246'], // verde esmeralda y oro
    ['#8c3b2b', '#f0dec0'], // terracota comercial y crema
    ['#23405c', '#e6be58'], // azul institucional y dorado
    ['#323940', '#d9a441'], // grafito contemporáneo y ámbar
  ];

  const mapa = crearCanvasTex(
    1024,
    1024,
    (ctx, w, h) => {
      ctx.fillStyle = '#f2eee5';
      ctx.fillRect(0, 0, w, h);

      for (let idx = 0; idx < 4; idx++) {
        const yTop = (3 - idx) * 256;
        const yMid = yTop + 128;
        const [colFranja, colAcento] = franjasToldo[idx];

        // Cornisa y friso comercial entre planta baja y piso superior
        ctx.fillStyle = '#dad1c0';
        ctx.fillRect(0, yTop, w, 11);
        ctx.fillStyle = colFranja;
        ctx.fillRect(0, yMid - 8, w, 24);
        ctx.fillStyle = colAcento;
        ctx.fillRect(0, yMid - 10, w, 3);
        ctx.fillRect(0, yMid + 16, w, 3);

        for (const offX of [0, 512]) {
          // Piso superior de oficinas / comercio
          for (let v = 0; v < 3; v++) {
            const vx = offX + 28 + v * 158;
            dibujarVentanaHD(ctx, vx, yTop + 24, 126, 78, {
              estiloModerno: true,
              conBalcon: idx % 2 === 1,
            });
            glassRects.push([vx, yTop + 24, 126, 78]);
          }

          // Planta baja: vitrinas amplias iluminadas + acceso comercial
          const vy = yMid + 26;
          const gVit = ctx.createLinearGradient(0, vy, 0, vy + 96);
          gVit.addColorStop(0, '#294554');
          gVit.addColorStop(0.48, '#5a8698');
          gVit.addColorStop(0.76, '#8b7553');
          gVit.addColorStop(1, '#4f402e');

          ctx.fillStyle = '#262e35';
          ctx.fillRect(offX + 22, vy, 318, 98);
          ctx.fillStyle = gVit;
          ctx.fillRect(offX + 30, vy + 6, 146, 86);
          ctx.fillRect(offX + 186, vy + 6, 146, 86);
          glassRects.push([offX + 30, vy + 6, 302, 86]);

          // Puerta de vidrio del local
          ctx.fillStyle = '#283138';
          ctx.fillRect(offX + 362, vy, 126, 102);
          ctx.fillStyle = '#4b788b';
          ctx.fillRect(offX + 372, vy + 8, 106, 90);
          ctx.fillStyle = '#e5bf5a';
          ctx.fillRect(offX + 462, vy + 46, 5, 22);
          glassRects.push([offX + 372, vy + 8, 106, 90]);

          // Sombra bajo marquesina comercial
          ctx.fillStyle = 'rgba(16, 16, 14, 0.28)';
          ctx.fillRect(offX + 14, yMid + 19, 484, 8);
        }
      }
    },
    {
      wrapS: THREE.RepeatWrapping,
      wrapT: THREE.ClampToEdgeWrapping,
      anisotropia,
    }
  );

  const rugosidad = crearCanvasTex(
    512,
    512,
    (ctx, w, h) => {
      ctx.fillStyle = 'rgb(216,216,216)';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgb(22,22,22)';
      for (const [gx, gy, gw, gh] of glassRects) {
        ctx.fillRect(gx * 0.5, gy * 0.5, gw * 0.5, gh * 0.5);
      }
    },
    {
      wrapS: THREE.RepeatWrapping,
      wrapT: THREE.ClampToEdgeWrapping,
      srgb: false,
      anisotropia,
    }
  );

  return { mapa, rugosidad, relieve: rugosidad };
}

/**
 * Fachada repetible en U y V para edificios institucionales y multifamiliares de 3+ pisos.
 */
function texturaFachadaEquipamiento(anisotropia) {
  const mapa = crearCanvasTex(
    512,
    512,
    (ctx, w, h) => {
      ctx.fillStyle = '#f2eee5';
      ctx.fillRect(0, 0, w, h);

      ctx.fillStyle = '#ded5c5';
      ctx.fillRect(0, 0, w, 20);
      ctx.fillRect(0, 246, w, 18);
      for (let x = 0; x < w; x += 128) {
        ctx.fillStyle = '#ded5c5';
        ctx.fillRect(x, 0, 18, h);
        ctx.fillStyle = 'rgba(40,34,26,0.13)';
        ctx.fillRect(x + 18, 0, 4, h);
      }

      for (const rowY of [44, 290]) {
        for (let i = 0; i < 4; i++) {
          dibujarVentanaHD(ctx, 30 + i * 128, rowY, 82, 162, {
            estiloModerno: true,
          });
        }
      }
    },
    { anisotropia }
  );

  const rugosidad = crearCanvasTex(
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = 'rgb(218,218,218)';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgb(26,26,26)';
      for (const rowY of [22, 145]) {
        for (let i = 0; i < 4; i++) {
          ctx.fillRect(15 + i * 64, rowY, 41, 81);
        }
      }
    },
    { srgb: false, anisotropia }
  );

  return { mapa, rugosidad, relieve: rugosidad };
}

function texturaFachadaIndustrial(anisotropia) {
  const mapa = crearCanvasTex(
    512,
    512,
    (ctx, w, h) => {
      ctx.fillStyle = '#e5e2da';
      ctx.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 16) {
        ctx.fillStyle = x % 32 === 0 ? 'rgba(62,68,74,0.13)' : 'rgba(255,255,255,0.16)';
        ctx.fillRect(x, 0, 8, h);
      }
      for (let x = 24; x < w; x += 120) {
        dibujarVentanaHD(ctx, x, 52, 92, 54, { estiloModerno: true });
      }
      ctx.fillStyle = '#586068';
      ctx.fillRect(140, 286, 232, 226);
      ctx.strokeStyle = '#3a4148';
      ctx.lineWidth = 4;
      for (let y = 314; y < 512; y += 28) {
        ctx.beginPath();
        ctx.moveTo(140, y);
        ctx.lineTo(372, y);
        ctx.stroke();
      }
    },
    {
      wrapS: THREE.RepeatWrapping,
      wrapT: THREE.ClampToEdgeWrapping,
      anisotropia,
    }
  );

  return { mapa, rugosidad: null, relieve: null };
}

function texturaLetreroDomicilios(anisotropia) {
  return crearCanvasTex(
    512,
    128,
    (ctx, w, h) => {
      const g = ctx.createLinearGradient(0, 0, w, h);
      g.addColorStop(0, '#131b26');
      g.addColorStop(1, '#1d2736');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);

      // Marco luminoso naranja neón
      ctx.strokeStyle = '#ff6a1f';
      ctx.lineWidth = 8;
      ctx.strokeRect(8, 8, w - 16, h - 16);

      // Pastilla izquierda con ícono de caja de domicilios
      ctx.fillStyle = '#ff621f';
      ctx.fillRect(24, 24, 84, 80);
      ctx.fillStyle = '#fff5ea';
      ctx.fillRect(42, 42, 48, 44);
      ctx.fillStyle = '#ff621f';
      ctx.fillRect(58, 42, 16, 16);

      // Tipografía moderna estilo GTA VI / punto express
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 44px system-ui, -apple-system, "Segoe UI", sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('DOMICILIOS', 128, 54);

      ctx.fillStyle = '#38e8df';
      ctx.font = '700 18px system-ui, -apple-system, "Segoe UI", sans-serif';
      ctx.fillText('ZONA REPARTIDORES · EXPRESS 24H', 130, 94);
    },
    {
      wrapS: THREE.ClampToEdgeWrapping,
      wrapT: THREE.ClampToEdgeWrapping,
      anisotropia,
    }
  );
}

function texturaTotemNeon(anisotropia) {
  return crearCanvasTex(
    256,
    512,
    (ctx, w, h) => {
      // Degradado atardecer tropical estilo Vice / Llano
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#1d1442');
      g.addColorStop(0.45, '#7e2468');
      g.addColorStop(0.78, '#ff6e54');
      g.addColorStop(1, '#181e2c');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);

      // Sol tropical en rayas retro-modernas
      ctx.fillStyle = '#ffd15c';
      ctx.beginPath();
      ctx.arc(w * 0.5, 210, 68, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#b43a68';
      for (let y = 215; y < 275; y += 14) {
        ctx.fillRect(40, y, w - 80, 5);
      }

      // Silueta estilizada de palmas llaneras
      ctx.fillStyle = '#120e24';
      ctx.fillRect(0, 295, w, h - 295);
      ctx.strokeStyle = '#120e24';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(64, 300);
      ctx.quadraticCurveTo(78, 220, 92, 165);
      ctx.stroke();
      for (let a = -2.2; a <= 1.2; a += 0.65) {
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(92, 165);
        ctx.quadraticCurveTo(92 + Math.cos(a) * 35, 152 + Math.sin(a) * 20, 92 + Math.cos(a) * 58, 178 + Math.sin(a) * 32);
        ctx.stroke();
      }

      // Franjas de neón cian y magenta
      ctx.strokeStyle = '#33f0e8';
      ctx.lineWidth = 6;
      ctx.strokeRect(10, 10, w - 20, h - 20);

      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '900 30px system-ui, sans-serif';
      ctx.fillText('CASANARE', w * 0.5, 68);
      ctx.fillStyle = '#33f0e8';
      ctx.font = '800 18px system-ui, sans-serif';
      ctx.fillText('VIVE EL LLANO', w * 0.5, 106);

      ctx.fillStyle = '#ff92c2';
      ctx.font = '800 22px system-ui, sans-serif';
      ctx.fillText('CAFÉ · CULTURA', w * 0.5, 355);
      ctx.fillStyle = '#ffd666';
      ctx.font = '700 17px system-ui, sans-serif';
      ctx.fillText('DOMICILIOS 24H', w * 0.5, 400);

      ctx.fillStyle = '#33f0e8';
      ctx.fillRect(42, 442, w - 84, 5);
    },
    {
      wrapS: THREE.ClampToEdgeWrapping,
      wrapT: THREE.ClampToEdgeWrapping,
      anisotropia,
    }
  );
}

function texturaSombraContacto() {
  return crearCanvasTex(
    128,
    128,
    (ctx, w, h) => {
      const g = ctx.createRadialGradient(w / 2, h / 2, 8, w / 2, h / 2, w / 2);
      g.addColorStop(0, 'rgba(10, 18, 14, 0.48)');
      g.addColorStop(0.55, 'rgba(10, 18, 14, 0.22)');
      g.addColorStop(1, 'rgba(10, 18, 14, 0.0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    },
    {
      wrapS: THREE.ClampToEdgeWrapping,
      wrapT: THREE.ClampToEdgeWrapping,
      anisotropia: 2,
    }
  );
}

export function crearBancoTexturas(anisotropia = 8) {
  const terr = texturaTerreno(anisotropia);
  const asfP = texturaAsfaltoPrincipal(anisotropia);
  const acera = texturaAcera(anisotropia);
  const agua = texturaAgua(anisotropia);
  const teja = texturaTejaTerracota(anisotropia);
  const fv = texturaFachadaVivienda(anisotropia);
  const fc = texturaFachadaComercio(anisotropia);
  const fe = texturaFachadaEquipamiento(anisotropia);
  const fi = texturaFachadaIndustrial(anisotropia);

  return {
    terreno: terr.mapa,
    terrenoRelieve: terr.relieve,
    pastoParque: texturaPastoParque(anisotropia),
    loteUrbano: texturaLoteUrbano(anisotropia),
    asfaltoPrincipal: asfP.mapa,
    asfaltoRelieve: asfP.relieve,
    asfaltoLocal: texturaAsfaltoLocal(anisotropia),
    pasoCebra: texturaPasoCebra(anisotropia),
    peatonal: texturaPlaza(anisotropia),
    acera: acera.mapa,
    aceraRelieve: acera.relieve,
    agua: agua.mapa,
    aguaRelieve: agua.relieve,
    teja: teja.mapa,
    tejaRelieve: teja.relieve,
    cubiertaZinc: texturaCubiertaZinc(anisotropia),
    techoModerno: texturaTechoModerno(anisotropia),
    medianera: texturaMedianera(anisotropia),
    fachadaVivienda: fv.mapa,
    fachadaViviendaRug: fv.rugosidad,
    fachadaViviendaRel: fv.relieve,
    fachadaComercio: fc.mapa,
    fachadaComercioRug: fc.rugosidad,
    fachadaComercioRel: fc.relieve,
    fachadaEquipamiento: fe.mapa,
    fachadaEquipamientoRug: fe.rugosidad,
    fachadaEquipamientoRel: fe.relieve,
    fachadaIndustrial: fi.mapa,
    letreroDomicilios: texturaLetreroDomicilios(anisotropia),
    totemNeon: texturaTotemNeon(anisotropia),
    sombraContacto: texturaSombraContacto(),
  };
}

export function disponerBancoTexturas(banco) {
  if (!banco) return;
  const vistos = new Set();
  for (const tex of Object.values(banco)) {
    if (tex && !vistos.has(tex) && typeof tex.dispose === 'function') {
      vistos.add(tex);
      tex.dispose();
    }
  }
}

export function crearSpriteEtiqueta(texto, esCalle = false) {
  const limpio = String(texto || '').trim();
  if (!limpio) return null;

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  const fuente = esCalle
    ? '600 22px system-ui, -apple-system, "Segoe UI", sans-serif'
    : '700 26px system-ui, -apple-system, "Segoe UI", sans-serif';
  ctx.font = fuente;
  const textoRecortado = limpio.length > 34 ? `${limpio.slice(0, 32)}…` : limpio;
  const medida = ctx.measureText(textoRecortado);
  const padX = esCalle ? 16 : 22;
  const ancho = Math.min(512, Math.max(88, Math.ceil(medida.width + padX * 2)));
  const alto = esCalle ? 42 : 50;

  canvas.width = ancho;
  canvas.height = alto;
  ctx.font = fuente;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const r = alto * 0.45;
  ctx.beginPath();
  ctx.moveTo(r, 2);
  ctx.lineTo(ancho - r, 2);
  ctx.quadraticCurveTo(ancho - 2, 2, ancho - 2, r);
  ctx.lineTo(ancho - 2, alto - r);
  ctx.quadraticCurveTo(ancho - 2, alto - 2, ancho - r, alto - 2);
  ctx.lineTo(r, alto - 2);
  ctx.quadraticCurveTo(2, alto - 2, 2, alto - r);
  ctx.lineTo(2, r);
  ctx.quadraticCurveTo(2, 2, r, 2);
  ctx.closePath();

  if (esCalle) {
    ctx.fillStyle = 'rgba(248, 242, 228, 0.92)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(22, 54, 40, 0.45)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#133124';
  } else {
    ctx.fillStyle = 'rgba(13, 35, 26, 0.92)';
    ctx.fill();
    ctx.strokeStyle = '#e5b342';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = '#faf4e6';
  }
  ctx.fillText(textoRecortado, ancho / 2, alto / 2 + 1);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthTest: true,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(mat);
  const escalaBase = esCalle ? 0.072 : 0.112;
  sprite.scale.set(ancho * escalaBase, alto * escalaBase, 1);
  sprite.userData = {
    esEtiqueta: true,
    esCalle,
    anchoBase: ancho * escalaBase,
    altoBase: alto * escalaBase,
  };
  return sprite;
}
