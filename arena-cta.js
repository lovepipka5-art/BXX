/* BX · ripple-эффект для кнопок .bx-cta.
   Волна рождается в точке нажатия и живёт до конца CSS-анимации.
   Откат: удалить файл и строку подключения в HTML. */
(function () {
  'use strict';

  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function ripple(button, event) {
    var rect = button.getBoundingClientRect();
    var size = Math.max(rect.width, rect.height) * 2.2;
    var wave = document.createElement('span');

    wave.className = 'bx-cta__ripple';
    wave.style.width = size + 'px';
    wave.style.height = size + 'px';
    wave.style.left = (event.clientX - rect.left) + 'px';
    wave.style.top = (event.clientY - rect.top) + 'px';

    button.appendChild(wave);
    wave.addEventListener('animationend', function () { wave.remove(); });
    // Страховка, если animationend не придёт (фоновая вкладка, reduced-motion).
    window.setTimeout(function () { if (wave.isConnected) wave.remove(); }, 1000);
  }

  document.addEventListener('pointerdown', function (event) {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    var button = event.target.closest('.bx-cta');
    if (!button || reduced) return;
    if (button.disabled || button.getAttribute('aria-disabled') === 'true') return;
    ripple(button, event);
  }, { passive: true });
})();
