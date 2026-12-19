/* ============================================================================
   BX STUDIO — генератор изображений BENDER X ARENA
   Файл: arena-studio.js

   Два провайдера:
     1. free    — бесплатный Pollinations (image.pollinations.ai), без ключа
                  и подписки; лимит ~1 изображения в 45 с на IP.
     2. custom  — свой OpenAI-совместимый эндпоинт /v1/images/generations
                  (base URL + ключ + модель хранятся в localStorage браузера).

   Ключ никогда не покидает браузер: уходит только на указанный base URL.
   Галерея хранится в localStorage (только http-адреса, не data:).
   ========================================================================== */

(() => {
  'use strict';

  var FREE_BASE = 'https://image.pollinations.ai/prompt/';
  var SETTINGS_KEY = 'bx-studio-settings-v1';
  var GALLERY_KEY = 'bx-studio-gallery-v1';
  var FREE_COOLDOWN_MS = 46000;
  var FREE_TIMEOUT_MS = 120000;
  var GALLERY_CAP = 30;

  var SIZES = {
    square: { free: [768, 768], custom: '1024x1024', label: '1:1' },
    wide: { free: [768, 432], custom: '1536x1024', label: '16:9' },
    tall: { free: [432, 768], custom: '1024x1536', label: '9:16' }
  };

  var els = {};
  var settings = { provider: 'free', base: '', key: '', model: 'gpt-image-1' };
  var gallery = [];
  var sizeKey = 'square';
  var busy = false;
  var cooldownUntil = 0;
  var cooldownTimer = 0;
  var current = null;

  /* --- Утилиты ------------------------------------------------------------ */

  function $(id) { return document.getElementById(id); }

  function toast(payload) {
    if (window.BX && typeof window.BX.toast === 'function') window.BX.toast(payload);
  }

  function setStatus(text, level) {
    if (!els.status) return;
    els.status.textContent = text;
    if (level) els.status.dataset.level = level;
    else delete els.status.dataset.level;
  }

  function readStore(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (error) { return fallback; }
  }

  function writeStore(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (error) { /* quota */ }
  }

  function loadSettings() {
    var saved = readStore(SETTINGS_KEY, null);
    if (saved && typeof saved === 'object') {
      settings.provider = saved.provider === 'custom' ? 'custom' : 'free';
      settings.base = typeof saved.base === 'string' ? saved.base : '';
      settings.key = typeof saved.key === 'string' ? saved.key : '';
      settings.model = typeof saved.model === 'string' && saved.model ? saved.model : 'gpt-image-1';
    }
  }

  function saveSettings() {
    writeStore(SETTINGS_KEY, settings);
  }

  function loadGallery() {
    var saved = readStore(GALLERY_KEY, []);
    gallery = Array.isArray(saved) ? saved.filter(function (item) {
      return item && typeof item.url === 'string' && item.url.indexOf('http') === 0;
    }).slice(0, GALLERY_CAP) : [];
  }

  function persistGallery() {
    writeStore(GALLERY_KEY, gallery.filter(function (item) {
      return typeof item.url === 'string' && item.url.indexOf('http') === 0 && item.url.length < 15000;
    }).slice(0, GALLERY_CAP));
  }

  /* --- Провайдеры --------------------------------------------------------- */

  function freeUrl(prompt, sizeKey) {
    var size = SIZES[sizeKey] || SIZES.square;
    var seed = Math.floor(Math.random() * 1e9);
    return FREE_BASE + encodeURIComponent(prompt) +
      '?width=' + size.free[0] + '&height=' + size.free[1] +
      '&seed=' + seed + '&nologo=true';
  }

  function generateFree(prompt) {
    return new Promise(function (resolve, reject) {
      var image = new Image();
      var done = false;
      var timer = window.setTimeout(function () {
        if (done) return;
        done = true;
        reject(new Error('timeout'));
      }, FREE_TIMEOUT_MS);

      image.onload = function () {
        if (done) return;
        done = true;
        clearTimeout(timer);
        resolve(image.currentSrc || image.src);
      };
      image.onerror = function () {
        if (done) return;
        done = true;
        clearTimeout(timer);
        reject(new Error('free-limit'));
      };
      image.src = freeUrl(prompt, sizeKey);
    });
  }

  function endpointFor(base) {
    var trimmed = String(base || '').trim().replace(/\/+$/, '');
    if (!trimmed) return '';
    // Пользователь мог указать как корень, так и /v1.
    if (/\/v\d+$/.test(trimmed)) return trimmed + '/images/generations';
    return trimmed + '/v1/images/generations';
  }

  function generateCustom(prompt) {
    var url = endpointFor(settings.base);
    if (!url) return Promise.reject(new Error('no-base'));
    if (!settings.key) return Promise.reject(new Error('no-key'));

    var controller = typeof AbortController === 'function' ? new AbortController() : null;
    var timer = window.setTimeout(function () { if (controller) controller.abort(); }, 90000);

    return fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + settings.key
      },
      body: JSON.stringify({
        model: settings.model || 'gpt-image-1',
        prompt: prompt,
        n: 1,
        size: (SIZES[sizeKey] || SIZES.square).custom
      }),
      signal: controller ? controller.signal : undefined
    }).then(function (response) {
      return response.text().then(function (text) {
        var data = null;
        try { data = text ? JSON.parse(text) : null; } catch (error) { /* not json */ }
        if (!response.ok) {
          var message = data && (data.error && (data.error.message || data.error)) || data && data.message || ('HTTP ' + response.status);
          throw new Error(String(message));
        }
        return data;
      });
    }).finally(function () { clearTimeout(timer); }).then(function (data) {
      if (!data) throw new Error('empty');
      var item = Array.isArray(data.data) && data.data[0];
      if (item && item.b64_json) return 'data:image/png;base64,' + item.b64_json;
      if (item && item.url) return String(item.url);
      if (Array.isArray(data.images) && data.images[0]) {
        var img = data.images[0];
        return typeof img === 'string' ? img : (img.url || img.b64_json && 'data:image/png;base64,' + img.b64_json);
      }
      if (typeof data.url === 'string') return data.url;
      throw new Error('no-image');
    });
  }

  /* --- Состояния панели результата ---------------------------------------- */

  function showLoading() {
    els.result.dataset.state = 'loading';
    els.placeholder.hidden = false;
    els.placeholder.innerHTML = '<span class="studio-spinner" aria-hidden="true"></span>' +
      '<p>Рисуем… Это может занять до минуты.</p>';
    els.figure.hidden = true;
    els.actions.hidden = true;
  }

  function showResult(url, prompt) {
    current = { url: url, prompt: prompt };
    els.result.dataset.state = 'ready';
    els.placeholder.hidden = true;
    els.figure.hidden = false;
    els.img.src = url;
    els.img.alt = 'Изображение по запросу: ' + prompt;
    els.caption.textContent = prompt;
    els.actions.hidden = false;
  }

  function showError(message) {
    els.result.dataset.state = 'error';
    els.placeholder.hidden = false;
    els.placeholder.innerHTML = '<span class="studio-result__glyph" aria-hidden="true">◆</span>' +
      '<p></p>';
    els.placeholder.querySelector('p').textContent = message;
    els.figure.hidden = true;
    els.actions.hidden = true;
  }

  /* --- Генерация ---------------------------------------------------------- */

  function setBusy(value) {
    busy = !!value;
    els.generate.disabled = busy || cooldownUntil > Date.now();
    if (!busy) els.generate.textContent = 'Создать изображение';
  }

  function runCooldown() {
    cooldownUntil = Date.now() + FREE_COOLDOWN_MS;
    clearInterval(cooldownTimer);
    var tick = function () {
      var left = Math.ceil((cooldownUntil - Date.now()) / 1000);
      if (left <= 0) {
        clearInterval(cooldownTimer);
        cooldownTimer = 0;
        cooldownUntil = 0;
        if (!busy) {
          els.generate.disabled = false;
          els.generate.textContent = 'Создать изображение';
          setStatus('Бесплатный слот освободился — можно снова.');
        }
        return;
      }
      els.generate.textContent = 'Подожди ' + left + ' с';
      els.generate.disabled = true;
    };
    tick();
    cooldownTimer = window.setInterval(tick, 1000);
  }

  function generate() {
    if (busy) return;
    var prompt = (els.prompt.value || '').trim();
    if (!prompt) {
      setStatus('Напиши, что должно быть на картинке.', 'error');
      toast({ title: 'Пустой промпт', description: 'Опиши изображение — и студия начнёт рисовать.', level: 'warn' });
      els.prompt.focus();
      return;
    }
    if (settings.provider === 'free' && cooldownUntil > Date.now()) return;
    if (settings.provider === 'custom' && (!settings.base || !settings.key)) {
      setStatus('Укажи base URL и ключ в настройках провайдера.', 'error');
      els.settings.open = true;
      els.apiBase.focus();
      return;
    }

    setBusy(true);
    showLoading();
    setStatus(settings.provider === 'free'
      ? 'Отправили в бесплатный движок…'
      : 'Отправили в твой API…');

    var task = settings.provider === 'free' ? generateFree(prompt) : generateCustom(prompt);

    task.then(function (url) {
      if (!url) throw new Error('no-image');
      showResult(url, prompt);
      addGallery(url, prompt, settings.provider);
      setStatus(settings.provider === 'free'
        ? 'Готово! Следующий бесплатный запрос будет доступен через ~45 секунд.'
        : 'Готово! Изображение получено через твой API.', 'ok');
      toast({ title: 'Изображение готово', description: prompt.slice(0, 80), level: 'success' });
      if (settings.provider === 'free') runCooldown();
    }).catch(function (error) {
      var code = error && error.name === 'AbortError' ? 'timeout' : (error && error.message) || 'unknown';
      var message;
      if (code === 'free-limit') {
        message = 'Бесплатный лимит исчерпан — подожди ~45 секунд и попробуй снова.';
        runCooldown();
      } else if (code === 'timeout') {
        message = 'Сервис не ответил вовремя. Попробуй ещё раз или сократи промпт.';
      } else if (code === 'no-base') {
        message = 'Не указан base URL провайдера.';
      } else if (code === 'no-key') {
        message = 'Не указан API-ключ провайдера.';
      } else if (code === 'no-image' || code === 'empty') {
        message = 'Сервис не вернул изображение. Проверь настройки и модель.';
      } else if (code === 'Failed to fetch' || code === 'NetworkError') {
        message = 'Браузер заблокировал запрос к API (CORS) или нет сети. Проверь base URL.';
      } else {
        message = 'Ошибка генерации: ' + String(code).slice(0, 160);
      }
      showError(message);
      setStatus(message, 'error');
      toast({ title: 'Не получилось', description: message, level: 'error' });
    }).finally(function () {
      setBusy(false);
      if (window.BX && BX.motion && typeof BX.motion.refresh === 'function') {
        window.setTimeout(BX.motion.refresh, 60);
      }
    });
  }

  /* --- Галерея ------------------------------------------------------------ */

  function addGallery(url, prompt, provider) {
    gallery.unshift({
      id: String(Date.now()) + '-' + Math.floor(Math.random() * 1e6),
      url: url,
      prompt: prompt,
      provider: provider,
      ts: Date.now()
    });
    gallery = gallery.slice(0, GALLERY_CAP);
    persistGallery();
    renderGallery();
  }

  function formatDate(ts) {
    try {
      return new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(ts));
    } catch (error) { return ''; }
  }

  function renderGallery() {
    if (!els.gallery) return;
    els.gallery.innerHTML = '';

    if (!gallery.length) {
      var empty = document.createElement('p');
      empty.className = 'studio-gallery__empty';
      empty.id = 'studio-gallery-empty';
      empty.textContent = 'Пока пусто — создай первое изображение, и оно появится здесь.';
      els.gallery.appendChild(empty);
      els.galleryClear.hidden = true;
      return;
    }

    els.galleryClear.hidden = false;
    gallery.forEach(function (item) {
      var figure = document.createElement('figure');
      figure.className = 'studio-gallery-item';
      figure.dataset.id = item.id;

      var img = document.createElement('img');
      img.src = item.url;
      img.alt = 'Изображение: ' + item.prompt;
      img.loading = 'lazy';
      img.decoding = 'async';

      var caption = document.createElement('figcaption');
      caption.textContent = item.prompt;

      var time = document.createElement('time');
      time.textContent = formatDate(item.ts);

      var actions = document.createElement('div');
      actions.className = 'studio-gallery-item__actions';
      actions.innerHTML =
        '<button type="button" class="studio-chip" data-act="use">В промпт</button>' +
        '<button type="button" class="studio-chip" data-act="download">↓</button>' +
        '<button type="button" class="studio-chip studio-chip--danger" data-act="remove" aria-label="Удалить из галереи">×</button>';

      figure.append(img, caption, time, actions);
      els.gallery.appendChild(figure);
    });
  }

  function download(url, prompt) {
    var filename = 'bx-studio-' + Date.now() + '.png';
    var fallback = function () {
      var win = window.open(url, '_blank', 'noopener');
      if (!win) toast({ title: 'Скачивание заблокировано', description: 'Разреши всплывающие окна или сохрани картинку вручную.', level: 'warn' });
    };

    if (url.indexOf('data:') === 0) {
      var link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      return;
    }

    fetch(url).then(function (response) {
      if (!response.ok) throw new Error('HTTP ' + response.status);
      return response.blob();
    }).then(function (blob) {
      var href = URL.createObjectURL(blob);
      var link = document.createElement('a');
      link.href = href;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(function () { URL.revokeObjectURL(href); }, 4000);
    }).catch(fallback);
  }

  /* --- Настройки UI ------------------------------------------------------- */

  function syncProviderUI() {
    var custom = settings.provider === 'custom';
    els.customFields.hidden = !custom;
    els.providerSelect.value = settings.provider;
    els.badge.textContent = custom ? 'Свой API' : 'Бесплатно · без ключа';
    els.badge.dataset.provider = settings.provider;
  }

  function applyPreset(text) {
    var current = els.prompt.value.trim();
    els.prompt.value = current ? current.replace(/\s*$/, '') + ', ' + text : text;
    els.prompt.focus();
    setStatus('Стиль добавлен в промпт. Можешь дописать свои детали.');
  }

  /* --- Инициализация ------------------------------------------------------ */

  function init() {
    els = {
      form: $('studio-form'),
      prompt: $('studio-prompt'),
      presets: $('studio-presets'),
      sizes: $('studio-sizes'),
      badge: $('studio-provider-badge'),
      generate: $('studio-generate'),
      status: $('studio-status'),
      settings: $('studio-settings'),
      providerSelect: $('studio-provider'),
      customFields: $('studio-custom-fields'),
      apiBase: $('studio-api-base'),
      apiKey: $('studio-api-key'),
      apiModel: $('studio-api-model'),
      settingsSave: $('studio-settings-save'),
      result: $('studio-result'),
      placeholder: $('studio-placeholder'),
      figure: $('studio-figure'),
      img: $('studio-result-img'),
      caption: $('studio-result-caption'),
      actions: $('studio-result-actions'),
      download: $('studio-download'),
      open: $('studio-open'),
      reuse: $('studio-reuse'),
      gallery: $('studio-gallery'),
      galleryClear: $('studio-gallery-clear')
    };

    if (!els.form) return;

    loadSettings();
    loadGallery();
    syncProviderUI();
    renderGallery();

    els.apiBase.value = settings.base;
    els.apiKey.value = settings.key;
    els.apiModel.value = settings.model;

    // Промпт из адресной строки: studio.html?prompt=...
    try {
      var incoming = new URLSearchParams(location.search).get('prompt');
      if (incoming) els.prompt.value = incoming.slice(0, 2000);
    } catch (error) { /* no-op */ }

    els.form.addEventListener('submit', function (event) {
      event.preventDefault();
      generate();
    });

    els.presets.addEventListener('click', function (event) {
      var chip = event.target.closest('[data-preset]');
      if (chip) applyPreset(chip.getAttribute('data-preset'));
    });

    els.sizes.addEventListener('click', function (event) {
      var chip = event.target.closest('[data-size]');
      if (!chip) return;
      sizeKey = chip.getAttribute('data-size');
      if (!SIZES[sizeKey]) sizeKey = 'square';
      els.sizes.querySelectorAll('[data-size]').forEach(function (button) {
        button.setAttribute('aria-pressed', String(button === chip));
      });
    });

    els.providerSelect.addEventListener('change', function () {
      settings.provider = els.providerSelect.value === 'custom' ? 'custom' : 'free';
      saveSettings();
      syncProviderUI();
      setStatus(settings.provider === 'free'
        ? 'Бесплатный режим: без ключа и подписки.'
        : 'Свой режим: запросы пойдут на указанный API.');
    });

    els.settingsSave.addEventListener('click', function () {
      settings.base = els.apiBase.value.trim();
      settings.key = els.apiKey.value.trim();
      settings.model = els.apiModel.value.trim() || 'gpt-image-1';
      saveSettings();
      toast({ title: 'Настройки сохранены', description: 'Хранятся только в этом браузере (localStorage).', level: 'success' });
      setStatus('Настройки API сохранены локально.', 'ok');
    });

    els.download.addEventListener('click', function () {
      if (current) download(current.url, current.prompt);
    });

    els.open.addEventListener('click', function () {
      if (current) window.open(current.url, '_blank', 'noopener');
    });

    els.reuse.addEventListener('click', function () {
      if (!current) return;
      els.prompt.value = current.prompt;
      els.prompt.focus();
      setStatus('Промпт возвращён в редактор — меняй и генерируй заново.');
    });

    els.galleryClear.addEventListener('click', function () {
      gallery = [];
      persistGallery();
      renderGallery();
      toast({ title: 'Галерея очищена', level: 'info' });
    });

    els.gallery.addEventListener('click', function (event) {
      var button = event.target.closest('[data-act]');
      if (!button) return;
      var card = button.closest('.studio-gallery-item');
      if (!card) return;
      var item = gallery.find(function (entry) { return entry.id === card.dataset.id; });
      if (!item) return;

      var act = button.getAttribute('data-act');
      if (act === 'use') {
        els.prompt.value = item.prompt;
        els.prompt.focus();
        setStatus('Промпт взят из галереи.');
      } else if (act === 'download') {
        download(item.url, item.prompt);
      } else if (act === 'remove') {
        gallery = gallery.filter(function (entry) { return entry.id !== item.id; });
        persistGallery();
        renderGallery();
        if (window.BX && BX.motion && typeof BX.motion.refresh === 'function') BX.motion.refresh();
      }
    });

    setStatus('Готово. Бесплатный режим работает без ключа и подписки.');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
