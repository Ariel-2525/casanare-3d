/**
 * Gestión del aviso de instalación PWA (`beforeinstallprompt`) para escritorio y móvil.
 */
export function iniciarInstalacionPwa(botones = []) {
  const lista = botones.filter(Boolean);
  if (lista.length === 0) return;

  const ocultarlos = () => {
    for (const btn of lista) btn.hidden = true;
  };
  const mostrarlos = () => {
    for (const btn of lista) btn.hidden = false;
  };

  const yaInstalada =
    window.matchMedia?.('(display-mode: standalone)').matches ||
    window.navigator.standalone === true;
  if (yaInstalada) {
    ocultarlos();
    return;
  }

  let eventoPendiente = null;

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    eventoPendiente = e;
    mostrarlos();
  });

  window.addEventListener('appinstalled', () => {
    eventoPendiente = null;
    ocultarlos();
  });

  for (const btn of lista) {
    btn.addEventListener('click', async () => {
      if (!eventoPendiente) return;
      const promptEvent = eventoPendiente;
      eventoPendiente = null;
      ocultarlos();
      try {
        await promptEvent.prompt();
        const choice = await promptEvent.userChoice;
        if (choice?.outcome !== 'accepted') {
          // El navegador decidirá si vuelve a emitir beforeinstallprompt.
          ocultarlos();
        }
      } catch {
        ocultarlos();
      }
    });
  }
}
