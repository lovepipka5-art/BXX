(() => {
  'use strict';

  const { tournamentFields, tournamentId, tournamentHref, publicURL, read } = window.BXArenaContent;
  const byId = id => document.getElementById(id);
  const labels = {
    live: 'Идёт сейчас',
    upcoming: 'Ближайшие',
    completed: 'Завершённые',
    cancelled: 'Отменённые'
  };
  const badgeLabels = {
    live: 'Идёт сейчас',
    upcoming: 'Предстоит',
    completed: 'Завершён',
    cancelled: 'Отменён'
  };
  const priority = Object.keys(labels);
  const moscow = { timeZone: 'Europe/Moscow' };
  const day = new Intl.DateTimeFormat('ru-RU', { ...moscow, day: '2-digit' });
  const month = new Intl.DateTimeFormat('ru-RU', { ...moscow, month: 'long' });
  const date = new Intl.DateTimeFormat('ru-RU', { ...moscow, day: 'numeric', month: 'long', year: 'numeric' });
  const year = new Intl.DateTimeFormat('ru-RU', { ...moscow, year: 'numeric' });
  const time = new Intl.DateTimeFormat('ru-RU', { ...moscow, hour: '2-digit', minute: '2-digit' });
  const params = new URLSearchParams(location.search);

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  function link(text, href, primary = false, external = false) {
    const node = element('a', primary ? 'arena-reset arena-tournament-primary' : 'arena-reset', text);
    node.href = href;
    if (external) {
      node.target = '_blank';
      node.rel = 'noopener noreferrer';
    }
    return node;
  }

  function button(text, callback) {
    const node = element('button', 'arena-reset', text);
    node.type = 'button';
    node.addEventListener('click', callback);
    return node;
  }

  function status(event) {
    return Object.hasOwn(badgeLabels, event.status) ? badgeLabels[event.status] : 'Статус уточняется';
  }

  function description(event) {
    return typeof event.description === 'string' ? event.description.trim() : '';
  }

  function title(event) {
    return typeof event.title === 'string' && event.title.trim() ? event.title : 'Турнир арены';
  }

  function formatDate(value) {
    const parsed = Date.parse(value);
    return Number.isFinite(parsed) ? date.format(parsed) + ' · ' + time.format(parsed) + ' МСК' : 'Дата уточняется';
  }

  function compareEvents(a, b) {
    const rank = event => Object.hasOwn(labels, event.status) ? priority.indexOf(event.status) : priority.length;
    const first = Date.parse(a.starts_at);
    const second = Date.parse(b.starts_at);
    return rank(a) - rank(b)
      || Number.isNaN(first) - Number.isNaN(second)
      || (a.status === 'completed' ? second - first : first - second)
      || title(a).localeCompare(title(b), 'ru');
  }

  function feedback(container, heading, message, action) {
    const card = element('div', 'arena-empty');
    card.append(element('h2', '', heading), element('p', '', message));
    if (action) card.append(action);
    container.replaceChildren(card);
    container.hidden = false;
  }

  function filterButton(key, label, callback) {
    const node = element('button', 'arena-filter', label);
    node.type = 'button';
    node.dataset.filter = key;
    node.setAttribute('aria-controls', 'tournament-results');
    node.addEventListener('click', () => callback(key));
    return node;
  }

  function tournamentCard(event, featured) {
    const card = element('article', 'arena-tournament-card');
    card.dataset.status = event.status || '';
    card.dataset.featured = String(featured);
    const top = element('div', 'arena-tournament-top');
    top.append(element('span', '', event.game || 'Игра уточняется'), element('b', '', status(event)));
    const dateband = element('div', 'arena-event-dateband');
    const start = Date.parse(event.starts_at);
    const hasDate = Number.isFinite(start);
    const calendar = element(hasDate ? 'time' : 'div', 'bx-card-date');
    if (hasDate) calendar.dateTime = event.starts_at;
    calendar.append(
      element('strong', '', hasDate ? day.format(start) : '—'),
      element('span', '', hasDate ? month.format(start) : 'Дата уточняется')
    );
    const clock = element('p');
    if (hasDate) clock.append(element('b', '', time.format(start)), element('span', '', 'МСК · ' + year.format(start)));
    dateband.append(calendar, clock);

    const copy = element('div', 'arena-tournament-copy');
    copy.append(element('h3', '', title(event)));
    if (description(event)) copy.append(element('p', 'arena-tournament-description bx-card-summary', description(event)));

    const actions = element('div', 'arena-tournament-actions');
    const open = link('Открыть турнир', tournamentHref(event.id), featured);
    open.setAttribute('aria-label', 'Открыть турнир «' + title(event) + '»');
    actions.append(open);
    card.append(top, dateband, copy, actions);
    return card;
  }

  function catalog() {
    const list = byId('tournament-results');
    const message = byId('catalog-status');
    const controls = byId('catalog-controls');
    const filters = byId('tournament-filters');
    const problem = byId('catalog-feedback');
    const search = byId('tournament-search');
    const refresh = byId('tournament-reload');
    let rows = [];
    let selection = 'all';
    let busy = false;

    function render() {
      const query = search.value.trim().toLocaleLowerCase('ru');
      const filtered = rows.filter(row => (selection === 'all' || row.status === selection)
        && [row.title, row.game, row.description].some(value => String(value || '').toLocaleLowerCase('ru').includes(query)));
      for (const control of filters.children) {
        const key = control.dataset.filter;
        const count = key === 'all' ? rows.length : rows.filter(row => row.status === key).length;
        control.textContent = (key === 'all' ? 'Все' : labels[key]) + ' · ' + count;
        control.setAttribute('aria-pressed', String(key === selection));
      }
      list.replaceChildren(...filtered.map((row, index) => tournamentCard(row,
        index === 0 && ['live', 'upcoming'].includes(row.status))));
      message.textContent = 'Найдено турниров: ' + filtered.length;
      problem.hidden = filtered.length > 0;
      if (!filtered.length) {
        feedback(problem, 'Турниры не найдены', 'Попробуй другой запрос или сбрось фильтры.',
          button('Сбросить фильтры', () => {
            search.value = '';
            choose('all');
            search.focus();
          }));
      }
    }

    function choose(key) {
      selection = key;
      render();
    }

    async function load() {
      if (busy) return;
      busy = true;
      refresh.disabled = true;
      controls.hidden = true;
      list.replaceChildren();
      list.setAttribute('aria-busy', 'true');
      problem.hidden = true;
      message.textContent = 'Загружаем турниры…';
      try {
        rows = (await read('tournaments', {
          select: tournamentFields,
          is_published: 'eq.true',
          order: 'starts_at.asc.nullslast',
          limit: '1000'
        })).filter(row => tournamentId(row.id)).sort(compareEvents);
        if (!rows.length) {
          message.textContent = 'Календарь обновлён';
          feedback(problem, 'Анонсов пока нет', 'Здесь появятся турниры после публикации. За анонсами можно следить в Discord.',
            link('Сообщество арены', 'https://discord.com/invite/qqctMjCTeg', false, true));
          return;
        }
        controls.hidden = false;
        render();
      } catch {
        message.textContent = 'Календарь недоступен';
        feedback(problem, 'Не удалось загрузить турниры', 'Попробуй обновить календарь или проверь анонсы в Discord.',
          link('Сообщество арены', 'https://discord.com/invite/qqctMjCTeg', false, true));
      } finally {
        busy = false;
        refresh.disabled = false;
        list.setAttribute('aria-busy', 'false');
      }
    }

    filters.append(...['all', ...priority].map(key => filterButton(key, '', choose)));
    const viewButtons = [...controls.querySelectorAll('button[data-view]')];
    for (const control of viewButtons) {
      control.addEventListener('click', () => {
        list.dataset.view = control.dataset.view;
        viewButtons.forEach(node => node.setAttribute('aria-pressed', String(node === control)));
      });
    }
    search.addEventListener('input', render);
    refresh.addEventListener('click', load);
    refresh.hidden = false;
    load();
  }

  function downloadCalendar(event, start, end) {
    const format = value => new Date(value).toISOString().replace(/[-:]|\.\d{3}/g, '');
    const escape = value => value.replace(/\\/g, '\\\\').replace(/[;,]/g, '\\$&').replace(/\r\n?|\n/g, '\\n');
    const encoder = new TextEncoder();
    const lines = [
      'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Bender X Arena//Tournaments//RU',
      'BEGIN:VEVENT', 'UID:' + tournamentId(event.id) + '@bx-arena',
      'DTSTAMP:' + format(Date.now()), 'DTSTART:' + format(start)
    ];
    if (end > start) lines.push('DTEND:' + format(end));
    lines.push('SUMMARY:' + escape(title(event)));
    if (description(event)) lines.push('DESCRIPTION:' + escape(description(event)));
    lines.push('URL:' + new URL(tournamentHref(event.id), location.href).href, 'END:VEVENT', 'END:VCALENDAR');
    // Fold calendar lines at 75 UTF-8 octets without breaking a code point.
    const payload = lines.map(line => {
      let folded = '';
      let size = 0;
      for (const character of line) {
        const width = encoder.encode(character).length;
        if (size + width > 75) {
          folded += '\r\n ';
          size = 1;
        }
        folded += character;
        size += width;
      }
      return folded;
    }).join('\r\n') + '\r\n';
    const url = URL.createObjectURL(new Blob([payload], { type: 'text/calendar;charset=utf-8' }));
    const download = element('a');
    download.href = url;
    download.download = 'bx-tournament.ics';
    download.click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }

  function detailView(event) {
    const name = title(event);
    document.title = name + ' · Bender X Arena';
    byId('tournament-heading').textContent = name;
    byId('tournament-hero-meta').textContent = status(event);
    byId('tournament-hero-description').textContent = event.game || 'Игра уточняется';

    const schedule = element('dl', 'bx-event-schedule');
    const addDate = (label, value) => {
      const group = element('div');
      const detail = element('dd');
      const hasDate = Number.isFinite(Date.parse(value));
      const text = element(hasDate ? 'time' : 'span', '', formatDate(value));
      if (hasDate) text.dateTime = value;
      detail.append(text);
      group.append(element('dt', '', label), detail);
      schedule.append(group);
    };
    addDate('Начало', event.starts_at);
    if (Number.isFinite(Date.parse(event.ends_at))) addDate('Окончание', event.ends_at);

    const overview = element('article', 'bx-event-panel');
    overview.append(element('h2', '', 'О турнире'),
      element('p', 'arena-tournament-description', description(event) || 'Подробности ещё не опубликованы.'));

    const access = element('section', 'bx-event-panel bx-event-access');
    const actions = element('div', 'bx-event-links');
    const notes = [];
    const registration = publicURL(event.registration_url);
    const bracket = publicURL(event.bracket_url);
    access.append(element('h2', '', 'Участие и результаты'), schedule);
    const registrationOpen = event.status === 'upcoming' && registration;
    if (registrationOpen) {
      actions.append(link('На регистрацию', registration, true, true));
    } else if (event.status === 'upcoming') {
      notes.push('Ссылка на регистрацию пока не опубликована.');
    }
    if (bracket) {
      actions.append(link('Открыть сетку', bracket, !actions.children.length, true));
    } else if (event.status !== 'cancelled') {
      notes.push('Сетка пока не опубликована.');
    }
    if (registrationOpen || bracket) {
      notes.unshift('Ссылки организатора открываются в новой вкладке.');
    }
    const start = Date.parse(event.starts_at);
    if (event.status === 'upcoming' && start > Date.now()) {
      actions.append(button('Добавить в календарь', () => downloadCalendar(event, start, Date.parse(event.ends_at))));
    }
    if (event.status === 'cancelled') notes.push('Организатор отменил турнир.');
    notes.forEach(note => access.append(element('p', '', note)));
    if (actions.children.length) access.append(actions);
    return [access, overview];
  }

  function detail(id) {
    const message = byId('detail-status');
    const overview = byId('detail-info');
    const problem = byId('detail-feedback');
    byId('tournaments').hidden = true;
    byId('catalog-jump').hidden = true;
    byId('tournament-detail').hidden = false;
    byId('tournament-back').hidden = false;
    byId('tournament-heading').textContent = 'Турнир';
    byId('tournament-hero-description').textContent = '';
    document.body.classList.add('bx-tournament-detail');

    function missing() {
      message.textContent = 'Нет опубликованного события по этой ссылке';
      feedback(problem, 'Турнир не найден', 'Возможно, эта ссылка устарела или событие ещё не опубликовано.');
    }

    async function load() {
      problem.hidden = true;
      message.textContent = 'Загружаем турнир…';
      try {
        const rows = await read('tournaments', {
          select: tournamentFields,
          is_published: 'eq.true',
          id: 'eq.' + id,
          limit: '1'
        });
        const event = rows.find(row => tournamentId(row.id) === id);
        if (!event) return missing();
        overview.replaceChildren(...detailView(event));
        overview.hidden = false;
        message.textContent = '';
      } catch {
        message.textContent = 'Страница турнира недоступна';
        feedback(problem, 'Не удалось загрузить турнир', 'Попробуй ещё раз чуть позже.',
          button('Повторить загрузку', () => {
            message.focus();
            load();
          }));
      }
    }

    message.tabIndex = -1;
    if (id) load();
    else missing();
  }

  if (params.has('event')) detail(tournamentId(params.get('event')));
  else catalog();
})();
