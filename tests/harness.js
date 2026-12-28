'use strict';

/**
 * Harnais de test local pour NOKiBot.
 *
 * Charge les fichiers .gs dans un contexte Node (vm) en émulant les services
 * Google Apps Script utilisés par le bot : PropertiesService, CacheService,
 * LockService, UrlFetchApp, ContentService, Utilities, ScriptApp, console.
 * UrlFetchApp n'appelle jamais le réseau : il simule l'API Telegram Bot et
 * enregistre chaque appel pour les assertions.
 */

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');

const SOURCE_FILES = [
  'Config.gs',
  'Texts.gs',
  'Telegram.gs',
  'Store.gs',
  'Games.gs',
  'Handlers.gs',
  'Main.gs'
];

const DEFAULT_TOKEN = 'unit-test-token-000';
const DEFAULT_SECRET = 'unit-webhook-secret';

function clone(value) {
  return value === undefined ? undefined : JSON.parse(JSON.stringify(value));
}

function createBot(options = {}) {
  const token = options.token === undefined ? DEFAULT_TOKEN : options.token;
  const serviceUrl = options.serviceUrl === undefined
    ? 'https://script.google.com/macros/s/TEST_DEPLOYMENT_ID/exec'
    : options.serviceUrl;

  const state = {
    properties: clone(options.properties) || {},
    cache: new Map(),
    messages: [],
    calls: [],
    logs: [],
    webhook: null,
    commands: null,
    nextMessageId: 1,
    nextUpdateId: 1,
    nextCallbackId: 1
  };

  function handleTelegramApi(method, payload) {
    switch (method) {
      case 'sendMessage': {
        const id = state.nextMessageId++;
        state.messages.push({
          message_id: id,
          chatId: payload.chat_id,
          text: payload.text,
          keyboard: payload.reply_markup || null,
          edits: 0
        });
        return {
          ok: true,
          result: { message_id: id, chat: { id: payload.chat_id, type: 'private' }, text: payload.text }
        };
      }
      case 'editMessageText': {
        const record = state.messages.find((m) => m.message_id === payload.message_id);
        if (!record) {
          return { ok: false, description: 'Bad Request: message to edit not found' };
        }
        if (record.text === payload.text &&
            JSON.stringify(record.keyboard) === JSON.stringify(payload.reply_markup || null)) {
          return {
            ok: false,
            description: 'Bad Request: message is not modified: specified new message content and reply markup are exactly the same'
          };
        }
        record.text = payload.text;
        record.keyboard = payload.reply_markup || null;
        record.edits += 1;
        return {
          ok: true,
          result: { message_id: record.message_id, chat: { id: payload.chat_id, type: 'private' }, text: payload.text }
        };
      }
      case 'answerCallbackQuery':
        return { ok: true, result: true };
      case 'setWebhook':
        state.webhook = payload;
        return { ok: true, result: true, description: 'Webhook was set' };
      case 'setMyCommands':
        state.commands = payload;
        return { ok: true, result: true };
      case 'getWebhookInfo':
        return { ok: true, result: { url: state.webhook ? state.webhook.url : '' } };
      case 'getMe':
        return { ok: true, result: { id: 1000, is_bot: true, username: 'nokibot_test_bot' } };
      default:
        return { ok: true, result: true };
    }
  }

  const sandbox = {
    console: {
      log: (...args) => state.logs.push(args.join(' ')),
      warn: (...args) => state.logs.push(args.join(' ')),
      error: (...args) => state.logs.push(args.join(' '))
    },
    PropertiesService: {
      getScriptProperties() {
        return {
          getProperty(key) {
            return Object.prototype.hasOwnProperty.call(state.properties, key)
              ? state.properties[key]
              : null;
          },
          setProperty(key, value) {
            state.properties[key] = String(value);
          },
          deleteProperty(key) {
            delete state.properties[key];
          },
          getProperties() {
            return Object.assign({}, state.properties);
          }
        };
      }
    },
    CacheService: {
      getScriptCache() {
        return {
          get(key) {
            const entry = state.cache.get(key);
            if (!entry) return null;
            if (entry.expires < Date.now()) {
              state.cache.delete(key);
              return null;
            }
            return entry.value;
          },
          put(key, value, seconds) {
            state.cache.set(key, {
              value: String(value),
              expires: Date.now() + (seconds || 600) * 1000
            });
          },
          remove(key) {
            state.cache.delete(key);
          }
        };
      }
    },
    LockService: {
      getScriptLock() {
        return {
          waitLock() { return true; },
          tryLock() { return true; },
          releaseLock() {},
          hasLock() { return true; }
        };
      }
    },
    UrlFetchApp: {
      fetch(url, opts) {
        const prefix = 'https://api.telegram.org/bot' + token + '/';
        if (!url.startsWith(prefix)) {
          throw new Error('URL hors API Telegram dans le test : ' + url.replace(/bot[^/]+/, 'bot***'));
        }
        const method = url.slice(prefix.length);
        const payload = JSON.parse((opts && opts.payload) || '{}');
        state.calls.push({
          method,
          payload,
          options: {
            method: opts && opts.method,
            contentType: opts && opts.contentType,
            muteHttpExceptions: opts && opts.muteHttpExceptions
          }
        });
        const response = handleTelegramApi(method, payload);
        return {
          getContentText: () => JSON.stringify(response),
          getResponseCode: () => 200
        };
      }
    },
    ContentService: {
      createTextOutput(text) {
        const value = typeof text === 'string' ? text : String(text && text.content);
        return { getContent: () => value, content: value };
      }
    },
    Utilities: {
      getUuid() {
        return '11111111-2222-3333-4444-555555555555';
      }
    },
    ScriptApp: {
      getService() {
        return { getUrl: () => serviceUrl };
      }
    }
  };

  const context = vm.createContext(sandbox);
  for (const file of SOURCE_FILES) {
    const code = fs.readFileSync(path.join(ROOT, file), 'utf8');
    vm.runInContext(code, context, { filename: file });
  }

  function runInBot(code) {
    return vm.runInContext(code, context);
  }

  const bot = {
    state,
    context,
    run: runInBot,

    /** Force Math.random dans le contexte du bot (pour des manches déterministes). */
    setRandom(fn) {
      context.__random = fn;
      runInBot('Math.random = __random;');
    },

    /** Envoie une mise à jour via doPost comme le ferait Telegram. */
    doPost(params, update) {
      const event = {
        parameter: params || {},
        postData: { type: 'application/json', contents: JSON.stringify(update) }
      };
      const output = context.doPost(event);
      return output.getContent();
    },

    /** Envoie une mise à jour avec le bon secret de webhook. */
    post(update) {
      return bot.doPost({ s: state.properties.WEBHOOK_SECRET || '' }, update);
    },

    /** Message privé texte. */
    sendText(chatId, text, extra = {}) {
      const update = {
        update_id: state.nextUpdateId++,
        message: {
          message_id: state.nextMessageId++,
          from: { id: chatId, is_bot: false, first_name: 'Testeur', username: 'testeur' },
          chat: Object.assign({ id: chatId, type: 'private' }, extra.chat || {}),
          date: Math.floor(Date.now() / 1000),
          text
        }
      };
      if (extra.updateId !== undefined) update.update_id = extra.updateId;
      return bot.post(update);
    },

    /** Clic sur un bouton inline d'un message existant. */
    click(chatId, messageId, data) {
      const update = {
        update_id: state.nextUpdateId++,
        callback_query: {
          id: 'cb-' + state.nextCallbackId++,
          from: { id: chatId, is_bot: false, first_name: 'Testeur', username: 'testeur' },
          message: {
            message_id: messageId,
            chat: { id: chatId, type: 'private' },
            date: Math.floor(Date.now() / 1000),
            text: 'message'
          },
          data
        }
      };
      return bot.post(update);
    },

    messagesFor(chatId) {
      return state.messages.filter((m) => String(m.chatId) === String(chatId));
    },

    lastMessageFor(chatId) {
      const list = bot.messagesFor(chatId);
      return list.length ? list[list.length - 1] : null;
    },

    callsTo(method) {
      return state.calls.filter((c) => c.method === method);
    },

    /** Ouvre la session d'un adulte vérifié et retourne son message de menu. */
    startVerified(chatId) {
      bot.sendText(chatId, '/start');
      const gate = bot.lastMessageFor(chatId);
      bot.click(chatId, gate.message_id, 'age:yes');
      return bot.lastMessageFor(chatId);
    }
  };

  return bot;
}

/** Aplatit tous les boutons d'un clavier inline. */
function buttonsOf(message) {
  if (!message || !message.keyboard || !message.keyboard.inline_keyboard) return [];
  const rows = message.keyboard.inline_keyboard;
  const flat = [];
  for (const row of rows) {
    for (const button of row) flat.push(button);
  }
  return flat;
}

/** Liste des callback_data d'un message. */
function callbackDataOf(message) {
  return buttonsOf(message).map((b) => b.callback_data);
}

/** Texte concaténé de tous les boutons d'un message. */
function buttonsTextOf(message) {
  return buttonsOf(message).map((b) => b.text).join(' | ');
}

/** Lit l'état utilisateur stocké dans les Propriétés du script. */
function storedUser(bot, chatId) {
  const raw = bot.state.properties['user_' + chatId];
  return raw ? JSON.parse(raw) : null;
}

module.exports = {
  createBot,
  buttonsOf,
  callbackDataOf,
  buttonsTextOf,
  storedUser,
  SOURCE_FILES,
  DEFAULT_TOKEN,
  DEFAULT_SECRET,
  ROOT
};
