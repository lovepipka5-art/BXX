# Промпт для анимации фона (Gemini / Veo, image-to-video) — медленный темп

Фон входа и регистрации: `uploads/bx-auth-bg-wide.jpg` (1344×756, десктоп)
и `uploads/bx-auth-bg-tall.jpg` (756×1344, телефон).

Бриф: **цепи — главное движение, но очень медленное.** Один полный мах ≈ 4–5 секунд,
как маятник в тяжёлом воздухе. Свет ровный, дым только лёгкий по кромкам, камера стоит,
цикл бесшовный.

Прошлая версия выходила быстрой, потому что в тексте была только амплитуда («10–15°»),
но не было **темпа**. Здесь темп задан числами и отдельным запретом на ускорения —
это главное, что меняет результат.

---

## 0. Полный промпт одним блоком (можно вставлять как есть)

Всё в одном: и что делать, и чего избегать. Если у модели есть отдельное поле «избегать» —
нижний блок `AVOID` можно туда не дублировать, он уже вписан в общий текст.

```
Image-to-video. Animate this exact poster. Keep the artwork, framing and the chrome "BX"
emblem identical in every frame — the letters never morph, never move out of place,
never change design.

DURATION AND LOOP: 7 seconds, cinematic 24 fps. Seamless loop — the last frame must match
the first frame, so the 7-second clip repeats forever without a visible jump.

TEMPO — SLOW, HEAVY, HYPNOTIC: everything moves in slow motion, as if underwater.
One full swing of a chain takes about 4–5 seconds. Nothing ever hurries: no quick flicks,
no speed ramps, no sudden starts or stops. The clip should feel calm and meditative even
though the chains clearly move.

MOUNTING LOCK — CRITICAL: the chain that holds the "BX" emblem stays attached to the emblem's
top mount and to the frame in every single frame. It never detaches, never slips off, never
breaks, never unlinks, never floats free. The emblem never drops, never falls, never tilts out
of place: its suspension point is fixed and the emblem only rocks gently around it.
All chain links stay connected to each other at all times — a continuous, unbroken chain.

MAIN MOTION — CHAINS (dominant animation, but slow): the heavy chains swing in wide, smooth
pendulum arcs of 10–15 degrees with real weight — a long slow acceleration, a gentle overshoot,
a long slow settle, then back the other way. The chain over the emblem sways a few degrees
around its attachment point, always taut and connected, twisting only slightly.
The chains crossing the upper corners move in different directions and out of phase, so the
frame feels deep. Individual links rotate against each other lazily, catching light as they turn.
Continuous, weighted, unhurried — no rattling, no snapping, no jerks.

SECONDARY MOTION — SMOKE (quiet, even slower): only two very faint wisps of red smoke —
one drifting along the bottom edge, one along the top edge. Thin, soft, semi-transparent,
barely noticeable, moving very slowly sideways. No thick smoke, no fire bursts, no spark storms.

LIGHT: constant low-key lighting, existing palette (deep red, black, steel). A slow metallic
glint travels along the moving links. No flashes, no flicker, no pulsing glow, no exposure
change, no colour shift.

CAMERA: completely locked. No zoom, no push-in, no shake, no cuts, no scene change.
The emblem itself stays still — only the chains and the thin smoke move.

MOTION BLUR on the swinging links.

AVOID: the chain detaching from the emblem, a chain falling off or slipping away, a chain ending
in mid-air, unlinked or broken chain, the emblem falling, dropping or drifting out of position,
fast motion, speed ramps, time-lapse, quick flicks, rapid or frantic swinging, staccato
rhythm, chains snapping or rattling violently, physics glitches, links melting into each other,
flashes, strobe, flicker, brightness pulses, exposure or colour changes, thick heavy smoke,
fire bursts, spark storms, camera shake, handheld camera, zoom, dolly, cuts, scene changes,
morphing or warping letters, changed BX logo design, new objects, people, watermark, subtitles.
```

## 1. Основной промпт — десктоп (16:9)

Загрузить `bx-auth-bg-wide.jpg` первым кадром, вставить целиком.

```
Image-to-video. Animate this exact poster. Keep the artwork, framing and the chrome "BX"
emblem identical in every frame — the letters never morph, never move out of place,
never change design.

TEMPO — SLOW, HEAVY, HYPNOTIC:
everything moves in slow motion, as if underwater. One full swing of a chain takes about
4–5 seconds. Nothing ever hurries: no quick flicks, no speed ramps, no sudden starts or stops.
The clip should feel calm and meditative even though the chains clearly move.

MOUNTING LOCK — CRITICAL: the chain holding the emblem never detaches. It stays connected to the
emblem's top mount and to the frame in every frame — no slipping, no breaking, no unlinked or
free-floating chain, and the emblem itself never drops or drifts out of place.

MAIN MOTION — CHAINS (dominant animation, but slow):
the heavy chains swing in wide, smooth pendulum arcs of 10–15 degrees with real weight —
a long slow acceleration, a gentle overshoot, a long slow settle, then back the other way.
The chain over the emblem sways a few degrees around its attachment point, always taut and
connected, twisting only slightly. The chains crossing the upper corners move in different
directions and out of phase, so the frame feels deep. Individual links rotate against each
other lazily, catching light as they turn.
Continuous, weighted, unhurried — no rattling, no snapping, no jerks.

SECONDARY MOTION — SMOKE (quiet, even slower):
only two very faint wisps of red smoke — one drifting along the bottom edge, one along the top
edge. Thin, soft, semi-transparent, barely noticeable, moving very slowly sideways.
No thick smoke, no fire bursts, no spark storms.

LIGHT: constant low-key lighting, existing palette (deep red, black, steel).
A slow metallic glint travels along the moving links.
No flashes, no flicker, no pulsing glow, no exposure change, no colour shift.

CAMERA: completely locked. No zoom, no push-in, no shake, no cuts, no scene change.
The emblem itself stays still — only the chains and the thin smoke move.

TECH: 7 seconds, cinematic 24 fps, motion blur on the swinging links.
Seamless loop — the last frame must match the first frame, so the 7-second clip repeats forever
without a visible jump.
```

---

## 2. Тот же промпт — телефон (9:16)

Загрузить `bx-auth-bg-tall.jpg`.

```
Image-to-video. Animate this exact poster. Keep the artwork, framing and the chrome "BX"
emblem identical in every frame — the letters never morph and never move out of place.

TEMPO — SLOW AND HEAVY: slow-motion feel, one full chain swing takes about 4–5 seconds,
nothing hurries, no speed ramps, no sudden starts.

MOUNTING LOCK — CRITICAL: the chain holding the emblem never detaches from it — connected in
every frame, no slipping, no breaking, no free-floating ends, the emblem never drops.

MAIN MOTION — CHAINS (dominant but slow):
wide smooth pendulum arcs of 10–15 degrees with real weight — long acceleration, gentle
overshoot, long settle. The chain over the emblem sways a few degrees around its attachment
point, taut and connected; chains crossing the frame move out of phase; individual links rotate
lazily and catch the light. No rattling, no snapping, no unlinked chain.

SMOKE (quiet): two faint red wisps, one at the very top edge, one at the bottom edge,
barely noticeable, moving very slowly. The upper third of the frame sits under a translucent
form card — keep it dark and calm.
LIGHT: constant low-key lighting, deep red / black / steel, slow glint on the links,
no flashes, no pulsing, no exposure change.
CAMERA: locked, no zoom, no shake, no cuts.
TECH: 7 seconds, 24 fps, motion blur on the moving links. Seamless loop: last frame = first frame,
so the 7-second clip repeats forever without a visible jump.
```

---

## 3. Negative prompt

```
chain detaching, chain slipping off, chain falling away, chain ending in mid-air,
unlinked chain, broken chain, missing links, emblem falling, emblem dropping, emblem drifting,
fast motion, speed ramp, time-lapse, quick flicks, rapid swinging, frantic movement,
sudden acceleration, staccato rhythm, chains snapping, chains rattling violently,
physics glitch, links melting into each other,
flashes, strobe, flicker, brightness pulses, exposure change, colour grading shift,
thick heavy smoke, fire bursts, spark storm, camera shake, handheld camera, zoom, dolly,
cut, scene change, morphing letters, warping text, changing the BX design, new objects,
people, watermark, subtitles
```

---

## 3.1 Если цепь у BX «отпадает»

Самая частая ошибка: модель раскачивает висящую цепь и теряет крепление — цепь уходит в
сторону, обрывается в воздухе или вообще исчезает с эмблемы. Что помогает:

1. **Оставить этой цепи почти статичное движение** — пусть качаются только цепи в углах кадра:
   `The chain above the emblem stays almost still (1–2 degrees only) and firmly attached;
   the big swinging happens only in the chains crossing the upper corners of the frame.`
2. **Усилить лок физики:**
   `Physics lock: all chain links and attachment points are rigidly connected for the whole
   clip; nothing detaches, breaks, floats or ends in mid-air.`
3. **Сузить свободу эмблемы:**
   `The emblem is fixed in place and only rocks 1–2 degrees around its attachment point;
   it never translates, never drops, never leaves the frame.`
4. Перегенерировать 2–3 раза и выбрать дубль, где крепление не рвётся, — на коротком
   7-секундном клипе это быстрее, чем бесконечно править текст.

---

## 4. Если модель всё равно ускоряет — замедлить в монтаже

Veo не имеет ползунка скорости, поэтому финальный темп надёжнее задать после генерации.
Замедление в 1.5–1.8 раза обычно и даёт «маятник в тяжёлом воздухе».

```bash
# мягкое замедление с сохранением плавности
ffmpeg -i clip.mp4 -vf "setpts=1.6*PTS,fps=30" -an -c:v libx264 -crf 26 \
  -movflags +faststart clip-slow.mp4
```

```bash
# максимум плавности: интерполяция кадров, если замедление даёт рывки
ffmpeg -i clip.mp4 -vf "setpts=1.6*PTS,minterpolate=fps=60:mi_mode=mci:mc_mode=aobmc" \
  -an -c:v libx264 -crf 26 -movflags +faststart clip-slow-smooth.mp4
```

```bash
# 1) привести клип ровно к 7.0 с
ffmpeg -i clip-slow.mp4 -t 7 -an -c:v libx264 -crf 26 -movflags +faststart clip-7s.mp4
```

```bash
# 2) бесшовный цикл: 7 с прямо + 7 с реверс = 14 с, стык идеальный
ffmpeg -i clip-7s.mp4 -filter_complex \
 "[0:v]split[a][b];[b]reverse[r];[a][r]concat=n=2:v=1[out]" \
 -map "[out]" -an -c:v libx264 -crf 26 -movflags +faststart loop-14s.mp4
```

Раскладка по времени: **генерируем 8 с → замедляем ×1.6 → обрезаем до 7 с → палиндром = 14 с.**
7 секунд — это и требование площадки, и удобная единица: 7 + 7 даёт ровный цикл без склейки,
а если нужен клип покороче, палиндром 3.5 с тоже читается (3.5 + 3.5 = 7).

Про вес: 7 с в 1080p при `crf 26` — примерно 1.5–2.5 МБ, палиндром 14 с — 3–5 МБ.
Если хочется уложиться в 4 МБ, для 14-секундной версии возьмите ширину 1280:
`-vf scale=1280:-2 -crf 28`.

---

## 5. Настройки в Gemini / Flow (Veo)

| Параметр | Значение |
| --- | --- |
| Режим | Image → Video (JPG первым кадром) |
| Модель | Veo 3.1 Quality |
| Длительность | **7 с** (если модель даёт только 8 — сгенерировать 8 и обрезать до 7) |
| Формат | 16:9 — десктоп, 9:16 — телефон |
| Разрешение | 1080p (720p тоже хватит для фона) |
| Звук | выключить |

---

## 6. Как вставить на сайт

```html
<video class="bx-auth-scene-video" autoplay muted loop playsinline
       preload="metadata" poster="uploads/bx-auth-bg-tall.jpg">
  <source src="uploads/bx-auth-bg-tall.mp4" type="video/mp4">
</video>
```

```css
.bx-auth-scene-video {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: 50% 44%;
}
@media (prefers-reduced-motion: reduce) {
  .bx-auth-scene-video { display: none; }   /* остаётся статичный постер */
}
```

Обязательно `muted` + `playsinline` (иначе iOS откроет свой плеер) и `poster` —
пока видео грузится, виден ваш JPG. Целевой вес клипа — до 3–4 МБ.

---

## 7. Чек-лист приёмки клипа

- [ ] Цепи — самый заметный движущийся элемент, но один мах ≈ 4–5 с
- [ ] Нет ускорений, рывков и резких стартов
- [ ] Логотип BX не «плывёт», буквы не меняют форму ни в одном кадре
- [ ] Нет вспышек, мерцаний и скачков экспозиции
- [ ] Дым только лёгкий, по кромкам, центр не забивает
- [ ] Камера не двигается, склеек нет
- [ ] Клип ровно 7 с (или 14 с после палиндрома), стык цикла незаметен
- [ ] Вес до 4 МБ, первый кадр совпадает с `poster`
- [ ] В зоне под карточкой формы ничего не мешает читать текст

Когда клип будет готов — пришлите, вставлю `<video>`, отключу GSAP-слои и настрою
`poster` и `prefers-reduced-motion`, чтобы картинка не грузилась дважды.
