/**
 * NOKiBot — appels à l'API Telegram Bot.
 * Le jeton est ajouté à l'URL au moment de l'appel uniquement : il n'est jamais
 * journalisé, ni renvoyé dans les messages, ni stocké ailleurs que dans les
 * propriétés du script.
 */

/**
 * Appelle une méthode de l'API Telegram Bot.
 * @param {string} method Nom de la méthode (ex. sendMessage).
 * @param {Object} payload Corps JSON de la requête.
 * @return {Object} Réponse JSON de Telegram.
 */
function telegramCall_(method, payload) {
  var url = 'https://api.telegram.org/bot' + getToken_() + '/' + method;
  var response = UrlFetchApp.fetch(url, {
    method: 'post',
    contentType: 'application/json',
    payload: JSON.stringify(payload || {}),
    muteHttpExceptions: true
  });
  var raw = response.getContentText();
  var data;
  try {
    data = JSON.parse(raw);
  } catch (e) {
    data = { ok: false, description: 'Réponse non JSON de Telegram' };
  }
  if (!data.ok) {
    console.warn('Telegram ' + method + ' en échec : ' + (data.description || 'erreur inconnue'));
  }
  return data;
}

/**
 * Envoie un message texte (sans parse_mode pour éviter tout souci d'échappement).
 */
function sendMessage_(chatId, text, keyboard) {
  return telegramCall_('sendMessage', {
    chat_id: chatId,
    text: text,
    reply_markup: keyboard || undefined,
    disable_web_page_preview: true
  });
}

/**
 * Modifie un message existant.
 */
function editMessage_(chatId, messageId, text, keyboard) {
  return telegramCall_('editMessageText', {
    chat_id: chatId,
    message_id: messageId,
    text: text,
    reply_markup: keyboard || undefined,
    disable_web_page_preview: true
  });
}

/**
 * Affiche un écran en modifiant le message d'origine si possible,
 * sinon envoie un nouveau message.
 */
function editOrSend_(chatId, messageId, text, keyboard) {
  if (messageId) {
    var edited = editMessage_(chatId, messageId, text, keyboard);
    if (edited && edited.ok) return edited;
    if (edited && /message is not modified/i.test(edited.description || '')) return edited;
  }
  return sendMessage_(chatId, text, keyboard);
}

/**
 * Répond à un callback_query pour arrêter l'indicateur de chargement.
 */
function answerCallback_(callbackQueryId, text, showAlert) {
  if (!callbackQueryId) return null;
  return telegramCall_('answerCallbackQuery', {
    callback_query_id: callbackQueryId,
    text: text || undefined,
    show_alert: !!showAlert
  });
}

/** Construit un bouton inline. */
function button_(text, callbackData) {
  return { text: text, callback_data: callbackData };
}

/** Construit un clavier inline à partir de lignes de boutons. */
function keyboard_(rows) {
  return { inline_keyboard: rows || [] };
}

/** Bouton de retour au menu principal. */
function backButton_() {
  return button_('⬅️ Menu principal', 'm:home');
}

// --- Claviers principaux ---

function ageGateKeyboard_() {
  return keyboard_([
    [button_('✅ J\'ai 18 ans ou plus', 'age:yes')],
    [button_('❌ J\'ai moins de 18 ans', 'age:no')]
  ]);
}

function mainMenuKeyboard_() {
  return keyboard_([
    [button_('✈️ Aviator (démo)', 'm:aviator'), button_('⚽ Penalty Shoot (démo)', 'm:penalty')],
    [button_('🎁 Offres et promotions', 'm:offers'), button_('💎 Adhésion VIP', 'm:vip')],
    [button_('🆘 Assistance', 'm:support'), button_('🛡️ Jeu responsable', 'm:rg')]
  ]);
}

function aviatorKeyboard_() {
  return keyboard_([
    [button_('🎯 Objectif x1,5', 'av:15'), button_('🎯 Objectif x2', 'av:20'), button_('🎯 Objectif x3', 'av:30')],
    [backButton_()]
  ]);
}

function penaltyKeyboard_() {
  return keyboard_([
    [button_('⬅️ Gauche', 'ps:g'), button_('⬆️ Centre', 'ps:c'), button_('➡️ Droite', 'ps:r')],
    [backButton_()]
  ]);
}

function offersKeyboard_() {
  return keyboard_([[backButton_()]]);
}

function vipKeyboard_() {
  return keyboard_([
    [button_('📨 Demander l\'adhésion VIP', 'vip:req')],
    [backButton_()]
  ]);
}

function supportKeyboard_() {
  return keyboard_([
    [button_('✍️ Écrire à l\'assistance', 'sup:write')],
    [backButton_()]
  ]);
}

function supportCancelKeyboard_() {
  return keyboard_([[button_('❌ Annuler', 'sup:cancel')]]);
}

function responsibleKeyboard_() {
  return keyboard_([[backButton_()]]);
}
