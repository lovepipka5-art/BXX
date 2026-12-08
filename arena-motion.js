/*!
 * BX ARENA — motion & interface layer
 * ---------------------------------------------------------------------------
 * Стек: GSAP 3.15 + ScrollTrigger + SplitText, Lenis 1.3 (плавный скролл),
 *       Swiper 11 (свайп-деки), Typed.js 2.1 (живая строка в герое),
 *       Toastify 1.12 (плашки-уведомления).
 *
 * Принцип: прогрессивное улучшение. Ничего не скрывается из CSS, каждая
 * библиотека проверяется на наличие, ошибки не выходят за пределы модуля.
 * Все декоративные эффекты отключаются при prefers-reduced-motion.
 *
 * Публичный API: window.BX.toast(text, {level}), window.BX.motion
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
    toastify: !!ToastifyCtor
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
  var fallbackRegion = null;

  function fallbackToast(text) {
    if (!fallbackRegion) {
      fallbackRegion = document.createElement('div');
      fallbackRegion.className = 'bx-toast-fallback';
      fallbackRegion.setAttribute('role', 'status');
      fallbackRegion.setAttribute('aria-live', 'polite');
      body.appendChild(fallbackRegion);
    }
    fallbackRegion.textContent = text;
    clearTimeout(fallbackToast.timer);
    fallbackToast.timer = setTimeout(function () { fallbackRegion.textContent = ''; }, 4200);
  }

  var lastToast = { text: '', at: 0 };

  function toast(text, options) {
    if (!text) return null;
    var settings = options || {};
    var level = settings.level || 'info';
    var now = Date.now();
    if (text === lastToast.text && now - lastToast.at < 900) return null;
    lastToast = { text: text, at: now };

    if (!ToastifyCtor) {
      fallbackToast(text);
      return null;
    }

    var narrow = compactQuery.matches;
    try {
      return ToastifyCtor({
        text: text,
        duration: settings.duration === 0 ? 0 : (settings.duration || (level === 'error' ? 6000 : 4200)),
        gravity: settings.gravity || (narrow ? 'top' : 'bottom'),
        position: settings.position || (narrow ? 'center' : 'right'),
        className: 'bx-toast bx-toast--' + level,
        offset: settings.offset || { x: narrow ? 0 : 22, y: narrow ? 74 : 26 },
        stopOnFocus: true,
        close: false,
        escapeMarkup: true,
        ariaLive: level === 'error' ? 'assertive' : 'polite',
        onClick: settings.onClick
      }).showToast();
    } catch (error) {
      fallbackToast(text);
      return null;
    }
  }

  window.addEventListener('bx:toast', function (event) {
    var detail = event.detail || {};
    toast(detail.message || detail.text || '', detail);
  });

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
     3. Появление блоков при скролле (ScrollTrigger.batch)
     ====================================================================== */
  var REVEAL_SELECTORS = [
    // главная
    '.bx-home .live-strip',
    '.bx-home .news-widget-list > *',
    '.bx-home .broadcast-lineup',
    '.bx-home .competition-columns > .next-tournament',
    '.bx-home .home-feed > .hub-filters',
    '.bx-home .home-feed-list > *',
    '.bx-home .classic-register-intro',
    '.bx-home .classic-register-panel',
    '.bx-home .classic-footer-content > *',
    '.bx-home .classic-footer-policy',
    '.bx-home .classic-footer-legal',
    // разделы
    '.arena-shell-page header + section .arena-news-controls',
    '.arena-shell-page :is(.arena-news-card, .arena-stream-card, .arena-rank-poster, .arena-rank-table-row, .arena-rank-table-panel, .arena-rank-aside, .arena-media-empty, .arena-media-next > div, .arena-fighter-card, .arena-tournament-card, .arena-destination, .account-panel, .account-guest, .profile-preview, .guest-emblem)',
    '.arena-shell-page :is(.arena-tournament-viewbar, .bx-tourney-results, .arena-manifesto, .arena-faq, .arena-community-panel, .arena-about-strip, .arena-about-caption)',
    '.arena-shell-page footer > div > *'
  ];

  var revealsPrepared = 0;

  function isRevealCandidate(node) {
    if (node.nodeType !== 1) return false;
    if (node.hasAttribute('data-bx-reveal')) return false;
    if (node.hasAttribute('data-reveal')) return false;
    if (node.closest('[data-bx-reveal], [data-reveal], [data-bx-seen], .swiper, [hidden], noscript, template, dialog')) return false;
    if (node.classList.contains('mode-key') || node.classList.contains('register-cup')) return false;
    var style = window.getComputedStyle(node);
    var animation = style.animationName;
    if (animation && animation !== 'none' && animation !== 'initial') return false;
    if (style.position === 'fixed' || style.position === 'sticky') return false;
    if (node.offsetParent === null && style.position !== 'fixed') return false;
    return true;
  }

  function prepareReveals() {
    if (!gsap || !ScrollTrigger || reduced()) return;
    if (document.body.dataset.bxMotion === 'off') return;

    var found = [];
    REVEAL_SELECTORS.forEach(function (selector) {
      Array.prototype.forEach.call(document.querySelectorAll(selector), function (node) {
        if (!isRevealCandidate(node)) return;
        node.setAttribute('data-bx-reveal', '');
        found.push(node);
      });
    });

    if (!found.length) return;
    revealsPrepared += found.length;

    gsap.set(found, { opacity: 0, y: 26 });
    ScrollTrigger.batch(found, {
      start: 'top 94%',
      once: true,
      interval: 0.12,
      batchMax: 6,
      onEnter: function (batch) {
        // Помечаем раздел как «уже показанный»: контент, который перерисуют
        // фильтры/поиск, дальше появляется без повторной анимации и мигания.
        batch.forEach(function (node) {
          var section = node.closest('section');
          if (section) section.setAttribute('data-bx-seen', '1');
        });
        gsap.to(batch, {
          opacity: 1,
          y: 0,
          duration: 0.72,
          ease: 'power3.out',
          stagger: 0.055,
          overwrite: true
        });
      }
    });

    ScrollTrigger.refresh();
  }

  // Страховка: если триггер не сработал (например, блок вышел за пределы
  // раскладки при загрузке шрифтов), показываем всё, что уже видно.
  function revealFailsafe() {
    if (!gsap) return;
    document.querySelectorAll('[data-bx-reveal]').forEach(function (node) {
      if (parseFloat(window.getComputedStyle(node).opacity) > 0.02) return;
      var box = node.getBoundingClientRect();
      if (box.top < window.innerHeight && box.bottom > 0) {
        gsap.to(node, { opacity: 1, y: 0, duration: 0.4, ease: 'power2.out', overwrite: true });
      }
    });
  }

  /* =========================================================================
     4. Заголовки: SplitText (пословное появление)
     ====================================================================== */
  var SPLIT_SELECTORS = [
    '.bx-home #sections-title',
    '.bx-home #news-widget-title',
    '.bx-home #home-feed-title',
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
        var text = (heading.textContent || '').trim();
        if (!text || text.length > 90) return;
        var animation = window.getComputedStyle(heading).animationName;
        if (animation && animation !== 'none' && animation !== 'initial') return;

        var split;
        try {
          split = new SplitTextPlugin(heading, {
            type: 'words',
            wordsClass: 'bx-split-word',
            mask: 'words',
            autoSplit: false,
            aria: 'auto'
          });
        } catch (error) {
          return;
        }
        if (!split || !split.words || !split.words.length) return;

        heading.dataset.bxSplit = 'done';
        gsap.set(heading, { opacity: 1 });
        gsap.from(split.words, {
          yPercent: 108,
          opacity: 0,
          duration: 0.85,
          ease: 'power4.out',
          stagger: 0.045,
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
      var words = heading.querySelectorAll('.bx-split-word');
      if (!words.length) return;
      var box = heading.getBoundingClientRect();
      if (box.top > window.innerHeight) return;
      var shifted = false;
      Array.prototype.forEach.call(words, function (word) {
        if (Math.abs(parseFloat(gsap.getProperty(word, 'yPercent')) || 0) > 3) shifted = true;
      });
      if (!shifted) return;
      gsap.to(words, { yPercent: 0, opacity: 1, duration: 0.4, ease: 'power2.out', overwrite: true });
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
     с короткой вспышкой, затем по строке проходит волна. Раз в 6 секунд табло
     «обновляется». Только transform и opacity — ни блюра на буквах, ни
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

    /* --- Периодическое «обновление табло» раз в 6 секунд ----------------- */
    function buildCycle() {
      var compact = compactQuery.matches;
      var step = compact ? 0.016 : 0.022;
      var outAt = 0.16;
      var backAt = outAt + step * chars.length + 0.04;
      var tl = gsap.timeline({
        delay: 6,
        repeat: -1,
        repeatDelay: compact ? 4.1 : 4.2,
        defaults: { overwrite: 'auto' }
      });

      tl.call(closeSlots, null, 0)
        .to(chars, { yPercent: 105, duration: 0.14, ease: 'steps(3)', stagger: { each: step } }, 0)
        .set(chars, { yPercent: -105 }, backAt)
        .to(chars, { yPercent: 0, duration: 0.2, ease: 'steps(4)', stagger: { each: step } }, backAt + 0.02)
        .to(xMark, { yPercent: 105, duration: 0.12, ease: 'steps(2)' }, outAt)
        .set(xMark, { yPercent: -105 }, outAt + 0.16)
        .to(xMark, { yPercent: 0, duration: 0.22, ease: 'steps(3)' }, outAt + 0.18)
        .fromTo(flash, { opacity: 0, scale: 0.8 },
          { opacity: compact ? 0.3 : 0.45, scale: 1, duration: 0.12, ease: 'power2.out' }, outAt + 0.18)
        .to(flash, { opacity: 0, scale: 1.2, duration: 0.36, ease: 'power2.out' }, outAt + 0.3)
        .call(openSlots, null, outAt + 0.5);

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
      var step = compact ? 0.028 : 0.045;
      var flip = compact ? 0.34 : 0.46;

      var tl = gsap.timeline({
        defaults: { overwrite: 'auto' },
        onComplete: function () {
          openSlots();
          gsap.set(chars, { clearProps: 'opacity,transform' });
          gsap.set(xMark, { clearProps: 'transform' });
          gsap.set(flash, { opacity: 0, clearProps: 'transform' });
          gsap.set(title, { clearProps: 'transform' });
          if (content) gsap.set(content, { clearProps: 'transform' });
          startCycle();
          try { buildScrollType(); } catch (error) { /* no-op */ }
          try { buildMagnet(); } catch (error) { /* no-op */ }
        }
      });
      intro = tl;

      // 1. буквы перелистываются слева направо ступенями
      tl.to(chars, { opacity: 1, duration: 0.1, ease: 'none', stagger: { each: step, from: 'start' } }, 0)
        .to(chars, { yPercent: 0, duration: flip, ease: 'steps(5)', stagger: { each: step, from: 'start' } }, 0);

      // 2. X встаёт последним и бьёт вспышкой
      var xAt = (compact ? 0.14 : 0.18) + step * chars.length;
      tl.to(xMark, { opacity: 1, duration: 0.1, ease: 'none' }, xAt)
        .to(xMark, { yPercent: 0, duration: compact ? 0.34 : 0.48, ease: 'steps(6)' }, xAt)
        .fromTo(flash, { opacity: 0, scale: 0.7 },
          { opacity: compact ? 0.5 : 0.78, scale: 1, duration: 0.16, ease: 'power2.out' }, xAt + 0.3)
        .to(flash, { opacity: 0, scale: 1.25, duration: compact ? 0.4 : 0.6, ease: 'power2.out' }, xAt + 0.46)
        // 3. короткая волна по уже вставшим буквам
        .to(chars, { yPercent: -5, duration: 0.12, ease: 'power2.out',
          stagger: { each: 0.016 }, yoyo: true, repeat: 1 }, xAt + 0.3)
        // 4. блок героя мягко поднимается на место
        ;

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
      prepareReveals();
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
    try { prepareReveals(); } catch (error) { /* no-op */ }
    try { splitHeadings(); } catch (error) { /* no-op */ }
    try { buildParallax(); } catch (error) { /* no-op */ }
    try { buildTyped(); } catch (error) { /* no-op */ }
    try { buildSpotlights(); } catch (error) { /* no-op */ }
    try { buildClock(); } catch (error) { /* no-op */ }
    try { registerDecks(); } catch (error) { /* no-op */ }
    try { watchContent(); } catch (error) { /* no-op */ }

    motion.ready = true;
    window.BXArenaMotion = motion;

    setTimeout(function () { revealFailsafe(); splitFailsafe(); }, 2600);
    if (ScrollTrigger) setTimeout(function () { ScrollTrigger.refresh(); }, 900);
  }

  // Реакция на смену системных предпочтений и размера окна.
  var onMotionPreference = function () {
    if (reduced()) {
      stopLenis();
      document.querySelectorAll('[data-bx-reveal]').forEach(function (node) {
        node.style.opacity = '';
        node.style.transform = '';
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
      prepareReveals();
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
    revealFailsafe();
    splitFailsafe();
    syncDecks();
  });

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(function () {
      if (ScrollTrigger) ScrollTrigger.refresh();
      revealFailsafe();
      splitFailsafe();
    }).catch(function () { /* no-op */ });
  }

  /* =========================================================================
     12. Публичный API
     ====================================================================== */
  var api = window.BX || {};
  api.toast = toast;
  api.motion = motion;
  api.motion.refresh = function () {
    if (ScrollTrigger) ScrollTrigger.refresh();
    prepareReveals();
    syncDecks();
  };
  window.BX = api;
})();
