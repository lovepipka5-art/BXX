/*!
 * BX ARENA — оживление постера входа и регистрации
 * ---------------------------------------------------------------------------
 * Плагин: GSAP 3.15 (vendor/gsap/gsap.min.js, GreenSock Standard License).
 *
 * Слои, которые двигаются независимо:
 *   • полотно BX в огне — дрейф + качание на цепях + параллакс от курсора;
 *   • огненное свечение (screen-копия полотна) — живёт в своём ритме;
 *   • жар у основания — пульсирует и мерцает;
 *   • красный дым — три слоя с разными периодами;
 *   • угли — два слоя искр с разной скоростью и плотностью.
 *
 * Ритм намеренно быстрый: дрейф 13 с, дым 9–15 с, искры 6–9 с, мерцание 0.6–2 с,
 * чтобы движение читалось с первого взгляда.
 *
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

    var gsap = window.gsap;
    if (!gsap || motionQuery.matches) return;

    var drift = scene.querySelector('.bx-auth-scene-drift');
    var glow = scene.querySelector('.bx-auth-scene-glow');
    var heat = scene.querySelector('.bx-auth-scene-heat');
    var blobs = scene.querySelectorAll('.bx-auth-scene-smoke i');
    var embers = scene.querySelectorAll('.bx-auth-scene-embers');

    /* 1. полотно: быстрый дрейф + качание, будто постер висит на цепях */
    gsap.set(photo, { transformOrigin: '52% 44%', scale: 1.08, xPercent: -1.4, yPercent: -0.8 });
    gsap.to(photo, {
      scale: 1.2,
      xPercent: 1.6,
      yPercent: 1,
      duration: 13,
      ease: 'sine.inOut',
      yoyo: true,
      repeat: -1
    });

    if (drift) {
      gsap.set(drift, { transformOrigin: '50% 0%' });
      gsap.fromTo(drift,
        { rotation: -0.7, xPercent: -0.5 },
        { rotation: 0.9, xPercent: 0.5, duration: 6.5, ease: 'sine.inOut', yoyo: true, repeat: -1 }
      );
    }

    /* 2. огненное свечение: другая скорость, обратная фаза + мерцание */
    if (glow) {
      gsap.set(glow, { opacity: 0.18, scale: 1.02, xPercent: 1.5, yPercent: 0.6 });
      gsap.to(glow, {
        scale: 1.16,
        xPercent: -1.8,
        yPercent: -0.7,
        duration: 17,
        ease: 'sine.inOut',
        yoyo: true,
        repeat: -1
      });
      gsap.to(glow, {
        opacity: 0.5,
        duration: 2.4,
        ease: 'sine.inOut',
        yoyo: true,
        repeat: -1
      });
    }

    /* 3. жар: пульс + случайное мерцание, как живой огонь */
    if (heat) {
      gsap.set(heat, { opacity: 0.2, scale: 0.94 });
      gsap.to(heat, {
        opacity: 0.68,
        scale: 1.1,
        duration: 2.6,
        ease: 'sine.inOut',
        yoyo: true,
        repeat: -1
      });
      var flicker = function () {
        if (motionQuery.matches || !heat.isConnected) return;
        gsap.to(heat, {
          opacity: gsap.utils.random(0.3, 0.85),
          duration: gsap.utils.random(0.6, 1.9),
          ease: 'sine.inOut',
          overwrite: 'auto'
        });
        gsap.delayedCall(gsap.utils.random(0.7, 2.1), flicker);
      };
      gsap.delayedCall(1.2, flicker);
    }

    /* 4. красный дым: у каждого слоя свой ритм (9–15 с) */
    var smokeTiming = [
      { dur: 9, fromX: -7, fromY: 5, toX: 8, toY: -7, fromScale: 1.0, toScale: 1.3, fromOpacity: 0.28, toOpacity: 0.8 },
      { dur: 12, fromX: 6, fromY: -6, toX: -8, toY: 8, fromScale: 1.2, toScale: 1.0, fromOpacity: 0.2, toOpacity: 0.66 },
      { dur: 15, fromX: -5, fromY: 3, toX: 7, toY: -4, fromScale: 1.05, toScale: 1.32, fromOpacity: 0.16, toOpacity: 0.58 }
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
        delay: index * 0.9
      });
    });

    /* 5. угли: два слоя с разной скоростью — плотный поток искр */
    Array.prototype.forEach.call(embers, function (layer, index) {
      gsap.fromTo(
        layer,
        { y: 0 },
        { y: -260, duration: index === 0 ? 9 : 6, ease: 'none', repeat: -1 }
      );
      gsap.fromTo(
        layer,
        { x: 0 },
        { x: index === 0 ? -26 : 18, duration: index === 0 ? 7 : 11, ease: 'sine.inOut', yoyo: true, repeat: -1 }
      );
    });

    /* 6. вспышка огня из глубины + рывки цепей (случайный ритм) */
    var flash = scene.querySelector('.bx-auth-scene-flash');
    var burst = function () {
      if (motionQuery.matches) return;
      if (flash && flash.isConnected) {
        gsap.fromTo(flash,
          { opacity: 0 },
          { opacity: gsap.utils.random(0.22, 0.55), duration: gsap.utils.random(0.16, 0.34), ease: 'power2.out', yoyo: true, repeat: 1, repeatDelay: 0 }
        );
      }
      if (drift && drift.isConnected) {
        // короткий толчок — будто цепи дёрнулись
        gsap.fromTo(drift,
          { rotation: 0 },
          { rotation: gsap.utils.random(-1.1, 1.1), duration: 0.42, ease: 'power2.out', yoyo: true, repeat: 1, overwrite: 'auto' }
        );
      }
      gsap.delayedCall(gsap.utils.random(2.6, 6.4), burst);
    };
    gsap.delayedCall(2, burst);

    /* 7. параллакс полотна за курсором (только мышь/трекпад) */
    if (drift && finePointer.matches) {
      var setX = gsap.quickTo(drift, 'xPercent', { duration: 1.1, ease: 'power2.out' });
      var setY = gsap.quickTo(drift, 'yPercent', { duration: 1.1, ease: 'power2.out' });
      window.addEventListener('pointermove', function (event) {
        var nx = event.clientX / window.innerWidth - 0.5;
        var ny = event.clientY / window.innerHeight - 0.5;
        setX(nx * -3);
        setY(ny * -2.2);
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
