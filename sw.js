/* Service worker de Requête.

   Objectif : l'app démarre sans réseau. Le moteur SQL (sql-wasm.wasm) et la
   page elle-même sont mis en cache au premier passage.

   Stratégies :
   - navigations (index.html) → réseau d'abord, cache en repli. Une nouvelle
     version se voit donc dès qu'il y a du réseau, sans coincer hors ligne.
   - page vitrine (decouvrir/) → réseau d'abord pour tout, rangée sous sa propre
     adresse, jamais à la place de index.html.
   - reste des fichiers du site → cache d'abord, réseau en repli, et la réponse
     réseau est rangée au passage.
   - domaines tiers (polices) → jamais interceptés : on laisse le navigateur
     échouer seul plutôt que de faire attendre le service worker.

  CACHE change à chaque déploiement des ressources. APP_VERSION concerne
  les données utilisateur : ne pas le modifier pour un rafraîchissement. */

const CACHE = 'requete-2026-11-29-module-v3176';

/* 25 novembre, 23 h : dans l’appli Android (https://localhost, sans port), pas de service worker. Il gardait les anciens
   fichiers (maj.js) et cassait la mise à jour à distance (voir le haut de index.html). Un worker installé là ne range rien,
   n’intercepte rien, et se retire de lui-même avec ses fichiers, puis recharge la page. Le site (requeteapp.com), l’iPhone
   (capacitor://) et la mise au point (http://localhost:port) ne sont pas concernés. */
const DANS_L_APPLI = self.location.protocol === 'https:' && self.location.hostname === 'localhost' && !self.location.port;

const PRECACHE = [
  './safari-surface.css?v=14',
  './safari-surface.js?v=9',
  './responsive.css?v=12',
  './onboarding-focus.js',
  './maj.js?v=3',
  './langues.js?v=4c34a6ed',
  './langue-en.js?v=a945f425',
  './langue-en-defis.js?v=45bd0376',
  './langue-en-entretien.js?v=91e56a7f',
  './multiplayer-security.js?v=12',
  './achat.js?v=15',
  './compte-moteurs.js?v=3',
  './connexion.js?v=8',
  './achat-web.js?v=6',
  './memo-collection.css?v=5',
  './onboarding-vitrine.css?v=93',
  './',
  './index.html',
  './home-journey.css',
  './manifest.webmanifest',
  './anim-responsive.css',
  './ux-polish.css',
  './design-premium.css',
  './design-premium.js',
  './assets/curseur.js',
  './import-formats.js',
  './ludique.css',
  './assets/fonts/bricolage-grotesque-bold.woff2',
  './assets/fonts/bricolage-grotesque-regular.woff2',
  './assets/fonts/inter-medium.woff2',
  './assets/fonts/inter-semibold.woff2',
  './assets/fonts/inter-bold.woff2',
  './assets/fonts/inter-extrabold.woff2',
  './assets/fonts/jetbrains-mono.woff2',
  './vendor/sqljs/sql-wasm.js',
  './vendor/sqljs/sql-wasm.wasm',
  './assets/mascotte-requete.png',
  './assets/mascotte-autocollant.webp',
  './assets/chat-allumette.webp',
  './assets/chat-allumette-fixe.webp',
  './assets/chat-coucou.webp',
  './assets/chat-coucou-fixe.webp',
  './assets/chat-bravo.webp',
  './assets/chat-bravo-fixe.webp',
  './assets/chat-question.webp',
  './assets/chat-question-fixe.webp',
  './assets/widget-cheminee.webp',
  './assets/chat-ordi.webp',
  './assets/chat-ordi-fixe.webp',
  './assets/chat-parti.webp',
  './assets/chat-parti-fixe.webp',
  './assets/chat-presente.webp',
  './assets/chat-presente-fixe.webp',
  './assets/chat-diplome.webp',
  './assets/chat-diplome-fixe.webp',
  './assets/chat-flamme.webp',
  './assets/chat-flamme-fixe.webp',
  './assets/chat-loupe.webp',
  './assets/chat-loupe-fixe.webp',
  './assets/chat-dodo.webp',
  './assets/chat-dodo-fixe.webp',
  './assets/chat-chrono.webp',
  './assets/chat-chrono-fixe.webp',
  './assets/chat-salut.webp',
  './assets/chat-salut-fixe.webp',
  './assets/chat-triste.webp',
  './assets/chat-triste-fixe.webp',
  './assets/chat-aurevoir.webp',
  './assets/chat-aurevoir-fixe.webp',
  './assets/chat-jongle.webp',
  './assets/chat-jongle-fixe.webp',
  './assets/chat-cle.webp',
  './assets/chat-cle-fixe.webp',
  './assets/chat-avion.webp',
  './assets/chat-avion-fixe.webp',
  './assets/chat-reveil.webp',
  './assets/chat-reveil-fixe.webp',
  './assets/chat-trophee.webp',
  './assets/chat-trophee-fixe.webp',
  './assets/chat-reseau.webp',
  './assets/chat-reseau-fixe.webp',
  './assets/chat-rire.webp',
  './assets/chat-rire-fixe.webp',
  './assets/chat-rire-repos.webp',
  './assets/chat-bienvenue.webp',
  './assets/chat-bienvenue-fixe.webp',
  './assets/chat-pied.webp',
  './assets/chat-pied-fixe.webp',
  './assets/chat-oui.webp',
  './assets/chat-oui-fixe.webp',
  './assets/chat-serment.webp',
  './assets/chat-serment-fixe.webp',
  './assets/chat-pseudo.webp',
  './assets/chat-pseudo-fixe.webp',
  './assets/chat-effort.webp',
  './assets/chat-effort-fixe.webp',
  './assets/chat-stickers.webp',
  './assets/chat-stickers-fixe.webp',
  './assets/chat-carte.webp',
  './assets/chat-carte-fixe.webp',
  './assets/chat-eureka.webp',
  './assets/chat-eureka-fixe.webp',
  './assets/chat-duel.webp',
  './assets/chat-duel-fixe.webp',
  './assets/apple-touch-icon.png',
  './assets/icon-192.png',
  './assets/nutriboost-accueil.png',
  /* Cours en animation (lecteur du cours) : disponibles hors ligne. */
  './assets/anim/bases-relationnelles.html?app&embed',
  './assets/anim/where.html?app&embed',
  './assets/anim/as.html?app&embed',
  './assets/anim/distinct.html?app&embed',
  './assets/anim/comparer.html?app&embed',
  './assets/anim/and-or.html?app&embed',
  './assets/anim/not.html?app&embed',
  './assets/anim/null.html?app&embed',
  './assets/anim/like.html?app&embed',
  './assets/anim/in.html?app&embed',
  './assets/anim/between.html?app&embed',
  './assets/anim/order-by.html?app&embed',
  './assets/anim/limit-offset.html?app&embed',
  './assets/anim/fonctions-texte.html?app&embed',
  './assets/anim/fonctions-numeriques.html?app&embed',
  './assets/anim/fonctions-dates.html?app&embed',
  './assets/anim/conversion-types.html?app&embed',
  './assets/anim/case.html?app&embed',
  './assets/anim/coalesce.html?app&embed',
  './assets/anim/count.html?app&embed',
  './assets/anim/agregats.html?app&embed',
  './assets/anim/group-by.html?app&embed',
  './assets/anim/group-by-colonnes.html?app&embed',
  './assets/anim/having.html?app&embed',
  './assets/anim/ordre-execution.html?app&embed',
  './assets/anim/group-concat.html?app&embed',
  './assets/anim/inner-join.html?app&embed',
  './assets/anim/left-join.html?app&embed',
  './assets/anim/right-join.html?app&embed',
  './assets/anim/full-outer-join.html?app&embed',
  './assets/anim/cross-join.html?app&embed',
  './assets/anim/jointure-3-tables.html?app&embed',
  './assets/anim/join-group-by.html?app&embed',
  './assets/anim/self-join.html?app&embed',
  './assets/anim/plusieurs-conditions-on.html?app&embed',
  './assets/anim/quel-join-choisir.html?app&embed',
  './assets/anim/sous-requete-in.html?app&embed',
  './assets/anim/sous-requete-select.html?app&embed',
  './assets/anim/sous-requete-from.html?app&embed',
  './assets/anim/insert-select.html?app&embed',
  './assets/anim/exists.html?app&embed',
  './assets/anim/any-all.html?app&embed',
  './assets/anim/with-cte.html?app&embed',
  './assets/anim/union.html?app&embed',
  './assets/anim/intersect-except.html?app&embed',
  './assets/anim/with-recursive.html?app&embed',
  './assets/anim/over.html?app&embed',
  './assets/anim/fonctions-rang.html?app&embed',
  './assets/anim/lag-lead.html?app&embed',
  './assets/anim/fenetres-glissantes.html?app&embed',
  './assets/anim/first-last-ntile.html?app&embed',
  './assets/anim/projet-normaliser.html?app&embed',
  './assets/anim/projet-cles.html?app&embed',
  './assets/anim/projet-uml.html?app&embed',
  './assets/anim/projet-create.html?app&embed',
  './assets/anim/projet-alter.html?app&embed',
  './assets/anim/projet-drop.html?app&embed',
  './assets/anim/projet-schemas.html?app&embed',
  './assets/anim/projet-insert.html?app&embed',
  './assets/anim/projet-update.html?app&embed',
  './assets/anim/projet-delete.html?app&embed',
  './assets/anim/projet-merge.html?app&embed',
  './assets/anim/projet-ondelete.html?app&embed',
  './assets/anim/projet-transaction.html?app&embed',
  './assets/anim/projet-savepoint.html?app&embed',
  './assets/anim/projet-procedures.html?app&embed',
  './assets/anim/projet-trigger.html?app&embed',
  './assets/anim/projet-concurrence.html?app&embed',
  './assets/anim/projet-vue.html?app&embed',
  './assets/anim/projet-index.html?app&embed',
  './assets/anim/projet-droits.html?app&embed',
  './assets/anim/fin-sql.html?app&embed',
  './assets/anim/core.css',
  './assets/anim/core.js',
  './assets/anim/liens.js',
  './assets/anim/moments.js',
  './assets/anim/mail.js',
  './assets/anim/gsap.min.js',
  './assets/anim/mascotte.webp',
  './assets/anim/chat-parle.webp',
  './assets/anim/formatrice.webp',
  './assets/anim/formateur.webp',
  './assets/anim/formateur-antoine.webp',
  './assets/anim/formatrice-perle.webp',
  './assets/anim/formatrice-anais.webp',
  './assets/anim/formateur-abraham.webp',
  './assets/anim/formatrice-anna.webp',
  './assets/anim/formateur-dorian.webp',
  './assets/anim/bases-relationnelles-thumb.webp',
  './assets/anim/nutriboost.webp',
  './assets/anim/badge-nutriboost.webp',
  /* La vidéo du module 1 en anglais (14 novembre) : ses textes, sa vignette, le badge */
  './assets/anim/en/bases-relationnelles.js?v=d40393b4',
  './assets/anim/en/bases-relationnelles-thumb.webp',
  './assets/anim/badge-nutriboost-en.webp',
  './assets/anim/en/as.js?v=5e8021fb',
  './assets/anim/en/as-thumb.webp',
  './assets/anim/en/distinct.js?v=ad975825',
  './assets/anim/en/distinct-thumb.webp',
  './assets/anim/en/where.js?v=f7a8a203',
  './assets/anim/en/where-thumb.webp',
  './assets/anim/en/comparer.js?v=7b8791a3',
  './assets/anim/en/comparer-thumb.webp',
  './assets/anim/en/and-or.js?v=3b2f4af6',
  './assets/anim/en/and-or-thumb.webp',
  './assets/anim/en/not.js?v=037fccfc',
  './assets/anim/en/not-thumb.webp',
  './assets/anim/en/null.js?v=33159ca6',
  './assets/anim/en/null-thumb.webp',
  './assets/anim/en/like.js?v=31d6c203',
  './assets/anim/en/like-thumb.webp',
  './assets/anim/en/in.js?v=aeb7df7c',
  './assets/anim/en/in-thumb.webp',
  './assets/anim/en/between.js?v=2ce1e5bf',
  './assets/anim/en/between-thumb.webp',
  './assets/anim/en/order-by.js?v=2ab6d377',
  './assets/anim/en/order-by-thumb.webp',
  './assets/anim/en/limit-offset.js?v=f0349f8a',
  './assets/anim/en/limit-offset-thumb.webp',
  './assets/anim/en/fonctions-texte.js?v=690a6e84',
  './assets/anim/en/fonctions-texte-thumb.webp',
  './assets/anim/en/fonctions-numeriques.js?v=7978deea',
  './assets/anim/en/fonctions-numeriques-thumb.webp',
  './assets/anim/en/fonctions-dates.js?v=289d0a1a',
  './assets/anim/en/fonctions-dates-thumb.webp',
  './assets/anim/en/conversion-types.js?v=54fa5390',
  './assets/anim/en/conversion-types-thumb.webp',
  './assets/anim/en/case.js?v=1ec77e80',
  './assets/anim/en/case-thumb.webp',
  './assets/anim/en/coalesce.js?v=b47ab064',
  './assets/anim/en/coalesce-thumb.webp',
  './assets/anim/en/count.js?v=83cad54d',
  './assets/anim/en/count-thumb.webp',
  './assets/anim/en/agregats.js?v=39b7564c',
  './assets/anim/en/agregats-thumb.webp',
  './assets/anim/en/group-by.js?v=32e0c1bc',
  './assets/anim/en/group-by-thumb.webp',
  './assets/anim/en/group-by-colonnes.js?v=b86fefa4',
  './assets/anim/en/group-by-colonnes-thumb.webp',
  './assets/anim/en/having.js?v=d5d3226c',
  './assets/anim/en/having-thumb.webp',
  './assets/anim/en/ordre-execution.js?v=1ebd5c22',
  './assets/anim/en/ordre-execution-thumb.webp',
  './assets/anim/en/group-concat.js?v=53abdd0a',
  './assets/anim/en/group-concat-thumb.webp',
  './assets/anim/en/inner-join.js?v=58df766e',
  './assets/anim/en/inner-join-thumb.webp',
  './assets/anim/en/left-join.js?v=e7db8433',
  './assets/anim/en/left-join-thumb.webp',
  './assets/anim/en/right-join.js?v=335b801a',
  './assets/anim/en/right-join-thumb.webp',
  './assets/anim/en/full-outer-join.js?v=b981cc62',
  './assets/anim/en/full-outer-join-thumb.webp',
  './assets/anim/en/cross-join.js?v=6754da28',
  './assets/anim/en/cross-join-thumb.webp',
  './assets/anim/en/jointure-3-tables.js?v=e1523f88',
  './assets/anim/en/jointure-3-tables-thumb.webp',
  './assets/anim/en/join-group-by.js?v=940fcac7',
  './assets/anim/en/join-group-by-thumb.webp',
  './assets/anim/en/self-join.js?v=4db1c26e',
  './assets/anim/en/self-join-thumb.webp',
  './assets/anim/en/plusieurs-conditions-on.js?v=1985a7ab',
  './assets/anim/en/plusieurs-conditions-on-thumb.webp',
  './assets/anim/en/quel-join-choisir.js?v=a98adccc',
  './assets/anim/en/quel-join-choisir-thumb.webp',
  './assets/anim/en/sous-requete-in.js?v=17542781',
  './assets/anim/en/sous-requete-in-thumb.webp',
  './assets/anim/en/sous-requete-select.js?v=830857dc',
  './assets/anim/en/sous-requete-select-thumb.webp',
  './assets/anim/en/sous-requete-from.js?v=617e9c65',
  './assets/anim/en/sous-requete-from-thumb.webp',
  './assets/anim/en/insert-select.js?v=f0841ee2',
  './assets/anim/en/insert-select-thumb.webp',
  './assets/anim/en/exists.js?v=b8de7c01',
  './assets/anim/en/exists-thumb.webp',
  './assets/anim/en/any-all.js?v=1390fce4',
  './assets/anim/en/any-all-thumb.webp',
  './assets/anim/en/with-cte.js?v=21560e85',
  './assets/anim/en/with-cte-thumb.webp',
  './assets/anim/en/union.js?v=f6efe27d',
  './assets/anim/en/union-thumb.webp',
  './assets/anim/en/intersect-except.js?v=3b65a1da',
  './assets/anim/en/intersect-except-thumb.webp',
  './assets/anim/en/with-recursive.js?v=cc571ff3',
  './assets/anim/en/with-recursive-thumb.webp',
  './assets/anim/en/over.js?v=59929a3c',
  './assets/anim/en/over-thumb.webp',
  './assets/anim/en/fonctions-rang.js?v=77e827fc',
  './assets/anim/en/fonctions-rang-thumb.webp',
  './assets/anim/en/lag-lead.js?v=fa236a91',
  './assets/anim/en/lag-lead-thumb.webp',
  './assets/anim/en/fenetres-glissantes.js?v=8c28960d',
  './assets/anim/en/fenetres-glissantes-thumb.webp',
  './assets/anim/en/first-last-ntile.js?v=c078faf4',
  './assets/anim/en/first-last-ntile-thumb.webp',
  './assets/anim/en/projet-normaliser.js?v=a12c2f13',
  './assets/anim/en/projet-normaliser-thumb.webp',
  './assets/anim/en/projet-cles.js?v=db66e1ae',
  './assets/anim/en/projet-cles-thumb.webp',
  './assets/anim/en/projet-uml.js?v=c28b1b97',
  './assets/anim/en/projet-uml-thumb.webp',
  './assets/anim/en/projet-create.js?v=15ccfb2e',
  './assets/anim/en/projet-create-thumb.webp',
  './assets/anim/en/projet-alter.js?v=cec0e434',
  './assets/anim/en/projet-alter-thumb.webp',
  './assets/anim/en/projet-drop.js?v=ad3ebc17',
  './assets/anim/en/projet-drop-thumb.webp',
  './assets/anim/en/projet-schemas.js?v=1cdf2dff',
  './assets/anim/en/projet-schemas-thumb.webp',
  './assets/anim/en/projet-insert.js?v=9204f54d',
  './assets/anim/en/projet-insert-thumb.webp',
  './assets/anim/en/projet-update.js?v=2a36df03',
  './assets/anim/en/projet-update-thumb.webp',
  './assets/anim/en/projet-merge.js?v=3449107b',
  './assets/anim/en/projet-merge-thumb.webp',
  './assets/anim/en/projet-delete.js?v=e071b806',
  './assets/anim/en/projet-delete-thumb.webp',
  './assets/anim/en/projet-ondelete.js?v=aefceed9',
  './assets/anim/en/projet-transaction.js?v=28719c3b',
  './assets/anim/en/projet-savepoint.js?v=a38c245f',
  './assets/anim/en/projet-concurrence.js?v=16553ff9',
  './assets/anim/en/projet-procedures.js?v=0e766f17',
  './assets/anim/en/projet-trigger.js?v=6950e6d5',
  './assets/anim/en/projet-vue.js?v=5471e644',
  './assets/anim/en/projet-index.js?v=8796d567',
  './assets/anim/en/projet-droits.js?v=651282a9',
  './assets/anim/en/projet-ondelete-thumb.webp',
  './assets/anim/en/projet-transaction-thumb.webp',
  './assets/anim/en/projet-savepoint-thumb.webp',
  './assets/anim/en/projet-concurrence-thumb.webp',
  './assets/anim/en/projet-procedures-thumb.webp',
  './assets/anim/en/projet-trigger-thumb.webp',
  './assets/anim/en/projet-vue-thumb.webp',
  './assets/anim/en/projet-index-thumb.webp',
  './assets/anim/en/projet-droits-thumb.webp',
  './assets/anim/conference-nutrition.webp',
  './assets/anim/evenement-ephemere.webp',
  './assets/anim/colis-dechire.webp',
  './assets/anim/where-thumb.jpg',
  './assets/anim/as-thumb.jpg',
  './assets/anim/distinct-thumb.jpg',
  './assets/anim/comparer-thumb.jpg',
  './assets/anim/and-or-thumb.jpg',
  './assets/anim/not-thumb.jpg',
  './assets/anim/null-thumb.jpg',
  './assets/anim/like-thumb.jpg',
  './assets/anim/in-thumb.jpg',
  './assets/anim/between-thumb.jpg',
  './assets/anim/order-by-thumb.jpg',
  './assets/anim/limit-offset-thumb.jpg',
  './assets/anim/fonctions-texte-thumb.jpg',
  './assets/anim/fonctions-numeriques-thumb.jpg',
  './assets/anim/fonctions-dates-thumb.jpg',
  './assets/anim/conversion-types-thumb.jpg',
  './assets/anim/case-thumb.jpg',
  './assets/anim/coalesce-thumb.jpg',
  './assets/anim/count-thumb.jpg',
  './assets/anim/agregats-thumb.jpg',
  './assets/anim/group-by-thumb.jpg',
  './assets/anim/group-by-colonnes-thumb.jpg',
  './assets/anim/having-thumb.jpg',
  './assets/anim/ordre-execution-thumb.jpg',
  './assets/anim/group-concat-thumb.jpg',
  './assets/anim/inner-join-thumb.jpg',
  './assets/anim/left-join-thumb.jpg',
  './assets/anim/right-join-thumb.jpg',
  './assets/anim/full-outer-join-thumb.jpg',
  './assets/anim/cross-join-thumb.jpg',
  './assets/anim/jointure-3-tables-thumb.jpg',
  './assets/anim/join-group-by-thumb.jpg',
  './assets/anim/self-join-thumb.jpg',
  './assets/anim/plusieurs-conditions-on-thumb.jpg',
  './assets/anim/quel-join-choisir-thumb.jpg',
  './assets/anim/sous-requete-in-thumb.jpg',
  './assets/anim/sous-requete-select-thumb.jpg',
  './assets/anim/sous-requete-from-thumb.jpg',
  './assets/anim/insert-select-thumb.jpg',
  './assets/anim/exists-thumb.jpg',
  './assets/anim/any-all-thumb.jpg',
  './assets/anim/with-cte-thumb.jpg',
  './assets/anim/union-thumb.jpg',
  './assets/anim/intersect-except-thumb.jpg',
  './assets/anim/with-recursive-thumb.jpg',
  './assets/anim/over-thumb.jpg',
  './assets/anim/fonctions-rang-thumb.jpg',
  './assets/anim/lag-lead-thumb.jpg',
  './assets/anim/fenetres-glissantes-thumb.jpg',
  './assets/anim/first-last-ntile-thumb.jpg',
  './assets/anim/projet-normaliser-thumb.jpg',
  './assets/anim/projet-cles-thumb.jpg',
  './assets/anim/projet-uml-thumb.jpg',
  './assets/anim/projet-create-thumb.webp',
  './assets/anim/projet-alter-thumb.webp',
  './assets/anim/projet-drop-thumb.jpg',
  './assets/anim/projet-schemas-thumb.webp',
  './assets/anim/projet-insert-thumb.webp',
  './assets/anim/projet-update-thumb.webp',
  './assets/anim/projet-delete-thumb.webp',
  './assets/anim/projet-merge-thumb.webp',
  './assets/anim/projet-ondelete-thumb.webp',
  './assets/anim/projet-transaction-thumb.webp',
  './assets/anim/projet-transaction-shaker.webp',
  './assets/anim/projet-savepoint-thumb.webp',
  './assets/anim/projet-savepoint-colis.webp',
  './assets/anim/projet-procedures-thumb.webp',
  './assets/anim/projet-trigger-thumb.webp',
  './assets/anim/projet-concurrence-thumb.webp',
  './assets/anim/projet-concurrence-atelier.webp',
  './assets/anim/projet-vue-thumb.webp',
  './assets/anim/projet-vue-box.webp',
  './assets/anim/projet-index-thumb.webp',
  './assets/anim/projet-index-scan.webp',
  './assets/anim/projet-droits-thumb.webp',
  './assets/anim/projet-droits-lina.webp',
  './assets/anim/projet-droits-equipe.webp',
];

/* Deux temps (Elisa, 26 octobre, 22 h 20 : « les vidéos mettent du temps à charger au début maintenant »).
   Avant, chaque nouvelle version téléchargeait d’un coup les 157 fichiers (11,6 Mo, dont toutes les animations
   et leurs images), en parallèle : juste après une mise en ligne, la vidéo ouverte attendait derrière eux.
   - à l’installation : seulement le cœur de l’app (page, styles, polices, moteur SQL, moteur des animations) ;
   - ensuite, quand la page le demande (message « warm », quelques secondes après son ouverture) : les animations
     et leurs images, deux à la fois, en sautant celles déjà rangées. Une vidéo ouverte entre-temps passe devant. */
const EN_FOND = (url) => url.includes('/assets/anim/') && !/\.(js|css)$/.test(url.split('?')[0]);
const COEUR = PRECACHE.filter((url) => !EN_FOND(url));
const ANIMS = PRECACHE.filter(EN_FOND);

self.addEventListener('install', (e) => {
  if (DANS_L_APPLI) { e.waitUntil(self.skipWaiting()); return; }
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    // addAll échoue en bloc si un seul fichier manque : on tolère les absents.
    await Promise.all(COEUR.map((url) =>
      cache.add(new Request(url, { cache: 'reload' })).catch(() => {})
    ));
    await self.skipWaiting();
  })());
});

let rangement = null;
async function rangerAnims(){
  const cache = await caches.open(CACHE);
  const file = ANIMS.slice();
  const suivant = async () => {
    for (let url = file.shift(); url; url = file.shift()) {
      if (await cache.match(url)) continue;
      try { await cache.add(new Request(url, { cache: 'reload' })); } catch (err) {}
    }
  };
  await Promise.all([suivant(), suivant()]);
}
self.addEventListener('message', (e) => {
  if (DANS_L_APPLI || e.data !== 'warm') return;
  if (!rangement) rangement = rangerAnims().finally(() => { rangement = null; });
  e.waitUntil(rangement);
});

self.addEventListener('activate', (e) => {
  if (DANS_L_APPLI) {
    e.waitUntil((async () => {
      try { await Promise.all((await caches.keys()).map((n) => caches.delete(n))); } catch (err) {}
      try { await self.registration.unregister(); } catch (err) {}
      try { for (const c of await self.clients.matchAll({type: 'window'})) c.navigate(c.url).catch(() => {}); } catch (err) {}
    })());
    return;
  }
  e.waitUntil((async () => {
    const noms = await caches.keys();
    await Promise.all(noms.filter((n) => n !== CACHE).map((n) => caches.delete(n)));
    /* La page de l’app est rechargée : une version précédente du worker pouvait y
       ranger la page d’une animation de cours (chargée dans un cadre). */
    try { const cache = await caches.open(CACHE); await cache.add(new Request('./index.html', { cache: 'reload' })); } catch (err) {}
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (e) => {
  if (DANS_L_APPLI) return;
  const req = e.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;   // polices et CDN : non interceptés

  /* Ne jamais intercepter le script du worker lui-même : une réponse en
     cache (ou une erreur de repli) empêcherait toute mise à jour future —
     constaté sur une ancienne version restée bloquée plusieurs jours. */
  if (url.pathname.endsWith('/sw.js')) return;

  /* Vidéos : Safari iOS les demande par morceaux (en-tête Range) et refuse
     une réponse complète servie depuis le cache. On laisse le navigateur
     les charger lui-même ; hors ligne, l’image fixe (poster) s’affiche. */
  if (url.pathname.endsWith('.mp4')) return;

  /* Les messages du rappel (rappels.json, 11 novembre) : toujours le réseau, jamais une copie rangée ; une liste ajoutée en ligne
     doit arriver dans l’appli. Hors ligne, l’appli garde la dernière lue. */
  if (url.pathname.endsWith('/rappels.json')) return;

  /* Voix off des cours (assets/voix) : le lecteur les télécharge en entier (fetch, rangées au passage par la règle générale)
     et les lit depuis la mémoire. Si la balise audio les demande elle-même par morceaux (Range), on la laisse faire, comme
     pour les vidéos. Elles ne sont pas préchargées : une fois écoutées, elles restent dans le cache. */
  if (url.pathname.endsWith('.mp3') && req.headers.has('range')) return;

  /* Page vitrine (decouvrir/) : ses pages et ses fichiers (vitrine.css, modules.js, images) passent par
     le réseau d’abord et sont rangés sous leur propre adresse. Jamais sous index.html, sinon l’app hors
     ligne s’ouvrirait sur la vitrine ; jamais servis du cache quand le réseau répond, sinon une page à jour
     tournerait avec une feuille de style ou un catalogue périmés. Hors ligne, la copie rangée prend le relais. */
  if (url.pathname.includes('/decouvrir/')) {
    e.respondWith((async () => {
      const cache = await caches.open(CACHE);
      try {
        const res = await fetch(req, { cache: 'no-cache' });
        if (res && res.ok && res.type === 'basic') cache.put(req, res.clone());
        return res;
      } catch (err) {
        return (await cache.match(req)) || (await cache.match(req, { ignoreSearch: true })) || Response.error();
      }
    })());
    return;
  }

  /* Animations des cours, chargées dans un cadre par le lecteur, et pages des cours
     interactifs (assets/projet/) : réseau d’abord, rangées sous leur propre adresse —
     surtout pas sous index.html, sinon l’app hors ligne s’ouvrirait sur cette page. */
  if (req.mode === 'navigate' && (req.destination === 'iframe' || url.pathname.includes('/assets/anim/') || url.pathname.includes('/assets/projet/'))) {
    e.respondWith((async () => {
      const cache = await caches.open(CACHE);
      try {
        const res = await fetch(req, { cache: 'reload' });
        if (res && res.ok) cache.put(req, res.clone());
        return res;
      } catch (err) {
        return (await cache.match(req)) || (await cache.match(req, { ignoreSearch: true })) || Response.error();
      }
    })());
    return;
  }

  /* Moteur commun des animations (core.js, core.css) : réseau d’abord lui aussi, en revalidant
     auprès du serveur — une page d’animation à jour ne doit jamais tourner avec un moteur resté
     en cache. Hors ligne, la copie rangée prend le relais. */
  if (url.pathname.includes('/assets/anim/') && /\.(js|css)$/.test(url.pathname) && !url.pathname.endsWith('/gsap.min.js')) {
    e.respondWith((async () => {
      const cache = await caches.open(CACHE);
      try {
        const res = await fetch(req, { cache: 'no-cache' });
        if (res && res.ok) cache.put(req, res.clone());
        return res;
      } catch (err) {
        return (await cache.match(req, { ignoreSearch: true })) || Response.error();
      }
    })());
    return;
  }

  if (req.mode === 'navigate') {
    e.respondWith((async () => {
      try {
        const res = await fetch(req, { cache: 'reload' });
        const cache = await caches.open(CACHE);
        cache.put('./index.html', res.clone());
        return res;
      } catch (err) {
        const cache = await caches.open(CACHE);
        return (await cache.match('./index.html')) || (await cache.match('./')) || Response.error();
      }
    })());
    return;
  }

  /* Une feuille ou un script versionné (ludique.css?v=80) n’est servi du cache que sous son adresse exacte : juste après
     une mise en ligne, la page (toujours prise sur le réseau) demandait la nouvelle version et recevait l’ancienne, rangée
     sans tenir compte du ?v= (Elisa, 1er novembre, 16 h : la carte de niveau gardait l’ancien vide en bas). Hors ligne, la
     copie rangée sous une autre version prend le relais. */
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const versionne = /[?&]v=/.test(url.search);
    const hit = await cache.match(req, { ignoreSearch: !versionne });
    if (hit) return hit;
    try {
      const res = await fetch(req);
      if (res && res.ok && res.type === 'basic') {
        cache.put(req, res.clone());
      }
      return res;
    } catch (err) {
      return (versionne && await cache.match(req, { ignoreSearch: true })) || Response.error();
    }
  })());
});
