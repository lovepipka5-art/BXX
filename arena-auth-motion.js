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

    STARTED = true;
    scene.classList.add('bx-motion');

    /* Видео-фон уже несёт всё движение — GSAP-слои в этом случае не включаем,
       иначе картинка задваивается (постер под видео + дым + угли). */
    var video = scene.querySelector('.bx-auth-scene-video');
    if (video) {
      scene.classList.add('bx-auth-has-video');

      /* Телефону нужен вертикальный клип: горизонтальный кадр кроится до 26 % ширины.
         Если вертикального файла в проекте нет — остаётся горизонтальный. */
      var sourceEl = video.querySelector('source');
      var landscape = sourceEl ? sourceEl.getAttribute('src') : 'uploads/bx-auth-bg.mp4';
      var portrait = 'uploads/bx-auth-bg-tall.mp4';
      var portraitPoster = 'uploads/bx-auth-bg-tall-poster.jpg';
      var useSource = function (url) {
        if (!sourceEl || !url || sourceEl.getAttribute('src') === url) return;
        sourceEl.setAttribute('src', url);
        if (url === portrait) video.setAttribute('poster', portraitPoster);
        try { video.load(); } catch (error) {}
        /* load() сбрасывает playbackRate — возвращаем замедление */
        try { video.playbackRate = 0.75; } catch (error) {}
        var again = video.play();
        if (again && typeof again.catch === 'function') again.catch(function () {});
      };
      if (window.matchMedia('(max-width: 680px)').matches && window.fetch) {
        window.fetch(portrait, { method: 'HEAD' })
          .then(function (response) { if (response && response.ok) useSource(portrait); })
          .catch(function () {});
      }
      (sourceEl || video).addEventListener('error', function () { useSource(landscape); }, true);

      if (motionQuery.matches) {
        try { video.pause(); } catch (error) {}
      } else {
        /* клип записан с живым темпом — играем чуть медленнее, чтобы фон дышал ровно */
        try { video.playbackRate = 0.75; } catch (error) {}
        var attempt = video.play();
        if (attempt && typeof attempt.catch === 'function') attempt.catch(function () {});

        /* Safari иногда не запускает автоплей (энергосбережение) — добираем первым касанием */
        var resume = function () {
          if (video.paused && !motionQuery.matches) {
            var again = video.play();
            if (again && typeof again.catch === 'function') again.catch(function () {});
          }
        };
        document.addEventListener('pointerdown', resume, { once: true, passive: true });
        document.addEventListener('touchstart', resume, { once: true, passive: true });
        document.addEventListener('visibilitychange', function () {
          if (!document.hidden) resume();
        });

        /* если файл не отдался — возвращаем постерный слой с дымом */
        video.addEventListener('error', function () {
          scene.classList.remove('bx-auth-has-video');
        });
      }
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
