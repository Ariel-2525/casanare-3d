const CLAVE_UI = 'llanocity.ui.v1';
const TEMAS_VALIDOS = new Set(['atardecer', 'neon', 'sabana', 'sigilo']);
const ETIQUETAS_TEMA = {
  atardecer: 'Atardecer',
  neon: 'Neón Llanero',
  sabana: 'Oro Sabana',
  sigilo: 'Sigilo Oscuro',
};

function leerEstadoUI() {
  const base = { tema: 'atardecer', compacto: false, telemetria: true };
  try {
    const raw = window.localStorage?.getItem(CLAVE_UI);
    if (!raw) return base;
    const data = JSON.parse(raw);
    return {
      tema: TEMAS_VALIDOS.has(data?.tema) ? data.tema : 'atardecer',
      compacto: Boolean(data?.compacto),
      telemetria: data?.telemetria !== false,
    };
  } catch {
    return base;
  }
}

function guardarEstadoUI(estado) {
  try {
    window.localStorage?.setItem(CLAVE_UI, JSON.stringify(estado));
  } catch {
    // Modo privado o almacenamiento bloqueado: la sesión conserva el cambio.
  }
}

/**
 * Controla la interfaz frontend de LlanoCity:
 * - Pestañas del menú de pausa (Lugares, Ajustes, Estilo, Controles).
 * - Temas visuales y preferencias de distribución del HUD persistidas localmente.
 * - Anclaje inteligente de desplegables (#pop-calidad, #pop-ambiente) sin salirse de pantalla.
 * - Sincronización pasiva del municipio activo y contador de puntos.
 *
 * No modifica ningún módulo de src/motor/*.
 */
export function iniciarInterfazJuego() {
  const estado = leerEstadoUI();
  const botonesTema = Array.from(document.querySelectorAll('[data-tema-ui]'));
  const botonesToggle = Array.from(document.querySelectorAll('[data-ui-toggle]'));
  const elEstadoEstilo = document.getElementById('estado-estilo-ui');
  let timerNota = 0;

  const mostrarNotaEstilo = (texto) => {
    if (!elEstadoEstilo) return;
    elEstadoEstilo.textContent = texto;
    clearTimeout(timerNota);
    timerNota = window.setTimeout(() => {
      elEstadoEstilo.textContent = 'Las preferencias se guardan en este dispositivo.';
    }, 2600);
  };

  const aplicarEstadoUI = (anunciar = null) => {
    document.body.dataset.tema = estado.tema;
    document.body.classList.toggle('hud-compacto', estado.compacto);
    document.body.classList.toggle('hud-sin-telemetria', !estado.telemetria);

    for (const btn of botonesTema) {
      const activo = btn.dataset.temaUi === estado.tema;
      btn.classList.toggle('activo', activo);
      btn.setAttribute('aria-pressed', String(activo));
    }

    for (const btn of botonesToggle) {
      const clave = btn.dataset.uiToggle;
      const activo = Boolean(estado[clave]);
      btn.classList.toggle('activo', activo);
      btn.setAttribute('aria-checked', String(activo));
    }

    if (anunciar) mostrarNotaEstilo(anunciar);
  };

  aplicarEstadoUI();

  for (const btn of botonesTema) {
    btn.addEventListener('click', () => {
      const tema = btn.dataset.temaUi;
      if (!TEMAS_VALIDOS.has(tema)) return;
      estado.tema = tema;
      guardarEstadoUI(estado);
      aplicarEstadoUI(`Tema aplicado: ${ETIQUETAS_TEMA[tema] || tema}.`);
    });
  }

  for (const btn of botonesToggle) {
    btn.addEventListener('click', () => {
      const clave = btn.dataset.uiToggle;
      if (clave !== 'compacto' && clave !== 'telemetria') return;
      estado[clave] = !estado[clave];
      guardarEstadoUI(estado);
      const etiqueta = clave === 'compacto' ? 'HUD compacto' : 'Telemetría en radar';
      aplicarEstadoUI(`${etiqueta} ${estado[clave] ? 'activado' : 'oculto'}.`);
      // Recalcular posición si algún desplegable está abierto
      reposicionarAbiertos();
    });
  }

  // Pestañas del menú de pausa
  const tabs = Array.from(document.querySelectorAll('[data-menu-tab]'));
  const paneles = Array.from(document.querySelectorAll('[data-menu-panel]'));
  const menuCuerpo = document.querySelector('.menu-cuerpo');

  const activarTab = (idTab, enfocar = false) => {
    for (const tab of tabs) {
      const activo = tab.dataset.menuTab === idTab;
      tab.classList.toggle('activo', activo);
      tab.setAttribute('aria-selected', String(activo));
      tab.tabIndex = activo ? 0 : -1;
      if (activo && enfocar) tab.focus({ preventScroll: true });
    }
    for (const panel of paneles) {
      panel.hidden = panel.dataset.menuPanel !== idTab;
    }
    if (menuCuerpo) menuCuerpo.scrollTop = 0;
  };

  if (tabs.length > 0) {
    activarTab(tabs[0].dataset.menuTab);
    for (let i = 0; i < tabs.length; i++) {
      const tab = tabs[i];
      tab.addEventListener('click', () => activarTab(tab.dataset.menuTab));
      tab.addEventListener('keydown', (e) => {
        let next = -1;
        if (e.key === 'ArrowRight') next = (i + 1) % tabs.length;
        else if (e.key === 'ArrowLeft') next = (i - 1 + tabs.length) % tabs.length;
        else if (e.key === 'Home') next = 0;
        else if (e.key === 'End') next = tabs.length - 1;
        if (next >= 0) {
          e.preventDefault();
          activarTab(tabs[next].dataset.menuTab, true);
        }
      });
    }
  }

  const btnReanudar = document.getElementById('btn-reanudar-menu');
  const btnCerrarMenu = document.getElementById('menu-cerrar');
  if (btnReanudar && btnCerrarMenu) {
    btnReanudar.addEventListener('click', () => btnCerrarMenu.click());
  }

  // Sincronización pasiva con datos que actualiza aplicacion.js
  const hudNombreCiudad = document.getElementById('hud-nombre-ciudad');
  const menuCiudadActual = document.getElementById('menu-ciudad-actual');
  const sincronizarCiudad = () => {
    if (hudNombreCiudad && menuCiudadActual) {
      const nombre = (hudNombreCiudad.textContent || '').trim();
      menuCiudadActual.textContent = nombre || 'Municipio';
    }
  };
  sincronizarCiudad();
  if (hudNombreCiudad && typeof MutationObserver !== 'undefined') {
    new MutationObserver(sincronizarCiudad).observe(hudNombreCiudad, {
      childList: true,
      characterData: true,
      subtree: true,
    });
  }

  const listaPuntos = document.getElementById('lista-puntos');
  const contadorPuntos = document.getElementById('menu-contador-puntos');
  const sincronizarContador = () => {
    if (!listaPuntos || !contadorPuntos) return;
    const total = listaPuntos.querySelectorAll('.chip-punto').length;
    contadorPuntos.textContent = total === 1 ? '1 sitio' : `${total} sitios`;
    contadorPuntos.hidden = total === 0;
  };
  sincronizarContador();
  if (listaPuntos && typeof MutationObserver !== 'undefined') {
    new MutationObserver(sincronizarContador).observe(listaPuntos, {
      childList: true,
    });
  }

  // Anclaje inteligente de popovers (#pop-calidad, #pop-ambiente)
  const paresPopover = [
    [document.getElementById('pop-calidad'), document.getElementById('btn-calidad-rapido')],
    [document.getElementById('pop-ambiente'), document.getElementById('btn-ambiente-rapido')],
  ].filter(([pop, btn]) => pop && btn);

  const posicionarPopover = (pop, btn) => {
    if (!pop || !btn || pop.hidden) return;
    const rect = btn.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) return;
    const margen = 10;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const popW = Math.min(pop.offsetWidth || 248, vw - margen * 2);
    const top = Math.max(margen, Math.round(rect.bottom + 8));
    let left = Math.round(rect.right - popW);
    if (left < margen) left = margen;
    if (left + popW > vw - margen) left = Math.max(margen, vw - popW - margen);

    pop.style.top = `${top}px`;
    pop.style.left = `${left}px`;
    pop.style.right = 'auto';
    pop.style.maxHeight = `${Math.max(150, vh - top - 16)}px`;
  };

  function reposicionarAbiertos() {
    for (const [pop, btn] of paresPopover) {
      if (!pop.hidden) posicionarPopover(pop, btn);
    }
  }

  if (typeof MutationObserver !== 'undefined') {
    for (const [pop, btn] of paresPopover) {
      new MutationObserver(() => {
        if (!pop.hidden) {
          requestAnimationFrame(() => posicionarPopover(pop, btn));
        }
      }).observe(pop, { attributes: true, attributeFilter: ['hidden'] });
    }
  }

  const menuJuego = document.getElementById('menu-juego');
  if (menuJuego && typeof MutationObserver !== 'undefined') {
    new MutationObserver(() => {
      if (!menuJuego.hidden) {
        sincronizarCiudad();
        sincronizarContador();
        if (menuCuerpo) menuCuerpo.scrollTop = 0;
      }
    }).observe(menuJuego, { attributes: true, attributeFilter: ['hidden'] });
  }

  window.addEventListener('resize', reposicionarAbiertos);
  window.addEventListener('orientationchange', () => {
    window.setTimeout(reposicionarAbiertos, 80);
  });
}
