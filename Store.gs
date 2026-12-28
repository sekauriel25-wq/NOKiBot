/**
 * NOKiBot — stockage et état.
 *
 * - Données persistantes par utilisateur : Propriétés du script, clé user_<chatId>.
 *   Limite Google Apps Script : 500 propriétés par script (documentée dans README.md).
 * - État temporaire (message d'assistance en attente, déduplication) : CacheService.
 */

/** Clé de propriété d'un utilisateur. */
function userKey_(chatId) {
  return 'user_' + String(chatId);
}

/** Lit l'état d'un utilisateur (valeurs par défaut si absent ou illisible). */
function getUser_(chatId) {
  var raw = PropertiesService.getScriptProperties().getProperty(userKey_(chatId));
  var user = {
    chatId: String(chatId),
    adult: false,
    denied: false,
    vip: '',
    points: CONFIG.START_POINTS
  };
  if (raw) {
    try {
      var parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        user.adult = parsed.adult === true;
        user.denied = parsed.denied === true;
        user.vip = typeof parsed.vip === 'string' ? parsed.vip : '';
        user.points = (typeof parsed.points === 'number' && isFinite(parsed.points))
          ? parsed.points
          : CONFIG.START_POINTS;
      }
    } catch (e) {
      // Enregistrement illisible : on repart des valeurs par défaut.
    }
  }
  return user;
}

/** Enregistre l'état d'un utilisateur. */
function saveUser_(user) {
  PropertiesService.getScriptProperties().setProperty(userKey_(user.chatId), JSON.stringify({
    adult: user.adult === true,
    denied: user.denied === true,
    vip: user.vip || '',
    points: user.points
  }));
}

/** Exécute une modification d'état sous verrou pour éviter les doubles débits. */
function withUserLock_(fn) {
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    return fn();
  } finally {
    lock.releaseLock();
  }
}

/** Indique qu'on attend un message d'assistance de ce chat. */
function setSupportPending_(chatId) {
  CacheService.getScriptCache().put('support_' + chatId, '1', CONFIG.SUPPORT_STATE_TTL_SECONDS);
}

/** Vrai si l'assistance attend un message de ce chat. */
function isSupportPending_(chatId) {
  return CacheService.getScriptCache().get('support_' + chatId) === '1';
}

/** Annule l'attente d'un message d'assistance. */
function clearSupportPending_(chatId) {
  CacheService.getScriptCache().remove('support_' + chatId);
}

/**
 * Déduplique les mises à jour Telegram (Telegram réessaie si la réponse tarde).
 * Retourne false si l'update a déjà été traité.
 */
function claimUpdate_(updateId) {
  if (updateId === undefined || updateId === null) return true;
  var cache = CacheService.getScriptCache();
  var key = 'update_' + updateId;
  if (cache.get(key)) return false;
  cache.put(key, '1', CONFIG.UPDATE_DEDUP_TTL_SECONDS);
  return true;
}
