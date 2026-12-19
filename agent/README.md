# BX Agent — AI-инструменты на Arena API вместо подписок

У тебя на балансе **Arena API есть деньги** ($75 и любые будущие пополнения).
Значит, покупать подписку Claude Pro / ChatGPT Plus **не нужно**: любой
инструмент, который умеет указывать свой base URL и API-ключ, будет работать
за счёт этого баланса.

Ниже три способа — от «поставить и забыть» до своего агента в этом репозитории.

---

## Способ 1. Claude Code (рекомендуется, 0 своего кода)

Claude Code — официальный coding-агент Anthropic. По умолчанию он требует
подписку, **но** с кастомным base URL он работает на обычном API-ключе —
Arena это поддерживает официально.

```bash
# 1. Установка (Node.js >= 18)
npm install -g @anthropic-ai/claude-code

# 2. Подключение к Arena — официальный скрипт (сам создаст ключ и настроит):
curl -fsSL https://platform.arena.ai/setup.sh | bash

# 3. Запуск
claude
# внутри: /model — выбор модели, всё списывается с баланса Arena
```

Ручной вариант, если скрипт не подходит — `~/.claude/settings.json`:

```json
{
  "env": {
    "ANTHROPIC_BASE_URL": "https://api.arena.ai",
    "ANTHROPIC_AUTH_TOKEN": "<ТВОЙ_ARENA_КЛЮЧ>",
    "ANTHROPIC_DEFAULT_MODEL": "arena-auto"
  }
}
```

Модели для `ANTHROPIC_DEFAULT_MODEL` — со страницы Models в
[platform.arena.ai](https://platform.arena.ai) (`arena-auto` — универсальный
роутер, заточен под код).

---

## Способ 2. Codex CLI (OpenAI) или другие совместимые клиенты

```bash
npm install -g @openai/codex
```

`~/.codex/config.toml`:

```toml
model = "arena-auto"
model_provider = "arena"

[model_providers.arena]
name = "Arena"
base_url = "https://api.arena.ai/v1"
env_key = "ARENA_API_KEY"
```

```bash
export ARENA_API_KEY=sk-arena-...
codex
```

Тот же принцип у OpenCode (`npm i -g opencode-ai`), Cherry Studio, Cline,
Roo Code, Open WebUI: **base URL** `https://api.arena.ai/v1` + **ключ**.

---

## Способ 3. BX Agent — свой агент в этом репозитории

`agent/bx-agent.js` — «mini Claude Code» без зависимостей (нужен только
Node.js ≥ 18). Работает на Arena API, инструменты: `list_dir`, `read_file`,
`write_file`, `edit_file`, `bash`.

```bash
export ARENA_API_KEY=sk-arena-...      # ключ с platform.arena.ai

# одна задача
node agent/bx-agent.js "создай hello.txt с приветствием и проверь его через bash"

# или интерактивный режим
node agent/bx-agent.js
bx> рефакторинг файла arena-widgets.js: раздели mount и render
```

| Переменная | Назначение | По умолчанию |
| --- | --- | --- |
| `ARENA_API_KEY` | ключ Arena (обязательна, кроме selftest) | — |
| `ARENA_BASE_URL` | шлюз | `https://api.arena.ai/v1` |
| `ARENA_MODEL` | модель | `arena-auto` |
| `BX_AGENT_ROOT` | рабочая директория агента | текущая |
| `BX_AGENT_MOCK=1` | ответы без сети (для тестов) | выкл. |
| `BX_AGENT_MAX_STEPS` | лимит шагов цикла | `40` |

Тест (без сети и без ключа):

```bash
cd agent && npm test        # или: node bx-agent.js --selftest
```

---

## Важно про деньги и безопасность

- **Баланс — не подписка.** Каждый запрос списывает токены по цене провайдера
  (без наценки Arena). Дорогие модели (`claude-opus-5-5`, `gpt-6.x-astra`)
  жгут баланс быстро; для долгой работы бери дешёвые (deepseek-v4-flash,
  gemini flash) или `arena-auto`.
- **402 = деньги кончились** — пополнить баланс на platform.arena.ai.
- **Ключ — только в окружении или локальном конфиге** (`~/.claude/settings.json`,
  `~/.codex/config.toml`), никогда в git и в чат. Ключ, однажды отправленный
  в переписку, считается скомпрометированным: отзови его на странице API Keys
  и создай новый (setup-скрипт создаст его автоматически).
- **Arena API не генерирует картинки** (в документации только чат-эндпоинты) —
  для изображений на сайте используется Студия (`studio.html`) с бесплатным
  Pollinations-провайдером.
- Агент исполняет `bash` с правами твоего пользователя — запускай его только
  в доверенных проектах, как и любой другой coding-агент.
