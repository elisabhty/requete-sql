/* La bulle de discussion du site (Elisa, 13 décembre, 12 h 54 : « est-ce qu'on peut faire comme un chat mais avec le chat en bas
   avec une bulle on peut parler avec lui, mais comment je peux répondre à la personne ? » ; « oui » à la bulle faite maison,
   réponses depuis Telegram ; 13 h 01 : « le chat sera que sur le site internet et s'arrête sur la partie de switch sur l'appli »).

   Sur les pages du site (accueil, fiche d'un parcours, conditions, confidentialité, mentions légales ; pas la vidéo de
   « Commencer », ni la connexion, ni l'appli), la mascotte en bas à droite ouvre une discussion. Les messages vont dans Supabase
   (public.discussion_envoyer) ; chacun est copié sur le Telegram d'Elisa, qui fait « Répondre » ; sa réponse revient ici (la
   bulle relit la discussion toutes les 4 s quand elle est ouverte, toutes les minutes sinon, seulement si la page est visible),
   et par e-mail si la personne a quitté le site en laissant son adresse (supabase/functions/discussion-telegram).
   13 h 35, Elisa : « Ne pas mettre Elisa, mais Requete te répond » : la bulle ne dit jamais « Elisa » ; ses réponses sont signées
   « Requête », avec la mascotte.
   13 h 43, Elisa : « anime avec 3 petits points comme s'il écrivait : appuie sur la bulle si tu as besoin d'aide » ; « mettre des
   réponses toutes faites de la FAQ et si c'est une question que la personne tape faire comme si quand elle a fini : animation
   3 petits points -> Requête est en train d'écrire » ; « au lieu de l'icône, mettre Requête qui s'anime debout avec une bulle avec
   3 petits points » :
   - la mascotte entière (« Il présente », la patte tendue vers sa bulle), animée à l'arrivée puis au survol, avec une bulle aux
     trois points qui s'animent ; au premier passage de la visite, les points laissent place à « Appuie sur la bulle si tu as
     besoin d'aide » ;
   - les questions de la FAQ du site en boutons : la réponse arrive après « Requête est en train d'écrire… » (les mêmes textes que
     la FAQ de l'accueil ; rien ne part chez Elisa) ; d'autres questions sont proposées après chaque réponse ;
   - une question tapée : « Requête est en train d'écrire… », puis le message de réception (la vraie réponse arrive plus tard).

   Rien n'est gardé sur l'appareil avant le premier message : ensuite, une clé tirée au hasard (rq-discussion) retrouve la
   discussion ; la base n'en garde que l'empreinte. Le temps de la visite seulement (sessionStorage) : la discussion déjà ouverte
   (rq-discussion-coucou : « Tu as besoin d'aide ? » ne revient plus), « Plus tard » pour l'e-mail (rq-discussion-plus-tard), les
   questions de la FAQ déjà posées (rq-discussion-faq). Voir confidentialite.html, « La discussion du site ».
   Rien dans la page ouverte depuis l'appli (?depuis=appli), ni dans un cadre, ni pour un navigateur piloté (la construction du
   site anglais), sauf ?discussion=essai (les essais). */
(function () {
  'use strict';
  var essai = /[?&]discussion=essai(?:&|$)/.test(location.search);
  try {
    if (window.top !== window) return;
    if (document.documentElement.classList.contains('depuis-appli')) return;
    if (navigator.webdriver && !essai) return;
  } catch (e) { return; }

  var BASE = 'https://ynuenrxozcpkrjdbeftc.supabase.co/rest/v1/rpc/';
  var CLE_API = 'sb_publishable_xhqZIRNKel3gXW_rH_GajQ_8Jb7iNhv';
  var GARDE = 'rq-discussion', VU = 'rq-discussion-coucou', PLUS_TARD = 'rq-discussion-plus-tard', FAQ_VUES = 'rq-discussion-faq';
  var EN = /^en\b/i.test(document.documentElement.lang || '');
  /* 13 décembre, 15 h 03 (Elisa : « garder les … est en train d'écrire pendant une minute 30 s, si je réponds pas, mettre ça » :
     le message de réception et la carte de l'e-mail) : après une question tapée, Requête « écrit » 1 min 30 ; la réponse d'Elisa
     (Telegram) arrive pendant ce temps, ou, sinon, le message de réception et l'e-mail. */
  var ATTENTE_MS = 90000;

  var T = EN ? {
    bouton: 'Got a question? Chat with us', coucou: 'Need help?',
    titre: 'Got a question?', sousTitre: 'Requête replies to you',
    fermer: 'Close the chat', accueil: 'Hi! 👋 A question about Requête, the lessons or the subscription? Pick a common question or write your own: Requête replies to you.',
    ecrit: 'Requête is typing…', autres: 'Other questions',
    recu: 'Got it! 📬 Requête will reply right here as soon as possible.',
    placeholder: 'Write your message…', libelle: 'Your message', envoyer: 'Send', elisa: 'Requête', moi: 'Me',
    envoi: 'Sending…', rate: 'Not sent.', reessayer: 'Try again',
    occupe: 'Lots of messages right now: try again in a moment.', vite: 'Easy 🙂 Wait a little before sending another message.',
    long: 'This message is too long (2,000 characters max).', reseau: 'No connection: check your network and try again.',
    mailTitre: 'So you don’t miss the reply', mailTexte: 'Leave your email: even if you leave the site, you’ll get the reply straight to your inbox.',
    mailPlaceholder: 'you@email.com', mailOk: 'OK', mailPlusTard: 'Later', mailMauvais: 'This email address doesn’t look right.',
    mailNote: function (e) { return 'If you leave the site, the reply also goes to ' + e + '.'; }, mailChanger: 'Change',
    pied: 'Private chat with Requête', confidentialite: 'Privacy', apercu: 'Requête: ', nonlus: function (n) { return n + ' new ' + (n > 1 ? 'replies' : 'reply'); }
  } : {
    bouton: 'Une question ? Écris-nous', coucou: 'Tu as besoin d’aide ?',
    titre: 'Une question ?', sousTitre: 'Requête te répond',
    fermer: 'Fermer la discussion', accueil: 'Coucou ! 👋 Une question sur Requête, les cours ou l’abonnement ? Choisis une question fréquente ou écris la tienne : Requête te répond.',
    ecrit: 'Requête est en train d’écrire…', autres: 'D’autres questions',
    recu: 'Message bien reçu ! 📬 Requête te répond ici dès que possible.',
    placeholder: 'Écris ton message…', libelle: 'Ton message', envoyer: 'Envoyer', elisa: 'Requête', moi: 'Moi',
    envoi: 'Envoi…', rate: 'Pas envoyé.', reessayer: 'Réessayer',
    occupe: 'Beaucoup de messages en ce moment : réessaie dans un instant.', vite: 'Doucement 🙂 Attends un peu avant d’envoyer un autre message.',
    long: 'Ce message est trop long (2 000 signes au plus).', reseau: 'Pas de connexion : vérifie ton réseau et réessaie.',
    mailTitre: 'Pour ne pas rater la réponse', mailTexte: 'Laisse ton e-mail : même si tu quittes le site, tu recevras la réponse directement dans ta boîte mail.',
    mailPlaceholder: 'ton@email.fr', mailOk: 'OK', mailPlusTard: 'Plus tard', mailMauvais: 'Cette adresse e-mail ne semble pas juste.',
    mailNote: function (e) { return 'Si tu quittes le site, la réponse part aussi à ' + e + '.'; }, mailChanger: 'Modifier',
    pied: 'Discussion privée avec Requête', confidentialite: 'Confidentialité', apercu: 'Requête : ', nonlus: function (n) { return n + (n > 1 ? ' nouvelles réponses' : ' nouvelle réponse'); }
  };

  /* Les questions de la FAQ de l'accueil (mêmes réponses, mot pour mot ; les tests le vérifient), dans l'ordre des boutons */
  var FAQ = EN ? [
    {q: 'Do I need to know how to code?', a: 'No. The first lessons explain what databases do and take you all the way to your first SQL queries. When you start, you set your goal, your level and the pace you want, to personalize your path.'},
    {q: 'How much time per day?', a: 'You choose 10, 20 or 30 minutes per session. The schedule then organizes the activities to do at the pace you picked.'},
    {q: 'Do I need to install anything?', a: 'No. Requête opens right in your browser, on a computer or a phone. It also comes as an app for iPhone and Android, available on the App Store or on Google Play. It runs SQL on a real SQLite database, right on your device. In the app, lessons also work offline; saving your progress and challenges with friends need an internet connection.'},
    {q: 'Does it work on my phone?', a: 'Yes: Requête is a full-fledged app, available on the App Store for iPhone and on Google Play for Android.'},
    {q: 'What will I learn?', a: 'The path includes 71 lessons, from SELECT queries and their filters to joins, aggregates, subqueries, CTEs and window functions. It also covers creating and changing tables, constraints, transactions, views, indexes and triggers.'},
    {q: 'Does it prepare me for SQL interviews?', a: 'Yes. The app offers 142 SQL interview questions across three levels, from beginner to advanced, on topics like joins, aggregations, window functions, transactions and performance. You answer out loud, then compare with an answer and an example when useful. You can then mark whether you’ve got the concept or need to review it.'},
    {q: 'Can I use my own files?', a: 'Yes. You can import Excel, CSV, JSON, SQL or SQLite files. The sheets of an Excel workbook become tables you can query in the SQL console.'},
    {q: 'Do I need an account?', a: 'In the app, it’s optional. You can sign in with one tap with Apple or Google, no password to create: your progress is then saved to your account, and you can pick it up on another device. In the browser, an account is required to subscribe, so your subscription follows you on your computer and your phone.'},
    {q: 'What comes after the lessons?', a: 'You can solve 477 case studies across fifteen business databases (Airport, Hospital, Chinese Wok, Cheese Shop, Travel Agency, Laboratory, Zoo, Gym, Ski Resort, Food Truck, Aquarium, Bike Share, Bee Farm, Escape Game and Music Festival), review concepts with spaced repetition, use the SQL console and its step-by-step visualizer, and challenge your friends.'},
    {q: 'Where is my progress saved?', a: 'On your phone, and in your account if you sign in: your completed lessons, challenges won, schedule and notes are saved there, so you can find them on another phone or after reinstalling. The files you import stay on your phone.'},
    {q: 'Do my files stay private?', a: 'Your imported files and console queries stay on your device. In games checked online, your queries are sent to Supabase in Paris to check the result, without being stored in plain text or shown to other players. Only your username, your times and your reactions are shared with them.'}
  ] : [
    {q: 'Faut-il savoir programmer pour commencer ?', a: 'Non. Les premières leçons présentent le rôle des bases de données et t’accompagnent jusqu’à tes premières requêtes SQL. Au démarrage, tu indiques ton objectif, ton niveau et le rythme souhaité pour personnaliser ton parcours.'},
    {q: 'Combien de temps par jour ?', a: 'Tu choisis une durée de 10, 20 ou 30 minutes par séance. Le planning organise ensuite les activités à réaliser selon le rythme sélectionné.'},
    {q: 'Faut-il installer quelque chose ?', a: 'Non. Requête s’ouvre directement dans ton navigateur, sur ordinateur comme sur téléphone. Elle existe aussi en application pour iPhone et Android, à télécharger dans l’App Store ou sur Google Play. Elle exécute SQL sur une vraie base SQLite, directement sur ton appareil. Dans l’application, les cours se suivent aussi hors ligne ; la sauvegarde de ta progression et les défis entre amis demandent une connexion internet.'},
    {q: 'Ça marche sur téléphone ?', a: 'Oui : Requête est une application à part entière, à télécharger dans l’App Store sur iPhone, et sur Google Play sur Android.'},
    {q: 'Qu’est-ce que j’apprends ?', a: 'Le parcours comprend 71 cours, des requêtes SELECT et leurs filtres aux jointures, agrégats, sous-requêtes, CTE et fonctions de fenêtre. Il aborde aussi la création et la modification de tables, les contraintes, les transactions, les vues, les index et les triggers.'},
    {q: 'Ça prépare aux entretiens SQL ?', a: 'Oui. L’appli propose 142 questions d’entretien SQL réparties en trois niveaux, du débutant à l’avancé, sur des thèmes comme les jointures, les agrégations, les fonctions fenêtre, les transactions et la performance. Tu réponds à voix haute, puis tu compares avec une réponse et un exemple quand il est utile. Tu peux ensuite évaluer si la notion est acquise ou à revoir.'},
    {q: 'Je peux utiliser mes propres fichiers ?', a: 'Oui. Tu peux importer des fichiers Excel, CSV, JSON, SQL ou SQLite. Les feuilles d’un classeur Excel deviennent des tables que tu peux interroger dans la console SQL.'},
    {q: 'Faut-il un compte ?', a: 'Dans l’application, c’est facultatif. Tu peux te connecter en un geste avec Apple ou Google, sans mot de passe à créer : ta progression est alors sauvegardée dans ton compte, et tu la retrouves sur un autre appareil. Dans le navigateur, le compte est demandé pour t’abonner : ton abonnement te suit ainsi sur ton ordinateur et ton téléphone.'},
    {q: 'Et après les cours ?', a: 'Tu peux résoudre 477 cas pratiques sur quinze bases métier (Aéroport, Hôpital, Wok Chinois, Fromagerie, Agence de voyages, Laboratoire, Zoo, Salle de sport, Station de ski, Food truck, Aquarium, Vélos en libre-service, Ferme apicole, Escape game et Festival de musique), revoir les notions avec des révisions espacées, utiliser la console SQL avec son visualiseur pas à pas et lancer des défis entre amis.'},
    {q: 'Où est enregistrée ma progression ?', a: 'Sur ton téléphone, et dans ton compte si tu te connectes : tes leçons validées, tes défis réussis, ton planning et tes notes y sont sauvegardés, pour les retrouver sur un autre téléphone ou après une réinstallation. Les fichiers que tu importes, eux, restent sur ton téléphone.'},
    {q: 'Mes fichiers restent-ils privés ?', a: 'Tes fichiers importés et les requêtes de ta console restent sur ton appareil. Dans les parties vérifiées en ligne, tes requêtes sont envoyées à Supabase à Paris pour vérifier le résultat, sans être conservées en clair ni montrées aux autres joueurs. Seuls ton pseudo, tes temps et tes réactions sont partagés avec eux.'}
  ];

  /* ---------- Petits outils ---------- */
  function lireGarde(k, ses) { try { return (ses ? sessionStorage : localStorage).getItem(k); } catch (e) { return null; } }
  function garder(k, v, ses) { try { (ses ? sessionStorage : localStorage).setItem(k, v); } catch (e) {} }
  function alea(n) {
    var o = new Uint8Array(n), s = '', A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
    try { crypto.getRandomValues(o); } catch (e) { for (var i = 0; i < n; i++) o[i] = Math.floor(Math.random() * 256); }
    for (var j = 0; j < n; j++) s += A[o[j] & 63];
    return s;
  }
  function cleValide(c) { return typeof c === 'string' && /^[A-Za-z0-9_-]{32,64}$/.test(c); }
  function page() {
    var nom = (location.pathname.split('/').pop() || 'index.html').replace(/\.html$/, '');
    return nom === 'index' || nom === '' ? 'accueil' : nom.toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 40);
  }
  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  /* Un texte, avec ses liens web cliquables (rien d'autre n'est interprété) */
  function morceaux(t) {
    var out = [], re = /\bhttps?:\/\/[^\s<>"]+[^\s<>".,;:!?)»]/g, m, pos = 0;
    while ((m = re.exec(t))) { if (m.index > pos) out.push({t: t.slice(pos, m.index)}); out.push({lien: m[0]}); pos = m.index + m[0].length; }
    if (pos < t.length) out.push({t: t.slice(pos)});
    return out;
  }
  function texte(e, t) {
    morceaux(String(t || '')).forEach(function (p) {
      if (p.lien) { var a = el('a', null, p.lien); a.href = p.lien; a.target = '_blank'; a.rel = 'noopener noreferrer'; e.appendChild(a); }
      else e.appendChild(document.createTextNode(p.t));
    });
    return e;
  }
  function heure(iso) {
    var d = new Date(iso);
    if (isNaN(d)) return '';
    var loc = EN ? 'en-GB' : 'fr-FR', h = d.toLocaleTimeString(loc, {hour: '2-digit', minute: '2-digit'});
    return d.toDateString() === new Date().toDateString() ? h : d.toLocaleDateString(loc, {day: 'numeric', month: 'short'}) + ' · ' + h;
  }
  function appel(fn, corps) {
    return fetch(BASE + fn, {method: 'POST', headers: {apikey: CLE_API, 'Content-Type': 'application/json'}, body: JSON.stringify(corps)})
      .then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.json(); });
  }
  /* Le temps de « Requête est en train d'écrire… » avant une réponse toute faite : plus long pour un long texte, 2,2 s au plus */
  function delai(t) { return Math.min(2200, 900 + String(t || '').length * 6); }
  var SVG_FERMER = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>';
  var SVG_ENVOYER = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 12.2 19.2 5.1c.6-.3 1.2.3.9.9l-7 14.7c-.3.6-1.2.5-1.3-.2l-1.1-5.4a1 1 0 0 0-.8-.8L4.6 13.4c-.7-.1-.8-1-.1-1.2z" fill="currentColor"/></svg>';
  var POINTS = '<span class="rqd-points" aria-hidden="true"><i></i><i></i><i></i></span>';

  /* ---------- L'état ---------- */
  var faqLocale = [];
  try { faqLocale = JSON.parse(lireGarde(FAQ_VUES, true) || '[]').filter(function (x) { return x && typeof x.i === 'number' && FAQ[x.i] && x.r; }); } catch (e) { faqLocale = []; }
  var S = {
    cle: cleValide(lireGarde(GARDE)) ? lireGarde(GARDE) : null,
    ouvert: false, charge: false, messages: [], dernier: 0, email: null, nonlus: 0,
    envois: [], erreur: '', changerMail: false, plusTard: lireGarde(PLUS_TARD, true) === '1', minuteur: 0, enCours: false,
    faq: faqLocale, ecrit: false, attente: 0, minuteurAttente: 0
  };

  /* ---------- La mascotte, sa bulle, la fenêtre ---------- */
  var racine = el('div', 'rqd');
  racine.setAttribute('data-etat', 'ferme');
  racine.innerHTML =
    '<div class="rqd-lanceur">' +
      '<button type="button" class="rqd-dire" tabindex="-1" aria-hidden="true">' + POINTS + '<span class="rqd-dire-t"></span></button>' +
      '<button type="button" class="rqd-bouton" aria-expanded="false" aria-controls="rqd-panneau"><span class="rqd-chat" aria-hidden="true"></span><span class="rqd-pastille" hidden></span></button>' +
    '</div>' +
    '<section class="rqd-panneau" id="rqd-panneau" role="dialog" aria-labelledby="rqd-titre" hidden>' +
      '<header class="rqd-haut"><span class="rqd-tete" aria-hidden="true"></span><div class="rqd-haut-t"><h2 id="rqd-titre"></h2><p></p></div>' +
        '<button type="button" class="rqd-fermer">' + SVG_FERMER + '</button></header>' +
      '<div class="rqd-fil" role="log" aria-live="polite"></div>' +
      '<form class="rqd-ecrire" novalidate><label class="rqd-sr" for="rqd-texte"></label>' +
        '<textarea id="rqd-texte" rows="1" maxlength="2000" enterkeyhint="send"></textarea>' +
        '<input class="rqd-pot" name="site" tabindex="-1" autocomplete="off" aria-hidden="true">' +
        '<button type="submit" class="rqd-envoyer" disabled>' + SVG_ENVOYER + '</button></form>' +
      '<p class="rqd-pied"></p>' +
    '</section>';
  var Q = function (s) { return racine.querySelector(s); };
  var bouton = Q('.rqd-bouton'), pastille = Q('.rqd-pastille'), panneau = Q('.rqd-panneau'), fil = Q('.rqd-fil'), form = Q('.rqd-ecrire'),
    zone = Q('#rqd-texte'), envoyerB = Q('.rqd-envoyer'), dire = Q('.rqd-dire'), direT = Q('.rqd-dire-t'), pot = Q('.rqd-pot');
  bouton.setAttribute('aria-label', T.bouton);
  Q('#rqd-titre').textContent = T.titre;
  Q('.rqd-haut-t p').textContent = T.sousTitre;
  Q('.rqd-fermer').setAttribute('aria-label', T.fermer);
  Q('label.rqd-sr').textContent = T.libelle;
  zone.placeholder = T.placeholder;
  envoyerB.setAttribute('aria-label', T.envoyer);
  var pied = Q('.rqd-pied'), lienC = el('a', null, T.confidentialite);
  lienC.href = 'confidentialite.html#discussion';
  pied.appendChild(document.createTextNode(T.pied + ' · '));
  pied.appendChild(lienC);

  /* ---------- Dessiner le fil ---------- */
  /* 13 décembre, 15 h 03 (Elisa : « dans la conv, au début, mettre Requête, ensuite moi, ensuite Requête, etc., car on ne voit pas
     qui écrit ») : chaque série de messages commence par le nom de qui écrit, « Requête » à gauche, « Moi » à droite. */
  function bulleChat(txt, cls) {
    var l = el('div', 'rqd-l rqd-l-chat' + (cls ? ' ' + cls : ''));
    l.appendChild(el('span', 'rqd-av rqd-av-chat'));
    var col = el('div', 'rqd-col');
    col.appendChild(el('span', 'rqd-nom', T.elisa));
    col.appendChild(texte(el('p', 'rqd-b'), txt));
    l.appendChild(col);
    return l;
  }
  function enTrainDEcrire() {
    var l = el('div', 'rqd-l rqd-l-chat rqd-l-ecrit');
    l.appendChild(el('span', 'rqd-av rqd-av-chat'));
    var col = el('div', 'rqd-col'), b = el('p', 'rqd-b');
    b.innerHTML = POINTS;
    col.appendChild(b);
    col.appendChild(el('span', 'rqd-h', T.ecrit));
    l.appendChild(col);
    return l;
  }
  function idees(liste) {
    var d = el('div', 'rqd-idees');
    liste.forEach(function (i) {
      var b = el('button', 'rqd-idee', FAQ[i].q);
      b.type = 'button';
      b.addEventListener('click', function () { demander(i); });
      d.appendChild(b);
    });
    return d;
  }
  /* Le fil, dans l'ordre du temps : les messages de la base (les siens, les réponses), les questions de la FAQ et leurs réponses
     (sur l'appareil seulement), le message de réception après sa dernière question tapée. Ensuite : ce qui part, « en train
     d'écrire », d'autres questions, l'e-mail. */
  function fils() {
    var items = [];
    S.messages.forEach(function (m) { items.push({de: m.de === 'elisa' ? 'requete' : 'moi', texte: m.texte, t: Date.parse(m.cree) || 0, cree: m.cree}); });
    S.faq.forEach(function (x) {
      items.push({de: 'moi', texte: FAQ[x.i].q, t: x.t, cree: new Date(x.t).toISOString(), faq: true});
      if (x.r) items.push({de: 'requete', texte: FAQ[x.i].a, t: x.r, cree: new Date(x.r).toISOString(), faq: true});
    });
    var tapees = S.messages.filter(function (m) { return m.de === 'visiteur'; });
    if (tapees.length) {
      var der = tapees[tapees.length - 1], tder = Date.parse(der.cree) || 0;
      var repondu = S.messages.some(function (m) { return m.de === 'elisa' && m.id > der.id; });
      if (!repondu && !S.ecrit) items.push({de: 'recu', t: tder + 1});
    }
    items.sort(function (a, b) { return a.t - b.t; });
    return items;
  }
  function dessiner() {
    var bas = fil.scrollHeight - fil.scrollTop - fil.clientHeight < 60;
    fil.textContent = '';
    fil.appendChild(bulleChat(T.accueil));
    var items = fils(), avant = {de: 'requete'}, reponse = null;
    var posees = S.faq.map(function (x) { return x.i; });
    var restantes = FAQ.map(function (_, i) { return i; }).filter(function (i) { return posees.indexOf(i) < 0; });
    var tapees = S.messages.some(function (m) { return m.de === 'visiteur'; }) || S.envois.length > 0;
    if (!items.length && !tapees && !S.ecrit) fil.appendChild(idees(restantes.slice(0, 4)));
    items.forEach(function (m, n) {
      if (m.de === 'recu') { reponse = fil.appendChild(bulleChat(T.recu, 'rqd-l-recu')); avant = {de: 'requete'}; return; }
      var moi = m.de === 'moi', suite = avant && avant.de === m.de;
      var l = el('div', 'rqd-l ' + (moi ? 'rqd-l-moi' : 'rqd-l-elisa'));
      if (!moi) l.appendChild(el('span', 'rqd-av rqd-av-chat' + (suite ? ' rqd-av-vide' : '')));
      var col = el('div', 'rqd-col');
      if (!suite) col.appendChild(el('span', 'rqd-nom' + (moi ? ' rqd-nom-moi' : ''), moi ? T.moi : T.elisa));
      col.appendChild(texte(el('p', 'rqd-b'), m.texte));
      var prochain = items[n + 1];
      if (!prochain || prochain.de !== m.de) col.appendChild(el('span', 'rqd-h', heure(m.cree)));
      l.appendChild(col);
      fil.appendChild(l);
      if (!moi && !suite) reponse = l;
      if (moi) reponse = null;
      avant = m;
    });
    S.envois.forEach(function (e) {
      var l = el('div', 'rqd-l rqd-l-moi' + (e.etat === 'rate' ? ' rqd-rate' : ' rqd-envoi'));
      var col = el('div', 'rqd-col');
      if (!avant || avant.de !== 'moi') col.appendChild(el('span', 'rqd-nom rqd-nom-moi', T.moi));
      avant = {de: 'moi'};
      col.appendChild(texte(el('p', 'rqd-b'), e.texte));
      var h = el('span', 'rqd-h');
      if (e.etat === 'rate') {
        h.appendChild(document.createTextNode((T[e.raison] || T.rate) + ' '));
        var r = el('button', 'rqd-reessayer', T.reessayer);
        r.type = 'button';
        r.addEventListener('click', function () { e.etat = 'envoi'; dessiner(); poster(e); });
        h.appendChild(r);
      } else h.textContent = T.envoi;
      col.appendChild(h);
      l.appendChild(col);
      fil.appendChild(l);
    });
    if (S.ecrit) fil.appendChild(enTrainDEcrire());
    /* Après la réponse à une question de la FAQ : d'autres questions */
    var dernier = items[items.length - 1];
    if (!S.ecrit && dernier && dernier.faq && dernier.de === 'requete' && restantes.length && !S.envois.length) {
      fil.appendChild(el('p', 'rqd-autres', T.autres));
      fil.appendChild(idees(restantes.slice(0, 3)));
    }
    if (S.messages.some(function (m) { return m.de === 'visiteur'; }) && !S.ecrit) {
      if (!S.email || S.changerMail) { if (!S.plusTard || S.changerMail) fil.appendChild(carteMail()); }
      else {
        var note = el('p', 'rqd-mail-note', T.mailNote(S.email) + ' ');
        var ch = el('button', 'rqd-lien', T.mailChanger);
        ch.type = 'button';
        ch.addEventListener('click', function () { S.changerMail = true; dessiner(); var i = fil.querySelector('.rqd-mail input'); if (i) i.focus(); });
        note.appendChild(ch);
        fil.appendChild(note);
      }
    }
    if (S.erreur) fil.appendChild(el('p', 'rqd-erreur', S.erreur));
    /* Une réponse qui arrive (FAQ, réponse de Requête, message de réception) : le fil s'arrête sur elle, la question au-dessus si
       les deux tiennent, au lieu de filer tout en bas (sous « D'autres questions » ou la carte de l'e-mail) */
    if (S.versReponse && reponse) { S.versReponse = false; montrer(reponse); }
    else if (bas || !S.charge) fil.scrollTop = fil.scrollHeight;
  }
  function montrer(rep) {
    var hautFil = fil.getBoundingClientRect().top, y = function (e) { return e.getBoundingClientRect().top - hautFil + fil.scrollTop; };
    var q = rep.previousElementSibling, cible = y(rep) - 12;
    if (q && /rqd-l-moi/.test(q.className) && rep.getBoundingClientRect().bottom - q.getBoundingClientRect().top + 24 <= fil.clientHeight) cible = y(q) - 12;
    cible = Math.max(0, Math.min(cible, fil.scrollHeight - fil.clientHeight));
    var doux = true;
    try { doux = !matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
    if (doux && fil.scrollTo) fil.scrollTo({top: cible, behavior: 'smooth'}); else fil.scrollTop = cible;
  }
  function carteMail() {
    var f = el('form', 'rqd-mail');
    f.noValidate = true;
    f.appendChild(el('b', null, T.mailTitre));
    f.appendChild(el('span', 'rqd-mail-t', T.mailTexte));
    var ligne = el('div', 'rqd-mail-l'), i = el('input');
    i.type = 'email'; i.autocomplete = 'email'; i.inputMode = 'email'; i.placeholder = T.mailPlaceholder; i.setAttribute('aria-label', T.mailTitre);
    if (S.email) i.value = S.email;
    var ok = el('button', 'rqd-mail-ok', T.mailOk);
    ok.type = 'submit';
    ligne.appendChild(i); ligne.appendChild(ok);
    f.appendChild(ligne);
    var err = el('span', 'rqd-mail-err');
    err.setAttribute('role', 'alert');
    f.appendChild(err);
    if (!S.email) {
      var pt = el('button', 'rqd-lien rqd-mail-tard', T.mailPlusTard);
      pt.type = 'button';
      pt.addEventListener('click', function () { S.plusTard = true; garder(PLUS_TARD, '1', true); dessiner(); });
      f.appendChild(pt);
    }
    f.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var v = i.value.trim().toLowerCase();
      if (v && !/^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;"]{2,}$/.test(v)) { err.textContent = T.mailMauvais; i.focus(); return; }
      if (!S.cle) return;
      ok.disabled = true;
      appel('discussion_email', {p_cle: S.cle, p_email: v}).then(function (r) {
        if (r && r.ok) { S.email = r.email || null; S.changerMail = false; dessiner(); }
        else { ok.disabled = false; err.textContent = r && r.raison === 'adresse' ? T.mailMauvais : T.reseau; }
      }, function () { ok.disabled = false; err.textContent = T.reseau; });
    });
    return f;
  }
  function majPastille() {
    var n = S.ouvert ? 0 : S.nonlus;
    pastille.hidden = !n;
    pastille.textContent = n > 9 ? '9+' : String(n || '');
    bouton.setAttribute('aria-label', n ? T.bouton + ' · ' + T.nonlus(n) : T.bouton);
  }

  /* ---------- Les questions de la FAQ : une réponse toute faite, après « en train d'écrire » ---------- */
  function demander(i) {
    if (S.ecrit || !FAQ[i]) return;
    var x = {i: i, t: Date.now()};
    S.faq.push(x);
    S.ecrit = true;
    dessiner();
    fil.scrollTop = fil.scrollHeight;
    setTimeout(function () {
      x.r = Date.now();
      S.ecrit = false;
      garder(FAQ_VUES, JSON.stringify(S.faq), true);
      S.versReponse = true;
      dessiner();
    }, delai(FAQ[i].a));
  }

  /* ---------- Lire, écrire ---------- */
  function fusionner(liste) {
    var neuves = [];
    (liste || []).forEach(function (m) {
      if (!m || typeof m.id !== 'number') return;
      if (S.messages.some(function (x) { return x.id === m.id; })) return;
      S.messages.push(m);
      if (m.id > S.dernier) S.dernier = m.id;
      neuves.push(m);
    });
    S.messages.sort(function (a, b) { return a.id - b.id; });
    return neuves;
  }
  function lire() {
    if (!S.cle || S.enCours) return Promise.resolve();
    S.enCours = true;
    var ouvert = S.ouvert;
    return appel('discussion_lire', {p_cle: S.cle, p_apres: S.dernier, p_ouverte: ouvert}).then(function (r) {
      S.enCours = false;
      if (!r || !r.ok) return;
      var premier = !S.charge;
      var neuves = fusionner(r.messages);
      S.email = r.email || null;
      S.nonlus = +r.nonlus || 0;
      S.charge = true;
      if (S.ouvert && neuves.some(function (m) { return m.de === 'elisa'; }) && !premier) S.versReponse = true;
      /* Une réponse d'Elisa pendant qu'elle « écrit » : les points s'en vont, la réponse prend leur place */
      var der = S.messages[S.messages.length - 1];
      if (S.attente && der && der.de === 'elisa') finAttente(false);
      if (S.ouvert && (neuves.length || premier)) dessiner();
      majPastille();
      var deElisa = neuves.filter(function (m) { return m.de === 'elisa'; });
      if (!S.ouvert && deElisa.length && !premier) parler(T.apercu + deElisa[deElisa.length - 1].texte, true);
    }, function () { S.enCours = false; });
  }
  function planifier() {
    clearTimeout(S.minuteur);
    if (document.hidden || !S.cle) return;
    S.minuteur = setTimeout(function () { lire().then(planifier); }, S.attente ? 3000 : S.ouvert ? 4000 : 60000);
  }
  function attendre() {
    S.attente = Date.now() + ATTENTE_MS;
    S.ecrit = true;
    clearTimeout(S.minuteurAttente);
    S.minuteurAttente = setTimeout(function () { finAttente(true); }, ATTENTE_MS);
  }
  function finAttente(sansReponse) {
    clearTimeout(S.minuteurAttente);
    if (!S.attente) return;
    S.attente = 0;
    S.ecrit = false;
    S.versReponse = true;
    if (S.ouvert && sansReponse) dessiner();
  }
  function poster(e) {
    S.erreur = '';
    return appel('discussion_envoyer', {p_cle: S.cle, p_texte: e.texte, p_ref: e.ref, p_page: page(), p_langue: EN ? 'en' : 'fr'}).then(function (r) {
      if (r && r.ok) {
        S.envois = S.envois.filter(function (x) { return x !== e; });
        if (!S.messages.some(function (x) { return x.id === r.id; })) S.messages.push({id: r.id, de: 'visiteur', texte: e.texte, cree: r.cree});
        S.messages.sort(function (a, b) { return a.id - b.id; });
        /* « Requête est en train d'écrire… » pendant 1 min 30 au plus, puis le message de réception (attendre, finAttente) */
        attendre();
      } else { e.etat = 'rate'; e.raison = r && r.raison in T ? r.raison : ''; }
      dessiner();
      planifier();
    }, function () { e.etat = 'rate'; e.raison = 'reseau'; dessiner(); });
  }
  function envoyer(t) {
    t = String(t || '').replace(/\r\n?/g, '\n').trim();
    if (!t || pot.value) return;
    if (t.length > 2000) { S.erreur = T.long; dessiner(); return; }
    if (!S.cle) { S.cle = alea(43); garder(GARDE, S.cle); }
    var e = {ref: alea(16), texte: t, etat: 'envoi'};
    S.envois.push(e);
    S.charge = true;
    dessiner();
    fil.scrollTop = fil.scrollHeight;
    poster(e);
  }

  /* ---------- La bulle de la mascotte : les trois points, ou un petit mot ---------- */
  var minuteurDire = 0;
  function parler(t, garderOuvert) {
    if (S.ouvert) return;
    direT.textContent = t.length > 90 ? t.slice(0, 89).trimEnd() + '…' : t;
    dire.classList.add('rqd-dire-mot');
    dire.setAttribute('aria-hidden', 'false');
    clearTimeout(minuteurDire);
    if (!garderOuvert) minuteurDire = setTimeout(taire, 9000);
  }
  function taire() { clearTimeout(minuteurDire); dire.classList.remove('rqd-dire-mot'); dire.setAttribute('aria-hidden', 'true'); }
  /* Animée à l'arrivée (10 s) puis au survol ; la patte tendue sinon */
  var minuteurAnime = 0;
  function animer(ms) { racine.classList.add('rqd-anime'); clearTimeout(minuteurAnime); minuteurAnime = setTimeout(function () { racine.classList.remove('rqd-anime'); }, ms); }

  /* ---------- Ouvrir, fermer ---------- */
  var tactile = false;
  try { tactile = matchMedia('(pointer:coarse)').matches; } catch (e) {}
  function ouvrir() {
    if (S.ouvert) return;
    S.ouvert = true;
    taire();
    garder(VU, '1', true);
    racine.setAttribute('data-etat', 'ouvert');
    document.documentElement.classList.add('rqd-ouverte');
    panneau.hidden = false;
    bouton.setAttribute('aria-expanded', 'true');
    S.nonlus = 0;
    majPastille();
    var versReponse = S.versReponse;
    dessiner();
    if (!versReponse) fil.scrollTop = fil.scrollHeight;
    if (!tactile) setTimeout(function () { zone.focus(); }, 60);
    lire().then(planifier);
  }
  function fermer() {
    if (!S.ouvert) return;
    S.ouvert = false;
    racine.setAttribute('data-etat', 'ferme');
    document.documentElement.classList.remove('rqd-ouverte');
    panneau.hidden = true;
    bouton.setAttribute('aria-expanded', 'false');
    majPastille();
    planifier();
    bouton.focus();
  }
  bouton.addEventListener('click', function () { if (S.ouvert) fermer(); else ouvrir(); });
  dire.addEventListener('click', ouvrir);
  Q('.rqd-lanceur').addEventListener('mouseenter', function () { if (!S.ouvert) animer(5040); });
  Q('.rqd-fermer').addEventListener('click', fermer);
  racine.addEventListener('keydown', function (ev) { if (ev.key === 'Escape' && S.ouvert) { ev.preventDefault(); fermer(); } });

  /* La zone d'écriture : elle grandit avec le texte (sans barre de défilement tant qu'elle n'est pas pleine) ; Entrée envoie,
     Maj+Entrée va à la ligne */
  function ajuster() {
    zone.style.height = 'auto';
    var h = zone.scrollHeight;
    zone.style.height = Math.min(h, 132) + 'px';
    zone.style.overflowY = h > 132 ? 'auto' : 'hidden';
    envoyerB.disabled = !zone.value.trim();
  }
  zone.addEventListener('input', ajuster);
  zone.addEventListener('keydown', function (ev) {
    if (ev.key === 'Enter' && !ev.shiftKey && !ev.isComposing) { ev.preventDefault(); form.requestSubmit ? form.requestSubmit() : form.dispatchEvent(new Event('submit', {cancelable: true})); }
  });
  form.addEventListener('submit', function (ev) {
    ev.preventDefault();
    var t = zone.value;
    if (!t.trim()) return;
    zone.value = '';
    ajuster();
    envoyer(t);
  });

  document.addEventListener('visibilitychange', function () { if (!document.hidden) lire().then(planifier); else clearTimeout(S.minuteur); });

  function demarrer() {
    document.body.appendChild(racine);
    requestAnimationFrame(function () { racine.classList.add('rqd-la'); });
    animer(10080);
    if (S.cle) lire().then(planifier);
    if (/[?&]discussion=1(?:&|$)/.test(location.search)) ouvrir();
    /* 13 décembre, 14 h 53 (Elisa : « après les … mettre tu as besoin d'aide ? ») : les trois points d'abord, comme s'il écrivait,
       puis « Tu as besoin d'aide ? », qui reste ; à chaque page, tant que la discussion n'a pas été ouverte pendant la visite */
    else if (lireGarde(VU, true) !== '1') setTimeout(function () { if (!S.ouvert) parler(T.coucou, true); }, 3000);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', demarrer); else demarrer();

  window.RQ_DISCUSSION = {ouvrir: ouvrir, fermer: fermer, _t: {T: T, FAQ: FAQ, morceaux: morceaux, page: page, cleValide: cleValide, delai: delai}};
})();
