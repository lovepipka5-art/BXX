# vendor/ — локальные копии JS-библиотек

Здесь лежат только production-сборки (min/UMD) без исходников, карт и демо.
Все файлы подключены локально: GitHub Pages не зависит от доступности CDN,
страницы продолжают работать при блокировке внешних доменов.

| Папка | Версия | Файл | Лицензия | Роль на сайте |
| --- | --- | --- | --- | --- |
| `gsap/` | 3.15.1 | `gsap.min.js`, `ScrollTrigger.min.js`, `SplitText.min.js` | GreenSock Standard License (бесплатно, коммерческое использование разрешено) — https://gsap.com/standard-license | Анимационный движок, триггеры скролла, разрезание текста |
| `lenis/` | 1.3.30 | `lenis.min.js` | MIT | Инерционный плавный скролл на устройствах с мышью/трекпадом |
| `swiper/` | 11.2.10 | `swiper-bundle.min.js`, `swiper-bundle.min.css` | MIT | Свайп-карусели на узких экранах |
| `typed/` | 2.1.0 | `typed.umd.js` | MIT | Живая печатающаяся строка в герое главной |
| `toastify/` | 1.12.0 | `toastify.js`, `toastify.css` | MIT | Плашки-уведомления (`BX.toast`) |

## Как обновить библиотеку

```bash
# 1. Скачать свежую версию
npm pack gsap@latest            # или lenis / swiper / typed.js / toastify-js
tar -xzf gsap-x.y.z.tgz

# 2. Заменить только dist-файлы
cp package/dist/gsap.min.js package/dist/ScrollTrigger.min.js package/dist/SplitText.min.js vendor/gsap/

# 3. Поднять cache-busting версии в HTML (?v=... у arena-motion.js),
#    прогнать проверку и закоммитить оба шага.
```

## Правила

- Никаких `npm install` в корне проекта: это статический сайт, сборки нет.
- Не добавлять `.map`, `src/`, `examples/` — только то, что грузит браузер.
- При обновлении GSAP проверить, что `SplitText` по-прежнему входит в бесплатную
  поставку (с 3.13 — да, включая маски и `autoSplit`).
- Swiper держим на ветке 11.x: это последняя версия с готовой UMD-сборкой
  (`swiper-bundle.min.js`), которую можно подключать без бандлера.
