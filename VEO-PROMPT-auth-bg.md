# Промпт для анимации фона (Gemini / Veo, image-to-video)

Фон входа и регистрации: `uploads/bx-auth-bg-wide.jpg` (1344×756, десктоп)
и `uploads/bx-auth-bg-tall.jpg` (756×1344, телефон).

Бриф: **главное движение — цепи**, они должны читаться сразу. Всё остальное спокойное:
свет ровный, без вспышек, дым только лёгкий по кромкам, камера неподвижна, цикл бесшовный.

Ключевая формула: *chains = ведущий слой, дым и свет = фоновые, тихие*.
Именно поэтому в промпте у цепей прописаны амплитуда, вес, инерция и вторичное движение
звеньев, а у дыма и света — явные ограничения.

---

## 1. Основной промпт — десктоп (16:9)

Загрузить `bx-auth-bg-wide.jpg` первым кадром, вставить целиком.

```
Image-to-video. Animate this exact poster. Keep the artwork, framing and the chrome "BX"
emblem identical in every frame — the letters never morph, never move out of place,
never change design.

MAIN MOTION — CHAINS (this is the dominant animation of the shot):
the heavy chains are alive and clearly moving. They swing in wide, smooth, pendulum arcs,
10–15 degrees, with weight and momentum: slow acceleration, slow settle, a soft overshoot,
then back. The chain hanging under the emblem swings freely around its top attachment point
and twists slightly along its own axis. The chains crossing the upper corners move in different
directions and out of phase with each other, so the frame feels deep.
The individual links shift and rotate against each other like real chain, catching light
as they turn. Motion is continuous, weighty and hypnotic — but never abrupt:
no rattling, no snapping, no jerks.

SECONDARY MOTION — SMOKE (quiet background):
only two very faint wisps of red smoke — one creeping along the bottom edge, one along the top
edge. Low density, soft, semi-transparent, barely noticeable, drifting horizontally at low speed.
No thick smoke, no fire bursts, no spark storms.

LIGHT: constant low-key lighting, existing palette (deep red, black, steel).
A slow metallic glint travels along the moving links.
No flashes, no flicker, no pulsing glow, no exposure change, no colour shift.

CAMERA: completely locked. No zoom, no push-in, no shake, no cuts, no scene change.
The emblem itself stays still — only the chains and the thin smoke move.

TECH: 8 seconds, cinematic 24 fps. Seamless loop — the last frame must match the first frame
so the clip repeats forever without a visible jump.
```

---

## 2. Тот же промпт — телефон (9:16)

Загрузить `bx-auth-bg-tall.jpg`. Композиция уже вертикальная, добавляем оговорку про зону под карточкой.

```
Image-to-video. Animate this exact poster. Keep the artwork, framing and the chrome "BX"
emblem identical in every frame — the letters never morph and never move out of place.

MAIN MOTION — CHAINS (dominant animation):
the chains swing in wide, smooth pendulum arcs, 10–15 degrees, with real weight — slow
acceleration, gentle overshoot, slow settle, then back. The chain hanging under the emblem
swings freely and twists slightly along its axis; the chains crossing the frame move out of
phase for depth; individual links rotate and catch the light as they turn.
Continuous and hypnotic, never abrupt — no rattling, no snapping.

SMOKE (quiet): only two faint red wisps, one along the very top edge and one along the bottom
edge. Soft, thin, barely noticeable. The upper third of the frame sits under a translucent form
card — keep it dark and calm.
LIGHT: constant low-key lighting, deep red / black / steel palette, slow glint on the metal links,
no flashes, no pulsing, no exposure change.
CAMERA: locked, no zoom, no shake, no cuts.
TECH: 8 seconds, 24 fps, seamless loop — last frame matches the first frame.
```

---

## 3. Negative prompt

```
flashes, strobe, flicker, brightness pulses, exposure change, colour grading shift,
thick heavy smoke, fire bursts, spark storm, ember explosion, camera shake, handheld camera,
zoom, dolly, cut, scene change, morphing letters, warping text, changing the BX design,
new objects, people, watermark, subtitles, speed ramp, chaotic motion, chains snapping,
chains rattling violently, physics glitch, links melting into each other
```

---

## 4. Если цепей всё ещё мало

Добавьте в конец промпта одну из фраз — они прямо повышают амплитуду:

- `The chains must be the most noticeable movement in the shot: bigger and slower arcs, unmistakable movement, while the rest of the frame stays calm.`
- `Treat the chains as a swinging bridge: real weight, real inertia, links visibly rotating.`

Если наоборот перебор — вернуть спокойствие помогает:
`Motion strength: low. Chains swing gently a few degrees.`

---

## 5. Настройки в Gemini / Flow (Veo)

| Параметр | Значение |
| --- | --- |
| Режим | Image → Video (JPG первым кадром) |
| Модель | Veo 3.1 Quality |
| Длительность | 8 с |
| Формат | 16:9 — десктоп, 9:16 — телефон |
| Разрешение | 1080p (720p тоже хватит для фона) |
| Звук | выключить |

**Бесшовный цикл.** Надёжнее собрать «палиндром»: клип + его реверс = 16 секунд с идеальным стыком.

```bash
ffmpeg -i loop.mp4 -filter_complex \
 "[0:v]split[a][b];[b]reverse[r];[a][r]concat=n=2:v=1[out]" \
 -map "[out]" -an -c:v libx264 -crf 26 -movflags +faststart loop-seamless.mp4
```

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

- [ ] Цепи — самый заметный движущийся элемент, движение плавное и «весомое»
- [ ] Логотип BX не «плывёт», буквы не меняют форму ни в одном кадре
- [ ] Нет вспышек, мерцаний и скачков экспозиции
- [ ] Дым только лёгкий, по кромкам, центр не забивает
- [ ] Камера не двигается, склеек нет
- [ ] Стык цикла незаметен
- [ ] Вес до 4 МБ, первый кадр совпадает с `poster`
- [ ] В зоне под карточкой формы ничего не мешает читать текст

Когда клип будет готов — пришлите, вставлю `<video>`, отключу GSAP-слои и настрою
`poster` и `prefers-reduced-motion`, чтобы картинка не грузилась дважды.
