/*!
 * BX ARENA — оживление постера входа и регистрации
 * ---------------------------------------------------------------------------
 * Плагин: GSAP 3.15 (vendor/gsap/gsap.min.js, GreenSock Standard License).
 * Что анимируется:
 *   • полотно BX в огне — медленный дрейф (scale + панорама) и параллакс от курсора;
 *   • красный дым — три слоя живут своим ритмом, всплывают и расходятся;
 *   • угли — бесконечный подъём искр.
 *
 * Принципы:
 *   • прогрессивное улучшение — если GSAP не загрузился, работает CSS-анимация;
 *   • при prefers-reduced-motion всё замирает (класс bx-motion снимает CSS-анимации);
 *   • ошибки не выходят за пределы модуля и не ломают форму.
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
    // GSAP забирает управление у CSS-анимаций
    scene.classList.add('bx-motion');

    var gsap = window.gsap;
    if (!gsap || motionQuery.matches) return;

    var drift = scene.querySelector('.bx-auth-scene-drift');
    var blobs = scene.querySelectorAll('.bx-auth-scene-smoke i');
    var embers = scene.querySelector('.bx-auth-scene-embers');

    /* полотно: дрейф */
    gsap.set(photo, { transformOrigin: '52% 44%', scale: 1.07, xPercent: -1, yPercent: -0.8 });
    gsap.to(photo, {
      scale: 1.15,
      xPercent: 1.1,
      yPercent: 0.9,
      duration: 38,
      ease: 'sine.inOut',
      yoyo: true,
      repeat: -1
    });

    /* красный дым: у каждого слоя свой ритм */
    var smokeTiming = [
      { dur: 27, fromX: -7, fromY: 5, toX: 8, toY: -7, fromScale: 1.0, toScale: 1.28, fromOpacity: 0.3, toOpacity: 0.78 },
      { dur: 33, fromX: 6, fromY: -6, toX: -8, toY: 8, fromScale: 1.18, toScale: 1.0, fromOpacity: 0.22, toOpacity: 0.64 },
      { dur: 39, fromX: -5, fromY: 3, toX: 7, toY: -4, fromScale: 1.05, toScale: 1.3, fromOpacity: 0.18, toOpacity: 0.56 }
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
        delay: index * 1.6
      });
    });

    /* угли: ровный подъём на высоту плитки — шов не виден */
    if (embers) {
      gsap.fromTo(embers, { y: 0 }, { y: -260, duration: 24, ease: 'none', repeat: -1 });
    }

    /* параллакс полотна за курсором (только мышь/трекпад) */
    if (drift && finePointer.matches) {
      var setX = gsap.quickTo(drift, 'xPercent', { duration: 1.2, ease: 'power2.out' });
      var setY = gsap.quickTo(drift, 'yPercent', { duration: 1.2, ease: 'power2.out' });
      window.addEventListener('pointermove', function (event) {
        var nx = event.clientX / window.innerWidth - 0.5;
        var ny = event.clientY / window.innerHeight - 0.5;
        setX(nx * -2.4);
        setY(ny * -1.8);
      }, { passive: true });
    }

    /* при смене системной настройки — остановить всё */
    var stopAll = function () {
      if (!motionQuery.matches) return;
      if (gsap) gsap.globalTimeline.pause();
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
