const COLOR_AREA = {
  p: 'rgba(86, 196, 140, 0.55)',
  v: 'rgba(70, 150, 110, 0.42)',
  z: 'rgba(236, 206, 160, 0.45)',
  c: 'rgba(90, 170, 230, 0.5)',
};

function limites(pts) {
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (const [x, z] of pts) {
    if (x < x0) x0 = x;
    if (x > x1) x1 = x;
    if (z < z0) z0 = z;
    if (z > z1) z1 = z;
  }
  return [x0, z0, x1, z1];
}

export function intersectaVista(b, x, z, r) {
  return b[2] >= x - r && b[0] <= x + r && b[3] >= z - r && b[1] <= z + r;
}

/**
 * Radar circular que gira con la cámara. El mapa base se dibuja en una capa
 * en caché y solo se regenera cuando el jugador se aleja de su centro.
 */
export class Minimapa2D {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.datos = null;
    this.puntos = [];
    this._base = document.createElement('canvas');
    this._baseCtx = this._base.getContext('2d');
    this._baseInfo = null;
    this._tam = 0;
  }

  cargarDatos(datosMinimapa, puntos = []) {
    this.puntos = puntos;
    this._baseInfo = null;
    if (!datosMinimapa) {
      this.datos = null;
      return;
    }
    const d = datosMinimapa;
    this.datos = {
      limites: d.limites || [-2000, 2000, -2000, 2000],
      w: (d.w || []).filter((a) => a.length).map((a) => ({ a, b: limites(a) })),
      m: (d.m || []).filter((a) => a.length).map((a) => ({ a, b: limites(a) })),
      a: (d.a || []).filter(([, a]) => a?.length).map(([t, a]) => ({ t, a, b: limites(a) })),
      v: (d.v || []).filter(([, a]) => a?.length > 1).map(([t, a]) => ({ t, a, b: limites(a) })),
    };
  }

  _medir() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(80, Math.round(this.canvas.clientWidth || 180));
    if (w !== this._tam || dpr !== this._dpr) {
      this._tam = w;
      this._dpr = dpr;
      this.canvas.width = this.canvas.height = Math.round(w * dpr);
      this._baseInfo = null;
    }
  }

  _dibujarBase(x, z, radio) {
    const lado = Math.round(this._tam * this._dpr * 2.4);
    const base = this._base;
    if (base.width !== lado) base.width = base.height = lado;
    const ctx = this._baseCtx;
    const escala = (this._tam * this._dpr * 0.5) / radio;
    const alcance = lado / 2 / escala;
    const sx = (wx) => lado / 2 + (wx - x) * escala;
    const sy = (wz) => lado / 2 + (wz - z) * escala;
    const k = this._dpr;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#140c24';
    ctx.fillRect(0, 0, lado, lado);
    const d = this.datos;
    if (d) {
      const [minX, maxX, minZ, maxZ] = d.limites;
      ctx.fillStyle = '#241838';
      ctx.fillRect(sx(minX), sy(minZ), (maxX - minX) * escala, (maxZ - minZ) * escala);
      const poly = (a) => {
        ctx.beginPath();
        ctx.moveTo(sx(a[0][0]), sy(a[0][1]));
        for (let i = 1; i < a.length; i++) ctx.lineTo(sx(a[i][0]), sy(a[i][1]));
        ctx.closePath();
        ctx.fill();
      };
      ctx.fillStyle = 'rgba(63, 200, 220, 0.6)';
      for (const e of d.w) if (intersectaVista(e.b, x, z, alcance)) poly(e.a);
      ctx.fillStyle = 'rgba(255, 220, 235, 0.12)';
      for (const e of d.m) if (intersectaVista(e.b, x, z, alcance)) poly(e.a);
      for (const e of d.a) {
        if (!intersectaVista(e.b, x, z, alcance)) continue;
        ctx.fillStyle = COLOR_AREA[e.t] || COLOR_AREA.v;
        poly(e.a);
      }
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      const estilos = { r: ['rgba(240, 225, 255, 0.45)', 1.2], t: ['rgba(255, 214, 170, 0.75)', 1.8], s: ['#ffb36b', 2.2], p: ['#ff6b8b', 2.8] };
      for (const tipo of ['r', 't', 's', 'p']) {
        const [color, ancho] = estilos[tipo];
        ctx.strokeStyle = color;
        ctx.lineWidth = ancho * k;
        ctx.beginPath();
        for (const e of d.v) {
          if (e.t !== tipo || !intersectaVista(e.b, x, z, alcance)) continue;
          ctx.moveTo(sx(e.a[0][0]), sy(e.a[0][1]));
          for (let i = 1; i < e.a.length; i++) ctx.lineTo(sx(e.a[i][0]), sy(e.a[i][1]));
        }
        ctx.stroke();
      }
    }
    this._baseInfo = { x, z, radio, escala, alcance };
  }

  dibujar(x, z, anguloMiradaRad, vistaElevada = false, vehiculosTrafico = null, autoEstacionado = null) {
    if ((this._n = (this._n || 0) + 1) % 10 === 1 || !this._tam) this._medir();
    const w = this._tam;
    const dpr = this._dpr;
    const radio = vistaElevada ? 900 : 260;
    const bi = this._baseInfo;
    if (!bi || bi.radio !== radio || Math.hypot(x - bi.x, z - bi.z) > bi.alcance - radio * 1.05) {
      this._dibujarBase(x, z, radio);
    }
    const info = this._baseInfo;
    const ctx = this.ctx;
    const c = w / 2;
    const escala = c / radio;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, w);
    ctx.save();
    ctx.beginPath();
    ctx.arc(c, c, c, 0, Math.PI * 2);
    ctx.clip();

    ctx.save();
    ctx.translate(c, c);
    ctx.rotate(-anguloMiradaRad);
    const lado = this._base.width / dpr;
    ctx.drawImage(this._base, (info.x - x) * escala - lado / 2, (info.z - z) * escala - lado / 2, lado, lado);

    if (!vistaElevada && vehiculosTrafico) {
      ctx.fillStyle = 'rgba(255, 240, 250, 0.7)';
      for (const v of vehiculosTrafico) {
        const px = (v.x - x) * escala, py = (v.z - z) * escala;
        if (px * px + py * py < c * c) ctx.fillRect(px - 1.3, py - 1.3, 2.6, 2.6);
      }
    }
    const marca = (mx, mz, color, tam) => {
      let px = (mx - x) * escala, py = (mz - z) * escala;
      const dist = Math.hypot(px, py);
      const lim = c - tam - 2;
      if (dist > lim) {
        px *= lim / dist;
        py *= lim / dist;
      }
      ctx.fillStyle = color;
      ctx.strokeStyle = '#140c24';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(px, py, tam, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    };
    for (const p of this.puntos) marca(p.x, p.z, '#ffd166', w > 130 ? 4 : 3);
    if (autoEstacionado) marca(autoEstacionado.x, autoEstacionado.z, '#3fe0d0', w > 130 ? 4 : 3);
    ctx.restore();

    // Cono de visión
    const grad = ctx.createRadialGradient(c, c, 0, c, c, c * 0.45);
    grad.addColorStop(0, 'rgba(255, 92, 138, 0.45)');
    grad.addColorStop(1, 'rgba(255, 92, 138, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(c, c);
    ctx.arc(c, c, c * 0.45, -Math.PI / 2 - 0.5, -Math.PI / 2 + 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Flecha del jugador
    const f = w > 130 ? 1 : 0.75;
    ctx.save();
    ctx.translate(c, c);
    ctx.scale(f, f);
    ctx.fillStyle = '#fff4ec';
    ctx.strokeStyle = '#140c24';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.lineTo(6, 6);
    ctx.lineTo(0, 3);
    ctx.lineTo(-6, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Norte sobre el borde
    const rn = c - 9;
    const nx = c + Math.sin(-anguloMiradaRad) * rn;
    const ny = c - Math.cos(-anguloMiradaRad) * rn;
    ctx.fillStyle = '#140c24';
    ctx.beginPath();
    ctx.arc(nx, ny, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.font = '800 10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('N', nx, ny + 0.5);
  }
}
