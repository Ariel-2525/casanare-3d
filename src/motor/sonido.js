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

    // Cadena de motor 4 tiempos realista (subgrave + cuerpo saturado suave + escape de ruido marrón)
    this._oscSub = null;
    this._oscCuerpo = null;
    this._oscArm = null;
    this._oscPulso = null;
    this._escapeSrc = null;
    this._gainSub = null;
    this._gainCuerpo = null;
    this._gainArm = null;
    this._gainEscape = null;
    this._gainPulso = null;
    this._filtroEscape = null;
    this._filtroMotorA = null;
    this._filtroMotorB = null;
    this._gananciaMotor = null;
    this._bufferRuido = null;
    this._bufferMarron = null;

    // Control de ritmo de pasos y cooldown de bocina/freno
    this._acumPaso = 0;
    this._ultimoFreno = 0;
    this._ultimaBocinaTrafico = 0;
  }

  get activo() {
    return this.habilitado;
  }

  establecerActivo(activo) {
    this.establecerHabilitado(activo);
  }

  desbloquear() {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      try {
        this.ctx = new AudioCtx();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.habilitado ? 0.46 : 0.0;
        this.master.connect(this.ctx.destination);
        this._crearBuffersRuido();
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
      this.master.gain.setTargetAtTime(this.habilitado ? 0.46 : 0.0, this.ctx.currentTime, 0.04);
    }
  }

  pausar() {
    if (this.ctx && this.ctx.state === 'running') this.ctx.suspend().catch(() => {});
  }

  reanudar() {
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
  }

  alternar() {
    this.desbloquear();
    this.establecerHabilitado(!this.habilitado);
    return this.habilitado;
  }

  _crearBuffersRuido() {
    if (!this.ctx) return;
    const sr = this.ctx.sampleRate;
    const len = sr * 1.5;

    // Ruido blanco para pasos, frenos y cierre de puerta
    const buf = this.ctx.createBuffer(1, len, sr);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this._bufferRuido = buf;

    // Ruido marrón profundo (-6 dB/oct) para ronquido realista del exosto/escape del motor
    const bufM = this.ctx.createBuffer(1, len, sr);
    const dm = bufM.getChannelData(0);
    let ult = 0;
    for (let i = 0; i < len; i++) {
      const blanco = Math.random() * 2 - 1;
      ult = (ult + 0.035 * blanco) / 1.035;
      dm[i] = Math.max(-1, Math.min(1, ult * 3.8));
    }
    this._bufferMarron = bufM;
  }

  _crearCurvaSaturacionCalida() {
    const n = 512;
    const curva = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = (i * 2) / n - 1;
      // Saturación suave tipo tubo de escape (sin armónicos estridentes de zumbido)
      curva[i] = Math.tanh(x * 1.85);
    }
    return curva;
  }

  _iniciarMotorContinuo() {
    if (!this.ctx || !this.master) return;

    const oscSub = this.ctx.createOscillator();
    const oscCuerpo = this.ctx.createOscillator();
    const oscArm = this.ctx.createOscillator();
    const oscPulso = this.ctx.createOscillator();

    oscSub.type = 'sine';
    oscCuerpo.type = 'triangle';
    oscArm.type = 'sine';
    oscPulso.type = 'sine';

    oscSub.frequency.value = 30;
    oscCuerpo.frequency.value = 60;
    oscArm.frequency.value = 90;
    oscPulso.frequency.value = 14;

    const gainSub = this.ctx.createGain();
    const gainCuerpo = this.ctx.createGain();
    const gainArm = this.ctx.createGain();
    gainSub.gain.value = 0.56;
    gainCuerpo.gain.value = 0.34;
    gainArm.gain.value = 0.09;

    const saturador = this.ctx.createWaveShaper();
    saturador.curve = this._crearCurvaSaturacionCalida();
    saturador.oversample = '2x';

    // Escape grave con modulación rítmica por explosión de cilindros
    const escapeSrc = this.ctx.createBufferSource();
    escapeSrc.buffer = this._bufferMarron;
    escapeSrc.loop = true;

    const filtroEscape = this.ctx.createBiquadFilter();
    filtroEscape.type = 'bandpass';
    filtroEscape.frequency.value = 115;
    filtroEscape.Q.value = 0.9;

    const gainEscape = this.ctx.createGain();
    gainEscape.gain.value = 0.42;

    const gainPulso = this.ctx.createGain();
    gainPulso.gain.value = 0.16;

    // Doble etapa de filtro pasa-bajos (silenciador / mofle): elimina cualquier zumbido agudo tipo abeja
    const filtroA = this.ctx.createBiquadFilter();
    filtroA.type = 'lowpass';
    filtroA.frequency.value = 165;
    filtroA.Q.value = 0.85;

    const filtroB = this.ctx.createBiquadFilter();
    filtroB.type = 'lowpass';
    filtroB.frequency.value = 260;
    filtroB.Q.value = 0.7;

    const ganancia = this.ctx.createGain();
    ganancia.gain.value = 0.0;

    oscSub.connect(gainSub);
    oscCuerpo.connect(saturador);
    saturador.connect(gainCuerpo);
    oscArm.connect(gainArm);

    gainSub.connect(filtroA);
    gainCuerpo.connect(filtroA);
    gainArm.connect(filtroA);

    escapeSrc.connect(filtroEscape);
    filtroEscape.connect(gainEscape);
    oscPulso.connect(gainPulso);
    gainPulso.connect(gainEscape.gain);
    gainEscape.connect(filtroA);

    filtroA.connect(filtroB);
    filtroB.connect(ganancia);
    ganancia.connect(this.master);

    oscSub.start();
    oscCuerpo.start();
    oscArm.start();
    oscPulso.start();
    escapeSrc.start();

    this._oscSub = oscSub;
    this._oscCuerpo = oscCuerpo;
    this._oscArm = oscArm;
    this._oscPulso = oscPulso;
    this._escapeSrc = escapeSrc;
    this._gainSub = gainSub;
    this._gainCuerpo = gainCuerpo;
    this._gainArm = gainArm;
    this._gainEscape = gainEscape;
    this._gainPulso = gainPulso;
    this._filtroEscape = filtroEscape;
    this._filtroMotorA = filtroA;
    this._filtroMotorB = filtroB;
    this._gananciaMotor = ganancia;
  }

  /**
   * Actualiza en tiempo real el tono grave, cuerpo y escape del motor según velocidad y acelerador.
   */
  actualizarMotor(activo, velocidad, acelerando, perfil = 'auto') {
    if (!this.ctx || !this._gananciaMotor || !this.habilitado) return;
    if (!activo && this._motorApagado) return;
    this._motorApagado = !activo;
    const ahora = this.ctx.currentTime;

    if (!activo) {
      this._gananciaMotor.gain.setTargetAtTime(0.0, ahora, 0.09);
      return;
    }

    const vAbs = Math.abs(velocidad);
    const maxV = perfil === 'avioneta' ? 36 : perfil === 'deportivo' ? 25 : 20;
    const norm = Math.min(1.2, vAbs / Math.max(1, maxV));

    // Simulación suave de 5 marchas con rango realista de 4 tiempos (ralentí grave -> aceleración profunda)
    const marchaFrac = perfil === 'avioneta' ? norm : (norm * 4.5) % 1.0;
    const rpm = Math.min(1.18, 0.08 + norm * 0.56 + marchaFrac * 0.34 + (acelerando ? 0.14 : 0));

    let fBase = 29;
    let fRango = 54;
    let corteBase = 135;
    let corteRango = 210;
    let volBase = 0.42;

    if (perfil === 'camioneta' || perfil === 'furgon') {
      fBase = 24;
      fRango = 42;
      corteBase = 115;
      corteRango = 165;
      volBase = 0.46;
    } else if (perfil === 'deportivo') {
      fBase = 34;
      fRango = 68;
      corteBase = 155;
      corteRango = 255;
      volBase = 0.44;
    } else if (perfil === 'moto') {
      fBase = 44;
      fRango = 74;
      corteBase = 175;
      corteRango = 245;
      volBase = 0.34;
    } else if (perfil === 'avioneta') {
      fBase = 46;
      fRango = 44;
      corteBase = 185;
      corteRango = 170;
      volBase = 0.32;
    }

    const f0 = fBase + rpm * fRango;
    const corteA = corteBase + rpm * corteRango + (acelerando ? 75 : 0);
    const corteB = corteA * 1.45;
    const vol = volBase * (0.46 + rpm * 0.44 + (acelerando ? 0.18 : 0));

    this._oscSub.frequency.setTargetAtTime(f0, ahora, 0.07);
    this._oscCuerpo.frequency.setTargetAtTime(f0 * 2.0, ahora, 0.07);
    this._oscArm.frequency.setTargetAtTime(f0 * 3.01, ahora, 0.07);
    this._oscPulso.frequency.setTargetAtTime(Math.max(10, f0 * 0.48), ahora, 0.08);

    this._gainArm.gain.setTargetAtTime(acelerando ? 0.14 : 0.06, ahora, 0.09);
    this._gainEscape.gain.setTargetAtTime(acelerando ? 0.56 : 0.36, ahora, 0.08);
    this._filtroEscape.frequency.setTargetAtTime(92 + rpm * 145 + (acelerando ? 55 : 0), ahora, 0.08);
    this._filtroMotorA.frequency.setTargetAtTime(corteA, ahora, 0.08);
    this._filtroMotorB.frequency.setTargetAtTime(corteB, ahora, 0.08);
    this._gananciaMotor.gain.setTargetAtTime(vol, ahora, 0.09);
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
   * Arranque de ignición realista al encender un vehículo (dos pulsos de arranque + encendido grave).
   */
  reproducirArranque() {
    this.desbloquear();
    if (!this.ctx || !this.master || !this.habilitado) return;
    const ahora = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const oscSub = this.ctx.createOscillator();
    const filt = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    oscSub.type = 'sine';

    osc.frequency.setValueAtTime(42, ahora);
    osc.frequency.linearRampToValueAtTime(56, ahora + 0.11);
    osc.frequency.linearRampToValueAtTime(40, ahora + 0.21);
    osc.frequency.linearRampToValueAtTime(86, ahora + 0.34);
    osc.frequency.exponentialRampToValueAtTime(34, ahora + 0.56);

    oscSub.frequency.setValueAtTime(24, ahora);
    oscSub.frequency.linearRampToValueAtTime(44, ahora + 0.34);
    oscSub.frequency.exponentialRampToValueAtTime(28, ahora + 0.56);

    filt.type = 'lowpass';
    filt.frequency.value = 210;
    filt.Q.value = 1.0;

    gain.gain.setValueAtTime(0.001, ahora);
    gain.gain.linearRampToValueAtTime(0.32, ahora + 0.05);
    gain.gain.setValueAtTime(0.18, ahora + 0.17);
    gain.gain.linearRampToValueAtTime(0.36, ahora + 0.32);
    gain.gain.exponentialRampToValueAtTime(0.001, ahora + 0.60);

    osc.connect(filt);
    oscSub.connect(filt);
    filt.connect(gain);
    gain.connect(this.master);
    osc.start(ahora);
    oscSub.start(ahora);
    osc.stop(ahora + 0.62);
    oscSub.stop(ahora + 0.62);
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
      if (this._oscSub) this._oscSub.stop();
      if (this._oscCuerpo) this._oscCuerpo.stop();
      if (this._oscArm) this._oscArm.stop();
      if (this._oscPulso) this._oscPulso.stop();
      if (this._escapeSrc) this._escapeSrc.stop();
      if (this.ctx) this.ctx.close();
    } catch {
      // Ignorar si ya estaba cerrado
    }
    this.ctx = null;
  }
}
