'use strict';

// Service-Worker-Registrierung und PWA-Installation.
const bindPwa = function bindPwa() {
  // PWA: the app shell is available offline; remote station lists and audio need internet.
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || ['localhost','127.0.0.1'].includes(location.hostname))) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js', {scope:'./'}).catch(error => {
        console.warn('PWA-Service-Worker konnte nicht registriert werden:', error);
      });
    });
  }
  let installPrompt = null;
  const installButton = document.getElementById('install-app');
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    installPrompt = event;
    installButton.hidden = false;
  });
  installButton.addEventListener('click', async () => {
    if (!installPrompt) return;
    const prompt = installPrompt;
    installPrompt = null;
    installButton.hidden = true;
    await prompt.prompt();
    await prompt.userChoice;
  });
  window.addEventListener('appinstalled', () => {
    installPrompt = null;
    installButton.hidden = true;
  });
};
