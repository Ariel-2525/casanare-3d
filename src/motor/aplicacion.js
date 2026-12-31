import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import gsap from 'gsap';
import {
  calidadInicial,
  calidadPreferida,
  esDispositivoMovil,
  escalaTexturas,
  guardarCalidad,
  normalizarCalidadSelector,
  obtenerCalidad,
  resolverCalidad,
  obtenerNiebla,
} from './calidad.js';
import { cargarIndice, cargarManifest, cargarMinimapa, conLimite, conReintento } from './carga.js';
import { PantallaCarga } from './pantallaCarga.js';
import { cargarVehiculoGLB } from './modelos3d.js';
import { GestorPostprocesado, configurarRimAmbiente } from './efectos.js';
import { ControladorEntrada } from './entrada.js';
import {
  AMBIENTES,
  crearCieloLlanero,
  escaparHtml,
  generarEntornoPMREM,
  nombreFuenteLegible,
} from './estilo.js';
import { SistemaFauna } from './fauna.js';
import { Minimapa2D } from './minimapa.js';
import { CAJA_FLOTA, Colisiones, RADIO_AVATAR, formaVehiculoJugador } from './colisiones.js';
import { Mundo3D } from './mundo.js';
import { SistemaPeatones } from './peatones.js';
import { crearGestorPersonajes, crearNpcExpulsado } from './personajes.js';
import { formatearLatLon } from './proyeccion.js';
import { MonitorRendimiento, detectarCapacidadesGPU } from './rendimiento.js';
import { SistemaSonido } from './sonido.js';
import { ajustarBancoTexturas, crearBancoTexturas, disponerBancoTexturas } from './texturas.js';
import { aplicarTexturasReales } from './aspecto.js';
import { SistemaTrafico } from './trafico.js';
import { FLOTA_POR_TIPO } from './flota.js';
import { SistemaCiclistas } from './ciclistas.js';
import { SistemaEstacionados, estiloEstacionado } from './estacionados.js';
import { SistemaNomenclatura } from './nomenclatura.js';
import { SistemaSitios } from './sitios.js';
import { avanzarVehiculo, frenteVehiculo, yawTrasGiro } from './conduccion.js';

const ARRIBA = new THREE.Vector3(0, 1, 0);

const ESTILO_SPARK_BASE = {
  nombre: 'Spark GT',
  perfil: 'auto',
  color: 0xf7f9fc,
  velMax: 20.0,
  esTaxi: false,
};

const VELOCIDADES = {
  a_pie: 7.2,
  a_pie_correr: 12.2,
  bicicleta: 12.5,
  auto: 20.0,
  avioneta: 36.0,
};

const PRESETS_CAMARA = [
  { id: 'dinamica', nombre: 'Seguimiento', escalaDist: 1.0, pitchBase: 0.30, adelanto: 2.2 },
  { id: 'cercana', nombre: 'Cercana', escalaDist: 0.68, pitchBase: 0.21, adelanto: 3.4 },
  { id: 'panoramica', nombre: 'Panorámica', escalaDist: 1.65, pitchBase: 0.56, adelanto: 1.2 },
];

const RUMBOS_CARDINALES = ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'];

function detectarWebGL2() {
  try {
    const c = document.createElement('canvas');
    return c.getContext('webgl2', { failIfMajorPerformanceCaveat: false });
  } catch {
    return null;
  }
}

function esperarPintado() {
  return new Promise((res) => {
    const t = setTimeout(res, 100);
    requestAnimationFrame(() => setTimeout(() => { clearTimeout(t); res(); }, 0));
  });
}

function rumboCardinal(rad) {
  const deg = ((rad * 180) / Math.PI + 360) % 360;
  return RUMBOS_CARDINALES[Math.round(deg / 45) % 8];
}

export class AplicacionCasanare {
  constructor(dom) {
    this.dom = dom;
    this.indice = null;
    this.manifest = null;
    this.ciudadActual = null;
    this.esMovil = esDispositivoMovil();
    this.calidad = resolverCalidad(calidadPreferida(), this.esMovil);
    this.calidadAuto = false;
    this.ambiente = AMBIENTES.dia;

    this.modo = 'portada'; // 'portada' | 'explorador' | 'aereo'
    this.vehiculo = 'a_pie'; // 'a_pie' | 'bicicleta' | 'auto' | 'avioneta'
    this.herramientaAerea = 'arrastrar'; // 'arrastrar' | 'orbitar'
    this.edificioInspeccionado = null;

    this.indicePresetCam = 0;
    this.zoomExplorador = 1.0;

    // Sistema de audio procedural (Web Audio) y estado de conducción estilo GTA
    this.sonido = new SistemaSonido();
    this.estiloAutoActual = { ...ESTILO_SPARK_BASE };
    this.vehiculoEstacionado = null;
    this._enAnimacionPuerta = false;
    this._secuenciaPuertaTimers = [];
    this._npcsExpulsados = [];
    this._vehiculoCercano = null;
    this._ultimoFrenoSonido = 0;

    // Estado del avatar/vehículo
    this.jugador = {
      x: 0,
      y: 0,
      z: 0,
      yaw: 0, // 0 apunta al norte (-Z)
      velocidadActual: 0,
      alturaVuelo: 48,
      giroVisual: 0,
      ascensoVisual: 0,
      anguloDireccion: 0,
      pitchAuto: 0,
      rollAuto: 0,
    };

    // Cámara en tercera persona (camYaw = 0 => cámara al sur mirando al norte -Z)
    this.camExplorador = {
      yaw: 0,
      pitch: 0.30,
      dist: 11.5,
      fovActual: 55,
    };

    this.transicion = null;
    this.entornoRT = null;

    this._vDir = new THREE.Vector3();
    this._vDer = new THREE.Vector3();
    this._vObjetivoDeseado = new THREE.Vector3();
    this._raycaster = new THREE.Raycaster();
    this._ndc = new THREE.Vector2();

    this._reloj = new THREE.Clock();
    this._tiempoTotal = 0;
    this._ultimaTelemetria = 0;
    this._rafId = 0;
    this._abortCiudad = null;
    this._toastTimer = null;

    // Ciclo automático Día / Noche y pool de luces cálidas para faroles de cuadra
    this.cicloDiaNoche = false;
    this._horaSolar = 13.0;
    this._nivelNocheActual = 0.0;
    this._dirSolDinamica = [...this.ambiente.dirSol];
    this._lucesFaroles = [];
    this._timerFaroles = 0;
    this._cTmpA = new THREE.Color();
    this._cTmpB = new THREE.Color();
  }

  async iniciar() {
    const glPrueba = detectarWebGL2();
    if (!glPrueba) {
      this._mostrarErrorFatal(
        'WebGL 2 no está disponible',
        'Casanare 3D requiere WebGL 2 para renderizar el relieve y la cartografía 3D. Activa la aceleración por hardware o prueba con un navegador actualizado.'
      );
      return;
    }

    this._actualizarClaseDispositivo();
    this.calidad = resolverCalidad(calidadPreferida(), this.esMovil);
    this.calidadAuto = false;
    glPrueba.getExtension('WEBGL_lose_context')?.loseContext();
    // Mostrar la portada antes de preparar la escena 3D
    const indiceProm = cargarIndice('./datos');
    indiceProm.catch(() => {});
    await esperarPintado();
    try {
      this.indice = await indiceProm;
      this._poblarPortada();
      await esperarPintado();
    } catch {
      // Se informa más abajo
    }
    this._inicializarEscena();
    this._vincularUI();

    try {
      this.indice = await indiceProm;
      if (!this.dom.listaCiudades.querySelector('.tarjeta-ciudad')) this._poblarPortada();
    } catch (err) {
      this._mostrarErrorFatal(
        'No se encontró la cartografía',
        `No fue posible cargar datos/indice.json (${err.message}). Ejecuta "npm run cartografia" para generar los municipios.`
      );
      return;
    }

    window.addEventListener('resize', () => this._alRedimensionar());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.sonido.pausar();
      else this.sonido.reanudar();
    });
    this._bucle();

    window.__CASANARE3D__ = this;
    if (this._ciudadEnEspera) {
      const id = this._ciudadEnEspera;
      this._ciudadEnEspera = null;
      this.cargarMunicipio(id);
    }
  }

  _mostrarErrorFatal(titulo, detalle) {
    this.dom.errorFatal.hidden = false;
    this.dom.errorTitulo.textContent = titulo;
    this.dom.errorDetalle.textContent = detalle;
    this.dom.portada.hidden = true;
    this.dom.hud.hidden = true;
  }

  _actualizarClaseDispositivo() {
    this.esMovil = esDispositivoMovil();
    document.body.classList.toggle('es-movil', this.esMovil);
  }

  _inicializarEscena() {
    this.escena = new THREE.Scene();
    this.escena.background = new THREE.Color(this.ambiente.horizonte);
    this.escena.fog = new THREE.Fog(this.ambiente.nieblaSuelo, 420, 1900);

    this.camara = new THREE.PerspectiveCamera(
      55,
      window.innerWidth / Math.max(1, window.innerHeight),
      0.65,
      18000
    );
    this.camara.position.set(0, 420, 480);

    // Domo de cielo atmosférico con sol y nubes del Llano
    this.cielo = crearCieloLlanero();
    this.escena.add(this.cielo.mesh);

    this._escalaTexturas = escalaTexturas(this.calidad, this.esMovil);
    this.texturas = crearBancoTexturas(this.calidad.anisotropia || 8, this._escalaTexturas);
    this._aspectoTexturas = aplicarTexturasReales(this.texturas, {
      movil: this.esMovil,
      alto: this.calidad.id === 'alto',
    });

    // Iluminación PBR: luz hemisférica + sol direccional cálido
    this.luzHemisferio = new THREE.HemisphereLight(
      this.ambiente.hemisferioCielo,
      this.ambiente.hemisferioSuelo,
      this.ambiente.intensidadHemi
    );
    this.escena.add(this.luzHemisferio);

    this.luzSol = new THREE.DirectionalLight(
      this.ambiente.colorSol,
      this.ambiente.intensidadSol
    );
    this.luzSol.position.set(220, 360, 170);
    this.luzSol.shadow.mapSize.set(
      this.calidad.tamanoMapaSombras,
      this.calidad.tamanoMapaSombras
    );
    this.luzSol.shadow.camera.near = 20;
    this.luzSol.shadow.camera.far = 1400;
    const dS = 165;
    this.luzSol.shadow.camera.left = -dS;
    this.luzSol.shadow.camera.right = dS;
    this.luzSol.shadow.camera.top = dS;
    this.luzSol.shadow.camera.bottom = -dS;
    this.luzSol.shadow.bias = -0.0004;
    this.luzSol.shadow.normalBias = 0.04;
    this.escena.add(this.luzSol);
    this.escena.add(this.luzSol.target);

    // Pool de 4 luces puntuales cálidas que se colocan en los faroles más cercanos al anochecer
    this._lucesFaroles = [];
    for (let i = 0; i < 4; i++) {
      const luzF = new THREE.PointLight(0xe3eeff, 0, 34, 1.8);
      luzF.visible = this.calidad.id !== 'bajo';
      this.escena.add(luzF);
      this._lucesFaroles.push(luzF);
    }

    this._crearRenderizador();

    this.mundo = new Mundo3D(
      this.escena,
      this.texturas,
      this.calidad
    );
    this.nomenclatura = new SistemaNomenclatura(this.escena);
    this.sitios = new SistemaSitios(this.escena);
    this.mundo.sitios = this.sitios;
    this.sitios.configurar(null, this.calidad);
    this.pantallaCarga = new PantallaCarga();
    this.cargando = false;
    this.mundo.onEstadoCarga = (est) => this._actualizarAvisoCarga(est);
    this.mundo.onPrimeraCelda = () => { if (!this.cargando) this._ajustarAparicionInicial(); };
    this.mundo.onCeldaCargada = (celda) => {
      if (this.cargando) return;
      if (this.modo !== 'explorador' || this.vehiculo === 'avioneta') return;
      const c = this.mundo.proyeccion.celdaDe(this.jugador.x, this.jugador.z);
      if (c.cx !== celda.cx || c.cz !== celda.cz) return;
      if (this._destinoPendiente || this.mundo.puntoDentroDeEdificio(this.jugador.x, this.jugador.z, 0.35)) {
        this._destinoPendiente = false;
        this._ajustarAparicionInicial();
      }
    };

    this.trafico = new SistemaTrafico(
      this.escena,
      this.mundo,
      this.calidad,
      this.entornoRT?.texture || null
    );
    this.trafico.onBocinaTrafico = () => this.sonido.reproducirBocinaTrafico();
    this.peatones = new SistemaPeatones(
      this.escena,
      this.mundo,
      this.calidad,
      this.entornoRT?.texture || null
    );
    this.ciclistas = new SistemaCiclistas(
      this.escena,
      this.mundo,
      this.calidad,
      this.entornoRT?.texture || null
    );
    if (this.peatones) this.ciclistas.skate.plantillas = this.peatones.plantillas;
    this.estacionados = new SistemaEstacionados(
      this.escena,
      this.mundo,
      this.calidad,
      this.entornoRT?.texture || null
    );
    this.trafico.estacionados = this.estacionados;
    this.trafico.alDibujarFlota = (flota, x, z) => this.estacionados.dibujarEn(flota, x, z);
    this.fauna = new SistemaFauna(
      this.escena,
      this.mundo,
      this.calidad,
      this.entornoRT?.texture || null,
      this.texturas.pelajeOrganico
    );

    this.personajes = crearGestorPersonajes(this.texturas, this.calidad);
    this.personajes.raiz.visible = false;
    this.personajes.autoGrupo.visible = false;
    this.escena.add(this.personajes.raiz);
    this.escena.add(this.personajes.autoGrupo);

    this.colisiones = new Colisiones(this.mundo);
    this.mundo.colisiones = this.colisiones;
    this.colisiones.fuentes = {
      trafico: this.trafico,
      estacionados: this.estacionados,
      ciclistas: this.ciclistas,
      vehiculoPropio: () => this._vehiculoPropioColision(),
    };
    this._pasoAvatar = { x: 0, z: 0 };

    this.minimapa = new Minimapa2D(this.dom.minimapaCanvas);

    this.entrada = new ControladorEntrada({
      obtenerCanvas: () => this.renderizador?.domElement,
      obtenerModo: () => this.modo,
      obtenerVehiculo: () => this.vehiculo,
      estaModalAbierto: () => !this.dom.modalEdificio.hidden || !this.dom.menuJuego.hidden,
      onMirarArrastre: (dx, dy, esTactil) => this._rotarCamaraExplorador(dx, dy, esTactil),
      onZoomExplorador: (deltaY) => this._zoomCamaraExplorador(deltaY),
      onCambiarCamara: () => this.ciclarPresetCamara(),
      onAccionVehiculo: () => this._manejarAccionVehiculo(),
      onBocina: () => this._tocarBocina(),
      onToqueAereo: (cx, cy) => this._inspeccionarEnPantalla(cx, cy),
      onDobleToqueAereo: (cx, cy) => this._bajarACalleEnPantalla(cx, cy),
      onAtajoCiudad: (num) => this._seleccionarPorAtajo(num),
      onAlternarModo: () => this._alternarModo(),
      onEscape: () => this._manejarEscape(),
    });
    this.entrada.vincularJoystick(this.dom.joystickBase, this.dom.joystickPerilla);
    this.entrada.vincularBotonesAltura(this.dom.btnSubir, this.dom.btnBajar);
    this.entrada.vincularControlesConduccion({
      btnAcelerar: this.dom.btnPedalAcelerar,
      btnFreno: this.dom.btnPedalFreno,
      timonEl: this.dom.timonConduccion,
      btnBocina: this.dom.btnBocina,
      btnSalir: this.dom.btnSalirAuto,
    });

    // Desbloquear Web Audio en el primer gesto del usuario
    const desbloquearAudio = () => {
      this.sonido.desbloquear();
    };
    window.addEventListener('pointerdown', desbloquearAudio, { passive: true, capture: true });
    window.addEventListener('keydown', desbloquearAudio, { passive: true });
    this._onDesbloquearAudio = desbloquearAudio;

    this._aplicarAmbiente(this.ambiente.id);
    this._aplicarCalidadAlRender();
  }

  _crearRenderizador() {
    if (this.controls) {
      this.controls.dispose();
      this.controls = null;
    }
    if (this.post) {
      this.post.disponer();
      this.post = null;
    }
    if (this.entornoRT) {
      this.entornoRT.dispose();
      this.entornoRT = null;
    }
    if (this.renderizador) {
      this.renderizador.dispose();
      if (this.renderizador.domElement.parentNode) {
        this.renderizador.domElement.parentNode.removeChild(this.renderizador.domElement);
      }
    }

    const canvas = document.createElement('canvas');
    canvas.className = 'lienzo-3d';
    canvas.setAttribute('aria-label', 'Escena cartográfica 3D de Casanare');
    this.dom.escenario.appendChild(canvas);

    this.renderizador = new THREE.WebGLRenderer({
      canvas,
      antialias: false,
      powerPreference: 'high-performance',
      alpha: false,
      stencil: false,
    });
    this.renderizador.outputColorSpace = THREE.SRGBColorSpace;
    this.renderizador.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderizador.toneMappingExposure = this.ambiente.exposicion;
    this.renderizador.setSize(window.innerWidth, window.innerHeight);

    this.post = new GestorPostprocesado(
      this.renderizador,
      this.escena,
      this.camara,
      this.calidad,
      this.ambiente
    );

    this.monitorRendimiento = new MonitorRendimiento(this.renderizador, this.esMovil, {
      onBajarCalidad: () => this._bajarCalidadAutomatica(),
      onCambioEscala: (prNuevo) => {
        if (!this.renderizador) return;
        this.renderizador.setPixelRatio(prNuevo);
        if (this.post) {
          this.post.redimensionar(window.innerWidth, Math.max(1, window.innerHeight));
          // Cambiar el tamaño borra el lienzo: se redibuja para no mostrar un cuadro vacío.
          if (this.modo !== 'portada') this.post.renderizar(0.016);
        }
      },
    });
    this.monitorRendimiento.establecerPixelRatioBase(this.calidad.pixelRatio);

    this._regenerarEntorno();

    this.controls = new OrbitControls(this.camara, canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.screenSpacePanning = false;
    this.controls.minDistance = 40;
    this.controls.maxDistance = 2600;
    this.controls.minPolarAngle = 0.08;
    this.controls.maxPolarAngle = Math.PI * 0.46;
    this.controls.rotateSpeed = 0.72;
    this.controls.panSpeed = 0.95;
    this.controls.zoomSpeed = 1.05;
    this.controls.enabled = this.modo === 'aereo';
    this._aplicarHerramientaAerea(this.herramientaAerea);

    if (this.entrada) {
      this.entrada.vincularCanvas(canvas);
    }
  }

  _regenerarEntorno() {
    if (!this.renderizador) return;
    if (this.entornoRT) {
      this.entornoRT.dispose();
      this.entornoRT = null;
    }
    this.entornoRT = generarEntornoPMREM(this.renderizador, this.ambiente);
    // Aplicar reflejos PMREM selectivamente a vehículos, agua y fachadas acristaladas
    // para mantener 60 FPS fluidos sin encarecer el terreno y la vegetación mate.
    this.escena.environment = null;
    if (this.mundo) this.mundo.establecerEntorno(this.entornoRT.texture);
    if (this.personajes) this.personajes.establecerEntorno(this.entornoRT.texture);
    if (this.trafico) this.trafico.establecerEntorno(this.entornoRT.texture);
    if (this.peatones) this.peatones.establecerEntorno(this.entornoRT.texture);
    if (this.ciclistas) this.ciclistas.establecerEntorno(this.entornoRT.texture);
    if (this.estacionados) this.estacionados.establecerEntorno(this.entornoRT.texture);
    if (this.fauna) this.fauna.establecerEntorno(this.entornoRT.texture);
  }

  _aplicarAmbiente(id) {
    if (id === 'ciclo') {
      this._activarCicloDiaNoche();
      return;
    }

    this.cicloDiaNoche = false;
    const amb = AMBIENTES[id] || AMBIENTES.dia;
    this.ambiente = amb;

    const horasPreset = { dia: 13.0, manana: 7.8, atardecer: 17.8, noche: 22.0 };
    this._horaSolar = horasPreset[amb.id] ?? 13.0;
    this._nivelNocheActual = amb.id === 'noche' ? 1.0 : amb.id === 'atardecer' ? 0.48 : 0.0;
    this._dirSolDinamica = [...amb.dirSol];
    this._timerFaroles = 0;

    if (this.cielo) {
      gsap.killTweensOf(this.cielo.uniforms.uNoche);
      this.cielo.uniforms.uCenit.value.setHex(amb.cenit);
      this.cielo.uniforms.uHorizonte.value.setHex(amb.horizonte);
      this.cielo.uniforms.uSuelo.value.setHex(amb.sueloCielo);
      this.cielo.uniforms.uSolDir.value.set(...amb.dirSol).normalize();
      this.cielo.uniforms.uSolColor.value.setHex(amb.colorSol);
      if (this.cielo.uniforms.uNoche) {
        gsap.to(this.cielo.uniforms.uNoche, {
          value: amb.esNoche ?? 0.0,
          duration: 0.65,
          ease: 'power2.out',
          overwrite: true,
        });
      }
    }

    gsap.killTweensOf(this.luzHemisferio);
    gsap.killTweensOf(this.luzSol);
    this.luzHemisferio.color.setHex(amb.hemisferioCielo);
    this.luzHemisferio.groundColor.setHex(amb.hemisferioSuelo);
    gsap.to(this.luzHemisferio, {
      intensity: amb.intensidadHemi,
      duration: 0.65,
      ease: 'power2.out',
      overwrite: true,
    });

    this.luzSol.color.setHex(amb.colorSol);
    gsap.to(this.luzSol, {
      intensity: amb.intensidadSol,
      duration: 0.65,
      ease: 'power2.out',
      overwrite: true,
    });
    this.luzSol.position.set(
      amb.dirSol[0] * 420,
      amb.dirSol[1] * 420,
      amb.dirSol[2] * 420
    );

    configurarRimAmbiente(amb);

    if (this.renderizador) {
      this.renderizador.toneMappingExposure = amb.exposicion;
      this._regenerarEntorno();
    }
    if (this.post) {
      this.post.actualizarAmbiente(amb);
    }
    if (this.mundo) {
      this.mundo.establecerAmbienteLuz(amb);
    }
    if (this.personajes) {
      this.personajes.establecerLuces(this._nivelNocheActual);
    }
    if (this.trafico) {
      this.trafico.establecerLuces(this._nivelNocheActual);
    }
    this._actualizarAtmosfera();
    this._actualizarBotonesAmbiente(amb.id);
  }

  _actualizarBotonesAmbiente(idActivo) {
    for (const btn of this.dom.botonesAmbiente || []) {
      const activo = btn.dataset.ambiente === idActivo;
      btn.classList.toggle('activo', activo);
      btn.setAttribute('aria-pressed', String(activo));
    }
    const etiquetas = { dia: 'Día', manana: 'Mañana', atardecer: 'Tarde', noche: 'Noche', ciclo: 'Ciclo' };
    this.dom.lblAmbiente.textContent = etiquetas[idActivo] || 'Día';
  }

  _activarCicloDiaNoche() {
    this.cicloDiaNoche = true;
    this._faseCiclo = this.ambiente.id;
    gsap.killTweensOf(this.luzHemisferio);
    gsap.killTweensOf(this.luzSol);
    if (this.cielo?.uniforms?.uNoche) {
      gsap.killTweensOf(this.cielo.uniforms.uNoche);
    }
    this._actualizarBotonesAmbiente('ciclo');
    this._mostrarToast('Ciclo automático Día / Noche activado');
  }

  _actualizarCicloDiaNoche(dt) {
    if (!this.cicloDiaNoche) return;

    // 24 horas completas cada ~84 segundos (suave y cinematográfico)
    this._horaSolar = (this._horaSolar + dt * (24 / 84)) % 24;
    const h = this._horaSolar;

    // Interpolar entre 4 momentos clave (noche -> mañana -> día -> atardecer -> noche)
    const paradas = [
      { h: 0.0, amb: AMBIENTES.noche },
      { h: 5.2, amb: AMBIENTES.noche },
      { h: 7.2, amb: AMBIENTES.manana },
      { h: 12.0, amb: AMBIENTES.dia },
      { h: 16.0, amb: AMBIENTES.dia },
      { h: 17.9, amb: AMBIENTES.atardecer },
      { h: 19.6, amb: AMBIENTES.noche },
      { h: 24.0, amb: AMBIENTES.noche },
    ];
    let pA = paradas[0];
    let pB = paradas[1];
    for (let i = 0; i < paradas.length - 1; i++) {
      if (h >= paradas[i].h && h <= paradas[i + 1].h) {
        pA = paradas[i];
        pB = paradas[i + 1];
        break;
      }
    }
    const span = Math.max(0.001, pB.h - pA.h);
    const tLin = THREE.MathUtils.clamp((h - pA.h) / span, 0, 1);
    const t = tLin * tLin * (3 - 2 * tLin);

    const a = pA.amb;
    const b = pB.amb;

    const mezclarColor = (dest, hexA, hexB) => {
      this._cTmpA.setHex(hexA);
      this._cTmpB.setHex(hexB);
      dest.copy(this._cTmpA).lerp(this._cTmpB, t);
    };

    // Nivel de encendido del alumbrado público y faros: enciende al ocultarse el sol (~17:15 a 19:00) y apaga al amanecer (~5:20 a 6:50)
    let nivelNoche = 0;
    if (h >= 19.0 || h <= 5.2) {
      nivelNoche = 1.0;
    } else if (h > 17.0 && h < 19.0) {
      nivelNoche = (h - 17.0) / 2.0;
    } else if (h > 5.2 && h < 6.9) {
      nivelNoche = 1.0 - (h - 5.2) / 1.7;
    }
    nivelNoche = nivelNoche * nivelNoche * (3 - 2 * nivelNoche);
    this._nivelNocheActual = nivelNoche;

    // Arco solar real del este (+X) al oeste (-X) y luna en la noche
    let sx;
    let sy;
    let sz;
    if (h >= 5.6 && h <= 18.6) {
      const ang = ((h - 5.8) / 12.6) * Math.PI;
      sx = Math.cos(ang);
      sy = Math.max(0.05, Math.sin(ang) * 0.88);
      sz = 0.34;
    } else {
      sx = -0.45;
      sy = 0.72;
      sz = -0.52;
    }
    const lenS = Math.hypot(sx, sy, sz) || 1;
    this._dirSolDinamica[0] = sx / lenS;
    this._dirSolDinamica[1] = sy / lenS;
    this._dirSolDinamica[2] = sz / lenS;

    if (this.cielo) {
      mezclarColor(this.cielo.uniforms.uCenit.value, a.cenit, b.cenit);
      mezclarColor(this.cielo.uniforms.uHorizonte.value, a.horizonte, b.horizonte);
      mezclarColor(this.cielo.uniforms.uSuelo.value, a.sueloCielo, b.sueloCielo);
      mezclarColor(this.cielo.uniforms.uSolColor.value, a.colorSol, b.colorSol);
      this.cielo.uniforms.uSolDir.value.set(
        this._dirSolDinamica[0],
        this._dirSolDinamica[1],
        this._dirSolDinamica[2]
      );
      if (this.cielo.uniforms.uNoche) {
        this.cielo.uniforms.uNoche.value = THREE.MathUtils.lerp(a.esNoche ?? 0, b.esNoche ?? 0, t);
      }
    }

    mezclarColor(this.luzHemisferio.color, a.hemisferioCielo, b.hemisferioCielo);
    mezclarColor(this.luzHemisferio.groundColor, a.hemisferioSuelo, b.hemisferioSuelo);
    this.luzHemisferio.intensity = THREE.MathUtils.lerp(a.intensidadHemi, b.intensidadHemi, t);

    mezclarColor(this.luzSol.color, a.colorSol, b.colorSol);
    this.luzSol.intensity = THREE.MathUtils.lerp(a.intensidadSol, b.intensidadSol, t);
    this.luzSol.position.set(
      this._dirSolDinamica[0] * 420,
      this._dirSolDinamica[1] * 420,
      this._dirSolDinamica[2] * 420
    );

    if (this.escena.background) {
      mezclarColor(this.escena.background, a.horizonte, b.horizonte);
    }
    if (this.escena.fog) {
      const vistaElevada =
        this.modo === 'aereo' ||
        (this.modo === 'explorador' && this.vehiculo === 'avioneta');
      mezclarColor(
        this.escena.fog.color,
        vistaElevada ? a.nieblaAerea : a.nieblaSuelo,
        vistaElevada ? b.nieblaAerea : b.nieblaSuelo
      );
    }
    if (this.renderizador) {
      this.renderizador.toneMappingExposure = THREE.MathUtils.lerp(a.exposicion, b.exposicion, t);
    }
    if (this.mundo) {
      this.mundo.establecerNivelNoche(nivelNoche);
    }
    if (this.personajes) {
      this.personajes.establecerLuces(nivelNoche);
    }
    if (this.trafico) {
      this.trafico.establecerLuces(nivelNoche);
    }

    // Postprocesado, luz de borde y reflejos siguen la fase dominante del ciclo
    const dominante = t < 0.5 ? a : b;
    if (this._faseCiclo !== dominante.id) {
      this._faseCiclo = dominante.id;
      this.ambiente = dominante;
      configurarRimAmbiente(dominante);
      if (this.post) this.post.actualizarAmbiente(dominante);
      this._regenerarEntorno();
      if (this.mundo) this.mundo._ultimoAmbiente = dominante;
    }
  }

  _actualizarIluminacionFaroles(foco, dt) {
    if (!this._lucesFaroles.length || this.calidad.id === 'bajo') return;
    const n = this._nivelNocheActual;
    if (n < 0.08) {
      for (const luz of this._lucesFaroles) luz.intensity = 0;
      return;
    }
    this._timerFaroles -= dt;
    if (this._timerFaroles <= 0) {
      this._timerFaroles = 0.25;
      const cercanos = this.mundo.buscarFarolesCercanos(foco.x, foco.z, this._lucesFaroles.length, 62);
      this._lucesFaroles.forEach((luz, i) => {
        const f = cercanos[i];
        luz.userData.activa = Boolean(f);
        if (f) luz.position.set(f.x, f.y - 0.55, f.z);
      });
    }
    for (const luz of this._lucesFaroles) luz.intensity = luz.userData.activa ? n * 28 : 0;
  }

  _aplicarCalidadAlRender() {
    if (this.monitorRendimiento) {
      this.monitorRendimiento.establecerPixelRatioBase(this.calidad.pixelRatio);
    }
    const pr = this.monitorRendimiento
      ? this.monitorRendimiento.obtenerPixelRatioEfectivo()
      : Math.min(this.calidad.pixelRatio, window.devicePixelRatio || 1);
    this.renderizador.setPixelRatio(pr);
    const esSoftwareGPU = Boolean(this.monitorRendimiento?.capacidades?.esSoftware);
    const usarSombras = this.calidad.sombras && !(esSoftwareGPU && (this.calidad.id === 'medio' || this.calidad.altoMovil));
    this.renderizador.shadowMap.enabled = usarSombras;
    this.renderizador.shadowMap.type = THREE.PCFSoftShadowMap;
    this.luzSol.castShadow = usarSombras;
    const dS = this.calidad.radioSombra || 110;
    if (this.luzSol.shadow.camera.right !== dS) {
      this.luzSol.shadow.camera.left = -dS;
      this.luzSol.shadow.camera.right = dS;
      this.luzSol.shadow.camera.top = dS;
      this.luzSol.shadow.camera.bottom = -dS;
      this.luzSol.shadow.camera.updateProjectionMatrix();
    }
    const tam = this.calidad.tamanoMapaSombras || 1024;
    if (this.luzSol.shadow.mapSize.width !== tam) {
      this.luzSol.shadow.mapSize.set(tam, tam);
      if (this.luzSol.shadow.map) {
        this.luzSol.shadow.map.dispose();
        this.luzSol.shadow.map = null;
      }
    }
    if (this.post) {
      this.post.redimensionar(window.innerWidth, Math.max(1, window.innerHeight));
    }
    this._actualizarAtmosfera();

    for (const luz of this._lucesFaroles) luz.visible = this.calidad.id !== 'bajo';
    this._actualizarBotonesCalidad();
  }

  _actualizarBotonesCalidad() {
    const idActivo = this.calidad.id === 'medio' ? 'medio' : 'alto';
    if (this.dom.lblCalidad) {
      this.dom.lblCalidad.textContent = idActivo === 'medio' ? 'Media' : 'Alta';
    }
    for (const btn of this.dom.botonesCalidad || []) {
      const activo = btn.dataset.calidad === idActivo;
      btn.classList.toggle('activo', activo);
      btn.setAttribute('aria-pressed', String(activo));
    }
  }

  elegirCalidad(id) {
    const objetivo = normalizarCalidadSelector(id);
    this.calidadAuto = false;
    guardarCalidad(objetivo);
    this.cambiarCalidad(objetivo);
    this._actualizarBotonesCalidad();
    this._mostrarToast(`Calidad gráfica: ${objetivo === 'medio' ? 'Media' : 'Alta'}`);
  }

  _bajarCalidadAutomatica() {
    // La calidad elegida por el usuario (Media o Alta) no baja sola; el monitor ajusta DRS si hace falta.
  }

  cambiarCalidad(id, { automatico = false } = {}) {
    const objetivo = normalizarCalidadSelector(id);
    const nueva = resolverCalidad(objetivo, this.esMovil);
    if (!automatico) this.calidadAuto = false;
    if (nueva.id === this.calidad.id) {
      this._actualizarBotonesCalidad();
      return;
    }
    const cambioSombras = nueva.sombras !== this.calidad.sombras;
    this.calidad = nueva;
    if (this.post) this.post._construir(this.calidad, this.ambiente);
    if (this.texturas) {
      if (this.esMovil) {
        const escala = escalaTexturas(this.calidad, true);
        ajustarBancoTexturas(this.texturas, this.calidad.anisotropia || 2, escala, this._escalaTexturas, this.renderizador.capabilities.getMaxAnisotropy());
        this._escalaTexturas = escala;
      } else if (this.renderizador) {
        ajustarBancoTexturas(this.texturas, this.calidad.anisotropia || 4, 1, this._escalaTexturas, this.renderizador.capabilities.getMaxAnisotropy());
      }
      this._aspectoTexturas = aplicarTexturasReales(this.texturas, {
        movil: this.esMovil,
        alto: this.calidad.id === 'alto',
      });
    }
    this._aplicarCalidadAlRender();
    if (cambioSombras) {
      this.escena.traverse((o) => {
        if (o.material && !Array.isArray(o.material)) o.material.needsUpdate = true;
      });
    }
    if (this.trafico) this.trafico.cambiarCalidad(this.calidad);
    if (this.peatones) this.peatones.cambiarCalidad(this.calidad);
    if (this.ciclistas) this.ciclistas.cambiarCalidad(this.calidad);
    if (this.estacionados) this.estacionados.cambiarCalidad(this.calidad);
    if (this.fauna) this.fauna.cambiarCalidad(this.calidad);
    this.mundo.cambiarCalidad(this.calidad);
    if (this.manifest) {
      const foco = this._obtenerFoco();
      this.mundo.actualizarCentro(foco.x, foco.z, true);
    }
  }

  _actualizarAtmosfera() {
    const vistaElevada =
      this.modo === 'aereo' ||
      (this.modo === 'explorador' && this.vehiculo === 'avioneta');
    const niebla = obtenerNiebla(
      this.calidad,
      vistaElevada,
      this.ambiente.nieblaAerea,
      this.ambiente.nieblaSuelo
    );
    this.escena.background.setHex(this.ambiente.horizonte);
    this.escena.fog.color.setHex(niebla.color);
    this.escena.fog.near = niebla.cercana;
    this.escena.fog.far = niebla.lejana;
  }

  _vincularUI() {
    this.dom.btnMunicipios.addEventListener('click', () => this.abrirPortada());
    this.dom.btnMenu.addEventListener('click', () => this.abrirMenu());
    this.dom.menuCerrar.addEventListener('click', () => this.cerrarMenu());
    this.dom.menuJuego.addEventListener('click', (e) => {
      if (e.target === this.dom.menuJuego) this.cerrarMenu();
    });
    if (this.dom.btnCalidadRapido) {
      this.dom.btnCalidadRapido.addEventListener('click', () => this._alternarPopover('calidad'));
    }
    this.dom.btnAmbienteRapido.addEventListener('click', () => this._alternarPopover('ambiente'));
    document.addEventListener('pointerdown', (e) => {
      if (!e.target.closest?.('.popover, #btn-ambiente-rapido, #btn-calidad-rapido')) this._cerrarPopovers();
    }, true);
    this.dom.btnCorrer.addEventListener('click', () => {
      this.entrada.correrTactil = !this.entrada.correrTactil;
      this.dom.btnCorrer.classList.toggle('activo', this.entrada.correrTactil);
      this.dom.btnCorrer.setAttribute('aria-pressed', String(this.entrada.correrTactil));
    });
    this.dom.btnModo.addEventListener('click', () => this._alternarModo());

    if (this.dom.btnSonido) {
      this.dom.btnSonido.addEventListener('click', () => {
        this.sonido.desbloquear();
        const nuevoEstado = !this.sonido.activo;
        this.sonido.establecerActivo(nuevoEstado);
        this.dom.btnSonido.classList.toggle('activo', nuevoEstado);
        this.dom.btnSonido.setAttribute('aria-pressed', String(nuevoEstado));
        this.dom.btnSonido.textContent = nuevoEstado ? 'Sonido activado' : 'Sonido silenciado';
        this._mostrarToast(nuevoEstado ? 'Sonido activado' : 'Sonido silenciado');
      });
    }

    if (this.dom.btnAccionVehiculo) {
      this.dom.btnAccionVehiculo.addEventListener('click', (e) => {
        e.stopPropagation();
        this._manejarAccionVehiculo();
      });
    }

    for (const btn of this.dom.botonesCalidad || []) {
      btn.addEventListener('click', () => {
        this._cerrarPopovers();
        this.elegirCalidad(btn.dataset.calidad);
      });
    }

    for (const btn of this.dom.botonesAmbiente || []) {
      btn.addEventListener('click', () => {
        this._cerrarPopovers();
        this._aplicarAmbiente(btn.dataset.ambiente);
      });
    }

    for (const btn of this.dom.botonesVehiculo) {
      btn.addEventListener('click', () => this.cambiarVehiculo(btn.dataset.vehiculo));
    }

    if (this.dom.btnCamara) {
      this.dom.btnCamara.addEventListener('click', () => this.ciclarPresetCamara());
    }

    // Evitar que clics o toques en la barra aérea o el tablero disparen gestos del lienzo
    const detenerPropagacion = (e) => e.stopPropagation();
    for (const ev of ['pointerdown', 'pointerup', 'click', 'dblclick']) {
      this.dom.barraAerea.addEventListener(ev, detenerPropagacion);
      if (this.dom.panelConduccion) {
        this.dom.panelConduccion.addEventListener(ev, detenerPropagacion);
      }
      if (this.dom.btnAccionVehiculo) {
        this.dom.btnAccionVehiculo.addEventListener(ev, detenerPropagacion);
      }
    }

    this.dom.btnAereoArrastrar.addEventListener('click', () =>
      this._aplicarHerramientaAerea('arrastrar')
    );
    this.dom.btnAereoOrbitar.addEventListener('click', () =>
      this._aplicarHerramientaAerea('orbitar')
    );
    this.dom.btnAereoZoomMas.addEventListener('click', () => this._zoomAereo(0.75));
    this.dom.btnAereoZoomMenos.addEventListener('click', () => this._zoomAereo(1.34));
    this.dom.btnAereoNorte.addEventListener('click', () => this.orientarAlNorte());
    this.dom.btnAereoInspeccionar.addEventListener('click', () =>
      this.inspeccionarCentroPantalla()
    );

    this.dom.modalCerrar.addEventListener('click', () => this.cerrarModalEdificio());
    this.dom.modalEdificio.addEventListener('click', (e) => {
      if (e.target === this.dom.modalEdificio) {
        this.cerrarModalEdificio();
      }
    });
    this.dom.modalExplorarAqui.addEventListener('click', () => this._explorarEdificioActual());

  }

  _alternarPopover(cual) {
    const mapa = {
      ambiente: { pop: this.dom.popAmbiente, btn: this.dom.btnAmbienteRapido },
      calidad: { pop: this.dom.popCalidad, btn: this.dom.btnCalidadRapido },
    };
    const item = mapa[cual];
    if (!item?.pop || !item?.btn) return;
    const abrir = item.pop.hidden;
    this._cerrarPopovers();
    if (abrir) {
      item.pop.hidden = false;
      item.btn.setAttribute('aria-expanded', 'true');
    }
  }

  _cerrarPopovers() {
    let habia = false;
    for (const [pop, btn] of [
      [this.dom.popAmbiente, this.dom.btnAmbienteRapido],
      [this.dom.popCalidad, this.dom.btnCalidadRapido],
    ]) {
      if (!pop) continue;
      if (!pop.hidden) habia = true;
      pop.hidden = true;
      btn?.setAttribute('aria-expanded', 'false');
    }
    return habia;
  }

  abrirMenu() {
    if (this.modo === 'portada') return;
    this._cerrarPopovers();
    this.cerrarModalEdificio();
    this.dom.menuJuego.hidden = false;
    this.dom.btnMenu.setAttribute('aria-expanded', 'true');
    this.sonido.actualizarMotor(false, 0, false);
    this.dom.menuCerrar.focus({ preventScroll: true });
  }

  cerrarMenu() {
    if (this.dom.menuJuego.hidden) return;
    this.dom.menuJuego.hidden = true;
    this.dom.btnMenu.setAttribute('aria-expanded', 'false');
    this.dom.btnMenu.focus({ preventScroll: true });
  }

  _manejarEscape() {
    if (this._cerrarPopovers()) return;
    if (!this.dom.modalEdificio.hidden) this.cerrarModalEdificio();
    else if (!this.dom.menuJuego.hidden) this.cerrarMenu();
    else this.abrirMenu();
  }

  ciclarPresetCamara() {
    if (this.modo !== 'explorador') return;
    this.indicePresetCam = (this.indicePresetCam + 1) % PRESETS_CAMARA.length;
    const preset = PRESETS_CAMARA[this.indicePresetCam];
    gsap.to(this.camExplorador, {
      pitch: preset.pitchBase,
      duration: 0.48,
      ease: 'power3.out',
      overwrite: true,
    });
    gsap.to(this, {
      zoomExplorador: 1.0,
      duration: 0.48,
      ease: 'power3.out',
      overwrite: 'auto',
    });
    this._actualizarEtiquetaCamara();
    this._mostrarToast(`Cámara: ${preset.nombre}`);
  }

  _actualizarEtiquetaCamara() {
    if (!this.dom.btnCamara) return;
    const preset = PRESETS_CAMARA[this.indicePresetCam];
    this.dom.btnCamara.textContent = this.esMovil ? 'Cámara' : preset.nombre;
  }

  _zoomCamaraExplorador(deltaY) {
    const paso = deltaY > 0 ? 1.09 : 0.91;
    this.zoomExplorador = THREE.MathUtils.clamp(this.zoomExplorador * paso, 0.62, 1.85);
  }

  _poblarPortada() {
    const cont = this.dom.listaCiudades;
    cont.innerHTML = '';
    const formato = new Intl.NumberFormat('es-CO');

    for (const ciudad of this.indice.ciudades || []) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'tarjeta-ciudad';
      btn.dataset.ciudad = ciudad.id;

      const encabezado = document.createElement('div');
      encabezado.className = 'tarjeta-ciudad-top';

      const nombre = document.createElement('span');
      nombre.className = 'tarjeta-ciudad-nombre';
      nombre.textContent = ciudad.nombre;

      const tecla = document.createElement('span');
      tecla.className = 'tarjeta-ciudad-tecla';
      tecla.textContent = ciudad.atajo || '';
      encabezado.append(nombre, tecla);

      const badge = document.createElement('span');
      badge.className = 'tarjeta-ciudad-origen';
      badge.textContent = ciudad.origen?.nombre || '';

      const desc = document.createElement('p');
      desc.className = 'tarjeta-ciudad-desc';
      desc.textContent = ciudad.descripcion || '';

      const cifras = document.createElement('div');
      cifras.className = 'tarjeta-ciudad-cifras';
      cifras.innerHTML = `
        <span><strong>${escaparHtml(formato.format(ciudad.celdas))}</strong> celdas</span>
        <span><strong>${escaparHtml(formato.format(ciudad.edificios))}</strong> edificios</span>
      `;

      btn.append(encabezado, badge, desc, cifras);
      btn.addEventListener('click', () => this.cargarMunicipio(ciudad.id));
      cont.appendChild(btn);
    }
  }

  abrirPortada() {
    this._cancelarAnimacionPuerta();
    this.cerrarMenu();
    this._cerrarPopovers();
    this.sonido.actualizarMotor(false, 0, false);
    this.cerrarModalEdificio();
    this.dom.portada.hidden = false;
    this.dom.hud.hidden = true;
    this.modo = 'portada';
    this.controls.enabled = false;
  }

  _seleccionarPorAtajo(num) {
    if (!this.indice || !this.indice.ciudades) return;
    const encontrada = this.indice.ciudades.find((c) => String(c.atajo) === String(num));
    if (encontrada) {
      this.cargarMunicipio(encontrada.id);
    }
  }

  async cargarMunicipio(ciudadId) {
    if (!this.mundo) {
      this._ciudadEnEspera = ciudadId;
      return;
    }
    if (this._abortCiudad) this._abortCiudad.abort();
    this._abortCiudad = new AbortController();
    const signal = this._abortCiudad.signal;

    this._cancelarAnimacionPuerta();
    this._limpiarNpcsExpulsados();
    this.vehiculoEstacionado = null;
    this.estiloAutoActual = { ...ESTILO_SPARK_BASE };
    this.personajes.aplicarEstiloAuto(this.estiloAutoActual);
    this.personajes.cerrarPuertaAuto(0.01);
    this.sonido.actualizarMotor(false, 0, false);

    this.cerrarModalEdificio();
    this.cerrarMenu();
    this._cerrarPopovers();
    this.transicion = null;
    this.dom.portada.hidden = true;
    const ficha = this.indice?.ciudades?.find((c) => c.id === ciudadId);
    const nombre = ficha?.nombre || ciudadId;
    this._iniciarCarga(ciudadId, nombre);

    try {
      this.pantallaCarga.progreso(0.02, `Cargando el mapa de ${nombre}…`);
      const [manifest, minimapa] = await Promise.all([
        conReintento((s) => cargarManifest(ciudadId, './datos', s), { signal }),
        conReintento((s) => cargarMinimapa(ciudadId, './datos', s), { signal }).catch((err) => {
          if (signal.aborted) throw err;
          console.warn('No se pudo cargar el minimapa:', err);
          return null;
        }),
      ]);
      if (signal.aborted) return;

      this.manifest = manifest;
      this.ciudadActual = ciudadId;
      this._reiniciarPoblacion();
      this.mundo.configurarMunicipio(manifest);
      this.mundo.sitios = this.sitios;
      this.sitios.configurar(ciudadId, this.calidad);
      await this.nomenclatura.configurar(ciudadId);
      this.mundo.establecerAmbienteLuz(this.ambiente);
      this.minimapa.cargarDatos(minimapa, manifest.puntos || []);
      this._destinoPendiente = false;
      this._poblarPuntosClave();

      this.vehiculo = 'a_pie';
      this.personajes.seleccionar('a_pie', { animarPop: false, mantenerAutoVisible: false });
      this._sincronizarBotonesVehiculo();
      this.indicePresetCam = 0;
      this.zoomExplorador = 1.0;
      this._actualizarEtiquetaCamara();

      this.jugador.x = 0;
      this.jugador.z = 0;
      this.jugador.y = 0;
      this.jugador.yaw = 0;
      this.jugador.velocidadActual = 0;
      this.camExplorador.yaw = 0;
      this.camExplorador.pitch = PRESETS_CAMARA[0].pitchBase;
      this._actualizarHudMunicipio();

      this.modo = 'explorador';
      await this._prepararZona(0, 0, signal, { desde: 0.08 });
      if (signal.aborted) return;
      this._terminarCarga();
      this._mostrarRotulo(manifest.nombre);
    } catch (err) {
      if (signal.aborted || (err && err.name === 'AbortError')) return;
      this.cargando = false;
      this.mundo.establecerModoCarga(false);
      this.entrada.establecerHabilitado(true);
      this.pantallaCarga.ocultar(true);
      this._mostrarToast(`Error cargando ${nombre}: ${err.message}`);
      this.abrirPortada();
    }
  }

  _reiniciarPoblacion() {
    this.trafico?.reiniciar();
    this.peatones?.reiniciar();
    this.ciclistas?.reiniciar();
    this.estacionados?.reiniciar();
    this.fauna?.reiniciar();
    this.sitios?.descargar();
    this.nomenclatura?.limpiarMallas();
  }

  _iniciarCarga(ciudadId, titulo, lema) {
    this.cargando = true;
    clearTimeout(this._respaldoOcultar);
    this._cuadrosParaOcultar = 0;
    this._inicioCarga = performance.now();
    this._fasesCarga = {};
    this.dom.hud.hidden = true;
    this.dom.rotuloCiudad.hidden = true;
    this.entrada.establecerHabilitado(false);
    this.controls.enabled = false;
    this.mundo.establecerModoCarga(true);
    this.pantallaCarga.mostrar(ciudadId, titulo, lema);
  }

  _terminarCarga() {
    this.mundo.establecerModoCarga(false);
    this.cargando = false;
    this._ultimoMsBucle = performance.now();
    this._reloj.getDelta();
    this.ultimaCarga = { totalMs: Math.round(performance.now() - this._inicioCarga), fases: this._fasesCarga };
    this.pantallaCarga.progreso(1, '¡Listo!');
    // La pantalla se retira cuando ya se presentaron cuadros del mapa.
    this._cuadrosParaOcultar = 2;
    clearTimeout(this._respaldoOcultar);
    this._respaldoOcultar = setTimeout(() => this._retirarPantallaCarga(), 1500);
    this._cargarEnSegundoPlano();
  }

  _retirarPantallaCarga() {
    clearTimeout(this._respaldoOcultar);
    this._cuadrosParaOcultar = 0;
    if (this.cargando || this.modo === 'portada') return;
    this.controls.enabled = this.modo === 'aereo';
    this.entrada.establecerHabilitado(true);
    this.dom.hud.hidden = false;
    this.pantallaCarga.ocultar();
  }

  /** Prepara una zona completa antes de mostrarla. */
  async _prepararZona(x, z, signal, { desde = 0 } = {}) {
    const pc = this.pantallaCarga;
    const nombre = this.manifest.nombre;
    const avance = (f, texto) => pc.progreso(desde + (1 - desde) * f, texto);
    let t0 = performance.now();
    const fase = (k) => { this._fasesCarga[k] = Math.round(performance.now() - t0); t0 = performance.now(); };
    const aereo = this.modo === 'aereo';

    // 1. Las 9 celdas alrededor del punto de aparición.
    const textoMapa = `Cargando el mapa de ${nombre}…`;
    avance(0, textoMapa);
    await esperarPintado();
    this.mundo.actualizarCentro(x, z, true, 1);
    await this.mundo.esperarCeldas(this.mundo.celdasEnRadio(x, z, 1), (f, n, tot) => avance(0.28 * f, `${textoMapa} ${n}/${tot}`), 30000, signal);
    if (signal.aborted) return;
    fase('celdasIniciales');

    // 2. Avatar, vehículos principales y algunos peatones.
    avance(0.28, 'Preparando al personaje…');
    await conLimite(this.personajes.avatarListo, 32000);
    avance(0.32, 'Preparando vehículos…');
    await conLimite(this.trafico.promesaBase, 32000);
    avance(0.37, 'Preparando peatones…');
    await conLimite(this.peatones.promesaBase, 32000);
    if (signal.aborted) return;
    fase('modelos');

    // El punto de aparición se decide aquí para construir el radio visible a su alrededor.
    if (!aereo) {
      const libre = this.mundo.buscarViaLibreCercana(x, z, true);
      this.jugador.x = libre.x;
      this.jugador.z = libre.z;
      this.jugador.y = this.mundo.alturaSuperficie(libre.x, libre.z, true);
      this._orientarSegunVia(libre);
      x = libre.x;
      z = libre.z;
    }

    // 3. Resto del radio visible, bloques, árboles y mobiliario.
    const textoBarrios = 'Construyendo barrios, árboles y calles…';
    avance(0.4, textoBarrios);
    this.mundo.actualizarCentro(x, z, true);
    await this.mundo.esperarCeldas(this.mundo.celdasEnRadio(x, z), (f, n, tot) => avance(0.4 + 0.32 * f, `${textoBarrios} ${n}/${tot}`), 45000, signal);
    if (signal.aborted) return;

    if (aereo) {
      const y = this.mundo.alturaTerreno(x, z);
      this._vaciarInerciaOrbit();
      this.controls.target.set(x, y, z);
      this.camara.position.set(x, y + 320, z + 360);
      this.camara.lookAt(this.controls.target);
      this.controls.update();
    } else {
      this.establecerModo('explorador');
      this.controls.enabled = false;
      this._ajustarAparicionInicial();
      const c = this.mundo.proyeccion.celdaDe(this.jugador.x, this.jugador.z);
      if (c.cx !== this.mundo.ultimoCentroCx || c.cz !== this.mundo.ultimoCentroCz) {
        this.mundo.actualizarCentro(this.jugador.x, this.jugador.z, true);
        await this.mundo.esperarCeldas(this.mundo.celdasEnRadio(this.jugador.x, this.jugador.z), null, 20000, signal);
        if (signal.aborted) return;
      }
      this._actualizarExplorador(0.001);
      this._colocarCamaraExploradorInmediata();
    }
    this.camara.updateMatrixWorld(true);
    this.cielo.mesh.position.copy(this.camara.position);
    const celdaM = this.manifest.proyeccion.celda || 256;
    const cam = this.camara.position;
    const alturaCam = Math.max(0, cam.y - this.mundo.alturaTerreno(cam.x, cam.z));
    const distCerca = (this.calidad.distCerca || 300) + alturaCam * 0.6;
    while (this.mundo.bloques.actualizar(cam.x, cam.z, celdaM, distCerca, 40)) {
      await esperarPintado();
      if (signal.aborted) return;
    }
    this.mundo.actualizarEtiquetas(this.camara, aereo || this.vehiculo === 'avioneta', true);
    this._forzarLod = false;
    fase('radioVisible');

    // 4. Compilar materiales, subir texturas y dibujar un cuadro de calentamiento.
    avance(0.76, 'Preparando materiales y texturas…');
    await esperarPintado();
    await this._calentarRender(signal, (f) => avance(0.76 + 0.12 * f));
    if (signal.aborted) return;
    fase('materiales');

    // 5. Colocar al jugador y poblar la zona.
    avance(0.9, 'Llenando las calles de vida…');
    await new Promise((r) => setTimeout(r, 0));
    if (!aereo) {
      this._ajustarAparicionInicial();
      this._actualizarExplorador(0.001);
      this._colocarCamaraExploradorInmediata();
    }
    const foco = this._obtenerFoco();
    this.estacionados.actualizar(foco.x, foco.z);
    this.trafico.poblarInicial(foco.x, foco.z, Math.ceil(this.trafico.objetivoActivos * 0.75));
    avance(0.94);
    await new Promise((r) => setTimeout(r, 0));
    this._sincronizarColisiones();
    this.peatones.poblarInicial(foco.x, foco.z, Math.min(14, Math.ceil(this.peatones.objetivoActivos * 0.6)));
    this._sincronizarColisiones();
    if (!aereo && this._ubicarAvatarLibre()) {
      this._actualizarExplorador(0.001);
      this._colocarCamaraExploradorInmediata();
    }
    this.peatones.actualizar(0.016, foco.x, foco.z, aereo ? null : this.jugador, aereo ? 320 : 10);
    this.mundo.actualizarSemaforos(this._tiempoTotal);
    this._ajustarPlanoCercano();
    this._actualizarLuzYSombras();
    this.mundo.actualizarEtiquetas(this.camara, aereo || this.vehiculo === 'avioneta', true);
    if (this.renderizador.shadowMap.enabled) this.renderizador.shadowMap.needsUpdate = true;
    this.post.renderizar(0.016);
    this._actualizarTelemetria();
    fase('poblacion');
  }

  _compilarEscena() {
    const r = this.renderizador;
    const previo = r.getRenderTarget();
    // Compilar con el mismo destino que usa el postprocesado para no repetir el trabajo.
    const destino = this.post?.activo ? this.post.composer?.inputBuffer || null : null;
    r.setRenderTarget(destino);
    const paralelo = r.compileAsync && r.extensions.has('KHR_parallel_shader_compile');
    const prom = paralelo ? r.compileAsync(this.escena, this.camara) : Promise.resolve(r.compile(this.escena, this.camara));
    r.setRenderTarget(previo);
    return prom;
  }

  async _calentarRender(signal, alAvanzar) {
    const r = this.renderizador;
    const texturas = new Set();
    for (const tex of Object.values(this.texturas || {})) if (tex?.isTexture) texturas.add(tex);
    this.escena.traverse((o) => {
      const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
      for (const m of mats) {
        for (const k of ['map', 'normalMap', 'roughnessMap', 'emissiveMap', 'bumpMap', 'alphaMap']) {
          if (m[k]?.isTexture) texturas.add(m[k]);
        }
      }
    });
    let i = 0;
    let t0 = performance.now();
    for (const tex of texturas) {
      if (!tex.isRenderTargetTexture && tex.image) r.initTexture(tex);
      i++;
      if (performance.now() - t0 > 30) {
        alAvanzar(0.4 * (i / texturas.size));
        await esperarPintado();
        if (signal.aborted) return;
        t0 = performance.now();
      }
    }
    alAvanzar(0.4);
    this._ajustarPlanoCercano();
    this._actualizarLuzYSombras();
    // Un peatón y un vehículo de muestra compilan sus materiales antes de poblar la zona.
    const foco = this._obtenerFoco();
    this.peatones.poblarInicial(foco.x, foco.z, 1);
    this.trafico.poblarInicial(foco.x, foco.z, 1);
    await conLimite(this._compilarEscena(), 12000);
    if (signal.aborted) return;
    alAvanzar(0.85);
    await esperarPintado();
    if (r.shadowMap.enabled) r.shadowMap.needsUpdate = true;
    this.post.renderizar(0.016);
    alAvanzar(1);
  }

  /** Animales y modelos poco usados llegan después, de uno en uno. */
  async _cargarEnSegundoPlano() {
    if (this._fondoIniciado) return;
    this._fondoIniciado = true;
    const pausa = (ms) => new Promise((res) => setTimeout(res, ms));
    await pausa(800);
    const tareas = [
      () => this.ciclistas.cargarModelos(),
      async () => { await Promise.all(this.fauna.tareasFondo().map((t) => t())); this.fauna.habilitar(); },
      () => Promise.all(this.trafico.tareasFondo().map((t) => t())),
      () => Promise.all(this.peatones.modelosSecundarios().map((t) => t())),
      () => cargarVehiculoGLB('auto_camioneta'),
    ];
    for (const tarea of tareas) {
      while (this.cargando) await pausa(300);
      try { await tarea(); } catch { /* Un modelo secundario que falla no detiene el juego. */ }
      await pausa(60);
    }
  }

  _mostrarRotulo(nombre) {
    const r = this.dom.rotuloCiudad;
    this.dom.rotuloNombre.textContent = nombre;
    r.hidden = true;
    void r.offsetWidth;
    r.hidden = false;
    clearTimeout(this._rotuloTimer);
    this._rotuloTimer = setTimeout(() => (r.hidden = true), 3300);
  }

  _orientarSegunVia(libre) {
    if (libre.yaw === undefined) return;
    let yaw = libre.yaw;
    const dif = Math.atan2(Math.sin(yaw - this.camExplorador.yaw), Math.cos(yaw - this.camExplorador.yaw));
    if (Math.abs(dif) > Math.PI / 2) yaw += Math.PI;
    this.jugador.yaw = yaw;
    this.camExplorador.yaw = yaw;
  }

  _ajustarAparicionInicial() {
    if (!this.manifest) return;
    const libre = this.mundo.buscarViaLibreCercana(this.jugador.x, this.jugador.z, true);
    this.jugador.x = libre.x;
    this.jugador.z = libre.z;
    this.jugador.y = this.mundo.alturaSuperficie(libre.x, libre.z, true);
    this._orientarSegunVia(libre);
    this._ubicarAvatarLibre();
    if (this.modo === 'explorador') {
      this._colocarCamaraExploradorInmediata();
    }
  }

  _vehiculoPropioColision() {
    if (this.vehiculoEstacionado) return this.vehiculoEstacionado;
    if (this.modo === 'explorador' && this.vehiculo === 'auto') {
      const o = this._autoCol || (this._autoCol = {});
      o.x = this.jugador.x; o.y = this.jugador.y; o.z = this.jugador.z; o.yaw = this.jugador.yaw;
      o.vel = Math.max(0, this.jugador.velocidadActual);
      o.estilo = this.estiloAutoActual;
      return o;
    }
    return null;
  }

  /** Impide saltar entre los niveles del intercambiador por un borde cerrado. */
  _limitarDesnivel(x, z, destino) {
    const paso = this.mundo.pasoElevado?.(destino.x, destino.z);
    if (!paso) return destino;
    const y = this.mundo.alturaSuperficie(x, z, true, this.jugador.y);
    const ny = this.mundo.alturaSuperficie(destino.x, destino.z, true, y);
    if (Math.abs(ny - y) > 0.9 + Math.hypot(destino.x - x, destino.z - z)) { destino.x = x; destino.z = z; }
    return destino;
  }

  _sincronizarColisiones() {
    if (!this.colisiones) return;
    const f = this._obtenerFoco();
    this.colisiones.sincronizar(f.x, f.z);
  }

  /** Saca al avatar a pie de cualquier obstáculo y lo deja en el punto libre más cercano. */
  _ubicarAvatarLibre() {
    if (!this.colisiones || this.vehiculo !== 'a_pie' || this._enAnimacionPuerta || this.mundo.celdas.size === 0) return false;
    this._sincronizarColisiones();
    const j = this.jugador;
    if (!this.colisiones.ocupa(j.x, j.z, RADIO_AVATAR, j.y)) return false;
    const l = this.colisiones.puntoLibre(j.x, j.z, RADIO_AVATAR, j.y);
    j.x = l.x;
    j.z = l.z;
    j.y = this.mundo.alturaSuperficie(l.x, l.z, true, j.y);
    return true;
  }

  _actualizarHudMunicipio() {
    if (!this.manifest) return;
    this.dom.hudNombreCiudad.textContent = this.manifest.nombre;
  }

  _poblarPuntosClave() {
    const cont = this.dom.listaPuntos;
    cont.innerHTML = '';
    for (const pt of this.manifest?.puntos || []) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'chip-punto';
      btn.textContent = pt.nombre;
      btn.addEventListener('click', () => this.irAPuntoClave(pt));
      cont.appendChild(btn);
    }
  }

  irAPuntoClave(pt) {
    if (!this.manifest || !pt || this.cargando) return;
    this._cancelarAnimacionPuerta();
    this.cerrarModalEdificio();
    this.cerrarMenu();
    this.transicion = null;

    const faltan = this.mundo.celdasEnRadio(pt.x, pt.z).filter((c) => !this.mundo.celdas.has(c.clave)).length;
    const c0 = this.mundo.proyeccion.celdaDe(pt.x, pt.z);
    const lejos = Math.max(Math.abs(c0.cx - (this.mundo.ultimoCentroCx ?? c0.cx)), Math.abs(c0.cz - (this.mundo.ultimoCentroCz ?? c0.cz)));
    if (!this.mundo.celdas.has(`${c0.cx}_${c0.cz}`) || (lejos >= 2 && faltan > 0)) {
      this._viajarConCarga(pt);
      return;
    }

    if (this.modo === 'aereo') {
      const y = this.mundo.alturaTerreno(pt.x, pt.z);
      this._vaciarInerciaOrbit();
      this.controls.target.set(pt.x, y, pt.z);
      this.camara.position.set(pt.x, y + 320, pt.z + 360);
      this.camara.lookAt(this.controls.target);
      this.controls.update();
      this.mundo.actualizarCentro(pt.x, pt.z, true);
    } else {
      this.mundo.actualizarCentro(pt.x, pt.z, true);
      const c = this.mundo.proyeccion.celdaDe(pt.x, pt.z);
      this._destinoPendiente = !this.mundo.celdas.has(`${c.cx}_${c.cz}`);
      const libre = this._destinoPendiente
        ? this.mundo.limitarAlMapa(pt.x, pt.z, 18)
        : this.mundo.buscarViaLibreCercana(pt.x, pt.z, true);
      this.jugador.x = libre.x;
      this.jugador.z = libre.z;
      this.jugador.y = this.mundo.alturaSuperficie(libre.x, libre.z, true);
      this._orientarSegunVia(libre);
      this.jugador.velocidadActual = 0;
      this.jugador.anguloDireccion = 0;
      this._ubicarAvatarLibre();
      this._colocarCamaraExploradorInmediata();
    }
    this._mostrarToast(`Ubicado en ${pt.nombre}`);
  }

  async _viajarConCarga(pt) {
    const signal = this._abortCiudad?.signal || new AbortController().signal;
    this._limpiarNpcsExpulsados();
    this._iniciarCarga(this.ciudadActual, pt.nombre, `Viajando por ${this.manifest.nombre}`);
    this._reiniciarPoblacion();
    this._destinoPendiente = false;
    const destino = this.mundo.limitarAlMapa(pt.x, pt.z, 18);
    if (this.modo !== 'aereo') {
      this.jugador.x = destino.x;
      this.jugador.z = destino.z;
      this.jugador.velocidadActual = 0;
      this.jugador.anguloDireccion = 0;
    }
    try {
      await this._prepararZona(destino.x, destino.z, signal);
    } catch (err) {
      console.warn('No se pudo preparar el destino:', err);
    }
    if (signal.aborted) return;
    this._terminarCarga();
    this._mostrarToast(`Ubicado en ${pt.nombre}`);
  }

  establecerModo(nuevoModo) {
    if (!this.manifest) return;
    this._cancelarAnimacionPuerta();
    this.modo = nuevoModo;
    this.transicion = null;
    const esAereo = nuevoModo === 'aereo';

    if (!esAereo) {
      this.cerrarModalEdificio();
    } else {
      this.sonido.actualizarMotor(false, 0, false);
    }

    this.controls.enabled = esAereo;
    this.personajes.raiz.visible = !esAereo && this.vehiculo !== 'auto';
    this.personajes.autoGrupo.visible =
      !esAereo && (this.vehiculo === 'auto' || Boolean(this.vehiculoEstacionado));
    this.dom.barraAerea.hidden = !esAereo;
    this.dom.barraVehiculos.hidden = esAereo;
    if (this.dom.filaVelocidad) {
      this.dom.filaVelocidad.hidden = esAereo;
    }
    this.dom.btnModo.textContent = esAereo ? 'Explorar' : 'Vista aérea';
    this._actualizarControlesMovil();
    this._actualizarAtmosfera();

    if (esAereo) {
      this.camara.fov = 55;
      this.camara.updateProjectionMatrix();
      const y = this.mundo.alturaTerreno(this.jugador.x, this.jugador.z);
      this._vaciarInerciaOrbit();
      this.controls.target.set(this.jugador.x, y, this.jugador.z);
      this.camara.position.set(this.jugador.x, y + 400, this.jugador.z + 450);
      this.camara.lookAt(this.controls.target);
      this.controls.update();
      this.mundo.actualizarCentro(this.jugador.x, this.jugador.z, true);
    } else {
      if (this.vehiculo !== 'avioneta') {
        const libre = this.mundo.buscarViaLibreCercana(this.jugador.x, this.jugador.z, false);
        this.jugador.x = libre.x;
        this.jugador.z = libre.z;
      }
      this.jugador.y = this.mundo.alturaSuperficie(this.jugador.x, this.jugador.z, true);
      this._ubicarAvatarLibre();
      this._colocarCamaraExploradorInmediata();
      this.mundo.actualizarCentro(this.jugador.x, this.jugador.z, true);
    }
  }

  _alternarModo() {
    if (this.modo === 'portada') return;
    this.establecerModo(this.modo === 'aereo' ? 'explorador' : 'aereo');
  }

  /** Termina de inmediato cualquier animación de entrada o salida en curso. */
  _cancelarAnimacionPuerta() {
    for (const id of this._secuenciaPuertaTimers) {
      clearTimeout(id);
    }
    this._secuenciaPuertaTimers.length = 0;
    gsap.killTweensOf(this.jugador);
    const finalizar = this._finalizarPuerta;
    this._finalizarPuerta = null;
    if (this._enAnimacionPuerta && finalizar) finalizar();
    this._enAnimacionPuerta = false;
  }

  _limpiarNpcsExpulsados() {
    for (const npc of this._npcsExpulsados) {
      npc.disponer();
    }
    this._npcsExpulsados.length = 0;
  }

  _programarPasoPuerta(ms, fn) {
    const id = setTimeout(() => {
      const idx = this._secuenciaPuertaTimers.indexOf(id);
      if (idx >= 0) this._secuenciaPuertaTimers.splice(idx, 1);
      fn();
    }, ms);
    this._secuenciaPuertaTimers.push(id);
  }

  _buscarObjetivoVehiculoCercano() {
    if (this.modo !== 'explorador' || this.vehiculo === 'auto' || this.vehiculo === 'avioneta') {
      return null;
    }
    let mejorTrafico = null;
    if (this.trafico) {
      mejorTrafico = this.trafico.buscarVehiculoCercano(this.jugador.x, this.jugador.z, 11.5, this.jugador.y);
    }
    let mejorEstacionado = null;
    if (this.vehiculoEstacionado) {
      const dEst = Math.hypot(
        this.vehiculoEstacionado.x - this.jugador.x,
        this.vehiculoEstacionado.z - this.jugador.z
      );
      if (dEst <= 8.5 && !(Math.abs(this.vehiculoEstacionado.y - this.jugador.y) > 3 && this.mundo.pasoElevado?.(this.jugador.x, this.jugador.z))) {
        mejorEstacionado = { ...this.vehiculoEstacionado, distancia: dEst };
      }
    }
    let mejorCalle = null;
    if (this.estacionados) {
      mejorCalle = this.estacionados.buscarCercano(this.jugador.x, this.jugador.z, 8.5);
    }
    const candidatos = [];
    if (mejorTrafico) candidatos.push({ origen: 'trafico', datos: mejorTrafico, distancia: mejorTrafico.distancia });
    if (mejorEstacionado) candidatos.push({ origen: 'estacionado', datos: mejorEstacionado, distancia: mejorEstacionado.distancia });
    if (mejorCalle) candidatos.push({ origen: 'calle', datos: mejorCalle, distancia: mejorCalle.distancia });
    candidatos.sort((a, b) => a.distancia - b.distancia);
    return candidatos[0] || null;
  }

  _manejarAccionVehiculo() {
    if (this.modo !== 'explorador' || this._enAnimacionPuerta) return;
    this.sonido.desbloquear();

    if (this.vehiculo === 'auto') {
      this._iniciarSalidaVehiculo();
      return;
    }

    const objetivo = this._buscarObjetivoVehiculoCercano();
    if (objetivo) {
      this._iniciarEntradaVehiculo(objetivo);
      return;
    }

    if (this.vehiculo === 'bicicleta') {
      this.cambiarVehiculo('a_pie');
      return;
    }

    this._mostrarToast('Acércate a un vehículo o elige Auto para conducir.');
  }

  _iniciarEntradaVehiculo(objetivo) {
    if (this._enAnimacionPuerta) return;
    this.sonido.desbloquear();
    this._enAnimacionPuerta = true;
    this.jugador.velocidadActual = 0;

    let cx = this.jugador.x;
    let cz = this.jugador.z;
    let cy = this.jugador.y;
    let cyaw = this.jugador.yaw;
    let estilo = { ...ESTILO_SPARK_BASE };
    let esRoboTrafico = false;

    if (objetivo.origen === 'trafico' && this.trafico) {
      const capturado = this.trafico.extraerVehiculoCercano(this.jugador.x, this.jugador.z, 12.0, this.jugador.y);
      if (!capturado) {
        this._enAnimacionPuerta = false;
        return;
      }
      cx = capturado.x;
      cz = capturado.z;
      cy = capturado.y ?? this.mundo.alturaSuperficie(cx, cz, true, capturado.y);
      cyaw = capturado.yaw;
      estilo = {
        nombre: capturado.nombre,
        perfil: capturado.perfil,
        color: capturado.color,
        velMax: capturado.velMax || 20,
        esTaxi: Boolean(capturado.esTaxi),
        flota: capturado.flota || FLOTA_POR_TIPO[capturado.tipo] || null,
      };
      esRoboTrafico = true;
    } else if (objetivo.origen === 'estacionado' && this.vehiculoEstacionado) {
      cx = this.vehiculoEstacionado.x;
      cz = this.vehiculoEstacionado.z;
      cy = this.vehiculoEstacionado.y ?? this.mundo.alturaSuperficie(cx, cz, true, this.vehiculoEstacionado.y);
      cyaw = this.vehiculoEstacionado.yaw;
      estilo = { ...this.vehiculoEstacionado.estilo };
    } else if (objetivo.origen === 'calle' && this.estacionados) {
      const tomado = this.estacionados.extraerCercano(this.jugador.x, this.jugador.z, 9.0);
      if (!tomado) {
        this._enAnimacionPuerta = false;
        return;
      }
      cx = tomado.x;
      cz = tomado.z;
      cy = tomado.y ?? this.mundo.alturaSuperficie(cx, cz, true);
      cyaw = tomado.yaw;
      estilo = { ...(tomado.estilo || estiloEstacionado(tomado)) };
    } else {
      // Colocar el Spark GT junto al jugador (puerta del conductor mirando hacia el llanero)
      const derX = Math.cos(this.jugador.yaw);
      const derZ = -Math.sin(this.jugador.yaw);
      const libre = this.mundo.resolverColision2D(
        this.jugador.x + derX * 2.05,
        this.jugador.z + derZ * 2.05,
        1.45
      );
      const paso = this.mundo.pasoElevado?.(libre.x, libre.z);
      if (paso) {
        paso.colision(this.jugador.x, this.jugador.z, libre.x, libre.z, 1.35, this.jugador.y, libre);
      }
      cx = libre.x;
      cz = libre.z;
      cy = this.mundo.alturaSuperficie(cx, cz, true, this.jugador.y);
      cyaw = this.jugador.yaw;
      estilo = { ...ESTILO_SPARK_BASE };
    }

    // Mostrar al jugador a pie al lado del vehículo mientras abre la puerta
    this.vehiculo = 'a_pie';
    this.personajes.aplicarEstiloAuto(estilo);
    this.personajes.colocarAutoMundo(cx, cy, cz, cyaw, true);
    this.personajes.seleccionar('a_pie', { animarPop: false, mantenerAutoVisible: true });
    this.personajes.raiz.visible = true;
    if (this.dom.btnAccionVehiculo) this.dom.btnAccionVehiculo.hidden = true;

    // Si es un vehículo tomado del tráfico, sacar al conductor anterior y hacerlo correr
    if (esRoboTrafico) {
      const npc = crearNpcExpulsado(
        this.escena,
        cx,
        cy,
        cz,
        cyaw,
        this.entornoRT?.texture || null
      );
      this._npcsExpulsados.push(npc);
      this.sonido.reproducirBocina(estilo.perfil, 0.22, 0.22);
      this._mostrarToast(`Tomaste un ${estilo.nombre} · Pulsa F o Salir para bajarte`);
    } else {
      this._mostrarToast(`Subiendo a ${estilo.nombre}…`);
    }

    // Punto exterior justo frente a la puerta del conductor (-X local del vehículo)
    const izqX = -Math.cos(cyaw);
    const izqZ = Math.sin(cyaw);
    const puertaX = cx + izqX * 1.62;
    const puertaZ = cz + izqZ * 1.62;
    const yawHaciaCabina = Math.atan2(-(cx - puertaX), -(cz - puertaZ));

    const esMoto = estilo.perfil === 'moto' || estilo.flota === 'moto';
    // Paso 1: abrir puerta + caminar hacia la puerta abierta
    if (!esMoto) {
      this.personajes.abrirPuertaAuto(1.14, 0.28);
      this.sonido.reproducirPuerta(true);
    }
    gsap.to(this.jugador, {
      x: puertaX,
      z: puertaZ,
      yaw: yawHaciaCabina,
      duration: 0.24,
      ease: 'power2.out',
      onUpdate: () => {
        this.jugador.y = this.mundo.alturaSuperficie(this.jugador.x, this.jugador.z, true, cy);
      },
    });

    // Paso 2: ingresar a la cabina del conductor
    this._programarPasoPuerta(250, () => {
      gsap.to(this.jugador, {
        x: cx,
        z: cz,
        duration: 0.25,
        ease: 'power2.inOut',
        onUpdate: () => {
          this.jugador.y = this.mundo.alturaSuperficie(this.jugador.x, this.jugador.z, true, this.jugador.y);
        },
      });
    });

    // Paso 3: sentarse al timón y encender el motor
    const finalizar = () => {
      this._finalizarPuerta = null;
      gsap.killTweensOf(this.jugador);
      this.estiloAutoActual = estilo;
      this.vehiculoEstacionado = null;
      this.vehiculo = 'auto';
      this.jugador.x = cx;
      this.jugador.z = cz;
      this.jugador.y = cy;
      this.jugador.yaw = cyaw;
      this.jugador.velocidadActual = 0;
      this.jugador.anguloDireccion = 0;
      this.jugador.pitchAuto = 0;
      this.jugador.rollAuto = 0;

      this.personajes.raiz.visible = false;
      this.personajes.seleccionar('auto', { animarPop: false, mantenerAutoVisible: true });
      if (!esMoto) this.personajes.cerrarPuertaAuto(0.24);

      this._enAnimacionPuerta = false;
      this._sincronizarBotonesVehiculo();
      this._actualizarControlesMovil();
      this._actualizarAtmosfera();
      if (this.dom.velVehiculo) this.dom.velVehiculo.textContent = estilo.nombre;
    };
    this._finalizarPuerta = finalizar;
    this._programarPasoPuerta(520, () => {
      finalizar();
      if (!esMoto) this.sonido.reproducirPuerta(false);
      this.sonido.reproducirArranque();
    });
  }

  _iniciarSalidaVehiculo() {
    if (this._enAnimacionPuerta || this.vehiculo !== 'auto') return;
    this.sonido.desbloquear();
    this._enAnimacionPuerta = true;
    this.jugador.velocidadActual = 0;
    this.jugador.anguloDireccion = 0;
    this.sonido.actualizarMotor(false, 0, false);

    const cx = this.jugador.x;
    const cz = this.jugador.z;
    const cy = this.mundo.alturaSuperficie(cx, cz, true, this.jugador.y);
    const cyaw = this.jugador.yaw;

    // Dejar el vehículo estacionado exactamente sobre la superficie
    this.vehiculoEstacionado = {
      x: cx,
      y: cy,
      z: cz,
      yaw: cyaw,
      estilo: { ...this.estiloAutoActual },
    };
    this.personajes.colocarAutoMundo(
      cx,
      cy,
      cz,
      cyaw,
      true,
      this.jugador.pitchAuto || 0,
      this.jugador.rollAuto || 0
    );

    const izqX = -Math.cos(cyaw);
    const izqZ = Math.sin(cyaw);
    this._sincronizarColisiones();
    const ancho = CAJA_FLOTA[formaVehiculoJugador(this.vehiculoEstacionado.estilo)][0];
    const fuera = Math.max(1.98, ancho + RADIO_AVATAR + 0.4);
    const salida = this.colisiones.puntoLibre(cx + izqX * fuera, cz + izqZ * fuera, RADIO_AVATAR, cy);
    const yawSalida = Math.atan2(-(salida.x - cx), -(salida.z - cz));
    const esMoto = this.estiloAutoActual?.perfil === 'moto' || this.estiloAutoActual?.flota === 'moto';

    // Paso 1: abrir la puerta del conductor
    if (!esMoto) {
      this.personajes.abrirPuertaAuto(1.14, 0.26);
      this.sonido.reproducirPuerta(true);
    }

    const bajar = () => {
      if (this.vehiculo !== 'auto') return;
      this.vehiculo = 'a_pie';
      this.personajes.seleccionar('a_pie', { animarPop: false, mantenerAutoVisible: true });
      this.personajes.raiz.visible = true;
      this.jugador.x = cx + izqX * 1.18;
      this.jugador.z = cz + izqZ * 1.18;
      this.jugador.y = this.mundo.alturaSuperficie(this.jugador.x, this.jugador.z, true, cy);
      this.jugador.yaw = yawSalida;
      this._sincronizarBotonesVehiculo();
      this._actualizarControlesMovil();
    };
    const finalizar = () => {
      this._finalizarPuerta = null;
      bajar();
      gsap.killTweensOf(this.jugador);
      this.jugador.x = salida.x;
      this.jugador.z = salida.z;
      this.jugador.y = this.mundo.alturaSuperficie(salida.x, salida.z, true, cy);
      if (!esMoto) this.personajes.cerrarPuertaAuto(0.24);
      this._enAnimacionPuerta = false;
      this._ubicarAvatarLibre();
    };
    this._finalizarPuerta = finalizar;

    // Paso 2: salir de la cabina a pie sin rozar la carrocería
    this._programarPasoPuerta(240, () => {
      bajar();
      gsap.to(this.jugador, {
        x: salida.x,
        z: salida.z,
        duration: 0.28,
        ease: 'power2.out',
        onUpdate: () => {
          this.jugador.y = this.mundo.alturaSuperficie(this.jugador.x, this.jugador.z, true, this.jugador.y);
        },
      });
    });

    // Paso 3: cerrar la puerta detrás del llanero
    this._programarPasoPuerta(530, () => {
      finalizar();
      if (!esMoto) this.sonido.reproducirPuerta(false);
      this._mostrarToast(`${this.estiloAutoActual.nombre} estacionado`);
    });
  }

  _tocarBocina() {
    this.sonido.desbloquear();
    if (this.vehiculo === 'auto') {
      this.sonido.reproducirBocina(this.estiloAutoActual?.perfil || 'auto', 0.34, 0.36);
    } else if (this.vehiculo === 'bicicleta') {
      this.sonido.reproducirBocina('bicicleta', 0.22, 0.32);
    } else if (this.vehiculo === 'avioneta') {
      this.sonido.reproducirBocina('avioneta', 0.30, 0.26);
    }
  }

  cambiarVehiculo(nuevo) {
    if (!VELOCIDADES[nuevo] || this._enAnimacionPuerta || nuevo === this.vehiculo) return;
    this.sonido.desbloquear();
    const anterior = this.vehiculo;

    // Al entrar o salir del modo auto en explorador, ejecutar la secuencia GTA de puerta
    if (this.modo === 'explorador' && nuevo === 'auto' && anterior !== 'auto') {
      if (anterior === 'avioneta') {
        const libre = this.mundo.buscarViaLibreCercana(this.jugador.x, this.jugador.z, true);
        this.jugador.x = libre.x;
        this.jugador.z = libre.z;
        this.jugador.y = this.mundo.alturaSuperficie(libre.x, libre.z, true);
        this.jugador.velocidadActual = 0;
      }
      const cercano = this._buscarObjetivoVehiculoCercano();
      this._iniciarEntradaVehiculo(cercano || { origen: 'propio' });
      return;
    }

    if (this.modo === 'explorador' && anterior === 'auto' && nuevo === 'a_pie') {
      this._iniciarSalidaVehiculo();
      return;
    }

    this.vehiculo = nuevo;
    if (anterior === 'auto' && nuevo !== 'auto') {
      this.vehiculoEstacionado = {
        x: this.jugador.x,
        y: this.mundo.alturaSuperficie(this.jugador.x, this.jugador.z, true, this.jugador.y),
        z: this.jugador.z,
        yaw: this.jugador.yaw,
        estilo: { ...this.estiloAutoActual },
      };
    }

    this.personajes.seleccionar(nuevo, { animarPop: true, mantenerAutoVisible: Boolean(this.vehiculoEstacionado) });
    this.personajes.raiz.visible = this.modo === 'explorador' && nuevo !== 'auto';
    if (this.vehiculoEstacionado) {
      const e = this.vehiculoEstacionado;
      this.personajes.colocarAutoMundo(e.x, e.y, e.z, e.yaw, this.modo === 'explorador');
    }

    if (anterior === 'avioneta' && nuevo !== 'avioneta') {
      const libre = this.mundo.buscarViaLibreCercana(this.jugador.x, this.jugador.z, true);
      this.jugador.x = libre.x;
      this.jugador.z = libre.z;
      this.jugador.y = this.mundo.alturaSuperficie(libre.x, libre.z, true);
      this.jugador.velocidadActual = 0;
    } else if (nuevo === 'avioneta') {
      this.jugador.alturaVuelo = Math.max(36, Math.min(220, this.jugador.alturaVuelo || 48));
    }

    if (nuevo !== 'auto' && nuevo !== 'avioneta') {
      this.sonido.actualizarMotor(false, 0, false);
    }
    if (nuevo === 'a_pie') this._ubicarAvatarLibre();

    this._sincronizarBotonesVehiculo();
    this._actualizarControlesMovil();
    this._actualizarAtmosfera();
  }

  _sincronizarBotonesVehiculo() {
    for (const btn of this.dom.botonesVehiculo) {
      const activo = btn.dataset.vehiculo === this.vehiculo;
      btn.classList.toggle('activo', activo);
      btn.setAttribute('aria-pressed', String(activo));
    }
  }

  _actualizarControlesMovil() {
    const enExplorador = this.modo === 'explorador';
    const enAvioneta = enExplorador && this.vehiculo === 'avioneta';
    const enAuto = enExplorador && this.vehiculo === 'auto';
    this.dom.controlesAltura.hidden = !enAvioneta;
    this.dom.btnCorrer.hidden = !(enExplorador && this.vehiculo === 'a_pie');
    // Al conducir en auto, el tablero (timón + pedales) reemplaza al joystick táctil
    this.dom.joystickWrap.hidden = !enExplorador || enAuto;
    if (this.dom.panelConduccion) {
      this.dom.panelConduccion.hidden = !enAuto;
    }
    if (this.dom.btnAccionVehiculo && (enAuto || !enExplorador)) {
      this.dom.btnAccionVehiculo.hidden = true;
    }
  }

  _aplicarHerramientaAerea(herramienta) {
    this.herramientaAerea = herramienta;
    if (this.controls) {
      if (herramienta === 'orbitar') {
        this.controls.mouseButtons = {
          LEFT: THREE.MOUSE.ROTATE,
          MIDDLE: THREE.MOUSE.DOLLY,
          RIGHT: THREE.MOUSE.PAN,
        };
        this.controls.touches = {
          ONE: THREE.TOUCH.ROTATE,
          TWO: THREE.TOUCH.DOLLY_PAN,
        };
      } else {
        this.controls.mouseButtons = {
          LEFT: THREE.MOUSE.PAN,
          MIDDLE: THREE.MOUSE.DOLLY,
          RIGHT: THREE.MOUSE.ROTATE,
        };
        this.controls.touches = {
          ONE: THREE.TOUCH.PAN,
          TWO: THREE.TOUCH.DOLLY_ROTATE,
        };
      }
    }
    this.dom.btnAereoArrastrar.classList.toggle('activo', herramienta === 'arrastrar');
    this.dom.btnAereoOrbitar.classList.toggle('activo', herramienta === 'orbitar');
    this.dom.btnAereoArrastrar.setAttribute('aria-pressed', String(herramienta === 'arrastrar'));
    this.dom.btnAereoOrbitar.setAttribute('aria-pressed', String(herramienta === 'orbitar'));
  }

  _vaciarInerciaOrbit() {
    if (!this.controls) return;
    const prev = this.controls.enableDamping;
    this.controls.enableDamping = false;
    this.controls.update();
    this.controls.enableDamping = prev;
  }

  _zoomAereo(factor) {
    if (this.modo !== 'aereo' || !this.controls) return;
    const prev = this.controls.enableDamping;
    this.controls.enableDamping = false;
    this.controls.update();

    const offset = this.camara.position.clone().sub(this.controls.target);
    const nuevaDist = THREE.MathUtils.clamp(offset.length() * factor, 40, 2600);
    offset.setLength(nuevaDist);
    this.camara.position.copy(this.controls.target).add(offset);
    this.controls.update();
    this.controls.enableDamping = prev;
  }

  orientarAlNorte() {
    if (this.modo !== 'aereo' || !this.controls) return;
    const prevDamping = this.controls.enableDamping;
    this.controls.enableDamping = false;
    this.controls.update();

    const yOrigen = this.mundo.alturaTerreno(0, 0);
    this.controls.target.set(0, yOrigen, 0);
    this.camara.position.set(0, yOrigen + 410, 480);
    this.camara.lookAt(this.controls.target);
    this.controls.update();
    this.controls.enableDamping = prevDamping;

    this.mundo.actualizarCentro(0, 0, true);
  }

  _inspeccionarEnPantalla(clientX, clientY) {
    if (this.modo !== 'aereo') return;
    const rect = this.renderizador.domElement.getBoundingClientRect();
    this._ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this._ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this._raycaster.setFromCamera(this._ndc, this.camara);

    const ed = this.mundo.buscarEdificioPorRayo(this._raycaster, 0);
    if (ed) {
      this.abrirModalEdificio(ed);
    } else {
      this.cerrarModalEdificio();
    }
  }

  inspeccionarCentroPantalla() {
    if (this.modo !== 'aereo') return;
    this._ndc.set(0, 0);
    this._raycaster.setFromCamera(this._ndc, this.camara);

    const ed = this.mundo.buscarEdificioPorRayo(this._raycaster, 65);
    if (ed) {
      this.abrirModalEdificio(ed);
    } else {
      this._mostrarToast('No hay edificios en el centro de la pantalla.');
    }
  }

  abrirModalEdificio(ed) {
    if (!ed || !this.manifest) return;
    this.edificioInspeccionado = ed;
    this.mundo.resaltarEdificio(ed);

    const titulo = ed.n && ed.n.trim() ? ed.n.trim() : ed.u;
    const alturaTxt =
      ed.e === 0
        ? `${ed.altura.toFixed(1).replace('.', ',')} m`
        : `${ed.altura.toFixed(1).replace('.', ',')} m estimados`;
    const pisosEst = Math.max(1, Math.round(ed.altura / 3));
    const areaTxt = `${Math.round(ed.area).toLocaleString('es-CO')} m²`;
    const geo = this.mundo.proyeccion.localAGeo(ed.centroX, ed.centroZ);
    const fuenteTxt = nombreFuenteLegible(ed.f);

    this.dom.modalTitulo.textContent = titulo;
    this.dom.modalDetalles.innerHTML = `
      <div class="dato-modal"><dt>Uso</dt><dd>${escaparHtml(ed.u)}</dd></div>
      <div class="dato-modal"><dt>Altura</dt><dd>${escaparHtml(alturaTxt)}</dd></div>
      <div class="dato-modal"><dt>Pisos estimados</dt><dd>${escaparHtml(`${pisosEst} (estimados)`)}</dd></div>
      <div class="dato-modal"><dt>Área aproximada</dt><dd>${escaparHtml(areaTxt)}</dd></div>
      <div class="dato-modal"><dt>Municipio</dt><dd>${escaparHtml(this.manifest.nombre)}</dd></div>
      <div class="dato-modal"><dt>Coordenadas</dt><dd>${escaparHtml(formatearLatLon(geo.lat, geo.lon))}</dd></div>
      <div class="dato-modal"><dt>Fuente</dt><dd>${escaparHtml(fuenteTxt)}</dd></div>
    `;

    if (this.dom.modalEdificio.hidden) this._focoPrevio = document.activeElement;
    this.dom.modalEdificio.hidden = false;
    this.dom.modalExplorarAqui.focus({ preventScroll: true });
  }

  cerrarModalEdificio() {
    const abierto = !this.dom.modalEdificio.hidden;
    this.edificioInspeccionado = null;
    this.mundo.limpiarResaltado();
    this.dom.modalEdificio.hidden = true;
    if (abierto && this._focoPrevio?.isConnected) this._focoPrevio.focus({ preventScroll: true });
  }

  _explorarEdificioActual() {
    const ed = this.edificioInspeccionado;
    if (!ed) return;
    this.cerrarModalEdificio();
    this._descenderACalleConTransicion(ed.centroX, ed.centroZ, true);
  }

  _bajarACalleEnPantalla(clientX, clientY) {
    if (this.modo !== 'aereo') return;
    const rect = this.renderizador.domElement.getBoundingClientRect();
    this._ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this._ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this._raycaster.setFromCamera(this._ndc, this.camara);

    const punto = this.mundo.raycastTerreno(this._raycaster);
    if (!punto) return;
    this.cerrarModalEdificio();
    this._descenderACalleConTransicion(punto.x, punto.z, true);
  }

  _descenderACalleConTransicion(xObj, zObj, forzarAPie = false) {
    this._cancelarAnimacionPuerta();
    this.mundo.actualizarCentro(xObj, zObj, true);
    const libre = this.mundo.buscarViaLibreCercana(xObj, zObj, true);
    const yLibre = this.mundo.alturaSuperficie(libre.x, libre.z, true);

    if (forzarAPie) {
      if (this.vehiculo === 'auto') {
        this.vehiculoEstacionado = {
          x: this.jugador.x, y: this.jugador.y, z: this.jugador.z, yaw: this.jugador.yaw,
          estilo: { ...this.estiloAutoActual },
        };
      }
      this.vehiculo = 'a_pie';
      this.personajes.seleccionar('a_pie', {
        animarPop: false,
        mantenerAutoVisible: Boolean(this.vehiculoEstacionado),
      });
      this._sincronizarBotonesVehiculo();
    }

    const posInicio = this.camara.position.clone();
    const objInicio = this.controls.target.clone();

    this.jugador.x = libre.x;
    this.jugador.z = libre.z;
    this.jugador.y = yLibre;
    this.jugador.velocidadActual = 0;
    this._ubicarAvatarLibre();

    const dx = xObj - libre.x;
    const dz = zObj - libre.z;
    if (Math.hypot(dx, dz) > 1.5) {
      const yawMirar = Math.atan2(-dx, -dz);
      this.jugador.yaw = yawMirar;
      this.camExplorador.yaw = yawMirar;
    }

    this.modo = 'explorador';
    this.controls.enabled = false;
    this.personajes.raiz.visible = this.vehiculo !== 'auto';
    this.personajes.autoGrupo.visible =
      this.vehiculo === 'auto' || Boolean(this.vehiculoEstacionado);
    this.dom.barraAerea.hidden = true;
    this.dom.barraVehiculos.hidden = false;
    if (this.dom.filaVelocidad) {
      this.dom.filaVelocidad.hidden = false;
    }
    this.dom.btnModo.textContent = 'Vista aérea';
    this._actualizarControlesMovil();
    this._actualizarAtmosfera();

    const destino = this._calcularPoseCamaraExplorador();
    this.transicion = {
      tiempo: 0,
      duracion: 0.72,
      posInicio,
      objInicio,
      posFin: destino.pos,
      objFin: destino.objetivo,
    };
  }

  _rotarCamaraExplorador(dx, dy, esTactil) {
    if (this.transicion) return;
    const sens = esTactil ? 0.006 : 0.0044;
    this.camExplorador.yaw -= dx * sens;
    this.camExplorador.pitch = THREE.MathUtils.clamp(
      this.camExplorador.pitch + dy * sens * 0.85,
      0.10,
      1.08
    );
  }

  _calcularPoseCamaraExplorador() {
    const preset = PRESETS_CAMARA[this.indicePresetCam];
    const distBase =
      this.vehiculo === 'avioneta'
        ? 22
        : this.vehiculo === 'auto'
          ? 12.6
          : this.vehiculo === 'bicicleta'
            ? 10.6
            : 9.2;
    const dist = distBase * preset.escalaDist * this.zoomExplorador;
    const altObj =
      this.vehiculo === 'avioneta'
        ? 1.8
        : this.vehiculo === 'auto'
          ? 1.55
          : 1.75;
    const yBase =
      this.vehiculo === 'avioneta'
        ? this.jugador.y + this.jugador.alturaVuelo
        : this.jugador.y;

    const cp = Math.cos(this.camExplorador.pitch);
    const sp = Math.sin(this.camExplorador.pitch);
    const dxc = Math.sin(this.camExplorador.yaw) * cp;
    const dzc = Math.cos(this.camExplorador.yaw) * cp;
    let d = dist;
    // Acercar la cámara cuando un edificio se interpone
    if (this.vehiculo !== 'avioneta') {
      for (let t = 1.5; t <= dist; t += 0.75) {
        const techo = this.mundo.techoSobrePunto(this.jugador.x + dxc * t, this.jugador.z + dzc * t, 0.5);
        if (techo !== null && yBase + altObj + sp * t < techo + 0.6) {
          d = Math.max(2.2, t - 1.0);
          break;
        }
      }
    }
    const camX = this.jugador.x + dxc * d;
    const camZ = this.jugador.z + dzc * d;
    let camY = yBase + altObj + sp * d;
    const yTerrenoCam = this.mundo.alturaTerreno(camX, camZ);
    camY = Math.max(camY, yTerrenoCam + 1.2);
    const paso = this.vehiculo !== 'avioneta' && this.mundo.pasoElevado?.(camX, camZ);
    if (paso) {
      const bajo = paso.techoBajo(camX, camZ);
      if (bajo > -Infinity && yBase < bajo) camY = Math.min(camY, bajo - 0.6);
      else if (!(bajo > -Infinity)) camY = Math.max(camY, paso.alto(camX, camZ) + 1.0);
      const sobreJugador = paso.techoBajo(this.jugador.x, this.jugador.z);
      if (sobreJugador > -Infinity && yBase < sobreJugador) camY = Math.min(camY, sobreJugador - 0.6);
    }

    // Adelanto cinematográfico suave frente al vehículo en movimiento
    const factorVel = Math.min(1, Math.abs(this.jugador.velocidadActual) / 14);
    const adel = preset.adelanto * (this.vehiculo === 'a_pie' ? 0.35 : 0.75 + factorVel * 0.7);
    const lookX = this.jugador.x - Math.sin(this.camExplorador.yaw) * adel;
    const lookZ = this.jugador.z - Math.cos(this.camExplorador.yaw) * adel;

    return {
      pos: new THREE.Vector3(camX, camY, camZ),
      objetivo: new THREE.Vector3(lookX, yBase + altObj, lookZ),
    };
  }

  _colocarCamaraExploradorInmediata() {
    const pose = this._calcularPoseCamaraExplorador();
    this.camara.position.copy(pose.pos);
    this.camara.lookAt(pose.objetivo);
  }

  _actualizarTableroConduccion(inp) {
    if (!this.dom.panelConduccion || this.dom.panelConduccion.hidden) return;
    const vel = this.jugador.velocidadActual;
    const velAbs = Math.abs(vel);
    const velMax = this.estiloAutoActual?.velMax || VELOCIDADES.auto;
    const kmh = Math.round(velAbs * 3.6);
    const fracVel = THREE.MathUtils.clamp(velAbs / Math.max(12, velMax), 0, 1);

    if (this.dom.velKmh) this.dom.velKmh.textContent = String(kmh);
    if (this.dom.velVehiculo) {
      this.dom.velVehiculo.textContent = this.estiloAutoActual?.nombre || 'Spark GT';
    }
    if (this.dom.velMarcha) {
      let marcha = 'N';
      if (vel < -0.35) marcha = 'R';
      else if (velAbs > 0.35) {
        marcha = String(Math.min(5, Math.max(1, Math.ceil(fracVel * 5))));
      }
      this.dom.velMarcha.textContent = marcha;
    }

    // Aguja y arco RPM (arco de 164 unidades, ángulo de -90° a +90°)
    const rpmFrac = velAbs < 0.3
      ? 0.08 + (inp.acelerando ? 0.25 : 0)
      : THREE.MathUtils.clamp(0.18 + ((fracVel * 5) % 1) * 0.62 + fracVel * 0.22, 0.14, 1.0);
    if (this.dom.velArcoRpm) {
      this.dom.velArcoRpm.style.strokeDashoffset = (164 * (1 - rpmFrac)).toFixed(1);
    }
    if (this.dom.velAguja) {
      const ang = -90 + fracVel * 180;
      this.dom.velAguja.setAttribute('transform', `rotate(${ang.toFixed(1)} 70 72)`);
    }

    // Rotación visual del timón sincronizada con el ángulo suavizado real de dirección
    const dirVisual = this.jugador.anguloDireccion ?? inp.derecha;
    if (this.dom.timonSvg) {
      const angTimon = THREE.MathUtils.clamp(dirVisual, -1, 1) * 115;
      this.dom.timonSvg.style.transform = `rotate(${angTimon.toFixed(1)}deg)`;
    }
    if (this.dom.btnPedalAcelerar) {
      this.dom.btnPedalAcelerar.classList.toggle('activo', Boolean(inp.acelerando));
    }
    if (this.dom.btnPedalFreno) {
      this.dom.btnPedalFreno.classList.toggle('activo', Boolean(inp.frenando));
    }
  }

  _actualizarExplorador(dt) {
    const inp = this.entrada.leerMovimiento();

    if (this._enAnimacionPuerta) {
      // Durante la secuencia GTA de abrir puerta / entrar / salir, animar al llanero caminando suavemente sobre la superficie real
      this.personajes.raiz.position.set(this.jugador.x, this.jugador.y, this.jugador.z);
      this.personajes.raiz.rotation.y = this.jugador.yaw;
      this.personajes.actualizar(dt, 2.8, this._tiempoTotal, 0, 0);
      const pose = this._calcularPoseCamaraExplorador();
      this.camara.position.lerp(pose.pos, Math.min(1, dt * 8));
      this.camara.lookAt(pose.objetivo);
      return;
    }

    if (this.vehiculo === 'a_pie') {
      this.camara.getWorldDirection(this._vDir);
      this._vDir.y = 0;
      if (this._vDir.lengthSq() < 1e-6) {
        this._vDir.set(-Math.sin(this.camExplorador.yaw), 0, -Math.cos(this.camExplorador.yaw));
      } else {
        this._vDir.normalize();
      }
      this._vDer.crossVectors(this._vDir, ARRIBA).normalize();

      const mx = this._vDir.x * inp.adelante + this._vDer.x * inp.derecha;
      const mz = this._vDir.z * inp.adelante + this._vDer.z * inp.derecha;
      const mag = Math.hypot(mx, mz);

      const velMax = inp.correr ? VELOCIDADES.a_pie_correr : VELOCIDADES.a_pie;
      const velObj = mag > 0.02 ? velMax * Math.min(1, mag) : 0;
      const tasaVel = velObj > 0.1 ? 12.0 : 10.5;
      this.jugador.velocidadActual = THREE.MathUtils.lerp(
        this.jugador.velocidadActual,
        velObj,
        Math.min(1, dt * tasaVel)
      );
      if (this.jugador.velocidadActual < 0.06 && velObj === 0) {
        this.jugador.velocidadActual = 0;
      }

      if (mag > 0.02) {
        const yawPrev = this.jugador.yaw;
        const yawObj = Math.atan2(-mx, -mz);
        this.jugador.yaw = interpolarAngulo(this.jugador.yaw, yawObj, Math.min(1, dt * 10.5));
        let dYaw = ((this.jugador.yaw - yawPrev + Math.PI) % (Math.PI * 2)) - Math.PI;
        if (dYaw < -Math.PI) dYaw += Math.PI * 2;
        this.jugador.giroVisual = THREE.MathUtils.lerp(
          this.jugador.giroVisual,
          THREE.MathUtils.clamp((dYaw / Math.max(0.016, dt)) * 0.28, -1, 1),
          Math.min(1, dt * 10)
        );
      } else {
        this.jugador.giroVisual = THREE.MathUtils.lerp(this.jugador.giroVisual, 0, Math.min(1, dt * 10));
      }

      const j = this.jugador;
      const avanza = j.velocidadActual > 0.05;
      const dirX = mag > 0.02 ? mx / mag : -Math.sin(j.yaw);
      const dirZ = mag > 0.02 ? mz / mag : -Math.cos(j.yaw);
      const paso = avanza ? j.velocidadActual * dt : 0;
      const destino = this.mundo.limitarAlMapa(j.x + dirX * paso, j.z + dirZ * paso, 14);
      const nuevo = this.colisiones.mover(j.x, j.z, destino.x, destino.z, RADIO_AVATAR, j.y, false, this._pasoAvatar);
      this._limitarDesnivel(j.x, j.z, nuevo);
      j.x = nuevo.x;
      j.z = nuevo.z;

      const ySup = this.mundo.alturaSuperficie(this.jugador.x, this.jugador.z, true, this.jugador.y);
      if (Math.abs(ySup - this.jugador.y) > 2.5) {
        this.jugador.y = ySup;
      } else {
        this.jugador.y = THREE.MathUtils.lerp(this.jugador.y, ySup, Math.min(1, dt * 22));
      }
      this.jugador.anguloDireccion = 0;
      this.jugador.ascensoVisual = 0;
      this.sonido.actualizarPasos(dt, this.jugador.velocidadActual, inp.correr);
      this.sonido.actualizarMotor(false, 0, false);
    } else if (this.vehiculo === 'bicicleta' || this.vehiculo === 'auto') {
      const esAuto = this.vehiculo === 'auto';
      const velMax = esAuto
        ? this.estiloAutoActual?.velMax || VELOCIDADES.auto
        : VELOCIDADES.bicicleta;
      const velRevMax = esAuto ? -6.5 : -3.2;

      // Chirrido breve de frenado fuerte en auto
      if (
        esAuto &&
        inp.frenando &&
        this.jugador.velocidadActual > 8.5 &&
        this._tiempoTotal - this._ultimoFrenoSonido > 1.1
      ) {
        this._ultimoFrenoSonido = this._tiempoTotal;
        this.sonido.reproducirFreno();
      }

      // Aceleración, frenado e inercia progresivos (sin arranques bruscos ni giros descontrolados)
      let v = this.jugador.velocidadActual;
      if (inp.adelante > 0.05) {
        if (v < -0.25) {
          v = Math.min(0, v + (esAuto ? 15.0 : 12.0) * dt);
        } else {
          const tasaAcel = esAuto ? 6.4 * (velMax / 20) : 6.8;
          v = Math.min(velMax, v + tasaAcel * inp.adelante * dt);
        }
      } else if (inp.frenando || inp.adelante < -0.05) {
        if (v > 0.25) {
          v = Math.max(0, v - (esAuto ? 15.5 : 12.5) * dt);
        } else if (inp.adelante < -0.05) {
          v = Math.max(velRevMax, v + (esAuto ? 4.8 : 4.0) * inp.adelante * dt);
        } else {
          v = 0;
        }
      } else {
        // Rodamiento libre natural al soltar el acelerador
        const arrastre = esAuto ? 3.8 : 3.4;
        if (Math.abs(v) <= arrastre * dt) {
          v = 0;
        } else {
          v -= Math.sign(v) * arrastre * dt;
        }
      }
      this.jugador.velocidadActual = v;

      // Dirección suavizada con autocentrado natural y curva dependiente de la velocidad
      const tasaDir = Math.abs(inp.derecha) > Math.abs(this.jugador.anguloDireccion) ? 22 : 34;
      this.jugador.anguloDireccion = THREE.MathUtils.lerp(
        this.jugador.anguloDireccion,
        inp.derecha,
        Math.min(1, 1 - Math.exp(-dt * tasaDir))
      );
      if (Math.abs(this.jugador.anguloDireccion) < 0.004 && Math.abs(inp.derecha) < 0.01) {
        this.jugador.anguloDireccion = 0;
      }

      const velAbs = Math.abs(this.jugador.velocidadActual);
      const sentido = this.jugador.velocidadActual < -0.2 ? -1 : 1;
      const factorArranque = THREE.MathUtils.smoothstep(velAbs, esAuto ? 0.25 : 0.15, esAuto ? 3.2 : 2.2);
      // A alta velocidad el giro se reduce poco, para conservar control sin perder estabilidad
      const factorAltaVel = esAuto
        ? 1.0 / (1.0 + Math.pow(velAbs / 22.0, 1.25))
        : 1.0 / (1.0 + Math.pow(velAbs / 16.0, 1.15));
      const velGiro = (esAuto ? 2.55 : 2.4) * factorArranque * factorAltaVel;
      this.jugador.yaw = yawTrasGiro(
        this.jugador.yaw,
        this.jugador.anguloDireccion,
        velGiro,
        dt,
        sentido
      );
      this.jugador.giroVisual = -this.jugador.anguloDireccion;

      const frente = frenteVehiculo(this.jugador.yaw);
      const fx = frente.x;
      const fz = frente.z;
      const radio = esAuto ? (this.estiloAutoActual?.perfil === 'moto' || this.estiloAutoActual?.flota === 'moto' ? 0.72 : 1.35) : 0.85;
      const cajaVeh = esAuto
        ? (CAJA_FLOTA[formaVehiculoJugador(this.estiloAutoActual)] || CAJA_FLOTA.sedan)
        : CAJA_FLOTA.bici;
      const paso = avanzarVehiculo(
        this.jugador.x,
        this.jugador.z,
        this.jugador.yaw,
        this.jugador.velocidadActual,
        dt
      );
      let nuevo = this.mundo.resolverColision2D(paso.x, paso.z, radio);
      if (this.trafico) {
        const ev = this.trafico.resolverColisionJugador(
          nuevo.x,
          nuevo.z,
          radio,
          this.jugador.y,
          this.jugador.yaw,
          cajaVeh
        );
        if (ev.choco || Math.hypot(ev.x - nuevo.x, ev.z - nuevo.z) > 0.02) {
          // Amortiguación proporcional al ángulo de impacto: choque frontal frena fuerte, roce desliza suave
          const impFrontal = Math.abs(fx * (ev.nx || 0) + fz * (ev.nz || 0));
          const factorVel = impFrontal > 0.65 ? 0.22 : 0.58;
          this.jugador.velocidadActual *= factorVel;
          nuevo = this.mundo.resolverColision2D(ev.x, ev.z, radio);
        }
      }
      if (this.estacionados) {
        const ep = this.estacionados.resolverColisionJugador(
          nuevo.x,
          nuevo.z,
          radio,
          this.jugador.yaw,
          cajaVeh
        );
        if (ep.choco || Math.hypot(ep.x - nuevo.x, ep.z - nuevo.z) > 0.02) {
          this.jugador.velocidadActual *= 0.28;
          nuevo = this.mundo.resolverColision2D(ep.x, ep.z, radio);
        }
      }
      const paso2 = this.mundo.pasoElevado?.(nuevo.x, nuevo.z);
      if (paso2) {
        const q = paso2.colision(this.jugador.x, this.jugador.z, nuevo.x, nuevo.z, radio, this.jugador.y, this._pasoElevado || (this._pasoElevado = { x: 0, z: 0 }));
        this._limitarDesnivel(this.jugador.x, this.jugador.z, q);
        const choque = Math.hypot(q.x - nuevo.x, q.z - nuevo.z);
        const avance = Math.hypot(nuevo.x - this.jugador.x, nuevo.z - this.jugador.z);
        if (choque > 0.002 && avance > 1e-4) this.jugador.velocidadActual *= 1 - Math.min(0.5, (choque / avance) * 0.35);
        nuevo = { x: q.x, z: q.z };
      }
      this.jugador.x = nuevo.x;
      this.jugador.z = nuevo.z;

      // Planimetría real sobre la superficie visible (calzada, paso cebra, andén o plaza)
      const yRef = this.jugador.y;
      const yCentro = this.mundo.alturaSuperficie(this.jugador.x, this.jugador.z, true, yRef);
      if (esAuto) {
        const yDel = this.mundo.alturaSuperficie(
          this.jugador.x + fx * 1.22,
          this.jugador.z + fz * 1.22,
          true, yCentro
        );
        const yTras = this.mundo.alturaSuperficie(
          this.jugador.x - fx * 1.22,
          this.jugador.z - fz * 1.22,
          true, yCentro
        );
        const rx = -fz;
        const rz = fx;
        const yDer = this.mundo.alturaSuperficie(
          this.jugador.x + rx * 0.78,
          this.jugador.z + rz * 0.78,
          true, yCentro
        );
        const yIzq = this.mundo.alturaSuperficie(
          this.jugador.x - rx * 0.78,
          this.jugador.z - rz * 0.78,
          true, yCentro
        );
        const yObj = Math.max(yCentro, (yDel + yTras) * 0.5);
        if (Math.abs(yObj - this.jugador.y) > 2.5) {
          this.jugador.y = yObj;
        } else {
          this.jugador.y = THREE.MathUtils.lerp(this.jugador.y, yObj, Math.min(1, dt * 20));
        }
        const pitchObj = THREE.MathUtils.clamp(Math.atan2(yDel - yTras, 2.44), -0.26, 0.26);
        const rollObj = THREE.MathUtils.clamp(Math.atan2(yIzq - yDer, 1.56), -0.20, 0.20);
        this.jugador.pitchAuto = THREE.MathUtils.lerp(this.jugador.pitchAuto, pitchObj, Math.min(1, dt * 12));
        this.jugador.rollAuto = THREE.MathUtils.lerp(this.jugador.rollAuto, rollObj, Math.min(1, dt * 12));
      } else {
        if (Math.abs(yCentro - this.jugador.y) > 2.5) {
          this.jugador.y = yCentro;
        } else {
          this.jugador.y = THREE.MathUtils.lerp(this.jugador.y, yCentro, Math.min(1, dt * 20));
        }
      }
      this.jugador.ascensoVisual = 0;

      if (esAuto) {
        this.sonido.actualizarMotor(
          true,
          this.jugador.velocidadActual,
          inp.acelerando,
          this.estiloAutoActual?.perfil || 'auto'
        );
        this._actualizarTableroConduccion(inp);
      } else {
        this.sonido.actualizarMotor(false, 0, false);
      }

      if (velAbs > 0.6) {
        this.camExplorador.yaw = interpolarAngulo(
          this.camExplorador.yaw,
          this.jugador.yaw,
          Math.min(1, dt * (esAuto ? 4.2 : 3.6))
        );
      }
    } else if (this.vehiculo === 'avioneta') {
      const velBase = inp.adelante * VELOCIDADES.avioneta;
      this.jugador.velocidadActual = THREE.MathUtils.lerp(
        this.jugador.velocidadActual,
        velBase,
        Math.min(1, dt * 4.5)
      );
      if (Math.abs(this.jugador.velocidadActual) < 0.05 && Math.abs(inp.adelante) < 0.01) {
        this.jugador.velocidadActual = 0;
      }
      this.jugador.yaw = yawTrasGiro(this.jugador.yaw, inp.derecha, 1.45, dt);
      this.jugador.giroVisual = -inp.derecha;
      this.jugador.ascensoVisual = inp.subir;

      const pasoAvion = avanzarVehiculo(
        this.jugador.x,
        this.jugador.z,
        this.jugador.yaw,
        this.jugador.velocidadActual,
        dt
      );
      const lim = this.mundo.limitarAlMapa(pasoAvion.x, pasoAvion.z, 24);
      this.jugador.x = lim.x;
      this.jugador.z = lim.z;
      this.jugador.y = this.mundo.alturaTerreno(this.jugador.x, this.jugador.z);
      this.jugador.alturaVuelo = THREE.MathUtils.clamp(
        this.jugador.alturaVuelo + inp.subir * 28 * dt,
        16,
        220
      );

      this.sonido.actualizarMotor(true, this.jugador.velocidadActual, inp.acelerando, 'avioneta');

      this.camExplorador.yaw = interpolarAngulo(
        this.camExplorador.yaw,
        this.jugador.yaw,
        Math.min(1, dt * 3.8)
      );
    }

    const yActor =
      this.vehiculo === 'avioneta'
        ? this.jugador.y + this.jugador.alturaVuelo
        : this.jugador.y;
    if (this.vehiculo === 'auto') {
      this.personajes.colocarAutoMundo(
        this.jugador.x,
        yActor,
        this.jugador.z,
        this.jugador.yaw,
        true,
        this.jugador.pitchAuto || 0,
        this.jugador.rollAuto || 0
      );
    } else {
      this.personajes.raiz.position.set(this.jugador.x, yActor, this.jugador.z);
      this.personajes.raiz.rotation.y = this.jugador.yaw;
    }
    this.personajes.actualizar(
      dt,
      this.jugador.velocidadActual,
      this._tiempoTotal,
      this.jugador.giroVisual,
      this.jugador.ascensoVisual,
      this.vehiculo === 'auto' && Boolean(this.entrada.leerMovimiento().frenando)
    );

    // Efecto sutil de FOV dinámico según velocidad para mayor sensación de videojuego 3D
    const fovObj =
      55 +
      THREE.MathUtils.clamp(Math.abs(this.jugador.velocidadActual) / 36, 0, 1) *
        (this.vehiculo === 'auto' || this.vehiculo === 'avioneta' ? 7.5 : 2.5);
    if (Math.abs(this.camara.fov - fovObj) > 0.05) {
      this.camara.fov = THREE.MathUtils.lerp(this.camara.fov, fovObj, Math.min(1, dt * 4.5));
      this.camara.updateProjectionMatrix();
    }

    if (this.transicion) {
      this.transicion.tiempo += dt;
      const t = Math.min(1, this.transicion.tiempo / this.transicion.duracion);
      const s = t * t * (3 - 2 * t);
      const destino = this._calcularPoseCamaraExplorador();
      this.camara.position.lerpVectors(this.transicion.posInicio, destino.pos, s);
      this._vObjetivoDeseado.lerpVectors(this.transicion.objInicio, destino.objetivo, s);
      this.camara.lookAt(this._vObjetivoDeseado);
      if (t >= 1) this.transicion = null;
    } else {
      const pose = this._calcularPoseCamaraExplorador();
      const suav = Math.min(1, dt * 10);
      this.camara.position.lerp(pose.pos, suav);
      this.camara.lookAt(pose.objetivo);
    }

    this.mundo.actualizarCentro(this.jugador.x, this.jugador.z);
  }

  _actualizarAereo(dt) {
    const inp = this.entrada.leerMovimiento();
    if (Math.abs(inp.adelante) > 0.02 || Math.abs(inp.derecha) > 0.02) {
      this.camara.getWorldDirection(this._vDir);
      this._vDir.y = 0;
      if (this._vDir.lengthSq() > 1e-6) {
        this._vDir.normalize();
        this._vDer.crossVectors(this._vDir, ARRIBA).normalize();
        const dist = this.camara.position.distanceTo(this.controls.target);
        const vel = THREE.MathUtils.clamp(dist * 0.72, 48, 720);
        const dx = (this._vDir.x * inp.adelante + this._vDer.x * inp.derecha) * vel * dt;
        const dz = (this._vDir.z * inp.adelante + this._vDer.z * inp.derecha) * vel * dt;

        const lim = this.mundo.limitarAlMapa(
          this.controls.target.x + dx,
          this.controls.target.z + dz,
          20
        );
        const ddx = lim.x - this.controls.target.x;
        const ddz = lim.z - this.controls.target.z;
        this.controls.target.x += ddx;
        this.controls.target.z += ddz;
        this.camara.position.x += ddx;
        this.camara.position.z += ddz;
      }
    }

    this.controls.update();
    this._ajustarPlanoCercano();

    const lim = this.mundo.limitarAlMapa(
      this.controls.target.x,
      this.controls.target.z,
      20
    );
    const dcx = lim.x - this.controls.target.x;
    const dcz = lim.z - this.controls.target.z;
    if (Math.abs(dcx) > 0.01 || Math.abs(dcz) > 0.01) {
      this.controls.target.x = lim.x;
      this.controls.target.z = lim.z;
      this.camara.position.x += dcx;
      this.camara.position.z += dcz;
    }
    const yT = this.mundo.alturaTerreno(this.controls.target.x, this.controls.target.z);
    if (Math.abs(this.controls.target.y - yT) > 0.05) {
      this.controls.target.y = THREE.MathUtils.lerp(this.controls.target.y, yT, Math.min(1, dt * 6));
    }
    if (this.camara.position.y < yT + 14) {
      this.camara.position.y = yT + 14;
    }

    this.mundo.actualizarCentro(this.controls.target.x, this.controls.target.z);
  }

  /**
   * Plano cercano dinámico: en vista aérea crece con la altitud para ganar precisión
   * de profundidad (menos z-fighting); a nivel de calle vuelve a un valor pequeño
   * para no recortar el auto ni los edificios cercanos.
   */
  _ajustarPlanoCercano() {
    let objetivo = 0.65;
    if (this.modo === 'aereo' && this.mundo) {
      const alt = this.camara.position.y - this.mundo.alturaTerreno(this.camara.position.x, this.camara.position.z);
      objetivo = THREE.MathUtils.clamp(alt * 0.035, 0.65, 24);
    } else if (this.vehiculo === 'avioneta') {
      objetivo = THREE.MathUtils.clamp(this.jugador.alturaVuelo * 0.03, 0.65, 6);
    }
    if (Math.abs(this.camara.near - objetivo) > objetivo * 0.08) {
      this.camara.near = objetivo;
      this.camara.updateProjectionMatrix();
    }
  }

  _obtenerFoco() {
    if (this.modo === 'aereo' && this.controls) {
      return { x: this.controls.target.x, z: this.controls.target.z };
    }
    return { x: this.jugador.x, z: this.jugador.z };
  }

  _actualizarLuzYSombras() {
    if (!this.calidad.sombras) return;
    const foco = this._obtenerFoco();
    const d = this._dirSolDinamica || this.ambiente.dirSol;
    const y = this.mundo.alturaTerreno(foco.x, foco.z);
    this.luzSol.target.position.set(foco.x, y, foco.z);
    this.luzSol.position.set(foco.x + d[0] * 380, y + d[1] * 380, foco.z + d[2] * 380);
    this.luzSol.target.updateMatrixWorld();
  }

  _actualizarTelemetria() {
    if (!this.manifest || !this.mundo.proyeccion) return;
    const ahora = performance.now();
    if (ahora - this._ultimaTelemetria < 100) return;
    this._ultimaTelemetria = ahora;

    const foco = this._obtenerFoco();
    const geo = this.mundo.proyeccion.localAGeo(foco.x, foco.z);
    const celda = this.mundo.proyeccion.celdaDe(foco.x, foco.z);
    const base = Number(this.manifest.origen.alturaBase) || 0;

    let altitud = base + this.mundo.alturaTerreno(foco.x, foco.z);
    let sufijoAlt = 'm s. n. m.';
    if (this.modo === 'aereo') {
      altitud = Math.max(0, this.camara.position.y - this.controls.target.y);
      sufijoAlt = 'm cámara';
    } else if (this.vehiculo === 'avioneta') {
      altitud = this.jugador.alturaVuelo;
      sufijoAlt = 'm suelo';
    }

    if (!this.esMovil) {
      this.dom.telCoords.textContent = formatearLatLon(geo.lat, geo.lon);
      this.dom.telAltura.textContent = `${Math.round(altitud)} ${sufijoAlt}`;
      this.dom.telCelda.textContent = `${celda.cx}, ${celda.cz}`;
    }

    this.camara.getWorldDirection(this._vDir);
    const angulo = Math.atan2(this._vDir.x, -this._vDir.z);

    if (this.dom.telVelocidad && this.modo === 'explorador') {
      const kmh = Math.round(Math.abs(this.jugador.velocidadActual) * 3.6);
      this.dom.telVelocidad.textContent = `${kmh} km/h · ${rumboCardinal(angulo)}`;
    }

    // Actualizar aviso contextual estilo GTA si hay un vehículo cercano para abrir puerta y tomar
    if (this.dom.btnAccionVehiculo) {
      const obj = !this._enAnimacionPuerta ? this._buscarObjetivoVehiculoCercano() : null;
      this._vehiculoCercano = obj;
      if (obj) {
        const nombre = obj.origen === 'trafico'
          ? (obj.datos.nombre || 'vehículo')
          : (obj.datos.estilo?.nombre || this.estiloAutoActual?.nombre || 'auto');
        const verbo = obj.origen === 'estacionado' ? 'Entrar a' : 'Tomar';
        const sufijo = this.esMovil ? '' : ' [F]';
        this.dom.btnAccionVehiculo.textContent = `${verbo} ${nombre}${sufijo}`;
        this.dom.btnAccionVehiculo.hidden = false;
      } else {
        this.dom.btnAccionVehiculo.hidden = true;
      }
    }

    this.minimapa.dibujar(
      foco.x,
      foco.z,
      angulo,
      this.modo === 'aereo',
      this.trafico?.vehiculos || null,
      this.vehiculoEstacionado
    );
  }

  _actualizarAvisoCarga({ cargadas, pendientes, centroListo = false }) {
    // Durante la exploración normal el streaming de celdas periféricas ocurre en silencio sin molestar en pantalla.
    if (pendientes > 0 && !centroListo && !this.cargando) {
      this.dom.avisoCarga.hidden = false;
      this.dom.avisoCarga.textContent = `Cargando zona (${cargadas} listas)…`;
    } else {
      this.dom.avisoCarga.hidden = true;
    }
  }

  _mostrarAvisoEstado(texto) {
    this.dom.avisoCarga.hidden = false;
    this.dom.avisoCarga.textContent = texto;
  }

  _mostrarToast(texto) {
    this.dom.toast.textContent = texto;
    this.dom.toast.hidden = false;
    if (this._toastTimer) clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => {
      this.dom.toast.hidden = true;
    }, 2600);
  }

  _alRedimensionar() {
    this._actualizarClaseDispositivo();
    this._actualizarEtiquetaCamara();
    const w = window.innerWidth;
    const h = Math.max(1, window.innerHeight);
    this.camara.aspect = w / h;
    this.camara.updateProjectionMatrix();
    this.renderizador.setSize(w, h);
    if (this.post) this.post.redimensionar(w, h);
  }

  _bucle() {
    this._rafId = requestAnimationFrame(() => this._bucle());
    const ahoraMs = performance.now();
    const dtReal = this._ultimoMsBucle ? (ahoraMs - this._ultimoMsBucle) / 1000 : 0.016;
    this._ultimoMsBucle = ahoraMs;
    const dt = Math.min(0.1, this._reloj.getDelta());
    this._tiempoTotal += dt;

    if (this.cielo) {
      this.cielo.uniforms.uTiempo.value = this._tiempoTotal;
      this.cielo.mesh.position.copy(this.camara.position);
    }

    // Sin renderizar detrás de la portada ni con el menú abierto
    if (this.modo === 'portada' || this.cargando || !this.dom.menuJuego.hidden) return;

    // Ciclo automático Día / Noche si está activo
    this._actualizarCicloDiaNoche(dt);

    // Flujo suave del agua de ríos y caños
    if (this.texturas?.agua) {
      this.texturas.agua.offset.x = (this._tiempoTotal * 0.012) % 1;
      this.texturas.agua.offset.y = (this._tiempoTotal * 0.008) % 1;
      if (this.texturas.aguaRelieve) {
        this.texturas.aguaRelieve.offset.x = (this._tiempoTotal * 0.018) % 1;
      }
    }

    if (this.modo === 'explorador') {
      if (dt > 0.05) {
        this._actualizarExplorador(dt * 0.5);
        this._actualizarExplorador(dt * 0.5);
      } else {
        this._actualizarExplorador(dt);
      }
    } else if (this.modo === 'aereo') {
      this._actualizarAereo(dt);
    }

    if (this.manifest && this.modo !== 'portada') {
      const foco = this._obtenerFoco();
      const cajaJugador =
        this.vehiculo === 'auto'
          ? (CAJA_FLOTA[formaVehiculoJugador(this.estiloAutoActual)] || CAJA_FLOTA.sedan)
          : this.vehiculo === 'bicicleta'
            ? CAJA_FLOTA.bici
            : null;
      this.camara.getWorldDirection(this._vDir);
      const lenCam = Math.hypot(this._vDir.x, this._vDir.z) || 1;
      const camUx = this._vDir.x / lenCam;
      const camUz = this._vDir.z / lenCam;
      const jugadorSuelo =
        this.modo === 'explorador' && this.vehiculo !== 'avioneta'
          ? {
              x: this.jugador.x,
              y: this.jugador.y,
              z: this.jugador.z,
              yaw: this.jugador.yaw,
              caja: cajaJugador,
              camUx,
              camUz,
            }
          : null;
      const altCam =
        this.modo === 'aereo' && this.controls
          ? Math.max(0, this.camara.position.y - this.controls.target.y)
          : this.vehiculo === 'avioneta'
            ? this.jugador.alturaVuelo
            : 10;

      this.mundo.precargarEnDireccion(foco.x, foco.z, ahoraMs);

      // Actualizar fase real de semáforos (Verde -> Amarillo -> Rojo)
      this.mundo.actualizarSemaforos(this._tiempoTotal);

      if (this.estacionados) this.estacionados.actualizar(foco.x, foco.z);
      if (this.trafico) {
        this.trafico.actualizar(dt, foco.x, foco.z, jugadorSuelo);
      }
      if (this.ciclistas) this.ciclistas.actualizar(dt, foco.x, foco.z, altCam, this.camara);
      this._sincronizarColisiones();
      if (this.peatones) {
        this.peatones.actualizar(dt, foco.x, foco.z, jugadorSuelo, altCam);
      }
      if (this.fauna) {
        this.fauna.actualizar(dt, foco.x, foco.z, jugadorSuelo, altCam);
      }
      this.nomenclatura?.actualizar(this.mundo, foco.x, foco.z);
      this.sitios?.actualizar(this.mundo, foco.x, foco.z);
      this.nomenclatura?.establecerNoche(this._nivelNocheActual || 0);
      // Actualizar conductores expulsados corriendo sobre la superficie real
      for (let i = this._npcsExpulsados.length - 1; i >= 0; i--) {
        const npc = this._npcsExpulsados[i];
        npc.actualizar(dt, (x, z, y) => this.mundo.alturaSuperficie(x, z, true, y));
        if (!npc.activo) {
          this._npcsExpulsados.splice(i, 1);
        }
      }

      this._ajustarPlanoCercano();
      this._actualizarLuzYSombras();
      this._actualizarIluminacionFaroles(foco, dt);
      this.mundo.actualizarEtiquetas(
        this.camara,
        this.modo === 'aereo' || this.vehiculo === 'avioneta',
        this._forzarLod
      );
      this._forzarLod = false;
      this._actualizarTelemetria();
    }

    if (this.renderizador.shadowMap.enabled) {
      this._cuadroSombra = ((this._cuadroSombra || 0) + 1) % 2;
      this.renderizador.shadowMap.autoUpdate = this.calidad.id === 'alto' && !this.calidad.esMovil;
      if (this._cuadroSombra === 0) this.renderizador.shadowMap.needsUpdate = true;
    }
    this.post.renderizar(dt);
    if (this._cuadrosParaOcultar > 0 && --this._cuadrosParaOcultar === 0) this._retirarPantallaCarga();

    // Telemetría real de rendimiento y Resolución Dinámica Adaptable (DRS)
    if (this.monitorRendimiento && this.monitorRendimiento.registrarCuadro(dtReal, ahoraMs)) {
      const elRend = this.dom.telRendimiento;
      if (elRend) {
        const m = this.obtenerMetricasRendimiento();
        const memTxt = m.jsHeapMB !== null ? ` · JS ${m.jsHeapMB} MB` : '';
        elRend.textContent =
          `${m.fps} FPS (${m.frameTimeMs} ms) · ${m.drawCalls} llamadas · ` +
          `${Math.round(m.triangulos / 1000)}k tris · ${m.geometrias} geos · ${m.texturas} tex · ` +
          `DRS ${Math.round(m.escalaResolucion * 100)}%${memTxt} · ${m.calidad} (${m.celdasCargadas} celdas) · GPU: ${m.gpuRenderer}`;
      }
    }
  }

  obtenerMetricasRendimiento() {
    if (!this.monitorRendimiento) return null;
    const m = this.monitorRendimiento.obtenerMetricas();
    return {
      ...m,
      calidad: this.calidad?.id || 'desconocida',
      celdasCargadas: this.mundo?.celdas?.size ?? 0,
    };
  }

  disponer() {
    cancelAnimationFrame(this._rafId);
    this._cancelarAnimacionPuerta();
    this._limpiarNpcsExpulsados();
    if (this._onDesbloquearAudio) {
      window.removeEventListener('pointerdown', this._onDesbloquearAudio, { capture: true });
      window.removeEventListener('keydown', this._onDesbloquearAudio);
    }
    if (this.sonido) this.sonido.disponer();
    gsap.killTweensOf(this.luzHemisferio);
    gsap.killTweensOf(this.luzSol);
    gsap.killTweensOf(this.camExplorador);
    for (const luzF of this._lucesFaroles || []) {
      this.escena.remove(luzF);
    }
    this._lucesFaroles = [];
    if (this.entrada) this.entrada.disponer();
    if (this.trafico) this.trafico.disponer();
    if (this.peatones) this.peatones.disponer();
    if (this.ciclistas) this.ciclistas.disponer();
    if (this.estacionados) this.estacionados.disponer();
    if (this.fauna) this.fauna.disponer();
    if (this.mundo) this.mundo.disponer();
    if (this.personajes) this.personajes.disponer();
    if (this.controls) this.controls.dispose();
    if (this.post) this.post.disponer();
    if (this.entornoRT) this.entornoRT.dispose();
    if (this.cielo) {
      this.cielo.mesh.geometry.dispose();
      this.cielo.mesh.material.dispose();
    }
    if (this.renderizador) this.renderizador.dispose();
    disponerBancoTexturas(this.texturas);
  }
}

function interpolarAngulo(actual, objetivo, factor) {
  let diff = ((objetivo - actual + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return actual + diff * factor;
}
