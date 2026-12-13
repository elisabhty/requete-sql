# Requête — Apprends le SQL

Application iPhone (Capacitor) pour apprendre le SQL en pratiquant sur une **vraie base SQLite**. Le site requeteapp.com (`decouvrir/`) la présente.

Depuis le 13 décembre 2026, l’appli s’ouvre aussi dans le navigateur : « Commencer », sur le site, ouvre l’onboarding (`./?depuis=site`). Un nouveau visiteur de l’adresse principale voit toujours le site ; qui a un parcours dans ce navigateur revient dans l’appli. Sur le web, le compte (Google ; Apple quand son identifiant de services existera) et l’abonnement par carte (RevenueCat Web Billing, Stripe) sont branchés depuis le 13 décembre (11 h 05) : voir **[WEB.md](WEB.md)**. Jamais d’entrée gratuite sur le web. L’essai gratuit de l’annuel dure une semaine (Google Play, le web ; l’App Store à régler), expliqué sur le paywall par la frise « Profite de ton essai sans pression », avec un rappel deux jours avant la fin. (Du 13 novembre au 13 décembre, l’appli ne s’ouvrait que dans l’app iPhone et Android.)

Pour essayer le web en local : `http://localhost:8080/?web=1&depuis=site`.

## Fonctionnalités

- **71 cours en vidéo interactive** : chaque cours est une leçon seule, validée par ses moments « À toi » (ni exercice ni quiz)
- **Onboarding** pour démarrer en 30 secondes
- **Planning** personnalisable + séance du jour
- **Défis** métier sans filet
- **Console** SQL libre + visualiseur pas à pas
- **Cartes** : collection de cartes débloquées
- **Notes** : stylo ✎ disponible partout
- **Compte** : profil, stats, export/import, schéma, reset
- Persistance locale (`localStorage`)

## Lancer en local

Ouvre `index.html` dans un navigateur moderne, ou sers le dossier :

```bash
python3 -m http.server 8080
# → http://localhost:8080
```

> Le moteur `sql.js` est dans `vendor/sqljs/` : l’appli marche sans réseau (le service worker `sw.js` garde ses fichiers).

Pour savoir où se trouve quoi dans le code : **[CARTE-DU-CODE.md](CARTE-DU-CODE.md)**.

## Déploiement (prod)

Le site est statique. Options simples :

1. **GitHub Pages** — active Pages sur la branche `main` (dossier `/` ou `/docs`)
2. **Netlify / Vercel / Cloudflare Pages** — pointe vers ce dépôt, build : aucun, publish : `.`

## Stack

- HTML / CSS / JS vanilla
- [sql.js](https://sql.js.org/) (SQLite compilé en WebAssembly)
- JetBrains Mono + system UI

## Licence

Usage personnel / pédagogique — adapte librement.

### Vérification des cours

`node tests/curriculum-production.test.mjs` vérifie les 71 cours (tous en leçon seule) et le contrôle des réponses SQL, sur d’anciens exercices gardés en exemple (tri, alias, contraintes, transactions, triggers et droits).
