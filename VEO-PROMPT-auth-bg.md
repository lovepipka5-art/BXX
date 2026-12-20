# Промпт для анимации фона (Gemini / Veo, image-to-video)

Фон входа и регистрации: `uploads/bx-auth-bg-wide.jpg` (1344×756, десктоп)
и `uploads/bx-auth-bg-tall.jpg` (756×1344, телефон).

**Подход: цепи не трогаем.** Модель не умеет надёжно держать крепление — цепи у неё
отрываются и начинают летать. Поэтому цепи, эмблема, камни и постройки объявлены
**жёстко статичными**, а двигается только тонкий слой дыма по кромкам.
Такой клип нельзя сломать: летать просто нечему.

---

## 0. Полный промпт одним блоком (вставлять как есть)

```
Image-to-video. Animate this exact poster.

STATIC LOCK — CRITICAL: everything in the artwork is rigid and motionless except a thin layer
of smoke. The chrome "BX" emblem, the chain that holds it, all other chains, the rocks,
the buildings and the sky stay exactly where they are, pixel-identical between frames.
No chain swings, no chain sways, no chain drifts, no chain detaches, no links fly, no links
fall, nothing floats. Every link stays connected to its neighbours and to the frame, and the
emblem stays bolted in place for the entire clip.

ONLY MOTION — thin edge smoke: two very faint wisps of red smoke, one creeping along the bottom
edge of the frame, one along the top edge. Thin, soft, semi-transparent, barely noticeable,
drifting slowly sideways, gently wrapping around the stationary chains without moving them.
No thick smoke, no fire bursts, no sparks storm, no embers storm.

LIGHT: constant low-key lighting, keep the existing palette (deep red, black, steel) and the
existing contrast. Only a very slight shimmer inside the smoke itself.
No flashes, no flicker, no pulsing glow, no exposure change, no colour shift.

CAMERA: completely locked. No zoom, no push-in, no shake, no parallax, no cuts, no scene change.

TECH: 7 seconds, cinematic 24 fps. Seamless loop — the last frame must match the first frame,
so the 7-second clip repeats forever without a visible jump.

AVOID: moving chains, swinging chains, flying chain links, detaching chains, chains leaving
their anchor, chains ending in mid-air, floating objects, drifting emblem, falling emblem,
melting or merging metal, morphing letters, changed BX design, new objects, people, thick smoke,
fire bursts, sparks, flashes, strobe, flicker, brightness pulses, exposure or colour changes,
camera shake, handheld camera, zoom, dolly, cuts, scene changes, watermark, subtitles.
```

---

## 1. Тот же промпт — телефон (9:16)

Загрузить `bx-auth-bg-tall.jpg`, вставить целиком.

```
Image-to-video. Animate this exact poster, composed for a vertical 9:16 frame.

STATIC LOCK — CRITICAL: everything is rigid and motionless except thin smoke. The "BX" emblem,
its chain, all other chains, rocks and buildings stay exactly in place, pixel-identical between
frames — no swinging, no swaying, no detaching, no flying links, no floating objects.
Every link stays connected; the emblem stays bolted.

ONLY MOTION — thin edge smoke: two faint red wisps, one along the very top edge, one along the
bottom edge. Very thin, soft, barely visible, drifting slowly. The upper third of the frame sits
under a translucent form card: keep it dark, calm and almost smoke-free.
No thick smoke, no sparks, no bursts.

LIGHT: constant low-key lighting, existing deep red / black / steel palette, no flashes,
no pulsing, no exposure change.
CAMERA: completely locked — no zoom, no shake, no cuts.
TECH: 7 seconds, 24 fps, seamless loop (last frame = first frame).

AVOID: moving or flying chains, detaching links, drifting emblem, floating objects, morphing
letters, thick smoke, sparks, flashes, flicker, camera movement, cuts, watermark, subtitles.
```

---

## 2. Negative prompt (если есть отдельное поле)

```
moving chains, swinging chains, flying chain links, detaching chain, chain leaving its anchor,
chains ending in mid-air, floating objects, drifting emblem, falling emblem, melting metal,
physics glitches, morphing letters, warping text, changed BX design, thick heavy smoke,
fire bursts, sparks, embers storm, flashes, strobe, flicker, brightness pulses,
exposure change, colour grading shift, camera shake, handheld camera, zoom, dolly, cut,
scene change, new objects, people, watermark, subtitles
```

---

## 3. Если хочется хоть какое-то движение металла (на свой риск)

Компромисс, который модель обычно выдерживает: цепи стоят, а двигается **только свет по ним** —
никакой геометрии, значит и оторваться нечему.

```
STATIC LOCK: chains and the emblem do not move at all. The only change on the metal is a slow,
soft reflection of the firelight sliding across the fixed links — no geometry change,
no movement of the links themselves.
```

Если и это ломается — возвращаемся к варианту из секции 0 (только дым).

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

- [ ] Цепи и эмблема стоят на месте во всех кадрах, звенья не летают
- [ ] Двигается только тонкий дым по кромкам
- [ ] Нет вспышек, мерцаний, скачков экспозиции
- [ ] Камера не двигается, склеек нет
- [ ] Клип ровно 7 с (или 14 с после палиндрома), стык незаметен
- [ ] Вес до 4 МБ, первый кадр совпадает с `poster`
- [ ] В зоне под карточкой формы ничего не мешает читать текст
