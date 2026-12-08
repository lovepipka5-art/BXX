# Точка возврата

**Дата:** 08.12.2026
**Ветка публикации:** `homepage-mobile-refresh-2026-11-03`
**Коммит-точка:** `cf113e68780b598db3ae92f3878ac4001a780da6`
**Что было на сайте:** заголовок-табло (split-flap), стек уведомлений в стиле sonner,
достижения, скролл-веер и магнитные буквы, цикл табло раз в 6 с.

## Что входит в эту точку (последние PR)

| PR | Что сделано |
| --- | --- |
| #14 | Уведомления-карточки + достижения, Toastify удалён |
| #13 | Вступление заголовка: механическое табло (split-flap) |
| #12 | Скролл-веер и магнитные буквы |
| #11 | Световая сцена: конус, блик, ударная волна, искры (снято в #13) |

## Как откатиться

Полный откат новостного визуала (без затрагивания остального):

```bash
git checkout cf113e68780b598db3ae92f3878ac4001a780da6 -- arena-home.css arena-theme.css arena-visual-system.css
```

Полный откат одного PR (на примере #14):

```bash
git revert -m 1 <merge-commit-pr14>
```

Возврат к состоянию «как было до сегодня»:

```bash
git checkout cf113e68780b598db3ae92f3878ac4001a780da6 -- .
```

После любого откката: поднять `?v=` у затронутых ассетов на всех HTML,
закоммитить, открыть PR в `homepage-mobile-refresh-2026-11-03` и смержить —
Pages пересоберётся сам (около 40 секунд).

## Где живёт визуал новостей

- `arena-news.css` — **панель-карусель новостей главной** (всё новое оформление, только с классом `.bx-news-panel`);
- `arena-news.js` — раскладка карусели, стрелки, точки, свайп, автоплей (включается только на главной);
- `arena-home.css` — блоки `.bx-home .news-*` (базовая сетка, карточки, метаданные);
- `arena-theme.css` и `arena-visual-system.css` — общие токены и карточки;
- `Новости арены.dc.html` — страница раздела новостей;
- `Bender X Arena.dc.html` — блок новостей на главной (`#home-news`, `news-collection`).

### Кнопки «боевые» (bx-cta)

Компонент живёт в `arena-cta.css` + ripple в `arena-cta.js`.
Классы: `.bx-cta` (база), `.bx-cta--hero` (главная кнопка героя),
кнопка шапки получает `.bx-cta` из `arena-auth.js` (только для гостя).

Откат: убрать классы `bx-cta*` у кнопок в `Bender X Arena.dc.html`,
удалить строки подключения `arena-cta.css` / `arena-cta.js`, удалить файлы
и вернуть в `arena-auth.js` строку `button.classList.toggle('bx-cta',!user)`.
Прежние стили кнопок лежат в `arena-home-polish.css` (классы `.btn`).

### Блок «Выбор режима» (плитки 01/02/03)

Новое оформление живёт в двух файлах: `arena-modes.css` и `arena-modes.js`,
плюс разметка плиток в `Bender X Arena.dc.html` и якорь `#community`
в `О арене.dc.html`.

Откат к прежним трём плиткам (Эфиры · Бойцы · Рейтинг):

```bash
rm arena-modes.css arena-modes.js
# в «Bender X Arena.dc.html» убрать строки подключения arena-modes.*,
# вернуть разметку <nav id="schedule"> из предыдущей версии:
git checkout dbd46609 -- "Bender X Arena.dc.html"
```

### Точка отката перед эффектом Jolly (бесконечная лента + зум)

**Коммит:** `e1b5a19e32e59e0ecdb7e01f96f052fda80b44cd`
Состояние: карусель новостей листается до края (стрелки гаснут на концах),
карточки без притенения, без заворота, без эффектов Jolly.

Если эффект не понравится — вернуть оба файла и поднять версии:

```bash
git checkout e1b5a19e -- arena-news.css arena-news.js "Bender X Arena.dc.html"
# затем поднять ?v= у arena-news.css / arena-news.js, например на ?v=20261208-news-calm
git commit -am "Rollback news carousel to pre-Jolly state"
git push origin <ветка>
gh pr create --base homepage-mobile-refresh-2026-11-03 --head <ветка> ...
gh pr merge <номер> --merge
```

### Откат панели новостей (шаг «новости на главной»)

```bash
# 1) убрать два файла и две строки подключения
rm arena-news.css arena-news.js
# 2) в «Bender X Arena.dc.html» удалить строки
#    <link rel="stylesheet" href="arena-news.css?v=...">
#    <script src="arena-news.js?v=..." defer></script>
# 3) вернуть прежнее число карточек и тексты заглушек
git checkout cf113e68 -- arena-home.js
```
После откката главная возвращается к сетке из 3 карточек на десктопе и
ленте со scroll-snap на телефоне — ровно как до панели.

**Правило:** правки новостей держим в отдельном файле (например `arena-news.css`),
тогда откат — удаление одного файла и одной строки подключения.
