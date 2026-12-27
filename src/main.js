import { AplicacionCasanare } from './motor/aplicacion.js';

const dom = {
  escenario: document.getElementById('escenario'),
  errorFatal: document.getElementById('error-fatal'),
  errorTitulo: document.getElementById('error-titulo'),
  errorDetalle: document.getElementById('error-detalle'),

  portada: document.getElementById('portada'),
  listaCiudades: document.getElementById('lista-ciudades'),

  hud: document.getElementById('hud'),
  btnMunicipios: document.getElementById('btn-municipios'),
  hudNombreCiudad: document.getElementById('hud-nombre-ciudad'),
  btnModo: document.getElementById('btn-modo'),
  botonesCalidad: Array.from(document.querySelectorAll('[data-calidad]')),
  botonesAmbiente: Array.from(document.querySelectorAll('[data-ambiente]')),
  btnAyuda: document.getElementById('btn-ayuda'),
  panelAyuda: document.getElementById('panel-ayuda'),

  telCoords: document.getElementById('tel-coords'),
  telAltura: document.getElementById('tel-altura'),
  telCelda: document.getElementById('tel-celda'),
  filaVelocidad: document.getElementById('fila-velocidad'),
  telVelocidad: document.getElementById('tel-velocidad'),
  listaPuntos: document.getElementById('lista-puntos'),
  minimapaCanvas: document.getElementById('minimapa-canvas'),
  avisoCarga: document.getElementById('aviso-carga'),
  toast: document.getElementById('toast'),

  barraVehiculos: document.getElementById('barra-vehiculos'),
  botonesVehiculo: Array.from(document.querySelectorAll('[data-vehiculo]')),
  btnCamara: document.getElementById('btn-camara'),

  barraAerea: document.getElementById('barra-aerea'),
  btnAereoArrastrar: document.getElementById('btn-aereo-arrastrar'),
  btnAereoOrbitar: document.getElementById('btn-aereo-orbitar'),
  btnAereoZoomMas: document.getElementById('btn-aereo-zoom-mas'),
  btnAereoZoomMenos: document.getElementById('btn-aereo-zoom-menos'),
  btnAereoNorte: document.getElementById('btn-aereo-norte'),
  btnAereoInspeccionar: document.getElementById('btn-aereo-inspeccionar'),

  joystickWrap: document.getElementById('joystick-wrap'),
  joystickBase: document.getElementById('joystick-base'),
  joystickPerilla: document.getElementById('joystick-perilla'),
  controlesAltura: document.getElementById('controles-altura'),
  btnSubir: document.getElementById('btn-subir'),
  btnBajar: document.getElementById('btn-bajar'),

  modalEdificio: document.getElementById('modal-edificio'),
  modalTitulo: document.getElementById('modal-titulo'),
  modalDetalles: document.getElementById('modal-detalles'),
  modalCerrar: document.getElementById('modal-cerrar'),
  modalExplorarAqui: document.getElementById('modal-explorar-aqui'),
};

const app = new AplicacionCasanare(dom);
app.iniciar();
