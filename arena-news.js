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
  var slots = [];
  var placed = false;
  var geom = { gap: 0, width: 0, view: 0 };
  var gesture = null;
  var suppressClick = 0;

  function cards() {
    return Array.prototype.slice.call(track.children);
  }

  // Возвращает true, если ленту перерисовали целиком (новые данные с сервера).
  function collect() {
    busy = true;
    var detached = track.parentNode !== widget;
    var replaced = detached && track.children.length > 0;
    if (replaced) slots = [];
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
    var list = track.children;
    var first = list[0];
    if (!first) return { gap: 0, width: 0, view: widget.clientWidth };
    var width = first.offsetWidth;
    // Промежуток берём из раскладки: у #home-news он «normal», а у трека
    // приходит из переменной, которую не каждый браузер отдаёт в columnGap.
    var gap = 0;
    if (list.length > 1) {
      gap = list[1].offsetLeft - first.offsetLeft - width;
      if (!isFinite(gap) || gap < 0) gap = 0;
    }
    return { gap: gap, width: width, view: widget.clientWidth };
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

    var total = list.length;
    var half = Math.floor(total / 2);
    var step = geom.width + geom.gap;
    var centre = geom.view / 2 - geom.width / 2;
    var jumps = [];

    // Заворот по кругу: лента бесконечная, карточки переставляются за краем
    // экрана мгновенно — как в Jolly, без клонов и без «появления».
    // Сдвиг пальца тоже едет через карточки, а не через трек: один общий переход.
    var drag = shift || 0;
    // Первая раскладка после загрузки данных: ставим карточки на места
    // без перехода, иначе они «наезжают» друг на друга, пока едут из потока.
    var fresh = !slots.length;

    for (var i = 0; i < total; i += 1) {
      var slot = ((i - index + total + half) % total) - half;
      var card = list[i];
      var mark = String(Math.min(4, Math.abs(slot)));
      if (card.getAttribute('data-nx-d') !== mark) card.setAttribute('data-nx-d', mark);
      card.style.setProperty('--nx-dx', (centre + (slot - i) * step + drag).toFixed(1) + 'px');
      // Карточка ушла на другую сторону кольца: переставляем без перехода,
      // иначе она проедет через весь экран.
      if (fresh || (slots[i] !== undefined && Math.abs(slot - slots[i]) > 1)) {
        card.classList.add('nx-jump');
        jumps.push(card);
      }
      slots[i] = slot;
    }

    if (jumps.length) {
      // Пересчёт уже применён, разрешаем переход на следующем кадре.
      window.requestAnimationFrame(function () {
        for (var k = 0; k < jumps.length; k += 1) jumps[k].classList.remove('nx-jump');
      });
    }

    var all = dots.children;
    for (var j = 0; j < all.length; j += 1) {
      var current = j === index ? 'true' : 'false';
      if (all[j].getAttribute('aria-current') !== current) {
        all[j].setAttribute('aria-current', current);
        all[j].tabIndex = j === index ? 0 : -1;
      }
    }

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
      index = (index + 1) % cards().length;
      render();
      schedule();
    }, AUTOPLAY);
  }

  function go(target, announce) {
    var total = cards().length;
    if (!total) return;
    index = ((target % total) + total) % total;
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
    if (!placed) {
      placed = true;
      widget.classList.remove('bx-news-armed');
    }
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

  // Жест: touch-события для пальца, указатель для мыши и пера.
  // Тянем с любой точки карточки, на отпускании — перелистывание по броску.
  function beginGesture(x, y, type) {
    gesture = { x: x, y: y, dx: 0, dy: 0, type: type, active: false, bias: false, time: 0 };
    stop();
  }

  function moveGesture(x, y) {
    if (!gesture || gesture.bias) return false;
    var dx = x - gesture.x;
    var dy = y - gesture.y;
    if (!gesture.active) {
      if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return false;
      // Даём фору горизонтали: иначе вертикальная прокрутка страницы «съедает» жест.
      if (Math.abs(dx) <= Math.abs(dy) * 1.15) {
        gesture.bias = true;
        return false;
      }
      gesture.active = true;
      gesture.time = Date.now();
      widget.classList.add('is-drag');
    }
    gesture.dx = dx;
    suppressClick = Date.now();
    render(dx);
    return true;
  }

  function finishGesture() {
    if (!gesture) return;
    var dx = gesture.dx;
    var moved = gesture.active;
    var quick = gesture.time ? Date.now() - gesture.time < 320 : false;
    gesture = null;
    widget.classList.remove('is-drag');
    if (moved) {
      suppressClick = Date.now();
      var threshold = Math.max(34, geom.width * SWIPE);
      if (Math.abs(dx) >= threshold || (quick && Math.abs(dx) >= 44)) {
        go(index + (dx < 0 ? 1 : -1), true);
        return;
      }
      render();
    }
    schedule();
  }

  widget.addEventListener('touchstart', function (event) {
    if (event.touches.length !== 1) {
      gesture = null;
      return;
    }
    beginGesture(event.touches[0].clientX, event.touches[0].clientY, 'touch');
  }, { passive: true });

  widget.addEventListener('touchmove', function (event) {
    if (!gesture || gesture.type !== 'touch' || event.touches.length !== 1) return;
    var touch = event.touches[0];
    // preventDefault только когда жест уже наш, чтобы не ломать прокрутку страницы.
    if (moveGesture(touch.clientX, touch.clientY) && event.cancelable) event.preventDefault();
  }, { passive: false });

  widget.addEventListener('touchend', function () {
    if (gesture && gesture.type === 'touch') finishGesture();
  }, { passive: true });

  widget.addEventListener('touchcancel', function () {
    if (gesture && gesture.type === 'touch') finishGesture();
  });

  // Если touch-события почему-то не пришли, жест подхватят указатели.
  widget.addEventListener('pointerdown', function (event) {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    beginGesture(event.clientX, event.clientY, 'pointer');
  });

  window.addEventListener('pointermove', function (event) {
    if (!gesture || gesture.type !== 'pointer') return;
    if (moveGesture(event.clientX, event.clientY) && event.cancelable) event.preventDefault();
  }, { passive: false });

  window.addEventListener('pointerup', function () {
    if (gesture && gesture.type === 'pointer') finishGesture();
  });

  window.addEventListener('pointercancel', function () {
    if (gesture && gesture.type === 'pointer') finishGesture();
  });

  // Горизонтальный жест трекпада (два пальца) — это wheel, не указатель.
  var wheelLock = 0;
  widget.addEventListener('wheel', function (event) {
    if (!event.deltaX || Math.abs(event.deltaX) <= Math.abs(event.deltaY) * 1.2) return;
    event.preventDefault();
    var now = Date.now();
    if (now < wheelLock) return;
    wheelLock = now + 380;
    go(index + (event.deltaX > 0 ? 1 : -1), false);
  }, { passive: false });

  // Мышиный drag картинки или ссылки отменял бы указатель — гасим его.
  widget.addEventListener('dragstart', function (event) { event.preventDefault(); });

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

  // До первой раскладки блок скрыт: иначе на мгновение видна сырая лента,
  // где карточки лежат друг на друге.
  widget.classList.add('bx-news-armed');
  collect();
  sync();
})();
