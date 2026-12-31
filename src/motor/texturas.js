import * as THREE from 'three';

let _escalaTex = 1;

function crearCanvasTex(ancho, alto, dibujar, opciones = {}) {
  const {
    wrapS = THREE.RepeatWrapping,
    wrapT = THREE.RepeatWrapping,
    srgb = true,
    anisotropia = 8,
    topeAnisotropia = 16,
  } = opciones;
  const canvas = document.createElement('canvas');
  const esc = Math.max(ancho, alto) >= 512 ? _escalaTex : 1;
  canvas.width = Math.round(ancho * esc);
  canvas.height = Math.round(alto * esc);
  const ctx = canvas.getContext('2d');
  if (esc !== 1) ctx.scale(esc, esc);
  dibujar(ctx, ancho, alto);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = wrapS;
  tex.wrapT = wrapT;
  tex.anisotropy = Math.min(anisotropia, topeAnisotropia);
  tex.userData.topeAnisotropia = topeAnisotropia;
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
 * Dibuja un trazo o gradiente con envoltura toroidal en los 4 bordes para que la textura
 * sea 100 % continua al repetirse (cero costuras, cero cuadrícula, cero lineado).
 */
function dibujarToroidal(w, h, x, y, margen, fn) {
  const oxs = [0];
  const oys = [0];
  if (x - margen < 0) oxs.push(w);
  if (x + margen > w) oxs.push(-w);
  if (y - margen < 0) oys.push(h);
  if (y + margen > h) oys.push(-h);
  for (let i = 0; i < oxs.length; i++) {
    for (let j = 0; j < oys.length; j++) {
      fn(x + oxs[i], y + oys[j]);
    }
  }
}

/**
 * Terreno de sabana y piedemonte en alta definición (1024x1024 sin costuras).
 * Variación orgánica de pradera natural, briznas y humedad sin ningún patrón de líneas.
 */
function texturaTerreno(anisotropia) {
  const mapa = crearCanvasTex(
    1024,
    1024,
    (ctx, w, h) => {
      const rand = prng(101);
      ctx.fillStyle = '#cfd9bc';
      ctx.fillRect(0, 0, w, h);

      // Manchas amplias orgánicas de pradera y humedad con envoltura sin costuras
      for (let i = 0; i < 160; i++) {
        const x = rand() * w;
        const y = rand() * h;
        const r = 42 + rand() * 96;
        const tipo = rand();
        const c0 =
          tipo < 0.38
            ? 'rgba(104, 140, 74, 0.14)'
            : tipo < 0.72
              ? 'rgba(218, 214, 174, 0.13)'
              : 'rgba(132, 162, 92, 0.11)';
        dibujarToroidal(w, h, x, y, r, (tx, ty) => {
          const g = ctx.createRadialGradient(tx, ty, 3, tx, ty, r);
          g.addColorStop(0, c0);
          g.addColorStop(1, 'rgba(207, 217, 188, 0)');
          ctx.fillStyle = g;
          ctx.fillRect(tx - r, ty - r, r * 2, r * 2);
        });
      }

      // Briznas naturales multidireccionales (sin alineación horizontal ni vertical)
      ctx.lineCap = 'round';
      for (let i = 0; i < 14000; i++) {
        const x = rand() * w;
        const y = rand() * h;
        const ang = rand() * Math.PI * 2;
        const len = 2.2 + rand() * 5.2;
        const t = rand();
        ctx.strokeStyle =
          t < 0.42
            ? 'rgba(72, 106, 48, 0.17)'
            : t < 0.76
              ? 'rgba(166, 188, 122, 0.14)'
              : 'rgba(224, 216, 172, 0.14)';
        ctx.lineWidth = 0.8 + rand() * 1.1;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
        ctx.stroke();
      }
    },
    { anisotropia }
  );

  const relieve = crearCanvasTex(
    512,
    512,
    (ctx, w, h) => {
      const rand = prng(102);
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 7200; i++) {
        const v = Math.floor(96 + rand() * 64);
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        const x = rand() * w;
        const y = rand() * h;
        ctx.fillRect(x, y, 1.8 + rand() * 2.2, 1.8 + rand() * 2.2);
      }
    },
    { srgb: false, anisotropia }
  );

  return { mapa, relieve };
}

/**
 * Césped orgánico realista para parques urbanos y zonas verdes (1024x1024).
 * Totalmente libre de franjas o lineados artificiales: briznas multidireccionales,
 * micro-sombras de suelo y matices naturales de pradera tropical.
 */
function texturaPastoParque(anisotropia) {
  const mapa = crearCanvasTex(
    1024,
    1024,
    (ctx, w, h) => {
      const rand = prng(145);
      ctx.fillStyle = '#c8dba9';
      ctx.fillRect(0, 0, w, h);

      // Parches suaves orgánicos de césped fresco, trébol y claridad solar (toroidales)
      for (let i = 0; i < 210; i++) {
        const x = rand() * w;
        const y = rand() * h;
        const r = 28 + rand() * 88;
        const t = rand();
        const col =
          t < 0.36
            ? 'rgba(78, 128, 56, 0.16)'
            : t < 0.68
              ? 'rgba(154, 192, 104, 0.15)'
              : t < 0.88
                ? 'rgba(208, 212, 152, 0.12)'
                : 'rgba(54, 92, 42, 0.13)';
        dibujarToroidal(w, h, x, y, r, (tx, ty) => {
          const g = ctx.createRadialGradient(tx, ty, 2, tx, ty, r);
          g.addColorStop(0, col);
          g.addColorStop(1, 'rgba(200, 219, 169, 0)');
          ctx.fillStyle = g;
          ctx.fillRect(tx - r, ty - r, r * 2, r * 2);
        });
      }

      // Micro-manchas sutiles de suelo y sombra entre matas
      for (let i = 0; i < 3200; i++) {
        const x = rand() * w;
        const y = rand() * h;
        const r = 1.6 + rand() * 3.8;
        ctx.fillStyle = rand() > 0.35 ? 'rgba(46, 74, 34, 0.12)' : 'rgba(124, 108, 76, 0.08)';
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Miles de briznas finas curvas con ángulos aleatorios (efecto césped natural HD)
      ctx.lineCap = 'round';
      for (let i = 0; i < 24000; i++) {
        const x = rand() * w;
        const y = rand() * h;
        const ang = rand() * Math.PI * 2;
        const len = 2.4 + rand() * 6.4;
        const bend = (rand() - 0.5) * 2.2;
        const t = rand();
        ctx.strokeStyle =
          t < 0.34
            ? 'rgba(58, 104, 42, 0.24)'
            : t < 0.68
              ? 'rgba(116, 164, 74, 0.22)'
              : t < 0.90
                ? 'rgba(182, 208, 118, 0.20)'
                : 'rgba(226, 224, 156, 0.18)';
        ctx.lineWidth = 0.75 + rand() * 1.15;
        const ex = x + Math.cos(ang) * len;
        const ey = y + Math.sin(ang) * len;
        const mx = (x + ex) * 0.5 - Math.sin(ang) * bend;
        const my = (y + ey) * 0.5 + Math.cos(ang) * bend;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(mx, my, ex, ey);
        ctx.stroke();
      }

      // Florecillas silvestres muy discretas del llano (amarillo/blanco diminuto)
      for (let i = 0; i < 180; i++) {
        const x = rand() * w;
        const y = rand() * h;
        ctx.fillStyle = rand() > 0.45 ? 'rgba(246, 240, 200, 0.34)' : 'rgba(244, 212, 92, 0.30)';
        ctx.beginPath();
        ctx.arc(x, y, 1.1 + rand() * 0.9, 0, Math.PI * 2);
        ctx.fill();
      }
    },
    { anisotropia }
  );

  const relieve = crearCanvasTex(
    512,
    512,
    (ctx, w, h) => {
      const rand = prng(146);
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 12000; i++) {
        const x = rand() * w;
        const y = rand() * h;
        const ang = rand() * Math.PI * 2;
        const len = 1.8 + rand() * 4.0;
        const v = Math.floor(82 + rand() * 94);
        ctx.strokeStyle = `rgb(${v},${v},${v})`;
        ctx.lineWidth = 1.0;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
        ctx.stroke();
      }
    },
    { srgb: false, anisotropia }
  );

  return { mapa, relieve };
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
      ctx.fillStyle = '#c4b49a';
      ctx.fillRect(0, 0, w, h);

      // Placas de patio con tono distinto, legibles desde el aire.
      const paso = 128;
      for (let y = 0; y < h; y += paso) {
        for (let x = 0; x < w; x += paso) {
          const d = Math.floor((rand() - 0.5) * 28);
          const tierra = rand() > 0.62;
          ctx.fillStyle = tierra
            ? `rgb(${176 + d},${154 + d},${122 + d})`
            : `rgb(${206 + d},${196 + d},${176 + d})`;
          ctx.fillRect(x + 3, y + 3, paso - 6, paso - 6);
        }
      }

      for (let i = 0; i < 36; i++) {
        const x = rand() * w;
        const y = rand() * h;
        const tierra = rand() > 0.45;
        ctx.fillStyle = tierra ? 'rgba(122, 96, 66, 0.46)' : 'rgba(96, 118, 72, 0.34)';
        ctx.beginPath();
        ctx.ellipse(x, y, 42 + rand() * 64, 26 + rand() * 40, rand(), 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.strokeStyle = 'rgba(72, 62, 48, 0.72)';
      ctx.lineWidth = 4;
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

function crearAsfaltoBase(ctx, w, h, oscuro, seed, carriles = true) {
  const rand = prng(seed);
  ctx.fillStyle = oscuro ? '#24282d' : '#2d3238';
  ctx.fillRect(0, 0, w, h);

  // Mezcla asfáltica con variaciones suaves de tono
  for (let i = 0; i < 26; i++) {
    const x = rand() * w, y = rand() * h, r = 40 + rand() * 110;
    const claro = rand() > 0.5;
    dibujarToroidal(w, h, x, y, r, (cx, cy) => {
      const gr = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
      gr.addColorStop(0, claro ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.07)');
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = gr;
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    });
  }

  if (carriles) {
    // Huellas de rodadura pulidas en cada carril
    const g = ctx.createLinearGradient(0, 0, w, 0);
    g.addColorStop(0.0, 'rgba(10, 12, 16, 0.3)');
    for (const c of [0.18, 0.36, 0.64, 0.82]) {
      g.addColorStop(c - 0.06, 'rgba(255, 255, 255, 0)');
      g.addColorStop(c, 'rgba(255, 255, 255, 0.06)');
      g.addColorStop(c + 0.06, 'rgba(255, 255, 255, 0)');
    }
    g.addColorStop(1.0, 'rgba(10, 12, 16, 0.3)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }

  // Agregado mineral fino agrupado por tono
  const n = Math.round((w * h) / 34);
  for (const [col, dens] of [['rgba(255,255,255,0.08)', 0.4], ['rgba(8,10,14,0.18)', 0.45], ['rgba(190,196,204,0.12)', 0.15]]) {
    ctx.fillStyle = col;
    for (let i = 0; i < n * dens; i++) {
      const s = 0.8 + rand() * 1.6;
      ctx.fillRect(rand() * w, rand() * h, s, s);
    }
  }
}

/** Pintura vial con borde nítido y leve desgaste. */
function pintarLinea(ctx, x, y, ancho, largo, color, rand) {
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.fillRect(x - 1.5, y - 1.5, ancho + 3, largo + 3);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, ancho, largo);
  ctx.fillStyle = 'rgba(40,44,50,0.16)';
  const n = Math.round((ancho * largo) / 90);
  for (let i = 0; i < n; i++) ctx.fillRect(x + rand() * ancho, y + rand() * largo, 1.5, 2.5);
}

function pintarCuneta(ctx, w, h) {
  for (const [x, borde] of [[0, 30], [w - 30, w - 36]]) {
    const g = ctx.createLinearGradient(x, 0, x + 30, 0);
    g.addColorStop(0, x === 0 ? '#8d877b' : '#aaa395');
    g.addColorStop(1, x === 0 ? '#aaa395' : '#8d877b');
    ctx.fillStyle = g;
    ctx.fillRect(x, 0, 30, h);
    ctx.fillStyle = 'rgba(60,56,50,0.35)';
    for (let y = 0; y < h; y += 128) ctx.fillRect(x, y, 30, 2);
    ctx.fillStyle = 'rgba(12,14,18,0.5)';
    ctx.fillRect(borde, 0, 6, h);
  }
}

function dibujarFlechaCarril(ctx, cx, cy, escala, haciaArriba = true) {
  ctx.save();
  ctx.translate(cx, cy);
  if (!haciaArriba) ctx.rotate(Math.PI);
  ctx.fillStyle = '#f3f0e6';
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, -68 * escala);
  ctx.lineTo(28 * escala, -18 * escala);
  ctx.lineTo(11 * escala, -18 * escala);
  ctx.lineTo(11 * escala, 66 * escala);
  ctx.lineTo(-11 * escala, 66 * escala);
  ctx.lineTo(-11 * escala, -18 * escala);
  ctx.lineTo(-28 * escala, -18 * escala);
  ctx.closePath();
  ctx.stroke();
  ctx.fill();
  ctx.restore();
}

function texturaAsfaltoPrincipal(anisotropia) {
  const mapa = crearCanvasTex(
    1024,
    1024,
    (ctx, w, h) => {
      crearAsfaltoBase(ctx, w, h, true, 201);
      const rand = prng(203);
      pintarCuneta(ctx, w, h);
      pintarLinea(ctx, 50, -4, 18, h + 8, '#f6f3ea', rand);
      pintarLinea(ctx, w - 68, -4, 18, h + 8, '#f6f3ea', rand);

      // Doble eje central amarillo colombiano (continua + segmentada con tachas reflectivas)
      pintarLinea(ctx, w / 2 - 19, -4, 14, h + 8, '#f7c43a', rand);
      for (let y = 0; y < h; y += 128) {
        pintarLinea(ctx, w / 2 + 5, y + 20, 14, 84, '#f7c43a', rand);
        if (y % 256 === 0) {
          ctx.fillStyle = '#fff6d0';
          ctx.fillRect(w / 2 - 3, y + 60, 6, 8);
        }
      }

      // Flechas direccionales blancas por carril
      dibujarFlechaCarril(ctx, w * 0.27, h * 0.50, 0.92, false);
      dibujarFlechaCarril(ctx, w * 0.73, h * 0.50, 0.92, true);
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

/** Calzada unidireccional de dos carriles: separador central blanco segmentado y ambas flechas hacia adelante. */
function texturaAsfaltoUnidireccional(anisotropia) {
  return crearCanvasTex(
    1024,
    1024,
    (ctx, w, h) => {
      crearAsfaltoBase(ctx, w, h, true, 207);
      const rand = prng(209);
      pintarCuneta(ctx, w, h);
      pintarLinea(ctx, 50, -4, 18, h + 8, '#f6f3ea', rand);
      pintarLinea(ctx, w - 68, -4, 18, h + 8, '#f6f3ea', rand);

      // Separador de carriles del mismo sentido: línea blanca discontinua con tachas blancas
      for (let y = 0; y < h; y += 128) {
        pintarLinea(ctx, w / 2 - 7, y + 18, 14, 78, '#f4f1e8', rand);
        if (y % 256 === 0) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(w / 2 - 3, y + 54, 6, 8);
        }
      }

      // Ambos carriles avanzan en el mismo sentido (+V de la polilínea)
      dibujarFlechaCarril(ctx, w * 0.27, h * 0.50, 0.92, true);
      dibujarFlechaCarril(ctx, w * 0.73, h * 0.50, 0.92, true);
    },
    { anisotropia }
  );
}

/** Asfalto granular oscuro sin demarcación, para los parches de intersección. */
function texturaAsfaltoParche(anisotropia) {
  return crearCanvasTex(
    512,
    512,
    (ctx, w, h) => {
      crearAsfaltoBase(ctx, w, h, true, 233, false);
    },
    { anisotropia }
  );
}

function texturaAsfaltoLocal(anisotropia) {
  return crearCanvasTex(
    1024,
    1024,
    (ctx, w, h) => {
      crearAsfaltoBase(ctx, w, h, false, 211);
      const rand = prng(213);
      pintarCuneta(ctx, w, h);
      pintarLinea(ctx, 46, -4, 15, h + 8, '#f2efe5', rand);
      pintarLinea(ctx, w - 61, -4, 15, h + 8, '#f2efe5', rand);
      for (let y = 0; y < h; y += 256) pintarLinea(ctx, w / 2 - 8, y + 40, 16, 140, '#f4f1e8', rand);

      // Flechas discretas de sentido de carril
      dibujarFlechaCarril(ctx, w * 0.28, h * 0.26, 0.72, false);
      dibujarFlechaCarril(ctx, w * 0.72, h * 0.74, 0.72, true);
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
      crearAsfaltoBase(ctx, w, h, true, 245, false);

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
          // Bisel de la loseta con luz arriba y sombra abajo
          ctx.fillStyle = 'rgba(255,255,255,0.35)';
          ctx.fillRect(x + 2, y + 2, paso - 3, 2);
          ctx.fillRect(x + 2, y + 2, 2, paso - 3);
          ctx.fillStyle = 'rgba(80,72,60,0.18)';
          ctx.fillRect(x + 2, y + paso - 3, paso - 3, 2);
          ctx.fillRect(x + paso - 3, y + 2, 2, paso - 3);
        }
      }

      ctx.strokeStyle = 'rgba(100, 92, 80, 0.5)';
      ctx.lineWidth = 2.2;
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

/** Sardinel de concreto con juntas de piezas prefabricadas. */
function texturaSardinel(anisotropia) {
  return crearCanvasTex(
    256,
    64,
    (ctx, w, h) => {
      const rand = prng(311);
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#f2eee4');
      g.addColorStop(0.15, '#e4dfd3');
      g.addColorStop(1, '#b9b2a4');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 900; i++) {
        ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.18)' : 'rgba(70,64,56,0.12)';
        ctx.fillRect(rand() * w, rand() * h, 1.4, 1.4);
      }
      ctx.fillStyle = 'rgba(70,64,56,0.45)';
      for (let x = 0; x < w; x += 128) ctx.fillRect(x, 0, 2, h);
    },
    { anisotropia }
  );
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
      ctx.fillStyle = '#c8bba6';
      ctx.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 64) {
        for (let x = 0; x < w; x += 64) {
          const d = Math.floor((rand() - 0.5) * 22);
          ctx.fillStyle = `rgb(${198 + d},${188 + d},${168 + d})`;
          ctx.fillRect(x + 2, y + 2, 60, 60);
        }
      }
      ctx.strokeStyle = 'rgba(78, 68, 54, 0.62)';
      ctx.lineWidth = 3;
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

/**
 * Cancha deportiva de microfútbol (fútbol de salón) con piso acrílico verde/terracota
 * y demarcación blanca reglamentaria nítida.
 */
function texturaCanchaMicrofutbol(anisotropia) {
  return crearCanvasTex(
    2048,
    1024,
    (ctx, w, h) => {
      const rand = prng(801);
      // Borde exterior de concreto/terracota deportiva
      ctx.fillStyle = '#9c4c38';
      ctx.fillRect(0, 0, w, h);

      // Piso acrílico interior verde deportivo
      const mx = Math.round(w * 0.051);
      const my = Math.round(h * 0.082);
      const cw = w - mx * 2;
      const ch = h - my * 2;
      ctx.fillStyle = '#1f7a52';
      ctx.fillRect(mx, my, cw, ch);

      // Grano acrílico sutil antideslizante
      for (let i = 0; i < 18000; i++) {
        ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.045)';
        ctx.fillRect(rand() * w, rand() * h, 2, 2);
      }

      // Áreas de portería en tono verde esmeralda contrastado
      ctx.fillStyle = '#186242';
      ctx.beginPath();
      ctx.arc(mx, h * 0.5, ch * 0.30, -Math.PI * 0.5, Math.PI * 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.arc(mx + cw, h * 0.5, ch * 0.30, Math.PI * 0.5, Math.PI * 1.5);
      ctx.closePath();
      ctx.fill();

      // Líneas blancas reglamentarias
      ctx.strokeStyle = '#f7f6f1';
      ctx.lineWidth = Math.max(8, Math.round(w * 0.006));
      ctx.strokeRect(mx, my, cw, ch);

      // Línea media y círculo central
      ctx.beginPath();
      ctx.moveTo(w * 0.5, my);
      ctx.lineTo(w * 0.5, my + ch);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.5, ch * 0.19, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#f5f4ee';
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.5, Math.max(6, w * 0.004), 0, Math.PI * 2);
      ctx.fill();

      // Arcos de área penal y puntos de penalti (ambos extremos)
      ctx.beginPath();
      ctx.arc(mx, h * 0.5, ch * 0.30, -Math.PI * 0.5, Math.PI * 0.5);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(mx + cw, h * 0.5, ch * 0.30, Math.PI * 0.5, Math.PI * 1.5);
      ctx.stroke();

      for (const px of [mx + cw * 0.14, mx + cw * 0.86, mx + cw * 0.22, mx + cw * 0.78]) {
        ctx.beginPath();
        ctx.arc(px, h * 0.5, Math.max(5, w * 0.003), 0, Math.PI * 2);
        ctx.fill();
      }
    },
    {
      wrapS: THREE.ClampToEdgeWrapping,
      wrapT: THREE.ClampToEdgeWrapping,
      anisotropia,
    }
  );
}

/**
 * Cancha deportiva de baloncesto con piso acrílico azul/terracota y demarcación FIBA completa.
 */
function texturaCanchaBaloncesto(anisotropia) {
  return crearCanvasTex(
    2048,
    1024,
    (ctx, w, h) => {
      const rand = prng(802);
      // Zona exterior terracota cálida
      ctx.fillStyle = '#a8533b';
      ctx.fillRect(0, 0, w, h);

      const mx = Math.round(w * 0.053);
      const my = Math.round(h * 0.086);
      const cw = w - mx * 2;
      const ch = h - my * 2;

      // Piso principal azul deportivo profesional
      ctx.fillStyle = '#255d87';
      ctx.fillRect(mx, my, cw, ch);

      // Grano acrílico fino
      for (let i = 0; i < 18000; i++) {
        ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.045)';
        ctx.fillRect(rand() * w, rand() * h, 2, 2);
      }

      // Zonas pintadas (llaves) y círculo central en terracota/rojo deportivo
      const llaveW = cw * 0.19;
      const llaveH = ch * 0.34;
      ctx.fillStyle = '#c45136';
      ctx.fillRect(mx, h * 0.5 - llaveH * 0.5, llaveW, llaveH);
      ctx.fillRect(mx + cw - llaveW, h * 0.5 - llaveH * 0.5, llaveW, llaveH);
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.5, ch * 0.16, 0, Math.PI * 2);
      ctx.fill();

      // Líneas reglamentarias blancas
      ctx.strokeStyle = '#f8f7f2';
      ctx.lineWidth = Math.max(8, Math.round(w * 0.006));
      ctx.strokeRect(mx, my, cw, ch);

      // Línea central y círculo
      ctx.beginPath();
      ctx.moveTo(w * 0.5, my);
      ctx.lineTo(w * 0.5, my + ch);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.5, ch * 0.16, 0, Math.PI * 2);
      ctx.stroke();

      // Llaves y semicírculos de tiro libre
      ctx.strokeRect(mx, h * 0.5 - llaveH * 0.5, llaveW, llaveH);
      ctx.strokeRect(mx + cw - llaveW, h * 0.5 - llaveH * 0.5, llaveW, llaveH);
      ctx.beginPath();
      ctx.arc(mx + llaveW, h * 0.5, llaveH * 0.5, -Math.PI * 0.5, Math.PI * 0.5);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(mx + cw - llaveW, h * 0.5, llaveH * 0.5, Math.PI * 0.5, Math.PI * 1.5);
      ctx.stroke();

      // Arcos de 3 puntos
      ctx.beginPath();
      ctx.arc(mx + w * 0.043, h * 0.5, ch * 0.41, -Math.PI * 0.44, Math.PI * 0.44);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(mx + cw - w * 0.043, h * 0.5, ch * 0.41, Math.PI * 0.56, Math.PI * 1.44);
      ctx.stroke();
    },
    {
      wrapS: THREE.ClampToEdgeWrapping,
      wrapT: THREE.ClampToEdgeWrapping,
      anisotropia,
    }
  );
}

/**
 * 4 artes HD de vallas publicitarias callejeras estilo GTA VI con identidad de Casanare.
 */
function texturaVallaPublicitaria(indice, anisotropia) {
  return crearCanvasTex(
    1024,
    512,
    (ctx, w, h) => {
      const idx = ((indice % 4) + 4) % 4;

      if (idx === 0) {
        // Valla 1: Atardecer llanero estilo Vice / GTA VI
        const g = ctx.createLinearGradient(0, 0, w, h);
        g.addColorStop(0, '#2a1659');
        g.addColorStop(0.46, '#c4347a');
        g.addColorStop(0.78, '#ff7d3b');
        g.addColorStop(1, '#ffd460');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);

        // Sol tropical retro con bandas
        ctx.fillStyle = '#ffe58a';
        ctx.beginPath();
        ctx.arc(w * 0.78, h * 0.52, 138, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(196, 52, 122, 0.35)';
        for (let sy = h * 0.54; sy < h * 0.80; sy += 22) {
          ctx.fillRect(w * 0.62, sy, 320, 8);
        }

        // Silueta de horizonte y palmas llaneras
        ctx.fillStyle = '#18102c';
        ctx.fillRect(0, h - 68, w, 68);
        for (const [px, ph] of [[810, 210], [900, 170], [720, 150]]) {
          ctx.strokeStyle = '#18102c';
          ctx.lineWidth = 14;
          ctx.beginPath();
          ctx.moveTo(px, h - 64);
          ctx.quadraticCurveTo(px - 18, h - 64 - ph * 0.55, px + 10, h - 64 - ph);
          ctx.stroke();
          for (let a = 0; a < 7; a++) {
            const ang = (a / 7) * Math.PI * 2;
            ctx.lineWidth = 9;
            ctx.beginPath();
            ctx.moveTo(px + 10, h - 64 - ph);
            ctx.quadraticCurveTo(
              px + 10 + Math.cos(ang) * 44,
              h - 64 - ph + Math.sin(ang) * 26 - 16,
              px + 10 + Math.cos(ang) * 76,
              h - 64 - ph + Math.sin(ang) * 40 + 14
            );
            ctx.stroke();
          }
        }

        ctx.textAlign = 'left';
        ctx.fillStyle = '#38f6ee';
        ctx.font = '800 30px system-ui, sans-serif';
        ctx.fillText('TURISMO · LLANOS ORIENTALES', 60, 118);

        ctx.fillStyle = '#ffffff';
        ctx.font = '900 84px system-ui, sans-serif';
        ctx.fillText('CASANARE', 56, 224);
        ctx.fillStyle = '#ffe582';
        ctx.font = '900 68px system-ui, sans-serif';
        ctx.fillText('TE ESPERA', 56, 304);

        ctx.fillStyle = '#f8f0ff';
        ctx.font = '700 28px system-ui, sans-serif';
        ctx.fillText('JOROPO · SABANA · PIEDEMONTE · ATARDECERES', 60, 386);
      } else if (idx === 1) {
        // Valla 2: Café del Piedemonte Casanareño
        const g = ctx.createLinearGradient(0, 0, w, h);
        g.addColorStop(0, '#0f2b22');
        g.addColorStop(0.6, '#1a4a38');
        g.addColorStop(1, '#2d5e42');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);

        // Franja dorada diagonal decorativa
        ctx.fillStyle = 'rgba(242, 189, 72, 0.14)';
        ctx.beginPath();
        ctx.moveTo(w * 0.58, 0);
        ctx.lineTo(w, 0);
        ctx.lineTo(w, h);
        ctx.lineTo(w * 0.42, h);
        ctx.closePath();
        ctx.fill();

        // Emblema circular de taza estilizada
        ctx.strokeStyle = '#f2be48';
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.arc(w * 0.80, h * 0.50, 128, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#f8f2e4';
        ctx.fillRect(w * 0.74, h * 0.48, 120, 74);
        ctx.strokeStyle = '#f8f2e4';
        ctx.lineWidth = 12;
        ctx.beginPath();
        ctx.arc(w * 0.86, h * 0.54, 24, -Math.PI * 0.5, Math.PI * 0.5);
        ctx.stroke();
        ctx.strokeStyle = '#ffd978';
        ctx.lineWidth = 6;
        for (const sx of [-24, 0, 24]) {
          ctx.beginPath();
          ctx.moveTo(w * 0.80 + sx, h * 0.44);
          ctx.quadraticCurveTo(w * 0.80 + sx - 12, h * 0.36, w * 0.80 + sx + 8, h * 0.28);
          ctx.stroke();
        }

        ctx.textAlign = 'left';
        ctx.fillStyle = '#f2be48';
        ctx.font = '800 30px system-ui, sans-serif';
        ctx.fillText('100 % ORIGEN CASANAREÑO', 64, 120);
        ctx.fillStyle = '#ffffff';
        ctx.font = '900 78px system-ui, sans-serif';
        ctx.fillText('CAFÉ DEL', 60, 222);
        ctx.fillStyle = '#ffd978';
        ctx.font = '900 78px system-ui, sans-serif';
        ctx.fillText('PIEDEMONTE', 60, 308);
        ctx.fillStyle = '#d9efe3';
        ctx.font = '700 28px system-ui, sans-serif';
        ctx.fillText('TAURAMENA · AGUAZUL · YOPAL', 64, 392);
      } else if (idx === 2) {
        // Valla 3: Domicilios Express 24H estilo neón GTA VI
        const g = ctx.createLinearGradient(0, 0, w, h);
        g.addColorStop(0, '#141724');
        g.addColorStop(0.55, '#1d2238');
        g.addColorStop(1, '#3b1838');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);

        // Banda lateral naranja vibrante
        ctx.fillStyle = '#ff5e1a';
        ctx.beginPath();
        ctx.moveTo(w * 0.66, 0);
        ctx.lineTo(w, 0);
        ctx.lineTo(w, h);
        ctx.lineTo(w * 0.56, h);
        ctx.closePath();
        ctx.fill();

        // Insignia de caja térmica + rayo
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(w * 0.72, h * 0.26, 178, 178);
        ctx.fillStyle = '#ff5e1a';
        ctx.font = '900 94px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('24H', w * 0.72 + 89, h * 0.26 + 118);

        ctx.textAlign = 'left';
        ctx.fillStyle = '#38f5ec';
        ctx.font = '800 30px system-ui, sans-serif';
        ctx.fillText('ZONA REPARTIDORES EN CADA BARRIO', 58, 114);
        ctx.fillStyle = '#ffffff';
        ctx.font = '900 84px system-ui, sans-serif';
        ctx.fillText('DOMICILIOS', 54, 224);
        ctx.fillStyle = '#ff8a3d';
        ctx.font = '900 72px system-ui, sans-serif';
        ctx.fillText('EXPRESS', 54, 308);
        ctx.fillStyle = '#e8ecf8';
        ctx.font = '700 28px system-ui, sans-serif';
        ctx.fillText('COMIDA · MERCADO · FARMACIA AL INSTANTE', 58, 396);
      } else {
        // Valla 4: Festival Llanero & Deporte
        const g = ctx.createLinearGradient(0, 0, w, h);
        g.addColorStop(0, '#12183a');
        g.addColorStop(0.5, '#1f3673');
        g.addColorStop(1, '#126e68');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);

        // Ondas acústicas luminosas
        ctx.strokeStyle = 'rgba(56, 245, 236, 0.32)';
        ctx.lineWidth = 8;
        for (let r = 68; r <= 238; r += 42) {
          ctx.beginPath();
          ctx.arc(w * 0.82, h * 0.50, r, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.fillStyle = '#ffd452';
        ctx.beginPath();
        ctx.arc(w * 0.82, h * 0.50, 42, 0, Math.PI * 2);
        ctx.fill();

        ctx.textAlign = 'left';
        ctx.fillStyle = '#ff72b6';
        ctx.font = '800 30px system-ui, sans-serif';
        ctx.fillText('CONCHA ACÚSTICA · CULTURA Y DEPORTE', 60, 116);
        ctx.fillStyle = '#ffffff';
        ctx.font = '900 80px system-ui, sans-serif';
        ctx.fillText('FESTIVAL', 56, 222);
        ctx.fillStyle = '#ffd452';
        ctx.font = '900 80px system-ui, sans-serif';
        ctx.fillText('LLANERO', 56, 308);
        ctx.fillStyle = '#dff6f4';
        ctx.font = '700 28px system-ui, sans-serif';
        ctx.fillText('ARPA · CUATRO · MARACAS · MICROFÚTBOL Y BALONCESTO', 60, 396);
      }

      // Marco luminoso perimetral fino
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.lineWidth = 10;
      ctx.strokeRect(14, 14, w - 28, h - 28);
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
      const g = ctx.createRadialGradient(w / 2, h / 2, 6, w / 2, h / 2, w / 2);
      g.addColorStop(0, 'rgba(4, 6, 5, 0.92)');
      g.addColorStop(0.48, 'rgba(4, 6, 5, 0.52)');
      g.addColorStop(1, 'rgba(8, 12, 10, 0.0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    },
    {
      wrapS: THREE.ClampToEdgeWrapping,
      wrapT: THREE.ClampToEdgeWrapping,
      anisotropia: 2, topeAnisotropia: 2,
    }
  );
}

/**
 * Textura HD 512px de tejido moderno y sastrería suave (sin patrón cuadriculado).
 * Incluye sombreado orgánico de caída de prenda y micro-trama fina de algodón/lino.
 */
function texturaTelaElegante(anisotropia) {
  return crearCanvasTex(
    512,
    512,
    (ctx, w, h) => {
      const rand = prng(911);
      ctx.fillStyle = '#f5f4f1';
      ctx.fillRect(0, 0, w, h);

      // Pliegues suaves verticales y diagonales de tela natural (caída realista)
      for (let i = 0; i < 18; i++) {
        const cx = (i / 18) * w;
        const grad = ctx.createLinearGradient(cx - 24, 0, cx + 24, 0);
        grad.addColorStop(0, 'rgba(255,255,255,0)');
        grad.addColorStop(0.5, i % 2 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(65,58,50,0.055)');
        grad.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = grad;
        ctx.fillRect(cx - 24, 0, 48, h);
      }

      // Micro-fibra suave de algodón / lino sin líneas pixeladas
      ctx.lineCap = 'round';
      for (let i = 0; i < 4800; i++) {
        const x = rand() * w;
        const y = rand() * h;
        const len = 3 + rand() * 7;
        const horiz = rand() > 0.5;
        ctx.strokeStyle = rand() > 0.5 ? 'rgba(255,255,255,0.09)' : 'rgba(72,66,58,0.045)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(horiz ? x + len : x, horiz ? y : y + len);
        ctx.stroke();
      }
    },
    { anisotropia: Math.min(8, anisotropia) }
  );
}

/**
 * Mapa de relieve suave para tela de vestuario (pliegues orgánicos y micro-textura).
 */
function texturaTelaRelieve(anisotropia) {
  return crearCanvasTex(
    256,
    256,
    (ctx, w, h) => {
      const rand = prng(914);
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 14; i++) {
        const x = (i / 14) * w;
        const g = ctx.createLinearGradient(x - 16, 0, x + 16, 0);
        g.addColorStop(0, 'rgba(128,128,128,0)');
        g.addColorStop(0.5, i % 2 === 0 ? 'rgba(165,165,165,0.35)' : 'rgba(95,95,95,0.35)');
        g.addColorStop(1, 'rgba(128,128,128,0)');
        ctx.fillStyle = g;
        ctx.fillRect(x - 16, 0, 32, h);
      }
      for (let i = 0; i < 1800; i++) {
        const v = Math.floor(116 + rand() * 26);
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        ctx.fillRect(rand() * w, rand() * h, 2, 2);
      }
    },
    { srgb: false, anisotropia, topeAnisotropia: 4 }
  );
}

/**
 * Pelaje orgánico HD 512px para fauna (perros, ardillas, capibaras) — acabado aterciopelado.
 */
function texturaPelajeOrganico(anisotropia) {
  return crearCanvasTex(
    512,
    512,
    (ctx, w, h) => {
      const rand = prng(912);
      ctx.fillStyle = '#f0ede7';
      ctx.fillRect(0, 0, w, h);

      // Manchas suaves tonales para evitar aspecto uniforme plástico
      for (let i = 0; i < 65; i++) {
        const cx = rand() * w;
        const cy = rand() * h;
        const rad = 22 + rand() * 54;
        const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, rad);
        const claro = rand() > 0.45;
        g.addColorStop(0, claro ? 'rgba(255,252,245,0.16)' : 'rgba(60,44,30,0.12)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cx, cy, rad, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.lineCap = 'round';
      for (let i = 0; i < 7500; i++) {
        const x = rand() * w;
        const y = rand() * h;
        const len = 5 + rand() * 10;
        const ang = Math.PI * 0.5 + (rand() - 0.5) * 0.36;
        ctx.strokeStyle =
          rand() > 0.48 ? 'rgba(255,255,255,0.20)' : 'rgba(52,38,24,0.13)';
        ctx.lineWidth = 1.2 + rand() * 0.9;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
        ctx.stroke();
      }
    },
    { anisotropia: Math.min(8, anisotropia) }
  );
}

/**
 * Micro-relieve fino para mobiliario urbano, madera y acabados metálicos cepillados.
 */
function texturaRelieveMobiliario(anisotropia) {
  return crearCanvasTex(
    256,
    256,
    (ctx, w, h) => {
      const rand = prng(913);
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 3200; i++) {
        const v = Math.floor(110 + rand() * 38);
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        ctx.fillRect(rand() * w, rand() * h, 4 + rand() * 8, 1.4);
      }
    },
    { srgb: false, anisotropia, topeAnisotropia: 4 }
  );
}

/**
 * Señales verticales reglamentarias colombianas (Manual de Señalización Vial) en 256x256.
 */
function texturaSenalVial(tipo, anisotropia) {
  return crearCanvasTex(
    256,
    256,
    (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      const cx = w * 0.5;
      const cy = h * 0.5;

      if (tipo === 'pare') {
        // Octágono reglamentario rojo PARE con borde blanco
        const trazarOctagono = (rad) => {
          ctx.beginPath();
          for (let i = 0; i < 8; i++) {
            const a = ((i + 0.5) * Math.PI) / 4;
            const px = cx + Math.cos(a) * rad;
            const py = cy + Math.sin(a) * rad;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
        };
        trazarOctagono(122);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        trazarOctagono(112);
        ctx.fillStyle = '#d41d24';
        ctx.fill();
        trazarOctagono(102);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 6;
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.font = '900 72px system-ui, -apple-system, "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('PARE', cx, cy + 4);
      } else if (tipo === 'no_parquear') {
        // Circular reglamentaria SR-28: Prohibido Parquear (anillo rojo, P negra, diagonal roja)
        ctx.beginPath();
        ctx.arc(cx, cy, 118, 0, Math.PI * 2);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        ctx.lineWidth = 24;
        ctx.strokeStyle = '#d41d24';
        ctx.stroke();

        ctx.fillStyle = '#14181e';
        ctx.font = '900 132px system-ui, -apple-system, "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('P', cx + 4, cy + 8);

        ctx.strokeStyle = '#d41d24';
        ctx.lineWidth = 22;
        ctx.beginPath();
        ctx.moveTo(cx - 76, cy - 76);
        ctx.lineTo(cx + 76, cy + 76);
        ctx.stroke();
      } else {
        // Reglamentaria azul/blanca: Giro obligatorio/permitido a la izquierda o derecha
        const esIzq = tipo === 'giro_izq';
        ctx.beginPath();
        ctx.arc(cx, cy, 118, 0, Math.PI * 2);
        ctx.fillStyle = '#1562b8';
        ctx.fill();
        ctx.lineWidth = 10;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();

        ctx.save();
        ctx.translate(cx, cy);
        if (!esIzq) ctx.scale(-1, 1);

        // Flecha curva blanca gruesa apuntando hacia la izquierda
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 28;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(30, 74);
        ctx.lineTo(30, 8);
        ctx.quadraticCurveTo(30, -32, -10, -32);
        ctx.lineTo(-42, -32);
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(-78, -32);
        ctx.lineTo(-26, -68);
        ctx.lineTo(-26, 4);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    },
    {
      wrapS: THREE.ClampToEdgeWrapping,
      wrapT: THREE.ClampToEdgeWrapping,
      anisotropia, topeAnisotropia: 4,
    }
  );
}

/**
 * Halo radial cálido que proyectan los faroles sobre andenes y vías al caer la noche.
 */
function texturaLuzFarolaSuelo() {
  return crearCanvasTex(
    256,
    256,
    (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      const g = ctx.createRadialGradient(w * 0.5, h * 0.5, 4, w * 0.5, h * 0.5, w * 0.5);
      g.addColorStop(0.0, 'rgba(255, 236, 206, 0.55)');
      g.addColorStop(0.28, 'rgba(232, 214, 176, 0.28)');
      g.addColorStop(0.62, 'rgba(196, 186, 160, 0.10)');
      g.addColorStop(1.0, 'rgba(180, 176, 160, 0.0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    },
    {
      wrapS: THREE.ClampToEdgeWrapping,
      wrapT: THREE.ClampToEdgeWrapping,
      anisotropia: 1,
    }
  );
}

/** Racimo de hojas con alfa, para las copas. 256 px: liviano también en celular. */
function texturaFollaje(anisotropia) {
  return crearCanvasTex(
    256,
    256,
    (ctx, w, h) => {
      const rand = prng(909);
      ctx.clearRect(0, 0, w, h);
      for (let i = 0; i < 92; i++) {
        const x = 18 + rand() * (w - 36);
        const y = 18 + rand() * (h - 36);
        const largo = 18 + rand() * 24;
        const ancho = 9 + rand() * 10;
        const ang = rand() * Math.PI;
        const tono = rand();
        const r = Math.floor(78 + tono * 52);
        const g = Math.floor(148 + tono * 62);
        const b = Math.floor(52 + tono * 28);
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(ang);
        ctx.fillStyle = `rgba(${r},${g},${b},0.94)`;
        ctx.beginPath();
        ctx.ellipse(0, 0, ancho, largo, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = `rgba(${Math.min(255, r + 30)},${Math.min(255, g + 24)},${b},0.55)`;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(0, -largo * 0.75);
        ctx.lineTo(0, largo * 0.75);
        ctx.stroke();
        ctx.restore();
      }
    },
    {
      wrapS: THREE.ClampToEdgeWrapping,
      wrapT: THREE.ClampToEdgeWrapping,
      anisotropia,
    }
  );
}

export function crearBancoTexturas(anisotropia = 8, escala = 1) {
  _escalaTex = escala;
  const terr = texturaTerreno(anisotropia);
  const pasto = texturaPastoParque(anisotropia);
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
    pastoParque: pasto.mapa,
    pastoRelieve: pasto.relieve,
    canchaMicrofutbol: texturaCanchaMicrofutbol(anisotropia),
    canchaBaloncesto: texturaCanchaBaloncesto(anisotropia),
    valla0: texturaVallaPublicitaria(0, anisotropia),
    valla1: texturaVallaPublicitaria(1, anisotropia),
    valla2: texturaVallaPublicitaria(2, anisotropia),
    valla3: texturaVallaPublicitaria(3, anisotropia),
    senalPare: texturaSenalVial('pare', anisotropia),
    senalNoParquear: texturaSenalVial('no_parquear', anisotropia),
    senalGiroIzq: texturaSenalVial('giro_izq', anisotropia),
    senalGiroDer: texturaSenalVial('giro_der', anisotropia),
    luzFarolaSuelo: texturaLuzFarolaSuelo(),
    telaElegante: texturaTelaElegante(anisotropia),
    telaRelieve: texturaTelaRelieve(anisotropia),
    pelajeOrganico: texturaPelajeOrganico(anisotropia),
    mobiliarioRelieve: texturaRelieveMobiliario(anisotropia),
    loteUrbano: texturaLoteUrbano(anisotropia),
    asfaltoPrincipal: asfP.mapa,
    asfaltoUnidireccional: texturaAsfaltoUnidireccional(anisotropia),
    asfaltoRelieve: asfP.relieve,
    asfaltoLocal: texturaAsfaltoLocal(anisotropia),
    asfaltoParche: texturaAsfaltoParche(anisotropia),
    pasoCebra: texturaPasoCebra(anisotropia),
    peatonal: texturaPlaza(anisotropia),
    acera: acera.mapa,
    sardinel: texturaSardinel(anisotropia),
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
    follaje: (() => {
      const tex = texturaFollaje(anisotropia);
      // Sin mipmaps el alfa no se come las hojas cuando el árbol se aleja.
      tex.generateMipmaps = false;
      tex.minFilter = THREE.LinearFilter;
      tex.magFilter = THREE.LinearFilter;
      return tex;
    })(),
  };
}

/**
 * Cambia la nitidez del banco sin reemplazar sus texturas, de modo que todos los
 * materiales que ya las usan reciben la nueva resolución y anisotropía.
 */
export function ajustarBancoTexturas(banco, anisotropia, escala, escalaPrevia, maxAnisotropia = 16) {
  const nuevo = escala !== escalaPrevia ? crearBancoTexturas(anisotropia, escala) : null;
  const vistos = new Set();
  for (const [k, tex] of Object.entries(banco)) {
    if (!tex?.isTexture || vistos.has(tex)) continue;
    vistos.add(tex);
    const fuente = nuevo?.[k];
    if (fuente && fuente.image.width !== tex.image.width) {
      tex.dispose();
      tex.image = fuente.image;
      tex.userData.aspectoReal = false;
      tex.needsUpdate = true;
    }
    const tope = tex.userData.topeAnisotropia;
    if (tope && tex.anisotropy > 1) {
      const aniso = Math.max(1, Math.min(anisotropia, tope, maxAnisotropia));
      if (tex.anisotropy !== aniso) {
        tex.anisotropy = aniso;
        tex.needsUpdate = true;
      }
    }
  }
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

const _cacheEtiquetas = new Map();

export function crearSpriteEtiqueta(texto, esCalle = false) {
  const limpio = String(texto || '').trim();
  if (!limpio) return null;
  const clave = `${esCalle ? 'c' : 'l'}:${limpio}`;
  let entrada = _cacheEtiquetas.get(clave);
  if (!entrada) {
    entrada = crearMaterialEtiqueta(limpio, esCalle);
    entrada.usos = 0;
    entrada.clave = clave;
    _cacheEtiquetas.set(clave, entrada);
  }
  entrada.usos++;
  const sprite = new THREE.Sprite(entrada.mat);
  sprite.scale.set(entrada.ancho, entrada.alto, 1);
  sprite.userData = {
    esEtiqueta: true,
    esCalle,
    anchoBase: entrada.ancho,
    altoBase: entrada.alto,
    entrada,
  };
  return sprite;
}

export function liberarSpriteEtiqueta(sprite) {
  const entrada = sprite?.userData?.entrada;
  if (!entrada) return;
  sprite.userData.entrada = null;
  entrada.usos--;
  if (entrada.usos <= 0) {
    entrada.mat.map.dispose();
    entrada.mat.dispose();
    _cacheEtiquetas.delete(entrada.clave);
  }
}

function crearMaterialEtiqueta(limpio, esCalle) {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  const fuente = esCalle
    ? '700 22px "Trebuchet MS", system-ui, sans-serif'
    : '800 26px "Trebuchet MS", system-ui, sans-serif';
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

  const r = 8;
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

  ctx.fillStyle = esCalle ? 'rgba(20, 12, 36, 0.82)' : 'rgba(24, 12, 42, 0.92)';
  ctx.fill();
  ctx.fillStyle = esCalle ? '#3fe0d0' : '#ff5c8a';
  ctx.fillRect(2, alto - 6, ancho - 4, 4);
  ctx.fillStyle = '#fff4ec';
  ctx.fillText(textoRecortado, ancho / 2, alto / 2 - 1);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthTest: true,
    depthWrite: false,
  });
  const escalaBase = esCalle ? 0.072 : 0.112;
  return { mat, ancho: ancho * escalaBase, alto: alto * escalaBase };
}
