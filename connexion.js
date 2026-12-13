/* =====================================================================
   CONNEXION.JS : le compte de l'app (iPhone : Apple et Google ; Android : Google)
   ---------------------------------------------------------------------
   En bref : ce fichier définit window.REQUETE_AUTH, le crochet que la page
   « Garde ta progression » (index.html, obStartAuth) et Mon compte
   attendent. Tant qu'il n'est pas défini (sur le site, ou sans le plugin),
   rien ne change : la page de connexion reste cachée sur l'iPhone.

   Elisa, 12 novembre, 1 h 04 : « il faut brancher la connexion », avant la
   sortie, avec Apple et Google (Apple l'exige dès qu'on propose Google,
   règle 4.8 de l'App Review).

   Le trajet :
   1. le plugin @capgo/capacitor-social-login ouvre la feuille d'Apple ou de
      Google et rend un jeton d'identité (idToken) signé par eux ;
   2. Supabase (Auth, /auth/v1/token?grant_type=id_token) vérifie ce jeton
      et rend une session : un jeton d'accès d'une heure et un jeton de
      renouvellement, gardés sur l'appareil (localStorage) ;
   3. les fonctions du compte (compte_supprimer, la synchronisation de la
      progression) partent avec le jeton d'accès, renouvelé au besoin.

   Réglages (IOS.md, « La connexion ») : Sign in with Apple coché sur
   l'identifiant fr.requete.app ; dans Supabase, Apple avec « fr.requete.app »
   en Client IDs, Google avec les deux identifiants ci-dessous et « Skip nonce
   check ». Google n'apparaît que quand GOOGLE_IOS et GOOGLE_WEB sont remplis.

   Le crochet :
   - fournisseurs : ['apple'] ou ['apple', 'google'] (pas d'e-mail) ;
   - signIn('apple' | 'google') → Promise<{id, email, prenom, label}> ; null
     si la personne a fermé la feuille ; une vraie erreur est relancée ;
   - signOut() → Promise : oublie la session (et la ferme côté serveur) ;
   - connecte() → bool ; utilisateur() → {id, email} ou null ;
   - jeton() → Promise<string|null> : un jeton d'accès valide, renouvelé
     s'il expire dans la minute ; null (et session oubliée) si le serveur
     ne la reconnaît plus ;
   - revoquerApple() → Promise<bool> : avant la suppression du compte,
     révoque l'accès « Se connecter avec Apple » (fonction apple-jeton).
   ===================================================================== */
(function(){
  'use strict';
  /* Les identifiants OAuth de Google (Google Cloud › Google Auth Platform › Clients) : publics, faits pour être dans l'app.
     Le client « iOS » (bundle fr.requete.app) et le client « Web application » (l'audience que Supabase vérifie). Projet Google
     Cloud « Requete » (requete-514506), écran de consentement « Requête » publié en production le 12 novembre. */
  var GOOGLE_IOS = '473682844926-1k6vlbb8q1kt0oiej87nm7eikfhh9uj5.apps.googleusercontent.com';
  var GOOGLE_WEB = '473682844926-k354pnsj3g2i3goj23ifmeetgpe93vf7.apps.googleusercontent.com';
  /* 12 novembre, 7 h 40 (Elisa : « fais le réglage de la connexion ») : Apple, Google et Supabase réglés, l'interrupteur passe à true.
     L'interrupteur : tant qu'il est à false, REQUETE_AUTH n'est pas défini et l'appli reste sans compte (la page de connexion
     cachée sur l'iPhone). Il passe à true quand la synchronisation de la progression est branchée et que les réglages Apple,
     Google et Supabase sont faits (IOS.md, « La connexion ») : sans eux, la page promettrait une sauvegarde qui n'a pas lieu. */
  var ACTIVE = true;
  var APP_ID = 'fr.requete.app';
  var GARDE = 'requete-session';

  /* 13 décembre (Elisa : « faire une version web de requete (l'app) » ; son choix : « Paiement par carte (Stripe) ») : l'appli dans le
     navigateur (window.__rqWeb, script de tête d'index.html) a aussi son compte, obligatoire avant de payer, pour que l'abonnement
     pris sur le web suive la personne sur son téléphone (achat-web.js). Même trajet qu'avec le plugin : un jeton d'identité signé
     par Apple ou Google, vérifié par Supabase (grant_type=id_token), puis la même session. Seule la façon d'obtenir le jeton change :
     - Google : une fenêtre sur accounts.google.com (OpenID Connect, response_type=id_token), avec le client « Web application »
       (GOOGLE_WEB, l'audience que Supabase accepte déjà) ; Google renvoie sur connexion-retour.html, qui passe le jeton à la page
       de l'appli (localStorage et BroadcastChannel : la fenêtre de Google coupe le lien avec la page qui l'a ouverte) ;
     - Apple : « Sign in with Apple JS » (fenêtre d'Apple), avec un identifiant de services Apple (APPLE_WEB), que Supabase doit
       connaître (Authentication › Apple › Client IDs : fr.requete.app,<APPLE_WEB>).
     Les interrupteurs : WEB_GOOGLE passe à true quand le client « Web application » de Google Cloud a https://requeteapp.com en
     « Origines JavaScript autorisées » et https://requeteapp.com/connexion-retour.html en « URI de redirection autorisés » ;
     APPLE_WEB reçoit l'identifiant de services quand il existe (domaine requeteapp.com, retour https://requeteapp.com/connexion-retour.html).
     Sans eux, pas de compte sur le web : l'onboarding web saute la page de connexion et son paywall renvoie vers l'appli. */
  /* 13 décembre (Elisa : « là c à toi ») : le client « Web application » de Google Cloud a reçu https://requeteapp.com (origines
     JavaScript) et https://requeteapp.com/connexion-retour.html (URI de redirection) : la connexion Google du web est ouverte. Apple
     sur le web attend toujours son identifiant de services (APPLE_WEB). */
  var WEB_GOOGLE = true;
  /* 13 décembre, 11 h 40 (Elisa : « pouvoir se connecter avec apple car sur mon appli comment les gens vont faire le lien et qu’est ce qu’on peut mettre d’autre comme connexion sur ordi de pratique ») : l’identifiant de
     services « fr.requete.web » existe (Apple Developer : Sign in with Apple, App ID principal fr.requete.app, domaine requeteapp.com,
     retour https://requeteapp.com/connexion-retour.html) et Supabase le connaît (Apple › Client IDs : fr.requete.app,fr.requete.web).
     Rattaché à l’App ID de l’appli, il donne le même identifiant Apple que l’iPhone : qui s’est inscrit avec Apple sur son téléphone
     retrouve sur l’ordinateur le même compte Requête, donc son parcours et son abonnement. */
  var APPLE_WEB = 'fr.requete.web';
  var RETOUR = 'https://requeteapp.com/connexion-retour.html';
  if (!ACTIVE) return;
  var C = window.Capacitor;
  var natif = !!(C && typeof C.isNativePlatform === 'function' && C.isNativePlatform());
  var SL = natif && C.Plugins && C.Plugins.SocialLogin;
  var web = !natif && !!window.__rqWeb;
  if (!web && (!SL || typeof SL.login !== 'function')) return;
  var SB = typeof JEU_SB === 'string' ? JEU_SB : 'https://ynuenrxozcpkrjdbeftc.supabase.co';
  var CLE = typeof JEU_SB_KEY === 'string' ? JEU_SB_KEY : '';
  if (!CLE) return;

  var avecGoogle = !!(GOOGLE_IOS && GOOGLE_WEB);
  /* 24 novembre (Elisa : « pousser la version Android ») : sur Android, Google seulement. « Se connecter avec Apple » y demanderait une
     page web et un identifiant de services Apple à part ; Google Play n'exige pas Apple. Google y passe par le gestionnaire
     d'identifiants d'Android, avec le client « Web application » (le jeton a la même audience que sur iPhone : Supabase l'accepte) ;
     il faut aussi un client « Android » (fr.requete.app et l'empreinte SHA-1 de la clé de signature), dans Google Cloud. */
  var android = !web && typeof C.getPlatform === 'function' && C.getPlatform() === 'android';
  var fournisseurs = web ? (APPLE_WEB ? ['apple'] : []).concat(WEB_GOOGLE && GOOGLE_WEB ? ['google'] : [])
    : android ? (avecGoogle ? ['google'] : []) : (avecGoogle ? ['apple', 'google'] : ['apple']);
  if (!fournisseurs.length) return;
  var pret = null, renouvel = null;

  function initialiser(){
    if (web) return initWeb();
    if (!pret) {
      var o = android ? {} : {apple: {clientId: APP_ID}};
      /* 26 novembre, 11 h 56 (Elisa, sur son Samsung, la page « Ton parcours est prêt » : « On peut pas se connecter avec Google ? ») :
         sur Android, le plugin passe par une étape d'autorisation après le choix du compte, que l'activité de Capacitor (BridgeActivity,
         non modifiée) ne sait pas montrer. Le jeton d'identité suffit à Supabase : l'étape est sautée (skipAuthOnlyAuthorizationAfterSignIn). */
      if (avecGoogle) o.google = android ? {webClientId: GOOGLE_WEB, mode: 'online', skipAuthOnlyAuthorizationAfterSignIn: true} : {iOSClientId: GOOGLE_IOS, iOSServerClientId: GOOGLE_WEB, mode: 'online'};
      pret = Promise.resolve(SL.initialize(o)).catch(function(e){ pret = null; throw e; });
    }
    return pret;
  }
  function lire(){
    try {
      var s = JSON.parse(localStorage.getItem(GARDE) || 'null');
      return s && typeof s.access_token === 'string' && typeof s.refresh_token === 'string' ? s : null;
    } catch (e) { return null; }
  }
  function garder(s){
    try { if (s) localStorage.setItem(GARDE, JSON.stringify(s)); else localStorage.removeItem(GARDE); } catch (e) {}
  }
  function appel(chemin, corps, jeton, methode){
    var h = {apikey: CLE, 'Content-Type': 'application/json'};
    if (jeton) h.Authorization = 'Bearer ' + jeton;
    return fetch(SB + '/auth/v1/' + chemin, {method: methode || 'POST', headers: h, body: JSON.stringify(corps || {})})
      .then(function(r){
        return r.json().catch(function(){ return null; }).then(function(j){
          if (!r.ok) {
            var e = new Error((j && (j.msg || j.error_description || j.message)) || ('auth ' + r.status));
            e.status = r.status; e.code = j && (j.error_code || j.error);
            throw e;
          }
          return j;
        });
      });
  }
  function session(j, fournisseur){
    if (!j || typeof j.access_token !== 'string' || typeof j.refresh_token !== 'string') throw new Error('Session absente');
    var u = j.user || {};
    return {
      access_token: j.access_token, refresh_token: j.refresh_token,
      expires_at: Number.isFinite(j.expires_at) ? j.expires_at : Math.floor(Date.now() / 1000) + (Number(j.expires_in) || 3600),
      user: {id: typeof u.id === 'string' ? u.id : null, email: typeof u.email === 'string' && u.email ? u.email : null},
      fournisseur: fournisseur
    };
  }
  /* Le prénom (Elisa, 12 novembre, 12 h 24 : « pour le prénom, fais en sorte de récupérer l'info ») : Apple ne le donne qu'à la
     toute première autorisation de l'appli (givenName), Google à chaque connexion. Celui d'Apple est gardé avec le compte
     (user_metadata.given_name, comme le conseille Supabase) : une connexion suivante, sur un autre appareil ou après une
     réinstallation, le retrouve. À défaut, le premier mot du nom que Supabase tient du jeton (full_name ou name, chez Google). */
  function prenomDuCompte(u){
    var m = (u && u.user_metadata) || {};
    var g = typeof m.given_name === 'string' ? m.given_name.trim() : '';
    if (g) return g.slice(0, 32);
    var n = typeof m.full_name === 'string' && m.full_name.trim() ? m.full_name : (typeof m.name === 'string' ? m.name : '');
    n = n.trim();
    return n && n.indexOf('@') < 0 ? n.split(/\s+/)[0].slice(0, 32) : '';
  }
  function hex(octets){
    var t = ''; for (var i = 0; i < octets.length; i++) t += (octets[i] < 16 ? '0' : '') + octets[i].toString(16);
    return t;
  }
  /* Le nonce d'Apple : Apple reçoit son empreinte SHA-256, Supabase le nonce lui-même, qu'il hache pour comparer. Sans
     crypto.subtle, pas de nonce (Supabase l'accepte alors, le jeton n'en portant pas). */
  function nonceApple(){
    try {
      if (!(window.crypto && crypto.getRandomValues && crypto.subtle && window.TextEncoder)) return Promise.resolve(null);
      var brut = hex(crypto.getRandomValues(new Uint8Array(16)));
      return crypto.subtle.digest('SHA-256', new TextEncoder().encode(brut))
        .then(function(b){ return {brut: brut, hache: hex(new Uint8Array(b))}; })
        .catch(function(){ return null; });
    } catch (e) { return Promise.resolve(null); }
  }
  /* La feuille fermée : Apple répond 1001 (« canceled »), Google -5 (« The user canceled the sign-in flow »). */
  function annulee(e){
    var t = String((e && (e.code || '')) || '') + ' ' + String((e && (e.message || e.errorMessage)) || e || '');
    return /cancel|annul|1001|(^|\D)-5(\D|$)/i.test(t);
  }

  function signIn(fournisseur){
    if (fournisseurs.indexOf(fournisseur) < 0) return Promise.reject(new Error('Fournisseur indisponible'));
    if (web) return signInWeb(fournisseur);
    var nonce = null;
    return initialiser()
      .then(function(){ return fournisseur === 'apple' ? nonceApple() : null; })
      .then(function(n){
        nonce = n;
        /* 26 novembre, 11 h 56 : sur Android, le plugin refuse toute connexion Google qui donne une liste de scopes (« You CANNOT use
           scopes without modifying the main activity »), même ['email', 'profile'] : l'e-mail et le profil sont déjà demandés d'office.
           Android : pas de liste. L'iPhone ne change pas. */
        var options = fournisseur === 'apple' ? {scopes: ['email', 'name']} : android ? {} : {scopes: ['email', 'profile']};
        if (nonce) options.nonce = nonce.hache;
        return Promise.resolve(SL.login({provider: fournisseur, options: options})).catch(function(e){
          if (annulee(e)) return null;
          throw e;
        });
      })
      .then(function(res){
        if (!res) return null;
        return echanger(fournisseur, res.result || {}, nonce);
      });
  }
  /* Le jeton d'identité d'Apple ou de Google contre une session Supabase (le plugin, ou la fenêtre du navigateur). r : {idToken,
     profile: {givenName}, authorizationCode} ; nonce : {brut, hache} ou null. */
  function echanger(fournisseur, r, nonce){
        if (typeof r.idToken !== 'string' || !r.idToken) throw new Error('Jeton d’identité absent');
        var corps = {provider: fournisseur, id_token: r.idToken};
        if (nonce) corps.nonce = nonce.brut;
        return appel('token?grant_type=id_token', corps).then(function(j){
          var s = session(j, fournisseur);
          var p = r.profile || {}, u = (j && j.user) || {};
          var donne = typeof p.givenName === 'string' ? p.givenName.trim().slice(0, 32) : '';
          var prenom = donne || prenomDuCompte(u);
          if (prenom) s.prenom = prenom;
          garder(s);
          /* Apple vient de donner le prénom et le compte ne l'a pas encore : il le garde (sans réponse, la connexion continue) */
          if (fournisseur === 'apple' && donne && !(u.user_metadata && u.user_metadata.given_name)) {
            appel('user', {data: {given_name: donne}}, s.access_token, 'PUT').catch(function(){});   // le prénom seul, pas le nom
          }
          /* Le code d'autorisation d'Apple (10 minutes) part à la fonction apple-jeton, qui l'échange et garde le jeton d'Apple pour
             pouvoir le révoquer si la personne supprime son compte. Sans réponse, la connexion continue. */
          /* Sur le web, le code vient de l'identifiant de services (APPLE_WEB), que la fonction ne sait pas échanger : il n'est pas envoyé. */
          var code = fournisseur === 'apple' && !web ? (r.authorizationCode || (r.accessToken && r.accessToken.token)) : null;
          if (typeof code === 'string' && code) fonction({action: 'garder', code: code}, s.access_token).catch(function(){});
          return {id: s.user.id, email: s.user.email, prenom: prenom || null,
            label: s.user.email || (fournisseur === 'apple' ? 'Compte Apple' : 'Compte Google')};
        });
  }

  /* ---------- Le navigateur (13 décembre) ---------- */
  /* Un nonce prêt d'avance : la fenêtre de Google ou d'Apple doit s'ouvrir dans le geste même (sans attendre), sinon le navigateur
     la bloque. Un nonce ne sert qu'une fois : le suivant se prépare aussitôt. */
  var nonceWeb = null, nonceWebEn = null;
  function prochainNonce(){
    if (!nonceWebEn) nonceWebEn = nonceApple().then(function(n){ nonceWeb = n; nonceWebEn = null; return n; });
    return nonceWebEn;
  }
  function prendreNonce(){ var n = nonceWeb; nonceWeb = null; prochainNonce(); return n; }
  var appleJs = null;
  function initWeb(){
    if (!pret) {
      pret = prochainNonce().then(function(){
        if (fournisseurs.indexOf('apple') < 0) return;
        if (!appleJs) appleJs = new Promise(function(ok, non){
          var s = document.createElement('script');
          s.src = 'https://appleid.cdn-apple.com/appleauth/static/jsapi/appleid/1/' + langueApple() + '/appleid.auth.js';
          s.async = true; s.onload = function(){ ok(); }; s.onerror = function(){ appleJs = null; non(new Error('Apple indisponible')); };
          document.head.appendChild(s);
        });
        return appleJs.then(appleInit);
      }).catch(function(e){ pret = null; throw e; });
    }
    return pret;
  }
  function langueApple(){
    try { var L = window.REQUETE_LANGUE; return L && L.code === 'en' ? 'en_US' : 'fr_FR'; } catch (e) { return 'fr_FR'; }
  }
  var nonceApplePret = null;
  function appleInit(){
    if (!(window.AppleID && AppleID.auth)) throw new Error('Apple indisponible');
    nonceApplePret = prendreNonce();
    var o = {clientId: APPLE_WEB, scope: 'name email', redirectURI: RETOUR, usePopup: true, state: hex(crypto.getRandomValues(new Uint8Array(8)))};
    if (nonceApplePret) o.nonce = nonceApplePret.hache;
    AppleID.auth.init(o);
  }
  function erreurWeb(code, message){ var e = new Error(message); e.code = code; return e; }
  /* Appelée dans le toucher du bouton (obStartAuth) : rien n'attend avant d'ouvrir la fenêtre. */
  function signInWeb(fournisseur){
    if (fournisseur === 'apple') {
      if (!(window.AppleID && AppleID.auth && pret)) { initWeb(); return Promise.reject(erreurWeb('pas_pret', 'Apple se prépare')); }
      var n = nonceApplePret;
      var appel = AppleID.auth.signIn();
      return Promise.resolve(appel).then(function(res){
        var a = (res && res.authorization) || {}, u = (res && res.user) || {};
        return {idToken: a.id_token, authorizationCode: a.code, profile: {givenName: u.name && u.name.firstName}};
      }, function(e){
        var t = String((e && (e.error || e.message)) || e || '');
        if (/popup_closed_by_user|user_cancelled_authorize|cancel/i.test(t)) return null;
        throw erreurWeb(/popup_blocked/i.test(t) ? 'fenetre' : 'apple', t || 'Apple');
      }).then(function(r){
        try { appleInit(); } catch (x) {}   // un nonce neuf pour la prochaine fois
        return r ? echanger('apple', r, n) : null;
      });
    }
    var nonce = prendreNonce(), etat = hex(crypto.getRandomValues(new Uint8Array(16)));
    var adresse = function(n){
      var p = {client_id: GOOGLE_WEB, redirect_uri: RETOUR, response_type: 'id_token', scope: 'openid email profile', state: etat, prompt: 'select_account'};
      if (n) p.nonce = n.hache;
      try { var L = window.REQUETE_LANGUE; if (L && L.code) p.hl = L.code; } catch (e) {}
      return 'https://accounts.google.com/o/oauth2/v2/auth?' + Object.keys(p).map(function(k){ return k + '=' + encodeURIComponent(p[k]); }).join('&');
    };
    var l = 480, h = 640, x = Math.max(0, (screen.width - l) / 2), y = Math.max(0, (screen.height - h) / 2);
    var w = window.open(nonce ? adresse(nonce) : 'about:blank', 'rq-connexion', 'popup=yes,width=' + l + ',height=' + h + ',left=' + x + ',top=' + y);
    if (!w) return Promise.reject(erreurWeb('fenetre', 'Fenêtre bloquée'));
    var pretNonce = nonce ? Promise.resolve(nonce) : prochainNonce().then(function(n){ nonce = prendreNonce() || n; try { w.location.href = adresse(nonce); } catch (e) {} return nonce; });
    return pretNonce.then(function(){ return attendreRetour(etat, w); }).then(function(p){
      if (!p) return null;
      if (p.error) { if (/access_denied|user_cancel/i.test(p.error)) return null; throw erreurWeb('google', p.error); }
      if (p.state !== etat) throw erreurWeb('google', 'Réponse inattendue');
      return echanger('google', {idToken: p.id_token}, nonce);
    });
  }
  /* La réponse de Google, posée par connexion-retour.html (même site) : par BroadcastChannel, ou par localStorage (événement
     « storage »). La fenêtre de Google coupe le lien avec cette page : on ne peut pas savoir qu'elle a été fermée. On le devine
     quand la page de l'appli reprend la main sans réponse (focus, puis 2,5 s) : le bouton redevient libre. */
  var CLE_RETOUR = 'rq-connexion-retour';
  function attendreRetour(etat, w){
    return new Promise(function(ok){
      var fini = false, canal = null, minuteur = 0, debut = Date.now();
      function lireRetour(v){
        try { var p = typeof v === 'string' ? JSON.parse(v) : v; if (p && p.state === etat) return p; } catch (e) {}
        return null;
      }
      function finir(p){
        if (fini) return; fini = true;
        clearTimeout(minuteur); clearInterval(veille);
        window.removeEventListener('storage', surStockage); window.removeEventListener('focus', surFocus);
        try { if (canal) canal.close(); } catch (e) {}
        try { localStorage.removeItem(CLE_RETOUR); } catch (e) {}
        ok(p);
      }
      function surStockage(e){ if (e.key === CLE_RETOUR && e.newValue) { var p = lireRetour(e.newValue); if (p) finir(p); } }
      function surFocus(){
        if (Date.now() - debut < 1500) return;
        clearTimeout(minuteur);
        minuteur = setTimeout(function(){ var p = null; try { p = lireRetour(localStorage.getItem(CLE_RETOUR)); } catch (e) {} finir(p); }, 2500);
      }
      window.addEventListener('storage', surStockage);
      window.addEventListener('focus', surFocus);
      try { canal = new BroadcastChannel(CLE_RETOUR); canal.onmessage = function(e){ var p = lireRetour(e.data); if (p) finir(p); }; } catch (e) {}
      /* Tant que la fenêtre garde son lien (pas encore chez Google), sa fermeture se voit ; et au bout de 10 minutes, on abandonne. */
      var veille = setInterval(function(){
        var p = null; try { p = lireRetour(localStorage.getItem(CLE_RETOUR)); } catch (e) {}
        if (p) return finir(p);
        if (Date.now() - debut > 600000) finir(null);
      }, 1000);
      void w;
    });
  }

  function fonction(corps, jeton){
    return fetch(SB + '/functions/v1/apple-jeton?forceFunctionRegion=eu-west-3', {method: 'POST',
      headers: {apikey: CLE, Authorization: 'Bearer ' + jeton, 'Content-Type': 'application/json'}, body: JSON.stringify(corps)})
      .then(function(r){ return r.json().catch(function(){ return null; }); });
  }
  /* Avant la suppression du compte : l'accès « Se connecter avec Apple » est révoqué chez Apple (règle 5.1.1(v)). */
  function revoquerApple(){
    var s = lire();
    if (!s || s.fournisseur !== 'apple') return Promise.resolve(false);
    return jeton().then(function(t){ return t ? fonction({action: 'revoquer'}, t) : null; })
      .then(function(j){ return !!(j && j.ok && j.revoque); }).catch(function(){ return false; });
  }

  function signOut(){
    var s = lire();
    garder(null);
    var fin = [];
    if (s) fin.push(appel('logout', {}, s.access_token).catch(function(){}));
    try { if (s && s.fournisseur && SL) fin.push(Promise.resolve(SL.logout({provider: s.fournisseur})).catch(function(){})); } catch (e) {}
    return Promise.all(fin).then(function(){});
  }

  function jeton(){
    var s = lire();
    if (!s) return Promise.resolve(null);
    if (s.expires_at - Math.floor(Date.now() / 1000) > 60) return Promise.resolve(s.access_token);
    if (!renouvel) {
      renouvel = appel('token?grant_type=refresh_token', {refresh_token: s.refresh_token})
        .then(function(j){
          var n = session(j, s.fournisseur);
          if (s.prenom) n.prenom = s.prenom;
          garder(n);
          return n.access_token;
        })
        .catch(function(e){
          /* Le serveur ne reconnaît plus la session (compte supprimé ailleurs, jeton révoqué) : elle est oubliée.
             Sans réseau (pas de statut), elle est gardée : on réessaiera. */
          if (e && e.status >= 400 && e.status < 500) {
            garder(null);
            try { window.dispatchEvent(new CustomEvent('requete-session-perdue')); } catch (x) {}
          }
          return null;
        })
        .then(function(t){ renouvel = null; return t; });
    }
    return renouvel;
  }

  /* Sur le web, la fenêtre d'Apple et le nonce se préparent dès le chargement : le toucher du bouton les trouve prêts. */
  if (web) { try { initWeb().catch(function(){}); } catch (e) {} }
  window.REQUETE_AUTH = {
    web: web,
    fournisseurs: fournisseurs.slice(),
    signIn: signIn,
    signOut: signOut,
    jeton: jeton,
    revoquerApple: revoquerApple,
    connecte: function(){ return !!lire(); },
    utilisateur: function(){ var s = lire(); return s ? {id: s.user.id, email: s.user.email, fournisseur: s.fournisseur} : null; }
  };
})();
