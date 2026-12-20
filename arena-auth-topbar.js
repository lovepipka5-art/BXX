/* BX ARENA — поиск по разделам и уведомления в шапке страниц входа/регистрации.
   Повторяет поведение главной: те же id, тот же список обновлений
   (arena-notifications.js) и тот же ключ «прочитано», поэтому счётчик
   на регистрации и на главной совпадает. */
(() => {
  'use strict';

  const byId = id => document.getElementById(id);
  const make = (tag, text, className) => {
    const node = document.createElement(tag);
    if (text != null) node.textContent = text;
    if (className) node.className = className;
    return node;
  };

  const ICONS = {
    search: 'M11 11a6 6 0 1 0 0-12 6 6 0 0 0 0 12m4.5-2.5L21 21',
    trophy: 'M8 3h8v6a4 4 0 0 1-8 0zM8 5H4v3a4 4 0 0 0 4 4m8-7h4v3a4 4 0 0 1-4 4m-4 1v7m-5 1h10',
    news: 'M4 3h13v18H4zM20 7v14H7M8 8h6M8 12h6M8 16h4',
    info: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18m0 8v6m0-10v1'
  };

  function icon(name) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    const path = document.createElementNS(ns, 'path');
    svg.setAttribute('class', 'icon');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    path.setAttribute('d', ICONS[name] || ICONS.info);
    svg.append(path);
    return svg;
  }

  const searchToggle = byId('search-toggle');
  const searchPanel = byId('search-panel');
  const searchField = byId('section-search');
  const searchResults = byId('search-results');
  const bell = byId('notification-toggle');
  const notifications = byId('notification-panel');
  if (!searchToggle || !bell) return;

  /* ── поиск по разделам ─────────────────────────────────────────── */
  const seen = new Set();
  const sections = [];
  document.querySelectorAll('.bx-auth-topbar .home-navigation a, #bx-navigation .nav a, #bx-navigation a[data-section]').forEach(link => {
    const key = link.href + '|' + link.textContent.trim();
    if (!link.href || seen.has(key)) return;
    seen.add(key);
    sections.push({ name: link.textContent.trim(), href: link.href });
  });

  function showSearch(open, restoreFocus = false) {
    searchPanel.hidden = !open;
    searchToggle.setAttribute('aria-expanded', String(open));
    if (open) searchField.focus();
    else if (restoreFocus) searchToggle.focus();
  }

  searchToggle.addEventListener('click', () => showSearch(searchPanel.hidden, true));

  searchField.addEventListener('input', () => {
    const query = searchField.value.trim().toLocaleLowerCase('ru');
    searchResults.replaceChildren();
    searchResults.hidden = !query;
    if (!query) return;
    const matches = sections.filter(item => item.name.toLocaleLowerCase('ru').includes(query));
    matches.forEach(item => {
      const link = make('a', item.name);
      link.href = item.href;
      searchResults.append(link);
    });
    if (!matches.length) searchResults.append(make('p', 'Раздел не найден.'));
  });

  searchField.addEventListener('keydown', event => {
    const first = searchResults.querySelector('a');
    if (event.key === 'ArrowDown' && first) {
      event.preventDefault();
      first.focus();
    } else if (event.key === 'Enter' && first) {
      event.preventDefault();
      first.click();
    }
  });

  /* ── уведомления ───────────────────────────────────────────────── */
  const TYPES = {
    tournament: { icon: 'trophy', label: 'Турнир' },
    news: { icon: 'news', label: 'Новости' },
    update: { icon: 'info', label: 'Обновление сайта' }
  };
  const items = Array.isArray(window.BX_NOTIFICATIONS) ? [...window.BX_NOTIFICATIONS] : [];
  const storedKey = 'bxx-notifications-read-v1';
  let readIds = new Set();
  try {
    const saved = JSON.parse(localStorage.getItem(storedKey) || '[]');
    if (Array.isArray(saved)) readIds = new Set(saved.slice(-100));
  } catch {}

  const dateFormat = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'short', timeZone: 'Europe/Moscow' });

  function showNotifications(open, restoreFocus = false) {
    notifications.hidden = !open;
    notifications.inert = !open;
    bell.setAttribute('aria-expanded', String(open));
    if (open) byId('notification-close').focus();
    else if (restoreFocus) bell.focus();
  }

  function saveRead() {
    try {
      localStorage.setItem(storedKey, JSON.stringify([...readIds].slice(-100)));
    } catch {}
  }

  function renderNotifications() {
    if (!bankOfItems()) return;
    const list = byId('notification-list');
    const rows = items.map(item => {
      const unread = !readIds.has(item.id);
      const type = TYPES[item.kind || 'update'];
      const link = make('a', null, 'notify-item');
      link.href = item.href;
      link.dataset.notificationId = item.id;
      link.classList.toggle('unread', unread);

      const symbol = make('span', null, 'notify-symbol');
      symbol.append(icon(type.icon));

      const copy = make('span', null, 'notify-copy');
      const meta = make('span', null, 'notify-meta');
      meta.append(make('span', type.label));
      const stamp = Date.parse(item.date);
      if (!Number.isNaN(stamp)) meta.append(make('span', dateFormat.format(new Date(stamp))));
      if (unread) meta.append(make('span', 'Новое', 'notify-new'));

      copy.append(meta, make('strong', item.title), make('span', item.text, 'notify-text'));
      link.append(symbol, copy);

      link.addEventListener('click', () => {
        readIds.add(item.id);
        saveRead();
        renderNotifications();
        showNotifications(false);
      });

      const row = make('li');
      row.append(link);
      return row;
    });
    list.replaceChildren(...rows);

    const unread = items.filter(item => !readIds.has(item.id)).length;
    const count = byId('notification-count');
    count.textContent = unread;
    count.hidden = !unread;
    byId('notification-status').textContent = unread ? 'Непрочитанных: ' + unread : 'Все прочитаны';
    byId('notification-read').disabled = !unread;
    bell.setAttribute('aria-label', unread ? 'Уведомления. Непрочитанных: ' + unread : 'Уведомления');
  }

  function bankOfItems() {
    return items.length > 0;
  }

  bell.addEventListener('click', () => showNotifications(notifications.hidden));
  byId('notification-close').addEventListener('click', () => showNotifications(false, true));
  byId('notification-read').addEventListener('click', () => {
    items.forEach(item => readIds.add(item.id));
    saveRead();
    renderNotifications();
    byId('notification-close').focus();
  });

  if (!bankOfItems()) {
    bell.hidden = true;
  } else {
    renderNotifications();
  }

  document.addEventListener('click', event => {
    if (!event.target.closest('.bx-search')) showSearch(false);
    if (!event.target.closest('.bx-notify')) showNotifications(false);
  });
  document.addEventListener('focusin', event => {
    if (!event.target.closest('.bx-search')) showSearch(false);
    if (!event.target.closest('.bx-notify')) showNotifications(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || event.defaultPrevented) return;
    if (!searchPanel.hidden) {
      event.preventDefault();
      showSearch(false, true);
    }
    if (!notifications.hidden) {
      event.preventDefault();
      showNotifications(false, true);
    }
  });
})();
