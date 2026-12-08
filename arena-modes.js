/* BX · «Выбор режима»: подпись плитки «Эфиры» берёт состояние из уже
   загруженных данных расписания (arena-home.js держит их в #next-stream).
   Откат: удалить этот файл и строку подключения в «Bender X Arena.dc.html». */
(function () {
  'use strict';

  var link = document.getElementById('stream-action');
  var label = link && link.querySelector('[data-mode-stream]');
  var source = document.getElementById('next-stream');
  if (!link || !label || !source) return;

  var title = document.getElementById('stream-title');
  var date = document.getElementById('stream-date');

  function state() {
    return source.getAttribute('data-event-state') || 'loading';
  }

  function caption() {
    var current = state();
    if (current === 'live') return 'В эфире';
    if (current === 'upcoming') {
      var when = date && !date.hidden ? (date.textContent || '').trim() : '';
      if (when) return 'Эфир · ' + when;
      var name = title && !title.hidden ? (title.textContent || '').trim() : '';
      return name || 'Ближайший эфир';
    }
    return 'Расписание';
  }

  function sync() {
    var next = caption();
    if (label.textContent !== next) label.textContent = next;
    var live = state() === 'live';
    if (live && link.getAttribute('data-live') !== '1') link.setAttribute('data-live', '1');
    else if (!live && link.hasAttribute('data-live')) link.removeAttribute('data-live');
  }

  if ('MutationObserver' in window) {
    new MutationObserver(sync).observe(source, {
      attributes: true,
      attributeFilter: ['data-event-state'],
      childList: true,
      subtree: true,
      characterData: true
    });
  }

  sync();
  // Страховка на случай, если данные придут без мутации атрибутов.
  window.setTimeout(sync, 1200);
  window.setTimeout(sync, 4000);
})();
