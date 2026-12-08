/* BX · анимация нажатия для кнопок .bx-cta:
   красное кольцо расходится от пилюли, чип со стрелкой делает толчок.
   Откат: удалить файл и строку подключения в HTML. */
(function () {
  'use strict';

  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var timers = new WeakMap();

  function fire(button) {
    if (reduced) return;
    if (button.disabled || button.getAttribute('aria-disabled') === 'true') return;

    button.classList.remove('is-firing');
    void button.offsetWidth; // перезапуск анимации при быстрых повторных нажатиях
    button.classList.add('is-firing');

    window.clearTimeout(timers.get(button));
    timers.set(button, window.setTimeout(function () {
      button.classList.remove('is-firing');
    }, 620));
  }

  document.addEventListener('pointerdown', function (event) {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    var button = event.target.closest('.bx-cta');
    if (button) fire(button);
  }, { passive: true });

  document.addEventListener('keydown', function (event) {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    var button = event.target.closest && event.target.closest('.bx-cta');
    if (button) fire(button);
  });
})();
