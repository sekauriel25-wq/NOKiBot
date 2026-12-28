/**
 * NOKiBot — point d'entrée webhook et fonctions d'installation.
 *
 * doPost reçoit les mises à jour Telegram envoyées à l'URL de déploiement
 * « Application web » ; l'URL contient un secret (?s=...) comparé à la
 * propriété WEBHOOK_SECRET. Sans secret valide, la requête est ignorée.
 */

function doPost(e) {
  try {
    var secret = getProperty_(PROP_KEYS.WEBHOOK_SECRET);
    if (!secret) {
      console.warn('WEBHOOK_SECRET manquant : mise à jour ignorée.');
      return ContentService.createTextOutput('ok');
    }
    var provided = (e && e.parameter && e.parameter.s) || '';
    if (provided !== secret) {
      return ContentService.createTextOutput('ok');
    }
    var body = e && e.postData && e.postData.contents;
    if (!body) return ContentService.createTextOutput('ok');
    var update = JSON.parse(body);
    if (claimUpdate_(update.update_id)) {
      handleUpdate_(update);
    }
  } catch (err) {
    console.error('doPost erreur : ' + (err && err.message ? err.message : err));
  }
  return ContentService.createTextOutput('ok');
}

function doGet() {
  return ContentService.createTextOutput('NOKiBot en ligne.');
}

/** Enregistre la liste des commandes du bot (menu Telegram). */
function setBotCommands_() {
  return telegramCall_('setMyCommands', {
    commands: [
      { command: 'start', description: 'Démarrer NOKiBot' },
      { command: 'menu', description: 'Ouvrir le menu principal' },
      { command: 'jeu', description: 'Jeu responsable' },
      { command: 'aide', description: 'Aide et commandes' },
      { command: 'annuler', description: 'Annuler l\'action en cours' }
    ],
    scope: { type: 'all_private_chats' }
  });
}

/** Installe le webhook Telegram avec le secret du script. */
function setWebhook_() {
  if (!getProperty_(PROP_KEYS.WEBHOOK_SECRET)) {
    setProperty_(PROP_KEYS.WEBHOOK_SECRET, Utilities.getUuid().replace(/-/g, ''));
  }
  // WEBAPP_URL est prioritaire : permet d'utiliser l'URL /exec copiée lors du déploiement
  // (depuis l'éditeur, ScriptApp.getService().getUrl() peut renvoyer une URL /dev).
  var baseUrl = getProperty_(PROP_KEYS.WEBAPP_URL) || ScriptApp.getService().getUrl();
  if (!baseUrl) {
    throw new Error('Déploie d\'abord l\'application web (voir README.md) puis relance cette fonction.');
  }
  var secret = getProperty_(PROP_KEYS.WEBHOOK_SECRET);
  var webhookUrl = baseUrl + (baseUrl.indexOf('?') === -1 ? '?' : '&') + 's=' + encodeURIComponent(secret);
  var res = telegramCall_('setWebhook', {
    url: webhookUrl,
    allowed_updates: ['message', 'callback_query'],
    drop_pending_updates: false
  });
  if (!res.ok) {
    throw new Error('Échec de setWebhook : ' + (res.description || 'erreur inconnue'));
  }
  return res;
}

/** Supprime le webhook Telegram. */
function deleteWebhook() {
  return telegramCall_('setWebhook', { url: '' });
}

/** Interroge l'état du webhook. */
function getWebhookInfo() {
  return telegramCall_('getWebhookInfo', {});
}

/**
 * Fonction à exécuter dans l'éditeur APRÈS avoir déployé l'application web :
 * installe le webhook et la liste des commandes.
 */
function installBot() {
  setWebhook_();
  setBotCommands_();
  return 'NOKiBot installé : webhook et commandes configurés.';
}

/** Affiche quelles propriétés sont présentes (jamais leur valeur). */
function statusConfiguration() {
  var keys = [
    PROP_KEYS.TOKEN,
    PROP_KEYS.WEBHOOK_SECRET,
    PROP_KEYS.WEBAPP_URL,
    PROP_KEYS.ADMIN_CHAT_ID,
    PROP_KEYS.SUPPORT_USERNAME,
    PROP_KEYS.OFFERS_TEXT,
    PROP_KEYS.VIP_PRICE,
    PROP_KEYS.VIP_DETAILS
  ];
  var lines = keys.map(function (k) {
    return k + ' : ' + (getProperty_(k) ? 'défini' : 'absent');
  });
  var text = lines.join('\n');
  console.log(text);
  return text;
}
