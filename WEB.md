# Requête dans le navigateur (13 décembre 2026)

Elisa : « faire une version web de requete (l’app) pour que quand on clique sur commencer on est l’onboarding ». Son choix pour la fin de
l’onboarding sur le web : « Paiement par carte (Stripe) ».

## Ce qui est en ligne

- « Commencer », les objectifs du héros et « Commencer le parcours » (site français et anglais) ouvrent `https://requeteapp.com/?depuis=site` :
  l’onboarding de l’appli, dans la langue de la page du site. L’objectif choisi sur le site arrive déjà choisi.
- Un nouveau visiteur de `https://requeteapp.com/` voit toujours le site ; qui a un parcours dans ce navigateur revient dans l’appli.
- Tant que les réglages ci-dessous ne sont pas faits, l’onboarding web saute la page de connexion et finit sur un paywall
  « Continue sur ton téléphone » (App Store, Google Play, QR code sur ordinateur). Jamais d’entrée gratuite sur le web.

## Les réglages pour le paiement par carte

Une fois faits, la connexion (obligatoire sur le web) puis le paiement par carte apparaissent d’eux-mêmes. Un abonnement pris sur le web ouvre
aussi l’appli sur le téléphone, et inversement, pour le même compte Requête (même projet RevenueCat, même droit « premium »).

1. **Stripe** (Elisa seulement : identité, IBAN) : un compte Stripe activé.
2. **RevenueCat**, projet Requête :
   - Settings › Account › Stripe : connecter le compte Stripe ;
   - Apps & providers › Web › créer une configuration **Web Billing** (passerelle : le compte Stripe) ;
   - deux produits Web Billing, dans la devise euro (et d’autres devises si voulu) : `fr.requete.web.annuel` (1 an, 44,99 €, essai gratuit
     de 3 jours) et `fr.requete.web.hebdo` (1 semaine, 5,99 €) ;
   - les rattacher au droit **premium**, et les ajouter à l’offre **default** comme paquets `$rc_annual` et `$rc_weekly` ;
   - copier la **clé publique Web Billing** (`rcb_…`) dans `achat-web.js` (`var RC_CLE_WEB = '…';`).
3. **Google Cloud** (projet « Requete », client OAuth « Web application » `473682844926-k354…`) :
   - Origines JavaScript autorisées : `https://requeteapp.com` ;
   - URI de redirection autorisés : `https://requeteapp.com/connexion-retour.html` ;
   - puis `var WEB_GOOGLE = true;` dans `connexion.js`.
4. **Apple** (facultatif, pour « Continuer avec Apple » sur le web) :
   - Certificates, Identifiers & Profiles › Identifiers › **Services IDs** : créer par exemple `fr.requete.web`, cocher « Sign in with Apple »,
     App ID principal `fr.requete.app`, domaine `requeteapp.com`, URL de retour `https://requeteapp.com/connexion-retour.html` ;
   - Supabase › Authentication › Providers › Apple › Client IDs : `fr.requete.app,fr.requete.web` ;
   - puis `var APPLE_WEB = 'fr.requete.web';` dans `connexion.js`.
5. **Pages légales** : avant d’ouvrir le paiement, dire sur le site que l’appli existe aussi dans le navigateur, que l’abonnement web se paie par
   carte (RevenueCat et Stripe, qui traitent le paiement) et s’annule depuis Mon compte, et ce qui s’applique au droit de rétractation pour un
   contenu numérique fourni tout de suite (à faire relire).

Les tests : `tests/retours-0940-appli-web.test.mjs`. Essayer en local : `http://localhost:8080/?web=1&depuis=site`.

## Comment c’est fait

- `index.html`, script de tête : `window.__rqWeb` dans un navigateur (ni l’app iPhone, ni l’appli Android) ; pas de service worker sur le web.
- `connexion.js` : sur le web, un jeton d’identité Google (fenêtre `accounts.google.com`, réponse par `connexion-retour.html`) ou Apple
  (Sign in with Apple JS), puis Supabase comme sur l’iPhone (`grant_type=id_token`).
- `achat-web.js` : le même crochet `REQUETE_ACHAT` que `achat.js`, avec RevenueCat Web Billing (`vendor/revenuecat/purchases.umd.js`, chargé
  seulement sur le web, jamais embarqué dans l’app : `scripts/build-www.mjs`).
- Le paywall, la garde de l’abonnement, Mon compte (« Gérer mon abonnement » ouvre la page de gestion de RevenueCat) ne changent pas
  ailleurs : `appWeb()`, `webTexte()`, `obPaywallTelephoneHTML()`, `obCompteWeb()` dans `index.html`.
