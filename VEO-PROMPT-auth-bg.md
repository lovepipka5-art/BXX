# Промпты для анимации фона (Gemini / Veo, image-to-video)

Фон для страниц входа и регистрации: `uploads/bx-auth-bg-wide.jpg` (1344×756, десктоп)
и `uploads/bx-auth-bg-tall.jpg` (756×1344, телефон).

Модель анимирует **загруженную картинку**, поэтому в промпте описываем не «что нарисовать»,
а **что и как в ней должно двигаться**.

---

## 1. Основной промпт — спокойный, под фон (рекомендую)

Английский лучше держит модель, чем русский. Копировать целиком.

```
Cinematic subtle animation of this exact poster, nothing redrawn.

SUBJECT: the chrome-and-black "BX" emblem hanging on steel chains in the centre stays
identical in shape, position and proportions — the letters never morph, never distort,
never change design.

MOTION — BACKGROUND:
red smoke and dust slowly rolling from left to right behind the emblem, thick and volumetric,
low speed, its density pulsing gently; embers and sparks rising upward with slight sideways
drift, fading as they climb; distant fire glow breathing in and out behind the logo.

MOTION — FOREGROUND CHAINS:
the heavy chains crossing the frame sway very slightly, as if pulled by a light draught,
with a subtle metallic glint travelling along the links; the chain hanging under the emblem
swings a few degrees around its top attachment point and settles.

LIGHTING:
red rim light on the chrome edges pulses slowly; the glow inside the emblem breathes;
occasional soft flare on polished metal; no colour shift, keep the palette deep red,
black and steel.

CAMERA:
locked-off camera, no cuts, no shake, no zoom. Optional very slow 2% push-in.
Parallax: smoke moves faster than the emblem and chains.

STYLE: photoreal 3D render, high detail, cinematic, 24 fps look, dark fantasy arena mood.
DURATION 8 seconds. Seamless loop: the last frame should match the first frame.
```

**Negative prompt / «избегать»:**

```
text changes, morphing or warping letters, changing the BX logo design, adding new objects,
adding people, camera shake, handheld camera, zoom, cut, scene change, flicker of the whole
image, colour grading change, watermark, subtitles, distorted chains, melting metal
```

---

## 2. Живой вариант — если хочется заметнее

Тот же файл, но заменить блок `MOTION` на:

```
MOTION: strong ember storm rising diagonally, sparks bursting out of the fire behind the
emblem, thick red smoke rolling in waves, the emblem swinging wider on its chains (3–5 degrees)
with a heavy metallic clink rhythm, the foregound chains rippling in a heat wave.
LIGHTING: quick fire flashes every 2–3 seconds light up the emblem edges.
```

Короткая версия целиком:

```
Animate this poster: heavy red smoke rolling behind the hanging chrome "BX" emblem, ember storm
rising, fire flashes pulsing on the metal edges, the emblem swinging 3–5 degrees on its chains,
foreground chains rippling in heat. Locked camera, no cuts, photoreal, cinematic, 8 seconds,
seamless loop, the emblem itself must stay identical, letters never morph.
```

---

## 3. Вертикальный вариант (для телефона, `bx-auth-bg-tall.jpg`)

Отличия только в композиции кадра — модель уже получит портрет:

```
Same animation as above, composed for a vertical 9:16 frame.
Keep the "BX" emblem centred in the lower-middle third of the frame, leave the upper third
calmer (it will sit under a translucent form card, so avoid busy motion there).
Embers rise through the whole frame; smoke drifts from left to right;
chains sway gently; locked camera; 8 seconds; seamless loop; letters never morph.
```

---

## 4. Настройки в Gemini / Flow (Veo)

| Параметр | Значение |
| --- | --- |
| Режим | Image → Video (загрузить JPG первым кадром) |
| Модель | Veo 3.1 Quality (для фона хватит и Fast) |
| Длительность | 8 с (максимум одного клипа; длиннее — склейка) |
| Формат | 16:9 для десктопа, 9:16 для телефона |
| Разрешение | 1080p, если доступно; иначе 720p — для фона хватает |
| Звук | выключить, звук не нужен |

**Бесшовный цикл.** Модель редко делает идеальный луп. Надёжный приём — «палиндром»:
берём 8 секунд, добавляем их же в обратном порядке, получаем 16 с с идеальным стыком.

```bash
# прямой + реверс + плавный стык
ffmpeg -i loop.mp4 -filter_complex \
 "[0:v]split[a][b];[b]reverse[r];[a][r]concat=n=2:v=1[out]" \
 -map "[out]" loop-seamless.mp4
```

Альтернатива — попросить в промпте «first frame equals last frame» и перегенерировать,
если стык всё равно виден.

---

## 5. Как вставить результат на сайт

Файлы: `uploads/bx-auth-bg-wide.mp4` (десктоп) и `uploads/bx-auth-bg-tall.mp4` (телефон),
H.264, целевой вес до 3–4 МБ на клип.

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

Что важно на телефоне: `muted` + `playsinline` (иначе iOS покажет свой плеер),
`preload="metadata"`, и всегда `poster` — пока видео грузится, виден ваш JPG.

---

## 6. Чек-лист приёмки клипа

- [ ] Логотип BX не «плывёт» и не меняет форму ни в одном кадре
- [ ] Нет склеек, рывков камеры и смены цветокора
- [ ] Дым и искры двигаются непрерывно, без «замираний»
- [ ] Стык цикла незаметен (палиндром или совпадающие кадры)
- [ ] Вес до 4 МБ, первый кадр совпадает с `poster`
- [ ] В тёмной зоне под карточкой формы нет ярких вспышек, мешающих читать текст

Когда клип будет готов — скиньте его, я вставлю `<video>`, уберу GSAP-слои и
настрою `poster`/`prefers-reduced-motion`, чтобы ничего не грузилось дважды.
