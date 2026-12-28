import * as THREE from 'three';

/** Arte urbano abstracto en un mosaico de 2 x 4 murales. */

const PALETAS = [
  ['#1d1b3a', '#ff3d8b', '#ffd23f', '#18d6c0', '#7b4dff'],
  ['#101820', '#ff7a1a', '#ffe14d', '#e8253a', '#2ec4ff'],
  ['#24123a', '#9dff3a', '#ff4fa3', '#29d3ff', '#ffffff'],
  ['#0f2a33', '#ffb000', '#ff4d6d', '#8affc1', '#6c5ce7'],
  ['#2a1020', '#00e5ff', '#ffea00', '#ff3d8b', '#7cfc00'],
  ['#14213d', '#fca311', '#ef476f', '#06d6a0', '#f1faee'],
  ['#1b1b1b', '#ff595e', '#ffca3a', '#8ac926', '#1982c4'],
  ['#2b0f3a', '#c77dff', '#4cc9f0', '#f72585', '#ffd166'],
];

function azar(s) {
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

function estrella(g, x, y, r, puntas, giro) {
  g.beginPath();
  for (let i = 0; i < puntas * 2; i++) {
    const a = giro + (i * Math.PI) / puntas, rr = i % 2 ? r * 0.45 : r;
    g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  g.closePath();
}

function flecha(g, x, y, l, a) {
  g.save();
  g.translate(x, y);
  g.rotate(a);
  g.beginPath();
  g.moveTo(0, -l * 0.12); g.lineTo(l * 0.6, -l * 0.12); g.lineTo(l * 0.6, -l * 0.3); g.lineTo(l, 0);
  g.lineTo(l * 0.6, l * 0.3); g.lineTo(l * 0.6, l * 0.12); g.lineTo(0, l * 0.12);
  g.closePath();
  g.restore();
}

function rellenar(g, color, borde, grosor) {
  g.lineJoin = 'round';
  g.lineWidth = grosor;
  g.strokeStyle = borde;
  g.stroke();
  g.fillStyle = color;
  g.fill();
}

function mural(g, w, h, k) {
  const R = azar(97 + k * 131);
  const [fondo, A, B, Cc, D] = PALETAS[k % PALETAS.length];
  const negro = '#111111';
  const t = h * 0.025;
  g.fillStyle = fondo;
  g.fillRect(0, 0, w, h);
  // Fondo de rayos.
  g.fillStyle = D;
  g.globalAlpha = 0.45;
  const cx = w * (0.3 + R() * 0.4), cy = h * 0.5;
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * w, cy + Math.sin(a) * w); g.lineTo(cx + Math.cos(a + 0.2) * w, cy + Math.sin(a + 0.2) * w); g.fill();
  }
  g.globalAlpha = 1;
  // Salpicaduras.
  for (let i = 0; i < 26; i++) {
    g.fillStyle = [A, B, Cc][i % 3];
    g.beginPath(); g.arc(R() * w, R() * h, h * (0.01 + R() * 0.04), 0, Math.PI * 2); g.fill();
  }
  // Onda de fondo.
  g.lineCap = 'round';
  for (const [col, lw] of [[negro, h * 0.16], [Cc, h * 0.11]]) {
    g.strokeStyle = col; g.lineWidth = lw; g.beginPath();
    for (let x = 0; x <= w; x += w / 32) g.lineTo(x, h * 0.62 + Math.sin(x / w * 9 + k) * h * 0.14);
    g.stroke();
  }
  // Bloques de burbujas y formas entrelazadas.
  const n = 5;
  for (let i = 0; i < n; i++) {
    const x = w * (0.14 + (0.72 * i) / (n - 1)), y = h * (0.42 + (R() - 0.5) * 0.16), r = h * (0.2 + R() * 0.08);
    const col = [A, B, Cc, D, A][(i + k) % 5];
    g.save(); g.translate(h * 0.04, h * 0.05);
    if ((i + k) % 2) estrella(g, x, y, r * 1.25, 6 + (k % 3), R()); else { g.beginPath(); g.ellipse(x, y, r * 0.8, r, R() - 0.5, 0, Math.PI * 2); }
    g.fillStyle = negro; g.fill(); g.restore();
    if ((i + k) % 2) estrella(g, x, y, r * 1.25, 6 + (k % 3), i + k); else { g.beginPath(); g.ellipse(x, y, r * 0.8, r, 0.3 - i * 0.1, 0, Math.PI * 2); }
    const gr = g.createLinearGradient(x, y - r, x, y + r);
    gr.addColorStop(0, B === col ? '#ffffff' : B); gr.addColorStop(0.5, col); gr.addColorStop(1, A === col ? D : A);
    rellenar(g, gr, negro, t * 2);
    g.fillStyle = 'rgba(255,255,255,0.75)';
    g.beginPath(); g.ellipse(x - r * 0.3, y - r * 0.4, r * 0.18, r * 0.08, -0.5, 0, Math.PI * 2); g.fill();
  }
  for (let i = 0; i < 3; i++) {
    flecha(g, w * (0.1 + i * 0.3), h * (0.2 + R() * 0.55), h * 0.45, -0.6 + R() * 1.2);
    rellenar(g, [B, Cc, A][i], negro, t * 1.5);
  }
  for (let i = 0; i < 6; i++) {
    estrella(g, R() * w, R() * h, h * (0.04 + R() * 0.04), 4, R());
    rellenar(g, '#ffffff', negro, t * 0.6);
  }
  // Chorreado.
  g.strokeStyle = A; g.lineWidth = h * 0.018;
  for (let i = 0; i < 7; i++) {
    const x = R() * w, y = h * (0.55 + R() * 0.2);
    g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + h * (0.08 + R() * 0.15)); g.stroke();
  }
}

export function crearTexturaGrafitis(escala = 1) {
  if (typeof document === 'undefined') return null;
  const w = Math.round(512 * escala), h = w / 2;
  const cv = document.createElement('canvas');
  cv.width = w * 2;
  cv.height = h * 4;
  const g = cv.getContext('2d');
  for (let k = 0; k < 8; k++) {
    g.save();
    g.translate((k % 2) * w, Math.floor(k / 2) * h);
    g.beginPath(); g.rect(0, 0, w, h); g.clip();
    mural(g, w, h, k);
    g.restore();
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** Coordenadas UV normalizadas de un punto (s, t) dentro del mural k. */
export function uvMural(k, s, t) {
  const c = k % 2, f = Math.floor(k / 2) % 4;
  const m = 0.01;
  s = m + s * (1 - 2 * m); t = m + t * (1 - 2 * m);
  return [(c + s) / 2, 1 - (f + 1 - t) / 4];
}
