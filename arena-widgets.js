/* ============================================================================
   BX WIDGETS — система плагинов-виджетов BENDER X ARENA
   Файл: arena-widgets.js

   Регистрация и авто-монтирование виджетов по атрибуту data-bx-widget:
     <article class="widget-card" data-bx-widget="twitch" data-channel="bx_arena"></article>

   Встроенные плагины:
     twitch    — плеер канала (data-channel, по умолчанию bx_arena)
     youtube   — плейлист канала (data-list, по умолчанию UUAD_d9dDqbNPQIYHV3RJAAw)
     discord   — карточка вступления (data-invite)
     countdown — таймер до ближайшего турнира (Supabase tournaments)
     ticker    — бегущая строка (data-text)

   Публичный API: window.BX.widgets.register(id, {name, mount, unmount})
                  window.BX.widgets.mount(root) / .unmount(root) / .list()
   Виджеты самодостаточны: не требуют других модулей сайта, работают на любой
   странице с подключёнными arena-widgets.css/js.
   ========================================================================== */

(() => {
  'use strict';

  var SUPABASE_URL = 'https://fewfpimbfgxlzghfqkmc.supabase.co/rest/v1/';
  var SUPABASE_KEY = 'sb_publishable_5Pgf3aTIsP_HwmrO5RakEA_H4DF7Mny';
  var registry = new Map();

  /* --- Маленькие хелперы разметки --------------------------------------- */

  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function head(label, linkHref, linkText, live) {
    return '<div class="widget-card__head">' +
      '<span class="widget-card__label">' +
      (live ? '<span class="widget-dot" aria-hidden="true"></span>' : '') +
      esc(label) + '</span>' +
      (linkHref ? '<a class="widget-card__link" href="' + esc(linkHref) + '" target="_blank" rel="noopener noreferrer">' + esc(linkText || 'Открыть ↗') + '</a>' : '') +
      '</div>';
  }

  function frame(src, title) {
    return '<div class="widget-card__body"><div class="widget-card__frame">' +
      '<iframe src="' + esc(src) + '" title="' + esc(title) + '" loading="lazy" ' +
      'allow="autoplay; encrypted-media; picture-in-picture" referrerpolicy="strict-origin-when-cross-origin" ' +
      'allowfullscreen></iframe></div></div>';
  }

  function notify(title, description, level) {
    if (window.BX && typeof window.BX.toast === 'function') {
      window.BX.toast({ title: title, description: description || '', level: level || 'info' });
    }
  }

  /* --- Встроенные плагины ----------------------------------------------- */

  var defs = {
    /* Плеер Twitch. parent обязан совпадать с хостом страницы. */
    twitch: {
      name: 'Twitch',
      mount: function (el) {
        var channel = el.getAttribute('data-channel') || 'bx_arena';
        var parent = location.hostname || 'localhost';
        var src = 'https://player.twitch.tv/?channel=' + encodeURIComponent(channel) +
          '&parent=' + encodeURIComponent(parent) +
          '&muted=true&layout=video&autoplay=false';
        el.innerHTML = head('Twitch · ' + channel, 'https://www.twitch.tv/' + channel, 'Открыть ↗', true) +
          frame(src, 'Эфир канала ' + channel + ' на Twitch');
      }
    },

    /* Плейлист последних видео YouTube (ночной режим, без рекомендаций). */
    youtube: {
      name: 'YouTube',
      mount: function (el) {
        var list = el.getAttribute('data-list') || 'UUAD_d9dDqbNPQIYHV3RJAAw';
        var src = 'https://www.youtube-nocookie.com/embed/videoseries?list=' + encodeURIComponent(list) +
          '&rel=0&modestbranding=1&color=white';
        el.innerHTML = head('YouTube · свежее видео', 'https://www.youtube.com/@bx_arena', 'Канал ↗') +
          frame(src, 'Свежие видео BENDER X ARENA на YouTube');
      }
    },

    /* Карточка вступления в Discord-сообщество. */
    discord: {
      name: 'Discord',
      mount: function (el) {
        var invite = el.getAttribute('data-invite') || 'qqctMjCTeg';
        el.innerHTML = head('Discord · сообщество', '', '', false) +
          '<div class="widget-card__body"><div class="widget-card__discord">' +
          '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M20.317 4.3698a19.7913 19.7913 0 00-4.8851-1.5152.0741.0741 0 00-.0785.0371c-.211.3753-.4447.8648-.6083 1.2495-1.8447-.2762-3.68-.2762-5.4868 0-.1636-.3933-.4058-.8742-.6177-1.2495a.077.077 0 00-.0785-.037 19.7363 19.7363 0 00-4.8852 1.515.0699.0699 0 00-.0321.0277C.5334 9.0458-.319 13.5799.0992 18.0578a.0824.0824 0 00.0312.0561c2.0528 1.5076 4.0413 2.4228 5.9929 3.0294a.0777.0777 0 00.0842-.0276c.4616-.6304.8743-1.2952 1.226-1.9942a.076.076 0 00-.0416-.1057c-.6528-.2476-1.2743-.5495-1.8722-.8923-.144-.084-.144-.1636-.0136-.1126.127-.0944.2558-.193.3753-.2914.0743-.0495.1756-.012.2753.0105.6334.1496 1.2857.2977 1.9313.4461a.077.077 0 00.0785-.0275c.4616-.6304.8743-1.2952 1.226-1.9942a.076.076 0 00-.0416-.1057c-.6528-.2476-1.2743-.5495-1.8722-.8923a.077.077 0 00-.0785-.037c-.1226.0182-.246.0428-.366.0744a19.6 19.6 0 012.3323 1.3958.076.076 0 00.0842.0276c.6334-.1496 1.2857-.2977 1.9313-.4461a.076.076 0 00.0404-.0699c.1226-.9316.1837-1.8665.1837-2.8036 0-.2067.0182-.412.0321-.6177 1.4286-.3373 2.7835-.9497 3.9837-1.8666zM8.02 15.3312c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9555-2.4189 2.1569-2.4189 1.2148 0 2.1757 1.0952 2.1568 2.4189 0 1.3332-.9552 2.4189-2.1568 2.4189zm7.9748 0c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9554-2.4189 2.1569-2.4189 1.2148 0 2.1757 1.0952 2.1568 2.4189 0 1.3332-.9436 2.4189-2.1568 2.4189z"/></svg>' +
          '<strong class="widget-card__title">Наш Discord</strong>' +
          '<p class="widget-card__text">Общение, поддержка и анонсы турниров — в одном канале.</p>' +
          '<a class="widget-cta" href="https://discord.com/invite/' + esc(invite) + '" target="_blank" rel="noopener noreferrer">Вступить</a>' +
          '</div></div>';
      }
    },

    /* Таймер до ближайшего опубликованного турнира (или «идёт сейчас»). */
    countdown: {
      name: 'Countdown',
      mount: function (el) {
        var label = el.getAttribute('data-label') || 'Ближайший турнир';
        el.innerHTML = head('До старта', 'Турнирная сетка.dc.html', 'Сетка ↗') +
          '<div class="widget-card__body"><div class="widget-card__countdown">' +
          '<strong class="widget-countdown__event">' + esc(label) + '</strong>' +
          '<div class="widget-countdown__digits" hidden>' +
          '<div class="widget-countdown__cell"><b data-unit="days">00</b><small>дней</small></div>' +
          '<div class="widget-countdown__cell"><b data-unit="hours">00</b><small>часов</small></div>' +
          '<div class="widget-countdown__cell"><b data-unit="minutes">00</b><small>минут</small></div>' +
          '<div class="widget-countdown__cell"><b data-unit="seconds">00</b><small>секунд</small></div>' +
          '</div>' +
          '<p class="widget-countdown__note" role="status">Загружаем анонс…</p>' +
          '</div></div>';

        var digits = el.querySelector('.widget-countdown__digits');
        var note = el.querySelector('.widget-countdown__note');
        var eventTitle = el.querySelector('.widget-countdown__event');
        var timer = 0;
        var target = null;

        function pad(n) { return String(n).padStart(2, '0'); }

        function tick() {
          if (!target || !el.isConnected) return;
          var diff = target - Date.now();
          if (diff <= 0) {
            note.textContent = 'Турнир начался — впереди бой!';
            note.dataset.state = 'live';
            digits.hidden = true;
            clearInterval(timer);
            return;
          }
          var sec = Math.floor(diff / 1000);
          digits.querySelector('[data-unit="days"]').textContent = pad(Math.floor(sec / 86400));
          digits.querySelector('[data-unit="hours"]').textContent = pad(Math.floor(sec / 3600) % 24);
          digits.querySelector('[data-unit="minutes"]').textContent = pad(Math.floor(sec / 60) % 60);
          digits.querySelector('[data-unit="seconds"]').textContent = pad(sec % 60);
        }

        function showEvent(row) {
          var stamp = row && row.starts_at ? Date.parse(row.starts_at) : NaN;
          if (!Number.isFinite(stamp)) {
            note.textContent = 'Анонс следующего турнира готовится.';
            return;
          }
          if (row.title) eventTitle.textContent = String(row.title);
          target = stamp;
          if (stamp <= Date.now()) {
            note.textContent = 'Идёт прямо сейчас — не пропусти.';
            note.dataset.state = 'live';
            digits.hidden = true;
            return;
          }
          digits.hidden = false;
          note.textContent = 'До открытия регистрации осталось:';
          tick();
          clearInterval(timer);
          timer = setInterval(tick, 1000);
        }

        var now = new Date().toISOString();
        var params = new URLSearchParams({
          select: 'id,title,starts_at,status',
          is_published: 'eq.true',
          or: '(status.eq.live,and(status.eq.upcoming,starts_at.gt.' + now + '))',
          order: 'starts_at.asc',
          limit: '1'
        });
        var controller = typeof AbortController === 'function' ? new AbortController() : null;
        var timeout = setTimeout(function () { if (controller) controller.abort(); }, 9000);

        fetch(SUPABASE_URL + 'tournaments?' + params, {
          headers: { apikey: SUPABASE_KEY },
          signal: controller ? controller.signal : undefined
        })
          .then(function (response) {
            if (!response.ok) throw new Error('HTTP ' + response.status);
            return response.json();
          })
          .then(function (rows) {
            if (!Array.isArray(rows) || !rows.length) {
              note.textContent = 'Анонс следующего турнира готовится.';
              return;
            }
            showEvent(rows[0]);
          })
          .catch(function () {
            note.textContent = 'Анонс следующего турнира готовится.';
          })
          .finally(function () { clearTimeout(timeout); });

        el.__bxWidgetCleanup = function () { clearInterval(timer); };
      }
    },

    /* Бегущая строка-тикер. */
    ticker: {
      name: 'Ticker',
      mount: function (el) {
        var text = el.getAttribute('data-text') ||
          'Арена, где рождаются чемпионы · Турниры · Ranked · Сезон 2026 · Mortal Kombat 1';
        var line = '<span>' + esc(text) + '</span>';
        el.innerHTML = '<div class="widget-card__body"><div class="widget-card__ticker" aria-label="Бегущая строка">' +
          '<div class="widget-ticker__track">' + line + line + '</div></div></div>';
      }
    }
  };

  /* --- Монтирование / размонтирование ------------------------------------ */

  function mountOne(el) {
    if (!el || el.nodeType !== 1) return;
    var id = el.getAttribute('data-bx-widget');
    if (!id) return;
    if (el.__bxWidgetId === id) return;
    unmountOne(el);

    var def = registry.get(id);
    if (!def) {
      el.classList.add('widget-card', 'widget-card--unknown');
      el.innerHTML = head('Плагин «' + id + '» не найден');
      el.__bxWidgetId = id;
      return;
    }

    el.__bxWidgetId = id;
    el.classList.add('widget-card', 'widget-card--' + id);
    try {
      def.mount(el);
    } catch (error) {
      el.innerHTML = head(def.name || id) +
        '<div class="widget-card__body"><p class="widget-card__text" style="padding:16px">Виджет не смог запуститься. Попробуй обновить страницу.</p></div>';
      if (window.console && console.warn) console.warn('[BX.widgets] ' + id + ':', error);
    }
  }

  function unmountOne(el) {
    if (!el || !el.__bxWidgetId) return;
    try {
      if (typeof el.__bxWidgetCleanup === 'function') el.__bxWidgetCleanup();
    } catch (error) { /* no-op */ }
    el.__bxWidgetCleanup = null;
    el.__bxWidgetId = null;
    el.classList.remove('widget-card--' + (el.getAttribute('data-bx-widget') || ''));
  }

  function scan(root) {
    var node = root || document;
    if (node.nodeType !== 1 && node.nodeType !== 9) return;
    if (node.nodeType === 1 && node.matches && node.matches('[data-bx-widget]')) mountOne(node);
    if (node.querySelectorAll) {
      var found = node.querySelectorAll('[data-bx-widget]');
      for (var i = 0; i < found.length; i++) mountOne(found[i]);
    }
  }

  /* --- Публичный API ------------------------------------------------------ */

  var api = {
    register: function (id, def) {
      if (!id || !def || typeof def.mount !== 'function') return false;
      registry.set(String(id), def);
      // Перемонтировать уже вставленные элементы нового плагина.
      scan(document);
      return true;
    },
    unregister: function (id) {
      registry.delete(String(id));
    },
    mount: scan,
    unmount: function (root) {
      var node = root || document;
      if (node.nodeType === 1 && node.__bxWidgetId) unmountOne(node);
      if (node.querySelectorAll) {
        var found = node.querySelectorAll('[data-bx-widget]');
        for (var i = 0; i < found.length; i++) unmountOne(found[i]);
      }
    },
    list: function () {
      return Array.from(registry.keys());
    },
    defs: defs
  };

  window.BX = window.BX || {};
  window.BX.widgets = api;

  Object.keys(defs).forEach(function (id) { registry.set(id, defs[id]); });

  /* --- Авто-инициализация -------------------------------------------------- */

  var scanQueued = false;
  function queueScan() {
    if (scanQueued) return;
    scanQueued = true;
    window.requestAnimationFrame(function () {
      scanQueued = false;
      scan(document);
    });
  }

  function start() {
    scan(document);
    // Динамически вставленные карточки (рендер других модулей) монтируем сами.
    if (typeof MutationObserver === 'function' && document.body) {
      var observer = new MutationObserver(function (mutations) {
        for (var i = 0; i < mutations.length; i++) {
          var m = mutations[i];
          for (var j = 0; j < m.addedNodes.length; j++) {
            var node = m.addedNodes[j];
            if (node.nodeType === 1 && (node.matches('[data-bx-widget]') || node.querySelector('[data-bx-widget]'))) {
              queueScan();
              return;
            }
          }
        }
      });
      observer.observe(document.body, { childList: true, subtree: true });
    }
    // Смена атрибута data-bx-widget — перемонтируем карточку.
    document.addEventListener('DOMContentLoaded', queueScan, { once: true });
    window.addEventListener('pageshow', queueScan);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start, { once: true });
  } else {
    start();
  }
})();
