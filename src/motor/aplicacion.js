import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import gsap from 'gsap';
import {
  calidadInicial,
  esDispositivoMovil,
  obtenerCalidad,
  obtenerNiebla,
} from './calidad.js';
import { cargarIndice, cargarManifest, cargarMinimapa } from './carga.js';
import { GestorPostprocesado, configurarRimAmbiente } from './efectos.js';
import { ControladorEntrada } from './entrada.js';
import {
  AMBIENTES,
  crearCieloLlanero,
  crearMapaGradienteToon,
  escaparHtml,
  generarEntornoPMREM,
  nombreFuenteLegible,
} from './estilo.js';
import { SistemaFauna } from './fauna.js';
import { Minimapa2D } from './minimapa.js';
import { Mundo3D } from './mundo.js';
import { SistemaPeatones } from './peatones.js';
import { crearGestorPersonajes } from './personajes.js';
import { formatearLatLon } from './proyeccion.js';
import { crearBancoTexturas, disponerBancoTexturas } from './texturas.js';
import { SistemaTrafico } from './trafico.js';

const ARRIBA = new THREE.Vector3(0, 1, 0);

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
    const gl = c.getContext('webgl2', { failIfMajorPerformanceCaveat: false });
    return Boolean(gl);
  } catch {
    return false;
  }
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
    this.calidad = obtenerCalidad(calidadInicial());
    this.ambiente = AMBIENTES.dia;
    this.esMovil = esDispositivoMovil();

    this.modo = 'portada'; // 'portada' | 'explorador' | 'aereo'
    this.vehiculo = 'a_pie'; // 'a_pie' | 'bicicleta' | 'auto' | 'avioneta'
    this.herramientaAerea = 'arrastrar'; // 'arrastrar' | 'orbitar'
    this.edificioInspeccionado = null;

    this.indicePresetCam = 0;
    this.zoomExplorador = 1.0;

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
  }

  async iniciar() {
    if (!detectarWebGL2()) {
      this._mostrarErrorFatal(
        'WebGL 2 no está disponible',
        'Casanare 3D requiere WebGL 2 para renderizar el relieve y la cartografía 3D. Activa la aceleración por hardware o prueba con un navegador actualizado.'
      );
      return;
    }

    this._actualizarClaseDispositivo();
    this._inicializarEscena();
    this._vincularUI();

    try {
      this.indice = await cargarIndice('./datos');
      this._poblarPortada();
    } catch (err) {
      this._mostrarErrorFatal(
        'No se encontró la cartografía',
        `No fue posible cargar datos/indice.json (${err.message}). Ejecuta "npm run cartografia" para generar los municipios.`
      );
      return;
    }

    window.addEventListener('resize', () => this._alRedimensionar());
    this._bucle();

    window.__CASANARE3D__ = this;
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
      0.24,
      18000
    );
    this.camara.position.set(0, 420, 480);

    // Domo de cielo atmosférico con sol y nubes del Llano
    this.cielo = crearCieloLlanero();
    this.escena.add(this.cielo.mesh);

    this.gradienteToon = crearMapaGradienteToon();
    this.texturas = crearBancoTexturas(this.calidad.anisotropia || 8);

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

    this._crearRenderizador();

    this.mundo = new Mundo3D(
      this.escena,
      this.gradienteToon,
      this.texturas,
      this.calidad
    );
    this.mundo.onEstadoCarga = (est) => {
      this._actualizarAvisoCarga(est);
      if (
        this.modo === 'explorador' &&
        this.vehiculo !== 'avioneta' &&
        this.mundo.puntoDentroDeEdificio(this.jugador.x, this.jugador.z, 0.35)
      ) {
        const libre = this.mundo.buscarViaLibreCercana(this.jugador.x, this.jugador.z, true);
        this.jugador.x = libre.x;
        this.jugador.z = libre.z;
        this.jugador.y = this.mundo.alturaTerreno(libre.x, libre.z);
      }
    };
    this.mundo.onPrimeraCelda = () => this._ajustarAparicionInicial();

    this.trafico = new SistemaTrafico(
      this.escena,
      this.mundo,
      this.calidad,
      this.entornoRT?.texture || null
    );
    this.peatones = new SistemaPeatones(
      this.escena,
      this.mundo,
      this.calidad,
      this.entornoRT?.texture || null,
      this.texturas.telaElegante,
      this.texturas.telaRelieve
    );
    this.fauna = new SistemaFauna(
      this.escena,
      this.mundo,
      this.calidad,
      this.entornoRT?.texture || null,
      this.texturas.pelajeOrganico
    );

    this.personajes = crearGestorPersonajes(this.gradienteToon, this.texturas);
    this.personajes.raiz.visible = false;
    this.escena.add(this.personajes.raiz);

    this.minimapa = new Minimapa2D(this.dom.minimapaCanvas);

    this.entrada = new ControladorEntrada({
      obtenerCanvas: () => this.renderizador?.domElement,
      obtenerModo: () => this.modo,
      estaModalAbierto: () => !this.dom.modalEdificio.hidden,
      onMirarArrastre: (dx, dy, esTactil) => this._rotarCamaraExplorador(dx, dy, esTactil),
      onZoomExplorador: (deltaY) => this._zoomCamaraExplorador(deltaY),
      onCambiarCamara: () => this.ciclarPresetCamara(),
      onToqueAereo: (cx, cy) => this._inspeccionarEnPantalla(cx, cy),
      onDobleToqueAereo: (cx, cy) => this._bajarACalleEnPantalla(cx, cy),
      onAtajoCiudad: (num) => this._seleccionarPorAtajo(num),
      onAlternarModo: () => this._alternarModo(),
      onEscape: () => this.cerrarModalEdificio(),
    });
    this.entrada.vincularJoystick(this.dom.joystickBase, this.dom.joystickPerilla);
    this.entrada.vincularBotonesAltura(this.dom.btnSubir, this.dom.btnBajar);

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
      antialias: this.calidad.antialias,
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
    if (this.fauna) this.fauna.establecerEntorno(this.entornoRT.texture);
  }

  _aplicarAmbiente(id) {
    const amb = AMBIENTES[id] || AMBIENTES.dia;
    this.ambiente = amb;

    if (this.cielo) {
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
      this.personajes.establecerLuces(amb.esNoche ?? 0.0);
    }
    if (this.trafico) {
      this.trafico.establecerLuces(amb.esNoche ?? 0.0);
    }
    this._actualizarAtmosfera();

    for (const btn of this.dom.botonesAmbiente || []) {
      const activo = btn.dataset.ambiente === amb.id;
      btn.classList.toggle('activo', activo);
      btn.setAttribute('aria-pressed', String(activo));
    }
  }

  _aplicarCalidadAlRender() {
    const pr = Math.min(this.calidad.pixelRatio, window.devicePixelRatio || 1);
    this.renderizador.setPixelRatio(pr);
    this.renderizador.shadowMap.enabled = this.calidad.sombras;
    this.renderizador.shadowMap.type = THREE.PCFSoftShadowMap;
    this.luzSol.castShadow = this.calidad.sombras;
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

    for (const btn of this.dom.botonesCalidad) {
      const activo = btn.dataset.calidad === this.calidad.id;
      btn.classList.toggle('activo', activo);
      btn.setAttribute('aria-pressed', String(activo));
    }
  }

  cambiarCalidad(id) {
    const nueva = obtenerCalidad(id);
    if (nueva.id === this.calidad.id) return;
    const cambioAA = nueva.antialias !== this.calidad.antialias;
    const targetPrev = this.controls ? this.controls.target.clone() : new THREE.Vector3();
    const posPrev = this.camara.position.clone();

    this.calidad = nueva;
    if (cambioAA) {
      this._crearRenderizador();
      this.controls.target.copy(targetPrev);
      this.camara.position.copy(posPrev);
      this.controls.update();
    } else if (this.post) {
      this.post._construir(this.calidad, this.ambiente);
    }
    this._aplicarCalidadAlRender();
    if (this.trafico) this.trafico.cambiarCalidad(this.calidad);
    if (this.peatones) this.peatones.cambiarCalidad(this.calidad);
    if (this.fauna) this.fauna.cambiarCalidad(this.calidad);
    if (this.manifest) {
      this.mundo.cambiarCalidad(this.calidad);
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
    this.dom.btnModo.addEventListener('click', () => this._alternarModo());

    for (const btn of this.dom.botonesCalidad) {
      btn.addEventListener('click', () => this.cambiarCalidad(btn.dataset.calidad));
    }

    for (const btn of this.dom.botonesAmbiente || []) {
      btn.addEventListener('click', () => this._aplicarAmbiente(btn.dataset.ambiente));
    }

    for (const btn of this.dom.botonesVehiculo) {
      btn.addEventListener('click', () => this.cambiarVehiculo(btn.dataset.vehiculo));
    }

    if (this.dom.btnCamara) {
      this.dom.btnCamara.addEventListener('click', () => this.ciclarPresetCamara());
    }

    // Evitar que clics o toques en la barra aérea disparen gestos del lienzo
    const detenerPropagacion = (e) => e.stopPropagation();
    for (const ev of ['pointerdown', 'pointerup', 'click', 'dblclick']) {
      this.dom.barraAerea.addEventListener(ev, detenerPropagacion);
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

    if (this.dom.btnAyuda) {
      this.dom.btnAyuda.addEventListener('click', () => {
        const abierto = !this.dom.panelAyuda.hidden;
        this.dom.panelAyuda.hidden = abierto;
        this.dom.btnAyuda.setAttribute('aria-expanded', String(!abierto));
      });
    }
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
    this.dom.btnCamara.textContent = this.esMovil ? 'Cámara' : `Cámara: ${preset.nombre}`;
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

      const badge = document.createElement('span');
      badge.className = 'tarjeta-ciudad-origen';
      badge.textContent = ciudad.origen?.nombre || '';

      encabezado.append(nombre, badge);

      const desc = document.createElement('p');
      desc.className = 'tarjeta-ciudad-desc';
      desc.textContent = ciudad.descripcion || '';

      const cifras = document.createElement('div');
      cifras.className = 'tarjeta-ciudad-cifras';
      cifras.innerHTML = `
        <span><strong>${escaparHtml(formato.format(ciudad.celdas))}</strong> celdas</span>
        <span><strong>${escaparHtml(formato.format(ciudad.edificios))}</strong> edificios</span>
      `;

      btn.append(encabezado, desc, cifras);
      btn.addEventListener('click', () => this.cargarMunicipio(ciudad.id));
      cont.appendChild(btn);
    }
  }

  abrirPortada() {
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
    if (this._abortCiudad) this._abortCiudad.abort();
    this._abortCiudad = new AbortController();
    const signal = this._abortCiudad.signal;

    this.cerrarModalEdificio();
    this.transicion = null;
    this.dom.portada.hidden = true;
    this.dom.hud.hidden = false;
    this._mostrarAvisoEstado('Cargando cartografía del municipio…');

    try {
      const [manifest, minimapa] = await Promise.all([
        cargarManifest(ciudadId, './datos', signal),
        cargarMinimapa(ciudadId, './datos', signal),
      ]);
      if (signal.aborted) return;

      this.manifest = manifest;
      this.ciudadActual = ciudadId;
      if (this.trafico) this.trafico.reiniciar();
      if (this.peatones) this.peatones.reiniciar();
      if (this.fauna) this.fauna.reiniciar();
      this.mundo.configurarMunicipio(manifest);
      this.mundo.establecerAmbienteLuz(this.ambiente);
      this.minimapa.cargarDatos(minimapa);
      this._poblarPuntosClave();

      this.vehiculo = 'a_pie';
      this.personajes.seleccionar('a_pie');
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

      this.establecerModo('explorador');
      this.mundo.actualizarCentro(0, 0, true);
      this._actualizarHudMunicipio();
      this._colocarCamaraExploradorInmediata();
    } catch (err) {
      if (err && err.name === 'AbortError') return;
      this._mostrarToast(`Error cargando ${ciudadId}: ${err.message}`);
      this.abrirPortada();
    }
  }

  _ajustarAparicionInicial() {
    if (!this.manifest) return;
    const libre = this.mundo.buscarViaLibreCercana(this.jugador.x, this.jugador.z, true);
    this.jugador.x = libre.x;
    this.jugador.z = libre.z;
    this.jugador.y = this.mundo.alturaTerreno(libre.x, libre.z);
    if (this.modo === 'explorador') {
      this._colocarCamaraExploradorInmediata();
    }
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
    if (!this.manifest || !pt) return;
    this.cerrarModalEdificio();
    this.transicion = null;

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
      const libre = this.mundo.buscarViaLibreCercana(pt.x, pt.z, true);
      this.jugador.x = libre.x;
      this.jugador.z = libre.z;
      this.jugador.y = this.mundo.alturaTerreno(libre.x, libre.z);
      this.jugador.velocidadActual = 0;
      this._colocarCamaraExploradorInmediata();
    }
    this._mostrarToast(`Ubicado en ${pt.nombre}`);
  }

  establecerModo(nuevoModo) {
    if (!this.manifest) return;
    this.modo = nuevoModo;
    this.transicion = null;
    const esAereo = nuevoModo === 'aereo';

    if (!esAereo) {
      this.cerrarModalEdificio();
    }

    this.controls.enabled = esAereo;
    this.personajes.raiz.visible = !esAereo;
    this.dom.barraAerea.hidden = !esAereo;
    this.dom.barraVehiculos.hidden = esAereo;
    if (this.dom.filaVelocidad) {
      this.dom.filaVelocidad.hidden = esAereo;
    }
    this.dom.btnModo.textContent = esAereo ? 'Explorador' : 'Visor aéreo';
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
      this.jugador.y = this.mundo.alturaTerreno(this.jugador.x, this.jugador.z);
      this._colocarCamaraExploradorInmediata();
      this.mundo.actualizarCentro(this.jugador.x, this.jugador.z, true);
    }
  }

  _alternarModo() {
    if (this.modo === 'portada') return;
    this.establecerModo(this.modo === 'aereo' ? 'explorador' : 'aereo');
  }

  cambiarVehiculo(nuevo) {
    if (!VELOCIDADES[nuevo]) return;
    const anterior = this.vehiculo;
    this.vehiculo = nuevo;
    this.personajes.seleccionar(nuevo);

    if (anterior === 'avioneta' && nuevo !== 'avioneta') {
      const libre = this.mundo.buscarViaLibreCercana(this.jugador.x, this.jugador.z, true);
      this.jugador.x = libre.x;
      this.jugador.z = libre.z;
      this.jugador.y = this.mundo.alturaTerreno(libre.x, libre.z);
      this.jugador.velocidadActual = 0;
    } else if (nuevo === 'avioneta') {
      this.jugador.alturaVuelo = Math.max(36, Math.min(220, this.jugador.alturaVuelo || 48));
    }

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
    this.dom.controlesAltura.hidden = !enAvioneta;
    this.dom.joystickWrap.hidden = !enExplorador;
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

    this.dom.modalEdificio.hidden = false;
  }

  cerrarModalEdificio() {
    this.edificioInspeccionado = null;
    this.mundo.limpiarResaltado();
    this.dom.modalEdificio.hidden = true;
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
    this.mundo.actualizarCentro(xObj, zObj, true);
    const libre = this.mundo.buscarViaLibreCercana(xObj, zObj, true);
    const yLibre = this.mundo.alturaTerreno(libre.x, libre.z);

    if (forzarAPie) {
      this.vehiculo = 'a_pie';
      this.personajes.seleccionar('a_pie');
      this._sincronizarBotonesVehiculo();
    }

    const posInicio = this.camara.position.clone();
    const objInicio = this.controls.target.clone();

    this.jugador.x = libre.x;
    this.jugador.z = libre.z;
    this.jugador.y = yLibre;
    this.jugador.velocidadActual = 0;

    const dx = xObj - libre.x;
    const dz = zObj - libre.z;
    if (Math.hypot(dx, dz) > 1.5) {
      const yawMirar = Math.atan2(-dx, -dz);
      this.jugador.yaw = yawMirar;
      this.camExplorador.yaw = yawMirar;
    }

    this.modo = 'explorador';
    this.controls.enabled = false;
    this.personajes.raiz.visible = true;
    this.dom.barraAerea.hidden = true;
    this.dom.barraVehiculos.hidden = false;
    if (this.dom.filaVelocidad) {
      this.dom.filaVelocidad.hidden = false;
    }
    this.dom.btnModo.textContent = 'Visor aéreo';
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
    const camX = this.jugador.x + Math.sin(this.camExplorador.yaw) * cp * dist;
    const camZ = this.jugador.z + Math.cos(this.camExplorador.yaw) * cp * dist;
    let camY = yBase + altObj + sp * dist;

    const yTerrenoCam = this.mundo.alturaTerreno(camX, camZ);
    camY = Math.max(camY, yTerrenoCam + 1.5);

    // Si la cámara queda dentro o rozando un edificio, subirla por encima del techo (sin pegarla al personaje)
    if (this.vehiculo !== 'avioneta') {
      const techoCam = this.mundo.techoSobrePunto(camX, camZ, 1.4);
      const midX = this.jugador.x + (camX - this.jugador.x) * 0.72;
      const midZ = this.jugador.z + (camZ - this.jugador.z) * 0.72;
      const techoMid = this.mundo.techoSobrePunto(midX, midZ, 0.9);
      const techoMax =
        techoCam !== null && techoMid !== null
          ? Math.max(techoCam, techoMid)
          : techoCam ?? techoMid;
      if (techoMax !== null && camY < techoMax + 2.8) {
        camY = techoMax + 3.0;
      }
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

  _actualizarExplorador(dt) {
    const inp = this.entrada.leerMovimiento();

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

      if (mag > 0.02) {
        const velMax = inp.correr ? VELOCIDADES.a_pie_correr : VELOCIDADES.a_pie;
        const escala = Math.min(1, mag);
        const vx = (mx / mag) * velMax * escala;
        const vz = (mz / mag) * velMax * escala;
        let nuevo = this.mundo.resolverColision2D(
          this.jugador.x + vx * dt,
          this.jugador.z + vz * dt,
          0.75
        );
        if (this.trafico) {
          const ev = this.trafico.resolverColisionJugador(nuevo.x, nuevo.z, 0.72);
          nuevo = this.mundo.resolverColision2D(ev.x, ev.z, 0.75);
        }
        this.jugador.x = nuevo.x;
        this.jugador.z = nuevo.z;
        this.jugador.velocidadActual = velMax * escala;

        const yawObj = Math.atan2(-vx, -vz);
        this.jugador.yaw = interpolarAngulo(this.jugador.yaw, yawObj, Math.min(1, dt * 11));
      } else {
        this.jugador.velocidadActual = 0;
      }

      this.jugador.y = this.mundo.alturaTerreno(this.jugador.x, this.jugador.z);
      this.jugador.giroVisual = 0;
      this.jugador.ascensoVisual = 0;
    } else if (this.vehiculo === 'bicicleta' || this.vehiculo === 'auto') {
      const velMax = VELOCIDADES[this.vehiculo];
      const velObj = inp.adelante * velMax;
      const acel = this.vehiculo === 'auto' ? 7.5 : 8.5;
      this.jugador.velocidadActual = THREE.MathUtils.lerp(
        this.jugador.velocidadActual,
        velObj,
        Math.min(1, dt * acel)
      );
      if (Math.abs(this.jugador.velocidadActual) < 0.05 && Math.abs(inp.adelante) < 0.01) {
        this.jugador.velocidadActual = 0;
      }

      const sentido = this.jugador.velocidadActual < -0.5 ? -1 : 1;
      const velGiro = this.vehiculo === 'auto' ? 1.85 : 2.25;
      const factorGiro = Math.abs(this.jugador.velocidadActual) > 0.25 ? 1 : 0.45;
      this.jugador.yaw -= inp.derecha * sentido * velGiro * factorGiro * dt;
      this.jugador.giroVisual = -inp.derecha;

      const fx = -Math.sin(this.jugador.yaw);
      const fz = -Math.cos(this.jugador.yaw);
      const radio = this.vehiculo === 'auto' ? 1.35 : 0.85;
      let nuevo = this.mundo.resolverColision2D(
        this.jugador.x + fx * this.jugador.velocidadActual * dt,
        this.jugador.z + fz * this.jugador.velocidadActual * dt,
        radio
      );
      if (this.trafico) {
        const ev = this.trafico.resolverColisionJugador(nuevo.x, nuevo.z, radio);
        if (Math.hypot(ev.x - nuevo.x, ev.z - nuevo.z) > 0.02) {
          this.jugador.velocidadActual *= 0.65;
          nuevo = this.mundo.resolverColision2D(ev.x, ev.z, radio);
        }
      }
      this.jugador.x = nuevo.x;
      this.jugador.z = nuevo.z;
      this.jugador.y = this.mundo.alturaTerreno(this.jugador.x, this.jugador.z);
      this.jugador.ascensoVisual = 0;

      if (Math.abs(this.jugador.velocidadActual) > 0.8) {
        this.camExplorador.yaw = interpolarAngulo(
          this.camExplorador.yaw,
          this.jugador.yaw,
          Math.min(1, dt * 3.4)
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
      this.jugador.yaw -= inp.derecha * 1.45 * dt;
      this.jugador.giroVisual = -inp.derecha;
      this.jugador.ascensoVisual = inp.subir;

      const fx = -Math.sin(this.jugador.yaw);
      const fz = -Math.cos(this.jugador.yaw);
      const lim = this.mundo.limitarAlMapa(
        this.jugador.x + fx * this.jugador.velocidadActual * dt,
        this.jugador.z + fz * this.jugador.velocidadActual * dt,
        24
      );
      this.jugador.x = lim.x;
      this.jugador.z = lim.z;
      this.jugador.y = this.mundo.alturaTerreno(this.jugador.x, this.jugador.z);
      this.jugador.alturaVuelo = THREE.MathUtils.clamp(
        this.jugador.alturaVuelo + inp.subir * 28 * dt,
        16,
        220
      );

      this.camExplorador.yaw = interpolarAngulo(
        this.camExplorador.yaw,
        this.jugador.yaw,
        Math.min(1, dt * 3.8)
      );
    }

    const yActor =
      this.vehiculo === 'avioneta'
        ? this.jugador.y + this.jugador.alturaVuelo
        : this.vehiculo === 'a_pie'
          ? this.jugador.y + 0.37
          : this.jugador.y + 0.29;
    this.personajes.raiz.position.set(this.jugador.x, yActor, this.jugador.z);
    this.personajes.raiz.rotation.y = this.jugador.yaw;
    this.personajes.actualizar(
      dt,
      this.jugador.velocidadActual,
      this._tiempoTotal,
      this.jugador.giroVisual,
      this.jugador.ascensoVisual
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

  _obtenerFoco() {
    if (this.modo === 'aereo' && this.controls) {
      return { x: this.controls.target.x, z: this.controls.target.z };
    }
    return { x: this.jugador.x, z: this.jugador.z };
  }

  _actualizarLuzYSombras() {
    if (!this.calidad.sombras) return;
    const foco = this._obtenerFoco();
    const d = this.ambiente.dirSol;
    this.luzSol.target.position.set(foco.x, 0, foco.z);
    this.luzSol.position.set(
      foco.x + d[0] * 380,
      d[1] * 380,
      foco.z + d[2] * 380
    );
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

    this.dom.telCoords.textContent = formatearLatLon(geo.lat, geo.lon);
    this.dom.telAltura.textContent = `${Math.round(altitud)} ${sufijoAlt}`;
    this.dom.telCelda.textContent = `${celda.cx}, ${celda.cz}`;

    this.camara.getWorldDirection(this._vDir);
    const angulo = Math.atan2(this._vDir.x, -this._vDir.z);

    if (this.dom.telVelocidad && this.modo === 'explorador') {
      const kmh = Math.round(Math.abs(this.jugador.velocidadActual) * 3.6);
      this.dom.telVelocidad.textContent = `${kmh} km/h · ${rumboCardinal(angulo)}`;
    }

    this.minimapa.dibujar(
      foco.x,
      foco.z,
      angulo,
      this.modo === 'aereo',
      this.trafico?.vehiculos || null
    );
  }

  _actualizarAvisoCarga({ cargadas, pendientes }) {
    if (pendientes > 0) {
      this.dom.avisoCarga.hidden = false;
      this.dom.avisoCarga.textContent = `Cargando celdas (${cargadas} listas, ${pendientes} en curso)…`;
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
    this._aplicarCalidadAlRender();
  }

  _bucle() {
    this._rafId = requestAnimationFrame(() => this._bucle());
    const dt = Math.min(0.1, this._reloj.getDelta());
    this._tiempoTotal += dt;

    if (this.cielo) {
      this.cielo.uniforms.uTiempo.value = this._tiempoTotal;
      this.cielo.mesh.position.copy(this.camara.position);
    }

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
      const jugadorSuelo =
        this.modo === 'explorador' && this.vehiculo !== 'avioneta' ? this.jugador : null;
      const altCam =
        this.modo === 'aereo' && this.controls
          ? Math.max(0, this.camara.position.y - this.controls.target.y)
          : this.vehiculo === 'avioneta'
            ? this.jugador.alturaVuelo
            : 10;

      if (this.trafico) {
        this.trafico.actualizar(dt, foco.x, foco.z, jugadorSuelo);
      }
      if (this.peatones) {
        this.peatones.actualizar(dt, foco.x, foco.z, jugadorSuelo, altCam);
      }
      if (this.fauna) {
        this.fauna.actualizar(dt, foco.x, foco.z, jugadorSuelo, altCam);
      }

      this._actualizarLuzYSombras();
      this.mundo.actualizarEtiquetas(
        this.camara,
        this.modo === 'aereo' || this.vehiculo === 'avioneta'
      );
      this._actualizarTelemetria();
    }

    if (this.post && this.post.activo) {
      this.post.renderizar(dt);
    } else {
      this.renderizador.render(this.escena, this.camara);
    }
  }

  disponer() {
    cancelAnimationFrame(this._rafId);
    gsap.killTweensOf(this.luzHemisferio);
    gsap.killTweensOf(this.luzSol);
    gsap.killTweensOf(this.camExplorador);
    if (this.entrada) this.entrada.disponer();
    if (this.trafico) this.trafico.disponer();
    if (this.peatones) this.peatones.disponer();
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
    if (this.gradienteToon) this.gradienteToon.dispose();
  }
}

function interpolarAngulo(actual, objetivo, factor) {
  let diff = ((objetivo - actual + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return actual + diff * factor;
}
