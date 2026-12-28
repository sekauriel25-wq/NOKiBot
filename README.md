# NOKiBot

Bot Telegram **en français**, hébergé gratuitement sur **Google Apps Script** (aucun service payant, aucun serveur à louer). Il propose un accueil avec vérification d'âge 18+, un menu interactif, deux sections de jeux en **démonstration à crédits virtuels** (Aviator et Penalty Shoot), des offres et promotions, une adhésion VIP payante gérée par l'équipe, une assistance par messages et des rappels de jeu responsable.

> ⚠️ **18 ans minimum.** Jouer comporte des risques (dépendance, isolement, endettement). Le bot **ne promet aucun gain** et n'affiche **aucun lien d'affiliation ni code promotionnel inventé**.

## Fonctionnalités

| Fonction | Comportement |
| --- | --- |
| Vérification 18+ | Au `/start`, portail « J'ai 18 ans ou plus » / « J'ai moins de 18 ans ». Aucune section, commande ou bouton n'est accessible avant confirmation. Un refus bloque durablement l'accès (seul l'administrateur peut réinitialiser avec `/unblock`). |
| Accueil et menu | Message de bienvenue + menu à boutons inline : Aviator, Penalty Shoot, Offres et promotions, Adhésion VIP, Assistance, Jeu responsable. |
| Aviator (démo) | Tour de démonstration avec crédits virtuels : objectif x1,5 / x2 / x3, mise virtuelle de 50 crédits, résultat tiré au hasard. Aucun argent réel, aucun gain promis. |
| Penalty Shoot (démo) | Tir de démonstration : gauche / centre / droite (but = +100 crédits virtuels). Aucun argent réel, aucun gain promis. |
| Offres et promotions | Affiche `OFFERS_TEXT` (fourni par l'équipe) ou un message honnête « aucune offre active ». Le bot n'invente jamais de lien ni de code. |
| Adhésion VIP | Affiche `VIP_PRICE` et `VIP_DETAILS`, puis enregistre une demande et **notifie l'administrateur** (`/vip` / `/vipoff` pour valider). Aucun paiement n'est débité dans le bot. |
| Assistance | Le message de l'utilisateur est transmis à l'administrateur (`ADMIN_CHAT_ID`) ; l'administrateur répond dans le chat avec `/reply <chat_id> <message>`. Contact `SUPPORT_USERNAME` affiché s'il est défini. |
| Jeu responsable | Bandeau 18+ sur les écrans principaux et page dédiée (`/jeu`) rappelant dépendance, isolement, endettement et interdiction aux mineurs. |
| Français | Tous les textes et boutons du bot sont en français (`Texts.gs`). |

## Architecture (simple, sans dépendance)

| Fichier | Rôle |
| --- | --- |
| `appsscript.json` | Manifeste Apps Script (application web, scope `script.external_request`). |
| `Config.gs` | Constantes (`START_POINTS`, mises, durées) et lecture des propriétés du script. |
| `Texts.gs` | Tous les textes français et le bandeau de jeu responsable. |
| `Telegram.gs` | Appels à l'API Telegram Bot et claviers inline. Le jeton n'est utilisé que dans l'appel. |
| `Store.gs` | État utilisateur (Propriétés du script, clé `user_<chat_id>`), état d'assistance (CacheService), verrou, déduplication des `update_id`. |
| `Games.gs` | Logique des démos Aviator et Penalty Shoot (crédits virtuels). |
| `Handlers.gs` | Routage des messages/commandes/boutons, portail 18+, sections, VIP, assistance, commandes admin. |
| `Main.gs` | `doPost` (webhook protégé par secret), `doGet`, `installBot()`, `getWebhookInfo()`, `deleteWebhook()`, `statusConfiguration()`. |
| `tests/` | Harnais Node qui émule les services Apps Script et l'API Telegram + tests fonctionnels (`npm test`). |

## Prérequis (tous gratuits)

- Un compte Google (Apps Script est inclus).
- Un bot Telegram créé avec [@BotFather](https://t.me/BotFather) qui fournit le **jeton**.
- Optionnel : `Node.js` ≥ 20 pour lancer les tests locaux (`npm test`), et `clasp` (outil gratuit de Google) pour déployer depuis ce dépôt.

## Configuration : Propriétés du script

Dans Apps Script : **Paramètres du projet ⚙ → Propriétés du script → Ajouter une propriété**. Aucune valeur secrète ne doit être écrite dans le code.

| Propriété | Obligatoire | Rôle |
| --- | --- | --- |
| `TELEGRAM_BOT_TOKEN` | **Oui** | Jeton fourni par @BotFather. À ne jamais commiter ni partager. |
| `WEBHOOK_SECRET` | Généré par `installBot()` | Secret comparé au paramètre `?s=` de l'URL du webhook. Tu peux en définir un toi-même (long, aléatoire, sans espaces). |
| `WEBAPP_URL` | Recommandé | URL `/exec` de l'application web déployée (voir étape 4). Prioritaire sur l'URL détectée automatiquement. |
| `ADMIN_CHAT_ID` | Recommandé | Ton `chat_id` Telegram (pour recevoir les demandes VIP/assistance et utiliser `/reply`, `/vip`, `/vipoff`, `/unblock`). Sans lui, ces fonctions répondent honnêtement qu'elles ne sont pas encore joignables. |
| `SUPPORT_USERNAME` | Optionnel | Contact affiché dans l'espace Assistance, par ex. `@MonPseudo`. |
| `OFFERS_TEXT` | Optionnel | Texte des offres et promotions, fourni par l'équipe (vrais liens/codes uniquement). Vide = « aucune offre active ». |
| `VIP_PRICE` | Optionnel | Prix affiché de l'adhésion VIP, par ex. `5 € / mois`. Vide = montant communiqué par l'équipe. |
| `VIP_DETAILS` | Optionnel | Description de l'adhésion VIP. Vide = texte par défaut prudent, sans promesse de gain. |

**Trouver son `ADMIN_CHAT_ID`** : écris à ton bot depuis Telegram, puis appelle `getWebhookInfo()` ? Non — le plus simple est d'utiliser un bot d'identité gratuit (par ex. `@userinfobot`) qui renvoie ton identifiant numérique, ou `getUpdates` depuis Apps Script. L'identifiant d'un chat privé est un nombre (souvent 9 à 10 chiffres).

## Déploiement pas à pas (éditeur Apps Script, aucune installation)

1. Ouvre <https://script.google.com> → **Nouveau projet**, renomme-le « NOKiBot ».
2. Recopie les fichiers du dépôt :
   - `Config.gs`, `Texts.gs`, `Telegram.gs`, `Store.gs`, `Games.gs`, `Handlers.gs`, `Main.gs` (un fichier `.gs` par fichier, même nom) ;
   - `appsscript.json` : active **Afficher les fichiers manifestes** (⚙ à côté de « Paramètres du projet ») puis remplace son contenu.
3. Ajoute les propriétés du script (`TELEGRAM_BOT_TOKEN` au minimum, voir tableau ci-dessus).
4. **Déployer → Nouveau déploiement** → type **Application web** :
   - *Exécuter en tant que* : **Moi** ;
   - *Qui a accès* : **Tout le monde** (nécessaire pour que Telegram puisse appeler le webhook ; l'accès reste protégé par le secret `?s=`) ;
   - clique **Déployer**, autorise les accès demandés (scope `script.external_request`), puis **copie l'URL** qui se termine par `/exec`.
5. Ajoute la propriété `WEBAPP_URL` avec cette URL `/exec` (sans paramètre).
6. Dans l'éditeur, choisis la fonction **`installBot`** puis **Exécuter** : elle enregistre le webhook Telegram (avec le secret) et la liste des commandes. Tu dois voir `NOKiBot installé : webhook et commandes configurés.`
7. Ouvre Telegram, envoie `/start` à ton bot : le portail 18+ doit s'afficher, puis le menu après confirmation.
8. Vérifie avec `getWebhookInfo()` (URL, `pending_update_count`) ou `statusConfiguration()` (indique `défini`/`absent` pour chaque propriété **sans révéler les valeurs**). `doGet` répond `NOKiBot en ligne.`

> **Après chaque modification du code** : **Déployer → Gérer les déploiements → ✏️ → Modifier la version → Déployer**. L'URL `/exec` ne change pas.
> `installBot` doit être relancé si tu changes de déploiement, si tu supprimes `WEBHOOK_SECRET` ou si le webhook a été révoqué.

### Variante en ligne de commande (clasp, gratuit)

```bash
npm install -g @google/clasp
clasp login
cp .clasp.json.example .clasp.json   # renseigne "scriptId" (Menu Apps Script : Paramètres du projet)
clasp push
clasp run installBot                 # ou exécute installBot depuis l'éditeur
```

`.clasp.json` et `.clasprc.json` (jetons d'accès locaux) sont ignorés par Git (`.gitignore`) : ne les commite jamais.

## Commandes

- Utilisateur : `/start`, `/menu`, `/jeu` (ou `/responsable`), `/aide` (ou `/help`), `/annuler`.
- Administrateur (`ADMIN_CHAT_ID`) :
  - `/reply <chat_id> <message>` : envoyer une réponse d'assistance dans le chat d'un utilisateur ;
  - `/vip <chat_id>` : marquer un membre comme VIP actif (après paiement reçu **hors bot**) ;
  - `/vipoff <chat_id>` : retirer le statut VIP ;
  - `/unblock <chat_id>` : réinitialiser un refus 18+ pour permettre une nouvelle confirmation.

## Tests locaux

```bash
npm test
```

Le harnais (`tests/harness.js`) charge les fichiers `.gs` dans une machine virtuelle Node et émule `UrlFetchApp`, `PropertiesService`, `CacheService`, `LockService`, `ContentService`, `Utilities` et `ScriptApp` — **aucun appel réseau réel**, aucune dépendance npm. Les tests (`tests/bot.test.js`) vérifient : portail 18+ et refus persistant, menu français complet, rounds Aviator/Penalty déterministes, recharge virtuelle gratuite, demande VIP et double-envoi, assistance et `/reply`, commandes admin, rejet des requêtes webhook sans secret, déduplication des `update_id`, `installBot` et absence du jeton/secret dans les messages, journaux et fichiers source.

## Sécurité des identifiants

- Le jeton Telegram vit **uniquement** dans la propriété de script `TELEGRAM_BOT_TOKEN`. Il est lu à l'exécution par `getToken_()` et jamais journalisé ; aucun chat ne peut le voir.
- `doPost` ignore toute requête dont le paramètre `?s=` ne correspond pas à `WEBHOOK_SECRET` (l'application web Apps Script étant publique par nature, ce secret est le contrôle d'accès). Ne partage pas l'URL complète, dont elle contient le secret.
- En cas de fuite : révoque le jeton dans @BotFather (`/revoke`), remplace `TELEGRAM_BOT_TOKEN`, puis supprime `WEBHOOK_SECRET` et relance `installBot()` pour générer un nouveau secret et réenregistrer le webhook.
- Les propriétés du script sont visibles par les éditeurs du projet Apps Script : limite les accès au compte Google propriétaire.
- Le bot ne demande jamais de mot de passe, de données bancaires ni de code de paiement dans le chat (rappelé dans l'écran Assistance). Les modalités de paiement VIP sont communiquées par l'équipe, hors bot.

## Jeu responsable et limites

- Les jeux Aviator et Penalty Shoot sont des **démonstrations à crédits virtuels** : pas d'argent réel, pas d'achat, pas de retrait, recharge gratuite quand le solde est insuffisant. Aucun gain réel n'est promis ; les textes le rappellent à chaque écran.
- La confirmation 18+ est une déclaration sur l'honneur (Telegram ne fournit pas de vérification d'identité).
- **À configurer / à décider par l'équipe** : `ADMIN_CHAT_ID`, `SUPPORT_USERNAME`, `OFFERS_TEXT`, `VIP_PRICE`, `VIP_DETAILS`, et le déroulement du paiement VIP (reçu hors bot). Le bot n'intègre aucun prestataire de paiement — conformément à l'objectif « aucun service payant » — et n'affiche donc aucun lien d'affiliation ni code promotionnel tant que `OFFERS_TEXT` n'est pas fourni.
- Selon les pays, la promotion de jeux d'argent est réglementée : l'éditeur du bot doit vérifier la conformité locale avant de publier des offres ou de vendre un VIP.
- Limites techniques d'Apps Script : les Propriétés du script stockent environ 500 utilisateurs (`user_<chat_id>`) ; au-delà, migrer `getUser_`/`saveUser_` (`Store.gs`) vers Google Sheets (gratuit). L'état « assistance en attente » est éphémère (CacheService, 15 min). Les quotas gratuits Apps Script (appels UrlFetch, temps d'exécution) s'appliquent.

## Maintenance

- Modifier les textes : `Texts.gs` uniquement. Les écrans ajoutent automatiquement le bandeau `footer_()`.
- Modifier les réglages (mise virtuelle, récompense, crédits initiaux, durées) : `Config.gs`.
- Ajouter une section : un bouton dans `mainMenuKeyboard_()` (`Telegram.gs`), un texte dans `Texts.gs`, une branche dans `handleCallbackQuery_()` (`Handlers.gs`).
