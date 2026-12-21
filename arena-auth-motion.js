/*!
 * BX ARENA — оживление постера входа и регистрации
 * ---------------------------------------------------------------------------
 * Плагин: GSAP 3.15 (vendor/gsap/gsap.min.js, GreenSock Standard License).
 *
 * Режим «спокойный»: ровный цикл без вспышек и рывков.
 *   • полотно BX — медленный дрейф 26 с и мягкое покачивание на цепях 16 с;
 *   • огненное свечение — почти незаметное, в своём ритме 24 с;
 *   • жар — тихий пульс 7 с;
 *   • дым — две лёгкие пелены: снизу и сверху, 34–46 с, прозрачность 0.05–0.2;
 *   • угли — редкие искры, 20 с и 26 с.
 *
 * Вспышки и случайные рывки цепей убраны — движение ровное и предсказуемое.
 * Принципы: прогрессивное улучшение (CSS-фолбэк), prefers-reduced-motion
 * выключает всё, ошибки не выходят за пределы модуля.
 * ---------------------------------------------------------------------------
 */
(function () {
  'use strict';

  if (window.BXArenaAuthMotion) return;

  var motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  var STARTED = false;

  function start() {
    if (STARTED) return;
    var scene = document.querySelector('.bx-auth-scene');
    if (!scene) return;
    var photo = scene.querySelector('.bx-auth-scene-photo');
    if (!photo) return;

    /* Keep the login/register backdrop on its still poster: mobile video decode,
       autoplay retries, and the moving fallback caused visible refresh jitter. */
    if (document.body.classList.contains('bx-auth-page')) {
      scene.classList.add('bx-auth-static');
      STARTED = true;
      return;
    }

    STARTED = true;
    scene.classList.add('bx-motion');

    /* Видео-фон уже несёт всё движение — GSAP-слои в этом случае не включаем,
       иначе картинка задваивается (постер под видео + дым + угли).
       Источник (вертикальный/горизонтальный) выбран заранее в разметке, поэтому
       здесь нет load() — он сбивает автоплей на iOS. */
    var video = scene.querySelector('.bx-auth-scene-video');
    if (video) {
      scene.classList.add('bx-auth-has-video');

      /* если файл не отдался — уходим на горизонтальный клип */
      var sourceEl = video.querySelector('source');
      var landscape = 'uploads/bx-auth-bg.mp4?v=2';
      var backToLandscape = function () {
        if (!sourceEl || sourceEl.getAttribute('src') === landscape) return;
        sourceEl.setAttribute('src', landscape);
        video.setAttribute('poster', 'uploads/bx-auth-bg-poster.jpg?v=2');
        try { video.load(); } catch (error) {}
        try { video.playbackRate = 1.2; } catch (error) {}
        var again = video.play();
        if (again && typeof again.catch === 'function') again.catch(function () {});
      };
      if (sourceEl && sourceEl.getAttribute('src') !== landscape) {
        (sourceEl || video).addEventListener('error', backToLandscape, true);
        video.addEventListener('error', backToLandscape, true);
      }

      if (motionQuery.matches) {
        try { video.pause(); } catch (error) {}
        return;
      }

      /* клип записан с живым темпом — играем чуть медленнее, чтобы фон дышал ровно */
      var setRate = function () {
        try { video.playbackRate = 1.2; } catch (error) {}
      };
      setRate();
      video.addEventListener('loadeddata', setRate);

      /* свойство muted, а не только атрибут: без него iOS не даёт play() из скрипта */
      try { video.muted = true; video.defaultMuted = true; video.setAttribute('muted', ''); } catch (error) {}

      var playPending = false;
      var kick = function () {
        if (!video.paused || motionQuery.matches || document.hidden || playPending) return;
        playPending = true;
        var attempt;
        try { attempt = video.play(); } catch (error) { playPending = false; return; }
        if (attempt && typeof attempt.then === 'function') {
          attempt.then(function () { playPending = false; }, function () { playPending = false; });
        } else {
          playPending = false;
        }
      };
      kick();

      /* Если браузер не пустил автоплей (iOS без касания, режим энергосбережения,
         медленная сеть) — включаем «живой постер»: медленный наплыв кадра и дым,
         чтобы фон двигался в любом случае. */
      var markStalled = function () {
        if (video.paused || video.readyState < 2 || !video.currentTime) {
          scene.classList.add('bx-auth-video-stalled');
        }
      };
      var markLive = function () {
        scene.classList.remove('bx-auth-video-stalled');
      };
      /* Дать мобильной сети время получить первый кадр до включения статичного fallback. */
      window.setTimeout(markStalled, 5000);
      window.setTimeout(markStalled, 12000);
      video.addEventListener('playing', markLive);
      video.addEventListener('timeupdate', function () {
        if (!video.paused && video.currentTime > 0) markLive();
      });

      /* iOS в режиме энергосбережения не даёт автоплей до первого касания */
      document.addEventListener('pointerdown', kick, { passive: true });
      document.addEventListener('touchstart', kick, { passive: true });
      document.addEventListener('visibilitychange', function () {
        if (document.hidden) {
          try { video.pause(); } catch (error) {}
        } else {
          kick();
        }
      });
      window.addEventListener('pageshow', kick);
      video.addEventListener('pause', function () { window.setTimeout(kick, 400); });
      return;
    }

    var gsap = window.gsap;
    if (!gsap || motionQuery.matches) return;

    var drift = scene.querySelector('.bx-auth-scene-drift');
    var glow = scene.querySelector('.bx-auth-scene-glow');
    var heat = scene.querySelector('.bx-auth-scene-heat');
    var blobs = scene.querySelectorAll('.bx-auth-scene-smoke i');
    var embers = scene.querySelectorAll('.bx-auth-scene-embers');

    /* 1. полотно: медленный ровный дрейф */
    gsap.set(photo, { transformOrigin: '52% 44%', scale: 1.05, xPercent: -0.7, yPercent: -0.4 });
    gsap.to(photo, {
      scale: 1.11,
      xPercent: 0.8,
      yPercent: 0.5,
      duration: 26,
      ease: 'sine.inOut',
      yoyo: true,
      repeat: -1
    });

    /* 2. качание на цепях: плавное, без рывков */
    if (drift) {
      gsap.set(drift, { transformOrigin: '50% 0%' });
      gsap.fromTo(drift,
        { rotation: -0.6 },
        { rotation: 0.6, duration: 11, ease: 'sine.inOut', yoyo: true, repeat: -1 }
      );
    }

    /* 3. огненное свечение: почти незаметная жизнь */
    if (glow) {
      gsap.set(glow, { opacity: 0.06, scale: 1.02 });
      gsap.to(glow, {
        scale: 1.09,
        xPercent: -0.8,
        duration: 24,
        ease: 'sine.inOut',
        yoyo: true,
        repeat: -1
      });
      gsap.to(glow, {
        opacity: 0.16,
        duration: 6,
        ease: 'sine.inOut',
        yoyo: true,
        repeat: -1
      });
    }

    /* 4. жар: тихий пульс */
    if (heat) {
      gsap.set(heat, { opacity: 0.08 });
      gsap.to(heat, {
        opacity: 0.22,
        scale: 1.05,
        duration: 7,
        ease: 'sine.inOut',
        yoyo: true,
        repeat: -1
      });
    }

    /* 5. дым: две лёгкие пелены — снизу и сверху — плюс едва заметная в середине */
    var smokeTiming = [
      { dur: 34, fromX: -4, fromY: 2, toX: 5, toY: -3, fromScale: 1.0, toScale: 1.12, fromOpacity: 0.16, toOpacity: 0.42 },
      { dur: 40, fromX: 4, fromY: -2, toX: -5, toY: 3, fromScale: 1.08, toScale: 1.0, fromOpacity: 0.14, toOpacity: 0.36 },
      { dur: 46, fromX: -3, fromY: 1, toX: 4, toY: -2, fromScale: 1.02, toScale: 1.14, fromOpacity: 0.1, toOpacity: 0.26 }
    ];
    Array.prototype.forEach.call(blobs, function (blob, index) {
      var t = smokeTiming[index % smokeTiming.length];
      gsap.set(blob, { xPercent: t.fromX, yPercent: t.fromY, scale: t.fromScale, opacity: t.fromOpacity });
      gsap.to(blob, {
        xPercent: t.toX,
        yPercent: t.toY,
        scale: t.toScale,
        opacity: t.toOpacity,
        duration: t.dur,
        ease: 'sine.inOut',
        yoyo: true,
        repeat: -1,
        delay: index * 2
      });
    });

    /* 6. угли: редкий ровный подъём */
    Array.prototype.forEach.call(embers, function (layer, index) {
      gsap.fromTo(layer, { y: 0 }, { y: -260, duration: index === 0 ? 20 : 26, ease: 'none', repeat: -1 });
      gsap.fromTo(layer, { x: 0 }, { x: index === 0 ? -10 : 8, duration: index === 0 ? 16 : 22, ease: 'sine.inOut', yoyo: true, repeat: -1 });
    });

    /* 7. лёгкий параллакс за курсором */
    if (drift && finePointer.matches) {
      var setX = gsap.quickTo(drift, 'xPercent', { duration: 1.6, ease: 'power2.out' });
      var setY = gsap.quickTo(drift, 'yPercent', { duration: 1.6, ease: 'power2.out' });
      window.addEventListener('pointermove', function (event) {
        var nx = event.clientX / window.innerWidth - 0.5;
        var ny = event.clientY / window.innerHeight - 0.5;
        setX(nx * -1.2);
        setY(ny * -0.9);
      }, { passive: true });
    }

    /* 8. системная настройка «уменьшить движение» — гасим всё */
    var stopAll = function () {
      if (motionQuery.matches) gsap.globalTimeline.pause();
    };
    if (motionQuery.addEventListener) motionQuery.addEventListener('change', stopAll);
  }

  function boot() {
    start();
    if (STARTED) return;
    var tries = 0;
    var timer = window.setInterval(function () {
      start();
      if (STARTED || ++tries > 60) window.clearInterval(timer);
    }, 100);
    if (window.MutationObserver) {
      var observer = new MutationObserver(function () {
        start();
        if (STARTED) observer.disconnect();
      });
      observer.observe(document.body, { childList: true, subtree: true });
    }
  }

  window.BXArenaAuthMotion = { start: start };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
