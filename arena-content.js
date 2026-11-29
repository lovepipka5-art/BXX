(() => {
  'use strict';

  const API = 'https://fewfpimbfgxlzghfqkmc.supabase.co/rest/v1/';
  const PUBLIC_KEY = 'sb_publishable_5Pgf3aTIsP_HwmrO5RakEA_H4DF7Mny';
  const tournaments = 'Турнирная сетка.dc.html';
  const tournamentFields = 'id,title,description,game,status,starts_at,ends_at,registration_url,bracket_url';

  function tournamentId(value) {
    const id = typeof value === 'string' || Number.isSafeInteger(value) ? String(value) : '';
    return /^[a-z0-9_-]{1,128}$/i.test(id) ? id : '';
  }

  function tournamentHref(value) {
    const id = tournamentId(value);
    return id ? tournaments + '?event=' + encodeURIComponent(id) : tournaments;
  }

  function publicURL(value, fallback = '') {
    try {
      const url = new URL(value);
      if (['http:', 'https:'].includes(url.protocol) && !url.username && !url.password) return url.href;
    } catch {}
    return fallback;
  }

  async function read(table, params) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    try {
      const response = await fetch(API + table + '?' + new URLSearchParams(params), {
        headers: { apikey: PUBLIC_KEY },
        signal: controller.signal
      });
      if (!response.ok) throw new Error('HTTP ' + response.status);
      const data = await response.json();
      if (!Array.isArray(data)) throw new Error('Unexpected response');
      return data.filter(row => row && typeof row === 'object');
    } finally {
      clearTimeout(timeout);
    }
  }

  window.BXArenaContent = { tournaments, tournamentFields, tournamentId, tournamentHref, publicURL, read };
})();
