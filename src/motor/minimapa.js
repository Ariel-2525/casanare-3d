export class Minimapa2D {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.datos = null;
    this._ultimoDibujo = 0;
  }

  cargarDatos(datosMinimapa) {
    this.datos = datosMinimapa;
  }

  dibujar(x, z, anguloMiradaRad, vistaElevada = false, vehiculosTrafico = null) {
    const ahora = performance.now();
    if (ahora - this._ultimoDibujo < 45) return;
    this._ultimoDibujo = ahora;

    const canvas = this.canvas;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(120, Math.round(rect.width || 168));
    const h = Math.max(120, Math.round(rect.height || 168));
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }

    const ctx = this.ctx;
    ctx.save();
    ctx.scale(dpr, dpr);

    // Fondo cartográfico verde noche
    ctx.fillStyle = '#10221a';
    ctx.fillRect(0, 0, w, h);

    const radioMetros = vistaElevada ? 920 : 340;
    const escala = (Math.min(w, h) * 0.5) / radioMetros;
    const cx = w * 0.5;
    const cy = h * 0.5;

    const sx = (wx) => cx + (wx - x) * escala;
    const sy = (wz) => cy + (wz - z) * escala;

    if (this.datos) {
      const [minX, maxX, minZ, maxZ] = this.datos.limites || [-2000, 2000, -2000, 2000];
      ctx.fillStyle = '#173025';
      ctx.fillRect(
        sx(minX),
        sy(minZ),
        (maxX - minX) * escala,
        (maxZ - minZ) * escala
      );

      // Agua
      ctx.fillStyle = 'rgba(72, 168, 196, 0.72)';
      for (const an of this.datos.w || []) {
        this._trazarPoligono(ctx, an, sx, sy);
        ctx.fill();
      }

      // Manzanas urbanas con contorno sutil tipo plano cartográfico
      ctx.fillStyle = 'rgba(226, 214, 188, 0.24)';
      ctx.strokeStyle = 'rgba(244, 232, 204, 0.16)';
      ctx.lineWidth = 0.7;
      for (const an of this.datos.m || []) {
        const p0 = an[0];
        if (Math.abs(p0[0] - x) > radioMetros * 1.45 || Math.abs(p0[1] - z) > radioMetros * 1.45) {
          continue;
        }
        this._trazarPoligono(ctx, an, sx, sy);
        ctx.fill();
        if (!vistaElevada) ctx.stroke();
      }

      // Parques y plazas
      for (const [tipo, an] of this.datos.a || []) {
        ctx.fillStyle = tipo === 'p' ? 'rgba(92, 164, 78, 0.65)' : 'rgba(228, 208, 168, 0.45)';
        this._trazarPoligono(ctx, an, sx, sy);
        ctx.fill();
      }

      // Red vial jerarquizada con bordes suaves
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (const [tipo, pts] of this.datos.v || []) {
        if (!pts || pts.length < 2) continue;
        const p0 = pts[0];
        if (Math.abs(p0[0] - x) > radioMetros * 2.2 || Math.abs(p0[1] - z) > radioMetros * 2.2) {
          continue;
        }
        if (tipo === 'p') {
          ctx.strokeStyle = '#edb948';
          ctx.lineWidth = vistaElevada ? 2.0 : 2.8;
        } else if (tipo === 's') {
          ctx.strokeStyle = '#e0cca0';
          ctx.lineWidth = vistaElevada ? 1.5 : 2.1;
        } else {
          ctx.strokeStyle = 'rgba(244, 236, 218, 0.52)';
          ctx.lineWidth = vistaElevada ? 0.9 : 1.3;
        }
        ctx.beginPath();
        ctx.moveTo(sx(pts[0][0]), sy(pts[0][1]));
        for (let i = 1; i < pts.length; i++) {
          ctx.lineTo(sx(pts[i][0]), sy(pts[i][1]));
        }
        ctx.stroke();
      }
    }

    // Puntos discretos del tráfico activo cercano en modo explorador
    if (!vistaElevada && vehiculosTrafico && vehiculosTrafico.length > 0) {
      ctx.fillStyle = 'rgba(250, 244, 224, 0.72)';
      for (let i = 0; i < vehiculosTrafico.length; i++) {
        const v = vehiculosTrafico[i];
        const px = sx(v.x);
        const py = sy(v.z);
        if (px < 4 || px > w - 4 || py < 4 || py > h - 4) continue;
        ctx.fillRect(px - 1.2, py - 1.2, 2.4, 2.4);
      }
    }

    // Cono de visión y marcador del jugador
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(anguloMiradaRad);
    ctx.fillStyle = 'rgba(244, 196, 78, 0.28)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 24, -Math.PI * 0.5 - 0.44, -Math.PI * 0.5 + 0.44);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#f4c44e';
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.lineTo(5, 5);
    ctx.lineTo(0, 2.5);
    ctx.lineTo(-5, 5);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#0e221a';
    ctx.lineWidth = 1.3;
    ctx.stroke();
    ctx.restore();

    // Brújula Norte
    ctx.fillStyle = 'rgba(14, 34, 26, 0.86)';
    ctx.beginPath();
    ctx.arc(w - 16, 16, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f4c44e';
    ctx.font = '700 10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('N', w - 16, 16.5);

    ctx.restore();
  }

  _trazarPoligono(ctx, an, sx, sy) {
    ctx.beginPath();
    ctx.moveTo(sx(an[0][0]), sy(an[0][1]));
    for (let i = 1; i < an.length; i++) {
      ctx.lineTo(sx(an[i][0]), sy(an[i][1]));
    }
    ctx.closePath();
  }
}
