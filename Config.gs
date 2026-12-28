/**
 * NOKiBot — configuration centrale.
 *
 * Aucun secret n'est écrit dans le code : le jeton Telegram et le secret du
 * webhook sont lus dans les Propriétés du script (Paramètres du projet >
 * Propriétés du script). Voir README.md pour la liste complète.
 */

var CONFIG = {
  MIN_AGE: 18,
  START_POINTS: 1000,
  AVIATOR_STAKE: 50,
  PENALTY_REWARD: 100,
  // Durée de validité de l'état temporaire de l'assistance (15 minutes).
  SUPPORT_STATE_TTL_SECONDS: 900,
  // Durée de déduplication des mises à jour Telegram (6 heures, max CacheService).
  UPDATE_DEDUP_TTL_SECONDS: 21600
};

var PROP_KEYS = {
  TOKEN: 'TELEGRAM_BOT_TOKEN',
  WEBHOOK_SECRET: 'WEBHOOK_SECRET',
  WEBAPP_URL: 'WEBAPP_URL',
  ADMIN_CHAT_ID: 'ADMIN_CHAT_ID',
  SUPPORT_USERNAME: 'SUPPORT_USERNAME',
  OFFERS_TEXT: 'OFFERS_TEXT',
  VIP_PRICE: 'VIP_PRICE',
  VIP_DETAILS: 'VIP_DETAILS'
};

/** Lit une propriété de script (chaîne vide si absente). */
function getProperty_(key) {
  var value = PropertiesService.getScriptProperties().getProperty(key);
  return value === null || value === undefined ? '' : String(value).trim();
}

/** Écrit une propriété de script. */
function setProperty_(key, value) {
  PropertiesService.getScriptProperties().setProperty(key, String(value));
}

/** Retourne le jeton du bot ou lève une erreur explicite s'il manque. */
function getToken_() {
  var token = getProperty_(PROP_KEYS.TOKEN);
  if (!token) {
    throw new Error('Configuration manquante : renseigne la propriété ' + PROP_KEYS.TOKEN + ' (voir README.md).');
  }
  return token;
}

/** Identifiant du chat administrateur (peut être vide tant que non configuré). */
function getAdminChatId_() {
  return getProperty_(PROP_KEYS.ADMIN_CHAT_ID);
}
