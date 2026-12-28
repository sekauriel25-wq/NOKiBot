/**
 * NOKiBot — routage des mises à jour Telegram (messages, commandes, boutons).
 * Toutes les portes d'entrée vérifient la confirmation 18+ avant le menu.
 */

/** Point d'entrée unique pour une mise à jour Telegram. */
function handleUpdate_(update) {
  if (!update || typeof update !== 'object') return;
  if (update.callback_query) {
    handleCallbackQuery_(update.callback_query);
  } else if (update.message) {
    handleMessage_(update.message);
  }
}

/** Seuls les chats privés sont pris en charge. */
function isPrivateChatEntity_(entity) {
  return !!(entity && entity.chat && entity.chat.type === 'private');
}

/** Envoie l'écran de vérification d'âge. */
function sendGate_(chatId) {
  sendMessage_(chatId, gateText_(), ageGateKeyboard_());
}

/** Traite un message texte ou une commande. */
function handleMessage_(message) {
  if (!isPrivateChatEntity_(message)) return;
  var chatId = message.chat.id;
  var text = typeof message.text === 'string' ? message.text.trim() : '';
  var username = (message.from && message.from.username) || '';
  var user = getUser_(chatId);

  if (text && text.charAt(0) === '/') {
    handleCommand_(chatId, text, username);
    return;
  }

  // Message libre : s'il est attendu par l'assistance, on le transmet.
  if (text && isSupportPending_(chatId)) {
    handleSupportMessage_(chatId, text, username);
    return;
  }

  if (user.denied) {
    sendMessage_(chatId, deniedText_());
    return;
  }
  if (!user.adult) {
    sendGate_(chatId);
    return;
  }
  sendMessage_(chatId, fallbackText_(), mainMenuKeyboard_());
}

/** Traite une commande /xxx. */
function handleCommand_(chatId, text, username) {
  var parts = text.split(/\s+/);
  var cmd = parts[0].toLowerCase().replace(/@.*$/, '');

  // Toute commande annule une écriture d'assistance en cours.
  clearSupportPending_(chatId);

  if (handleAdminCommand_(chatId, cmd, parts)) return;

  if (cmd === '/start') {
    var user = getUser_(chatId);
    if (user.denied) {
      sendMessage_(chatId, deniedText_());
      return;
    }
    if (!user.adult) {
      sendGate_(chatId);
      return;
    }
    sendMessage_(chatId, welcomeText_(), mainMenuKeyboard_());
    return;
  }

  var current = getUser_(chatId);
  if (current.denied) {
    sendMessage_(chatId, deniedText_());
    return;
  }
  if (!current.adult) {
    sendGate_(chatId);
    return;
  }

  switch (cmd) {
    case '/menu':
      sendMessage_(chatId, welcomeText_(), mainMenuKeyboard_());
      return;
    case '/jeu':
    case '/responsable':
      sendMessage_(chatId, responsibleText_(), responsibleKeyboard_());
      return;
    case '/aide':
    case '/help':
      sendMessage_(chatId, helpText_(), mainMenuKeyboard_());
      return;
    case '/annuler':
      sendMessage_(chatId, '✅ Action annulée.\n\n' + menuText_(), mainMenuKeyboard_());
      return;
    default:
      sendMessage_(chatId, '❓ Commande inconnue. Envoie /aide pour la liste des commandes.', mainMenuKeyboard_());
  }
}

/** Traite un clic sur un bouton inline. */
function handleCallbackQuery_(cq) {
  answerCallback_(cq.id);

  if (!cq.message || !cq.message.chat || cq.message.chat.type !== 'private') return;
  var chatId = cq.message.chat.id;
  var messageId = cq.message.message_id;
  var data = cq.data || '';
  var username = (cq.from && cq.from.username) || '';
  var user = getUser_(chatId);

  // Un refus reste définitif jusqu'à ce que l'administrateur réinitialise l'accès
  // (/unblock) : un ancien bouton « J'ai 18 ans ou plus » ne doit pas débloquer.
  if (user.denied) {
    editOrSend_(chatId, messageId, deniedText_());
    return;
  }

  if (data === 'age:yes') {
    withUserLock_(function () {
      var u = getUser_(chatId);
      u.adult = true;
      u.denied = false;
      saveUser_(u);
    });
    editOrSend_(chatId, messageId, welcomeText_(), mainMenuKeyboard_());
    return;
  }
  if (data === 'age:no') {
    withUserLock_(function () {
      var u = getUser_(chatId);
      u.adult = false;
      u.denied = true;
      saveUser_(u);
    });
    editOrSend_(chatId, messageId, deniedText_());
    return;
  }

  // Toutes les autres actions exigent une majorité confirmée.
  if (!user.adult) {
    editOrSend_(chatId, messageId, gateText_(), ageGateKeyboard_());
    return;
  }

  // Quitter l'écran Assistance annule une éventuelle écriture en attente.
  if (data !== 'sup:write') {
    clearSupportPending_(chatId);
  }

  switch (data) {
    case 'm:home':
      editOrSend_(chatId, messageId, menuText_(), mainMenuKeyboard_());
      return;
    case 'm:aviator':
      editOrSend_(chatId, messageId, aviatorText_(), aviatorKeyboard_());
      return;
    case 'm:penalty':
      editOrSend_(chatId, messageId, penaltyText_(), penaltyKeyboard_());
      return;
    case 'm:offers':
      editOrSend_(chatId, messageId, offersText_(), offersKeyboard_());
      return;
    case 'm:vip':
      editOrSend_(chatId, messageId, vipText_(user), vipKeyboard_());
      return;
    case 'm:support':
      editOrSend_(chatId, messageId, supportText_(), supportKeyboard_());
      return;
    case 'm:rg':
      editOrSend_(chatId, messageId, responsibleText_(), responsibleKeyboard_());
      return;
    case 'vip:req':
      handleVipRequest_(chatId, messageId, username);
      return;
    case 'sup:write':
      setSupportPending_(chatId);
      editOrSend_(chatId, messageId, supportPromptText_(), supportCancelKeyboard_());
      return;
    case 'sup:cancel':
      clearSupportPending_(chatId);
      editOrSend_(chatId, messageId, supportText_(), supportKeyboard_());
      return;
  }

  if (data.indexOf('av:') === 0) {
    var aviatorResult = playAviator_(chatId, data.substring(3));
    editOrSend_(chatId, messageId, aviatorResult.text, aviatorResult.keyboard);
    return;
  }
  if (data.indexOf('ps:') === 0) {
    var penaltyResult = playPenalty_(chatId, data.substring(3));
    editOrSend_(chatId, messageId, penaltyResult.text, penaltyResult.keyboard);
    return;
  }

  // Bouton inconnu : retour au menu principal.
  editOrSend_(chatId, messageId, menuText_(), mainMenuKeyboard_());
}

/** Demande d'adhésion VIP : notifie l'administrateur configuré. */
function handleVipRequest_(chatId, messageId, username) {
  var adminId = getAdminChatId_();
  if (!adminId) {
    editOrSend_(chatId, messageId,
      '⚠️ L\'équipe n\'est pas encore joignable pour traiter les demandes VIP. Réessaie plus tard.\n\n' + footer_(),
      vipKeyboard_());
    return;
  }

  var alreadyPending = false;
  withUserLock_(function () {
    var u = getUser_(chatId);
    if (u.vip === 'pending') {
      alreadyPending = true;
      return;
    }
    u.vip = 'pending';
    saveUser_(u);
  });

  if (alreadyPending) {
    editOrSend_(chatId, messageId,
      '⏳ Ta demande d\'adhésion VIP est déjà enregistrée. L\'équipe te contacte dans ce chat.\n\n' + footer_(),
      vipKeyboard_());
    return;
  }

  var notifyText = '📨 NOUVELLE DEMANDE VIP\n\n' +
    'Chat : ' + chatId + '\n' +
    (username ? 'Pseudo : @' + username + '\n' : '') +
    'Prix configuré : ' + (getProperty_(PROP_KEYS.VIP_PRICE) || 'non défini') + '\n\n' +
    'Pour valider : /vip ' + chatId + '\nPour refuser : /vipoff ' + chatId;
  sendMessage_(adminId, notifyText);

  editOrSend_(chatId, messageId,
    '✅ Demande d\'adhésion VIP enregistrée.\n\n' +
    'L\'équipe va te contacter dans ce chat pour communiquer les modalités de paiement. ' +
    'Aucun paiement n\'est débité depuis le bot.\n\n' + footer_(),
    vipKeyboard_());
}

/** Transmet un message d'assistance à l'administrateur. */
function handleSupportMessage_(chatId, text, username) {
  clearSupportPending_(chatId);
  var adminId = getAdminChatId_();
  if (!adminId) {
    sendMessage_(chatId, supportUnavailableText_(), mainMenuKeyboard_());
    return;
  }
  var forwarded = '📨 Nouveau message d\'assistance\n\n' +
    'De : ' + (username ? '@' + username : 'utilisateur') + ' (chat ' + chatId + ')\n\n' +
    text.substring(0, 3500) + '\n\n' +
    'Pour répondre : /reply ' + chatId + ' ton message';
  sendMessage_(adminId, forwarded);
  sendMessage_(chatId, supportSentText_(), mainMenuKeyboard_());
}

/** Met à jour le statut VIP d'un utilisateur. */
function setUserVip_(chatId, status) {
  withUserLock_(function () {
    var u = getUser_(chatId);
    u.vip = status;
    saveUser_(u);
  });
}

/**
 * Commandes d'administration (/reply, /vip, /vipoff, /unblock).
 * Retourne true si la commande a été traitée.
 */
function handleAdminCommand_(chatId, cmd, parts) {
  if (cmd !== '/reply' && cmd !== '/vip' && cmd !== '/vipoff' && cmd !== '/unblock') return false;

  var adminId = getAdminChatId_();
  if (!adminId || String(chatId) !== String(adminId)) {
    sendMessage_(chatId, '⛔️ Commande réservée à l\'administrateur du bot.');
    return true;
  }

  var target = parts[1];
  if (!target) {
    sendMessage_(chatId, 'Usage : ' + cmd + ' <chat_id>' + (cmd === '/reply' ? ' <message>' : ''));
    return true;
  }

  if (cmd === '/reply') {
    var msg = parts.slice(2).join(' ').trim();
    if (!msg) {
      sendMessage_(chatId, 'Usage : /reply <chat_id> <message>');
      return true;
    }
    sendMessage_(target, '💬 Réponse de l\'assistance NOKiBot :\n\n' + msg);
    sendMessage_(chatId, '✅ Message envoyé au chat ' + target + '.');
    return true;
  }

  if (cmd === '/vip') {
    setUserVip_(target, 'active');
    sendMessage_(target, '💎 Bonne nouvelle : ton adhésion VIP est active !\n\n' + footer_(), mainMenuKeyboard_());
    sendMessage_(chatId, '✅ VIP activé pour ' + target + '.');
    return true;
  }

  if (cmd === '/vipoff') {
    setUserVip_(target, '');
    sendMessage_(target, 'ℹ️ Ton adhésion VIP n\'est plus active.\n\n' + footer_(), mainMenuKeyboard_());
    sendMessage_(chatId, '✅ VIP désactivé pour ' + target + '.');
    return true;
  }

  if (cmd === '/unblock') {
    withUserLock_(function () {
      var u = getUser_(target);
      u.adult = false;
      u.denied = false;
      saveUser_(u);
    });
    sendMessage_(chatId, '✅ Accès réinitialisé pour ' + target + ' : la vérification 18+ sera redemandée.');
    sendMessage_(target, 'ℹ️ Ton accès a été réinitialisé. Envoie /start pour confirmer à nouveau ton âge.');
    return true;
  }

  return false;
}
