const LEMAS = {
  tauramena: 'Piedemonte llanero',
  aguazul: 'Capital arrocera de Casanare',
  yopal: 'La capital del Llano',
};

const CONSEJOS = [
  'Cambia entre caminar, bicicleta, auto y avioneta desde la barra inferior.',
  'Acércate a un vehículo y súbete para recorrer las calles.',
  'Desde el menú puedes viajar a los puntos clave del municipio.',
  'La vista aérea te deja inspeccionar cada edificio.',
  'Prueba el atardecer y la noche para ver el Llano con otra luz.',
];

function palma(x, y, h, s = 1, color = '#1c0b1e') {
  const top = y - h;
  const hojas = [-150, -115, -80, -45, -10, 25, 200].map((a) => {
    const r = (a * Math.PI) / 180;
    const L = 70 * s;
    const ex = x + Math.cos(r) * L, ey = top + Math.sin(r) * L * 0.7 + 18 * s;
    const cx = x + Math.cos(r) * L * 0.5, cy = top + Math.sin(r) * L * 0.6 - 14 * s;
    return `<path d="M${x} ${top} Q${cx} ${cy} ${ex} ${ey} Q${cx} ${cy + 16 * s} ${x} ${top + 6 * s}Z"/>`;
  }).join('');
  return `<g fill="${color}"><path d="M${x - 7 * s} ${y} Q${x + 10 * s} ${y - h / 2} ${x - 3 * s} ${top} L${x + 4 * s} ${top} Q${x + 18 * s} ${y - h / 2} ${x + 8 * s} ${y}Z"/>${hojas}</g>`;
}

function res(x, y, s, color) {
  return `<g transform="translate(${x} ${y}) scale(${s})" fill="${color}">
    <path d="M0 0 C4 -16 20 -18 40 -17 C54 -17 62 -14 66 -8 L74 -12 L80 -6 L76 4 L68 4 L66 10 L64 30 L59 30 L58 12 L14 12 L12 30 L7 30 L6 10 C2 8 0 4 0 0Z"/>
    <path d="M72 -12 L70 -20 L76 -13Z"/>
  </g>`;
}

function ilustracion() {
  return `<svg class="carga-arte" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
  <defs>
    <linearGradient id="cargaCielo" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#2a0f3d"/><stop offset="0.28" stop-color="#7a1f5c"/>
      <stop offset="0.5" stop-color="#e0456a"/><stop offset="0.64" stop-color="#ff8a4c"/><stop offset="0.74" stop-color="#ffc66b"/>
    </linearGradient>
    <linearGradient id="cargaSol" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#fff1b0"/><stop offset="0.55" stop-color="#ffb35c"/><stop offset="1" stop-color="#ff5c7a"/>
    </linearGradient>
    <linearGradient id="cargaLlano" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#b8475a"/><stop offset="0.35" stop-color="#6b2346"/><stop offset="1" stop-color="#1a0a1c"/>
    </linearGradient>
    <linearGradient id="cargaVia" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#f08a5c"/><stop offset="1" stop-color="#3a1634"/>
    </linearGradient>
    <radialGradient id="cargaHalo"><stop offset="0" stop-color="#ffd27a" stop-opacity="0.8"/><stop offset="1" stop-color="#ff7a59" stop-opacity="0"/></radialGradient>
  </defs>
  <rect width="1600" height="1000" fill="url(#cargaCielo)"/>
  <circle cx="1040" cy="560" r="420" fill="url(#cargaHalo)"/>
  <circle cx="1040" cy="560" r="190" fill="url(#cargaSol)"/>
  <g fill="#ffd1a1" opacity="0.35">
    <rect x="120" y="250" width="420" height="14" rx="7"/><rect x="260" y="282" width="260" height="9" rx="4.5"/>
    <rect x="980" y="190" width="460" height="16" rx="8"/><rect x="1120" y="226" width="240" height="9" rx="4.5"/>
    <rect x="640" y="360" width="300" height="10" rx="5"/>
  </g>
  <g stroke="#3a1236" stroke-width="4" fill="none" stroke-linecap="round">
    <path d="M760 300 q12 -12 24 0 q12 -12 24 0"/><path d="M830 270 q9 -9 18 0 q9 -9 18 0"/><path d="M700 340 q8 -8 16 0 q8 -8 16 0"/>
  </g>
  <path d="M0 560 L140 470 L260 520 L400 420 L520 500 L640 450 L760 530 L900 500 L1020 560 L1180 520 L1320 560 L1460 530 L1600 560 L1600 720 L0 720Z" fill="#8c2d5c"/>
  <path d="M0 620 L180 560 L330 610 L480 550 L640 620 L820 590 L1000 640 L1200 600 L1400 640 L1600 610 L1600 720 L0 720Z" fill="#5e1d4a"/>
  <g fill="#3c1438">
    <rect x="560" y="610" width="40" height="80"/><rect x="606" y="580" width="34" height="110"/><rect x="646" y="620" width="50" height="70"/>
    <rect x="702" y="560" width="30" height="130"/><path d="M702 560 L717 530 L732 560Z"/><rect x="740" y="600" width="56" height="90"/>
    <rect x="802" y="625" width="44" height="65"/><rect x="852" y="590" width="36" height="100"/><rect x="894" y="630" width="60" height="60"/>
  </g>
  <g fill="#ffcf7a" opacity="0.8">
    <rect x="614" y="596" width="6" height="8"/><rect x="626" y="616" width="6" height="8"/><rect x="750" y="616" width="6" height="8"/>
    <rect x="770" y="636" width="6" height="8"/><rect x="862" y="606" width="6" height="8"/><rect x="570" y="626" width="6" height="8"/>
  </g>
  <rect y="680" width="1600" height="320" fill="url(#cargaLlano)"/>
  <path d="M760 680 L800 680 L1180 1000 L420 1000Z" fill="url(#cargaVia)"/>
  <path d="M778 690 L782 690 L812 1000 L788 1000Z" fill="#ffd27a" opacity="0.55"/>
  ${palma(1180, 700, 120, 0.55, '#3c1438')}${palma(1260, 705, 150, 0.65, '#3c1438')}${palma(420, 700, 110, 0.5, '#3c1438')}${palma(480, 704, 90, 0.45, '#3c1438')}
  ${res(1010, 760, 0.9, '#2a0e2a')}${res(1110, 790, 1.1, '#2a0e2a')}${res(960, 820, 1.2, '#240c24')}
  <g class="carga-jinete" transform="translate(1240 790) scale(1.6)" fill="#1a0a1c">
    <path d="M-58 -6 C-56 -20 -36 -24 -10 -21 C10 -19 24 -22 36 -18 C44 -30 50 -44 58 -52 L62 -62 L66 -52 C74 -50 82 -40 90 -30 C93 -26 90 -21 85 -22 L72 -28 C66 -18 62 -6 56 4 C52 12 46 15 40 16 L44 40 L42 66 L35 66 L35 42 L28 20 L-30 20 L-36 42 L-34 66 L-41 66 L-44 42 L-50 14 C-58 10 -60 2 -58 -6Z"/>
    <path d="M-56 -10 C-72 -4 -78 22 -72 44 C-68 28 -64 14 -54 4Z"/>
    <path d="M-8 -20 L-6 -56 C-6 -64 14 -64 14 -56 L16 -20Z"/>
    <path d="M-6 -22 L18 -22 L22 8 L14 10 L8 -10 L-4 -10Z"/>
    <circle cx="4" cy="-70" r="8"/>
    <path d="M-16 -75 Q4 -70 24 -75 L22 -79 L12 -79 L10 -90 L-2 -90 L-4 -79 L-14 -79Z"/>
    <path d="M12 -52 Q26 -46 36 -36 L32 -31 Q22 -38 10 -42Z"/>
    <path d="M34 -34 L74 -30" stroke="#1a0a1c" stroke-width="1.6"/>
  </g>
  ${palma(140, 1000, 560, 2.1)}${palma(330, 1000, 380, 1.5, '#240c24')}${palma(1530, 1000, 520, 2.0)}
  <path d="M0 960 C300 930 500 980 800 970 C1100 960 1300 930 1600 960 L1600 1000 L0 1000Z" fill="#14081a"/>
</svg>`;
}

/** Pantalla de carga a pantalla completa con progreso real. */
export class PantallaCarga {
  constructor(raiz = document.body) {
    const el = document.createElement('section');
    el.id = 'pantalla-carga';
    el.className = 'pantalla-carga';
    el.hidden = true;
    el.setAttribute('role', 'status');
    el.setAttribute('aria-live', 'polite');
    el.innerHTML = `
      ${ilustracion()}
      <div class="carga-velo" aria-hidden="true"></div>
      <header class="carga-cabecera">
        <p class="carga-marca"><img src="./icono-192.png" alt="" class="carga-marca-icono" width="28" height="28" aria-hidden="true" />Llano<span>City</span></p>
        <h1 class="carga-titulo"></h1>
        <p class="carga-lema"></p>
      </header>
      <footer class="carga-pie">
        <p class="carga-consejo"></p>
        <div class="carga-fila">
          <span class="carga-icono" aria-hidden="true"><i></i><i></i><i></i></span>
          <p class="carga-estado"></p>
          <strong class="carga-porcentaje">0%</strong>
        </div>
        <div class="carga-barra" role="progressbar" aria-label="Progreso de carga" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">
          <div class="carga-relleno"></div>
        </div>
      </footer>`;
    raiz.appendChild(el);
    this.el = el;
    this.titulo = el.querySelector('.carga-titulo');
    this.lema = el.querySelector('.carga-lema');
    this.consejo = el.querySelector('.carga-consejo');
    this.estado = el.querySelector('.carga-estado');
    this.porcentaje = el.querySelector('.carga-porcentaje');
    this.barra = el.querySelector('.carga-barra');
    this.relleno = el.querySelector('.carga-relleno');
    this.valor = 0;
    this._timer = 0;
  }

  mostrar(ciudadId, titulo, lema) {
    clearTimeout(this._timer);
    this.titulo.textContent = titulo;
    this.lema.textContent = lema || LEMAS[ciudadId] || 'Casanare · Colombia';
    this.consejo.textContent = CONSEJOS[Math.floor(Math.random() * CONSEJOS.length)];
    this.valor = 0;
    this._pintar(0);
    const vertical = window.innerHeight > window.innerWidth * 1.2;
    this.el.querySelector('.carga-arte').setAttribute('viewBox', vertical ? '700 0 640 1000' : '0 0 1600 1000');
    this.el.querySelector('.carga-jinete').setAttribute('transform', vertical ? 'translate(1150 760) scale(1.15)' : 'translate(1240 790) scale(1.6)');
    this.el.classList.remove('saliendo');
    this.el.hidden = false;
  }

  /** El progreso solo avanza. */
  progreso(fraccion, texto) {
    if (texto && this.estado.textContent !== texto) this.estado.textContent = texto;
    const v = Math.max(this.valor, Math.min(1, fraccion));
    if (v !== this.valor) {
      this.valor = v;
      this._pintar(v);
    }
  }

  _pintar(v) {
    const pct = Math.round(v * 100);
    this.porcentaje.textContent = `${pct}%`;
    this.relleno.style.transform = `scaleX(${v})`;
    this.barra.setAttribute('aria-valuenow', String(pct));
  }

  ocultar(inmediato = false) {
    clearTimeout(this._timer);
    if (inmediato) {
      this.el.hidden = true;
      return;
    }
    this.el.classList.add('saliendo');
    this._timer = setTimeout(() => {
      this.el.hidden = true;
      this.el.classList.remove('saliendo');
    }, 320);
  }
}
