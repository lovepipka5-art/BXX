(() => {
  'use strict';

  const byId = id => document.getElementById(id);
  const { tournamentFields, tournamentHref, publicURL, read: readContent } = window.BXArenaContent;
  const NEWS_PAGE = 'Новости арены.dc.html';
  const NEWS = NEWS_PAGE + '#feed';
  const STREAMS = 'Расписание стримов.dc.html';
  const SITE_UPDATES = [{
    id: 'home-bx-hero-2026-12-03',
    title: 'Красно-чёрная главная',
    text: 'Фирменный BX на фоне и красная бегущая строка арены.',
    date: '2026-12-03T00:00:00+03:00',
    href: '#hero'
  }, {
    id: 'home-bx-program-2026-11-18',
    title: 'Расписание на главной',
    text: 'Анонсы турниров, время начала и расписание трансляций.',
    date: '2026-11-18T00:00:00+03:00',
    href: '#schedule'
  }, {
    id: 'home-bx-catalog-2026-11-29',
    title: 'Календарь турниров',
    text: 'Поиск по событиям, фильтры по статусу и отдельная страница каждого турнира.',
    date: '2026-11-29T00:00:00+03:00',
    href: 'Турнирная сетка.dc.html'
  }, {
    id: 'home-bx-title-flap-2026-12-06',
    title: 'Заголовок-табло',
    text: 'Главный экран встречает механическим табло: строка перелистывается по буквам и раз в десять секунд обновляется.',
    date: '2026-12-06T00:00:00+03:00',
    href: '#hero'
  }, {
    id: 'home-bx-notices-2026-12-08',
    title: 'Уведомления и достижения',
    text: 'Карточки-уведомления в стиле sonner и достижения за реальные действия на сайте.',
    date: '2026-12-08T00:00:00+03:00',
    href: 'Bender X Arena.dc.html#news'
  }, {
    id: 'home-bx-mobile-speed-2026-12-06',
    title: 'Быстрее на телефонах',
    text: 'Анимируются только трансформации: прокрутка на телефоне стала плавнее, без тяжёлого размытия.',
    date: '2026-12-06T00:00:00+03:00',
    href: '#news'
  }];

  function make(tag, text, className) {
    const node = document.createElement(tag);
    if (text != null) node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  function icon(name) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    const use = document.createElementNS(ns, 'use');
    svg.setAttribute('class', 'icon');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    use.setAttribute('href', '#i-' + name);
    svg.append(use);
    return svg;
  }

  function setting(key, value) {
    try {
      if (value === undefined) return localStorage.getItem(key);
      localStorage.setItem(key, value);
    } catch {}
  }

  // Find a section without changing the shared menu or login.
  const searchToggle = byId('search-toggle');
  const searchPanel = byId('search-panel');
  const search = byId('section-search');
  const searchResults = byId('search-results');
  const sections = Array.from(document.querySelectorAll('#bx-navigation .nav a'));

  function showSearch(open, restoreFocus = false) {
    if (searchPanel.hidden === !open) return;
    searchPanel.hidden = !open;
    searchToggle.setAttribute('aria-expanded', String(open));
    if (open) search.focus();
    else if (restoreFocus) searchToggle.focus();
  }

  searchToggle.addEventListener('click', () => showSearch(searchPanel.hidden, true));

  search.addEventListener('input', () => {
    const query = search.value.trim().toLocaleLowerCase('ru');
    searchResults.replaceChildren();
    searchResults.hidden = !query;
    if (!query) return;

    const matching = sections.filter(link => link.textContent.toLocaleLowerCase('ru').includes(query));
    for (const item of matching) {
      const link = make('a', item.textContent.trim());
      link.href = item.href;
      searchResults.append(link);
    }
    if (!matching.length) searchResults.append(make('p', 'Раздел не найден.'));
  });
  search.addEventListener('keydown', event => {
    if (searchResults.hidden) return;
    const first = searchResults.querySelector('a');
    if (!first) return;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      first.focus();
    } else if (event.key === 'Enter') {
      event.preventDefault();
      first.click();
    }
  });

  function showPlayer(session) {
    const user = session?.user;
    byId('home-player').hidden = !user;
    byId('account-title').textContent = user?.user_metadata?.display_name
      || user?.user_metadata?.full_name || 'Профиль игрока';
    byId('dock-account-label').textContent = user ? 'Профиль' : 'Войти';
  }
  window.addEventListener('bx:auth', event => showPlayer(event.detail.session));
  showPlayer(window.BXArenaAuth?.session);

  const guide = byId('arena-guide');
  guide.open = setting('bxx-hub-guide-open') !== '0';
  guide.addEventListener('toggle', () => setting('bxx-hub-guide-open', guide.open ? '1' : '0'));

  const program = byId('arena-program');
  const poster = byId('hero');
  const ticker = byId('arena-ticker');
  const reducesMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)');

  function clearParallax() {
    poster.style.removeProperty('--bx-x');
    poster.style.removeProperty('--bx-y');
  }

  function updateMotion() {
    const running = !reducesMotion.matches && !document.hidden;
    program.dataset.motion = running ? 'running' : 'paused';
    if (!running) clearParallax();
  }

  reducesMotion.addEventListener('change', updateMotion);
  finePointer.addEventListener('change', clearParallax);
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => entry.target.toggleAttribute('data-offscreen', !entry.isIntersecting));
    });
    observer.observe(poster);
    observer.observe(ticker);

    const entrance = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        if (!reducesMotion.matches) entry.target.classList.add('revealed');
        entrance.unobserve(entry.target);
      }
    });
    entrance.observe(byId('schedule'));
    entrance.observe(byId('register'));
  }

  poster.addEventListener('pointermove', event => {
    if (!finePointer.matches || event.pointerType !== 'mouse' || program.dataset.motion !== 'running') return;
    const rect = poster.getBoundingClientRect();
    poster.style.setProperty('--bx-x', (24 * ((event.clientX - rect.left) / rect.width - .5)).toFixed(1) + 'px');
    poster.style.setProperty('--bx-y', (18 * ((event.clientY - rect.top) / rect.height - .5)).toFixed(1) + 'px');
  }, { passive: true });
  poster.addEventListener('pointerleave', clearParallax);
  updateMotion();

  const bell = byId('notification-toggle');
  const notifications = byId('notification-panel');
  const notificationTypes = {
    tournament: { icon: 'trophy', label: 'Турнир' },
    news: { icon: 'news', label: 'Новости' },
    update: { icon: 'info', label: 'Обновление сайта' }
  };
  let notificationItems = [...SITE_UPDATES];
  const notificationKey = 'bxx-notifications-read-v1';
  let readIds = new Set();
  try {
    const saved = JSON.parse(setting(notificationKey) || '[]');
    if (Array.isArray(saved)) readIds = new Set(saved.slice(-100));
  } catch {}

  function showNotifications(open, restoreFocus = false) {
    notifications.inert = !open;
    notifications.hidden = !open;
    bell.setAttribute('aria-expanded', String(open));
    if (open) byId('notification-close').focus();
    else if (restoreFocus) bell.focus();
  }

  function markRead(ids) {
    ids.forEach(id => readIds.add(id));
    setting(notificationKey, JSON.stringify([...readIds].slice(-100)));
    renderNotifications();
  }

  function renderNotifications() {
    const list = byId('notification-list');
    const focusedId = list.contains(document.activeElement) ? document.activeElement.dataset.notificationId : '';
    const rows = notificationItems.map(item => {
      const unread = !readIds.has(item.id);
      const type = notificationTypes[item.kind || 'update'];
      const link = make('a', null, 'notification-item');
      link.href = item.href;
      link.dataset.notificationId = item.id;
      link.classList.toggle('unread', unread);

      const symbol = make('span', null, 'notification-symbol');
      symbol.append(icon(type.icon));
      const content = make('span', null, 'notification-copy');
      const meta = datedMeta('notification-meta', type.label, Date.parse(item.date), 'span');
      if (unread) meta.append(make('span', 'Новое', 'notification-new'));
      content.append(meta, make('strong', item.title), make('span', item.text, 'notification-description'));
      link.append(symbol, content);
      link.addEventListener('click', () => {
        markRead([item.id]);
        showNotifications(false, true);
      });
      const row = make('li');
      row.append(link);
      return row;
    });
    list.replaceChildren(...rows);
    if (focusedId) {
      const replacement = rows.find(row => row.firstElementChild.dataset.notificationId === focusedId)?.firstElementChild;
      (replacement || byId('notification-close')).focus({ preventScroll: true });
    }

    const unread = notificationItems.filter(item => !readIds.has(item.id)).length;
    const count = byId('notification-count');
    count.textContent = unread;
    count.hidden = !unread;
    byId('notification-status').textContent = unread ? 'Непрочитанных: ' + unread : 'Все прочитаны';
    byId('notification-read').disabled = !unread;
    bell.setAttribute('aria-label', unread ? 'Уведомления. Непрочитанных: ' + unread : 'Уведомления');
  }
  bell.addEventListener('click', () => showNotifications(notifications.hidden));
  byId('notification-close').addEventListener('click', () => showNotifications(false, true));
  byId('notification-read').addEventListener('click', () => {
    markRead(notificationItems.map(item => item.id));
    byId('notification-close').focus();
  });
  document.addEventListener('click', event => {
    if (!event.target.closest('.search')) showSearch(false);
    if (!event.target.closest('.notifications')) showNotifications(false);
  });
  document.addEventListener('focusin', event => {
    if (!event.target.closest('.search')) showSearch(false);
    if (!event.target.closest('.notifications')) showNotifications(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || event.defaultPrevented || byId('bx-auth-dialog')?.open) return;
    if (!searchPanel.hidden) {
      event.preventDefault();
      showSearch(false, true);
    }
    if (!notifications.hidden) showNotifications(false, true);
  });

  const tournament = byId('next-tournament');
  const timer = byId('countdown');
  const eventDate = byId('tournament-date');
  const timestampFormat = new Intl.DateTimeFormat('ru-RU', {
    day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Moscow'
  });
  const dayFormat = new Intl.DateTimeFormat('ru-RU', {
    day: 'numeric', month: 'short', timeZone: 'Europe/Moscow'
  });
  let nextStart = 0;
  let featuredId = null;

  function tick() {
    const remaining = nextStart - Date.now();
    timer.hidden = remaining <= 0;
    if (timer.hidden) return;

    const seconds = Math.ceil(remaining / 1000);
    const days = Math.floor(seconds / 86400);
    const hours = Math.floor(seconds / 3600) % 24;
    const minutes = Math.floor(seconds / 60) % 60;
    const rest = seconds % 60;
    byId('count-days').textContent = String(days).padStart(2, '0');
    byId('count-hours').textContent = String(hours).padStart(2, '0');
    byId('count-minutes').textContent = String(minutes).padStart(2, '0');
    byId('count-seconds').textContent = String(rest).padStart(2, '0');
    timer.setAttribute('aria-label', 'До старта ' + days + ' дн. ' + hours + ' ч. ' + minutes + ' мин. ' + rest + ' сек.');
  }

  function external(link, url) {
    link.href = url;
    if (/^https?:\/\//i.test(url)) {
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
    } else {
      link.removeAttribute('target');
      link.removeAttribute('rel');
    }
  }

  function showDate(element, value) {
    const timestamp = Date.parse(value);
    element.hidden = !Number.isFinite(timestamp);
    if (element.hidden) {
      element.removeAttribute('datetime');
      element.textContent = '';
    } else {
      element.dateTime = value;
      element.textContent = timestampFormat.format(timestamp) + ' МСК';
    }
    return timestamp;
  }

  function showTournament(event, failed) {
    const live = event?.status === 'live';
    const description = typeof event?.description === 'string' ? event.description.trim() : '';
    const details = byId('tournament-details');
    if (event?.id !== featuredId) details.open = false;
    featuredId = event?.id;

    tournament.dataset.eventState = live ? 'live' : event ? 'upcoming' : failed ? 'error' : 'empty';
    byId('tournament-state').textContent = live ? 'Турнир идёт' : event ? 'Ближайший турнир' : 'Афиша турниров';
    byId('tournament-title').textContent = event?.title || 'Календарь турниров';
    const note = byId('tournament-note');
    note.hidden = !!event;
    note.textContent = 'Следующая дата ещё не объявлена.';
    byId('tournament-description').textContent = description;
    details.hidden = !description;
    const start = showDate(eventDate, event?.starts_at);

    const action = byId('tournament-action');
    external(action, tournamentHref(event?.id));
    action.querySelector('span').textContent = event ? 'Открыть турнир' : 'Открыть каталог';
    const bracket = byId('official-bracket');
    const bracketURL = publicURL(event?.bracket_url);
    bracket.hidden = !bracketURL;
    if (bracketURL) external(bracket, bracketURL);
    else bracket.removeAttribute('href');
    nextStart = !live && Number.isFinite(start) ? start : 0;
    tick();
  }

  function showStream(stream, failed) {
    const live = stream?.status === 'live';
    byId('next-stream').dataset.eventState = live ? 'live' : stream ? 'upcoming' : failed ? 'error' : 'empty';
    byId('stream-state').textContent = live ? 'В эфире' : stream ? 'Ближайший эфир' : 'Трансляции BX';
    byId('stream-state').hidden = !stream;
    byId('stream-title').hidden = !stream;
    byId('stream-title').textContent = stream?.title || '';
    // Заглушку «ждём новый анонс» не показываем: без эфира строки нет вовсе.
    const note = byId('stream-note');
    const platform = typeof stream?.platform === 'string' ? stream.platform.trim() : '';
    note.hidden = !platform;
    note.textContent = platform;
    showDate(byId('stream-date'), stream?.starts_at);

    const action = byId('stream-action');
    const url = live ? publicURL(stream.stream_url) : '';
    const strip = byId('live-strip');
    strip.hidden = !live || failed;
    if (!strip.hidden) {
      byId('live-title').textContent = stream.title;
      const detail = byId('live-detail');
      detail.textContent = stream.description?.trim() || platform;
      detail.hidden = !detail.textContent;
      const watch = byId('live-action');
      external(watch, url || STREAMS);
      watch.textContent = url ? 'Смотреть эфир' : 'К расписанию';
    }
    external(action, url || STREAMS);
    action.setAttribute('aria-label', url ? 'Эфиры арены. Смотреть «' + stream.title + '»' : 'Эфиры арены. Расписание трансляций');
  }

  const extraStreams = byId('extra-streams');
  let renderedStreams = '';

  function renderStreamSchedule(streams, featured) {
    const upcoming = streams.filter(stream => stream !== featured).slice(0, 5);
    const fingerprint = JSON.stringify(upcoming);
    if (renderedStreams === fingerprint) return;

    const focusedId = extraStreams.contains(document.activeElement) ? document.activeElement.dataset.streamId : '';
    const cards = upcoming.map(stream => {
      const card = make('a', null, 'classic-stream-card');
      card.dataset.streamId = stream.id;
      external(card, stream.status === 'live' ? publicURL(stream.stream_url, STREAMS) : STREAMS);
      const time = make('time');
      showDate(time, stream.starts_at);
      const body = make('div');
      if (stream.status === 'live') body.append(make('span', 'В эфире', 'lineup-live'));
      body.append(time, make('h4', stream.title));
      if (stream.platform) body.append(make('p', stream.platform));
      card.append(body, icon('arrow'));
      return card;
    });
    extraStreams.replaceChildren(...cards);
    byId('broadcast-lineup').hidden = !cards.length;
    if (focusedId) (cards.find(card => card.dataset.streamId === focusedId) || byId('stream-action')).focus();
    renderedStreams = fingerprint;
  }

  const widget = byId('home-news');
  let renderedNews = '';

  function newsHref(post) {
    const id = String(post.id ?? '');
    return /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)
      ? NEWS_PAGE + '?post=' + encodeURIComponent(id) + '#feed'
      : NEWS;
  }

  function datedMeta(className, label, date, tag = 'div') {
    const meta = make(tag, null, className);
    meta.append(make('b', label));
    if (Number.isFinite(date)) {
      const time = make('time', dayFormat.format(date));
      time.dateTime = new Date(date).toISOString();
      meta.append(time);
    }
    return meta;
  }

  const newsCovers = ['uploads/bx-news-portrait.webp', 'uploads/bx-broadcast.webp', 'uploads/bx-fightstick.webp'];

  // The article is the fixed snap target. Only its linked contents move in depth.
  let depthFrame = 0;
  function updateNewsDepth() {
    depthFrame = 0;
    const cards = Array.from(widget.children);
    if (reducesMotion.matches || widget.clientWidth >= widget.scrollWidth || cards.length < 2) {
      cards.forEach(card => card.style.removeProperty('--news-depth'));
      return;
    }
    const rail = widget.getBoundingClientRect();
    const center = rail.left + widget.clientWidth / 2;
    const distances = cards.map(card => {
      const rect = card.getBoundingClientRect();
      return Math.min(1, Math.abs(rect.left + rect.width / 2 - center) / rect.width);
    });
    cards.forEach((card, index) => {
      const distance = distances[index];
      const eased = distance * distance * (3 - 2 * distance);
      card.style.setProperty('--news-depth', (-120 * eased).toFixed(2) + 'px');
    });
  }
  function scheduleNewsDepth() {
    if (!depthFrame) depthFrame = requestAnimationFrame(updateNewsDepth);
  }
  widget.addEventListener('scroll', scheduleNewsDepth, { passive: true });
  window.addEventListener('resize', scheduleNewsDepth);
  reducesMotion.addEventListener('change', scheduleNewsDepth);

  function newsTile(item, index) {
    const article = make('article');
    const link = make('a', null, 'news-tile');
    link.href = item.href;
    link.dataset.newsId = item.id;

    const poster = make('div', null, 'news-poster');
    const cover = make('img', null, 'news-cover');
    cover.alt = '';
    cover.loading = 'lazy';
    cover.decoding = 'async';
    const fallback = newsCovers[index % newsCovers.length];
    if (item.cover) {
      cover.addEventListener('error', () => { cover.src = fallback; }, { once: true });
    }
    cover.src = item.cover || fallback;

    const copy = make('div', null, 'news-copy');
    copy.append(datedMeta('news-meta', item.category, Date.parse(item.date)), make('h3', item.title));
    const arrow = make('span', null, 'cover-arrow');
    arrow.setAttribute('aria-hidden', 'true');
    arrow.append(icon('arrow'));
    poster.append(cover, copy, arrow);
    link.append(poster);
    if (item.excerpt) link.append(make('p', item.excerpt, 'news-excerpt'));
    article.append(link);
    return article;
  }

  function renderNews(posts, failed) {
    const items = posts.length ? posts.slice(0, 6).map(post => ({
      id: 'news-' + post.id,
      category: post.category || 'Новости',
      title: post.title,
      excerpt: post.excerpt,
      date: post.published_at,
      href: newsHref(post),
      cover: publicURL(post.cover_image_url)
    })) : SITE_UPDATES.map(update => ({
      ...update, category: 'Обновление сайта', excerpt: update.text
    }));

    const fingerprint = JSON.stringify(items);
    if (renderedNews === fingerprint) return;
    const focusedId = widget.contains(document.activeElement) ? document.activeElement.dataset.newsId : '';
    widget.replaceChildren(...items.map(newsTile));
    scheduleNewsDepth();
    if (focusedId) {
      const links = [...widget.querySelectorAll('[data-news-id]')];
      const nextFocus = links.find(link => link.dataset.newsId === focusedId) || links[0];
      nextFocus?.focus({ preventScroll: true });
    }
    renderedNews = fingerprint;
  }

  const feed = byId('home-activity');
  const more = byId('feed-more');
  const retry = byId('feed-retry');
  const filters = [...document.querySelectorAll('[data-feed-filter]')];
  const emptyCopy = {
    all: 'Анонсов и результатов пока нет.',
    tournaments: 'Новых анонсов пока нет.',
    results: 'Опубликованных результатов пока нет.'
  };
  let chosenFilter = filters.find(button => button.getAttribute('aria-pressed') === 'true').dataset.feedFilter;
  let limit = 5;
  let rows = [];
  let failureKinds = [];
  let rendered = '';
  let loaded = false;
  let loading = false;
  const sources = [[], [], [], []];

  function postElement(row) {
    const post = make('article', null, 'hub-post');
    const link = make('a', null, 'hub-post-link');
    external(link, row.href);
    link.dataset.postId = row.key;

    const mark = make('span', null, 'hub-post-mark ' + row.kind);
    mark.setAttribute('aria-hidden', 'true');
    mark.append(icon(row.icon));
    const body = make('div');
    body.append(datedMeta('hub-post-meta', row.label, row.date), make('h3', row.title));
    link.append(mark, body, icon('arrow'));
    post.append(link);
    return post;
  }

  function renderFeed() {
    const visible = rows.filter(row => chosenFilter === 'all' || row.kind === chosenFilter);
    const current = visible.slice(0, limit);
    const failed = chosenFilter === 'all' ? failureKinds.length > 0 : failureKinds.includes(chosenFilter);
    const status = byId('feed-status');
    status.textContent = '';
    if (!loaded) return;

    const fingerprint = JSON.stringify([chosenFilter, failed, current]);
    if (fingerprint !== rendered) {
      const focusedId = feed.contains(document.activeElement) ? document.activeElement.dataset.postId : null;
      if (current.length) {
        feed.replaceChildren(...current.map(postElement));
      } else {
        const empty = make('p', null, 'hub-empty');
        empty.append(icon('info'), make('span', emptyCopy[chosenFilter]));
        feed.replaceChildren(empty);
      }
      if (focusedId) {
        const replacement = [...feed.querySelectorAll('[data-post-id]')].find(link => link.dataset.postId === focusedId);
        (replacement || filters.find(button => button.dataset.feedFilter === chosenFilter))?.focus();
      }
      rendered = fingerprint;
    }
    more.hidden = visible.length <= limit;
  }

  filters.forEach(button => {
    button.addEventListener('click', () => {
      chosenFilter = button.dataset.feedFilter;
      filters.forEach(filter => filter.setAttribute('aria-pressed', String(filter === button)));
      limit = 5;
      renderFeed();
    });
  });
  more.addEventListener('click', () => {
    const oldLimit = limit;
    limit += 5;
    renderFeed();
    feed.children[oldLimit]?.querySelector('a')?.focus();
  });

  function buildRows(active, finished) {
    const events = active.map(event => ({
      key: 'event-' + event.id,
      kind: 'tournaments',
      icon: 'trophy',
      date: Date.parse(event.starts_at),
      label: event.status === 'live' ? 'Идёт сейчас' : 'Скоро',
      title: event.title,
      href: tournamentHref(event.id)
    }));
    const results = finished.map(event => ({
      key: 'result-' + event.id,
      kind: 'results',
      icon: 'grid',
      date: Date.parse(event.ends_at || event.starts_at),
      label: 'Завершён',
      title: event.title,
      href: tournamentHref(event.id)
    }));
    const recent = results.sort((a, b) => (b.date || 0) - (a.date || 0));
    return [...events.filter(row => row.label === 'Идёт сейчас'), ...recent, ...events.filter(row => row.label === 'Скоро')];
  }

  async function read(table, params) {
    const data = await readContent(table, params);
    return data.filter(row => typeof row.title === 'string' && row.title.trim());
  }

  async function load() {
    if (loading) return;
    loading = true;
    retry.disabled = true;
    feed.setAttribute('aria-busy', 'true');
    widget.setAttribute('aria-busy', 'true');
    const now = new Date().toISOString();
    try {
      const requests = await Promise.allSettled([
        read('tournaments', {
          select: tournamentFields, is_published: 'eq.true',
          or: '(status.eq.live,and(status.eq.upcoming,starts_at.gt.' + now + '))', order: 'starts_at.asc', limit: '20'
        }),
        read('news_posts', {
          select: 'id,title,category,excerpt,cover_image_url,published_at',
          is_published: 'eq.true', order: 'published_at.desc.nullslast', limit: '20'
        }),
        read('tournaments', {
          select: tournamentFields, is_published: 'eq.true', status: 'eq.completed', order: 'ends_at.desc.nullslast', limit: '20'
        }),
        read('stream_events', {
          select: 'id,title,description,platform,stream_url,starts_at,status', is_published: 'eq.true',
          or: '(status.eq.live,and(status.eq.scheduled,starts_at.gt.' + now + '))',
          order: 'starts_at.asc.nullslast', limit: '20'
        })
      ]);

      const kinds = ['tournaments', '', 'results'];
      failureKinds = [];
      requests.forEach((result, index) => {
        if (result.status === 'fulfilled') sources[index] = result.value;
        else if (kinds[index]) failureKinds.push(kinds[index]);
      });

      const [events, news, completed, streams] = sources;
      const currentTime = Date.now();
      const active = events.filter(event => event.status === 'live'
        ? !event.ends_at || Date.parse(event.ends_at) > currentTime
        : event.status === 'upcoming' && Date.parse(event.starts_at) > currentTime);
      const featured = active.find(event => event.status === 'live') || active[0];
      showTournament(featured, failureKinds.includes('tournaments'));
      const stream = streams.find(item => item.status === 'live' && publicURL(item.stream_url))
        || streams.find(item => item.status === 'live')
        || streams.find(item => item.status === 'scheduled' && Date.parse(item.starts_at) > currentTime);
      showStream(stream, requests[3].status === 'rejected');
      renderStreamSchedule(streams, stream);
      renderNews(news, requests[1].status === 'rejected');
      rows = buildRows(active, completed);
      loaded = true;
      renderFeed();
      retry.hidden = !failureKinds.length;

      const nextItems = news.map(post => ({
        id: 'news-' + post.id + '-' + post.published_at,
        kind: 'news', date: post.published_at,
        title: post.title, text: post.excerpt || 'Новая публикация арены', href: newsHref(post)
      }));
      if (featured) nextItems.unshift({
        id: 'tournament-' + featured.id + '-' + featured.starts_at + '-' + featured.status,
        kind: 'tournament',
        title: featured.title, text: featured.status === 'live' ? 'Турнир идёт' : 'Опубликован анонс турнира',
        href: tournamentHref(featured.id)
      });
      nextItems.push(...SITE_UPDATES);
      if (JSON.stringify(nextItems) !== JSON.stringify(notificationItems)) {
        notificationItems = nextItems;
        renderNotifications();
      }
    } finally {
      loading = false;
      retry.disabled = false;
      feed.setAttribute('aria-busy', 'false');
      widget.setAttribute('aria-busy', 'false');
    }
  }

  retry.addEventListener('click', load);
  document.addEventListener('visibilitychange', () => {
    updateMotion();
    if (!document.hidden) {
      tick();
      load();
    }
  });
  setInterval(() => { if (!document.hidden && nextStart) tick(); }, 1000);
  setInterval(() => { if (!document.hidden) load(); }, 300000);
  renderNotifications();
  load();
})();
