(() => {
  'use strict';

  const bracket = document.getElementById('bracket');
  if (!bracket) return;

  const fighters = [
    { name: 'КРИМЗОН', tag: 'Кровавый Прилив', glyph: 'К', color: '#ff2130' },
    { name: 'ГХОСТ', tag: 'Без Лица', glyph: 'Г', color: '#e6e8ea' },
    { name: 'РОНИН', tag: 'Без Хозяина', glyph: 'Р', color: '#d11324' },
    { name: 'ТИТАН', tag: 'Колосс', glyph: 'Т', color: '#74797f' },
    { name: 'ВАЙПЕР', tag: 'Тихий Яд', glyph: 'В', color: '#cdd6df' },
    { name: 'ПИРО', tag: 'Пепел', glyph: 'П', color: '#ff3b1f' },
    { name: 'ТАЙФУН', tag: 'Буря', glyph: 'Т', color: '#d43b2a' },
    { name: 'КОБРА', tag: 'Гадюка', glyph: 'К', color: '#9a1622' }
  ];

  const champion = document.getElementById('demo-champion');
  const championGlyph = document.getElementById('demo-champion-glyph');
  const championName = document.getElementById('demo-champion-name');
  const championTag = document.getElementById('demo-champion-tag');
  const status = document.getElementById('demo-bracket-status');

  function span(className, text) {
    const element = document.createElement('span');
    element.className = className;
    element.textContent = text;
    return element;
  }

  const rounds = Array.from(bracket.querySelectorAll('[data-demo-round]'), (container, round) => {
    const count = fighters.length / 2 ** (round + 1);
    return Array.from({ length: count }, (_, match) => {
      const pair = document.createElement('div');
      pair.className = 'demo-bracket-match';
      pair.setAttribute('role', 'group');
      pair.setAttribute('aria-label', 'Матч ' + (match + 1));

      const slots = [0, 1].map(side => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'demo-bracket-slot';

        const diamond = span('demo-bracket-diamond', '');
        const name = span('demo-bracket-fighter', '');
        const check = span('demo-bracket-check', '✓');
        diamond.setAttribute('aria-hidden', 'true');
        check.setAttribute('aria-hidden', 'true');

        button.append(diamond, name, check);
        button.addEventListener('click', () => selectWinner(round, match, side));
        pair.append(button);
        return { button, name, check };
      });

      container.append(pair);
      return { slots, selected: null };
    });
  });

  function render() {
    let seeds = fighters;
    for (const round of rounds) {
      seeds = round.map(({ slots, selected }, match) => {
        const pair = seeds.slice(match * 2, match * 2 + 2);
        slots.forEach(({ button, name, check }, side) => {
          const fighter = pair[side];
          const chosen = selected === side;
          name.textContent = fighter?.name || '—';
          button.disabled = !pair[0] || !pair[1];
          button.style.setProperty('--demo-fighter', fighter?.color || '');
          button.setAttribute('aria-pressed', String(chosen));
          check.hidden = !chosen;
        });
        return pair[selected];
      });
    }

    const winner = seeds[0];
    champion.dataset.selected = String(Boolean(winner));
    champion.style.setProperty('--demo-fighter', winner?.color || '');
    championGlyph.textContent = winner?.glyph || '?';
    championName.textContent = winner?.name || 'Титул свободен';
    championTag.textContent = winner ? '«' + winner.tag + '»' : '';
    championTag.hidden = !winner;
    return winner;
  }

  function selectWinner(round, match, side) {
    const current = rounds[round][match];
    const slot = current.slots[side];
    if (slot.button.disabled || current.selected === side) return;

    current.selected = side;
    let nextMatch = match;
    for (const nextRound of rounds.slice(round + 1)) {
      nextMatch = Math.floor(nextMatch / 2);
      nextRound[nextMatch].selected = null;
    }

    const winner = render();
    status.textContent = winner ? 'Чемпион демо-сетки: ' + winner.name : 'Победитель матча: ' + slot.name.textContent;
  }

  document.getElementById('demo-bracket-reset').addEventListener('click', () => {
    rounds.flat().forEach(match => { match.selected = null; });
    render();
    status.textContent = 'Демо-сетка сброшена.';
  });

  render();
  bracket.hidden = false;
  function openLinkedBracket() {
    if (location.hash === '#bracket') bracket.open = true;
  }
  openLinkedBracket();
  window.addEventListener('hashchange', openLinkedBracket);
})();
