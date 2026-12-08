/* BX · блок «Видео арены»: тихое превью-петля на экране, кнопка включает звук.
   Откат: удалить файл и строку подключения в HTML. */
(function () {
  'use strict';

  var frame = document.querySelector('.bx-video__frame');
  var video = document.getElementById('arena-video');
  var button = document.getElementById('video-sound');
  if (!frame || !video || !button) return;

  var label = button.querySelector('.bx-video__play-label');
  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var loaded = false;

  // Всегда стартуем без звука: автоплей со звуком браузеры блокируют,
  // а превью не должно пугать звуком при прокрутке.
  video.muted = true;

  function load() {
    if (loaded) return;
    loaded = true;
    video.preload = 'auto';
    try { video.load(); } catch (error) { /* no-op */ }
  }

  function playQuietly() {
    load();
    var attempt = video.play();
    if (attempt && typeof attempt.catch === 'function') {
      // Автоплей может быть запрещён политикой браузера — это нормально,
      // кнопка со звуком всё равно остаётся на месте.
      attempt.catch(function () {});
    }
  }

  function setSound(on) {
    video.muted = !on;
    button.setAttribute('aria-pressed', String(on));
    if (label) label.textContent = on ? 'Выключить звук' : 'Включить звук';
    if (on) {
      load();
      var attempt = video.play();
      if (attempt && typeof attempt.catch === 'function') attempt.catch(function () {});
    }
  }

  button.addEventListener('click', function () {
    setSound(video.muted);
  });

  // Превью играет только когда блок реально виден и вкладка активна.
  if ('IntersectionObserver' in window) {
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) {
          video.pause();
          return;
        }
        // Возвращаемся в кадр: продолжаем только тихое превью.
        // Со звуком оставляем паузу — человек сам решит нажать.
        if (!reduced && video.muted) playQuietly();
      });
    }, { threshold: 0.35 });

    observer.observe(frame);
  } else if (!reduced) {
    playQuietly();
  }

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      video.pause();
      return;
    }
    if (!reduced && video.muted) playQuietly();
  });

  // Клик по самому кадру — пауза/продолжение, если звук уже включён.
  frame.addEventListener('click', function (event) {
    if (event.target.closest('.bx-video__play')) return;
    if (video.muted) return;
    if (video.paused) {
      var attempt = video.play();
      if (attempt && typeof attempt.catch === 'function') attempt.catch(function () {});
    } else {
      video.pause();
    }
  });
})();
