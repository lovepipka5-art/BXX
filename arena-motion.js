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
  var NOTICE_DELAY_TOKEN = {};

  var NOTICE_ICONS = {
    success: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>',
    error: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7.5v5.5"/><path d="M12 16.4h.01"/></svg>',
    warn: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3.5 2.8 20h18.4L12 3.5Z"/><path d="M12 9.5v4.2"/><path d="M12 16.8h.01"/></svg>',
    info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5.5"/><path d="M12 7.6h.01"/></svg>',
    welcome: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v4m0 10v4M3 12h4m10 0h4M5.6 5.6l2.8 2.8m7.2 7.2 2.8 2.8m0-12.8-2.8 2.8m-7.2 7.2-2.8 2.8"/><circle cx="12" cy="12" r="3"/></svg>',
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
      if (card.bxEntrance) card.bxEntrance.kill();
      var isAchievement = card.classList.contains('bx-notice--achievement') || card.classList.contains('bx-notice--welcome');
      if (isAchievement) {
        var exit = gsap.timeline({ onComplete: remove });
        var copy = card.querySelector('.bx-notice__text');
        var badge = card.querySelector('.bx-notice__icon');
        var reward = card.querySelector('.bx-notice__reward');
        if (copy) exit.to(copy, { autoAlpha: 0, y: -5, duration: 0.16, ease: 'power1.in' }, 0);
        if (reward) exit.to(reward, { autoAlpha: 0, y: -5, scale: 0.82, duration: 0.19, ease: 'power1.in' }, 0.02);
        if (badge) exit.to(badge, { autoAlpha: 0, x: -8, scale: 0.82, rotation: 10, duration: 0.2, ease: 'power2.in' }, 0.03);
        exit.to(card, { autoAlpha: 0, x: 28, scale: 0.98, duration: 0.26, ease: 'power2.in' }, 0.1);
        card.bxExit = exit;
      } else {
        gsap.to(card, { opacity: 0, y: 10, scale: 0.97, duration: 0.24, ease: 'power2.in', onComplete: remove });
      }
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
    var xpReward = data.progressionToken === XP_NOTIFY_TOKEN ? Math.max(0, Number(data.xpReward) || 0) : 0;
    if (!NOTICE_ICONS[level]) level = 'info';

    if ((level === 'achievement' || level === 'welcome') && data.noticeDelayToken !== NOTICE_DELAY_TOKEN) {
      var queuedPayload = {};
      Object.keys(data).forEach(function (name) { queuedPayload[name] = data[name]; });
      queuedPayload.noticeDelayToken = NOTICE_DELAY_TOKEN;
      window.setTimeout(function () { notify(queuedPayload); }, 2000);
      return null;
    }

    var key = title + '|' + description;
    var now = Date.now();
    if (key === lastNotice.key && now - lastNotice.at < 900) return null;
    lastNotice = { key: key, at: now };

    var host = stackNode();
    var card = document.createElement('div');
    card.className = 'bx-notice bx-notice--' + level;
    if (xpReward > 0) card.classList.add('bx-notice--has-reward');
    card.setAttribute('role', level === 'error' ? 'alert' : 'status');
    var trustedIcon = (level === 'achievement' || level === 'welcome') && data.icon && Object.keys(ACHIEVEMENT_ICONS).some(function (id) { return ACHIEVEMENT_ICONS[id] === data.icon; });
    var iconMarkup = trustedIcon
      ? (data.icon.indexOf('uploads/achievements/') === 0
        ? '<img class="bx-notice__achievement-image" src="' + data.icon + '" alt="" draggable="false">'
        : data.icon)
      : (NOTICE_ICONS[level] || NOTICE_ICONS.info);
    card.innerHTML =
      '<span class="bx-notice__icon" aria-hidden="true">' + iconMarkup + '</span>' +
      '<div class="bx-notice__text">' +
        (title ? '<p class="bx-notice__title"></p>' : '') +
        (description ? '<p class="bx-notice__desc"></p>' : '') +
      '</div>' +
      (xpReward > 0 ? '<span class="bx-notice__reward"><b>+' + xpReward + '</b><small>XP</small></span>' : '') +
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

    if (gsap && !reduced() && (level === 'achievement' || level === 'welcome')) {
      var entrance = gsap.timeline();
      entrance.fromTo(card,
        { autoAlpha: 0, x: 32, scale: 0.98 },
        { autoAlpha: 1, x: 0, scale: 1, duration: 0.48, ease: 'power3.out' });
      card.bxEntrance = entrance;
      var badge = card.querySelector('.bx-notice__icon');
      if (badge) entrance.fromTo(badge, { autoAlpha: 0, scale: 0.9 },
        { autoAlpha: 1, scale: 1, duration: 0.28, ease: 'power2.out' }, 0);
      var copy = card.querySelectorAll('.bx-notice__title, .bx-notice__desc');
      if (copy.length) entrance.fromTo(copy, { autoAlpha: 0, y: 9 },
        { autoAlpha: 1, y: 0, duration: 0.26, stagger: 0.065, ease: 'power2.out' }, 0.1);
      var reward = card.querySelector('.bx-notice__reward');
      if (reward) entrance.fromTo(reward, { autoAlpha: 0, scale: 0.84, y: 4 },
        { autoAlpha: 1, scale: 1, y: 0, duration: 0.34, ease: 'power2.out' }, 0.18);
    } else if (!reduced() && (level === 'achievement' || level === 'welcome')) {
      card.classList.add('bx-notice--entry-css');
    } else if (gsap && !reduced()) {
      gsap.fromTo(card, { opacity: 0, y: 14, scale: 0.97 },
        { opacity: 1, y: 0, scale: 1, duration: 0.32, ease: 'power3.out' });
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
    registered: { title: 'Первый шаг', description: 'Аккаунт создан. Подтверди почту и выходи на арену.' },
    auth: { title: 'Свой', description: 'Вход выполнен — теперь ты внутри.' }
  };

  var ACHIEVEMENT_ICONS = {
 first_visit: 'uploads/achievements/01-init-prizyv-areny.png',
 returned: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M38 16a16 16 0 1 0 3 11"/><path d="M34 7v11h11M24 14v11l8 5"/><path d="m12 36 5-1-1 5"/></svg>',
 all_sections: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="24" cy="24" r="18"/><circle cx="24" cy="24" r="4"/><path d="m24 6 4 14-4 4-4-4 4-14Zm18 18-14 4-4-4 4-4 14 4ZM24 42l-4-14 4-4 4 4-4 14ZM6 24l14-4 4 4-4 4-14-4Z"/></svg>',
 bracket: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 8h11v10H7zM30 30h11v10H30zM18 13h7a7 7 0 0 1 7 7v10M7 30h11V20H7zM18 35h7a7 7 0 0 0 7-7"/><path d="m21 23 4 4 8-9"/></svg>',
 registered: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m24 4 16 7v11c0 10-6.5 17-16 22C14.5 39 8 32 8 22V11l16-7Z"/><path d="m16 24 5 5 11-12"/><path d="M16 12h16"/></svg>',
 auth: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 16 13 8l8 3 3-5 3 5 8-3 5 8-4 7 4 9-10 4-6-5-6 5-10-4 4-9-4-7Z"/><path d="M15 23h7m4 0h7m-17 7 8-3 8 3M24 28v5"/><path d="M20 18v-3m8 3v-3"/></svg>'
 };
  var achievementArtworkPreload = new Image();
  achievementArtworkPreload.decoding = 'async';
  achievementArtworkPreload.src = ACHIEVEMENT_ICONS.first_visit;
 var ACH_KEY = 'bx-achievements';
  var XP_KEY = 'bx-progression-v1';
  var XP_NOTIFY_TOKEN = {};
  var XP_REWARDS = { registered: 50 };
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

  function currentAccountKey() {
    var auth = window.BXArenaAuth;
    return (auth && auth.session && auth.session.user && auth.session.user.id) || 'guest';
  }

  function progressionStorageKey(accountId) { return XP_KEY + ':' + (accountId || currentAccountKey()); }
  function achievementStorageKey(accountId) { return ACH_KEY + ':' + (accountId || currentAccountKey()); }

  // XP ladder: each level costs 100 XP. Until match data is server-verified,
  // only a successful account registration grants points.
  function progressionState(accountId) {
    var stored = readStore(progressionStorageKey(accountId)) || {};
    var total = Math.max(0, Number(stored.total) || 0);
    return { total: total, level: Math.floor(total / 100) + 1, current: total % 100 };
  }

  function updateProgressionUI(accountId) {
    var panel = document.querySelector('[data-bx-progression]');
    if (!panel) return;
    var state = progressionState(accountId);
    var fill = panel.querySelector('[data-bx-xp-fill]');
    if (fill) fill.style.width = state.current + '%';
    var level = panel.querySelector('[data-bx-xp-level]');
    if (level) level.textContent = String(state.level);
    var total = panel.querySelector('[data-bx-xp-total]');
    if (total) total.textContent = String(state.total);
    var left = panel.querySelector('[data-bx-xp-left]');
    if (left) left.textContent = String(100 - state.current);
    var bar = panel.querySelector('[role="progressbar"]');
    if (bar) { bar.setAttribute('aria-valuenow', String(state.current)); bar.setAttribute('aria-valuetext', state.current + ' из 100 XP до следующего уровня'); }
  }

  function awardXP(amount, accountId) {
    var previous = progressionState(accountId);
    var total = previous.total + Math.max(0, Number(amount) || 0);
    writeStore(progressionStorageKey(accountId), { total: total });
    updateProgressionUI(accountId);
    var next = progressionState(accountId);
    if (next.level > previous.level) {
      var panel = document.querySelector('[data-bx-progression]');
      if (panel) {
        panel.classList.remove('is-level-up');
        void panel.offsetWidth;
        panel.classList.add('is-level-up');
        window.setTimeout(function () { panel.classList.remove('is-level-up'); }, 900);
      }
      window.dispatchEvent(new CustomEvent('bx:level-up', { detail: { level: next.level, total: next.total } }));
    }
    return next;
  }
  document.addEventListener('DOMContentLoaded', function () { updateProgressionUI(); });
  updateProgressionUI();

  function unlockAchievement(id, delay, accountId) {
    if (id !== 'registered' || !ACHIEVEMENTS[id]) return false;
    var key = achievementStorageKey(accountId);
    var state = readStore(key) || {};
    if (state[id]) return false;
    state[id] = Date.now();
    writeStore(key, state);
    var data = ACHIEVEMENTS[id];
    window.setTimeout(function () {
      var xp = XP_REWARDS[id] || 0;
      if (xp) awardXP(xp, accountId);
      notify({ title: data.title, description: data.description, level: 'achievement', icon: ACHIEVEMENT_ICONS[id], xpReward: xp, progressionToken: XP_NOTIFY_TOKEN, duration: 6800 });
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
    }, 6000);
  }

  window.addEventListener('bx:toast', function (event) {
    var detail = event.detail;
    if (typeof detail === 'string') { toast(detail); return; }
    var data = detail || {};
    if (data.title || data.description) { notify(data); return; }
    toast(data.message || data.text || '', data);
  });

  // Регистрационное достижение открывается только после успешного ответа auth API,
  // а не при простой попытке отправить форму.
  window.addEventListener('bx:registration-success', function (event) {
    var accountId = event.detail && event.detail.userId;
    unlockAchievement('registered', 0, accountId);
  });

  try { trackAchievements(); } catch (error) { /* no-op */ }

  window.addEventListener('bx:auth-error', function (event) {
    var message = event.detail && event.detail.message;
    if (message) toast(message, { level: 'error' });
  });

  // ВРЕМЕННО: диагностическое приветствие появляется на каждой загрузке,
  // чтобы проверить видимость стека уведомлений на разных устройствах.
  notify({
    title: 'Добро пожаловать',
    description: 'Турнирная арена уже ждёт тебя.',
    level: 'welcome',
    icon: ACHIEVEMENT_ICONS.first_visit,
    duration: 4200
  });

  var knownUserId = null;

  function userIdOf(session) {
    return (session && session.user && session.user.id) || '';
  }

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
    if (!session || !session.user) {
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
    if (!isHome && !body.classList.contains('arena-shell-page')) return;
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
      // Keep GSAP's default lag smoothing: disabling it makes scroll-linked
      // tweens visibly jump on slower mobile devices.
      gsap.ticker.lagSmoothing(500, 33);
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
     2.1 Появление объектов при скролле
     -------------------------------------------------------------------------
     Классический приём, который используется в шаблонах вроде Xports: объект
     при входе во вьюпорт мягко проявляется и поднимается на пару десятков
     пикселей, элементы внутри приходят каскадом друг за другом. Ничего
     лишнего: только opacity и translate. Объекты, которые видны сразу при
     загрузке, тоже появляются — коротко и с нарастающей задержкой, чтобы
     первый экран не выглядел статичным. При прокрутке каждый объект
     проигрывает появление один раз, когда реально входит в кадр.
     ====================================================================== */
  var ENTRANCE_SELECTORS = [
    // Сначала появляются самостоятельные секции главной.
    '.bx-home #video',
    '.bx-home #arena-sections',
    '.bx-home .arena-ticker',
    '.bx-home #live-strip',
    '.bx-home #next-stream',
    '.bx-home #broadcast-lineup',
    '.bx-home .next-tournament',
    '.bx-home #home-feed',
    '.bx-home #bracket',
    // Динамические карточки и элементы раскрываемых блоков.
    '.bx-home .mode-keys > .mode-key',
    '.bx-home #extra-streams > *',
    '.bx-home .hub-feed-list > *',
    '.bx-home .demo-bracket-header',
    '.bx-home .demo-bracket-round',
    '.bx-home .demo-bracket-status',
    '.bx-home .classic-footer-content > *',
    '.bx-home .classic-footer-policy',
    '.bx-home .classic-footer-legal',
    // Разделы сайта.
    '.arena-shell-page .arena-news-controls',
    '.arena-shell-page :is(.arena-news-card, .arena-stream-card, .arena-rank-poster, .arena-rank-table-row, .arena-rank-table-panel, .arena-rank-aside, .arena-media-empty, .arena-media-next > div, .arena-fighter-card, .arena-tournament-card, .arena-destination, .account-panel, .account-guest, .profile-preview, .guest-emblem)',
    '.arena-shell-page :is(.arena-tournament-viewbar, .bx-tourney-results, .arena-manifesto, .arena-faq, .arena-community-panel, .arena-about-strip, .arena-about-caption)',
    '.arena-shell-page footer > div > *'
  ];

  // Крупные секции входят цельно; их внутренние части раскрываются каскадом.
  var PANEL_SELECTOR = [
    '#video', '#arena-sections',
    '.arena-ticker', '#live-strip', '#next-stream', '#broadcast-lineup',
    '.next-tournament', '#home-feed', '#bracket',
    '.arena-rank-table-panel', '.arena-rank-aside',
    '.arena-manifesto', '.arena-community-panel', '.arena-about-strip',
    '.arena-media-empty', '.arena-news-controls'
  ].join(',');

  var SECTION_PARTS = {
    video: '.bx-video__head, .bx-video__frame, .bx-video__socials',
    'arena-sections': '.feed-heading, .section-collection',
    'home-feed': ':scope > h2, :scope > .hub-filters, :scope > .feed-status, :scope > .hub-feed-list, :scope > .feed-controls',
    'broadcast-lineup': ':scope > h3, :scope > #extra-streams'
  };

  // В небольших самостоятельных карточках двигаются только функциональные акценты.
  var CONTENT_SELECTOR = [
    '.program-label', '.tournament-clock', '.bx-video__social',
    '.arena-news-meta', '.arena-rank-poster-top',
    '.classic-register-email > *', '.arena-rank-table-head', '.hub-filters'
  ].join(',');

  var entranceTriggers = [];
  // Вложенные секции могут подключаться каскадом; объединяем их refresh,
  // чтобы ScrollTrigger не пересчитывал всю страницу после каждого блока.
  // Пересчёт ScrollTrigger двигает страницу под курсором — во время прокрутки
  // это ощущается как рывок. Поэтому обновляем только когда пользователь
  // остановился, и не чаще одного раза в полсекунды.
  var lastEntranceRefresh = 0;
  var refreshSoon = debounce(function () {
    if (ScrollTrigger && ScrollTrigger.refresh) ScrollTrigger.refresh();
    lastEntranceRefresh = Date.now();
  }, 240);
  var scheduleEntranceRefresh = function () {
    if (ScrollTrigger && typeof ScrollTrigger.isScrolling === 'function' && ScrollTrigger.isScrolling()) {
      window.setTimeout(scheduleEntranceRefresh, 260);
      return;
    }
    refreshSoon();
  };

  function entranceVariant(node) {
    if (node.matches('.hub-feed-list > *, #home-news > *, .arena-news-grid > *, .arena-stream-grid > *, .arena-rank-table-row, .arena-news-card, .arena-stream-card, .arena-fighter-card, .arena-tournament-card, .arena-destination, .mode-keys > *, footer > div > *')) {
      return 'tile';
    }
    return node.matches(PANEL_SELECTOR) ? 'panel' : 'card';
  }

  function sectionParts(node) {
    var id = node.id || (node.classList.contains('classic-register-panel') ? 'classic-register-panel' : '');
    var selector = SECTION_PARTS[id];
    if (!selector) return [];
    try {
      return Array.prototype.slice.call(node.querySelectorAll(selector))
        .filter(function (part) {
          if (part.hidden || part.closest('[hidden]')) return false;
          return part.offsetParent !== null;
        });
    } catch (error) {
      return [];
    }
  }

  function resetEntrance(node) {
    if (!node) return;
    var fx = node.__bxFx;
    if (fx && fx.tweens) {
      fx.tweens.forEach(function (tween) { try { tween.kill(); } catch (error) { /* no-op */ } });
      fx.tweens = [];
    }
    try { if (node.__bxST) node.__bxST.kill(); } catch (error) { /* no-op */ }
    node.__bxST = null;
    if (gsap) {
      // У элементов со своим transform снимаем только то, что ставили сами,
      // иначе сброс стирает CSS-смещение и блок прыгает на место.
      gsap.set(node, {
        clearProps: fx && fx.opacityOnly ? 'opacity,visibility,filter,clipPath' : 'opacity,visibility,transform,filter,clipPath'
      });
      if (fx && fx.parts && fx.parts.length) gsap.set(fx.parts, { clearProps: 'opacity,visibility,transform,filter' });
      if (fx && fx.partsOpacityOnly && fx.partsOpacityOnly.length) {
        gsap.set(fx.partsOpacityOnly, { clearProps: 'opacity,visibility,filter' });
      }
      if (fx && fx.image) gsap.set(fx.image, { clearProps: 'opacity,visibility,transform,filter' });
    }
    if (fx && fx.videoFrame) {
      var iframe = fx.videoFrame.querySelector('iframe');
      if (iframe) {
        iframe.style.removeProperty('opacity');
        iframe.removeAttribute('data-bx-reveal-done');
      }
    }
    node.__bxFx = null;
    node.__bxArmed = false;
    node.dataset.bxEnter = 'idle';
  }

  function revealVideoFrame(section) {
    if (!section || section.dataset.bxEnter !== 'idle' || !gsap) return;
    var iframe = section.querySelector('.bx-video__frame iframe');
    if (!iframe || iframe.dataset.bxLoaded !== '1' || iframe.dataset.bxRevealDone === '1') return;
    iframe.dataset.bxRevealDone = '1';
    gsap.to(iframe, { opacity: 1, duration: compactQuery.matches ? 1.15 : .95, ease: 'power2.out', overwrite: true });
  }

  function prepareVideoFrame(section, frame) {
    var iframe = frame && frame.querySelector('iframe');
    if (!iframe) return;
    gsap.set(iframe, { opacity: 0 });
    if (iframe.dataset.bxLoadBound !== '1') {
      iframe.dataset.bxLoadBound = '1';
      iframe.addEventListener('load', function () {
        iframe.dataset.bxLoaded = '1';
        revealVideoFrame(section);
      });
    }
  }

  // Элемент уже стоит на своём месте через CSS transform (карусель новостей,
  // ленты с раскладкой по переменным). Двигать его нельзя: inline-стили GSAP
  // перебивают transform из CSS, блок схлопывается к нулю и потом прыгает
  // обратно — это и читается как дёрганье. Таким элементам оставляем только
  // прозрачность.
  function transformOwned(node) {
    if (!node || !window.getComputedStyle) return false;
    var value = window.getComputedStyle(node).transform;
    return !!value && value !== 'none';
  }

  function hideEntrance(node, fx) {
    var compact = compactQuery.matches;
    var lift = compact ? (fx.kind === 'panel' ? 9 : 6) : (fx.kind === 'panel' ? 15 : 9);
    var side = fx.kind === 'tile' ? (compact ? 3 : 6) * fx.direction : 0;
    fx.opacityOnly = transformOwned(node);
    if (fx.opacityOnly) {
      gsap.set(node, { autoAlpha: 0 });
    } else {
      gsap.set(node, { autoAlpha: 0, y: lift, x: side, scale: 1 });
    }
    if (fx.parts.length) {
      // Внутри тоже бывают элементы со своим сдвигом (например, ряд фильтров).
      fx.partsOpacityOnly = fx.parts.filter(transformOwned);
      fx.partsMovable = fx.parts.filter(function (part) { return fx.partsOpacityOnly.indexOf(part) === -1; });
      if (fx.partsOpacityOnly.length) gsap.set(fx.partsOpacityOnly, { autoAlpha: 0 });
      if (fx.partsMovable.length) gsap.set(fx.partsMovable, { autoAlpha: 0, y: compact ? 4 : 6 });
    }
    node.dataset.bxEnter = 'waiting';
  }

  function playEntrance(node, fx, delay) {
    if (!fx || node.dataset.bxEnter === 'shown' || node.dataset.bxEnter === 'idle') return;
    node.dataset.bxEnter = 'shown';
    var compact = compactQuery.matches;
    var panel = fx.kind === 'panel';
    var tile = fx.kind === 'tile';
    var timeline = gsap.timeline({ defaults: { ease: compact ? 'power2.out' : 'power3.out' } });
    if (delay) timeline.delay(delay);
    fx.tweens.push(timeline);

    timeline.to(node, fx.opacityOnly ? {
      autoAlpha: 1,
      duration: compact ? .62 : .72
    } : {
      autoAlpha: 1, y: 0, x: 0,
      duration: compact ? (panel ? 1.02 : (tile ? .82 : .9)) : (panel ? 1.08 : (tile ? .88 : .94))
    }, 0);

    if (fx.partsMovable && fx.partsMovable.length) {
      timeline.to(fx.partsMovable, {
        autoAlpha: 1, y: 0,
        duration: compact ? .68 : .62,
        stagger: compact ? .07 : .06
      }, .12);
    }
    if (fx.partsOpacityOnly && fx.partsOpacityOnly.length) {
      // Только прозрачность: свой transform у этих элементов не трогаем.
      timeline.to(fx.partsOpacityOnly, {
        autoAlpha: 1,
        duration: compact ? .6 : .66,
        stagger: compact ? .07 : .06
      }, .12);
    }

    if (fx.image) {
      timeline.fromTo(fx.image,
        { opacity: 0, y: compact ? 3 : 5 },
        { opacity: 1, y: 0, duration: compact ? .78 : .72, ease: 'power2.out' },
        .08);
    }

    timeline.eventCallback('onComplete', function () {
      if (!gsap) return;
      // transform снимаем только у тех, кому мы его сами и ставили.
      gsap.set(node, { clearProps: fx.opacityOnly ? 'opacity,visibility' : 'opacity,visibility,transform' });
      if (fx.partsMovable && fx.partsMovable.length) gsap.set(fx.partsMovable, { clearProps: 'opacity,visibility,transform' });
      if (fx.partsOpacityOnly && fx.partsOpacityOnly.length) gsap.set(fx.partsOpacityOnly, { clearProps: 'opacity,visibility' });
      if (fx.image) gsap.set(fx.image, { clearProps: 'opacity,transform' });
      node.dataset.bxEnter = 'idle';
      if (fx.videoFrame) revealVideoFrame(node);
      // После появления секции подключаем её внутренние карточки и каскадные элементы.
      if (fx.hasNested) window.requestAnimationFrame(prepareEntrance);
    });
  }

  function entranceImage(node) {
    return node.querySelector('.mode-art, .arena-news-cover, img[data-bx-zoom]');
  }

  function armEntrance(node, introIndex) {
    if (node.__bxArmed) return;
    node.__bxArmed = true;

    var kind = entranceVariant(node);
    var siblingIndex = node.parentElement ? Array.prototype.indexOf.call(node.parentElement.children, node) : 0;
    var parts = sectionParts(node);
    if (!parts.length) {
      parts = Array.prototype.slice.call(node.querySelectorAll(CONTENT_SELECTOR))
        .filter(function (part) { return part.offsetParent !== null; }).slice(0, 4);
    }
    var videoFrame = node.id === 'video' ? node.querySelector('.bx-video__frame') : null;
    var fx = {
      kind: kind,
      direction: siblingIndex % 2 === 0 ? -1 : 1,
      image: entranceImage(node),
      parts: parts,
      videoFrame: videoFrame,
      hasNested: !!SECTION_PARTS[node.id || (node.classList.contains('classic-register-panel') ? 'classic-register-panel' : '')],
      tweens: []
    };
    node.__bxFx = fx;
    if (videoFrame) prepareVideoFrame(node, videoFrame);

    var box = node.getBoundingClientRect();
    var vh = window.innerHeight || document.documentElement.clientHeight;
    if (box.height === 0 && box.width === 0) {
      node.dataset.bxEnter = 'idle';
      return;
    }

    // На старте анимируем только действительно заметную часть секции.
    // Остальное ждёт входа в экран и не проигрывается заранее.
    var initiallyVisible = box.bottom > 0 && box.top < vh * (compactQuery.matches ? .70 : .78);
    if (initiallyVisible) {
      hideEntrance(node, fx);
      var stagger = Math.min(introIndex || 0, 2) * (compactQuery.matches ? .10 : .12);
      playEntrance(node, fx, .08 + stagger);
      return;
    }

    hideEntrance(node, fx);
    var trigger = ScrollTrigger.create({
      trigger: node,
      start: compactQuery.matches ? 'top 94%' : 'top 91%',
      once: true,
      onEnter: function () { playEntrance(node, fx); }
    });
    node.__bxST = trigger;
    entranceTriggers.push(trigger);
  }

  function prepareEntrance() {
    if (!gsap || !ScrollTrigger || reduced()) return;
    if (document.body.dataset.bxMotion === 'off') return;

    var found = [];
    ENTRANCE_SELECTORS.forEach(function (selector) {
      Array.prototype.forEach.call(document.querySelectorAll(selector), function (node) {
        if (!isEntranceCandidate(node)) return;
        node.dataset.bxEnter = 'armed';
        found.push(node);
      });
    });
    var introIndex = 0;
    var newTriggers = 0;
    found.forEach(function (node) {
      var box = node.getBoundingClientRect();
      var vh = window.innerHeight || document.documentElement.clientHeight;
      var initiallyVisible = box.bottom > 0 && box.top < vh * (compactQuery.matches ? .70 : .78);
      armEntrance(node, initiallyVisible ? introIndex++ : 0);
      if (node.__bxST) newTriggers += 1;
    });
    // Refresh once after a burst of nested sections, not once per section.
    if (newTriggers) scheduleEntranceRefresh();
  }

  function isEntranceCandidate(node) {
    if (!node || node.nodeType !== 1 || node.__bxArmed) return false;
    if (node.closest('[data-bx-enter="waiting"], [data-bx-enter="armed"], [data-reveal], .swiper, .nx-track, .bx-news-panel, [hidden], noscript, template, dialog')) return false;
    if (node.classList.contains('register-cup')) return false;
    if (node.closest('[data-scene], [data-bx-scene]')) return false;
    var style = window.getComputedStyle(node);
    if (style.animationName && style.animationName !== 'none' && style.animationName !== 'initial') return false;
    if (style.position === 'fixed' || style.position === 'sticky') return false;
    if (node.offsetParent === null && style.position !== 'fixed') return false;
    return true;
  }

  // Раскрытые details получают свои триггеры только после открытия пользователем.
  document.addEventListener('toggle', function (event) {
    if (event.target && event.target.matches && event.target.matches('details[open]')) {
      window.requestAnimationFrame(prepareEntrance);
    }
  }, true);

  /* =========================================================================
     4. Заголовки: SplitText (построчное появление)
     ====================================================================== */
  var SPLIT_SELECTORS = [
    '.bx-home #video-title',
    '.bx-home #sections-title',
    '.bx-home #tournament-title',
    '.bx-home #home-feed-title',
    '.bx-home .broadcast-lineup h3',
    '.arena-shell-page .arena-news-heading h2',
    '.arena-shell-page :is(#catalog-title, #about-manifesto)',
    '.arena-shell-page .arena-media-next h2'
  ];

  // Заголовок собирается по буквам, пока идёт прокрутка (как .tz-itm-anim в
  // Xports): буквы стоят полупрозрачными, чуть сдвинутыми влево, и
  // «включаются» по мере движения колеса. Уважает уже разрезанные заголовки.
  function splitCharsScrub(heading) {
    if (!CHAR_SCRUB_SELECTOR || !heading.matches(CHAR_SCRUB_SELECTOR)) return false;
    if (heading.dataset.bxChars === 'done') return false;
    if (heading.dataset.bxSplit === 'done') return false;
    var text = (heading.textContent || '').trim();
    if (!text || text.length > 64) return false;
    if (heading.querySelector('br, img, svg, span[class]')) return false;
    var animation = window.getComputedStyle(heading).animationName;
    if (animation && animation !== 'none' && animation !== 'initial') return false;

    var split;
    try {
      split = new SplitTextPlugin(heading, {
        type: 'chars,words',
        charsClass: 'bx-scrub-char',
        mask: 'chars',
        autoSplit: false,
        aria: 'auto'
      });
    } catch (error) {
      return false;
    }
    if (!split || !split.chars || !split.chars.length) return false;

    heading.dataset.bxChars = 'done';
    heading.dataset.bxSplit = 'skip';

    gsap.fromTo(split.chars,
      { opacity: .18, xPercent: -12 },
      {
        opacity: 1,
        xPercent: 0,
        ease: 'none',
        stagger: { each: .35, from: 'start' },
        scrollTrigger: {
          trigger: heading,
          start: compactQuery.matches ? 'top 80%' : 'top 88%',
          end: compactQuery.matches ? 'bottom 38%' : 'bottom 45%',
          scrub: .9
        }
      });
    return true;
  }

  function splitHeadings() {
    if (!gsap || !SplitTextPlugin || !ScrollTrigger || reduced()) return;

    SPLIT_SELECTORS.forEach(function (selector) {
      Array.prototype.forEach.call(document.querySelectorAll(selector), function (heading) {
        if (heading.dataset.bxSplit === 'done' || heading.dataset.bxChars === 'done') return;
        if (heading.closest('[data-reveal], .swiper, [hidden]')) return;
        if (heading.offsetParent === null) return;
        var text = (heading.textContent || '').trim();
        if (!text || text.length > 90) return;
        var animation = window.getComputedStyle(heading).animationName;
        if (animation && animation !== 'none' && animation !== 'initial') return;

        // Заголовки появляются цельными строками, один раз при входе в кадр.
        // Посимвольный scrub на desktop создавал лишние вычисления при каждом scroll.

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
          duration: compactQuery.matches ? 1.15 : 1.3,
          ease: 'power3.out',
          stagger: compactQuery.matches ? .18 : .2,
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
     4.2 Сцены главной: приёмы из Xports-темы
     -------------------------------------------------------------------------
     Четыре приёма, все привязаны к прокрутке (scrub): пока колесо крутится,
     объект двигается ровно настолько, насколько прокрутили, а при прокрутке
     назад — возвращается обратно. Это главное отличие от одноразового
     появления: анимацию «ведёт» пользователь.

       1) выезд сбоку   — пара блоков съезжается из-за краёв (item_left/right);
       2) наезд картинок — масштаб 1.35 → 1 и расцветка (img-zoom);
       3) текст по буквам — заголовки собираются по буквам (t z-itm-anim);
       4) липкие секции  — блок стопорится, следующая наезжает сверху.

     Сцены живут только на главной и только на точных указателях с шириной
     от 992 px: pin на мобильных ломает адресную строку и «дёргает» экран.
     При prefers-reduced-motion, смене размера окна и
     body[data-bx-motion="off"] весь слой выключается и возвращает раскладку.
     ====================================================================== */
  var SCENE_SIDE_PAIRS = [
    // [левый, правый] — съезжаются к центру, как картинки в блоке About.
    ['.bx-home .classic-register-intro', '.bx-home .classic-register-panel'],
    ['.bx-home .competition-columns > .next-tournament', '.bx-home .competition-columns > .home-feed']
  ];

  // Картинки, которые «наплывают» на зрителя при подходе к центру экрана.
  var SCENE_ZOOM_SELECTOR = '.bx-home .mode-art, .bx-home .register-cup';

  // Заголовки, которые собираются по буквам под прокрутку.
  var CHAR_SCRUB_SELECTOR = [
    '.bx-home #video-title',
    '.bx-home #sections-title',
    '.bx-home #tournament-title',
    '.bx-home #home-feed-title',
    '.bx-home #classic-register-title',
    '.bx-home .broadcast-lineup h3'
  ].join(',');

  // Секции, которые стопорятся и «наезжают» друг на друга. #arena-sections
  // стопорим без отступа (следующая секция наезжает сверху), а у
  // #competition отступ сохраняем: ниже идёт карусель новостей, и без
  // распорки она бы заехала под закреплённую секцию.
  var SCENE_PIN_TARGETS = [
    { selector: '.bx-home #arena-sections', pinSpacing: false },
    { selector: '.bx-home #competition', pinSpacing: true }
  ];

  var sceneCtx = null;
  var narrowSceneQuery = window.matchMedia('(max-width: 760px)');

  function sideDistance() {
    return Math.min(365, Math.round(window.innerWidth * 0.22));
  }

  // Выезд сбоку: левый блок приходит слева, правый — справа, одновременно.
  function buildSideScenes() {
    SCENE_SIDE_PAIRS.forEach(function (pair) {
      var left = document.querySelector(pair[0]);
      var right = document.querySelector(pair[1]);
      if (!left || !right) return;
      var trigger = left.closest('.competition-columns, .classic-register') || left.parentNode;
      var distance = sideDistance();
      [left, right].forEach(function (node, index) {
        if (!node || node.dataset.bxScene === 'side') return;
        node.dataset.bxScene = 'side';
        var from = index === 0 ? -distance : distance;
        gsap.fromTo(node,
          { x: from },
          {
            x: 0,
            ease: 'none',
            scrollTrigger: {
              trigger: trigger,
              start: 'top bottom',
              end: 'top 35%',
              scrub: 1.1
            }
          });
      });
    });
  }

  // Наезд картинки: крупный план, который садится в кадр по мере прокрутки.
  function buildZoomScenes() {
    document.querySelectorAll(SCENE_ZOOM_SELECTOR).forEach(function (image) {
      if (image.dataset.bxScene === 'zoom') return;
      image.dataset.bxScene = 'zoom';
      gsap.fromTo(image,
        { scale: 1.35 },
        {
          scale: 1,
          ease: 'none',
          scrollTrigger: {
            trigger: image.closest('.mode-key, .classic-register, section') || image,
            start: 'top bottom',
            end: 'center 60%',
            scrub: true
          }
        });
    });
  }

  // Закреплённые секции: текущая держится на экране и слегка уменьшается,
  // следующая наезжает сверху. Ключевые предосторожности:
  //   · закрепляем только секцию, которая целиком влезает в экран — иначе
  //     нижняя часть просто недоступна;
  //   · у второй секции распорка остаётся, иначе карусель новостей заедет
  //     под закреп и станет недоступной;
  //   · отступ гасим только у первой секции, и только у следующей — чтобы
  //     наезд было видно.
  function buildPinScenes() {
    SCENE_PIN_TARGETS.forEach(function (target) {
      document.querySelectorAll(target.selector).forEach(function (section) {
        if (section.dataset.bxScene === 'pin') return;
        var box = section.getBoundingClientRect();
        var vh = window.innerHeight || document.documentElement.clientHeight;
        // Высокая секция на закрепе обрезала бы нижний край контента.
        if (box.height > vh * 0.92) return;
        if (box.height < 160) return;
        section.dataset.bxScene = 'pin';
        var vars = {
          scale: 0.93,
          ease: 'none',
          scrollTrigger: {
            trigger: section,
            start: 'top top',
            end: '+=65%',
            pin: true,
            pinSpacing: target.pinSpacing,
            scrub: 0.8,
            anticipatePin: 1
          }
        };
        gsap.to(section, vars);
        // Следующая секция подтягивается под закреп — это и даёт наезд.
        if (!target.pinSpacing && section.nextElementSibling) {
          var next = section.nextElementSibling;
          next.dataset.bxScenePin = 'next';
          gsap.to(next, {
            y: -Math.round(box.height * 0.07),
            ease: 'none',
            scrollTrigger: {
              trigger: section,
              start: 'top top',
              end: '+=65%',
              scrub: 0.8
            }
          });
        }
      });
    });
  }

  // У карточки турнира и ленты результатов нет собственного фона: при
  // анимации двигался только текст. Даём им видимую «поверхность» — тогда
  // едет вся карточка целиком. У панели входа рамка своя (не дублируем),
  // у видео-блока своя (тоже «plain»).
  var SURFACE_TARGETS = [
    { selector: '.bx-home .competition-columns > .next-tournament', kind: 'card' },
    { selector: '.bx-home .competition-columns > .home-feed', kind: 'card' },
    { selector: '.bx-home .broadcast-lineup', kind: 'card' },
    { selector: '.bx-home .classic-register-panel', kind: 'plain' },
  ];

  function dressSurfaces() {
    SURFACE_TARGETS.forEach(function (target) {
      document.querySelectorAll(target.selector).forEach(function (node) {
        if (node.dataset.bxSurface) return;
        node.dataset.bxSurface = target.kind;
      });
    });
  }

  /* =========================================================================
     4.3 Пульс блоков: «живой» ритм, как у ленты новостей
     -------------------------------------------------------------------------
     Новости листаются сами каждые ~5,6 с, а остальные блоки раньше просто
     проявлялись и замирали. Здесь тот же приём: раз в N секунд блок мягко
     встаёт в фокус — чуть приподнимается, светлеет фон и по оболочке
     пробегает световая линия. Ритм у блоков разный (сдвиг фазы), чтобы они
     не дёргались хором; на экране одновременно пульсирует только один.

     Пульс работает только на главной, только при точном указателе и только
     когда блок реально виден. prefers-reduced-motion, data-bx-motion="off",
     скрытая вкладка и телефон отключают его полностью.
     ====================================================================== */
  var PULSE_TARGETS = [
    '.bx-home .competition-columns > .next-tournament',
    '.bx-home .competition-columns > .home-feed',
    '.bx-home .broadcast-lineup',
    '.bx-home .classic-register-panel'
  ];
  var PULSE_EVERY = 5200;   // период между «вдохами», как у автопрокрутки новостей
  var PULSE_STEP = 1400;    // сдвиг фазы между блоками

  var pulseTimer = 0;
  var pulseIndex = 0;
  var pulseNodes = [];
  var pulseObserver = null;

  function pulseVisible(node) {
    var box = node.getBoundingClientRect();
    var vh = window.innerHeight || document.documentElement.clientHeight;
    return box.top < vh * .92 && box.bottom > vh * .08;
  }

  function pulseOne(node) {
    if (!node || !gsap || reduced() || document.hidden) return;
    if (!pulseVisible(node)) return;
    // data-bx-pulse уже стоит ('on' при инициализации) — он и рисует линию.
    node.classList.add('is-pulsing');
    var timeline = gsap.timeline({
      defaults: { ease: 'power2.out' },
      onComplete: function () { node.classList.remove('is-pulsing'); }
    });
    timeline.to(node, { y: -4, duration: .42 }, 0);
    timeline.to(node, { y: 0, duration: .58, ease: 'power2.inOut' }, .46);
    // Световая линия слева направо: только псевдоэлемент, DOM не трогаем.
    timeline.fromTo(node,
      { '--bx-pulse-x': '-30%' },
      { '--bx-pulse-x': '130%', duration: .95, ease: 'power1.inOut' }, 0);
    timeline.set(node, { clearProps: 'transform' }, 1.05);
    // Линия видна ровно столько, сколько едет.
    timeline.set(node, { '--bx-pulse-x': '-30%' }, 1.1);
  }

  function pulseTick() {
    if (reduced() || document.hidden) return;
    if (!pulseNodes.length) return;
    var node = pulseNodes[pulseIndex % pulseNodes.length];
    pulseIndex += 1;
    pulseOne(node);
  }

  function preparePulse() {
    if (!gsap || reduced() || !isHome) return;
    if (document.body.dataset.bxMotion === 'off') return;
    if (!hoverQuery.matches) return;
    if (narrowSceneQuery.matches) return;

    pulseNodes = [];
    PULSE_TARGETS.forEach(function (selector) {
      Array.prototype.forEach.call(document.querySelectorAll(selector), function (node) {
        if (node.dataset.bxPulse === 'on') return;
        node.dataset.bxPulse = 'on';
        pulseNodes.push(node);
      });
    });
    if (!pulseNodes.length || pulseTimer) return;

    // Запускаем не сразу: даём странице «устояться» после входа блоков.
    var startDelay = window.setTimeout(function () {
      pulseTick();
      pulseTimer = window.setInterval(pulseTick, PULSE_EVERY + PULSE_STEP);
    }, PULSE_STEP);
    pulseTimer = startDelay;
  }

  function stopPulse() {
    if (pulseTimer) {
      clearInterval(pulseTimer);
      clearTimeout(pulseTimer);
      pulseTimer = 0;
    }
    pulseNodes.forEach(function (node) {
      node.classList.remove('is-pulsing');
      delete node.dataset.bxPulse;
    });
    pulseNodes = [];
    pulseIndex = 0;
  }

  function prepareScenes() {
    if (!gsap || !ScrollTrigger || reduced()) return;
    if (!isHome) return;
    if (document.body.dataset.bxMotion === 'off') return;
    // Проверяем ширину явно, а не только через matchMedia: если окно узкое,
    // сцены (и особенно pin) не создаём вовсе — на телефоне они ломают
    // прокрутку и перекрывают контент.
    if (narrowSceneQuery.matches) return;
    if (sceneCtx) return;
    try { dressSurfaces(); } catch (error) { /* no-op */ }

    // gsap.matchMedia есть с 3.11; на всякий случай не падаем без него.
    if (typeof gsap.matchMedia !== 'function') {
      try { buildSideScenes(); buildZoomScenes(); buildPinScenes(); ScrollTrigger.refresh(); } catch (error) { /* no-op */ }
      return;
    }

    sceneCtx = gsap.matchMedia();
    // Тот же диапазон, что у css-раскладки: на узком экране сцен нет.
    // Проверка ширины идёт через matchMedia — так сцена корректно
    // пересобирается при повороте экрана и возврате на десктоп.
    sceneCtx.add('(min-width: 761px) and (pointer: fine)', function () {
      // Сцены сильнее одноразового появления: снимаем его с этих блоков,
      // иначе clearProps после фейда сбросит движение по скроллу.
      SCENE_SIDE_PAIRS.forEach(function (pair) {
        pair.forEach(function (selector) {
          document.querySelectorAll(selector).forEach(resetEntrance);
        });
      });
      try { buildSideScenes(); } catch (error) { /* no-op */ }
      try { buildZoomScenes(); } catch (error) { /* no-op */ }
      try { buildPinScenes(); } catch (error) { /* no-op */ }
      ScrollTrigger.refresh();

      return function () {
        // Возврат раскладки: снимаем маркеры, чтобы появление снова работало.
        document.querySelectorAll('[data-bx-scene="side"], [data-bx-scene="zoom"]').forEach(function (node) {
          delete node.dataset.bxScene;
          gsap.set(node, { clearProps: 'transform,filter' });
        });
        document.querySelectorAll('[data-bx-scene="pin"]').forEach(function (node) {
          delete node.dataset.bxScene;
          gsap.set(node, { clearProps: 'transform' });
        });
        document.querySelectorAll('[data-bx-scene-pin="next"]').forEach(function (node) {
          delete node.dataset.bxScenePin;
          gsap.set(node, { clearProps: 'transform' });
        });
      };
    });
  }

  function stopScenes() {
    if (!sceneCtx) return;
    try { sceneCtx.revert(); } catch (error) { /* no-op */ }
    sceneCtx = null;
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
      // Dynamic content must never be hidden after it has already been inserted.
      // Re-arming it here caused visible calendar/feed blocks to blink out and back in.
      splitHeadings();
      buildSpotlights();
      registerDecks();
      scheduleEntranceRefresh();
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
    try { splitHeadings(); } catch (error) { /* no-op */ }
    try { buildParallax(); } catch (error) { /* no-op */ }
    try { buildTyped(); } catch (error) { /* no-op */ }
    try { buildSpotlights(); } catch (error) { /* no-op */ }
    try { buildClock(); } catch (error) { /* no-op */ }
    try { registerDecks(); } catch (error) { /* no-op */ }
    try { watchContent(); } catch (error) { /* no-op */ }

    motion.ready = true;
    window.BXArenaMotion = motion;

    setTimeout(function () { splitFailsafe(); }, 2600);
    if (ScrollTrigger) setTimeout(function () { ScrollTrigger.refresh(); }, 900);
  }

  // Реакция на смену системных предпочтений и размера окна.
  var onMotionPreference = function () {
    if (reduced()) {
      stopLenis();
      stopScenes();
      stopPulse();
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
  if (compactQuery.addEventListener) compactQuery.addEventListener('change', debounce(function () {
    syncDecks();
  }, 220));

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
    splitFailsafe();
    syncDecks();
  });

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(function () {
      if (ScrollTrigger) ScrollTrigger.refresh();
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
    list: function () { return ACHIEVEMENTS; },
    seen: function () { return readStore(achievementStorageKey()) || {}; }
  };
  api.progression = { snapshot: progressionState };
  api.motion.refresh = function () {
    if (ScrollTrigger) ScrollTrigger.refresh();
    prepareEntrance();
    syncDecks();
  };
  api.motion.pulse = {
    // Ручной «вдох» блока и полное выключение ритма.
    breathe: pulseTick,
    stop: stopPulse
  };
  api.motion.entrance = {
    // Переиграть появление объектов на странице (например, после большой
    // перерисовки DOM или для показа эффекта заново).
    replay: function () {
      document.querySelectorAll('[data-bx-enter]').forEach(resetEntrance);
      document.querySelectorAll('[data-bx-enter]').forEach(function (node) {
        node.__bxArmed = false;
      });
      prepareEntrance();
    }
  };
  window.BX = api;
})();
