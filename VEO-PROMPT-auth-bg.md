# Промпт для анимации фона (Gemini / Veo, image-to-video) — спокойный вариант

Фон для входа и регистрации: `uploads/bx-auth-bg-wide.jpg` (1344×756, десктоп)
и `uploads/bx-auth-bg-tall.jpg` (756×1344, телефон).

Бриф, под который написан промпт: **плавно, циклично, цепи двигаются, лёгкий дымок снизу и
сверху, не ярко, не пёстро**. Поэтому в тексте отдельно запрещены вспышки, мерцание,
плотный дым и смена экспозиции — именно из-за них прошлые версии выглядели «шумно».

Модель анимирует **загруженную картинку**, поэтому описываем не «что нарисовать»,
а **что и как в ней должно двигаться**.

---

## 1. Основной промпт — десктоп (16:9)

Копировать целиком, загрузив `bx-auth-bg-wide.jpg` первым кадром.

```
Image-to-video. Animate this exact poster. Keep the artwork, framing and the chrome "BX"
emblem identical in every frame — the letters never morph, never move out of place,
never change design.

MOOD: calm, dark, cinematic. Extremely subtle, barely perceptible motion.
No flashes, no flicker, no brightness pulses, no light bursts.

CHAINS: the chains crossing the frame swing slowly and smoothly, as if in a light draught;
the chain hanging under the emblem sways gently a few degrees around its top attachment point.
Motion is continuous, even and unhurried — never abrupt, no jerks, no rattling.

SMOKE: only two very faint wisps of red smoke — one creeping along the bottom edge of the frame,
one along the top edge. Low density, soft, semi-transparent, barely noticeable, drifting
horizontally at low speed. No thick smoke, no fire bursts, no spark storms.

LIGHT: constant low-key lighting. Keep the existing palette (deep red, black, steel).
Only a very slow subtle glint may travel along the metal.
No exposure change, no colour shift, no pulsing glow.

CAMERA: completely locked. No zoom, no push-in, no shake, no cuts, no scene change.

TECH: 8 seconds, cinematic 24 fps. Seamless loop — the last frame must match the first frame
so the clip repeats forever without a visible jump.
```

---

## 2. Тот же промпт — телефон (9:16)

Загрузить `bx-auth-bg-tall.jpg`. Отличается только композиционной оговоркой:

```
Image-to-video. Animate this exact poster. Keep the artwork, framing and the chrome "BX"
emblem identical in every frame — the letters never morph and never move out of place.

Compose for a vertical 9:16 frame. The upper third sits under a translucent form card:
keep that area calm and dark, with only a faint wisp of smoke creeping along the very top edge.
A second faint wisp creeps along the bottom edge.

MOOD: calm, dark, cinematic, extremely subtle motion — barely perceptible.
CHAINS: slow smooth swing, the hanging chain sways gently a few degrees around its top point,
no jerks, no rattling.
LIGHT: constant low-key lighting, existing deep red / black / steel palette, no flashes,
no pulsing glow, no exposure change.
CAMERA: completely locked, no zoom, no shake, no cuts.
TECH: 8 seconds, cinematic 24 fps, seamless loop — last frame matches the first frame.
```

---

## 3. Negative prompt (в поле «избегать», если оно есть)

```
flashes, strobe, flicker, brightness pulses, exposure change, colour grading shift,
thick heavy smoke, fire bursts, spark storm, ember explosion, camera shake, handheld camera,
zoom, dolly, cut, scene change, morphing letters, warping text, changing the BX design,
new objects, people, watermark, subtitles, speed ramp, fast motion
```

---

## 4. Если модель всё равно «переигрывает»

Добавьте в конец промпта одну из фраз — они весомо снижают амплитуду:

- `Motion strength: extremely low. Most of the frame stays still; only chains and thin edge smoke move.`
- `This is a background plate for a website: it must be quiet enough to sit behind text.`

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

**Бесшовный цикл.** Veo редко даёт идеальный стык — надёжнее собрать «палиндром»:
клип + его реверс = 16 секунд с идеальным переходом.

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

- [ ] Логотип BX не «плывёт», буквы не меняют форму ни в одном кадре
- [ ] Нет вспышек, мерцаний и скачков экспозиции
- [ ] Дым только лёгкий, по нижней и верхней кромке, не забивает центр
- [ ] Камера не двигается, склеек нет
- [ ] Стык цикла незаметен
- [ ] Вес до 4 МБ, первый кадр совпадает с `poster`
- [ ] В зоне под карточкой формы ничего не мешает читать текст

Когда клип будет готов — пришлите его, я вставлю `<video>`, отключу GSAP-слои и
настрою `poster` и `prefers-reduced-motion`, чтобы картинка не грузилась дважды.
