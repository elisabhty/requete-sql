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

