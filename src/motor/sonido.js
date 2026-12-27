/**
 * Motor de audio procedural Web Audio API para Casanare 3D (cero archivos externos).
 * Genera sonidos de motor en tiempo real según velocidad y aceleración, arranque,
 * apertura/cierre de puertas, pasos de caminata/carrera, freno y bocinas/timbres.
 */
export class SistemaSonido {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.habilitado = true;
    this._desbloqueado = false;

    // Nodos continuos del motor
    this._oscA = null;
    this._oscB = null;
    this._filtroMotor = null;
    this._gananciaMotor = null;
    this._bufferRuido = null;

    // Control de ritmo de pasos y cooldown de bocina/freno
    this._acumPaso = 0;
    this._ultimoFreno = 0;
    this._ultimaBocinaTrafico = 0;
  }

  desbloquear() {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      try {
        this.ctx = new AudioCtx();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.habilitado ? 0.42 : 0.0;
        this.master.connect(this.ctx.destination);
        this._crearBufferRuido();
        this._iniciarMotorContinuo();
      } catch {
        this.ctx = null;
        return;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    this._desbloqueado = Boolean(this.ctx);
  }

  establecerHabilitado(activo) {
    this.habilitado = Boolean(activo);
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.habilitado ? 0.42 : 0.0, this.ctx.currentTime, 0.04);
    }
  }

  alternar() {
    this.desbloquear();
    this.establecerHabilitado(!this.habilitado);
    return this.habilitado;
  }

  _crearBufferRuido() {
    if (!this.ctx) return;
    const len = this.ctx.sampleRate * 1.0;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this._bufferRuido = buf;
  }

  _iniciarMotorContinuo() {
    if (!this.ctx || !this.master) return;
    const oscA = this.ctx.createOscillator();
    const oscB = this.ctx.createOscillator();
    const filtro = this.ctx.createBiquadFilter();
    const ganancia = this.ctx.createGain();

    oscA.type = 'sawtooth';
    oscB.type = 'triangle';
    oscA.frequency.value = 54;
    oscB.frequency.value = 108;

    filtro.type = 'lowpass';
    filtro.frequency.value = 220;
    filtro.Q.value = 2.4;

    ganancia.gain.value = 0.0;

    oscA.connect(filtro);
    oscB.connect(filtro);
    filtro.connect(ganancia);
    ganancia.connect(this.master);

    oscA.start();
    oscB.start();

    this._oscA = oscA;
    this._oscB = oscB;
    this._filtroMotor = filtro;
    this._gananciaMotor = ganancia;
  }

  /**
   * Actualiza en tiempo real el tono, armónicos y volumen del motor según velocidad y acelerador.
   */
  actualizarMotor(activo, velocidad, acelerando, perfil = 'auto') {
    if (!this.ctx || !this._gananciaMotor || !this.habilitado) return;
    const ahora = this.ctx.currentTime;

    if (!activo) {
      this._gananciaMotor.gain.setTargetAtTime(0.0, ahora, 0.08);
      return;
    }

    const vAbs = Math.abs(velocidad);
    const maxV = perfil === 'avioneta' ? 36 : perfil === 'deportivo' ? 25 : 20;
    const norm = Math.min(1.25, vAbs / Math.max(1, maxV));

    // Simulación de cambios de marcha (1ª a 5ª) para que el motor suba y baje de RPM de forma realista
    const marchaFrac = perfil === 'avioneta' ? norm : (norm * 4.2) % 1.0;
    const rpm = Math.min(1.3, 0.22 + norm * 0.55 + marchaFrac * 0.36 + (acelerando ? 0.16 : 0));

    let baseHz = 52;
    let rangoHz = 115;
    let volBase = 0.22;
    if (perfil === 'camioneta' || perfil === 'furgon') {
      baseHz = 40;
      rangoHz = 82;
      volBase = 0.25;
    } else if (perfil === 'deportivo') {
      baseHz = 62;
      rangoHz = 155;
      volBase = 0.24;
    } else if (perfil === 'moto') {
      baseHz = 84;
      rangoHz = 185;
      volBase = 0.20;
    } else if (perfil === 'avioneta') {
      baseHz = 76;
      rangoHz = 95;
      volBase = 0.18;
    }

    const freqA = baseHz + rpm * rangoHz;
    const freqB = freqA * (perfil === 'moto' ? 1.5 : 2.02);
    const corte = 180 + rpm * 680 + (acelerando ? 260 : 0);
    const vol = volBase * (0.52 + rpm * 0.42 + (acelerando ? 0.18 : 0));

    this._oscA.frequency.setTargetAtTime(freqA, ahora, 0.06);
    this._oscB.frequency.setTargetAtTime(freqB, ahora, 0.06);
    this._filtroMotor.frequency.setTargetAtTime(corte, ahora, 0.07);
    this._gananciaMotor.gain.setTargetAtTime(vol, ahora, 0.08);
  }

  /**
   * Reproduce pasos rítmicos realistas al caminar o correr a pie.
   */
  actualizarPasos(dt, velocidad, corriendo = false) {
    if (!this.ctx || !this.habilitado || !this._bufferRuido) return;
    const vAbs = Math.abs(velocidad);
    if (vAbs < 0.6) {
      this._acumPaso = 0.22;
      return;
    }
    const intervalo = corriendo ? 0.28 : 0.44;
    this._acumPaso += dt;
    if (this._acumPaso >= intervalo) {
      this._acumPaso -= intervalo;
      this._tocarPaso(corriendo);
    }
  }

  _tocarPaso(corriendo) {
    if (!this.ctx || !this.master || !this._bufferRuido) return;
    const ahora = this.ctx.currentTime;

    const src = this.ctx.createBufferSource();
    src.buffer = this._bufferRuido;
    const filtro = this.ctx.createBiquadFilter();
    filtro.type = 'bandpass';
    filtro.frequency.value = corriendo ? 520 : 380;
    filtro.Q.value = 1.6;

    const gain = this.ctx.createGain();
    const vol = corriendo ? 0.22 : 0.12;
    gain.gain.setValueAtTime(0.001, ahora);
    gain.gain.exponentialRampToValueAtTime(vol, ahora + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, ahora + 0.095);

    src.connect(filtro);
    filtro.connect(gain);
    gain.connect(this.master);
    src.start(ahora);
    src.stop(ahora + 0.11);

    // Golpe grave suave de talón
    const osc = this.ctx.createOscillator();
    const gOsc = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(corriendo ? 125 : 95, ahora);
    osc.frequency.exponentialRampToValueAtTime(42, ahora + 0.07);
    gOsc.gain.setValueAtTime(corriendo ? 0.18 : 0.09, ahora);
    gOsc.gain.exponentialRampToValueAtTime(0.001, ahora + 0.08);
    osc.connect(gOsc);
    gOsc.connect(this.master);
    osc.start(ahora);
    osc.stop(ahora + 0.085);
  }

  /**
   * Sonido de apertura (clic metálico) o cierre (golpe grave sólido) de puerta de vehículo.
   */
  reproducirPuerta(abrir = true) {
    this.desbloquear();
    if (!this.ctx || !this.master || !this.habilitado) return;
    const ahora = this.ctx.currentTime;

    if (abrir) {
      // Clic de manija + pestillo metálico
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(840, ahora);
      osc.frequency.exponentialRampToValueAtTime(260, ahora + 0.07);
      gain.gain.setValueAtTime(0.24, ahora);
      gain.gain.exponentialRampToValueAtTime(0.001, ahora + 0.085);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(ahora);
      osc.stop(ahora + 0.09);
    } else {
      // Cierre sólido de puerta de carro
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(145, ahora);
      osc.frequency.exponentialRampToValueAtTime(44, ahora + 0.14);
      gain.gain.setValueAtTime(0.45, ahora);
      gain.gain.exponentialRampToValueAtTime(0.001, ahora + 0.17);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(ahora);
      osc.stop(ahora + 0.18);

      if (this._bufferRuido) {
        const src = this.ctx.createBufferSource();
        src.buffer = this._bufferRuido;
        const filt = this.ctx.createBiquadFilter();
        filt.type = 'lowpass';
        filt.frequency.value = 620;
        const gn = this.ctx.createGain();
        gn.gain.setValueAtTime(0.24, ahora);
        gn.gain.exponentialRampToValueAtTime(0.001, ahora + 0.11);
        src.connect(filt);
        filt.connect(gn);
        gn.connect(this.master);
        src.start(ahora);
        src.stop(ahora + 0.12);
      }
    }
  }

  /**
   * Arranque de ignición al encender un vehículo.
   */
  reproducirArranque() {
    this.desbloquear();
    if (!this.ctx || !this.master || !this.habilitado) return;
    const ahora = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const filt = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(58, ahora);
    osc.frequency.linearRampToValueAtTime(92, ahora + 0.12);
    osc.frequency.linearRampToValueAtTime(68, ahora + 0.22);
    osc.frequency.linearRampToValueAtTime(132, ahora + 0.34);
    osc.frequency.exponentialRampToValueAtTime(66, ahora + 0.52);

    filt.type = 'lowpass';
    filt.frequency.value = 460;

    gain.gain.setValueAtTime(0.001, ahora);
    gain.gain.linearRampToValueAtTime(0.28, ahora + 0.05);
    gain.gain.setValueAtTime(0.26, ahora + 0.35);
    gain.gain.exponentialRampToValueAtTime(0.001, ahora + 0.55);

    osc.connect(filt);
    filt.connect(gain);
    gain.connect(this.master);
    osc.start(ahora);
    osc.stop(ahora + 0.58);
  }

  /**
   * Bocina/claxon realista (doble tono automotriz, camión, moto o timbre de bicicleta).
   */
  reproducirBocina(perfil = 'auto', duracion = 0.28, volumen = 1.0) {
    this.desbloquear();
    if (!this.ctx || !this.master || !this.habilitado) return;
    const ahora = this.ctx.currentTime;

    if (perfil === 'bicicleta') {
      // Timbre metálico brillante de bicicleta
      for (const [f, amp] of [[1960, 0.22], [2620, 0.14]]) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = f;
        g.gain.setValueAtTime(amp * volumen, ahora);
        g.gain.exponentialRampToValueAtTime(0.001, ahora + 0.38);
        osc.connect(g);
        g.connect(this.master);
        osc.start(ahora);
        osc.stop(ahora + 0.40);
      }
      return;
    }

    const pares =
      perfil === 'camioneta' || perfil === 'furgon'
        ? [265, 332]
        : perfil === 'moto'
          ? [520, 650]
          : [410, 516];

    const filt = this.ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.value = perfil === 'furgon' ? 680 : 1050;
    filt.Q.value = 1.2;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, ahora);
    gain.gain.linearRampToValueAtTime(0.26 * volumen, ahora + 0.02);
    gain.gain.setValueAtTime(0.24 * volumen, ahora + duracion);
    gain.gain.exponentialRampToValueAtTime(0.001, ahora + duracion + 0.06);

    filt.connect(gain);
    gain.connect(this.master);

    for (const freq of pares) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = freq;
      osc.connect(filt);
      osc.start(ahora);
      osc.stop(ahora + duracion + 0.08);
    }
  }

  reproducirBocinaTrafico() {
    const t = performance.now();
    if (t - this._ultimaBocinaTrafico < 4200) return;
    this._ultimaBocinaTrafico = t;
    this.reproducirBocina('auto', 0.16, 0.45);
  }

  reproducirFreno() {
    if (!this.ctx || !this.master || !this.habilitado || !this._bufferRuido) return;
    const t = performance.now();
    if (t - this._ultimoFreno < 900) return;
    this._ultimoFreno = t;
    const ahora = this.ctx.currentTime;

    const src = this.ctx.createBufferSource();
    src.buffer = this._bufferRuido;
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.value = 1480;
    filt.Q.value = 6.5;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, ahora);
    gain.gain.linearRampToValueAtTime(0.11, ahora + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, ahora + 0.22);

    src.connect(filt);
    filt.connect(gain);
    gain.connect(this.master);
    src.start(ahora);
    src.stop(ahora + 0.24);
  }

  disponer() {
    try {
      if (this._oscA) this._oscA.stop();
      if (this._oscB) this._oscB.stop();
      if (this.ctx) this.ctx.close();
    } catch {
      // Ignorar si ya estaba cerrado
    }
    this.ctx = null;
  }
}
