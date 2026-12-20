# Промпт для анимации фона (Gemini / Veo, image-to-video)

Фон входа и регистрации: `uploads/bx-auth-bg-wide.jpg` (1344×756, десктоп)
и `uploads/bx-auth-bg-tall.jpg` (756×1344, телефон).

**Подход: цепи качаются, но только вращением вокруг закреплённых точек.** Ломается не
движение, а «свободное» движение: как только модель начинает перемещать цепь целиком,
она теряет крепление — цепь отрывается и улетает. Поэтому в промпте жёстко зафиксировано:
точки крепления не двигаются, цепь только поворачивается на 2–5°, а звенья не разъединяются.
Дополнительно — по хрому «BX» проходит мягкий блик.

---

## 0. Полный промпт одним блоком (вставлять как есть)

```
Image-to-video. Animate this exact poster.

ANCHOR LOCK — CRITICAL: every chain in the frame is attached at fixed anchor points, and those
anchors never move. Chains only rotate a little around their anchors — they never translate,
never slide, never slip, never detach, never break, never lose a link, never end in mid-air,
never fly. Every link stays connected to its neighbours for the entire clip. The "BX" emblem
stays bolted to its chain in the same position — it does not drop, does not drift, and its
letters never deform, morph or change design.

MAIN MOTION — gentle chain sway: the chains swing very softly, like heavy metal in still air —
small arcs of 4–6 degrees for the chains crossing the upper corners, and only 1–2 degrees for
the chain that holds the emblem. Slow pendulum rhythm, one swing takes about 4–5 seconds,
with a long soft settle. The chains move out of phase with each other. Individual links turn
slightly against each other and catch the light. Everything reads as slow, heavy and calm —
no rattling, no snapping, no jerks, no fast flicks.

SECONDARY MOTION — BX glint: a soft specular highlight slides slowly across the chrome "BX"
letters once per loop, from the upper-left edge of the emblem to the lower-right, taking about
2.5 seconds, then fades back to the original chrome look. Pure light only — the letters
themselves do not move, rotate, stretch or change shape, and the glint does not leave the emblem.
The emblem is the brightest thing in the frame.

TERTIARY MOTION — thin edge smoke: two very faint wisps of red smoke, one creeping along the
bottom edge of the frame, one along the top edge. Thin, soft, semi-transparent, barely
noticeable, drifting slowly sideways. No thick smoke, no fire bursts, no spark storms.

LIGHT: constant low-key lighting, keep the existing palette (deep red, black, steel) and the
existing contrast. Only the metallic glint on the emblem and a slight shimmer inside the smoke.
No flashes, no strobe, no flicker, no pulsing glow, no exposure change, no colour shift.

CAMERA: completely locked. No zoom, no push-in, no shake, no parallax, no cuts, no scene change.

TECH: 7 seconds, cinematic 24 fps. Seamless loop — the last frame must match the first frame,
so the 7-second clip repeats forever without a visible jump.

AVOID: chains detaching, chains leaving their anchors, chains sliding or translating, flying
chain links, broken chain, missing links, chains ending in mid-air, floating objects, emblem
falling or drifting, letters morphing or warping, changed BX design, glint outside the letters,
fast motion, speed ramps, time-lapse, rapid or frantic swinging, chains snapping or rattling
violently, physics glitches, links melting together, thick smoke, fire bursts, sparks, flashes,
strobe, flicker, brightness pulses, exposure or colour changes, camera shake, handheld camera,
zoom, dolly, cuts, scene changes, new objects, people, watermark, subtitles.
```

---

## 1. Тот же промпт — телефон (9:16)

Загрузить `bx-auth-bg-tall.jpg`, вставить целиком.

```
Image-to-video. Animate this exact poster, composed for a vertical 9:16 frame.

ANCHOR LOCK — CRITICAL: all chains hang from fixed anchor points that never move. Chains only
rotate a little around their anchors — no sliding, no slipping, no detaching, no broken or
missing links, no flying links, nothing ending in mid-air. Every link stays connected. The "BX"
emblem stays bolted in place, letters never morph or change.

MAIN MOTION — gentle chain sway: small soft arcs, 4–6 degrees for the corner chains and only
1–2 degrees for the chain holding the emblem. One swing takes about 4–5 seconds, long slow
settle, out of phase with each other. Slow, heavy, calm — no rattling, no jerks.

SECONDARY MOTION — BX glint: a soft specular highlight slides across the chrome letters once
per loop, upper-left to lower-right, about 2.5 seconds, then fades. Light only — the letters do
not move or change shape, and the glint stays inside the emblem.

TERTIARY MOTION — thin edge smoke: two faint red wisps, one along the very top edge, one along
the bottom edge, thin and barely visible. The upper third of the frame sits under a translucent
form card — keep it dark and calm there. No thick smoke, no sparks, no bursts.

LIGHT: constant low-key lighting, existing deep red / black / steel palette, no flashes,
no pulsing, no exposure change. The emblem reads as the brightest element.

CAMERA: completely locked — no zoom, no shake, no cuts.
TECH: 7 seconds, 24 fps, seamless loop (last frame = first frame).

AVOID: detaching or flying chains, sliding chains, broken chain, drifting or falling emblem,
warping letters, glint outside the letters, fast or frantic swinging, thick smoke, sparks,
flashes, flicker, camera movement, cuts, watermark, subtitles.
```

---

## 2. Negative prompt (если есть отдельное поле)

```
chains detaching, chains leaving anchors, chains sliding, flying chain links, broken chain,
missing links, chain ending in mid-air, floating objects, drifting emblem, falling emblem,
melting metal, physics glitches, morphing letters, warping text, changed BX design,
glint outside letters, fast swinging, frantic swinging, thick heavy smoke, fire bursts, sparks,
flashes, strobe, flicker, brightness pulses, exposure change, colour grading shift,
camera shake, handheld camera, zoom, dolly, cut, scene change, new objects, people,
watermark, subtitles
```

---

## 3. Если цепи всё равно отрываются

Два ослабления, каждое убирает половину риска:

1. **Оставить качание только угловым цепям** — та, что держит эмблему, почти неподвижна:
   `The chain above the emblem stays almost still (1 degree only), firmly attached; the gentle
   swaying happens only in the chains crossing the corners of the frame.`
2. **Только свет, без геометрии** — цепи стоят, по металлу медленно скользит отражение огня:
   `The chains do not move at all; only a slow soft reflection of firelight slides across the
   fixed links and the emblem.`

Блик по «BX» из основного промпта работает в любом из этих вариантов — он не меняет геометрию.

---

## 4. Тайминг и бесшовный цикл

Модель обычно отдаёт 8 с, поэтому путь такой: **8 с → замедлить ×1.6 → обрезать до 7 с →
палиндром 7 + 7 = 14 с.**

```bash
# мягкое замедление
ffmpeg -i clip.mp4 -vf "setpts=1.6*PTS,fps=30" -an -c:v libx264 -crf 26 \
  -movflags +faststart clip-slow.mp4

# ровно 7 секунд
ffmpeg -i clip-slow.mp4 -t 7 -an -c:v libx264 -crf 26 -movflags +faststart clip-7s.mp4

# бесшовный цикл: прямо + реверс
ffmpeg -i clip-7s.mp4 -filter_complex \
 "[0:v]split[a][b];[b]reverse[r];[a][r]concat=n=2:v=1[out]" \
 -map "[out]" -an -c:v libx264 -crf 26 -movflags +faststart loop-14s.mp4
```

Вес: 7 с в 1080p при `crf 26` ≈ 1.5–2.5 МБ, 14 с ≈ 3–5 МБ.
Для 4 МБ — `-vf scale=1280:-2 -crf 28`.

---

## 5. Настройки в Gemini / Flow (Veo)

| Параметр | Значение |
| --- | --- |
| Режим | Image → Video (JPG первым кадром) |
| Модель | Veo 3.1 Quality |
| Длительность | **7 с** (если даёт только 8 — сгенерировать 8 и обрезать до 7) |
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

## 7. Чек-лист приёмки

- [ ] Цепи качаются мягко, на 2–6°, крепления на месте, звенья не летают
- [ ] По «BX» проходит один мягкий блик, буквы не плывут
- [ ] Дым тонкий, только по верхней и нижней кромке
- [ ] Нет вспышек, мерцаний, скачков экспозиции
- [ ] Камера не двигается, склеек нет
- [ ] Клип ровно 7 с (или 14 с после палиндрома), стык незаметен
- [ ] Вес до 4 МБ, первый кадр совпадает с `poster`
- [ ] В зоне под карточкой формы ничего не мешает читать текст
