export class ControladorEntrada {
  constructor(opciones) {
    this.obtenerCanvas = opciones.obtenerCanvas;
    this.obtenerModo = opciones.obtenerModo;
    this.obtenerVehiculo = opciones.obtenerVehiculo || (() => 'a_pie');
    this.estaModalAbierto = opciones.estaModalAbierto;
    this.onMirarArrastre = opciones.onMirarArrastre;
    this.onZoomExplorador = opciones.onZoomExplorador;
    this.onCambiarCamara = opciones.onCambiarCamara;
    this.onAccionVehiculo = opciones.onAccionVehiculo;
    this.onBocina = opciones.onBocina;
    this.onToqueAereo = opciones.onToqueAereo;
    this.onDobleToqueAereo = opciones.onDobleToqueAereo;
    this.onAtajoCiudad = opciones.onAtajoCiudad;
    this.onAlternarModo = opciones.onAlternarModo;
    this.onEscape = opciones.onEscape;

    this.habilitado = true;
    this.teclas = new Set();
    this.joyX = 0; // -1 izquierda, +1 derecha
    this.joyY = 0; // -1 arriba (adelante), +1 abajo (atrás)
    this.botonSubir = false;
    this.botonBajar = false;
    this.correrTactil = false;
    this.pedalAcelerar = false;
    this.pedalFreno = false;
    this.timonValor = 0; // -1 izquierda, +1 derecha
    this._timonPointerId = null;
    this._timonCentroX = 0;
    this._timonRadio = 48;

    this._punterosActivos = new Map();
    this._gestoAereo = null;
    this._ultimoToque = null;
    this._ultimoDoble = 0;
    this._timerToque = null;
    this._arrastreMirar = null;
    this._canvasActual = null;
    this._joyPointerId = null;
    this._joyCentro = { x: 0, y: 0, radio: 42 };

    this._onKeyDown = this._manejarKeyDown.bind(this);
    this._onKeyUp = this._manejarKeyUp.bind(this);
    this._onBlur = this._manejarBlur.bind(this);
    this._onPointerDown = this._manejarPointerDown.bind(this);
    this._onPointerMove = this._manejarPointerMove.bind(this);
    this._onPointerUp = this._manejarPointerUp.bind(this);
    this._onDblClick = this._manejarDblClick.bind(this);
    this._onWheel = this._manejarWheel.bind(this);
    this._onContextMenu = (e) => e.preventDefault();

    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('blur', this._onBlur);
    window.addEventListener('pointerup', this._onPointerUp);
    window.addEventListener('pointercancel', this._onPointerUp);
    document.addEventListener('visibilitychange', this._onBlur);

    this.vincularCanvas(this.obtenerCanvas());
  }

  vincularCanvas(canvas) {
    if (this._canvasActual) {
      this._canvasActual.removeEventListener('pointerdown', this._onPointerDown);
      this._canvasActual.removeEventListener('pointermove', this._onPointerMove);
      this._canvasActual.removeEventListener('dblclick', this._onDblClick);
      this._canvasActual.removeEventListener('wheel', this._onWheel);
      this._canvasActual.removeEventListener('contextmenu', this._onContextMenu);
    }
    this._canvasActual = canvas;
    this._punterosActivos.clear();
    this._gestoAereo = null;
    this._arrastreMirar = null;
    if (canvas) {
      canvas.addEventListener('pointerdown', this._onPointerDown);
      canvas.addEventListener('pointermove', this._onPointerMove);
      canvas.addEventListener('dblclick', this._onDblClick);
      canvas.addEventListener('wheel', this._onWheel, { passive: false });
      canvas.addEventListener('contextmenu', this._onContextMenu);
    }
  }

  vincularJoystick(baseEl, perillaEl) {
    if (!baseEl || !perillaEl) return;

    const actualizarPerilla = (dx, dy, radio) => {
      const dist = Math.hypot(dx, dy);
      const cl = dist > radio ? radio / dist : 1;
      const cx = dx * cl;
      const cy = dy * cl;
      this.joyX = cx / radio;
      this.joyY = cy / radio;
      perillaEl.style.transform = `translate(${cx.toFixed(1)}px, ${cy.toFixed(1)}px)`;
    };

    const soltar = () => {
      this._joyPointerId = null;
      this.joyX = 0;
      this.joyY = 0;
      perillaEl.style.transform = 'translate(0px, 0px)';
      baseEl.classList.remove('activo');
    };

    baseEl.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      e.preventDefault();
      if (this._joyPointerId !== null) return;
      this._joyPointerId = e.pointerId;
      baseEl.setPointerCapture(e.pointerId);
      const r = baseEl.getBoundingClientRect();
      this._joyCentro = {
        x: r.left + r.width * 0.5,
        y: r.top + r.height * 0.5,
        radio: Math.max(28, r.width * 0.36),
      };
      baseEl.classList.add('activo');
      actualizarPerilla(
        e.clientX - this._joyCentro.x,
        e.clientY - this._joyCentro.y,
        this._joyCentro.radio
      );
    });

    baseEl.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this._joyPointerId) return;
      e.stopPropagation();
      e.preventDefault();
      actualizarPerilla(
        e.clientX - this._joyCentro.x,
        e.clientY - this._joyCentro.y,
        this._joyCentro.radio
      );
    });

    baseEl.addEventListener('pointerup', (e) => {
      if (e.pointerId !== this._joyPointerId) return;
      e.stopPropagation();
      soltar();
    });

    baseEl.addEventListener('pointercancel', (e) => {
      if (e.pointerId !== this._joyPointerId) return;
      soltar();
    });
    baseEl.addEventListener('lostpointercapture', (e) => {
      if (e.pointerId === this._joyPointerId) soltar();
    });
    this._soltarJoystick = soltar;
  }

  vincularBotonesAltura(btnSubir, btnBajar) {
    const enlazar = (el, setter) => {
      if (!el) return;
      const activar = (e) => {
        e.stopPropagation();
        e.preventDefault();
        setter(true);
        el.classList.add('activo');
      };
      const desactivar = (e) => {
        if (e) e.stopPropagation();
        setter(false);
        el.classList.remove('activo');
      };
      el.addEventListener('pointerdown', activar);
      el.addEventListener('pointerup', desactivar);
      el.addEventListener('pointercancel', desactivar);
      el.addEventListener('pointerleave', desactivar);
    };
    enlazar(btnSubir, (v) => {
      this.botonSubir = v;
    });
    enlazar(btnBajar, (v) => {
      this.botonBajar = v;
    });
  }

  vincularControlesConduccion({ btnAcelerar, btnFreno, timonEl, btnBocina, btnSalir }) {
    const enlazarPedal = (el, setter) => {
      if (!el) return;
      const activar = (e) => {
        e.stopPropagation();
        e.preventDefault();
        setter(true);
        el.classList.add('activo');
      };
      const desactivar = (e) => {
        if (e) e.stopPropagation();
        setter(false);
        el.classList.remove('activo');
      };
      el.addEventListener('pointerdown', activar);
      el.addEventListener('pointerup', desactivar);
      el.addEventListener('pointercancel', desactivar);
      el.addEventListener('pointerleave', desactivar);
    };

    enlazarPedal(btnAcelerar, (v) => {
      this.pedalAcelerar = v;
    });
    enlazarPedal(btnFreno, (v) => {
      this.pedalFreno = v;
    });

    if (timonEl) {
      const actualizarTimon = (clientX) => {
        const crudo = Math.max(-1, Math.min(1, (clientX - this._timonCentroX) / this._timonRadio));
        const abs = Math.abs(crudo);
        if (abs < 0.08) {
          this.timonValor = 0;
        } else {
          const norm = (abs - 0.08) / 0.92;
          this.timonValor = Math.sign(crudo) * Math.pow(norm, 1.12);
        }
      };
      const soltarTimon = () => {
        this._timonPointerId = null;
        this.timonValor = 0;
        timonEl.classList.remove('activo');
      };
      timonEl.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        e.preventDefault();
        if (this._timonPointerId !== null) return;
        this._timonPointerId = e.pointerId;
        try {
          timonEl.setPointerCapture(e.pointerId);
        } catch {
          // Ignorar si el navegador no soporta capture
        }
        const r = timonEl.getBoundingClientRect();
        this._timonCentroX = r.left + r.width * 0.5;
        this._timonRadio = Math.max(46, r.width * 0.58);
        timonEl.classList.add('activo');
        actualizarTimon(e.clientX);
      });
      timonEl.addEventListener('pointermove', (e) => {
        if (e.pointerId !== this._timonPointerId) return;
        e.stopPropagation();
        e.preventDefault();
        actualizarTimon(e.clientX);
      });
      timonEl.addEventListener('pointerup', (e) => {
        if (e.pointerId !== this._timonPointerId) return;
        e.stopPropagation();
        soltarTimon();
      });
      timonEl.addEventListener('pointercancel', (e) => {
        if (e.pointerId !== this._timonPointerId) return;
        soltarTimon();
      });
    }

    if (btnBocina) {
      btnBocina.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        e.preventDefault();
        btnBocina.classList.add('activo');
        if (this.onBocina) this.onBocina();
      });
      const soltarBocina = (e) => {
        if (e) e.stopPropagation();
        btnBocina.classList.remove('activo');
      };
      btnBocina.addEventListener('pointerup', soltarBocina);
      btnBocina.addEventListener('pointercancel', soltarBocina);
      btnBocina.addEventListener('pointerleave', soltarBocina);
    }

    if (btnSalir) {
      btnSalir.addEventListener('click', (e) => {
        e.stopPropagation();
        if (this.onAccionVehiculo) this.onAccionVehiculo();
      });
    }
  }

  establecerHabilitado(activo) {
    this.habilitado = Boolean(activo);
    this._manejarBlur();
  }

  _manejarKeyDown(e) {
    if (!this.habilitado) return;
    if (e.target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) {
      return;
    }
    const code = e.code;
    const repetida = e.repeat;
    if (!e.ctrlKey && !e.metaKey && !e.altKey) this.teclas.add(code);

    if (code === 'Escape') {
      if (this.onEscape) this.onEscape();
      return;
    }
    if (this.estaModalAbierto && this.estaModalAbierto()) {
      this.teclas.delete(code);
      return;
    }
    if (!e.ctrlKey && !e.metaKey && !e.altKey && !repetida) {
      if (code === 'Digit1' || code === 'Numpad1') {
        if (this.onAtajoCiudad) this.onAtajoCiudad('1');
      } else if (code === 'Digit2' || code === 'Numpad2') {
        if (this.onAtajoCiudad) this.onAtajoCiudad('2');
      } else if (code === 'Digit3' || code === 'Numpad3') {
        if (this.onAtajoCiudad) this.onAtajoCiudad('3');
      } else if (code === 'KeyM') {
        if (this.onAlternarModo) this.onAlternarModo();
      } else if (code === 'KeyC') {
        if (this.obtenerModo() === 'explorador' && this.onCambiarCamara) {
          this.onCambiarCamara();
        }
      } else if (code === 'KeyE' || (code === 'KeyF' && this.obtenerVehiculo() !== 'avioneta')) {
        if (this.obtenerModo() === 'explorador' && this.onAccionVehiculo) {
          this.onAccionVehiculo();
        }
      } else if (code === 'KeyH') {
        if (this.obtenerModo() === 'explorador' && this.onBocina) {
          this.onBocina();
        }
      }
    }

    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
      if (this.obtenerModo() !== 'portada') {
        e.preventDefault();
        if (e.target?.tagName === 'BUTTON') e.target.blur();
      }
    }
  }

  _manejarWheel(e) {
    if (!this.habilitado) return;
    if (e.target !== this._canvasActual) return;
    if (this.obtenerModo() !== 'explorador') return;
    if (this.estaModalAbierto && this.estaModalAbierto()) return;
    e.preventDefault();
    if (this.onZoomExplorador) {
      this.onZoomExplorador(e.deltaY);
    }
  }

  _manejarKeyUp(e) {
    this.teclas.delete(e.code);
  }

  _manejarBlur() {
    this.teclas.clear();
    this.joyX = 0;
    this.joyY = 0;
    this.botonSubir = false;
    this.botonBajar = false;
    this.pedalAcelerar = false;
    this.pedalFreno = false;
    this.timonValor = 0;
    this._timonPointerId = null;
    this._joyPointerId = null;
    if (this._soltarJoystick) this._soltarJoystick();
    this._arrastreMirar = null;
    this._gestoAereo = null;
    this._punterosActivos.clear();
  }

  _manejarDblClick(e) {
    if (!this.habilitado) return;
    if (e.target !== this._canvasActual) return;
    if (this.obtenerModo() !== 'aereo') return;
    const ahora = performance.now();
    if (ahora - this._ultimoDoble < 450) return;
    if (this._timerToque) {
      clearTimeout(this._timerToque);
      this._timerToque = null;
    }
    this._ultimoToque = null;
    this._ultimoDoble = ahora;
    if (this.onDobleToqueAereo) {
      this.onDobleToqueAereo(e.clientX, e.clientY);
    }
  }

  _manejarPointerDown(e) {
    if (!this.habilitado) return;
    if (e.target !== this._canvasActual) return;
    if (this.estaModalAbierto && this.estaModalAbierto()) return;

    const modo = this.obtenerModo();
    this._punterosActivos.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (modo === 'aereo') {
      if (this._punterosActivos.size > 1) {
        if (this._gestoAereo) this._gestoAereo.multi = true;
        if (this._timerToque) {
          clearTimeout(this._timerToque);
          this._timerToque = null;
        }
        return;
      }
      if (e.pointerType === 'mouse' && e.button !== 0) {
        return;
      }

      // Si llega un segundo toque rápido cerca del primero, cancelar de inmediato la inspección simple
      const ahora = performance.now();
      const esSegundoToque =
        this._ultimoToque &&
        ahora - this._ultimoToque.tiempo < 480 &&
        Math.hypot(e.clientX - this._ultimoToque.x, e.clientY - this._ultimoToque.y) < 42;
      if (esSegundoToque && this._timerToque) {
        clearTimeout(this._timerToque);
        this._timerToque = null;
      }

      this._gestoAereo = {
        id: e.pointerId,
        tipo: e.pointerType,
        inicioX: e.clientX,
        inicioY: e.clientY,
        maxDist: 0,
        multi: false,
        esSegundoToque: Boolean(esSegundoToque),
      };
      return;
    }

    if (modo === 'explorador') {
      if (e.pointerType === 'mouse' && e.button !== 0 && e.button !== 2) return;
      if (this._arrastreMirar === null) {
        this._arrastreMirar = {
          id: e.pointerId,
          ultimoX: e.clientX,
          ultimoY: e.clientY,
        };
        try {
          this._canvasActual.setPointerCapture(e.pointerId);
        } catch {
          // El evento global de soltar cubre este caso
        }
      }
    }
  }

  _manejarPointerMove(e) {
    if (this._punterosActivos.has(e.pointerId)) {
      this._punterosActivos.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }

    const modo = this.obtenerModo();
    if (modo === 'aereo' && this._gestoAereo && this._gestoAereo.id === e.pointerId) {
      const d = Math.hypot(
        e.clientX - this._gestoAereo.inicioX,
        e.clientY - this._gestoAereo.inicioY
      );
      if (d > this._gestoAereo.maxDist) {
        this._gestoAereo.maxDist = d;
      }
      return;
    }

    if (modo === 'explorador' && this._arrastreMirar && this._arrastreMirar.id === e.pointerId) {
      if (e.pointerType === 'mouse' && e.buttons === 0) {
        this._arrastreMirar = null;
        return;
      }
      const dx = e.clientX - this._arrastreMirar.ultimoX;
      const dy = e.clientY - this._arrastreMirar.ultimoY;
      this._arrastreMirar.ultimoX = e.clientX;
      this._arrastreMirar.ultimoY = e.clientY;
      if (this.onMirarArrastre) {
        this.onMirarArrastre(dx, dy, e.pointerType === 'touch');
      }
    }
  }

  _manejarPointerUp(e) {
    this._punterosActivos.delete(e.pointerId);

    if (this._arrastreMirar && this._arrastreMirar.id === e.pointerId) {
      this._arrastreMirar = null;
    }

    const modo = this.obtenerModo();
    if (modo === 'aereo' && this._gestoAereo && this._gestoAereo.id === e.pointerId) {
      const g = this._gestoAereo;
      this._gestoAereo = null;

      if (e.type === 'pointercancel' || g.multi) return;

      // No se rechaza un toque quieto por duración: si no se arrastró, inspecciona incluso si el hilo va lento
      const umbral = g.tipo === 'touch' ? 18 : 12;
      if (g.maxDist > umbral) return;

      const ahora = performance.now();
      const esDoble =
        g.esSegundoToque ||
        (this._ultimoToque &&
          ahora - this._ultimoToque.tiempo < 480 &&
          Math.hypot(e.clientX - this._ultimoToque.x, e.clientY - this._ultimoToque.y) < 42);

      if (esDoble) {
        if (this._timerToque) {
          clearTimeout(this._timerToque);
          this._timerToque = null;
        }
        this._ultimoToque = null;
        this._ultimoDoble = ahora;
        if (this.onDobleToqueAereo) {
          this.onDobleToqueAereo(e.clientX, e.clientY);
        }
      } else {
        this._ultimoToque = { x: e.clientX, y: e.clientY, tiempo: ahora };
        if (this._timerToque) clearTimeout(this._timerToque);
        const cx = e.clientX;
        const cy = e.clientY;
        this._timerToque = setTimeout(() => {
          this._timerToque = null;
          if (this.obtenerModo() === 'aereo' && this.onToqueAereo) {
            this.onToqueAereo(cx, cy);
          }
        }, 360);
      }
    }
  }

  leerMovimiento() {
    if (this.estaModalAbierto && this.estaModalAbierto()) {
      return { adelante: 0, derecha: 0, correr: false, subir: 0, acelerando: false, frenando: false };
    }
    let adelante = 0;
    let derecha = 0;

    if (this.teclas.has('KeyW') || this.teclas.has('ArrowUp')) adelante += 1;
    if (this.teclas.has('KeyS') || this.teclas.has('ArrowDown')) adelante -= 1;
    if (this.teclas.has('KeyD') || this.teclas.has('ArrowRight')) derecha += 1;
    if (this.teclas.has('KeyA') || this.teclas.has('ArrowLeft')) derecha -= 1;

    // Controles táctiles/en pantalla del tablero de conducción
    if (this.pedalAcelerar) adelante += 1;
    if (this.pedalFreno) adelante -= 1;
    if (Math.abs(this.timonValor) > 0.04) derecha += this.timonValor;

    // Joystick: arriba (joyY < 0) es adelante (+1); derecha (joyX > 0) es derecha (+1)
    if (Math.abs(this.joyY) > 0.08) adelante -= this.joyY;
    if (Math.abs(this.joyX) > 0.08) derecha += this.joyX;

    adelante = Math.max(-1, Math.min(1, adelante));
    derecha = Math.max(-1, Math.min(1, derecha));

    const correr = this.teclas.has('ShiftLeft') || this.teclas.has('ShiftRight') || this.correrTactil;
    const acelerando = adelante > 0.08;
    const frenando =
      this.pedalFreno ||
      this.teclas.has('Space') ||
      adelante < -0.08;

    let subir = 0;
    if (this.teclas.has('KeyR') || this.teclas.has('Space') || this.botonSubir) subir += 1;
    if (
      this.teclas.has('KeyF') ||
      this.teclas.has('KeyQ') ||
      this.botonBajar
    ) {
      subir -= 1;
    }

    return { adelante, derecha, correr, subir, acelerando, frenando };
  }

  disponer() {
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    window.removeEventListener('blur', this._onBlur);
    window.removeEventListener('pointerup', this._onPointerUp);
    window.removeEventListener('pointercancel', this._onPointerUp);
    document.removeEventListener('visibilitychange', this._onBlur);
    this.vincularCanvas(null);
    if (this._timerToque) clearTimeout(this._timerToque);
  }
}
