/**
 * NOKiBot — textes français du bot.
 * Aucune promesse de gain, aucun lien d'affiliation ni code promotionnel
 * n'est inventé ici : les contenus variables viennent des propriétés du script.
 */

/** Bandeau obligatoire de jeu responsable, ajouté aux écrans principaux. */
function footer_() {
  return '⚠️ 18 ans minimum. Jouer comporte des risques : dépendance, isolement, endettement.\nCe bot ne promet aucun gain.';
}

/** Écran de vérification d'âge (affiché avant toute autre section). */
function gateText_() {
  return '🔞 NOKiBot — Accès réservé aux adultes\n\n' +
    'Ce bot est strictement réservé aux personnes âgées de 18 ans et plus.\n' +
    'En confirmant, tu déclares avoir 18 ans ou plus.\n\n' +
    'Confirme ton âge pour continuer :';
}

/** Message affiché lorsqu'une personne déclare être mineure. */
function deniedText_() {
  return '⛔️ Accès refusé\n\n' +
    'NOKiBot est réservé aux personnes de 18 ans et plus. Tu ne peux pas utiliser ce bot.\n\n' +
    'Si tu penses qu\'il s\'agit d\'une erreur, demande à un adulte ou à l\'administrateur du bot de débloquer ton accès.';
}

/** Message d'accueil après confirmation de l'âge (ou via /start quand déjà vérifié). */
function welcomeText_() {
  return '👋 Bienvenue sur NOKiBot !\n\n' +
    'Choisis une section dans le menu ci-dessous :\n' +
    '🎮 Aviator et ⚽ Penalty Shoot (démos avec crédits virtuels)\n' +
    '🎁 Offres et promotions\n' +
    '💎 Adhésion VIP\n' +
    '🆘 Assistance\n' +
    '🛡️ Jeu responsable\n\n' +
    footer_();
}

/** Écran du menu principal. */
function menuText_() {
  return '🏠 Menu principal\n\nChoisis une section :\n\n' + footer_();
}

/** Aide et liste des commandes. */
function helpText_() {
  return 'ℹ️ Aide NOKiBot\n\n' +
    'Commandes disponibles :\n' +
    '/start — Démarrer le bot\n' +
    '/menu — Ouvrir le menu principal\n' +
    '/jeu — Rappel de jeu responsable\n' +
    '/aide — Afficher cette aide\n' +
    '/annuler — Annuler l\'action en cours\n\n' +
    'Les jeux proposés sont des démonstrations gratuites à crédits virtuels : ' +
    'aucun argent réel n\'est misé et aucun gain réel n\'est promis.\n\n' + footer_();
}

/** Section Aviator (démo virtuelle). */
function aviatorText_() {
  return '✈️ Aviator — démo virtuelle\n\n' +
    'Jeu de démonstration : les crédits sont virtuels, sans valeur monétaire. ' +
    'Aucun argent réel n\'est misé et aucun gain réel n\'est promis.\n\n' +
    'Comment jouer (démo) :\n' +
    '1. Choisis un objectif d\'encaissement : x1,5, x2 ou x3.\n' +
    '2. Une mise de ' + CONFIG.AVIATOR_STAKE + ' crédits virtuels est débitée.\n' +
    '3. Un point de crash aléatoire est tiré secrètement.\n' +
    '4. Si l\'avion atteint ton objectif avant le crash, tu encaisses des crédits virtuels ; sinon la mise est perdue.\n\n' +
    'Chaque nouveau joueur reçoit ' + CONFIG.START_POINTS + ' crédits virtuels. ' +
    'Si ton solde passe sous ' + CONFIG.AVIATOR_STAKE + ' crédits, il est remis à ' + CONFIG.START_POINTS + ' crédits virtuels (recharge gratuite, aucun achat possible).\n\n' +
    footer_();
}

/** Section Penalty Shoot (démo virtuelle). */
function penaltyText_() {
  return '⚽ Penalty Shoot — démo virtuelle\n\n' +
    'Jeu de démonstration : les crédits sont virtuels, sans valeur monétaire. ' +
    'Aucun argent réel n\'est misé et aucun gain réel n\'est promis.\n\n' +
    'Comment jouer (démo) :\n' +
    '1. Choisis ton côté : gauche, centre ou droite.\n' +
    '2. Le gardien plonge d\'un côté au hasard.\n' +
    '3. Si tu tires du côté opposé, c\'est but : +' + CONFIG.PENALTY_REWARD + ' crédits virtuels. Sinon, le tir est arrêté.\n\n' +
    footer_();
}

/** Section Offres et promotions (texte fourni par l'administrateur). */
function offersText_() {
  var custom = getProperty_(PROP_KEYS.OFFERS_TEXT);
  var body = custom ||
    'Aucune offre n\'est active pour le moment.\n\n' +
    'Les offres sont publiées par l\'équipe du bot. Aucun code promotionnel n\'est inventé automatiquement et aucun lien d\'affiliation n\'est utilisé.';
  return '🎁 Offres et promotions\n\n' + body + '\n\n' + footer_();
}

/** Section Adhésion VIP. */
function vipText_(user) {
  var price = getProperty_(PROP_KEYS.VIP_PRICE) || 'Non défini pour le moment (communiqué par l\'équipe).';
  var details = getProperty_(PROP_KEYS.VIP_DETAILS) ||
    'L\'adhésion VIP est un soutien payant facultatif qui donne accès à l\'espace VIP du bot. ' +
    'Le détail et les modalités sont communiqués par l\'équipe avant tout paiement.';
  var status = 'Non abonné';
  if (user && user.vip === 'pending') status = '⏳ Demande en attente';
  else if (user && user.vip === 'active') status = '✅ Membre VIP actif';
  return '💎 Adhésion VIP\n\n' +
    details + '\n\n' +
    'Prix : ' + price + '\n' +
    'Statut : ' + status + '\n\n' +
    'Le paiement n\'est pas traité dans le bot : ta demande est transmise à l\'équipe, qui te contacte pour finaliser. ' +
    'Aucun gain de jeu n\'est promis dans le cadre du VIP.\n\n' +
    footer_();
}

/** Section Assistance. */
function supportText_() {
  var contact = getProperty_(PROP_KEYS.SUPPORT_USERNAME);
  var lines = '🆘 Assistance\n\n' +
    'Une question sur le bot, un problème d\'accès ou une demande VIP ? Écris-nous.\n';
  if (contact) {
    lines += 'Contact direct : ' + contact + '\n';
  }
  lines += '\nTu peux aussi utiliser l\'écriture directe ci-dessous : ton message est transmis à l\'équipe.\n\n' +
    'Pour ta sécurité, ne communique jamais de mot de passe ni de données bancaires complètes dans le chat.\n\n' +
    footer_();
  return lines;
}

/** Invitation à écrire un message à l'assistance. */
function supportPromptText_() {
  return '✍️ Écris ton message pour l\'assistance en une seule fois.\n' +
    'Il sera transmis à l\'équipe de NOKiBot.\n\n' +
    'Appuie sur « Annuler » ou envoie /annuler pour abandonner.';
}

/** Confirmation après transmission d'un message d'assistance. */
function supportSentText_() {
  return '✅ Ton message a été transmis à l\'équipe de NOKiBot. ' +
    'Tu recevras une réponse directement dans ce chat.\n\n' + footer_();
}

/** Message honnête quand aucun administrateur n'est configuré. */
function supportUnavailableText_() {
  var contact = getProperty_(PROP_KEYS.SUPPORT_USERNAME);
  if (contact) {
    return 'ℹ️ L\'assistance par le bot n\'est pas encore configurée.\n\n' +
      'Tu peux contacter directement : ' + contact + '\n\n' + footer_();
  }
  return 'ℹ️ L\'assistance n\'est pas encore configurée sur ce bot. ' +
    'Réessaie plus tard ou demande à la personne qui t\'a fait connaître NOKiBot de finaliser le réglage de l\'assistance.\n\n' + footer_();
}

/** Section Jeu responsable. */
function responsibleText_() {
  return '🛡️ Jeu responsable\n\n' +
    '• Ce bot est réservé aux personnes de 18 ans et plus.\n' +
    '• Jouer comporte des risques : dépendance, isolement, endettement.\n' +
    '• Les jeux Aviator et Penalty Shoot sont des démonstrations gratuites à crédits virtuels : ' +
    'aucun argent réel n\'est misé, aucune somme n\'est gagnée et aucun gain réel n\'est promis.\n' +
    '• L\'adhésion VIP est un soutien payant facultatif, sans lien avec un gain ou un résultat de jeu.\n' +
    '• Tu ne peux pas gagner d\'argent avec ce bot.\n\n' +
    'Si le jeu devient un problème : parles-en à quelqu\'un de confiance ou à un professionnel de santé (médecin traitant, psychologue). ' +
    'Tu peux aussi contacter l\'assistance du bot pour en parler.\n\n' + footer_();
}

/** Message d'un utilisateur mineur ou non vérifié qui tente une autre action. */
function gateReminderText_() {
  return '🔞 Merci de confirmer d\'abord que tu as 18 ans ou plus avec /start.';
}

/** Message par défaut pour un message texte libre d'un adulte vérifié. */
function fallbackText_() {
  return '🤖 Je n\'ai pas compris ta demande.\n\nUtilise le menu ci-dessous ou envoie /aide pour la liste des commandes.';
}
