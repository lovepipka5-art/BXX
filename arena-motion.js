/*!
 * BX ARENA — motion & interface layer
 * ---------------------------------------------------------------------------
 * Стек: GSAP 3.15 + ScrollTrigger + SplitText, Lenis 1.3 (плавный скролл),
 *       Swiper 11 (свайп-деки), Typed.js 2.1 (живая строка в герое),
 *       Свои карточки уведомлений и достижений (без библиотек).
 *
 * Принцип: прогрессивное улучшение. Ничего не скрывается из CSS, каждая
 * библиотека проверяется на наличие, ошибки не выходят за пределы модуля.
 * Все декоративные эффекты отключаются при prefers-reduced-motion.
 *
 * Публичный API: window.BX.toast(text, {level}) / BX.toast.success({title, description}), window.BX.motion
 * ---------------------------------------------------------------------------
 */
(function () {
  'use strict';

  if (window.BXArenaMotion && window.BXArenaMotion.ready) return;

  var root = document.documentElement;
  var body = document.body;
  var motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  var hoverQuery = window.matchMedia('(hover: hover) and (pointer: fine)');
  var compactQuery = window.matchMedia('(max-width: 760px)');

  var gsap = window.gsap || null;
  var ScrollTrigger = window.ScrollTrigger || null;
  var SplitTextPlugin = window.SplitText || null;
  var LenisCtor = window.Lenis || null;
  var SwiperCtor = window.Swiper || null;
  var TypedCtor = window.Typed || null;
  var ToastifyCtor = window.Toastify || null;

  if (gsap && ScrollTrigger) gsap.registerPlugin(ScrollTrigger);
  if (gsap && SplitTextPlugin) gsap.registerPlugin(SplitTextPlugin);

  var reduced = function () { return motionQuery.matches; };
  var isHome = body.classList.contains('bx-home');
  var bootedAt = Date.now();

  var motion = {
    ready: false,
    gsap: !!gsap,
    scrollTrigger: !!(gsap && ScrollTrigger),
    splitText: !!(gsap && SplitTextPlugin),
    lenis: false,
    swiper: !!SwiperCtor,
    typed: !!TypedCtor,
    toastify: !!ToastifyCtor,
    notices: true
  };

  root.classList.add('bx-motion');

  function byId(id) { return document.getElementById(id); }

  function debounce(fn, wait) {
    var timer = 0;
    return function () {
      clearTimeout(timer);
      var args = arguments;
      var self = this;
      timer = setTimeout(function () { fn.apply(self, args); }, wait || 160);
    };
  }

  /* =========================================================================
     1. Плашки-уведомления — единая точка для всего сайта
     ====================================================================== */
  var noticeStack = null;
  var NOTICE_LIMIT = 3;
  var lastNotice = { key: '', at: 0 };

  var NOTICE_ICONS = {
    success: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>',
    error: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7.5v5.5"/><path d="M12 16.4h.01"/></svg>',
    warn: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3.5 2.8 20h18.4L12 3.5Z"/><path d="M12 9.5v4.2"/><path d="M12 16.8h.01"/></svg>',
    info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5.5"/><path d="M12 7.6h.01"/></svg>',
    achievement: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7.5 4h9v4.2a4.5 4.5 0 0 1-9 0V4Z"/><path d="M7.5 5.6H4.4v1a3.1 3.1 0 0 0 3.1 3.1"/><path d="M16.5 5.6h3.1v1a3.1 3.1 0 0 1-3.1 3.1"/><path d="M12 12.7V17"/><path d="M9.4 20.5h5.2"/><path d="M10.2 17h3.6l.6 3.5h-4.8l.6-3.5Z"/></svg>'
  };

  function stackNode() {
    if (noticeStack && noticeStack.isConnected) return noticeStack;
    noticeStack = document.createElement('div');
    noticeStack.className = 'bx-stack';
    noticeStack.setAttribute('role', 'region');
    noticeStack.setAttribute('aria-label', 'Уведомления');
    body.appendChild(noticeStack);
    return noticeStack;
  }

  function dismissNotice(card) {
    if (!card || card.dataset.bxOut === '1') return;
    card.dataset.bxOut = '1';
    if (card.bxTimer) { clearTimeout(card.bxTimer); card.bxTimer = 0; }
    if (card.bxBar) { try { card.bxBar.kill(); } catch (error) { /* no-op */ } }
    var remove = function () { if (card.parentNode) card.parentNode.removeChild(card); };
    if (gsap && !reduced()) {
      gsap.to(card, { opacity: 0, y: 10, scale: 0.97, duration: 0.24, ease: 'power2.in', onComplete: remove });
    } else {
      remove();
    }
  }

  /* Главная функция: собирает карточку уведомления или достижения.
     payload: { title, description, level, duration, icon } */
  function notify(payload) {
    var data = payload || {};
    var title = (data.title || '').trim();
    var description = (data.description || '').trim();
    if (!title && !description) return null;

    var level = data.level || 'info';
    if (!NOTICE_ICONS[level]) level = 'info';

    var key = title + '|' + description;
    var now = Date.now();
    if (key === lastNotice.key && now - lastNotice.at < 900) return null;
    lastNotice = { key: key, at: now };

    var host = stackNode();
    var card = document.createElement('div');
    card.className = 'bx-notice bx-notice--' + level;
    card.setAttribute('role', level === 'error' ? 'alert' : 'status');
    card.innerHTML =
      '<span class="bx-notice__icon" aria-hidden="true">' + (NOTICE_ICONS[level] || NOTICE_ICONS.info) + '</span>' +
      '<div class="bx-notice__text">' +
        (title ? '<p class="bx-notice__title"></p>' : '') +
        (description ? '<p class="bx-notice__desc"></p>' : '') +
      '</div>' +
      '<button class="bx-notice__close" type="button" aria-label="Закрыть уведомление">&times;</button>' +
      '<span class="bx-notice__bar" aria-hidden="true"></span>';

    // Текст только через textContent — данные никогда не становятся разметкой.
    if (title) card.querySelector('.bx-notice__title').textContent = title;
    if (description) card.querySelector('.bx-notice__desc').textContent = description;

    var close = card.querySelector('.bx-notice__close');
    close.addEventListener('click', function () { dismissNotice(card); });

    var progress = card.querySelector('.bx-notice__bar');
    var seconds = data.duration === 0 ? 0 : (data.duration || (level === 'error' ? 6500 : (level === 'achievement' ? 6000 : 4600))) / 1000;

    host.appendChild(card);
    while (host.children.length > NOTICE_LIMIT) {
      dismissNotice(host.firstElementChild);
      if (host.children.length > NOTICE_LIMIT && host.firstElementChild) {
        host.removeChild(host.firstElementChild);
      }
    }

    if (gsap && !reduced()) {
      gsap.fromTo(card, { opacity: 0, y: 16, scale: 0.97 },
        { opacity: 1, y: 0, scale: 1, duration: 0.34, ease: 'power3.out' });
    }

    if (seconds > 0) {
      if (gsap && !reduced()) {
        var bar = gsap.fromTo(progress, { scaleX: 1 }, {
          scaleX: 0,
          duration: seconds,
          ease: 'none',
          onComplete: function () { dismissNotice(card); }
        });
        card.bxBar = bar;
        card.addEventListener('pointerenter', function () { bar.pause(); });
        card.addEventListener('pointerleave', function () { if (!card.dataset.bxOut) bar.resume(); });
      } else {
        card.bxTimer = setTimeout(function () { dismissNotice(card); }, seconds * 1000);
      }
    }

    card.setAttribute('data-bx-level', level);
    return card;
  }

  /* Старый вызов BX.toast('текст', {level}) продолжает работать,
     новый — BX.toast.success({ title, description }). */
  function toast(input, options) {
    if (input && typeof input === 'object') return notify(input);
    if (!input) return null;
    var settings = options || {};
    return notify({
      title: settings.title || input,
      description: settings.description || '',
      level: settings.level || 'info',
      duration: settings.duration
    });
  }

  function levelToast(level) {
    return function (payload) {
      if (typeof payload === 'string') return notify({ title: payload, level: level });
      var data = payload || {};
      return notify({
        title: data.title,
        description: data.description,
        level: data.level || level,
        duration: data.duration
      });
    };
  }

  toast.success = levelToast('success');
  toast.error = levelToast('error');
  toast.warn = levelToast('warn');
  toast.info = levelToast('info');
  toast.demo = function () {
    notify({ title: 'Успешно!', description: 'Ты сделал тост, и он прошёл.', level: 'success' });
    window.setTimeout(function () {
      notify({ title: 'Новое достижение', description: 'Стек карточек работает.', level: 'achievement' });
    }, 520);
  };

  /* --- Достижения ------------------------------------------------------- */

  var ACHIEVEMENTS = {
    first_visit: { title: 'Первый вход', description: 'Добро пожаловать на арену BENDER X.' },
    returned: { title: 'Возвращение', description: 'Ты вернулся на арену — она это ценит.' },
    all_sections: { title: 'Разведка', description: 'Все разделы арены изучены.' },
    bracket: { title: 'Сетка', description: 'Турнирная сетка открыта.' },
    registered: { title: 'В деле', description: 'Заявка на турнир отправлена.' },
    auth: { title: 'Свой', description: 'Вход выполнен — теперь ты внутри.' }
  };

  var ACH_KEY = 'bx-achievements';
  var VISIT_KEY = 'bx-visits';

  function readStore(key) {
    try {
      var raw = window.localStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch (error) {
      return null;
    }
  }

  function writeStore(key, value) {
    try { window.localStorage.setItem(key, JSON.stringify(value)); } catch (error) { /* no-op */ }
  }

  function unlockAchievement(id, delay) {
    if (!ACHIEVEMENTS[id]) return false;
    var state = readStore(ACH_KEY) || {};
    if (state[id]) return false;
    state[id] = Date.now();
    writeStore(ACH_KEY, state);
    var data = ACHIEVEMENTS[id];
    window.setTimeout(function () {
      notify({ title: data.title, description: data.description, level: 'achievement', duration: 6200 });
    }, delay || 0);
    return true;
  }

  function pageKey() {
    var file = (window.location.pathname.split('/').pop() || 'index').replace(/%20/g, ' ');
    try { file = decodeURIComponent(file); } catch (error) { /* no-op */ }
    if (!file || file === 'index.html' || file.indexOf('Bender') === 0) return 'home';
    if (file.indexOf('Бойцы') === 0) return 'fighters';
    if (file.indexOf('Новости') === 0) return 'news';
    if (file.indexOf('Расписание') === 0) return 'streams';
    if (file.indexOf('Топ') === 0) return 'rank';
    if (file.indexOf('Турнирная') === 0) return 'bracket';
    if (file.indexOf('О арене') === 0) return 'about';
    if (file.indexOf('account') === 0) return 'account';
    return 'other';
  }

  var ALL_SECTIONS = ['fighters', 'news', 'streams', 'rank', 'bracket', 'about'];

  function trackAchievements() {
    var key = pageKey();
    var visits = readStore(VISIT_KEY) || {};
    var firstEver = !readStore(ACH_KEY);
    var previousDay = visits.__day || '';
    var today = new Date().toDateString();

    visits[key] = Date.now();
    visits.__day = today;
    writeStore(VISIT_KEY, visits);

    var allSeen = ALL_SECTIONS.every(function (section) { return !!visits[section]; });

    window.setTimeout(function () {
      if (firstEver) unlockAchievement('first_visit');
      else if (previousDay && previousDay !== today) unlockAchievement('returned');
      if (allSeen) unlockAchievement('all_sections', 700);
      if (key === 'bracket') unlockAchievement('bracket');
    }, 2600);
  }

  window.addEventListener('bx:toast', function (event) {
    var detail = event.detail;
    if (typeof detail === 'string') { toast(detail); return; }
    var data = detail || {};
    if (data.title || data.description) { notify(data); return; }
    toast(data.message || data.text || '', data);
  });

  // Заявка на турнир: ловим отправку любой формы регистрации.
  document.addEventListener('submit', function (event) {
    var form = event.target;
    if (!form || !form.closest) return;
    if (form.closest('.classic-register-panel, [data-bx-register], #register-form, form[name="register"]')) {
      unlockAchievement('registered', 400);
    }
  }, true);

  try { trackAchievements(); } catch (error) { /* no-op */ }

  window.addEventListener('bx:auth-error', function (event) {
    var message = event.detail && event.detail.message;
    if (message) toast(message, { level: 'error' });
  });

  // Долой лишний шум при первой загрузке: приветствие показываем только
  // если пользователь действительно вошёл сейчас.
  var knownUserId = null;

  function userIdOf(session) {
    return (session && session.user && session.user.id) || '';
  }

  // Базовое состояние сессии фиксируем после загрузки: восстановление сессии
  // при открытии страницы не должно выглядеть как новый вход.
  setTimeout(function () {
    var auth = window.BXArenaAuth;
    knownUserId = userIdOf(auth && auth.session);
  }, 1200);

  window.addEventListener('bx:auth', function (event) {
    var session = event.detail && event.detail.session;
    var id = userIdOf(session);
    if (knownUserId === null) { knownUserId = id; return; }
    if (id === knownUserId) return;
    knownUserId = id;
    if (session && session.user && id) unlockAchievement('auth');
    if (session && session.user) {
      var name = session.user.user_metadata && (session.user.user_metadata.display_name || session.user.user_metadata.full_name);
      toast(name ? 'Ты на арене, ' + name : 'Вход выполнен. Добро пожаловать на арену.', { level: 'success' });
    } else {
      toast('Ты вышел из аккаунта. Арена будет ждать.', { level: 'info' });
    }
  });

  // Статусы форм и лент: превращаем важные сообщения в плашки, не дублируя их.
  function watchStatus(node, level) {
    if (!node) return;
    var last = node.textContent;
    var observer = new MutationObserver(function () {
      var text = (node.textContent || '').trim();
      if (!text || text === last) return;
      last = text;
      if (level === 'auto' && !/не удалось|ошибк|ошибка|не получилось|заблокирован|истек/i.test(text)) return;
      toast(text, { level: level === 'auto' ? 'error' : (level || 'info') });
    });
    observer.observe(node, { childList: true, characterData: true, subtree: true });
  }

  if (isHome) {
    watchStatus(byId('feed-status'), 'auto');
    watchStatus(byId('demo-bracket-status'), 'info');
  } else if (body.classList.contains('arena-shell-page')) {
    watchStatus(byId('status'), 'info');
  }

  window.addEventListener('offline', function () { toast('Связь пропала. Проверь интернет и попробуй снова.', { level: 'warn', duration: 5000 }); });
  window.addEventListener('online', function () { toast('Связь восстановлена.', { level: 'success', duration: 2600 }); });

  /* =========================================================================
     2. Lenis — плавный скролл только для мыши/трекпада
     ====================================================================== */
  var lenis = null;

  function markNestedScroll(node) {
    if (node && node.nodeType === 1) node.setAttribute('data-lenis-prevent', '');
  }

  function startLenis() {
    if (lenis || !LenisCtor) return;
    if (reduced() || !hoverQuery.matches) return;
    if (body.classList.contains('arena-admin')) return;

    var drivesWithTicker = !!(gsap && ScrollTrigger);

    try {
      lenis = new LenisCtor({
        duration: 1.05,
        easing: function (t) { return Math.min(1, 1.001 - Math.pow(2, -10 * t)); },
        smoothWheel: true,
        syncTouch: false,
        autoRaf: !drivesWithTicker,
        allowNestedScroll: true,
        anchors: { offset: -80 }
      });
    } catch (error) {
      lenis = null;
      return;
    }

    if (drivesWithTicker) {
      lenis.on('scroll', ScrollTrigger.update);
      gsap.ticker.add(function (time) { if (lenis) lenis.raf(time * 1000); });
      gsap.ticker.lagSmoothing(0);
    }

    document.querySelectorAll('.demo-bracket-scroll, .arena-rank-table-scroll, .swiper')
      .forEach(markNestedScroll);

    motion.lenis = true;
    root.classList.add('bx-lenis');
  }

  function stopLenis() {
    if (!lenis) return;
    try { lenis.destroy(); } catch (error) { /* no-op */ }
    lenis = null;
    motion.lenis = false;
    root.classList.remove('bx-lenis');
  }

  /* =========================================================================
     2.1 «Афишный вход» объектов при скролле (по мотивам Xports-темы)
     -------------------------------------------------------------------------
     Один приём на три слоя: объект въезжает сбоку, по нему пробегает
     световая протяжка, затем шторка уезжает вниз и открывает содержимое
     сверху вниз, а подпись и тело приходят следом каскадом. Если у объекта
     есть постер/обложка, он дополнительно «наплывает» из глубины (масштаб
     + насыщенность) — как img-zoom в референсе. Срабатывает один раз при
     входе в вьюпорт (в любую сторону скролла) и полностью отключён при
     prefers-reduced-motion.
     ====================================================================== */
  var ENTRANCE_SELECTORS = [
    // Главная: афишные и ленточные блоки.
    '.bx-home .bx-video__frame',
    '.bx-home .broadcast-lineup',
    '.bx-home .competition-columns > .next-tournament',
    '.bx-home .home-feed',
    '.bx-home .hub-feed-list > *',
    '.bx-home .live-strip',
    '.bx-home .bx-video__socials > *',
    '.bx-home .mode-keys > .mode-key',
    '.bx-home .tournament-actions > *',
    '.bx-home .classic-register-intro',
    '.bx-home .classic-register-panel',
    '.bx-home .classic-footer-content > *',
    '.bx-home .classic-footer-policy',
    '.bx-home .classic-footer-legal',
    // Разделы сайта.
    '.arena-shell-page .arena-news-controls',
    '.arena-shell-page :is(.arena-news-card, .arena-stream-card, .arena-rank-poster, .arena-rank-table-row, .arena-rank-table-panel, .arena-rank-aside, .arena-media-empty, .arena-media-next > div, .arena-fighter-card, .arena-tournament-card, .arena-destination, .account-panel, .account-guest, .profile-preview, .guest-emblem)',
    '.arena-shell-page :is(.arena-tournament-viewbar, .bx-tourney-results, .arena-manifesto, .arena-faq, .arena-community-panel, .arena-about-strip, .arena-about-caption)',
    '.arena-shell-page footer > div > *'
  ];

  // Объекты, которые открываются шторкой (двери) поверх въезда.
  var CURTAIN_SELECTOR = [
    '.bx-video__frame', '.next-tournament', '.home-feed', '.broadcast-lineup',
    '.classic-register-panel', '.mode-key', '.arena-news-card',
    '.arena-stream-card', '.arena-rank-poster', '.arena-rank-table-panel',
    '.arena-rank-aside', '.arena-fighter-card', '.arena-tournament-card',
    '.arena-destination', '.account-panel', '.arena-media-empty',
    '.arena-manifesto', '.arena-community-panel', '.arena-about-strip',
    '.arena-news-controls'
  ].join(',');

  // Крупные панели едут дальше и медленнее, мелкие карточки — ближе и резче.
  var PANEL_SELECTOR = [
    '.bx-video__frame', '.broadcast-lineup', '.next-tournament', '.home-feed',
    '.classic-register-panel', '.arena-rank-table-panel', '.arena-rank-aside',
    '.arena-manifesto', '.arena-community-panel', '.arena-about-strip',
    '.arena-media-empty', '.arena-news-controls'
  ].join(',');

  // Шапка и тело объекта: шапка держит кадр, остальное подтягивается следом.
  var HEAD_SELECTOR = [
    '.feed-heading', '.arena-news-heading', '.program-label',
    '.arena-news-meta', '.arena-rank-poster-top', '.arena-stream-date',
    '.mode-index', '.arena-stream-head', '.arena-news-kicker'
  ].join(',');

  var BODY_SELECTOR = [
    '.program-content > h2', '.program-note', '.tournament-clock',
    '.mode-face', '.mode-stream-info', '.bx-video__social',
    '.arena-news-copy > h2', '.arena-news-excerpt',
    '.arena-rank-poster-copy', '.arena-rank-number',
    '.classic-register-guest', '.classic-register-email > *',
    '.arena-rank-table-head', '.arena-rank-table-row'
  ].join(',');

  var ENTRANCE_STEP = 0.085;
  var entranceCtx = null;
  var entranceTriggers = [];

  function parseVars(node) {
    var map = { 0: 'side' };
    (node.dataset.bxVars || '').split(';').forEach(function (pair) {
      var bits = pair.split(':');
      if (bits.length === 2) map[bits[0].trim()] = bits[1].trim();
    });
    return map;
  }

  // Достраиваем сцену: подложка, блик, шторка. Всё ровно один раз.
  function dressEntrance(node) {
    if (node.dataset.bxDressed === '1') return;
    var dir = parseVars(node)[0] || 'side';
    node.dataset.bxDressed = '1';
    node.setAttribute('data-bx-dir', dir);

    // Один клип-контейнер на всю сцену: блик и шторка не выходят за края.
    var shutter = document.createElement('i');
    shutter.className = 'bx-obj__shutter';
    shutter.setAttribute('aria-hidden', 'true');
    node.appendChild(shutter);

    if (node.matches(CURTAIN_SELECTOR)) {
      var curtain = document.createElement('i');
      curtain.className = 'bx-obj__curtain';
      shutter.appendChild(curtain);
    }

    var glow = document.createElement('i');
    glow.className = 'bx-obj__glow';
    shutter.appendChild(glow);
  }

  function entranceImage(node) {
    return node.querySelector('img.arena-news-cover, img.arena-rank-poster, .mode-art, .hero-bx, .bx-video__poster, img[data-bx-zoom]');
  }

  function entranceContext() {
    if (!gsap || !ScrollTrigger) return null;
    if (entranceCtx) return entranceCtx;
    entranceCtx = gsap.matchMedia();
    entranceCtx.add('(prefers-reduced-motion: no-preference)', function () {
      entranceTriggers = [];
      return function () {
        entranceTriggers.forEach(function (trigger) {
          try { trigger.kill(); } catch (error) { /* no-op */ }
        });
        entranceTriggers = [];
        document.querySelectorAll('[data-bx-enter]').forEach(resetEntrance);
      };
    });
    return entranceCtx;
  }

  // «Сегодня вход уже был» — повторный заход в ту же сессию без перевъезда.
  function sessionKey() {
    var track = document.body && document.body.dataset.bxPage;
    return 'bxEntrance:' + (track || (location.pathname + location.search));
  }

  function alreadySeen() {
    try {
      return window.sessionStorage && sessionStorage.getItem(sessionKey()) === '1';
    } catch (error) {
      return false;
    }
  }

  function markSeen() {
    try {
      if (window.sessionStorage) sessionStorage.setItem(sessionKey(), '1');
    } catch (error) { /* no-op */ }
  }

  // Возврат к «чистому» виду: ничего не остаётся в transform/visibility/filter.
  function resetEntrance(node) {
    if (!node) return;
    var fx = node.__bxFx;
    if (fx && fx.tweens.length) {
      fx.tweens.forEach(function (tween) { try { tween.kill(); } catch (error) { /* no-op */ } });
    }
    try { if (node.__bxST) node.__bxST.kill(); } catch (error) { /* no-op */ }
    node.__bxST = null;
    node.__bxArmed = false;
    delete node.dataset.bxEnter;
    delete node.dataset.bxEnterState;
    delete node.dataset.bxDressed;
    node.querySelectorAll('.bx-obj__shutter').forEach(function (shutter) {
      if (shutter.parentNode) shutter.parentNode.removeChild(shutter);
    });
    if (gsap) {
      gsap.set(node, { clearProps: 'opacity,visibility,transform,filter' });
      if (fx) {
        if (fx.head) gsap.set(fx.head, { clearProps: 'all' });
        if (fx.glow) gsap.set(fx.glow, { clearProps: 'opacity,visibility,transform' });
        if (fx.curtain) gsap.set(fx.curtain, { clearProps: 'opacity,visibility,transform' });
        if (fx.body) gsap.set(fx.body, { clearProps: 'opacity,visibility,transform' });
        if (fx.image) gsap.set(fx.image, { clearProps: 'opacity,visibility,transform,filter' });
      }
    }
    if (fx && fx.parts) {
      fx.parts.forEach(function (part) {
        part.style.removeProperty('opacity');
        part.style.removeProperty('transform');
        part.style.removeProperty('visibility');
      });
    }
  }

  function playEntrance(node) {
    var fx = node.__bxFx;
    if (!fx || node.dataset.bxEnterState === 'played') return;
    node.dataset.bxEnterState = 'played';

    var compact = compactQuery.matches;
    var dir = node.getAttribute('data-bx-dir') || 'side';
    var distance = compact ? 26 : 46;
    var panel = node.matches(PANEL_SELECTOR);
    var timeline = gsap.timeline({
      defaults: { ease: 'power3.out' },
      onComplete: function () { markSeen(); }
    });
    fx.tweens.push(timeline);

    timeline.to(node, {
      autoAlpha: 1,
      x: 0,
      y: 0,
      duration: compact ? .62 : (panel ? .86 : .74)
    }, 0);

    if (fx.image) {
      timeline.fromTo(fx.image,
        { scale: 1.1, filter: 'brightness(.6) saturate(.65)' },
        { scale: 1, filter: 'brightness(1) saturate(1)', duration: compact ? 1 : 1.2, ease: 'power2.out' },
        0);
    }

    if (fx.glow) {
      // Световая протяжка проносится слева направо, пока объект встаёт.
      timeline.set(fx.glow, { autoAlpha: .85, xPercent: -120 }, 0);
      timeline.to(fx.glow, {
        xPercent: 120,
        duration: compact ? .62 : .78,
        ease: 'power2.inOut'
      }, .06);
      timeline.to(fx.glow, { autoAlpha: 0, duration: .2, ease: 'power1.out' }, compact ? .62 : .78);
    }

    if (fx.curtain) {
      // Шторка уезжает вниз из-под клипа — объект открывается сверху вниз.
      timeline.to(fx.curtain, {
        yPercent: 101,
        duration: compact ? .56 : .68,
        ease: 'power3.inOut'
      }, .1);
      timeline.set(fx.curtain, { autoAlpha: 0 }, compact ? .68 : .82);
    }

    if (fx.head) {
      timeline.to(fx.head, { autoAlpha: 1, x: 0, duration: compact ? .42 : .54 }, .18);
    }

    if (fx.body && fx.body.length) {
      fx.body.forEach(function (part, index) {
        var shift = dir === 'left' ? -distance : distance;
        timeline.set(part, { x: shift * .45, y: shift * .06, autoAlpha: 0 }, 0);
        timeline.to(part, {
          autoAlpha: 1,
          x: 0,
          y: 0,
          duration: compact ? .44 : .56
        }, (fx.curtain ? .3 : .12) + ENTRANCE_STEP * index);
      });
    }
  }

  function armEntrance(node) {
    if (node.__bxArmed || node.dataset.bxEnterState === 'played') return;
    node.__bxArmed = true;

    var compact = compactQuery.matches;
    var dir = node.getAttribute('data-bx-dir') || 'side';
    var offset = compact ? 26 : 46;
    var head = node.querySelector(HEAD_SELECTOR);
    var body = Array.prototype.slice.call(node.querySelectorAll(BODY_SELECTOR))
      .filter(function (part) { return part.offsetParent !== null; });
    var fx = {
      tweens: [],
      curtain: node.querySelector('.bx-obj__curtain'),
      glow: node.querySelector('.bx-obj__glow'),
      image: entranceImage(node),
      head: head && head.offsetParent !== null ? head : null,
      body: body.slice(0, compact ? 3 : 5),
      parts: body.concat(head ? [head] : [])
    };

    gsap.set(node, { autoAlpha: 0, x: dir === 'left' ? -offset : offset, y: 0 });
    if (fx.curtain) gsap.set(fx.curtain, { autoAlpha: 1, yPercent: 0, transformOrigin: '50% 0%' });
    if (fx.glow) gsap.set(fx.glow, { autoAlpha: 0, xPercent: -120 });
    if (fx.head) gsap.set(fx.head, { autoAlpha: 0, x: dir === 'left' ? -offset * .5 : offset * .5 });
    if (fx.body.length) {
      gsap.set(fx.body, {
        autoAlpha: 0,
        x: dir === 'left' ? -offset * .45 : offset * .45,
        y: 0
      });
    }

    node.__bxFx = fx;
    node.dataset.bxEnter = '';
    node.dataset.bxEnterState = 'idle';

    try {
      var trigger = ScrollTrigger.create({
        trigger: node,
        start: 'top 90%',
        once: true,
        onEnter: function (self) {
          if (self.direction < 0) return;
          playEntrance(node);
        }
      });
      node.__bxST = trigger;
      entranceTriggers.push(trigger);
    } catch (error) {
      // Триггер не создался — объект обязан остаться видимым.
      resetEntrance(node);
    }
  }

  function prepareEntrance() {
    if (!gsap || !ScrollTrigger || reduced()) return;
    if (document.body.dataset.bxMotion === 'off') return;
    if (alreadySeen()) return;
    if (!entranceContext()) return;

    var found = [];
    ENTRANCE_SELECTORS.forEach(function (selector) {
      Array.prototype.forEach.call(document.querySelectorAll(selector), function (node) {
        if (!isEntranceCandidate(node)) return;
        dressEntrance(node);
        // Метка ставится сразу: вложенные ряды не должны въезжать дважды
        // (сначала как часть панели, потом как самостоятельные объекты).
        node.dataset.bxEnter = '';
        found.push(node);
      });
    });
    found.forEach(armEntrance);
    if (found.length && ScrollTrigger.refresh) ScrollTrigger.refresh();
  }

  function isEntranceCandidate(node) {
    if (node.nodeType !== 1) return false;
    if (node.dataset.bxDressed === '1' || node.hasAttribute('data-bx-enter')) return false;
    if (node.closest('[data-bx-enter], [data-reveal], .swiper, [hidden], noscript, template, dialog')) return false;
    // Карусель новостей, кубок и собственные «сцены» живут своей раскладкой.
    if (node.closest('.arena-news-widget') || node.classList.contains('register-cup')) return false;
    if (node.closest('[data-scene], [data-bx-scene]')) return false;
    var style = window.getComputedStyle(node);
    var animation = style.animationName;
    if (animation && animation !== 'none' && animation !== 'initial') return false;
    if (style.position === 'fixed' || style.position === 'sticky') return false;
    if (node.offsetParent === null && style.position !== 'fixed') return false;
    return true;
  }

  // Страховка: если триггер не сработал (например, объект вышел за пределы
  // раскладки после загрузки шрифтов), показываем всё, что уже видно.
  function entranceFailsafe() {
    if (!gsap || reduced()) return;
    document.querySelectorAll('[data-bx-enter]').forEach(function (node) {
      if (node.dataset.bxEnterState === 'played') return;
      var box = node.getBoundingClientRect();
      if (box.top < window.innerHeight * .96 && box.bottom > 0) playEntrance(node);
    });
  }

  /* =========================================================================
     3.2 Объекты страницы в статике: наезд объектов при въезде в вьюпорт
     -------------------------------------------------------------------------
     Полосы-разделители и ленты с подложкой въезжают как афиши: снизу и с
     боковым наклоном, «догоняя» взгляд. Работает на всех страницах, в том
     числе там, где исходный слой появления выключен (бойцы, сетка, стримы).
     Статическая панель (без подложки/рамки/тени) не трогается, чтобы текст
     не терял привязку к сетке. Один прогон на объект, только transform и
     opacity, без filter — ничего не размывается.
     ====================================================================== */
  var BAND_SELECTOR = [
    '.arena-shell-page section[id]',
    '.arena-shell-page .arena-media-next',
    '.bx-home .classic-footer',
    '.bx-home .arena-news-widget'
  ].join(',');

  function isBand(node) {
    if (node.nodeType !== 1) return false;
    if (node.hasAttribute('data-bx-band') || node.hasAttribute('data-bx-enter')) return false;
    if (node.closest('[data-bx-band], [data-bx-enter], [data-reveal], .swiper, [hidden], noscript, template, dialog')) return false;
    if (node.classList.contains('register-cup')) return false;
    if (node.id === 'hero') return false;
    var style = window.getComputedStyle(node);
    if (style.position === 'fixed' || style.position === 'sticky') return false;
    if (node.offsetParent === null) return false;
    var animation = style.animationName;
    if (animation && animation !== 'none' && animation !== 'initial') return false;
    var painted = style.backgroundImage !== 'none' || parseFloat(style.borderTopWidth) > 0 ||
      parseFloat(style.borderBottomWidth) > 0 || (style.boxShadow && style.boxShadow !== 'none');
    if (!painted) return false;
    if (node.getBoundingClientRect().height < 120) return false;
    return true;
  }

  function prepareBands() {
    if (!gsap || !ScrollTrigger || reduced()) return;
    if (document.body.dataset.bxMotion === 'off') return;
    document.querySelectorAll(BAND_SELECTOR).forEach(function (node) {
      if (!isBand(node)) return;
      node.setAttribute('data-bx-band', '');
      var compact = compactQuery.matches;
      gsap.fromTo(node,
        { y: compact ? 26 : 44, x: compact ? 0 : -18, opacity: 0 },
        {
          y: 0,
          x: 0,
          opacity: 1,
          duration: compact ? .8 : .95,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: node,
            start: 'top 88%',
            once: true
          }
        });
    });
  }

  /* =========================================================================
     4. Заголовки: SplitText (построчное появление)
     ====================================================================== */
  var SPLIT_SELECTORS = [
    '.bx-home #video-title',
    '.bx-home #sections-title',
    '.bx-home #tournament-title',
    '.bx-home #home-feed-title',
    '.bx-home #news-widget-title',
    '.bx-home #classic-register-title',
    '.bx-home .broadcast-lineup h3',
    '.arena-shell-page .arena-news-heading h2',
    '.arena-shell-page :is(#catalog-title, #about-manifesto)',
    '.arena-shell-page .arena-media-next h2'
  ];

  function splitHeadings() {
    if (!gsap || !SplitTextPlugin || !ScrollTrigger || reduced()) return;

    SPLIT_SELECTORS.forEach(function (selector) {
      Array.prototype.forEach.call(document.querySelectorAll(selector), function (heading) {
        if (heading.dataset.bxSplit === 'done') return;
        if (heading.closest('[data-reveal], .swiper, [hidden]')) return;
        if (heading.offsetParent === null) return;
        var text = (heading.textContent || '').trim();
        if (!text || text.length > 90) return;
        var animation = window.getComputedStyle(heading).animationName;
        if (animation && animation !== 'none' && animation !== 'initial') return;

        var split;
        try {
          split = new SplitTextPlugin(heading, {
            type: 'lines',
            linesClass: 'bx-split-line',
            mask: 'lines',
            autoSplit: false,
            aria: 'auto'
          });
        } catch (error) {
          return;
        }
        if (!split || !split.lines || !split.lines.length) return;

        heading.dataset.bxSplit = 'done';
        gsap.set(heading, { opacity: 1 });
        gsap.from(split.lines, {
          yPercent: 112,
          opacity: 0,
          duration: compactQuery.matches ? 1.12 : 1.25,
          ease: 'power3.out',
          stagger: compactQuery.matches ? 0.16 : 0.14,
          scrollTrigger: { trigger: heading, start: 'top 92%', once: true }
        });
      });
    });
  }

  // Страховка для разрезанных заголовков: если триггер не сработал,
  // слова не должны остаться «спрятанными» под маской.
  function splitFailsafe() {
    if (!gsap) return;
    document.querySelectorAll('[data-bx-split="done"]').forEach(function (heading) {
      var lines = heading.querySelectorAll('.bx-split-line');
      if (!lines.length) return;
      var box = heading.getBoundingClientRect();
      if (box.top > window.innerHeight) return;
      var shifted = false;
      var animating = false;
      Array.prototype.forEach.call(lines, function (line) {
        if (gsap.isTweening(line)) animating = true;
        if (Math.abs(parseFloat(gsap.getProperty(line, 'yPercent')) || 0) > 3) shifted = true;
      });
      if (animating) return;
      if (!shifted) return;
      gsap.to(lines, { yPercent: 0, opacity: 1, duration: 0.72, ease: 'power2.out', overwrite: true });
    });
  }

  /* =========================================================================
     5. Мягкий параллакс декоративных объектов
     ====================================================================== */
  function buildParallax() {
    if (!gsap || !ScrollTrigger || reduced()) return;
    document.querySelectorAll('[data-bx-parallax]').forEach(function (node) {
      if (node.dataset.bxParallax === 'done') return;
      var amount = parseFloat(node.dataset.bxParallax) || -6;
      node.dataset.bxParallax = 'done';
      gsap.to(node, {
        yPercent: amount,
        ease: 'none',
        scrollTrigger: {
          trigger: node.closest('section') || node,
          start: 'top bottom',
          end: 'bottom top',
          scrub: 0.6
        }
      });
    });
  }

  /* =========================================================================
     5.1 Герой: «табло арены» — механический split-flap
     Буквы перелистываются ступенчато внутри своих окошек, X встаёт последним
     с короткой вспышкой. Раз в 10 секунд табло плавно «обновляется». Только transform и opacity — ни блюра на буквах, ни
     масштаба всего блока, поэтому кадры не плывут.
     ====================================================================== */
  function buildHeroTitle() {
    var title = byId('hero-title');
    if (!title || !gsap || !SplitTextPlugin) return;
    if (title.dataset.bxTitle === 'done' || reduced()) return;

    var hero = byId('hero') || title;
    var content = title.closest('.hero-content');
    var words = Array.prototype.slice.call(title.querySelectorAll('.hero-word'));
    var xMark = title.querySelector('.hero-x');
    if (words.length < 2 || !xMark) return;

    var splits = [];
    var chars = [];
    words.forEach(function (word) {
      try {
        var split = new SplitTextPlugin(word, { type: 'chars', charsClass: 'bx-char', aria: 'auto' });
        splits.push(split);
        chars = chars.concat(split.chars);
      } catch (error) {
        // не смогли разрезать слово — используем его целиком
        chars.push(word);
      }
    });
    if (!chars.length) return;
    title.dataset.bxTitle = 'done';

    // Окошко табло: буква едет внутри маски со скрытым переполнением.
    var slots = [];
    function makeSlot(node) {
      var slot = document.createElement('span');
      slot.className = 'bx-slot';
      node.parentNode.insertBefore(slot, node);
      slot.appendChild(node);
      slots.push(slot);
      return slot;
    }
    chars.forEach(makeSlot);
    makeSlot(xMark);

    var flash = document.createElement('span');
    flash.className = 'bx-flash';
    flash.setAttribute('aria-hidden', 'true');
    title.insertBefore(flash, title.firstChild);

    var support = Array.prototype.slice.call(
      document.querySelectorAll('.bx-home .hero-context, .bx-home .hero-slogan, .bx-home .hero-actions > *')
    );
    var moving = slots.concat([xMark]).concat(support);

    var played = false;
    var intro = null;
    var cycle = null;
    var scrollLayer = null;
    var heroVisible = true;

    gsap.set(flash, { xPercent: -50, yPercent: -50, opacity: 0 });
    gsap.set(chars, { yPercent: 105, opacity: 0 });
    gsap.set(xMark, { yPercent: 105, opacity: 0 });
    gsap.set(support, { opacity: 0 });

    function openSlots() {
      slots.forEach(function (slot) { slot.classList.add('is-open'); });
    }
    function closeSlots() {
      slots.forEach(function (slot) { slot.classList.remove('is-open'); });
    }

    /* --- Периодическое «обновление табло» раз в ~10 секунд --------------- */
    function buildCycle() {
      var compact = compactQuery.matches;
      var step = compact ? 0.021 : 0.028;
      var outAt = 0.16;
      var backAt = outAt + step * chars.length + 0.04;
      var tl = gsap.timeline({
        delay: 10,
        repeat: -1,
        repeatDelay: compact ? 8.4 : 8.6,
        defaults: { overwrite: 'auto' }
      });

      tl.call(closeSlots, null, 0)
        .to(chars, { yPercent: 105, duration: 0.22, ease: 'steps(3)', stagger: { each: step } }, 0)
        .set(chars, { yPercent: -105 }, backAt)
        .to(chars, { yPercent: 0, duration: 0.3, ease: 'steps(4)', stagger: { each: step } }, backAt + 0.02)
        .to(xMark, { yPercent: 105, duration: 0.18, ease: 'steps(2)' }, outAt)
        .set(xMark, { yPercent: -105 }, outAt + 0.16)
        .to(xMark, { yPercent: 0, duration: 0.3, ease: 'steps(3)' }, outAt + 0.18)
        .fromTo(flash, { opacity: 0, scale: 0.8 },
          { opacity: compact ? 0.2 : 0.3, scale: 1, duration: 0.18, ease: 'power2.out' }, outAt + 0.18)
        .to(flash, { opacity: 0, scale: 1.2, duration: 0.5, ease: 'power2.out' }, outAt + 0.3)
        .call(openSlots, null, outAt + 0.62);

      return tl;
    }

    function startCycle() {
      if (cycle || reduced()) return;
      if (document.body.dataset.bxMotion === 'off') return;
      cycle = buildCycle();
      syncLoop();
    }

    function stopCycle() {
      if (!cycle) return;
      cycle.kill();
      cycle = null;
      gsap.set(chars, { yPercent: 0, opacity: 1, clearProps: 'filter' });
      gsap.set(xMark, { yPercent: 0, opacity: 1 });
      gsap.set(flash, { opacity: 0, clearProps: 'transform' });
      openSlots();
    }

    // Не жжём батарею: табло обновляется, только когда герой на экране.
    function syncLoop() {
      if (!cycle) return;
      if (heroVisible && !document.hidden && !reduced()) cycle.resume();
      else cycle.pause();
    }

    /* --- Скролл-слой: буквы расходятся веером от X ------------------------ */
    function buildScrollType() {
      if (!gsap || !ScrollTrigger || reduced() || scrollLayer) return;
      if (document.body.dataset.bxMotion === 'off') return;
      var compact = compactQuery.matches;
      var wordOne = words[0] ? Array.prototype.slice.call(words[0].querySelectorAll('.bx-slot')) : [];
      var wordTwo = words[1] ? Array.prototype.slice.call(words[1].querySelectorAll('.bx-slot')) : [];
      if (!wordOne.length && !wordTwo.length) return;

      var step = compact ? 2.4 : 6.5;
      var offset = function (index, total) { return (index - (total - 1) / 2) * step; };

      scrollLayer = gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: {
          trigger: hero,
          start: 'top top',
          end: 'bottom top',
          scrub: 0.7,
          invalidateOnRefresh: true
        }
      });

      if (wordOne.length) {
        scrollLayer.to(wordOne, { x: function (i) { return offset(i, wordOne.length); }, duration: 1 }, 0);
      }
      if (wordTwo.length) {
        scrollLayer.to(wordTwo, { x: function (i) { return offset(i, wordTwo.length); }, duration: 1 }, 0);
      }
      scrollLayer.to(xMark, { scale: compact ? 1.1 : 1.2, rotate: compact ? -3 : -7, duration: 1 }, 0);
    }

    /* --- Магнитные буквы: окошки тянутся к курсору ------------------------ */
    function buildMagnet() {
      if (!gsap || reduced() || !hoverQuery.matches) return;
      if (title.dataset.bxMagnet === 'done' || !slots.length) return;
      title.dataset.bxMagnet = 'done';

      var radius = compactQuery.matches ? 110 : 160;
      var lift = compactQuery.matches ? 4 : 7;
      var setters = slots.map(function (slot) {
        return {
          node: slot,
          move: gsap.quickTo(slot, 'yPercent', { duration: 0.4, ease: 'power3.out' }),
          grow: gsap.quickTo(slot, 'scale', { duration: 0.4, ease: 'power3.out' })
        };
      });
      var frame = 0;
      var pointer = null;

      function apply() {
        frame = 0;
        if (!pointer) return;
        setters.forEach(function (setter) {
          var box = setter.node.getBoundingClientRect();
          var dx = pointer.x - (box.left + box.width / 2);
          var dy = pointer.y - (box.top + box.height / 2);
          var distance = Math.sqrt(dx * dx + dy * dy);
          var pull = Math.max(0, 1 - distance / radius);
          setter.move(-lift * pull);
          setter.grow(1 + 0.035 * pull);
        });
      }

      function release() {
        pointer = null;
        setters.forEach(function (setter) { setter.move(0); setter.grow(1); });
      }

      title.addEventListener('pointermove', function (event) {
        if (event.pointerType !== 'mouse') return;
        pointer = { x: event.clientX, y: event.clientY };
        if (!frame) frame = requestAnimationFrame(apply);
      }, { passive: true });
      title.addEventListener('pointerleave', release, { passive: true });
    }

    /* --- Вступление: табло набирает строку ------------------------------- */
    function play() {
      if (played) return;
      played = true;
      var compact = compactQuery.matches;
      // Мобильная версия сохраняет характер табло. На ПК — плавное
      // непрерывное раскрытие букв без ступенчатого steps()-движения.
      var step = compact ? 0.018 : 0.022;
      var flip = compact ? 0.62 : 0.66;

      var tl = gsap.timeline({
        defaults: { overwrite: 'auto' },
        onComplete: function () {
          openSlots();
          gsap.set(chars, { clearProps: 'opacity,transform' });
          gsap.set(xMark, { clearProps: 'transform' });
          gsap.set(flash, { opacity: 0, clearProps: 'transform' });
          gsap.set(title, { clearProps: 'transform' });
          if (content) gsap.set(content, { clearProps: 'transform' });
          // На ПК заголовок проигрывается один раз: без повторного «перелистывания»,
          // веера при прокрутке и магнитного дёрганья от курсора.
          // Заголовок остаётся неподвижным после единственного плавного появления.
          // Повторные перелистывания и scroll-раздвижение отключены на всех экранах.
        }
      });
      intro = tl;

      // 1. буквы перелистываются слева направо ступенями
      tl.to(chars, { opacity: 1, duration: compact ? 0.18 : 0.22, ease: 'none', stagger: { each: step, from: 'start' } }, 0)
        .to(chars, { yPercent: 0, duration: flip, ease: 'power3.out', stagger: { each: step, from: 'start' } }, 0);

      // 2. X встаёт последним и бьёт вспышкой
      var xAt = (compact ? 0.2 : 0.18) + step * chars.length;
      tl.to(xMark, { opacity: 1, duration: compact ? 0.18 : 0.2, ease: 'none' }, xAt)
        .to(xMark, { yPercent: 0, duration: 0.62, ease: 'power3.out' }, xAt)
        .fromTo(flash, { opacity: 0, scale: 0.7 },
          { opacity: compact ? 0.5 : 0.24, scale: 1, duration: compact ? 0.16 : 0.24, ease: 'power2.out' }, xAt + (compact ? 0.3 : 0.38))
        .to(flash, { opacity: 0, scale: 1.18, duration: compact ? 0.4 : 0.5, ease: 'power2.out' }, xAt + (compact ? 0.46 : 0.48));

      // Дополнительная волна убрана: она создавала ощущение дрожания,
      // особенно заметное на мобильных экранах.

      if (content) {
        tl.fromTo(content, { y: compact ? 10 : 20 },
          { y: 0, duration: compact ? 0.8 : 1.2, ease: 'power3.out' }, 0);
      }

      var context = '.bx-home .hero-context';
      var slogan = '.bx-home .hero-slogan';
      var actions = '.bx-home .hero-actions > *';
      tl.fromTo(context, { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.5, ease: 'power2.out' }, xAt + 0.45)
        .fromTo(slogan, { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.55, ease: 'power3.out' }, xAt + 0.8)
        .fromTo(actions, { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.5, ease: 'power3.out', stagger: 0.05 }, xAt + 1.05);

      return tl;
    }

    // Ждём шрифты, но не дольше 260 мс: табло не должно зависеть от сети.
    var kickoff = function () {
      try {
        play();
      } catch (error) {
        gsap.set(moving, { clearProps: 'opacity,transform' });
        openSlots();
      }
    };

    if (document.fonts && document.fonts.ready) {
      Promise.race([
        document.fonts.ready,
        new Promise(function (resolve) { setTimeout(resolve, 260); })
      ]).then(kickoff).catch(kickoff);
    } else {
      kickoff();
    }

    // Пауза табло вне экрана и в фоновой вкладке.
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries) {
        heroVisible = !!(entries[0] && entries[0].isIntersecting);
        syncLoop();
      }, { threshold: 0 });
      io.observe(hero);
    }
    document.addEventListener('visibilitychange', syncLoop);

    // Страховка: текст обязан стать видимым при любом сбое.
    setTimeout(function () {
      if (!played) kickoff();
      openSlots();
      document.querySelectorAll('#hero-title .bx-char, #hero-title .bx-char, #hero-title .hero-word, #hero-title .hero-x, .bx-home .hero-context, .bx-home .hero-slogan, .bx-home .hero-actions > *')
        .forEach(function (node) {
          if (parseFloat(window.getComputedStyle(node).opacity) < 0.05) {
            gsap.set(node, { opacity: 1, yPercent: 0, y: 0, x: 0, scale: 1 });
          }
        });
    }, 3900);

    motion.heroTitle = {
      replay: function () {
        stopCycle();
        if (scrollLayer) {
          try { if (scrollLayer.scrollTrigger) scrollLayer.scrollTrigger.kill(); scrollLayer.kill(); } catch (error) { /* no-op */ }
          scrollLayer = null;
        }
        if (intro) { try { intro.kill(); } catch (error) { /* no-op */ } intro = null; }
        played = false;
        closeSlots();
        gsap.set(slots, { clearProps: 'transform' });
        gsap.set(chars, { yPercent: 105, opacity: 0 });
        gsap.set(xMark, { yPercent: 105, opacity: 0 });
        gsap.set(flash, { opacity: 0, clearProps: 'transform' });
        gsap.set(support, { opacity: 0 });
        try { play(); } catch (error) { /* no-op */ }
      },
      pulse: function () {
        if (cycle) { try { cycle.restart(false); } catch (error) { /* no-op */ } }
        else startCycle();
      },
      stopCycle: stopCycle,
      scroll: function () { return scrollLayer; },
      splits: splits
    };
  }

  /* =========================================================================
     6. Typed.js — живая строка под логотипом героя
     ====================================================================== */
  function buildTyped() {
    if (!TypedCtor || reduced()) return;
    document.querySelectorAll('[data-bx-typed]').forEach(function (node) {
      if (node.dataset.bxTyped === 'done') return;
      var raw = node.getAttribute('data-bx-typed') || '';
      var strings = raw.split('|').map(function (line) { return line.trim(); }).filter(Boolean);
      if (strings.length < 2) return;
      node.dataset.bxTyped = 'done';
      node.removeAttribute('data-bx-typed');
      try {
        new TypedCtor(node, {
          strings: strings,
          typeSpeed: 46,
          backSpeed: 24,
          backDelay: 2400,
          startDelay: compactQuery.matches ? 1500 : 2300,
          loop: true,
          smartBackspace: true,
          showCursor: true,
          cursorChar: '▌',
          contentType: 'text'
        });
      } catch (error) {
        node.textContent = strings[0];
      }
    });
  }

  /* =========================================================================
     7. Swiper — свайп-деки для второстепенных лент на узких экранах
     ====================================================================== */
  var decks = new WeakMap();
  var deckRegistry = [];
  var mutedDecks = new WeakSet();

  function deckItems(container) {
    var wrapper = decks.get(container);
    if (!wrapper) return Array.prototype.slice.call(container.children);
    return Array.prototype.slice.call(wrapper.children);
  }

  function muteDeck(container) {
    mutedDecks.add(container);
    setTimeout(function () { mutedDecks.delete(container); }, 500);
  }

  function mountDeck(container) {
    if (!SwiperCtor || decks.get(container)) return;
    var items = Array.prototype.slice.call(container.children).filter(function (node) { return node.nodeType === 1; });
    if (items.length < 2) return;

    muteDeck(container);

    var wrapper = document.createElement('div');
    wrapper.className = 'swiper-wrapper';
    items.forEach(function (item) {
      item.classList.add('swiper-slide');
      wrapper.appendChild(item);
    });
    container.appendChild(wrapper);
    container.classList.add('swiper', 'bx-deck');

    var pagination = document.createElement('div');
    pagination.className = 'swiper-pagination bx-deck-pagination';
    container.appendChild(pagination);
    container.bxDeckPagination = pagination;

    try {
      container.bxDeck = new SwiperCtor(container, {
        slidesPerView: 'auto',
        spaceBetween: 12,
        speed: 420,
        grabCursor: true,
        watchOverflow: true,
        freeMode: { enabled: true, momentumBounce: false, sticky: false },
        pagination: { el: pagination, clickable: true },
        a11y: { enabled: true, paginationBulletMessage: 'Перейти к элементу {{index}}' }
      });
      decks.set(container, wrapper);
      container.dataset.bxDeckState = 'mounted';
    } catch (error) {
      // Откат: возвращаем разметку в исходный вид.
      items.forEach(function (item) {
        item.classList.remove('swiper-slide');
        container.insertBefore(item, wrapper);
      });
      wrapper.remove();
      pagination.remove();
      container.bxDeckPagination = null;
      container.bxDeck = null;
      container.classList.remove('swiper', 'bx-deck');
    }
  }

  function unmountDeck(container) {
    var wrapper = decks.get(container);
    if (!wrapper) return;
    muteDeck(container);
    try { if (container.bxDeck) container.bxDeck.destroy(true, true); } catch (error) { /* no-op */ }
    container.bxDeck = null;
    Array.prototype.forEach.call(wrapper.children, function (item) {
      item.classList.remove('swiper-slide');
      container.insertBefore(item, wrapper);
    });
    wrapper.remove();
    if (container.bxDeckPagination) {
      container.bxDeckPagination.remove();
      container.bxDeckPagination = null;
    }
    container.classList.remove('swiper', 'bx-deck');
    container.style.removeProperty('padding-bottom');
    container.removeAttribute('data-bx-deck-state');
    decks.delete(container);
  }

  function syncDecks() {
    if (!SwiperCtor) return;
    deckRegistry.forEach(function (container) {
      if (!container.isConnected) return;
      var enoughItems = deckItems(container).length > 1;
      var visible = !container.hidden && container.offsetParent !== null;
      var needed = compactQuery.matches && enoughItems && visible;
      var mounted = !!decks.get(container);
      if (needed && !mounted) mountDeck(container);
      else if (!needed && mounted) unmountDeck(container);
      else if (needed && mounted) {
        try { container.bxDeck.update(); } catch (error) { /* no-op */ }
      }
    });
  }

  function registerDecks() {
    if (!SwiperCtor) return;
    document.querySelectorAll('[data-bx-deck]').forEach(function (container) {
      if (deckRegistry.indexOf(container) !== -1) return;
      deckRegistry.push(container);
      new MutationObserver(debounce(function () {
        if (mutedDecks.has(container)) return;
        var wrapper = decks.get(container);

        if (wrapper && !container.contains(wrapper)) {
          // Разметку заменил скрипт страницы — старый инстанс больше не валиден.
          try { if (container.bxDeck) container.bxDeck.destroy(true, true); } catch (error) { /* no-op */ }
          container.bxDeck = null;
          if (container.bxDeckPagination) {
            container.bxDeckPagination.remove();
            container.bxDeckPagination = null;
          }
          container.classList.remove('swiper', 'bx-deck');
          decks.delete(container);
        } else if (wrapper) {
          unmountDeck(container);
        }
        syncDecks();
      }, 220)).observe(container, { childList: true });
    });
    syncDecks();
  }

  /* =========================================================================
     8. Подсветка карточек под курсором
     ====================================================================== */
  var SPOT_SELECTORS = [
    '.bx-home .next-tournament',
    '.bx-home .home-feed',
    '.bx-home .classic-register-panel',
    '.arena-shell-page :is(.arena-news-card, .arena-stream-card, .arena-rank-poster, .arena-tournament-card, .arena-media-empty, .arena-destination, .account-panel, .profile-preview)'
  ];

  function buildSpotlights() {
    if (!hoverQuery.matches || reduced()) return;
    var nodes = [];
    SPOT_SELECTORS.forEach(function (selector) {
      Array.prototype.forEach.call(document.querySelectorAll(selector), function (node) {
        if (node.dataset.bxSpot === 'on') return;
        node.dataset.bxSpot = 'on';
        node.classList.add('bx-spot-host');
        nodes.push(node);
      });
    });
    if (!nodes.length) return;

    nodes.forEach(function (host) {
      host.addEventListener('pointermove', function (event) {
        if (event.pointerType !== 'mouse') return;
        var box = host.getBoundingClientRect();
        host.style.setProperty('--bx-mx', Math.round(event.clientX - box.left) + 'px');
        host.style.setProperty('--bx-my', Math.round(event.clientY - box.top) + 'px');
      }, { passive: true });
      host.addEventListener('pointerleave', function () {
        host.style.removeProperty('--bx-mx');
        host.style.removeProperty('--bx-my');
      }, { passive: true });
    });
  }

  /* =========================================================================
     9. Индикатор прогресса чтения + табло обратного отсчёта
     ====================================================================== */
  var progressBar = null;

  function buildProgress() {
    if (!isHome) return;
    progressBar = document.createElement('div');
    progressBar.className = 'bx-progress';
    progressBar.setAttribute('aria-hidden', 'true');
    progressBar.innerHTML = '<span></span>';
    body.appendChild(progressBar);

    var bar = progressBar.firstChild;
    var frame = 0;

    function paint() {
      frame = 0;
      var scrollable = document.documentElement.scrollHeight - window.innerHeight;
      var ratio = scrollable > 0 ? Math.min(1, Math.max(0, window.scrollY / scrollable)) : 0;
      bar.style.transform = 'scaleX(' + ratio.toFixed(4) + ')';
    }

    window.addEventListener('scroll', function () {
      if (frame) return;
      frame = requestAnimationFrame(paint);
    }, { passive: true });
    window.addEventListener('resize', paint);
    paint();
  }

  function buildClock() {
    var clock = byId('countdown');
    if (!clock || !gsap || reduced()) return;
    var observer = new MutationObserver(function () {
      if (clock.hidden || clock.dataset.bxIdle === '1') return;
      Array.prototype.forEach.call(clock.querySelectorAll('b'), function (digit) {
        gsap.fromTo(digit, { yPercent: -55, opacity: 0.25 }, {
          yPercent: 0,
          opacity: 1,
          duration: 0.5,
          ease: 'back.out(2.2)',
          overwrite: true
        });
      });
    });
    observer.observe(clock, { childList: true, characterData: true, subtree: true });
  }

  /* =========================================================================
     10. Наблюдение за динамическим контентом
     ====================================================================== */
  var contentObserver = null;

  function hasNewBlocks(records) {
    for (var i = 0; i < records.length; i += 1) {
      var record = records[i];
      if (record.type !== 'childList') continue;
      for (var j = 0; j < record.addedNodes.length; j += 1) {
        var node = record.addedNodes[j];
        if (node.nodeType !== 1) continue;
        if (node.classList.contains('bx-toast-fallback')) continue;
        if (node.closest && node.closest('#countdown, .toastify, .bx-progress')) continue;
        return true;
      }
    }
    return false;
  }

  function watchContent() {
    var main = byId('main') || document.querySelector('.arena-shell-content') || document.body;
    if (!main) return;
    var refresh = debounce(function () {
      if (reduced()) return;
      prepareEntrance();
      prepareBands();
      splitHeadings();
      buildSpotlights();
      registerDecks();
      if (ScrollTrigger) ScrollTrigger.refresh();
    }, 260);

    contentObserver = new MutationObserver(function (records) {
      if (!hasNewBlocks(records)) return;
      refresh();
    });
    contentObserver.observe(main, { childList: true, subtree: true });
  }

  /* =========================================================================
     11. Запуск
     ====================================================================== */
  function boot() {
    try { startLenis(); } catch (error) { /* no-op */ }
    try { buildProgress(); } catch (error) { /* no-op */ }
    try { prepareEntrance(); } catch (error) { /* no-op */ }
    try { prepareBands(); } catch (error) { /* no-op */ }
    try { splitHeadings(); } catch (error) { /* no-op */ }
    try { buildParallax(); } catch (error) { /* no-op */ }
    try { buildTyped(); } catch (error) { /* no-op */ }
    try { buildSpotlights(); } catch (error) { /* no-op */ }
    try { buildClock(); } catch (error) { /* no-op */ }
    try { registerDecks(); } catch (error) { /* no-op */ }
    try { watchContent(); } catch (error) { /* no-op */ }

    motion.ready = true;
    window.BXArenaMotion = motion;

    setTimeout(function () { entranceFailsafe(); splitFailsafe(); }, 2600);
    if (ScrollTrigger) setTimeout(function () { ScrollTrigger.refresh(); }, 900);
  }

  // Реакция на смену системных предпочтений и размера окна.
  var onMotionPreference = function () {
    if (reduced()) {
      stopLenis();
      document.querySelectorAll('[data-bx-enter]').forEach(resetEntrance);
      document.querySelectorAll('[data-bx-split="done"] .bx-split-line').forEach(function (line) {
        line.style.opacity = '';
        line.style.transform = '';
      });
      if (motion.heroTitle && motion.heroTitle.stopCycle) motion.heroTitle.stopCycle();
      if (scrollLayer) {
        try { if (scrollLayer.scrollTrigger) scrollLayer.scrollTrigger.kill(); scrollLayer.kill(); } catch (error) { /* no-op */ }
        scrollLayer = null;
      }
      if (gsap) {
        gsap.set('#hero-title, #hero-title .hero-word, #hero-title .bx-char, #hero-title .hero-x, #hero-title .bx-slot, #hero-title .bx-flash, .bx-home .hero-context, .bx-home .hero-slogan, .bx-home .hero-actions > *, .bx-home .hero-content',
          { clearProps: 'all' });
      }
    } else {
      startLenis();
      prepareEntrance();
    }
  };

  if (motionQuery.addEventListener) motionQuery.addEventListener('change', onMotionPreference);
  if (hoverQuery.addEventListener) hoverQuery.addEventListener('change', function () {
    if (hoverQuery.matches) startLenis(); else stopLenis();
  });
  if (compactQuery.addEventListener) compactQuery.addEventListener('change', debounce(syncDecks, 200));

  // Заголовок готовим сразу: чем раньше спрячем символы, тем меньше шансов
  // увидеть «готовый» текст до начала анимации.
  try { buildHeroTitle(); } catch (error) { /* no-op */ }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }

  window.addEventListener('load', function () {
    if (ScrollTrigger) ScrollTrigger.refresh();
    entranceFailsafe();
    splitFailsafe();
    syncDecks();
  });

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(function () {
      if (ScrollTrigger) ScrollTrigger.refresh();
      entranceFailsafe();
      splitFailsafe();
    }).catch(function () { /* no-op */ });
  }

  /* =========================================================================
     12. Публичный API
     ====================================================================== */
  var api = window.BX || {};
  api.toast = toast;
  api.motion = motion;
  api.achievements = {
    unlock: unlockAchievement,
    list: function () { return ACHIEVEMENTS; },
    seen: function () { return readStore(ACH_KEY) || {}; }
  };
  api.motion.refresh = function () {
    if (ScrollTrigger) ScrollTrigger.refresh();
    prepareEntrance();
    prepareBands();
    syncDecks();
  };
  api.motion.entrance = {
    // Снять отметку сессии и, если нужно, сразу переиграть вход на странице.
    reset: function (replay) {
      try { sessionStorage.removeItem(sessionKey()); } catch (error) { /* no-op */ }
      entranceTriggers = [];
      document.querySelectorAll('[data-bx-enter]').forEach(resetEntrance);
      if (replay) prepareEntrance();
    }
  };
  window.BX = api;
})();
