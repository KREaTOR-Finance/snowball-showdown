'use strict';
{
  const root = document.documentElement;
  const buttons = [...document.querySelectorAll('[data-fullscreen]')];
  const standalone = matchMedia('(display-mode: standalone)');
  const available = () => document.fullscreenEnabled && !standalone.matches && !navigator.standalone;
  const syncControls = () => {
    for (const button of buttons) {
      button.classList.toggle('hidden', !available());
      button.textContent = document.fullscreenElement ? 'Exit Full Screen' : 'Full Screen';
    }
  };
  for (const button of buttons) button.addEventListener('click', async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else if (available()) await root.requestFullscreen();
    } catch {
      button.textContent = 'Full screen unavailable';
    }
  });
  document.addEventListener('fullscreenchange', syncControls);
  standalone.addEventListener('change', syncControls);
  syncControls();
}
