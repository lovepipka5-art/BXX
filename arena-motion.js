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
     5.1 Герой: «титульный удар»
     Посимвольный подъём с rotateX и снятием блюра, затем X вбивается
     масштабом на back.out с красной вспышкой, световым штрихом и микро-тряской.
     На мобильных — облегчённая версия: без 3D, блюра и тряски.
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
        // не смогли разрезать слово — подстрахуемся целым словом
        chars.push(word);
      }
    });
    if (!chars.length) return;
    title.dataset.bxTitle = 'done';

    var cone = document.createElement('span');
    cone.className = 'bx-cone';
    cone.setAttribute('aria-hidden', 'true');
    var impact = document.createElement('span');
    impact.className = 'bx-impact';
    impact.setAttribute('aria-hidden', 'true');
    var beam = document.createElement('span');
    beam.className = 'bx-beam';
    beam.setAttribute('aria-hidden', 'true');
    var shock = document.createElement('span');
    shock.className = 'bx-shock';
    shock.setAttribute('aria-hidden', 'true');
    var sparksWrap = document.createElement('span');
    sparksWrap.className = 'bx-sparks';
    sparksWrap.setAttribute('aria-hidden', 'true');
    var sparks = [];
    (function buildSparks() {
      var count = compactQuery.matches ? 7 : 12;
      for (var i = 0; i < count; i += 1) {
        var spark = document.createElement('i');
        spark.className = 'bx-spark';
        sparksWrap.appendChild(spark);
        sparks.push(spark);
      }
    })();
    title.append(cone, impact, beam, shock, sparksWrap);
    resetScene();

    var support = Array.prototype.slice.call(
      document.querySelectorAll('.bx-home .hero-context, .bx-home .hero-slogan, .bx-home .hero-actions > *')
    );
    var moving = chars.concat([xMark]).concat(support);

    // Стартовое состояние сразу, чтобы не было вспышки готового текста.
    // Буквы не трогаем (нужны циклу), слова прячем маской — это дешевле блюра.
    gsap.set(words, { clipPath: 'inset(0% 0% 100% 0%)' });
    gsap.set(xMark, { opacity: 0 });
    gsap.set(support, { opacity: 0 });

    var played = false;
    var intro = null;
    var cycle = null;
    var heroVisible = true;
    var glitchTimer = 0;

    // Центровку слоёв держим в процентах GSAP: CSS-трансформ он бы перезаписал.
    function resetScene() {
      gsap.set(cone, { xPercent: -50, yPercent: 0, scaleX: 1, scaleY: 1, opacity: 0 });
      gsap.set(beam, { xPercent: -50, yPercent: -50, scaleX: 0.12, opacity: 0 });
      gsap.set(shock, { xPercent: -50, yPercent: -50, scale: 0.2, opacity: 0 });
      if (sparks.length) gsap.set(sparks, { x: 0, y: 0, scale: 1, opacity: 0 });
    }

    var scrollLayer = null;

    /* Скролл-слой заголовка: буквы расходятся «веером» от X, сам X растёт и
       подаётся вперёд. Приём в духе scroll-сайтов (Scrolltide / scroll-world):
       один ход, привязанный к прокрутке, только transform — без layout. */
    function buildScrollType() {
      if (!gsap || !ScrollTrigger || reduced() || scrollLayer) return;
      if (document.body.dataset.bxMotion === 'off') return;
      var compact = compactQuery.matches;
      var leftChars = words[0] ? Array.prototype.slice.call(words[0].querySelectorAll('.bx-char')) : [];
      var rightChars = words[1] ? Array.prototype.slice.call(words[1].querySelectorAll('.bx-char')) : [];
      if (!leftChars.length && !rightChars.length) return;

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

      if (leftChars.length) {
        scrollLayer.to(leftChars, {
          x: function (index) { return offset(index, leftChars.length); },
          duration: 1
        }, 0);
      }
      if (rightChars.length) {
        scrollLayer.to(rightChars, {
          x: function (index) { return offset(index, rightChars.length); },
          duration: 1
        }, 0);
      }
      scrollLayer.to(xMark, {
        scale: compact ? 1.12 : 1.24,
        rotate: compact ? -4 : -9,
        duration: 1
      }, 0);
    }

    /* Магнитные буквы: под курсором строка «дышит» — буквы тянутся к мыши
       на пару процентов. Только yPercent/scale, без пересчёта layout. */
    function buildMagnet() {
      if (!gsap || reduced() || !hoverQuery.matches) return;
      if (title.dataset.bxMagnet === 'done' || !chars.length) return;
      title.dataset.bxMagnet = 'done';

      var radius = compactQuery.matches ? 110 : 160;
      var lift = compactQuery.matches ? 4 : 7;
      var setters = chars.map(function (char) {
        return {
          node: char,
          move: gsap.quickTo(char, 'yPercent', { duration: 0.4, ease: 'power3.out' }),
          grow: gsap.quickTo(char, 'scale', { duration: 0.4, ease: 'power3.out' })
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

    // Хроматический сдвиг: один класс на ~130 мс, без покадровой анимации.
    function flashGlitch() {
      var compact = compactQuery.matches;
      title.classList.add('bx-hit-glitch');
      window.clearTimeout(glitchTimer);
      glitchTimer = window.setTimeout(function () {
        title.classList.remove('bx-hit-glitch');
      }, compact ? 100 : 130);
    }

    // Разлёт искр из точки удара. Только transform и opacity.
    function burstSparks(scale) {
      if (!sparks.length) return null;
      var power = scale || 1;
      var compact = compactQuery.matches;
      var reach = (compact ? 88 : 210) * power;
      sparks.forEach(function (spark, index) {
        var angle = (Math.PI * 2 * index) / sparks.length + (index % 2 ? 0.22 : -0.18);
        var distance = reach * (0.55 + ((index * 37) % 100) / 140);
        gsap.set(spark, { x: 0, y: 0, opacity: 0, scale: 1 });
        gsap.fromTo(spark,
          { x: 0, y: 0, opacity: 0.95, scale: 1 },
          {
            x: Math.cos(angle) * distance,
            y: Math.sin(angle) * distance * 0.55,
            opacity: 0,
            scale: 0.35,
            duration: 0.5 + ((index * 13) % 40) / 100,
            ease: 'power2.out',
            overwrite: true
          });
      });
      return null;
    }

    /* --- Цикличная волна раз в 6 секунд --------------------------------
       X прокручивается в 3D, по заголовку пробегает световая полоса,
       буквы ловят короткую волну, камера мягко подаётся вперёд. */
    function buildCycle() {
      var compact = compactQuery.matches;
      var tl = gsap.timeline({
        delay: 6,           // первая волна — через 6 с после вступления
        repeat: -1,
        repeatDelay: 4.4,   // длительность волны ≈1.6 с + пауза ≈4.4 с → период ≈6 с
        defaults: { overwrite: 'auto' }
      });

      // X делает полный оборот вокруг вертикальной оси и «приземляется»
      tl.fromTo(xMark,
        { rotateY: 0, scale: 1, transformPerspective: compact ? 520 : 780 },
        { rotateY: 360, duration: compact ? 0.55 : 0.74, ease: 'power2.inOut',
          immediateRender: false }, 0)
        .to(xMark, { scale: compact ? 1.06 : 1.12, duration: 0.18, ease: 'power2.out' }, 0)
        .to(xMark, { scale: 1, duration: 0.4, ease: 'back.out(2.2)' }, 0.2);

      // блик пробегает по заголовку слева направо
      tl.fromTo(beam,
        { opacity: 0, scaleX: 0.12 },
        { opacity: compact ? 0.55 : 0.9, scaleX: 1, duration: 0.36, ease: 'power3.inOut',
          immediateRender: false }, 0.18)
        .to(beam, { opacity: 0, duration: 0.5, ease: 'power2.in' }, 0.56);

      // маленькое кольцо и искры — заголовок «отзывается» на удар
      tl.fromTo(shock,
        { opacity: 0, scale: 0.25 },
        { opacity: compact ? 0.45 : 0.7, scale: compact ? 0.62 : 0.78, duration: 0.42,
          ease: 'power2.out', immediateRender: false }, 0.62)
        .to(shock, { opacity: 0, scale: compact ? 0.8 : 1, duration: 0.4, ease: 'power2.out' }, 0.78);

      // краснота вспыхивает на пике оборота
      tl.fromTo(impact,
        { opacity: 0, scale: 0.55 },
        { opacity: compact ? 0.38 : 0.62, scale: 1, duration: 0.16, ease: 'power2.out',
          immediateRender: false }, 0.32)
        .to(impact, { opacity: 0, scale: 1.3, duration: compact ? 0.28 : 0.48, ease: 'power2.out' }, 0.48);

      // короткая волна по буквам — заголовок «отзывается» на оборот
      if (chars.length) {
        tl.to(chars, { y: compact ? -4 : -9, duration: 0.14, ease: 'power2.out',
          stagger: { each: compact ? 0.018 : 0.028, from: 'start' },
          yoyo: true, repeat: 1 }, 0.32);
      }

      // мягкий толчок в момент приземления + микро-зум камеры
      tl.to(title, { scale: 1.008, duration: 0.26, ease: 'power2.out' }, 0.74)
        .to(title, { scale: 1, duration: 0.45, ease: 'power2.inOut' }, 1);

      if (content) {
        tl.fromTo(content, { y: compact ? 3 : 6 },
          { y: 0, duration: compact ? 0.5 : 0.85, ease: 'power2.out', immediateRender: false }, 0.72);
      }

      if (!compact) {
        tl.fromTo(xMark,
          { filter: 'drop-shadow(0 0 0px rgba(255,38,56,0))' },
          { filter: 'drop-shadow(0 0 24px rgba(255,38,56,.8))', duration: 0.22, ease: 'power2.out',
            yoyo: true, repeat: 1, immediateRender: false }, 0);
      }

      // искры на каждом обороте (дёшево: только transform/opacity)
      if (sparks.length) {
        tl.call(function () { burstSparks(0.45); }, null, 0.66);
      }

      // после каждого круга возвращаем чистую базовую геометрию
      tl.eventCallback('onRepeat', function () {
        gsap.set([xMark, title, impact], { clearProps: 'filter,transform' });
        gsap.set([beam, shock], { clearProps: 'filter' });
        resetScene();
        if (chars.length) gsap.set(chars, { y: 0 });
      });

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
      gsap.set([xMark, title, impact], { clearProps: 'filter,transform' });
      if (content) gsap.set(content, { clearProps: 'transform' });
      gsap.set(xMark, { opacity: 1 });
      resetScene();
      title.classList.remove('bx-hit-glitch');
    }

    // Не жжём батарею: волна идёт только когда герой на экране и вкладка активна.
    function syncLoop() {
      if (!cycle) return;
      if (heroVisible && !document.hidden && !reduced()) cycle.resume();
      else cycle.pause();
    }

    function play() {
      if (played) return;
      played = true;
      var compact = compactQuery.matches;
      var tl = gsap.timeline({
        defaults: { overwrite: 'auto' },
        onComplete: function () {
          gsap.set(words, { clearProps: 'clipPath' });
          gsap.set([xMark].concat(chars), { clearProps: 'filter,will-change' });
          gsap.set(xMark, { clearProps: 'transform' });
          gsap.set(title, { clearProps: 'transform' });
          if (content) gsap.set(content, { clearProps: 'transform' });
          title.classList.remove('bx-hit-glitch');
          resetScene();
          startCycle();
          try { buildScrollType(); } catch (error) { /* no-op */ }
          try { buildMagnet(); } catch (error) { /* no-op */ }
        }
      });
      intro = tl;

      /* «Сцена удара»: из-под заголовка поднимается красный конус света,
         по строке проходит мягкий блик, слова раскрываются из-под маски,
         X вбивается печатью — с ударной волной, искрами и хроматическим
         сдвигом на два кадра. Анимируются только transform, opacity и
         clip-path, поэтому кадры не плывут. */

      // 1. свет на сцене: конус света растёт из-под X
      tl.fromTo(cone,
        { opacity: 0, scaleY: 0.18, scaleX: 0.7 },
        { opacity: compact ? 0.55 : 0.85, scaleY: 1, scaleX: 1, duration: compact ? 0.85 : 1.15,
          ease: 'power2.out' }, 0)
        .to(cone, { opacity: compact ? 0.18 : 0.32, duration: 0.9, ease: 'power2.inOut' },
          compact ? 1.2 : 1.75)
        .to(cone, { opacity: 0, duration: 0.8, ease: 'power2.in' }, compact ? 2.1 : 2.9);

      // 2. мягкий блик вместо плоской линии
      tl.fromTo(beam,
        { opacity: 0, scaleX: 0.12 },
        { opacity: compact ? 0.7 : 0.95, scaleX: 1, duration: compact ? 0.5 : 0.8, ease: 'power2.out' }, 0)
        .to(beam, { opacity: 0, duration: 0.7, ease: 'power2.in' }, compact ? 0.65 : 1);

      // 3. слова раскрываются снизу вверх, одно за другим
      words.forEach(function (word, index) {
        tl.fromTo(word,
          { clipPath: 'inset(0% 0% 100% 0%)' },
          { clipPath: 'inset(0% 0% 0% 0%)', duration: compact ? 0.6 : 1, ease: 'power4.out' },
          (compact ? 0.06 : 0.12) + index * (compact ? 0.12 : 0.18));
      });

      // 4. X вбивается печатью: волна, искры, сдвиг изображения
      tl.fromTo(xMark,
        { y: compact ? -14 : -30, scale: compact ? 1.5 : 1.9, opacity: 0 },
        { y: 0, scale: 1, opacity: 1, duration: compact ? 0.44 : 0.6, ease: 'back.out(2.6)' },
        compact ? 0.8 : 1.3)
        .call(flashGlitch, null, compact ? 0.8 : 1.3)
        .fromTo(impact,
          { opacity: 0, scale: 0.6 },
          { opacity: compact ? 0.6 : 0.9, scale: 1.05, duration: 0.16, ease: 'power2.out' },
          compact ? 0.86 : 1.38)
        .to(impact, { opacity: 0, scale: 1.5, duration: compact ? 0.4 : 0.7, ease: 'power2.out' },
          compact ? 1.02 : 1.54)
        .fromTo(shock,
          { opacity: 0, scale: 0.2 },
          { opacity: compact ? 0.55 : 0.85, scale: 1, duration: compact ? 0.5 : 0.72,
            ease: 'power2.out' }, compact ? 0.86 : 1.38)
        .to(shock, { opacity: 0, scale: compact ? 1.35 : 1.6, duration: compact ? 0.4 : 0.6,
          ease: 'power2.out' }, compact ? 1.06 : 1.62)
        .call(burstSparks, [1], compact ? 0.86 : 1.38)
        .to(title, { keyframes: [
          { y: -3, duration: 0.05 },
          { y: 2, duration: 0.06 },
          { y: 0, duration: 0.1 }
        ], ease: 'none' }, compact ? 0.86 : 1.38);

      // 5. волна «веса» по буквам — строку впечатали
      if (chars.length) {
        tl.to(chars, { scaleY: compact ? 1.03 : 1.05, duration: 0.1, ease: 'power2.out',
          stagger: { each: compact ? 0.012 : 0.018, from: 'start' }, yoyo: true, repeat: 1 },
          compact ? 0.95 : 1.5);
      }

      if (!compact) {
        tl.fromTo(xMark,
          { filter: 'drop-shadow(0 0 0px rgba(255,38,56,0))' },
          { filter: 'drop-shadow(0 0 30px rgba(255,38,56,.85))', duration: 0.22, ease: 'power2.out',
            yoyo: true, repeat: 1 }, 1.3);
      }

      // 6. весь блок мягко поднимается на место (вместо зума камеры)
      if (content) {
        tl.fromTo(content, { y: compact ? 12 : 24 },
          { y: 0, duration: compact ? 0.9 : 1.55, ease: 'power3.out' }, 0);
      }

      var context = '.bx-home .hero-context';
      var slogan = '.bx-home .hero-slogan';
      var actions = '.bx-home .hero-actions > *';
      tl.fromTo(context, { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.5, ease: 'power2.out' }, compact ? 0.85 : 1.5)
        .fromTo(slogan, { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.6, ease: 'power3.out' }, compact ? 1.1 : 1.95)
        .fromTo(actions, { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.55, ease: 'power3.out', stagger: 0.06 }, compact ? 1.3 : 2.35);

      // 7. финальный «выдох»: сцена гаснет, заголовок на миг подаётся вперёд
      tl.to(title, { scale: compact ? 1.008 : 1.014, duration: 0.22, ease: 'power2.out' }, compact ? 2.3 : 3);
      tl.to(title, { scale: 1, duration: 0.6, ease: 'power2.inOut' }, compact ? 2.52 : 3.22);
      if (content) {
        tl.to(content, { y: 0, duration: 0.01 }, compact ? 2.3 : 3);
      }

      return tl;
    }

    // Ждём шрифты, но не дольше 260 мс: «удар» не должен зависеть от сети.
    var kickoff = function () {
      try {
        play();
      } catch (error) {
        gsap.set(moving, { clearProps: 'opacity,filter,transform' });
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

    // Пауза волны вне экрана и в фоновой вкладке.
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries) {
        heroVisible = !!(entries[0] && entries[0].isIntersecting);
        syncLoop();
      }, { threshold: 0 });
      io.observe(hero);
    }
    document.addEventListener('visibilitychange', syncLoop);

    // Страховка: если таймлайн не запустился, текст обязан стать видимым.
    setTimeout(function () {
      if (!played) kickoff();
      document.querySelectorAll('#hero-title .bx-char, #hero-title .hero-word, #hero-title .hero-x, .bx-home .hero-context, .bx-home .hero-slogan, .bx-home .hero-actions > *')
        .forEach(function (node) {
          if (parseFloat(window.getComputedStyle(node).opacity) < 0.05) {
            gsap.set(node, { opacity: 1, yPercent: 0, rotateX: 0, scale: 1, y: 0, x: 0, filter: 'none', clipPath: 'none' });
          }
        });
      // Маска слов не должна пережить вступление ни при каком сбое таймлайна.
      try {
        words.forEach(function (word) { word.style.removeProperty('clip-path'); });
      } catch (error) { /* no-op */ }
    }, 3900);

    motion.heroTitle = {
      replay: function () {
        stopCycle();
        if (intro) { try { intro.kill(); } catch (error) { /* no-op */ } intro = null; }
        played = false;
        gsap.set(moving, { clearProps: 'opacity,transform,filter' });
        gsap.set(impact, { opacity: 0 });
        resetScene();
        title.classList.remove('bx-hit-glitch');
        gsap.set(title, { clearProps: 'transform' });
        if (content) gsap.set(content, { clearProps: 'transform' });
        gsap.set(words, { clipPath: 'inset(0% 0% 100% 0%)' });
        gsap.set(xMark, { opacity: 0 });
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
          startDelay: compactQuery.matches ? 1800 : 3400,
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
        gsap.set('#hero-title, #hero-title .hero-word, #hero-title .bx-char, #hero-title .hero-x, #hero-title .bx-cone, #hero-title .bx-impact, #hero-title .bx-beam, #hero-title .bx-shock, #hero-title .bx-sparks, #hero-title .bx-spark, .bx-home .hero-context, .bx-home .hero-slogan, .bx-home .hero-actions > *, .bx-home .hero-content',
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
