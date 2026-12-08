/* BX · панель новостей главной: карусель с глубиной и автопрокруткой.
   Откат: удалить этот файл и строку подключения в «Bender X Arena.dc.html».
   Карточки рисует arena-home.js; здесь только раскладка, управление и автоплей. */
(function () {
  'use strict';

  var widget = document.getElementById('home-news');
  if (!widget) return;
  var collection = widget.closest ? widget.closest('.news-collection') : widget.parentNode;
  if (!collection) return;

  var AUTOPLAY = 5600;
  var SWIPE = 0.22;
  var reduced = window.matchMedia
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : { matches: false, addEventListener: null };

  var track = document.createElement('div');
  track.className = 'nx-track';

  var controls = document.createElement('div');
  controls.className = 'nx-controls';
  controls.innerHTML =
    '<button class="nx-arrow" type="button" data-nx-dir="-1" aria-label="Предыдущая новость">' +
    '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><use href="#i-arrow"/></svg></button>' +
    '<div class="nx-dots" role="group" aria-label="Выбор новости"></div>' +
    '<button class="nx-arrow" type="button" data-nx-dir="1" aria-label="Следующая новость">' +
    '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><use href="#i-arrow"/></svg></button>' +
    '<span class="nx-count" aria-hidden="true"></span>';

  var status = document.createElement('p');
  status.className = 'nx-status';
  status.setAttribute('aria-live', 'polite');

  var dots = controls.querySelector('.nx-dots');
  var count = controls.querySelector('.nx-count');
  var prev = controls.querySelector('[data-nx-dir="-1"]');
  var next = controls.querySelector('[data-nx-dir="1"]');

  var index = 0;
  var timer = 0;
  var paused = false;
  var inView = true;
  var busy = false;
  var dotCount = 0;
  var geom = { gap: 0, width: 0, view: 0 };
  var drag = null;
  var suppressClick = 0;

  function cards() {
    return Array.prototype.slice.call(track.children);
  }

  // Возвращает true, если ленту перерисовали целиком (новые данные с сервера).
  function collect() {
    busy = true;
    var detached = track.parentNode !== widget;
    var replaced = detached && track.children.length > 0;
    if (detached) {
      track.textContent = '';
      widget.appendChild(track);
    }
    var nodes = Array.prototype.slice.call(widget.children);
    for (var i = 0; i < nodes.length; i += 1) {
      if (nodes[i] !== track) track.appendChild(nodes[i]);
    }
    busy = false;
    return replaced;
  }

  function metrics() {
    var first = track.firstElementChild;
    var style = window.getComputedStyle(widget);
    var gap = parseFloat(style.columnGap);
    return {
      gap: isFinite(gap) ? gap : 0,
      width: first ? first.offsetWidth : 0,
      view: widget.clientWidth
    };
  }

  function buildDots(total) {
    if (dotCount === total) return;
    dotCount = total;
    var frag = document.createDocumentFragment();
    for (var i = 0; i < total; i += 1) {
      var dot = document.createElement('button');
      dot.type = 'button';
      dot.className = 'nx-dot';
      dot.dataset.nxTo = String(i);
      dot.setAttribute('aria-label', 'Новость ' + (i + 1) + ' из ' + total);
      frag.appendChild(dot);
    }
    dots.replaceChildren ? dots.replaceChildren(frag) : (dots.textContent = '', dots.appendChild(frag));
  }

  function render(shift) {
    var list = cards();
    if (!list.length) return;
    var measured = metrics();
    if (measured.width) geom = measured;

    var offset = geom.view / 2 - geom.width / 2 - index * (geom.width + geom.gap) + (shift || 0);
    track.style.transform = 'translate3d(' + offset.toFixed(1) + 'px, 0, 0)';

    for (var i = 0; i < list.length; i += 1) {
      var distance = Math.abs(i - index);
      list[i].setAttribute('data-nx-d', distance > 4 ? '4' : String(distance));
    }

    var all = dots.children;
    for (var j = 0; j < all.length; j += 1) {
      all[j].setAttribute('aria-current', j === index ? 'true' : 'false');
      all[j].tabIndex = j === index ? 0 : -1;
    }

    prev.disabled = index <= 0;
    next.disabled = index >= list.length - 1;
    var pad = function (n) { return (n < 10 ? '0' : '') + n; };
    count.textContent = pad(index + 1) + ' / ' + pad(list.length);
  }

  function canPlay() {
    return !paused && inView && !document.hidden && !reduced.matches && cards().length > 1;
  }

  function stop() {
    if (timer) {
      clearTimeout(timer);
      timer = 0;
    }
  }

  function schedule() {
    stop();
    if (!canPlay()) return;
    timer = window.setTimeout(function () {
      timer = 0;
      var total = cards().length;
      index = index + 1 >= total ? 0 : index + 1;
      render();
      schedule();
    }, AUTOPLAY);
  }

  function go(target, announce) {
    var total = cards().length;
    if (!total) return;
    index = Math.max(0, Math.min(total - 1, target));
    render();
    if (announce) {
      var title = cards()[index].querySelector('h3');
      status.textContent =
        'Новость ' + (index + 1) + ' из ' + total + (title ? ': ' + title.textContent.trim() : '');
    }
    schedule();
  }

  function sync() {
    var total = cards().length;
    if (!total) {
      collection.classList.remove('bx-news-panel');
      stop();
      return;
    }
    collection.classList.add('bx-news-panel');
    if (controls.parentNode !== collection) collection.appendChild(controls);
    if (status.parentNode !== collection) collection.appendChild(status);
    if (index > total - 1) index = total - 1;
    buildDots(total);
    render();
    schedule();
  }

  controls.addEventListener('click', function (event) {
    var dot = event.target.closest ? event.target.closest('.nx-dot') : null;
    if (dot) {
      go(Number(dot.dataset.nxTo), true);
      return;
    }
    var arrow = event.target.closest ? event.target.closest('.nx-arrow') : null;
    if (arrow) go(index + Number(arrow.dataset.nxDir), true);
  });

  track.addEventListener('focusin', function (event) {
    var card = event.target.closest ? event.target.closest('article') : null;
    if (!card) return;
    var at = cards().indexOf(card);
    if (at >= 0 && at !== index) {
      index = at;
      render();
      schedule();
    }
  });

  widget.addEventListener('keydown', function (event) {
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      go(index + 1, true);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      go(index - 1, true);
    }
  });

  widget.addEventListener('mouseenter', function () {
    paused = true;
    stop();
  });
  widget.addEventListener('mouseleave', function () {
    paused = false;
    schedule();
  });
  collection.addEventListener('focusin', function () {
    paused = true;
    stop();
  });
  collection.addEventListener('focusout', function (event) {
    if (collection.contains(event.relatedTarget)) return;
    paused = false;
    schedule();
  });

  widget.addEventListener('pointerdown', function (event) {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, dx: 0, active: false };
    stop();
  });

  widget.addEventListener('pointermove', function (event) {
    if (!drag || event.pointerId !== drag.id) return;
    var dx = event.clientX - drag.x;
    var dy = event.clientY - drag.y;
    if (!drag.active) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      if (Math.abs(dx) <= Math.abs(dy)) {
        drag = null;
        return;
      }
      drag.active = true;
      widget.classList.add('is-drag');
      if (widget.setPointerCapture) {
        try { widget.setPointerCapture(event.pointerId); } catch (error) {}
      }
    }
    drag.dx = dx;
    suppressClick = Date.now();
    render(dx);
  });

  function endDrag() {
    if (!drag) return;
    var dx = drag.dx;
    var moved = drag.active;
    drag = null;
    widget.classList.remove('is-drag');
    if (!moved) return;
    suppressClick = Date.now();
    var threshold = Math.max(40, geom.width * SWIPE);
    if (Math.abs(dx) >= threshold) go(index + (dx < 0 ? 1 : -1), true);
    else {
      render();
      schedule();
    }
  }

  widget.addEventListener('pointerup', endDrag);
  widget.addEventListener('pointercancel', endDrag);
  widget.addEventListener('lostpointercapture', endDrag);

  widget.addEventListener('click', function (event) {
    if (suppressClick && Date.now() - suppressClick < 400) {
      event.preventDefault();
      event.stopPropagation();
    }
  }, true);

  function remeasure() {
    render();
    schedule();
  }

  window.addEventListener('resize', remeasure);
  if ('ResizeObserver' in window) {
    try { new ResizeObserver(remeasure).observe(widget); } catch (error) {}
  }

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) { inView = entry.isIntersecting; });
      schedule();
    }, { threshold: 0.2 }).observe(widget);
  }

  document.addEventListener('visibilitychange', schedule);

  if (reduced.addEventListener) reduced.addEventListener('change', schedule);
  else if (reduced.addListener) reduced.addListener(schedule);

  var observer = new MutationObserver(function () {
    if (busy) return;
    if (collect()) index = 0;
    sync();
  });
  observer.observe(widget, { childList: true });

  collect();
  sync();
})();
