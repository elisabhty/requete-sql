# Requête dans le navigateur (13 décembre 2026)

Elisa : « faire une version web de requete (l’app) pour que quand on clique sur commencer on est l’onboarding ». Son choix pour la fin de
l’onboarding sur le web : « Paiement par carte (Stripe) ».

## Ce qui est en ligne

- « Commencer », les objectifs du héros et « Commencer le parcours » (site français et anglais) ouvrent `https://requeteapp.com/?depuis=site` :
  l’onboarding de l’appli, dans la langue de la page du site. L’objectif choisi sur le site arrive déjà choisi.
- Un nouveau visiteur de `https://requeteapp.com/` voit toujours le site ; qui a un parcours dans ce navigateur revient dans l’appli.
- Le 13 décembre, 11 h 05 (Elisa : « là c à toi »), le paiement par carte est branché : la connexion Google (obligatoire sur le web), puis le
  paywall avec les deux offres, l’essai de 7 jours sur l’annuel, et la fenêtre de paiement de RevenueCat (Stripe). Jamais d’entrée
  gratuite sur le web : sans abonnement confirmé, le paywall.
- Le 17 décembre, 12 h 19 (Elisa : « ouvrir l’application à tout le monde et mettre le paywall après avoir fini la première leçon ») : une fois
  connecté, l’appli s’ouvre sans abonnement, avec la première leçon ; le paywall vient à la deuxième (`obLeconPayante`, comme sur le téléphone).

## Les réglages pour le paiement par carte (faits le 13 décembre, sauf Apple et la TVA)

Une fois faits, la connexion (obligatoire sur le web) puis le paiement par carte apparaissent d’eux-mêmes. Un abonnement pris sur le web ouvre
aussi l’appli sur le téléphone, et inversement, pour le même compte Requête (même projet RevenueCat, même droit « premium »).

1. **Stripe** (Elisa seulement : identité, IBAN) : un compte Stripe activé. ✅ (compte HORMEND AI LABS ; numéro de TVA à ajouter si
   l’entreprise n’est pas en franchise en base, et les taxes de RevenueCat Web Billing à activer dans ce cas)
2. **RevenueCat**, projet Requête :
   - Settings › Account › Stripe : connecter le compte Stripe ;
   - Apps & providers › Web › créer une configuration **Web Billing** (passerelle : le compte Stripe) ;
   - deux produits Web Billing, dans la devise euro (et d’autres devises si voulu) : `fr.requete.web.annuel` (1 an, 44,99 €, essai gratuit
     d’une semaine, pour qui n’a jamais rien acheté) et `fr.requete.web.hebdo` (1 semaine, 5,99 €) ;
   - les rattacher au droit **premium**, et les ajouter à l’offre **default** comme paquets `$rc_annual` et `$rc_weekly` ;
   - copier la **clé publique Web Billing** (`rcb_…`) dans `achat-web.js` (`var RC_CLE_WEB = '…';`). ✅ (configuration « Requête Web »)
3. **Google Cloud** (projet « Requete », client OAuth « Web application » `473682844926-k354…`) :
   - Origines JavaScript autorisées : `https://requeteapp.com` ;
   - URI de redirection autorisés : `https://requeteapp.com/connexion-retour.html` ;
   - puis `var WEB_GOOGLE = true;` dans `connexion.js`. ✅
4. **Apple** (« Continuer avec Apple » sur le web) ✅ (13 décembre, 11 h 40 : Services ID `fr.requete.web`, App ID principal `fr.requete.app`,
   retours `https://requeteapp.com/connexion-retour.html` et celui de Supabase ; Supabase › Apple › Client IDs : `fr.requete.app,fr.requete.web`) :
   - Certificates, Identifiers & Profiles › Identifiers › **Services IDs** : créer par exemple `fr.requete.web`, cocher « Sign in with Apple »,
     App ID principal `fr.requete.app`, domaine `requeteapp.com`, URL de retour `https://requeteapp.com/connexion-retour.html` ;
   - Supabase › Authentication › Providers › Apple › Client IDs : `fr.requete.app,fr.requete.web` ;
   - puis `var APPLE_WEB = 'fr.requete.web';` dans `connexion.js`.
5. **Pages légales** : avant d’ouvrir le paiement, dire sur le site que l’appli existe aussi dans le navigateur, que l’abonnement web se paie par
   carte (RevenueCat et Stripe, qui traitent le paiement) et s’annule depuis Mon compte, et ce qui s’applique au droit de rétractation pour un
   contenu numérique fourni tout de suite (à faire relire). ✅ (Conditions et Confidentialité du 13 décembre ; le droit de rétractation de
   14 jours est accordé sur le web, plutôt que d’y faire renoncer sans case à cocher : à faire relire par un professionnel)

## L’essai d’une semaine (13 décembre)

Elisa : « je veux une semaine d’essai plutôt que 3 jours et bien expliqué […] : profitez de votre essai sans pression ».

- **Google Play** : l’offre `essai-3-jours` de l’abonnement `fr.requete.app.annuel` (forfait `annuel`) a maintenant une phase gratuite de
  7 jours (son identifiant ne peut plus changer). ✅
- **RevenueCat Web Billing** : `fr.requete.web.annuel`, 1 semaine. ✅
- **App Store Connect** : Abonnements › Requête Premium › Annuel › Prix de l’abonnement › Offres d’introduction : l’offre de 3 jours
  supprimée, « Gratuit la première semaine » (durée **1 semaine**) dans les 175 pays, du 13 décembre, sans date de fin. ✅ (13 décembre,
  11 h 17, Elisa connectée)
- Le paywall dit la durée que donne la boutique (« 7 jours », une semaine s’écrit en jours) et, sous les offres, la frise « Profite de ton
  essai sans pression » : aujourd’hui (tout débloqué, 0 €), le rappel deux jours avant la fin, le jour du premier prélèvement.
- Le rappel est une notification de l’app du téléphone (`essaiRappelAuto`, id 600), posée si les notifications sont autorisées. Sinon, et
  sur le web (RevenueCat n’envoie pas de rappel pour un essai de moins d’un mois), la frise ne le promet pas : « Annule quand tu veux, sans
  frais ».

Les tests : `tests/retours-0940-appli-web.test.mjs`. Essayer en local : `http://localhost:8080/?web=1&depuis=site`.

## Comment c’est fait

- `index.html`, script de tête : `window.__rqWeb` dans un navigateur (ni l’app iPhone, ni l’appli Android) ; pas de service worker sur le web.
- `connexion.js` : sur le web, un jeton d’identité Google (fenêtre `accounts.google.com`, réponse par `connexion-retour.html`) ou Apple
  (Sign in with Apple JS), puis Supabase comme sur l’iPhone (`grant_type=id_token`).
- `achat-web.js` : le même crochet `REQUETE_ACHAT` que `achat.js`, avec RevenueCat Web Billing (`vendor/revenuecat/purchases.umd.js`, chargé
  seulement sur le web, jamais embarqué dans l’app : `scripts/build-www.mjs`).
- Le paywall, la garde de l’abonnement, Mon compte (« Gérer mon abonnement » ouvre la page de gestion de RevenueCat) ne changent pas
  ailleurs : `appWeb()`, `webTexte()`, `obPaywallTelephoneHTML()`, `obCompteWeb()` dans `index.html`.

## Le paywall qui donne envie de commencer (13 décembre, 11 h 17)

Elisa, avec une maquette de paywall : « faire un mixe […] pour donner envie le plus possible que la personne clique sur commencer ->
vérifier les études, met surtout l’accent sur les mots : essai / 0 euros aujourd’hui / résiliable à tout moment ».

- Pris de la maquette : le bouton « Commencer mon essai gratuit » avec, dans le bouton, « 0 € aujourd’hui · Résiliable à tout
  moment » ; « 0 € » d’abord dans la frise ; « 0 € aujourd’hui » en vert sur la carte annuelle ; « Résiliable » dans les réassurances.
  Le reflet qui passe sur le bouton existait déjà.
- Laissé de côté : la note 4,9/5, « +12 400 apprenants » et l’avis de « Sarah M. » (inventés), le « certificat SQL vérifié »
  (l’appli n’en délivre pas, voir les Conditions), le prix barré de 311,48 € (jamais pratiqué), 0,86 € par semaine écrit plus gros
  que 44,99 € par an (Apple refuse : le montant facturé doit rester le prix le plus visible), « annulable en 1 clic » (faux sur
  iPhone), les noms de marques.

## Le lien entre le téléphone et l’ordinateur (13 décembre, 11 h 40)

Elisa : « comment les gens vont faire le lien ». Le compte Requête est le lien : le même compte (Apple ou Google) sur le téléphone et
sur l’ordinateur donne le même identifiant Supabase, donc le même parcours et le même abonnement (RevenueCat suit cet identifiant).
Apple sur le web passe par un identifiant de services rattaché à l’App ID de l’appli : Apple donne alors le même identifiant d’utilisateur
que sur l’iPhone, même avec « Masquer mon adresse e-mail ». La page du compte du navigateur le dit sous ses boutons ; Mon compte, dans
l’appli, dit avec quoi on est connecté.

Prochaine idée (pas faite) : « Se connecter avec ton téléphone », un QR code sur l’ordinateur, scanné avec l’appli déjà connectée
(comme WhatsApp Web) ; il faut une publication de l’appli.


## La discussion du site (13 décembre)

Elisa, 12 h 54 : « est-ce qu'on peut faire comme un chat mais avec le chat en bas avec une bulle on peut parler avec lui, mais comment
je peux répondre à la personne ? » ; « oui » à la bulle faite maison, réponses depuis Telegram ; 13 h 01 : seulement sur le site, elle
s'arrête au passage dans l'appli.

- **La bulle** (`decouvrir/discussion.js`, `discussion.css`, `discussion-chat.webp`) : la mascotte en bas à droite des pages du site
  (accueil, fiche d'un parcours, conditions, confidentialité, mentions légales ; en français et en anglais). Pas sur la vidéo de
  « Commencer », ni la connexion, ni l'appli, ni une page ouverte depuis l'appli. Trois questions toutes prêtes, un e-mail facultatif
  pour recevoir la réponse si l'on quitte le site.
- **La base** (`supabase/migrations/20261213120643_discussion_site.sql`) : des tables privées ; le site n'appelle que
  `discussion_envoyer`, `discussion_lire` et `discussion_email`, avec une clé tirée au hasard par le navigateur (la base n'en garde que
  l'empreinte). Garde-fous contre les abus ; une discussion est effacée 12 mois après son dernier message.
- **Telegram** (`supabase/functions/discussion-telegram`) : chaque message arrive chez Elisa par son bot ; « Répondre » sur le message
  l'envoie dans la bulle (👍 sur sa réponse quand c'est arrivé) ; si la personne a quitté le site et laissé son e-mail, la réponse part
  aussi par e-mail (Resend, avec `RESEND_API_KEY` et `ALERTE_MAIL_DE` déjà là pour les retours de l'appli ; tant que le domaine
  requeteapp.com n'est pas vérifié chez Resend, l'e-mail ne peut pas partir et le bot le dit).

**À faire une fois, par Elisa** :
1. Telegram › @BotFather › `/newbot` : un nom (« Requête Aide ») et un identifiant finissant par `bot` ; copier la clé donnée.
2. supabase.com › projet requete-sql › Edge Functions › Secrets › Add new secret : `TELEGRAM_BOT_TOKEN`, avec cette clé.
3. Ouvrir https://ynuenrxozcpkrjdbeftc.supabase.co/functions/v1/discussion-telegram?installer=1 : la page donne un lien `t.me/…` ;
   l'ouvrir sur le téléphone et toucher « Démarrer ». Le bot répond « C'est relié ✅ ».
Pour relier un autre compte Telegram : vider `requete_private.discussion_telegram`, puis recommencer l'étape 3.

## 13 décembre, 13 h 43 : la mascotte de la bulle, la FAQ, et le web sans compte

- **La bulle du site** : la mascotte entière (« Il présente »), animée à l'arrivée et au survol, avec sa bulle aux trois points ;
  au premier passage, « Appuie sur la bulle si tu as besoin d'aide ». Les onze questions de la FAQ de l'accueil en boutons, avec
  leur réponse mot pour mot après « Requête est en train d'écrire… » (rien ne part sur Telegram) ; une question tapée : les trois
  points, puis « Message bien reçu ». L'e-mail : « même si tu quittes le site, tu recevras la réponse directement dans ta boîte
  mail » (vrai seulement une fois le domaine requeteapp.com vérifié chez Resend, voir plus haut).
- **Le web sans compte** : « Continuer sans compte » revient dans le navigateur. Le paywall montre les prix (RevenueCat sous un
  identifiant anonyme, pour lire les prix seulement) ; « Commencer » ou « Restaurer » ouvre la page du compte (« Pour t'abonner,
  connecte-toi : ton abonnement te suivra aussi sur ton téléphone », « Revenir aux offres ») ; une fois connecté, la fenêtre de
  paiement s'ouvre toute seule. Un achat ne se fait jamais sans compte.
- **L'avis de Sofia B.** (étape 11) : sur une carte large, la photo descend sur le visage (le lecteur cachait la bouche).

## 13 décembre, 14 h 11 : l’appli sur un ordinateur, et des passages sans à-coup

Elisa, avec des captures de Preply et d’Uxcel : « regarde ces pages, elles s’adaptent bien au format écran d’ordi par rapport à mon
site / appli […] vérifie qu’on est bien fluide quand on passe de page en page (pas de petit grand flash, saut, etc.) ».

- **html.rq-web** (posée par le script de tête, jamais dans l’app iPhone ni Android) : la mise en page du navigateur, dans
  `responsive.css`, section 10.
- **Plus de cadre arrondi** avec sa marge de 14 px : l’appli occupe la fenêtre. En venant du site (violet d’un bord à l’autre),
  l’onboarding arrive au même endroit.
- **Le menu à gauche dès 900 px** (au lieu de 1 180) : la fenêtre d’un navigateur sur un portable fait souvent 1 000 à 1 150 px.
- **L’onboarding en deux moitiés dès 1 024 × 560** (`obCote`, `#ob-cote`) : à gauche, un panneau lavande. Avant les questions, ce qui
  t’attend (les premiers modules, les leçons vidéo, les défis) ; à partir du prénom, ton parcours sur mesure, une ligne par réponse
  qui se remplit, la question en cours surlignée, la date de fin estimée avec les jours. Le paywall garde alors sa colonne, à
  droite. Le panneau est posé une fois, puis seuls ses textes changent.
- **Le bouton jaune ne bouge plus** d’une page à l’autre (il montait de 50 px quand « Passer » apparaissait dessous).
- **Le chargement** : sur le web, il part dès que l’appli est prête, et son logo n’apparaît qu’au bout de 700 ms (le plus souvent,
  jamais) : du site, on passe du violet au violet, puis à l’onboarding en fondu.
- **L’onboarding refermé** (abonnement, pseudo) s’efface en 0,45 s sur l’appli (`obVoileWeb`), au lieu d’un passage sec du violet
  au clair.

## 13 décembre, 15 h 03 : l’attente dans la discussion, qui écrit, la connexion sur ordinateur

- **Après une question tapée**, « Requête est en train d’écrire… » reste 1 min 30 (`ATTENTE_MS`) : la réponse envoyée depuis Telegram
  arrive à sa place. Sans réponse au bout de 1 min 30, le message de réception et la carte de l’e-mail. Pendant l’attente, la
  discussion regarde les nouveaux messages toutes les 3 s.
- **Qui écrit** : chaque série de messages commence par « Requête » (à gauche) ou « Moi » (à droite), dès le message d’accueil.
- **L’icône** recadrée : les deux oreilles dans le rond (`discussion-chat.webp?v=2`).
- **Le panneau de gauche** rapetisse d’un bloc dans une fenêtre moins haute (`obCoteAjuster`) : il ne touche plus la preuve du bas.
- **La connexion sur ordinateur** : une carte au milieu de la colonne, arrondie partout, à la taille des autres pages ; le haut
  assombri (« Ton parcours est prêt ») laisse sa place, le panneau de gauche le dit déjà. La colonne de droite garde 492 px à l’écran
  sur toutes les pages : « Retour » ne se décale plus d’une page à l’autre.

## 13 décembre, 15 h 18 : la barre étroite, le cours en plein écran, la colonne de l’onboarding

- **De 720 à 1 023 px** (la fenêtre d’un navigateur qui n’est pas en plein écran), une barre étroite à gauche : les icônes et leur
  nom dessous, au lieu de la barre d’onglets du téléphone étirée en bas. Le menu complet dès 1 024 px.
- **Le cours en vidéo** prend toute la fenêtre (il flottait par-dessus la page depuis que l’appli occupe la fenêtre) ; la vidéo et
  ses commandes restent au milieu, 760 px au plus.
- **Les pages de l’onboarding** ont la largeur du bouton jaune (480 px à l’écran) à toutes les tailles du web.
- **La connexion** en carte arrondie à toutes les tailles du web (plus coupée par le bas de l’écran) ; avec le panneau de gauche,
  au milieu de la colonne.

## 13 décembre, 15 h 30 : le visage de Sofia B. sur ordinateur

Sur un écran large, la photo de l’avis (étape 11) est plus large que haute et le lecteur en couvre le bas : le cadrage fixe coupait
le haut du visage. Dans un navigateur, `obTvCadrer` place le milieu du visage (`OB_TV_VISAGE`, 35 % de la hauteur de la photo) au
milieu de ce qui reste visible au-dessus du lecteur, et recommence à chaque taille de la carte (ResizeObserver).

## 13 décembre, 15 h 37 : le pseudo, la connexion, le paywall

- **Le pseudo** : la ligne « Disponible » garde sa place sous le champ dès l’arrivée sur la page, et revient en vue après chaque
  réponse de la base (`psAfficher` → `obChampEnVue`) ; elle ne tombe plus sous le bouton jaune.
- **La connexion** : « Continuer sans compte » avant « Déjà inscrit·e sur l’application ? » ; plus de phrase dessous sur le web.
- **Le paywall** plus aéré sur le web (plus d’espace entre le titre, les avantages, les offres, la frise et la preuve) ; un prénom
  très long passe à la ligne.
- Sur le web, s’abonner demande un compte (Apple ou Google) ; « Continuer sans compte » mène au paywall, et « Commencer » ouvre la
  connexion. Un achat sans compte (identifiant anonyme de RevenueCat) aurait été possible, mais l’abonnement n’aurait tenu qu’à ce
  navigateur. **Décision d’Elisa, 13 décembre, 16 h 09 : « oui compte obligatoire ».** Pas d’achat anonyme.
  16 h 10 (« enlève du coup le continuer sans compte ») : la page de connexion du web ne propose plus « Continuer sans compte » (l’app
  iPhone et Android le gardent ; depuis Mon compte, « Plus tard » reste).

## 13 décembre, 15 h 56 : le paywall dans une fenêtre basse

Dans une fenêtre d’environ 1 210 × 565, le paywall ne tenait plus, même à sa plus petite échelle : la frise de l’essai et la preuve
passaient sous le bouton jaune. Le panneau de gauche ne s’affiche plus qu’à partir de 620 px de haut (en dessous, la page seule, et
le paywall sur deux colonnes dès 900 px de large) ; l’espace ajouté à 15 h 37 ne s’applique que si la page a la place ; à côté du
panneau, la preuve n’est plus répétée sous les offres ; le bouton jaune à hauteur fixe seulement dès 720 px de haut.

## 13 décembre, 16 h 31 : rentrer dans l’appli depuis le site

De retour sur le site sans être connectée (l’onboarding déjà fait), on tombait sur le paywall de la garde, et le temps que le
paiement se charge, sur « Continue sur ton téléphone » ; la connexion n’y était qu’un petit lien, « Mon compte ». Avec le compte
obligatoire : la page de connexion d’abord (`obCompteBloque`, comme avant 13 h 43), sans « Retour » ni « Plus tard » ; connectée,
l’appli si l’abonnement suit le compte (celui pris sur l’iPhone aussi, avec le même compte Apple ou Google), sinon le paywall.
Pendant que le paiement se charge, le paywall attend (`obPrixEtat` → « attente ») au lieu de proposer le téléphone.

## 13 décembre, 16 h 46 — la connexion, puis les offres : un passage au lieu d’un saut

Elisa : « c’est vraiment brutal et pas fluide quand on fait la connexion -> récupère offre, c’est trop rapide ».

- Dans le navigateur, une fois la fenêtre d’Apple ou de Google refermée, la carte de connexion devient un passage
  (`obConnexionPassage`) : une coche verte, « C’est bon, Elisa ! », puis ce qui se passe (« On récupère ton abonnement… »,
  « On prépare tes offres… » ou « Ton abonnement est là, on y va ! »), avec une petite barre qui avance.
- Le passage dure le temps que RevenueCat réponde : 1,6 s au moins, 6 s au plus pour l’abonnement, 4 s au plus pour les prix.
- Pas abonnée : la carte s’efface (0,28 s), puis le paywall entre avec ses offres déjà chargées. Abonnée : l’appli arrive sous
  le voile violet, qui dure maintenant 0,6 s.
- Pendant le passage, ni « Retour », ni « Plus tard », ni les boutons d’Apple et de Google.
- Même passage depuis « J’ai déjà un compte » (« On récupère ta progression… », puis l’abonnement), et quand on se connecte
  pour payer (« On reprend là où tu en étais… »).
- L’app iPhone et Android ne changent pas. Tests : `tests/retours-1646-passage-connexion.test.mjs`.

## 13 décembre, 17 h 00 — l’appli sur ordinateur, écran par écran

Elisa : « regarde maintenant la session que j’ai ouverte pour améliorer la responsivité de manière UI UX ». Vu dans sa session
(1 349 × 693, connectée, abonnée), section 11 de `responsive.css`, tout sous `html.rq-web` :

- **Accueil (dès 1 180 px)** : deux colonnes. À gauche, la carte du cours puis le parcours (712 px au lieu de 1 040) ; à droite,
  les chiffres et la série, qui restent en vue pendant qu’on descend. Dans le navigateur, `renderHomeHero` les regroupe dans
  `.lq-rail` ; sur le téléphone, ils restent l’un sous l’autre, comme avant.
- **Mon compte (dès 1 180 px)** : deux colonnes sous la carte violette (progression et accomplissements à gauche ; données,
  réglages et aide à droite), au lieu de lignes de réglages de 1 000 px.
- **Pratiquer** : la console seule prend toute la largeur ; « Relever un défi » à sa taille, plus un bandeau d’un bord à l’autre.
- **Onglets** : plus de barre de titre du téléphone (« Planning », « Mon compte ») en haut, le menu à gauche le dit déjà.
- **Souris** : les chiffres, la série et les leçons du parcours réagissent au survol (sans mouvement si on l’a désactivé).
- Tests : `tests/retours-1700-ordi-ecrans.test.mjs`.

## 13 décembre — de « Commencer » aux premières questions

Les règles de la section 12 de `responsive.css` concernent le navigateur. En fenêtre partagée et en paysage, la mascotte
et les actions se placent côte à côte. Les deux réponses à la demande de statistiques gardent la même surface. Quand la
hauteur manque, la fiche de connexion peut défiler jusqu’aux mentions. Une rotation recalcule la mise en page même pendant
la saisie du prénom. L’ouverture du clavier seule conserve l’échelle.

Depuis le site, le navigateur télécharge le moteur SQL pendant la lecture de la page. Le premier affichage attend les
scripts de fin de page pour que le lien « J’ai déjà un compte » soit disponible même si le moteur est déjà en cache.

Avec Playwright et Chromium installés, lancer `node tools/vitrine/verifier-entree.mjs` depuis la racine du dépôt.
La variable facultative `CHROMIUM_PATH` désigne un exécutable local. Ce contrôle parcourt dix tailles de fenêtre en
français et en anglais, avec un objectif présélectionné en anglais. Le navigateur de test bloque les appels externes.

## 13 décembre, 22 h 57 — le passage après la connexion, en anglais

Elisa : « le c'est bon Elisa, on récupère ta progression du site internet est pas traduit en anglais ». Les textes du passage
(16 h 46) ont leur traduction dans `langue-en.js` : « All set, Elisa! », « Getting your subscription… », « Getting your offers
ready… », « Your subscription is here, let’s go! », « Picking up where you left off… », « Getting your progress… ».
Tests : `tests/retours-2257-passage-anglais.test.mjs`.

## 13 décembre — accueil web en paysage et en fenêtre partagée

La section 13 de `responsive.css` adapte les cinq onglets du menu à la hauteur disponible. Si le menu ne tient
plus avec des boutons de 48 px, il défile indépendamment. Entre 720 et 899 px de large, la carte du cours et
les statistiques se placent côte à côte dès que la largeur utile le permet. Sur les téléphones en paysage
avec les onglets en bas, le module se place à côté du message de bienvenue.

`node tools/vitrine/verifier-accueil.mjs` utilise le même environnement que le contrôle d’entrée. Il mesure le
menu et la première leçon sur un rendu local isolé avec un parcours d’exemple, en français et en anglais.
Les 17 vérifications par langue incluent une rotation dans les deux sens et une encoche simulée.

## 13 décembre — les offres après la connexion

La section 14 de `responsive.css` place le récapitulatif du cours à gauche des tarifs en paysage quand la hauteur
est limitée. Sur les petits écrans où les deux offres ne tiennent pas avec le bouton, la page défile d’un seul
tenant, des liens « Retour » et « Restaurer » jusqu’aux conditions de renouvellement. Sur ordinateur, le panneau
de gauche reprend uniquement les réponses renseignées pendant le parcours.

`node tools/vitrine/verifier-entree.mjs` vérifie aussi la sélection annuelle et hebdomadaire sur treize tailles de
fenêtre en français et en anglais. Le test simule les prix et l’essai en local, sans compte ni transaction.
