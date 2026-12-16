/* BX ARENA — homepage cookie preferences */
(() => {
  const KEY = 'bxArenaCookieConsent';
  const banner = document.getElementById('bx-cookie-consent');
  if (!banner) return;
  const settings = banner.querySelector('.bx-cookie-settings');
  const settingsButton = banner.querySelector('[data-cookie-settings]');
  const necessaryOnly = banner.querySelector('[data-cookie-necessary]');
  const acceptAll = banner.querySelector('[data-cookie-accept]');
  const save = banner.querySelector('[data-cookie-save]');
  save.hidden = true;
  const analytics = banner.querySelector('#bx-cookie-analytics');
  const personalization = banner.querySelector('#bx-cookie-personalization');

  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (_) {}
  if (!saved || saved.version !== 1) banner.hidden = false;

  function store(preferences) {
    const consent = { version: 1, necessary: true, analytics: !!preferences.analytics,
      personalization: !!preferences.personalization, updatedAt: new Date().toISOString() };
    try { localStorage.setItem(KEY, JSON.stringify(consent)); } catch (_) {}
    banner.hidden = true;
  }
  acceptAll.addEventListener('click', () => store({ analytics: true, personalization: true }));
  necessaryOnly.addEventListener('click', () => store({ analytics: false, personalization: false }));
  settingsButton.addEventListener('click', () => {
    settings.hidden = !settings.hidden;
    save.hidden = settings.hidden;
    settingsButton.setAttribute('aria-expanded', String(!settings.hidden));
  });
  save.addEventListener('click', () => store({
    analytics: analytics.checked, personalization: personalization.checked
  }));
})();
