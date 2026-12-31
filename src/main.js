import { AplicacionCasanare } from './motor/aplicacion.js';
import { iniciarInstalacionPwa } from './ui/pwa.js';
import { iniciarInterfazJuego } from './ui/interfaz.js';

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
  btnSonido: document.getElementById('btn-sonido'),
  btnMenu: document.getElementById('btn-menu'),
  menuJuego: document.getElementById('menu-juego'),
  menuCerrar: document.getElementById('menu-cerrar'),
  btnAmbienteRapido: document.getElementById('btn-ambiente-rapido'),
  btnCalidadRapido: document.getElementById('btn-calidad-rapido'),
  popAmbiente: document.getElementById('pop-ambiente'),
  popCalidad: document.getElementById('pop-calidad'),
  lblAmbiente: document.getElementById('lbl-ambiente'),
  lblCalidad: document.getElementById('lbl-calidad'),
  rotuloCiudad: document.getElementById('rotulo-ciudad'),
  rotuloNombre: document.getElementById('rotulo-nombre'),
  btnCorrer: document.getElementById('btn-correr'),
  telRendimiento: document.getElementById('tel-rendimiento'),
  botonesCalidad: Array.from(document.querySelectorAll('[data-calidad]')),
  botonesAmbiente: Array.from(document.querySelectorAll('[data-ambiente]')),

  telCoords: document.getElementById('tel-coords'),
  telAltura: document.getElementById('tel-altura'),
  telCelda: document.getElementById('tel-celda'),
  filaVelocidad: document.getElementById('fila-velocidad'),
  telVelocidad: document.getElementById('tel-velocidad'),
  listaPuntos: document.getElementById('lista-puntos'),
  minimapaCanvas: document.getElementById('minimapa-canvas'),
  avisoCarga: document.getElementById('aviso-carga'),
  toast: document.getElementById('toast'),

  btnAccionVehiculo: document.getElementById('btn-accion-vehiculo'),
  panelConduccion: document.getElementById('panel-conduccion'),
  timonConduccion: document.getElementById('timon-conduccion'),
  timonSvg: document.getElementById('timon-svg'),
  velArcoRpm: document.getElementById('vel-arco-rpm'),
  velAguja: document.getElementById('vel-aguja'),
  velKmh: document.getElementById('vel-kmh'),
  velMarcha: document.getElementById('vel-marcha'),
  velVehiculo: document.getElementById('vel-vehiculo'),
  btnBocina: document.getElementById('btn-bocina'),
  btnSalirAuto: document.getElementById('btn-salir-auto'),
  btnPedalFreno: document.getElementById('btn-pedal-freno'),
  btnPedalAcelerar: document.getElementById('btn-pedal-acelerar'),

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

async function limpiarCacheModelosDanados() {
  if (typeof caches === 'undefined') return;
  try {
    const nombres = await caches.keys();
    await Promise.all(
      nombres
        .filter((n) => n.startsWith('casanare-3d-modelos-'))
        .map(async (nombre) => {
          const cache = await caches.open(nombre);
          const reqs = await cache.keys();
          await Promise.all(
            reqs.map(async (req) => {
              const resp = await cache.match(req);
              const ct = (resp?.headers?.get('content-type') || '').toLowerCase();
              if (!resp || !resp.ok || resp.status !== 200 || ct.includes('text/html')) {
                await cache.delete(req);
              }
            })
          );
        })
    );
  } catch {
    // Sin acceso a CacheStorage
  }
}

const esLocal =
  typeof location !== 'undefined' &&
  (location.hostname === 'localhost' || location.hostname === '127.0.0.1');

async function prepararCacheLocal() {
  if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator && esLocal) {
    try {
      const teniaControlador = Boolean(navigator.serviceWorker.controller);
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map((r) => r.unregister()));
      if (typeof caches !== 'undefined') {
        const nombres = await caches.keys();
        await Promise.all(nombres.map((n) => caches.delete(n)));
      }
      if (teniaControlador && typeof sessionStorage !== 'undefined' && !sessionStorage.getItem('casanare_sw_limpio')) {
        sessionStorage.setItem('casanare_sw_limpio', '1');
        location.reload();
        return false;
      }
    } catch {
      // Continuar sin bloquear el arranque
    }
    return true;
  }
  await limpiarCacheModelosDanados();
  return true;
}

const app = new AplicacionCasanare(dom);
iniciarInterfazJuego();
iniciarInstalacionPwa([
  document.getElementById('btn-instalar-pwa'),
  document.getElementById('btn-instalar-pwa-menu'),
]);
prepararCacheLocal().then((seguir) => {
  if (seguir) app.iniciar();
});

if (import.meta.env.PROD && !esLocal && 'serviceWorker' in navigator && window.isSecureContext) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('./sw.js')
      .then((reg) => reg.update().catch(() => {}))
      .catch((err) => {
        console.warn('No se pudo registrar el Service Worker:', err);
      });
  });
}
