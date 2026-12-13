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

   Rien n'est gardé sur l'appareil avant le premier message : ensuite, une clé tirée au hasard (rq-discussion) retrouve la
   discussion ; la base n'en garde que l'empreinte. Le temps de la visite seulement (sessionStorage) : le petit mot d'accueil déjà
   vu (rq-discussion-coucou), « Plus tard » pour l'e-mail (rq-discussion-plus-tard). Voir confidentialite.html, « La discussion du site ».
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
  var GARDE = 'rq-discussion', VU = 'rq-discussion-coucou', PLUS_TARD = 'rq-discussion-plus-tard';
  var EN = /^en\b/i.test(document.documentElement.lang || '');

  var T = EN ? {
    bouton: 'Got a question? Chat with us', coucou: 'Got a question? I’m here 🐾', fermerCoucou: 'Close',
    titre: 'Got a question?', sousTitre: 'Requête replies to you',
    fermer: 'Close the chat', accueil: 'Hi! 👋 A question about Requête, the lessons or the subscription? Ask it here: Requête replies to you directly.',
    idees: ['How does the free trial work?', 'I’m new to SQL, is it for me?', 'Does it work on Android?'],
    recu: 'Got it! 📬 Requête will reply right here as soon as possible.',
    placeholder: 'Write your message…', libelle: 'Your message', envoyer: 'Send', elisa: 'Requête',
    envoi: 'Sending…', rate: 'Not sent.', reessayer: 'Try again',
    occupe: 'Lots of messages right now: try again in a moment.', vite: 'Easy 🙂 Wait a little before sending another message.',
    long: 'This message is too long (2,000 characters max).', reseau: 'No connection: check your network and try again.',
    mailTitre: 'So you don’t miss the reply', mailTexte: 'Leave your email: if you’ve left the site, the reply reaches you there too.',
    mailPlaceholder: 'you@email.com', mailOk: 'OK', mailPlusTard: 'Later', mailMauvais: 'This email address doesn’t look right.',
    mailNote: function (e) { return 'If you leave the site, the reply also goes to ' + e + '.'; }, mailChanger: 'Change',
    pied: 'Private chat with Requête', confidentialite: 'Privacy', apercu: 'Requête: ', nonlus: function (n) { return n + ' new ' + (n > 1 ? 'replies' : 'reply'); }
  } : {
    bouton: 'Une question ? Écris-nous', coucou: 'Une question ? Je suis là 🐾', fermerCoucou: 'Fermer',
    titre: 'Une question ?', sousTitre: 'Requête te répond',
    fermer: 'Fermer la discussion', accueil: 'Coucou ! 👋 Une question sur Requête, les cours ou l’abonnement ? Écris-la ici : Requête te répond directement.',
    idees: ['Comment marche l’essai gratuit ?', 'Je débute en SQL, c’est pour moi ?', 'Ça marche sur Android ?'],
    recu: 'Message bien reçu ! 📬 Requête te répond ici dès que possible.',
    placeholder: 'Écris ton message…', libelle: 'Ton message', envoyer: 'Envoyer', elisa: 'Requête',
    envoi: 'Envoi…', rate: 'Pas envoyé.', reessayer: 'Réessayer',
    occupe: 'Beaucoup de messages en ce moment : réessaie dans un instant.', vite: 'Doucement 🙂 Attends un peu avant d’envoyer un autre message.',
    long: 'Ce message est trop long (2 000 signes au plus).', reseau: 'Pas de connexion : vérifie ton réseau et réessaie.',
    mailTitre: 'Pour ne pas rater la réponse', mailTexte: 'Laisse ton e-mail : si tu as quitté le site, la réponse t’y arrive aussi.',
    mailPlaceholder: 'ton@email.fr', mailOk: 'OK', mailPlusTard: 'Plus tard', mailMauvais: 'Cette adresse e-mail ne semble pas juste.',
    mailNote: function (e) { return 'Si tu quittes le site, la réponse part aussi à ' + e + '.'; }, mailChanger: 'Modifier',
    pied: 'Discussion privée avec Requête', confidentialite: 'Confidentialité', apercu: 'Requête : ', nonlus: function (n) { return n + (n > 1 ? ' nouvelles réponses' : ' nouvelle réponse'); }
  };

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
  var SVG_FERMER = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>';
  var SVG_ENVOYER = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 12.2 19.2 5.1c.6-.3 1.2.3.9.9l-7 14.7c-.3.6-1.2.5-1.3-.2l-1.1-5.4a1 1 0 0 0-.8-.8L4.6 13.4c-.7-.1-.8-1-.1-1.2z" fill="currentColor"/></svg>';

  /* ---------- L'état ---------- */
  var S = {
    cle: cleValide(lireGarde(GARDE)) ? lireGarde(GARDE) : null,
    ouvert: false, charge: false, messages: [], dernier: 0, email: null, nonlus: 0,
    envois: [], erreur: '', changerMail: false, plusTard: lireGarde(PLUS_TARD, true) === '1', minuteur: 0, enCours: false
  };

  /* ---------- La bulle ---------- */
  var racine = el('div', 'rqd');
  racine.setAttribute('data-etat', 'ferme');
  racine.innerHTML =
    '<div class="rqd-coucou" hidden><button type="button" class="rqd-coucou-x"></button><p class="rqd-coucou-t"></p></div>' +
    '<button type="button" class="rqd-bouton" aria-expanded="false" aria-controls="rqd-panneau"><span class="rqd-tete" aria-hidden="true"></span><span class="rqd-pastille" hidden></span></button>' +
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
    zone = Q('#rqd-texte'), envoyerB = Q('.rqd-envoyer'), coucou = Q('.rqd-coucou'), pot = Q('.rqd-pot');
  bouton.setAttribute('aria-label', T.bouton);
  Q('.rqd-coucou-x').setAttribute('aria-label', T.fermerCoucou);
  Q('.rqd-coucou-x').innerHTML = SVG_FERMER;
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
  function bulleChat(txt, cls) {
    var l = el('div', 'rqd-l rqd-l-chat' + (cls ? ' ' + cls : ''));
    l.appendChild(el('span', 'rqd-av rqd-av-chat'));
    l.appendChild(texte(el('p', 'rqd-b'), txt));
    return l;
  }
  function dessiner() {
    var bas = fil.scrollHeight - fil.scrollTop - fil.clientHeight < 60;
    fil.textContent = '';
    fil.appendChild(bulleChat(T.accueil));
    var visiteur = S.messages.some(function (m) { return m.de === 'visiteur'; }) || S.envois.length > 0;
    if (!visiteur) {
      var idees = el('div', 'rqd-idees');
      T.idees.forEach(function (q) {
        var b = el('button', 'rqd-idee', q);
        b.type = 'button';
        b.addEventListener('click', function () { envoyer(q); });
        idees.appendChild(b);
      });
      fil.appendChild(idees);
    }
    var avant = null;
    S.messages.forEach(function (m, i) {
      var l = el('div', 'rqd-l ' + (m.de === 'elisa' ? 'rqd-l-elisa' : 'rqd-l-moi'));
      var suite = avant && avant.de === m.de;
      if (m.de === 'elisa') {
        l.appendChild(el('span', 'rqd-av rqd-av-chat' + (suite ? ' rqd-av-vide' : '')));
      }
      var col = el('div', 'rqd-col');
      if (m.de === 'elisa' && !suite) col.appendChild(el('span', 'rqd-nom', T.elisa));
      col.appendChild(texte(el('p', 'rqd-b'), m.texte));
      var prochain = S.messages[i + 1];
      if (!prochain || prochain.de !== m.de) col.appendChild(el('span', 'rqd-h', heure(m.cree)));
      l.appendChild(col);
      fil.appendChild(l);
      avant = m;
    });
    S.envois.forEach(function (e) {
      var l = el('div', 'rqd-l rqd-l-moi' + (e.etat === 'rate' ? ' rqd-rate' : ' rqd-envoi'));
      var col = el('div', 'rqd-col');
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
    var elisa = S.messages.some(function (m) { return m.de === 'elisa'; });
    if (S.messages.some(function (m) { return m.de === 'visiteur'; })) {
      if (!elisa) fil.appendChild(bulleChat(T.recu, 'rqd-l-recu'));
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
    if (bas || !S.charge) fil.scrollTop = fil.scrollHeight;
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
      if (S.ouvert && (neuves.length || premier)) dessiner();
      majPastille();
      var deElisa = neuves.filter(function (m) { return m.de === 'elisa'; });
      if (!S.ouvert && deElisa.length && !premier) montrerCoucou(T.apercu + deElisa[deElisa.length - 1].texte, true);
    }, function () { S.enCours = false; });
  }
  function planifier() {
    clearTimeout(S.minuteur);
    if (document.hidden || !S.cle) return;
    S.minuteur = setTimeout(function () { lire().then(planifier); }, S.ouvert ? 4000 : 60000);
  }
  function poster(e) {
    S.erreur = '';
    return appel('discussion_envoyer', {p_cle: S.cle, p_texte: e.texte, p_ref: e.ref, p_page: page(), p_langue: EN ? 'en' : 'fr'}).then(function (r) {
      if (r && r.ok) {
        S.envois = S.envois.filter(function (x) { return x !== e; });
        if (!S.messages.some(function (x) { return x.id === r.id; })) S.messages.push({id: r.id, de: 'visiteur', texte: e.texte, cree: r.cree});
        S.messages.sort(function (a, b) { return a.id - b.id; });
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

  /* ---------- Ouvrir, fermer ---------- */
  var tactile = false;
  try { tactile = matchMedia('(pointer:coarse)').matches; } catch (e) {}
  function ouvrir() {
    if (S.ouvert) return;
    S.ouvert = true;
    cacherCoucou(true);
    garder(VU, '1', true);
    racine.setAttribute('data-etat', 'ouvert');
    document.documentElement.classList.add('rqd-ouverte');
    panneau.hidden = false;
    bouton.setAttribute('aria-expanded', 'true');
    S.nonlus = 0;
    majPastille();
    dessiner();
    fil.scrollTop = fil.scrollHeight;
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
  Q('.rqd-fermer').addEventListener('click', fermer);
  racine.addEventListener('keydown', function (ev) { if (ev.key === 'Escape' && S.ouvert) { ev.preventDefault(); fermer(); } });

  /* Le petit mot à côté du chat : une fois, au premier passage ; ou l'aperçu d'une réponse d'Elisa */
  var minuteurCoucou = 0;
  function montrerCoucou(t, garderOuvert) {
    if (S.ouvert) return;
    Q('.rqd-coucou-t').textContent = t.length > 90 ? t.slice(0, 89).trimEnd() + '…' : t;
    coucou.hidden = false;
    coucou.classList.toggle('rqd-coucou-reponse', !!garderOuvert);
    clearTimeout(minuteurCoucou);
    if (!garderOuvert) minuteurCoucou = setTimeout(function () { cacherCoucou(); }, 9000);
  }
  function cacherCoucou(vu) { coucou.hidden = true; clearTimeout(minuteurCoucou); if (vu) garder(VU, '1', true); }
  Q('.rqd-coucou-t').addEventListener('click', ouvrir);
  Q('.rqd-coucou-x').addEventListener('click', function () { cacherCoucou(true); });

  /* La zone d'écriture : elle grandit avec le texte ; Entrée envoie, Maj+Entrée va à la ligne */
  function ajuster() {
    zone.style.height = 'auto';
    zone.style.height = Math.min(zone.scrollHeight, 132) + 'px';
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
    if (S.cle) lire().then(planifier);
    if (/[?&]discussion=1(?:&|$)/.test(location.search)) ouvrir();
    else if (!S.cle && lireGarde(VU, true) !== '1') setTimeout(function () { if (!S.ouvert && lireGarde(VU, true) !== '1') { montrerCoucou(T.coucou); garder(VU, '1', true); } }, 12000);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', demarrer); else demarrer();

  window.RQ_DISCUSSION = {ouvrir: ouvrir, fermer: fermer, _t: {T: T, morceaux: morceaux, page: page, cleValide: cleValide}};
})();
