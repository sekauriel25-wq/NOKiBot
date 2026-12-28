'use strict';

/**
 * Tests fonctionnels de NOKiBot.
 * Exécution : npm test  (aucune dépendance externe, réseau non utilisé)
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const H = require('./harness');
const {
  createBot,
  callbackDataOf,
  buttonsTextOf,
  storedUser,
  SOURCE_FILES,
  DEFAULT_TOKEN,
  DEFAULT_SECRET,
  ROOT
} = H;

const SECRET = DEFAULT_SECRET;

function newBot(extraProps = {}, options = {}) {
  const properties = Object.assign({
    TELEGRAM_BOT_TOKEN: DEFAULT_TOKEN,
    WEBHOOK_SECRET: SECRET
  }, extraProps);
  return createBot(Object.assign({ properties }, options));
}

function privateUpdate(chatId, text, updateId) {
  return {
    update_id: updateId,
    message: {
      message_id: 1,
      from: { id: chatId, is_bot: false, first_name: 'Testeur', username: 'testeur' },
      chat: { id: chatId, type: 'private' },
      date: 1700000000,
      text
    }
  };
}

// --- Vérification 18+ ------------------------------------------------------

test('nouvel utilisateur : /start affiche la vérification 18+ et bloque tout le reste', () => {
  const bot = newBot();
  bot.sendText(42, '/start');
  const gate = bot.lastMessageFor(42);
  assert.match(gate.text, /18 ans/);
  assert.ok(callbackDataOf(gate).includes('age:yes'));
  assert.ok(callbackDataOf(gate).includes('age:no'));
  assert.ok(!callbackDataOf(gate).includes('m:aviator'));
  assert.equal(storedUser(bot, 42), null);

  // Clic direct sur une section avant confirmation : on reste sur le portail.
  bot.click(42, gate.message_id, 'm:aviator');
  const stillGated = bot.lastMessageFor(42);
  assert.ok(callbackDataOf(stillGated).includes('age:yes'));
  assert.doesNotMatch(stillGated.text, /Aviator — démo virtuelle/);

  // Message libre, /menu et /aide avant confirmation : portail également.
  for (const text of ['bonjour', '/menu', '/aide', '/jeu']) {
    bot.sendText(42, text);
    const reply = bot.lastMessageFor(42);
    assert.ok(callbackDataOf(reply).includes('age:yes'), 'texte ' + text + ' doit renvoyer le portail');
  }
  assert.equal(storedUser(bot, 42), null);
});

test('refus « moins de 18 ans » : accès bloqué durablement, ancien bouton inopérant', () => {
  const bot = newBot();
  bot.sendText(43, '/start');
  const gate = bot.lastMessageFor(43);
  bot.click(43, gate.message_id, 'age:no');
  assert.match(bot.lastMessageFor(43).text, /Accès refusé/);
  assert.equal(storedUser(bot, 43).denied, true);
  assert.equal(storedUser(bot, 43).adult, false);

  // Un clic sur l'ancien bouton « J'ai 18 ans ou plus » ne débloque pas.
  const countBefore = bot.messagesFor(43).length;
  bot.click(43, gate.message_id, 'age:yes');
  assert.match(bot.lastMessageFor(43).text, /Accès refusé/);
  assert.equal(storedUser(bot, 43).adult, false);
  assert.equal(storedUser(bot, 43).denied, true);
  assert.ok(bot.messagesFor(43).length <= countBefore + 1);

  bot.sendText(43, '/start');
  assert.match(bot.lastMessageFor(43).text, /Accès refusé/);
  bot.click(43, bot.lastMessageFor(43).message_id, 'm:offers');
  assert.match(bot.lastMessageFor(43).text, /Accès refusé/);
  assert.equal(storedUser(bot, 43).adult, false);
});

test('confirmation 18+ : message de bienvenue français et menu interactif complet', () => {
  const bot = newBot();
  const menu = bot.startVerified(77);
  assert.match(menu.text, /Bienvenue sur NOKiBot/);
  assert.match(menu.text, /18 ans minimum/);
  assert.match(menu.text, /Ce bot ne promet aucun gain/);

  const data = callbackDataOf(menu);
  for (const expected of ['m:aviator', 'm:penalty', 'm:offers', 'm:vip', 'm:support', 'm:rg']) {
    assert.ok(data.includes(expected), 'le menu doit contenir ' + expected);
  }
  assert.equal(storedUser(bot, 77).adult, true);
  assert.equal(storedUser(bot, 77).points, 1000);

  // L'interface est en français (libellés des boutons).
  const labels = buttonsTextOf(menu);
  assert.match(labels, /Aviator/);
  assert.match(labels, /Penalty Shoot/);
  assert.match(labels, /Offres et promotions/);
  assert.match(labels, /Adhésion VIP/);
  assert.match(labels, /Assistance/);
  assert.match(labels, /Jeu responsable/);
  assert.doesNotMatch(labels, /\b(Welcome|Play|Balance|Deposit|Withdraw|Support|Menu Home)\b/);

  // /start une fois vérifié renvoie directement le menu.
  bot.sendText(77, '/start');
  const again = bot.lastMessageFor(77);
  assert.match(again.text, /Bienvenue sur NOKiBot/);
  assert.ok(callbackDataOf(again).includes('m:aviator'));
});

// --- Sections du menu ------------------------------------------------------

test('sections : Aviator, Penalty Shoot, Offres, VIP, Assistance, Jeu responsable', () => {
  const bot = newBot({ SUPPORT_USERNAME: '@noki_support', VIP_PRICE: '5 € / mois' });
  const menu = bot.startVerified(78);

  bot.click(78, menu.message_id, 'm:aviator');
  const av = bot.lastMessageFor(78);
  assert.match(av.text, /Aviator — démo virtuelle/);
  assert.match(av.text, /aucun gain réel n'est promis/i);
  assert.match(av.text, /18 ans minimum/);
  for (const d of ['av:15', 'av:20', 'av:30', 'm:home']) {
    assert.ok(callbackDataOf(av).includes(d), 'Aviator doit proposer ' + d);
  }

  bot.click(78, menu.message_id, 'm:penalty');
  const pen = bot.lastMessageFor(78);
  assert.match(pen.text, /Penalty Shoot — démo virtuelle/);
  assert.match(pen.text, /aucun gain réel n'est promis/i);
  for (const d of ['ps:g', 'ps:c', 'ps:r', 'm:home']) {
    assert.ok(callbackDataOf(pen).includes(d), 'Penalty doit proposer ' + d);
  }

  bot.click(78, menu.message_id, 'm:offers');
  const off = bot.lastMessageFor(78);
  assert.match(off.text, /Offres et promotions/);
  assert.match(off.text, /Aucune offre n'est active/);
  assert.doesNotMatch(off.text, /https?:\/\//);
  assert.doesNotMatch(off.text, /\bt\.me\//);
  assert.doesNotMatch(off.text, /\b(code|promo)\s*[:=]\s*\S+/i);
  assert.ok(callbackDataOf(off).includes('m:home'));

  bot.click(78, menu.message_id, 'm:vip');
  const vip = bot.lastMessageFor(78);
  assert.match(vip.text, /Adhésion VIP/);
  assert.match(vip.text, /Prix : 5 € \/ mois/);
  assert.match(vip.text, /Statut : Non abonné/);
  assert.match(vip.text, /Aucun gain de jeu n'est promis/);
  assert.ok(callbackDataOf(vip).includes('vip:req'));

  bot.click(78, menu.message_id, 'm:support');
  const sup = bot.lastMessageFor(78);
  assert.match(sup.text, /Assistance/);
  assert.match(sup.text, /@noki_support/);
  assert.match(sup.text, /ne communique jamais de mot de passe/i);
  assert.ok(callbackDataOf(sup).includes('sup:write'));

  bot.click(78, menu.message_id, 'm:rg');
  const rg = bot.lastMessageFor(78);
  assert.match(rg.text, /Jeu responsable/);
  assert.match(rg.text, /dépendance/);
  assert.match(rg.text, /18 ans/);
  assert.match(rg.text, /Tu ne peux pas gagner d'argent avec ce bot/);
});

test('offres et VIP : contenus fournis par les propriétés du script', () => {
  const bot = newBot({
    OFFERS_TEXT: 'Offre du moment : -10% sur la boutique partenaire (lien communiqué par l\'équipe).',
    VIP_PRICE: '9,99 € / mois',
    VIP_DETAILS: 'Accès au salon VIP et aux annonces en avant-première. Aucun gain promis.'
  });
  const menu = bot.startVerified(79);
  bot.click(79, menu.message_id, 'm:offers');
  const off = bot.lastMessageFor(79);
  assert.match(off.text, /Offre du moment/);
  assert.match(off.text, /18 ans minimum/);

  bot.click(79, menu.message_id, 'm:vip');
  const vip = bot.lastMessageFor(79);
  assert.match(vip.text, /9,99 € \/ mois/);
  assert.match(vip.text, /Aucun gain promis/);
});

// --- Jeux de démonstration -------------------------------------------------

test('Aviator démo : crash avant objectif = mise virtuelle perdue, aucun gain promis', () => {
  const bot = newBot();
  const menu = bot.startVerified(80);
  bot.click(80, menu.message_id, 'm:aviator');
  const aviatorMsg = bot.lastMessageFor(80);

  bot.setRandom(() => 0.2); // crash x1,24
  bot.click(80, aviatorMsg.message_id, 'av:15');
  const res = bot.lastMessageFor(80);
  assert.match(res.text, /Crash à x1,24/);
  assert.match(res.text, /objectif x1,5/i);
  assert.match(res.text, /crédits virtuels/);
  assert.match(res.text, /aucun gain réel n'est promis/i);
  assert.match(res.text, /18 ans minimum/);
  assert.equal(storedUser(bot, 80).points, 950);
  assert.ok(callbackDataOf(res).includes('av:20'));
  assert.ok(callbackDataOf(res).includes('m:home'));
});

test('Aviator démo : objectif atteint = crédits virtuels encaissés (démo)', () => {
  const bot = newBot();
  const menu = bot.startVerified(81);
  bot.click(81, menu.message_id, 'm:aviator');
  const aviatorMsg = bot.lastMessageFor(81);

  bot.setRandom(() => 0.9); // crash x8,47
  bot.click(81, aviatorMsg.message_id, 'av:30');
  const res = bot.lastMessageFor(81);
  assert.match(res.text, /Encaissé à x3/);
  assert.match(res.text, /x8,47/);
  assert.match(res.text, /crédits virtuels \(démo\)/);
  assert.match(res.text, /démo/);
  assert.equal(storedUser(bot, 81).points, 1100); // 1000 - 50 + (50 x 3)
});

test('Aviator démo : recharge virtuelle gratuite quand le solde est insuffisant', () => {
  const bot = newBot();
  const menu = bot.startVerified(82);
  bot.state.properties['user_82'] = JSON.stringify({ adult: true, denied: false, vip: '', points: 20 });
  bot.click(82, menu.message_id, 'm:aviator');
  const aviatorMsg = bot.lastMessageFor(82);

  bot.setRandom(() => 0.2);
  bot.click(82, aviatorMsg.message_id, 'av:15');
  const res = bot.lastMessageFor(82);
  assert.equal(storedUser(bot, 82).points, 950);
  assert.match(res.text, /remis à 1\u00A0000 crédits/);
  assert.match(res.text, /aucun achat/);
});

test('Penalty Shoot démo : but = +100 crédits virtuels, arrêt = aucun crédit', () => {
  const bot = newBot();
  const menu = bot.startVerified(83);
  bot.click(83, menu.message_id, 'm:penalty');
  const penaltyMsg = bot.lastMessageFor(83);

  bot.setRandom(() => 0.9); // gardien à droite
  bot.click(83, penaltyMsg.message_id, 'ps:r');
  const saved = bot.lastMessageFor(83);
  assert.match(saved.text, /Arrêt du gardien/);
  assert.match(saved.text, /aucun gain réel n'est promis/i);
  assert.equal(storedUser(bot, 83).points, 1000);

  bot.setRandom(() => 0.1); // gardien à gauche
  bot.click(83, saved.message_id, 'ps:c');
  const goal = bot.lastMessageFor(83);
  assert.match(goal.text, /But !/);
  assert.match(goal.text, /100 crédits virtuels/);
  assert.match(goal.text, /18 ans minimum/);
  assert.equal(storedUser(bot, 83).points, 1100);
});

test('callbacks inconnus ou paramètres de jeu invalides : retour à un écran sûr', () => {
  const bot = newBot();
  const menu = bot.startVerified(84);

  bot.click(84, menu.message_id, 'inconnu:xyz');
  const home = bot.lastMessageFor(84);
  assert.match(home.text, /Menu principal/);

  bot.click(84, menu.message_id, 'av:99');
  assert.match(bot.lastMessageFor(84).text, /Aviator — démo virtuelle/);
  assert.equal(storedUser(bot, 84).points, 1000);

  bot.click(84, menu.message_id, 'ps:z');
  assert.match(bot.lastMessageFor(84).text, /Penalty Shoot — démo virtuelle/);
  assert.equal(storedUser(bot, 84).points, 1000);
});

test('Persistance : l\'état adulte et le solde virtuel survivent entre les mises à jour', () => {
  const bot = newBot();
  bot.startVerified(96);
  bot.sendText(96, '/menu');
  const menu = bot.lastMessageFor(96);
  assert.match(menu.text, /Bienvenue sur NOKiBot/);

  bot.setRandom(() => 0.9);
  bot.click(96, menu.message_id, 'm:aviator');
  bot.click(96, menu.message_id, 'av:20'); // 1000 - 50 + 100
  assert.equal(storedUser(bot, 96).points, 1050);
  bot.click(96, menu.message_id, 'av:20'); // 1050 - 50 + 100
  assert.equal(storedUser(bot, 96).points, 1100);
});

// --- VIP -------------------------------------------------------------------

test('VIP : demande transmise à l\'administrateur, statut en attente, pas de double envoi', () => {
  const bot = newBot({ ADMIN_CHAT_ID: '9001', VIP_PRICE: '5 € / mois' });
  const menu = bot.startVerified(85);
  bot.click(85, menu.message_id, 'm:vip');
  const vip = bot.lastMessageFor(85);
  bot.click(85, vip.message_id, 'vip:req');
  const asked = bot.lastMessageFor(85);
  assert.match(asked.text, /Demande d'adhésion VIP enregistrée/);
  assert.match(asked.text, /Aucun paiement n'est débité/);
  assert.equal(storedUser(bot, 85).vip, 'pending');

  const adminMsgs = bot.messagesFor(9001);
  assert.equal(adminMsgs.length, 1);
  assert.match(adminMsgs[0].text, /NOUVELLE DEMANDE VIP/);
  assert.match(adminMsgs[0].text, /85/);
  assert.match(adminMsgs[0].text, /\/vip 85/);

  // Deuxième clic : pas de nouveau message à l'admin.
  bot.click(85, asked.message_id, 'vip:req');
  assert.match(bot.lastMessageFor(85).text, /déjà enregistrée/);
  assert.equal(bot.messagesFor(9001).length, 1);

  // L'écran VIP reflète le statut en attente.
  bot.click(85, vip.message_id, 'm:vip');
  assert.match(bot.lastMessageFor(85).text, /Demande en attente/);
});

test('VIP sans administrateur configuré : message honnête, aucune promesse', () => {
  const bot = newBot();
  const menu = bot.startVerified(88);
  bot.click(88, menu.message_id, 'm:vip');
  const vip = bot.lastMessageFor(88);
  bot.click(88, vip.message_id, 'vip:req');
  assert.match(bot.lastMessageFor(88).text, /pas encore joignable/);
  assert.equal(storedUser(bot, 88).vip, '');
});

test('Administration : /vip active le VIP, /vipoff le retire, un non-admin est refusé', () => {
  const bot = newBot({ ADMIN_CHAT_ID: '9001' });
  const menu = bot.startVerified(86);

  // Un utilisateur normal ne peut pas s'activer le VIP.
  bot.sendText(86, '/vip 86');
  assert.match(bot.lastMessageFor(86).text, /réservée à l'administrateur/);
  assert.equal(storedUser(bot, 86).vip, '');

  // L'administrateur active le VIP.
  bot.sendText(9001, '/vip 86');
  assert.match(bot.lastMessageFor(86).text, /adhésion VIP est active/);
  assert.equal(storedUser(bot, 86).vip, 'active');
  assert.match(bot.lastMessageFor(9001).text, /VIP activé pour 86/);

  // L'écran VIP (message du menu édité) affiche le statut actif.
  bot.click(86, menu.message_id, 'm:vip');
  const vipScreen = bot.messagesFor(86).find((m) => m.message_id === menu.message_id);
  assert.match(vipScreen.text, /Membre VIP actif/);

  // L'administrateur retire le VIP.
  bot.sendText(9001, '/vipoff 86');
  assert.equal(storedUser(bot, 86).vip, '');
  assert.match(bot.lastMessageFor(86).text, /n'est plus active/);
});

test('Administration : /unblock réinitialise un refus pour permettre une nouvelle vérification', () => {
  const bot = newBot({ ADMIN_CHAT_ID: '9001' });
  bot.sendText(92, '/start');
  const gate = bot.lastMessageFor(92);
  bot.click(92, gate.message_id, 'age:no');
  assert.equal(storedUser(bot, 92).denied, true);

  // Un non-admin ne peut pas débloquer.
  bot.sendText(92, '/unblock 92');
  assert.match(bot.lastMessageFor(92).text, /réservée à l'administrateur/);
  assert.equal(storedUser(bot, 92).denied, true);

  bot.sendText(9001, '/unblock 92');
  assert.equal(storedUser(bot, 92).denied, false);
  assert.equal(storedUser(bot, 92).adult, false);

  bot.sendText(92, '/start');
  const gate2 = bot.lastMessageFor(92);
  assert.ok(callbackDataOf(gate2).includes('age:yes'));
  bot.click(92, gate2.message_id, 'age:yes');
  assert.equal(storedUser(bot, 92).adult, true);
});

// --- Assistance ------------------------------------------------------------

test('Assistance : écriture, transmission à l\'administrateur, réponse /reply, puis retour au menu', () => {
  const bot = newBot({ ADMIN_CHAT_ID: '9001', SUPPORT_USERNAME: '@noki_support' });
  const menu = bot.startVerified(87);
  bot.click(87, menu.message_id, 'm:support');
  const sup = bot.lastMessageFor(87);
  bot.click(87, sup.message_id, 'sup:write');
  const prompt = bot.lastMessageFor(87);
  assert.match(prompt.text, /Écris ton message/);
  assert.ok(callbackDataOf(prompt).includes('sup:cancel'));

  bot.sendText(87, 'Bonjour, je n\'arrive pas à ouvrir la section VIP.');
  const sent = bot.lastMessageFor(87);
  assert.match(sent.text, /message a été transmis/);

  const adminMsgs = bot.messagesFor(9001);
  assert.equal(adminMsgs.length, 1);
  assert.match(adminMsgs[0].text, /Nouveau message d'assistance/);
  assert.match(adminMsgs[0].text, /ouvrir la section VIP/);
  assert.match(adminMsgs[0].text, /\/reply 87/);

  // L'attente est terminée : un second message libre ne part plus à l'admin.
  bot.sendText(87, 'Autre message libre');
  assert.equal(bot.messagesFor(9001).length, 1);
  assert.match(bot.lastMessageFor(87).text, /Je n'ai pas compris/);

  // L'administrateur répond.
  bot.sendText(9001, '/reply 87 Bonjour, la section VIP arrive bientôt.');
  const reply = bot.lastMessageFor(87);
  assert.match(reply.text, /Réponse de l'assistance NOKiBot/);
  assert.match(reply.text, /la section VIP arrive bientôt/);

  // Un non-admin ne peut pas répondre.
  bot.sendText(87, '/reply 87 message pirate');
  assert.match(bot.lastMessageFor(87).text, /réservée à l'administrateur/);
});

test('Assistance : annulation, puis absence d\'administrateur gérée honnêtement', () => {
  const bot = newBot({ SUPPORT_USERNAME: '@noki_support' });
  const menu = bot.startVerified(89);
  bot.click(89, menu.message_id, 'm:support');
  const sup = bot.lastMessageFor(89);
  bot.click(89, sup.message_id, 'sup:write');
  const prompt = bot.lastMessageFor(89);
  bot.click(89, prompt.message_id, 'sup:cancel');
  assert.match(bot.lastMessageFor(89).text, /Assistance/);

  bot.sendText(89, 'message après annulation');
  assert.match(bot.lastMessageFor(89).text, /Je n'ai pas compris/);

  // Sans ADMIN_CHAT_ID, l'écriture est annoncée comme indisponible + contact.
  bot.click(89, menu.message_id, 'm:support');
  const sup2 = bot.lastMessageFor(89);
  bot.click(89, sup2.message_id, 'sup:write');
  bot.sendText(89, 'Bonjour ?');
  const unavailable = bot.lastMessageFor(89);
  assert.match(unavailable.text, /pas encore configurée/);
  assert.match(unavailable.text, /@noki_support/);
});

test('Assistance : une commande annule l\'écriture en attente', () => {
  const bot = newBot({ ADMIN_CHAT_ID: '9001' });
  const menu = bot.startVerified(90);
  bot.click(90, menu.message_id, 'm:support');
  const sup = bot.lastMessageFor(90);
  bot.click(90, sup.message_id, 'sup:write');

  bot.sendText(90, '/jeu');
  assert.match(bot.lastMessageFor(90).text, /Jeu responsable/);

  bot.sendText(90, 'message qui ne doit pas partir');
  assert.equal(bot.messagesFor(9001).length, 0);
  assert.match(bot.lastMessageFor(90).text, /Je n'ai pas compris/);
});

// --- Commandes -------------------------------------------------------------

test('Commandes : /aide, /jeu, /menu, /annuler et commande inconnue (en français)', () => {
  const bot = newBot();
  const menu = bot.startVerified(94);

  bot.sendText(94, '/aide');
  const help = bot.lastMessageFor(94);
  assert.match(help.text, /Aide NOKiBot/);
  assert.match(help.text, /\/start/);
  assert.match(help.text, /18 ans minimum/);

  bot.sendText(94, '/jeu');
  const rg = bot.lastMessageFor(94);
  assert.match(rg.text, /Jeu responsable/);
  assert.match(rg.text, /dépendance/);
  assert.ok(callbackDataOf(rg).includes('m:home'));

  bot.sendText(94, '/menu');
  assert.match(bot.lastMessageFor(94).text, /Bienvenue sur NOKiBot/);

  bot.click(94, menu.message_id, 'm:penalty');
  bot.sendText(94, '/annuler');
  const cancelled = bot.lastMessageFor(94);
  assert.match(cancelled.text, /Action annulée/);
  assert.ok(callbackDataOf(cancelled).includes('m:aviator'));

  bot.sendText(94, '/inconnue');
  assert.match(bot.lastMessageFor(94).text, /Commande inconnue/);

  bot.sendText(94, "n'importe quoi");
  assert.match(bot.lastMessageFor(94).text, /Je n'ai pas compris/);
});

// --- Webhook et sécurité ---------------------------------------------------

test('Webhook : requête sans secret ou avec mauvais secret ignorée', () => {
  const bot = newBot();
  const update = privateUpdate(91, '/start', 501);

  assert.equal(bot.doPost({}, update), 'ok');
  assert.equal(bot.doPost({ s: 'mauvais-secret' }, update), 'ok');
  assert.equal(bot.state.calls.length, 0);
  assert.equal(bot.messagesFor(91).length, 0);

  assert.equal(bot.doPost({ s: SECRET }, update), 'ok');
  assert.equal(bot.messagesFor(91).length, 1);
});

test('Webhook : sans WEBHOOK_SECRET configuré, toute requête est ignorée', () => {
  const bot = createBot({ properties: { TELEGRAM_BOT_TOKEN: DEFAULT_TOKEN } });
  bot.doPost({ s: '' }, privateUpdate(98, '/start', 502));
  assert.equal(bot.state.calls.length, 0);
  assert.equal(bot.messagesFor(98).length, 0);
});

test('Webhook : déduplication des update_id et jeton absent géré sans plantage', () => {
  const bot = newBot();
  const update = privateUpdate(92, '/start', 600);
  bot.post(update);
  bot.post(update); // Telegram renvoie la même mise à jour
  assert.equal(bot.messagesFor(92).length, 1);

  const noToken = createBot({ properties: { WEBHOOK_SECRET: SECRET } });
  const out = noToken.post(privateUpdate(93, '/start', 601));
  assert.equal(out, 'ok');
  assert.equal(noToken.state.messages.length, 0);
  assert.ok(noToken.state.logs.some((line) => /TELEGRAM_BOT_TOKEN/.test(line)));
});

test('doGet répond en texte simple', () => {
  const bot = newBot();
  assert.equal(bot.context.doGet().getContent(), 'NOKiBot en ligne.');
});

test('Les messages de groupe sont ignorés', () => {
  const bot = newBot();
  bot.post({
    update_id: 700,
    message: {
      message_id: 1,
      from: { id: 51, is_bot: false, first_name: 'Testeur' },
      chat: { id: -100123, type: 'group' },
      date: 1700000000,
      text: '/start'
    }
  });
  assert.equal(bot.state.calls.length, 0);
  assert.equal(bot.messagesFor(-100123).length, 0);
});

test('installBot : webhook avec secret, commandes configurées, suppression possible', () => {
  const bot = newBot();
  const result = bot.context.installBot();
  assert.match(result, /installé/);

  assert.equal(
    bot.state.webhook.url,
    'https://script.google.com/macros/s/TEST_DEPLOYMENT_ID/exec?s=' + SECRET
  );
  assert.equal(
    JSON.stringify(bot.state.webhook.allowed_updates),
    JSON.stringify(['message', 'callback_query'])
  );

  const commands = bot.state.commands.commands.map((c) => c.command);
  for (const cmd of ['start', 'menu', 'jeu', 'aide', 'annuler']) {
    assert.ok(commands.includes(cmd), 'commande manquante : ' + cmd);
  }

  const info = bot.context.getWebhookInfo();
  assert.equal(info.result.url, bot.state.webhook.url);

  bot.context.deleteWebhook();
  assert.equal(bot.state.webhook.url, '');
});

test('installBot : WEBAPP_URL prioritaire et génération de WEBHOOK_SECRET si absent', () => {
  const bot = createBot({
    properties: {
      TELEGRAM_BOT_TOKEN: DEFAULT_TOKEN,
      WEBAPP_URL: 'https://script.google.com/macros/s/DEPLOIEMENT/exec'
    }
  });
  bot.context.installBot();
  const generated = bot.state.properties.WEBHOOK_SECRET;
  assert.ok(generated && generated.length >= 16);
  assert.equal(
    bot.state.webhook.url,
    'https://script.google.com/macros/s/DEPLOIEMENT/exec?s=' + generated
  );
});

test('installBot : erreur explicite si aucune URL d\'application web n\'est disponible', () => {
  const bot = newBot({}, { serviceUrl: '' });
  assert.throws(() => bot.context.installBot(), /Déploie d'abord l'application web/);
});

test('Sécurité : le jeton n\'apparaît dans aucun message, bouton, journal ni réponse visible', () => {
  const bot = newBot({ ADMIN_CHAT_ID: '9001' });
  const menu = bot.startVerified(95);
  bot.setRandom(() => 0.9);
  bot.click(95, menu.message_id, 'm:aviator');
  bot.click(95, menu.message_id, 'av:20');
  bot.click(95, menu.message_id, 'm:offers');
  bot.sendText(95, '/aide');
  bot.sendText(95, '/inconnue');
  bot.click(95, menu.message_id, 'm:vip');
  bot.click(95, menu.message_id, 'vip:req');

  const visible = [
    ...bot.state.messages.map((m) => m.text + ' ' + buttonsTextOf(m)),
    ...bot.state.logs,
    bot.context.doGet().getContent(),
    bot.context.statusConfiguration()
  ].join('\n');

  assert.equal(visible.includes(DEFAULT_TOKEN), false, 'le jeton ne doit jamais être visible');
  assert.equal(visible.includes(SECRET), false, 'le secret du webhook ne doit jamais être visible');
  // Le parcours a réellement été exécuté : messages utilisateur et transmission VIP à l'admin.
  assert.ok(bot.messagesFor(95).length >= 3, 'plusieurs messages envoyés à l\'utilisateur');
  assert.equal(bot.messagesFor(9001).length, 1, 'demande VIP transmise à l\'administrateur');
  assert.equal(storedUser(bot, 95).vip, 'pending');

  // Le jeton n'est stocké que dans la propriété prévue.
  const keysWithToken = Object.keys(bot.state.properties)
    .filter((k) => String(bot.state.properties[k]).includes(DEFAULT_TOKEN));
  assert.equal(JSON.stringify(keysWithToken), JSON.stringify(['TELEGRAM_BOT_TOKEN']));
});

test('Sécurité : aucun jeton Telegram ni secret n\'est écrit en dur dans les fichiers du bot', () => {
  const tokenPattern = /\b\d{6,12}:[A-Za-z0-9_-]{30,}\b/;
  const hardcodedUrlToken = /api\.telegram\.org\/bot[0-9A-Za-z_-]{20,}/;
  const files = SOURCE_FILES.concat(['appsscript.json']);
  for (const file of files) {
    const content = fs.readFileSync(path.join(ROOT, file), 'utf8');
    assert.doesNotMatch(content, tokenPattern, file + ' contient un jeton Telegram en dur');
    assert.doesNotMatch(content, hardcodedUrlToken, file + ' code un jeton dans une URL');
    assert.equal(content.includes(SECRET), false, file + ' contient le secret de test en dur');
  }
});

test('statusConfiguration liste les propriétés présentes sans révéler leurs valeurs', () => {
  const bot = newBot({ ADMIN_CHAT_ID: '9001', SUPPORT_USERNAME: '@noki_support' });
  const out = bot.context.statusConfiguration();
  assert.match(out, /TELEGRAM_BOT_TOKEN : défini/);
  assert.match(out, /ADMIN_CHAT_ID : défini/);
  assert.match(out, /OFFERS_TEXT : absent/);
  assert.match(out, /WEBHOOK_SECRET : défini/);
  assert.equal(out.includes(DEFAULT_TOKEN), false);
  assert.equal(out.includes(SECRET), false);
  assert.equal(out.includes('9001'), false);
});

test('Contenus : aucun texte ne promet de gain ni n\'invente de lien d\'affiliation ou de code promo', () => {
  const texts = fs.readFileSync(path.join(ROOT, 'Texts.gs'), 'utf8');
  assert.doesNotMatch(texts, /gains? garantis?|gagnez à coup sûr|revenus assurés|profit assuré/i);
  assert.doesNotMatch(texts, /https?:\/\//);
  assert.doesNotMatch(texts, /\bt\.me\//);
  assert.match(texts, /aucun gain réel/i);
  assert.match(texts, /18 ans minimum/);
});
