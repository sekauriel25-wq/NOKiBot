/**
 * NOKiBot — jeux de démonstration Aviator et Penalty Shoot.
 *
 * Ce sont uniquement des démonstrations avec crédits virtuels :
 * - aucun argent réel n'est misé ou gagné ;
 * - aucun gain réel n'est promis ;
 * - les crédits ne s'achètent pas et ne se retirent pas.
 */

var AVIATOR_TARGETS = { '15': 1.5, '20': 2.0, '30': 3.0 };
var PENALTY_SIDES = { g: 'à gauche', c: 'au centre', r: 'à droite' };
var PENALTY_ORDER = ['g', 'c', 'r'];

/** Formate un nombre de crédits virtuels pour l'affichage français. */
function formatPoints_(n) {
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00A0');
}

/** Tire un point de crash aléatoire (>= 1,00) pour une manche de démo. */
function drawCrashPoint_() {
  var r = Math.random();
  var crash = 1 / Math.max(0.05, 1 - r * 0.98);
  crash = Math.floor(crash * 100) / 100;
  if (crash > 50) crash = 50;
  if (crash < 1) crash = 1;
  return crash;
}

/**
 * Joue une manche de démonstration Aviator.
 * @param {number|string} chatId
 * @param {string} targetCode '15', '20' ou '30'
 * @return {{text: string, keyboard: Object}}
 */
function playAviator_(chatId, targetCode) {
  var target = AVIATOR_TARGETS[String(targetCode)];
  if (!target) {
    return { text: aviatorText_(), keyboard: aviatorKeyboard_() };
  }

  var outcome = withUserLock_(function () {
    var user = getUser_(chatId);
    var reloaded = false;
    if (user.points < CONFIG.AVIATOR_STAKE) {
      user.points = CONFIG.START_POINTS;
      reloaded = true;
    }
    var stake = CONFIG.AVIATOR_STAKE;
    user.points -= stake;
    var crash = drawCrashPoint_();
    var won = crash >= target;
    var payout = won ? Math.round(stake * target) : 0;
    user.points += payout;
    saveUser_(user);
    return { user: user, stake: stake, crash: crash, won: won, payout: payout, reloaded: reloaded };
  });

  var targetLabel = 'x' + String(target).replace('.', ',');
  var crashLabel = 'x' + outcome.crash.toFixed(2).replace('.', ',');
  var text;
  if (outcome.won) {
    text = '🪂 Encaissé à ' + targetLabel + ' !\n\n' +
      'L\'avion a atteint ton objectif avant le crash (' + crashLabel + ').\n' +
      'Tu gagnes ' + formatPoints_(outcome.payout) + ' crédits virtuels (démo) pour une mise de ' + outcome.stake + '.\n' +
      'Solde : ' + formatPoints_(outcome.user.points) + ' crédits virtuels.\n\n';
  } else {
    text = '💥 Crash à ' + crashLabel + ' !\n\n' +
      'Ton objectif ' + targetLabel + ' n\'a pas été atteint. La mise de ' + outcome.stake + ' crédits virtuels est perdue (démo).\n' +
      'Solde : ' + formatPoints_(outcome.user.points) + ' crédits virtuels.\n\n';
  }
  if (outcome.reloaded) {
    text += '🔄 Ton solde virtuel a été remis à ' + formatPoints_(CONFIG.START_POINTS) + ' crédits (recharge gratuite, aucun achat).\n\n';
  }
  text += 'Rappel : crédits virtuels uniquement, aucun argent réel misé, aucun gain réel n\'est promis.\n\n' + footer_();
  return { text: text, keyboard: aviatorKeyboard_() };
}

/**
 * Joue un tir de démonstration Penalty Shoot.
 * @param {number|string} chatId
 * @param {string} side 'g', 'c' ou 'r'
 * @return {{text: string, keyboard: Object}}
 */
function playPenalty_(chatId, side) {
  if (!PENALTY_SIDES[String(side)]) {
    return { text: penaltyText_(), keyboard: penaltyKeyboard_() };
  }
  var keeper = PENALTY_ORDER[Math.floor(Math.random() * PENALTY_ORDER.length)];

  var outcome = withUserLock_(function () {
    var user = getUser_(chatId);
    var won = keeper !== side;
    if (won) user.points += CONFIG.PENALTY_REWARD;
    saveUser_(user);
    return { user: user, won: won };
  });

  var text;
  if (outcome.won) {
    text = '⚽ But !\n\n' +
      'Tu as tiré ' + PENALTY_SIDES[side] + ', le gardien a plongé ' + PENALTY_SIDES[keeper] + '.\n' +
      'Tu gagnes ' + CONFIG.PENALTY_REWARD + ' crédits virtuels (démo).\n' +
      'Solde : ' + formatPoints_(outcome.user.points) + ' crédits virtuels.\n\n';
  } else {
    text = '🧤 Arrêt du gardien !\n\n' +
      'Tu as tiré ' + PENALTY_SIDES[side] + ' et il a plongé du même côté (' + PENALTY_SIDES[keeper] + ').\n' +
      'Aucun crédit gagné (démo).\n' +
      'Solde : ' + formatPoints_(outcome.user.points) + ' crédits virtuels.\n\n';
  }
  text += 'Rappel : crédits virtuels uniquement, aucun argent réel misé, aucun gain réel n\'est promis.\n\n' + footer_();
  return { text: text, keyboard: penaltyKeyboard_() };
}
