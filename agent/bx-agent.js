#!/usr/bin/env node
/* ============================================================================
   BX AGENT — coding-агент на Arena API, «mini Claude Code» без подписок
   Файл: agent/bx-agent.js

   Работает на балансе Arena API (https://api.arena.ai/v1): ключ только из
   переменной окружения ARENA_API_KEY, в код и в git он не попадает.

   Инструменты агента: list_dir, read_file, write_file, edit_file, bash.
   Никаких зависимостей — только Node.js >= 18 (нужен глобальный fetch).

   Запуск:
     export ARENA_API_KEY=sk-arena-...        # ключ с platform.arena.ai
     node agent/bx-agent.js "создай файл hello.txt с текстом привет"
     node agent/bx-agent.js                   # режим REPL

   Тест без сети и без ключа:
     node agent/bx-agent.js --selftest

   Переменные окружения:
     ARENA_API_KEY    — ключ Arena API (обязателен, кроме selftest/mock)
     ARENA_BASE_URL   — по умолчанию https://api.arena.ai/v1
     ARENA_MODEL      — по умолчанию arena-auto (роутер Arena, заточен под код)
     BX_AGENT_ROOT    — рабочая директория (по умолчанию текущая)
     BX_AGENT_MOCK=1  — мок-режим: ответы модели заготовлены, сеть не нужна
     BX_AGENT_MAX_STEPS — лимит шагов цикла (по умолчанию 40)
   ========================================================================== */

'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const readline = require('readline');
const { execSync } = require('child_process');

/* --- Конфигурация ---------------------------------------------------------- */

const ROOT = path.resolve(process.env.BX_AGENT_ROOT || process.cwd());
const BASE_URL = String(process.env.ARENA_BASE_URL || 'https://api.arena.ai/v1').replace(/\/+$/, '');
const MODEL = process.env.ARENA_MODEL || 'arena-auto';

/* Ключ из окружения: убираем пробелы/переносы по краям и случайные кавычки —
   типичные причины «ключ точно верный, а 401». */
function normalizeKey(raw) {
  let key = String(raw == null ? '' : raw).trim();
  if ((key.startsWith('"') && key.endsWith('"')) || (key.startsWith("'") && key.endsWith("'"))) {
    key = key.slice(1, -1).trim();
  }
  return key;
}

const API_KEY = normalizeKey(process.env.ARENA_API_KEY);

/* Маска ключа для отладки: показывает начало/конец и длину, но не весь ключ. */
function keyFingerprint(key) {
  if (!key) return 'не задан';
  if (key.length < 16) return 'подозрительно короткий (' + key.length + ' симв.)';
  return key.slice(0, 10) + '…' + key.slice(-4) + ' (' + key.length + ' симв.)';
}
const MOCK = process.env.BX_AGENT_MOCK === '1';
const MAX_STEPS = Number(process.env.BX_AGENT_MAX_STEPS) > 0 ? Number(process.env.BX_AGENT_MAX_STEPS) : 40;
const TOOL_OUTPUT_LIMIT = 6000;

const SYSTEM_PROMPT = [
  'Ты — BX Agent, coding-агент, работающий в терминале. Рабочая директория: ' + ROOT + '.',
  'Ты работаешь только через предоставленные инструменты: list_dir, read_file, write_file, edit_file, bash.',
  'Правила:',
  '1. Прежде чем менять файл, прочитай его через read_file.',
  '2. edit_file требует, чтобы old_text встречался ровно один раз — иначе уточни контекст.',
  '3. Не выходи за пределы рабочей директории; не удаляй файлы без явной задачи.',
  '4. bash выполняется локально: используй для проверок (node --check, тесты), избегай долгих и разрушительных команд.',
  '5. Отвечай по-русски и коротко: что сделал и какой результат.',
  '6. Когда задача выполнена, дай краткий итог (3–5 строк) без новых вызовов инструментов.'
].join('\n');

/* --- Инструменты (OpenAI function calling) --------------------------------- */

const TOOLS = [
  {
    type: 'function',
    function: {
      name: 'list_dir',
      description: 'Показать содержимое директории в рабочей директории агента.',
      parameters: {
        type: 'object',
        properties: { path: { type: 'string', description: 'Путь к директории относительно корня, "." — корень' } },
        required: ['path']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'read_file',
      description: 'Прочитать текстовый файл. Возвращает строки с номерами.',
      parameters: {
        type: 'object',
        properties: {
          path: { type: 'string', description: 'Путь к файлу относительно корня' },
          offset: { type: 'integer', description: 'Начальная строка (с 1)' },
          limit: { type: 'integer', description: 'Максимум строк (по умолчанию 400)' }
        },
        required: ['path']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'write_file',
      description: 'Записать файл целиком (создать или перезаписать), родительские директории создаются.',
      parameters: {
        type: 'object',
        properties: {
          path: { type: 'string', description: 'Путь к файлу относительно корня' },
          content: { type: 'string', description: 'Полное содержимое файла' }
        },
        required: ['path', 'content']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'edit_file',
      description: 'Точечная замена в файле: old_text должен встретиться ровно один раз.',
      parameters: {
        type: 'object',
        properties: {
          path: { type: 'string', description: 'Путь к файлу относительно корня' },
          old_text: { type: 'string', description: 'Что заменить (точное совпадение)' },
          new_text: { type: 'string', description: 'Чем заменить' }
        },
        required: ['path', 'old_text', 'new_text']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'bash',
      description: 'Выполнить shell-команду в рабочей директории (таймаут 30 с).',
      parameters: {
        type: 'object',
        properties: { command: { type: 'string', description: 'Команда для shell' } },
        required: ['command']
      }
    }
  }
];

/* --- Хелперы --------------------------------------------------------------- */

function clip(text, limit) {
  const s = String(text == null ? '' : text);
  if (s.length <= limit) return s;
  const half = Math.floor((limit - 40) / 2);
  return s.slice(0, half) + '\n… [обрезано ' + (s.length - half * 2) + ' символов] …\n' + s.slice(-half);
}

function resolveInRoot(p) {
  const abs = path.resolve(ROOT, String(p == null ? '' : p));
  const rel = path.relative(ROOT, abs);
  if (rel.startsWith('..') || path.isAbsolute(rel)) {
    throw new Error('путь вне рабочей директории: ' + p);
  }
  return abs;
}

function fail(message) {
  return 'ОШИБКА: ' + message;
}

/* --- Реализация инструментов ----------------------------------------------- */

function toolListDir(args) {
  const dir = resolveInRoot(args.path || '.');
  if (!fs.existsSync(dir)) throw new Error('директория не найдена: ' + args.path);
  const stat = fs.statSync(dir);
  if (!stat.isDirectory()) throw new Error('не директория: ' + args.path);
  const entries = fs.readdirSync(dir, { withFileTypes: true })
    .sort((a, b) => (b.isDirectory() - a.isDirectory()) || a.name.localeCompare(b.name));
  if (!entries.length) return '(пусто)';
  return entries.map((e) => (e.isDirectory() ? 'd ' : 'f ') + e.name).join('\n');
}

function toolReadFile(args) {
  const file = resolveInRoot(args.path);
  if (!fs.existsSync(file)) throw new Error('файл не найден: ' + args.path);
  const all = fs.readFileSync(file, 'utf8').split('\n');
  const offset = Number(args.offset) > 0 ? Math.floor(Number(args.offset)) : 1;
  const limit = Number(args.limit) > 0 ? Math.floor(Number(args.limit)) : 400;
  const slice = all.slice(offset - 1, offset - 1 + limit);
  return slice.map((line, i) => String(offset + i).padStart(5) + ' | ' + line).join('\n');
}

function toolWriteFile(args) {
  const file = resolveInRoot(args.path);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const content = String(args.content == null ? '' : args.content);
  fs.writeFileSync(file, content, 'utf8');
  return 'Записано ' + Buffer.byteLength(content, 'utf8') + ' байт: ' + args.path;
}

function toolEditFile(args) {
  const file = resolveInRoot(args.path);
  if (!fs.existsSync(file)) throw new Error('файл не найден: ' + args.path);
  const text = fs.readFileSync(file, 'utf8');
  const oldText = String(args.old_text == null ? '' : args.old_text);
  const newText = String(args.new_text == null ? '' : args.new_text);
  if (!oldText) throw new Error('old_text пустой');
  const first = text.indexOf(oldText);
  if (first === -1) throw new Error('old_text не найден в файле ' + args.path);
  if (text.indexOf(oldText, first + 1) !== -1) throw new Error('old_text встречается несколько раз — уточни контекст');
  fs.writeFileSync(file, text.slice(0, first) + newText + text.slice(first + oldText.length), 'utf8');
  return 'Обновлено: ' + args.path;
}

function toolBash(args) {
  const command = String(args.command == null ? '' : args.command).trim();
  if (!command) throw new Error('пустая команда');
  try {
    const out = execSync(command, {
      cwd: ROOT,
      timeout: 30000,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      maxBuffer: 4 * 1024 * 1024
    });
    return (out || '(без вывода)').trim() || '(без вывода)';
  } catch (error) {
    const parts = [];
    if (error.stdout) parts.push(String(error.stdout).trim());
    if (error.stderr) parts.push(String(error.stderr).trim());
    if (error.signal) parts.push('сигнал: ' + error.signal);
    return fail('команда завершилась с ошибкой (exit ' + (error.status == null ? '?' : error.status) + ')' +
      (parts.length ? ':\n' + parts.join('\n') : ''));
  }
}

const TOOL_IMPL = {
  list_dir: toolListDir,
  read_file: toolReadFile,
  write_file: toolWriteFile,
  edit_file: toolEditFile,
  bash: toolBash
};

function runTool(name, rawArgs) {
  const impl = TOOL_IMPL[name];
  if (!impl) return fail('неизвестный инструмент: ' + name);
  let args;
  try {
    args = JSON.parse(rawArgs || '{}');
  } catch (error) {
    return fail('аргументы не являются корректным JSON: ' + error.message);
  }
  try {
    return clip(impl(args), TOOL_OUTPUT_LIMIT);
  } catch (error) {
    return fail(error.message);
  }
}

/* --- Мок-режим (тесты без сети) -------------------------------------------- */

function mockReply(messages) {
  const assistantTurns = messages.filter((m) => m.role === 'assistant').length;
  if (assistantTurns === 0) {
    return {
      role: 'assistant',
      content: '',
      tool_calls: [{
        id: 'call_mock_1',
        type: 'function',
        function: {
          name: 'write_file',
          arguments: JSON.stringify({ path: 'agent-selftest.txt', content: 'ok' })
        }
      }]
    };
  }
  return { role: 'assistant', content: 'SELFTEST OK: файл agent-selftest.txt создан через инструмент write_file.' };
}

/* --- Вызов модели ---------------------------------------------------------- */

async function chat(messages) {
  if (MOCK) {
    await new Promise((r) => setTimeout(r, 5));
    return mockReply(messages);
  }

  let response;
  try {
    response = await fetch(BASE_URL + '/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + API_KEY
      },
      body: JSON.stringify({
        model: MODEL,
        messages: messages,
        tools: TOOLS,
        tool_choice: 'auto',
        temperature: 0.2
      })
    });
  } catch (error) {
    throw new Error('сеть недоступна или base URL не отвечает (' + BASE_URL + '): ' + error.message);
  }

  if (!response.ok) {
    const body = clip(await response.text(), 500);
    if (response.status === 401 || response.status === 403) throw new Error(
      'ключ отклонён (' + response.status + '). Проверь по шагам: ' +
      '1) echo -n "$ARENA_API_KEY" | wc -c — длина; 2) curl -sS ' + BASE_URL + '/models -H "Authorization: Bearer $ARENA_API_KEY" — жив ли ключ; ' +
      '3) создай новый ключ на platform.arena.ai → API Keys и сравни маску выше с началом/концом нового ключа. ' + body
    );
    if (response.status === 402) throw new Error('недостаточно средств на балансе Arena API (402). ' + body);
    if (response.status === 429) throw new Error('лимит запросов (429) — подожди и повтори. ' + body);
    throw new Error('HTTP ' + response.status + ': ' + body);
  }

  const data = await response.json();
  const message = data && data.choices && data.choices[0] && data.choices[0].message;
  if (!message) throw new Error('неожиданный ответ модели: нет choices[0].message');
  return message;
}

/* --- Основной цикл --------------------------------------------------------- */

function briefArgs(raw) {
  try {
    const args = JSON.parse(raw || '{}');
    const keys = Object.keys(args);
    return keys.map((k) => {
      const v = String(args[k]);
      return k + '=' + (v.length > 60 ? v.slice(0, 57) + '…' : v);
    }).join(', ');
  } catch (error) {
    return String(raw || '').slice(0, 80);
  }
}

async function runTask(task, io) {
  const messages = [
    { role: 'system', content: SYSTEM_PROMPT },
    { role: 'user', content: task }
  ];

  for (let step = 0; step < MAX_STEPS; step++) {
    const message = await chat(messages);

    if (message.content) {
      io.say(String(message.content).trim());
    }

    if (message.tool_calls && message.tool_calls.length) {
      messages.push({
        role: 'assistant',
        content: message.content || '',
        tool_calls: message.tool_calls
      });

      for (const call of message.tool_calls) {
        const name = call.function && call.function.name;
        const rawArgs = call.function && call.function.arguments;
        io.say('→ ' + name + ' — ' + briefArgs(rawArgs));
        const result = runTool(name, rawArgs);
        if (result.startsWith('ОШИБКА')) io.say('  ✗ ' + clip(result, 220));
        else io.say('  ✓ ' + clip(result.split('\n')[0], 160));
        messages.push({ role: 'tool', tool_call_id: call.id, content: result });
      }
      continue;
    }

    messages.push({ role: 'assistant', content: message.content || '' });
    return message.content || '(без текстового ответа)';
  }

  throw new Error('достигнут лимит шагов (' + MAX_STEPS + ') — задача не завершена');
}

/* --- CLI ------------------------------------------------------------------- */

function makeIo(prefix) {
  return {
    say(text) {
      process.stdout.write((prefix || '') + text + '\n');
    }
  };
}

function requireKey() {
  if (MOCK || API_KEY) return;
  console.error([
    'Не задан ARENA_API_KEY.',
    '',
    '1. Возьми ключ на https://platform.arena.ai (API Keys) — он списывает',
    '   деньги с баланса Arena API, отдельная подписка не нужна.',
    '2. Задай его в окружении (не в файле репозитория):',
    '',
    '     export ARENA_API_KEY=sk-arena-...',
    '',
    '3. Запусти снова: node agent/bx-agent.js "твоя задача"'
  ].join('\n'));
  process.exit(1);
}

async function repl() {
  console.log('BX Agent · модель: ' + MODEL + ' · корень: ' + ROOT);
  console.log('Ключ: ' + (MOCK ? 'мок-режим' : keyFingerprint(API_KEY)));
  console.log('Команды: /reset — очистить контекст, /exit — выход.\n');

  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  const prompt = () => rl.setPrompt('bx> ');
  prompt();

  const io = makeIo('');
  let busy = false;

  rl.on('line', async (line) => {
    const task = line.trim();
    if (!task) { prompt(); return; }
    if (busy) return;
    if (task === '/exit' || task === '/quit') { rl.close(); return; }
    if (task === '/reset') { console.log('Контекст очищен. Опиши задачу заново.'); prompt(); return; }

    busy = true;
    try {
      await runTask(task, io);
    } catch (error) {
      console.error('✗ ' + error.message);
    }
    busy = false;
    prompt();
  });

  rl.on('close', () => process.exit(0));
}

async function selftest() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bx-agent-'));
  const root = path.resolve(dir);
  console.log('selftest: рабочая директория ' + root);

  // ROOT вычисляется при старте процесса — гоняем задачу дочерним процессом.
  const { status } = require('child_process').spawnSync(process.execPath, [__filename, 'создай файл agent-selftest.txt'], {
    env: Object.assign({}, process.env, { BX_AGENT_MOCK: '1', BX_AGENT_ROOT: root }),
    encoding: 'utf8'
  });

  const file = path.join(root, 'agent-selftest.txt');
  const ok = status === 0 && fs.existsSync(file) && fs.readFileSync(file, 'utf8') === 'ok';
  if (ok) {
    console.log('SELFTEST PASS');
    process.exit(0);
  }
  console.error('SELFTEST FAIL (exit=' + status + ', file=' + fs.existsSync(file) + ')');
  process.exit(1);
}

async function main() {
  const argv = process.argv.slice(2);

  if (argv.includes('--help') || argv.includes('-h')) {
    console.log([
      'BX Agent — coding-агент на Arena API (без подписок Claude/OpenAI)',
      '',
      'Использование:',
      '  node agent/bx-agent.js "задача"    — выполнить задачу один раз',
      '  node agent/bx-agent.js             — режим REPL',
      '  node agent/bx-agent.js --selftest  — тест без сети и ключа',
      '',
      'Переменные окружения: ARENA_API_KEY, ARENA_BASE_URL, ARENA_MODEL,',
      'BX_AGENT_ROOT, BX_AGENT_MOCK, BX_AGENT_MAX_STEPS. Подробности — agent/README.md.'
    ].join('\n'));
    return;
  }

  if (argv.includes('--selftest')) {
    await selftest();
    return;
  }

  requireKey();

  const task = argv.filter((a) => !a.startsWith('--')).join(' ').trim();
  const io = makeIo('');

  console.log('ключ: ' + keyFingerprint(API_KEY) + ' · модель: ' + MODEL + ' · шлюз: ' + BASE_URL);

  if (!task) {
    await repl();
    return;
  }

  try {
    await runTask(task, io);
  } catch (error) {
    console.error('✗ ' + error.message);
    process.exit(1);
  }
}

main().catch((error) => {
  console.error('✗ ' + (error && error.message ? error.message : error));
  process.exit(1);
});
