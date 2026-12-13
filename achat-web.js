/* =====================================================================
   ACHAT-WEB.JS : l'abonnement de l'appli dans le navigateur, par carte
   ---------------------------------------------------------------------
   Elisa, 13 décembre, 9 h 40 : « faire une version web de requete (l'app)
   pour que quand on clique sur commencer on est l'onboarding » ; pour la fin
   de l'onboarding sur le web, son choix : « Paiement par carte (Stripe) ».

   En bref : dans le navigateur (window.__rqWeb, script de tête d'index.html),
   ce fichier définit window.REQUETE_ACHAT, le même crochet que celui de l'app
   iPhone et Android (achat.js) : le paywall, la garde de l'abonnement, Mon
   compte et les rappels n'ont rien à savoir de plus. L'achat passe par
   RevenueCat Web Billing (Stripe en dessous), dans le même projet RevenueCat
   que l'iPhone et Android, avec le même droit d'accès « premium » :
   - un abonnement pris sur le web ouvre aussi l'appli sur le téléphone, et
     inversement, pour le même compte Requête (Apple ou Google) ;
   - c'est pourquoi le compte est obligatoire sur le web avant de payer :
     RevenueCat connaît la personne sous l'identifiant de son compte
     (comme lierCompte dans achat.js), jamais sous un identifiant anonyme.

   Le bouton du paywall ouvre la fenêtre de paiement de RevenueCat (carte,
   Apple Pay ou Google Pay selon le navigateur), par-dessus l'appli. Les prix
   sont ceux de RevenueCat (Web Billing › Products), dans la devise du pays.
   L'essai gratuit vient de RevenueCat aussi : il n'est proposé qu'à qui y a
   droit (getOfferings ne rend que les offres permises à ce compte).
   « Gérer mon abonnement » (Mon compte) ouvre la page de gestion de
   RevenueCat (changer de carte, annuler) : customerInfo.managementURL.

   L'interrupteur : RC_CLE_WEB, la clé publique Web Billing (rcb_…),
   collée le jour où RevenueCat est relié à Stripe et où les deux produits
   sont créés (voir WEB.md). Tant qu'elle est vide, ou sans compte possible
   sur le web (connexion.js), ce fichier ne fait rien : le paywall du web
   propose l'appli sur le téléphone (App Store, Google Play), jamais
   d'entrée gratuite (index.html, obPaywallTelephone).

   Le moteur de RevenueCat (vendor/revenuecat/purchases.umd.js, 1 Mo) ne se
   charge qu'ici, dans le navigateur, une fois un compte connecté : ni
   l'iPhone ni Android ne l'embarquent (scripts/build-www.mjs).
   ===================================================================== */
(function(){
  'use strict';
  /* La clé publique Web Billing de RevenueCat (Projet Requête › Apps & providers › Web › Public API key). Pas un secret. */
  /* 13 décembre (Elisa : « là c à toi ») : RevenueCat relié à Stripe (compte HORMEND AI LABS), l’appli « Requête Web » créée, ses
     deux produits (fr.requete.web.annuel : 44,99 € par an, 1 semaine d’essai ; fr.requete.web.hebdo : 5,99 € par semaine) dans
     l’offre « default » ($rc_annual, $rc_weekly) et rattachés au droit « premium » : le paiement par carte est branché. */
  var RC_CLE_WEB = 'rcb_FRDImVlTIYYEKBYBpaWGkjREJMaq';
  var MOTEUR = 'vendor/revenuecat/purchases.umd.js?v=1.82.0';
  var DROIT = 'premium';
  var GARDE = 'requete-premium-web';          /* {uid, etat: 'oui' | 'non', vu} : la dernière réponse, pour ce compte */
  if (!window.__rqWeb || !RC_CLE_WEB) return;
  var A = window.REQUETE_AUTH;
  if (!A || !A.web || typeof A.utilisateur !== 'function') return;

  /* ---------- Ce qu'on sait ---------- */
  var su = null, uid = '', fin = null, ancien = null, abo = null;
  function garde(){ try { return JSON.parse(localStorage.getItem(GARDE) || 'null') || null; } catch (e) { return null; } }
  function utilisateur(){ try { var u = A.connecte() && A.utilisateur(); return u && u.id ? u : null; } catch (e) { return null; } }
  (function(){
    var g = garde(), u = utilisateur();
    if (g && u && g.uid === u.id) { su = g.etat === 'oui' ? true : g.etat === 'non' ? false : null; uid = u.id; }
  })();
  function etat(){ return su === true ? 'oui' : su === false ? 'non' : 'inconnu'; }
  var plusTard = function(f){ setTimeout(f, 0); };
  var suiveurs = [], suiveursAbo = [], suiveursAncien = [], suiveursPrix = [], dit = etat(), aboCle = 'null', ancienCle = 'null';
  function prevenir(liste, v){ plusTard(function(){ liste.slice().forEach(function(fn){ try { fn(v); } catch (x) {} }); }); }
  function date(d){ var t = d instanceof Date ? d.getTime() : Date.parse(String(d || '')); return isFinite(t) && t > 0 ? t : null; }
  function offreDuProduit(id){
    id = String(id || '').toLowerCase();
    return /hebdo|week/.test(id) ? 'semaine' : /annuel|annual|year|an\b/.test(id) ? 'an' : '';
  }
  var gestion = null;
  function noterClient(ci){
    if (!ci || !ci.entitlements) return su === true;
    var ent = ci.entitlements.active && ci.entitlements.active[DROIT], a = !!(ent && ent.isActive !== false);
    gestion = ci.managementURL || null;
    var n = a ? {offre: offreDuProduit(ent.productIdentifier), essai: String(ent.periodType || '').toLowerCase() === 'trial',
      fin: date(ent.expirationDate), renouvele: ent.willRenew === true, probleme: !!ent.billingIssueDetectedAt} : null;
    fin = n && !n.renouvele && n.fin ? n.fin : null;
    var c = JSON.stringify(n);
    if (c !== aboCle) { aboCle = c; abo = n; prevenir(suiveursAbo, n ? JSON.parse(c) : null); }
    var vieux = !a && ci.entitlements.all && ci.entitlements.all[DROIT];
    var an = vieux ? {fin: date(vieux.expirationDate) || Date.now(), paiement: !!vieux.billingIssueDetectedAt && !vieux.unsubscribeDetectedAt} : null;
    var ca = JSON.stringify(an);
    if (ca !== ancienCle) { ancienCle = ca; ancien = an; prevenir(suiveursAncien, an ? JSON.parse(ca) : null); }
    su = a;
    try { localStorage.setItem(GARDE, JSON.stringify({uid: uid, etat: a ? 'oui' : 'non', vu: Date.now()})); } catch (e) {}
    var e = etat();
    if (e !== dit) { dit = e; prevenir(suiveurs, e); }
    return a;
  }

  /* ---------- Le moteur de RevenueCat, chargé à la demande ---------- */
  var moteur = null, P = null;
  function charger(){
    if (!moteur) moteur = new Promise(function(ok, non){
      if (window.Purchases && window.Purchases.Purchases) return ok(window.Purchases);
      var s = document.createElement('script');
      s.src = MOTEUR; s.async = true;
      s.onload = function(){ window.Purchases && window.Purchases.Purchases ? ok(window.Purchases) : non(new Error('moteur')); };
      s.onerror = function(){ moteur = null; non(new Error('moteur')); };
      document.head.appendChild(s);
    });
    return moteur;
  }
  /* RevenueCat se règle une seule fois, sous l'identifiant du compte ; un autre compte : changeUser. */
  function pret(){
    var u = utilisateur();
    if (!u) return Promise.reject(new Error('compte'));
    return charger().then(function(R){
      if (!P) { P = R.Purchases.configure({apiKey: RC_CLE_WEB, appUserId: u.id}); uid = u.id; return P; }
      if (uid !== u.id) { uid = u.id; su = null; return P.changeUser(u.id).then(function(ci){ noterClient(ci); return P; }); }
      return P;
    });
  }
  function verifier(){
    if (!utilisateur()) { su = null; return Promise.resolve(etat()); }
    return pret().then(function(p){ return p.getCustomerInfo(); }).then(noterClient).catch(function(){}).then(etat);
  }

  /* ---------- Les offres ---------- */
  var paquets = {}, prixCharge = null, prixRate = false, DELAI = 12000;
  function prixConnus(){ return !!(paquets.an && paquets.semaine); }
  function prixEtat(){ return prixConnus() ? 'oui' : (prixRate && !prixCharge ? 'echec' : 'attente'); }
  function offreDe(pq){
    var t = String(pq && pq.packageType || ''), id = pq && pq.webBillingProduct && pq.webBillingProduct.identifier;
    if (t === '$rc_annual') return 'an';
    if (t === '$rc_weekly') return 'semaine';
    return offreDuProduit(id);
  }
  function chargerOffres(){
    if (prixCharge) return prixCharge;
    var lecture = pret().then(function(p){ return p.getOfferings(); }).then(function(o){
      var cur = o && (o.current || (o.all && o.all['default']));
      ((cur && cur.availablePackages) || []).forEach(function(pq){ var k = offreDe(pq); if (k) paquets[k] = pq; });
    });
    var delai = new Promise(function(_, non){ setTimeout(function(){ non(new Error('delai')); }, DELAI); });
    var finir = function(rate){ prixRate = rate || !prixConnus(); prixCharge = null; prevenir(suiveursPrix, prixEtat()); };
    lecture.then(function(){ if (!prixCharge && prixRate && prixConnus()) { prixRate = false; prevenir(suiveursPrix, prixEtat()); } }, function(){});
    prixCharge = Promise.race([lecture, delai]).then(function(){ finir(false); }, function(){ finir(true); });
    return prixCharge;
  }
  function produit(k){ var pq = paquets[k]; return pq && (pq.webBillingProduct || pq.product) || null; }
  var UNITES = {day: 'jour', week: 'semaine', month: 'mois', year: 'an'};
  function essaiDe(k){
    var p = produit(k), ph = p && p.freeTrialPhase, per = ph && ph.period;
    if (!per || !UNITES[per.unit] || !(per.number > 0)) return null;
    return {n: per.number * (ph.cycleCount > 1 ? ph.cycleCount : 1), unite: UNITES[per.unit]};
  }

  /* ---------- L'achat ---------- */
  function langue(){ try { var L = window.REQUETE_LANGUE; return L && L.code ? L.code : 'fr'; } catch (e) { return 'fr'; } }
  function annule(e){
    var R = window.Purchases;
    return !!(e && R && R.ErrorCode && e.errorCode === R.ErrorCode.UserCancelledError) || (e && e.errorCode === 1);
  }
  function acheter(offre){
    return pret().then(function(){ return paquets[offre] ? null : chargerOffres(); }).then(function(){
      var pq = paquets[offre];
      if (!pq) throw new Error('offre indisponible');
      var u = utilisateur() || {}, o = {rcPackage: pq, selectedLocale: langue(), defaultLocale: 'fr',
        /* La fenêtre de paiement aux couleurs de l'appli (le violet du site, des boutons en pilule) */
        brandingAppearanceOverride: {color_buttons_primary: '#6A4DF4', color_buttons_primary_text: '#FFFFFF', color_accent: '#6A4DF4', shapes: 'pill'}};
      if (u.email && /@/.test(u.email)) o.customerEmail = u.email;
      return P.purchase(o).then(function(r){
        if (noterClient(r && r.customerInfo)) return true;
        return new Promise(function(ok){ setTimeout(ok, 2000); })
          .then(function(){ return P.getCustomerInfo(); })
          .then(noterClient, function(){ return false; })
          .then(function(a){ if (a) return true; var e = new Error('paiement passé, abonnement pas encore confirmé'); e.code = 'NON_CONFIRME'; throw e; });
      }, function(e){ if (annule(e)) return false; throw e; });
    });
  }

  /* ---------- Le compte qui change ---------- */
  function lierCompte(id){
    if (!/^[0-9a-f-]{36}$/i.test(String(id || ''))) return Promise.resolve(false);
    paquets = {};
    return verifier().then(function(){ chargerOffres(); return true; }, function(){ return false; });
  }
  function delierCompte(){ su = null; paquets = {}; abo = null; aboCle = 'null'; if (dit !== 'inconnu') { dit = 'inconnu'; prevenir(suiveurs, dit); } return Promise.resolve(true); }

  /* Au retour sur l'onglet (un abonnement annulé sur la page de gestion) : on relit le droit. */
  document.addEventListener('visibilitychange', function(){ if (document.visibilityState === 'visible' && utilisateur()) verifier(); });
  window.addEventListener('online', function(){ if (utilisateur() && !prixConnus()) chargerOffres(); });

  window.REQUETE_ACHAT = {
    web: true,
    acheter: acheter,
    restaurer: function(){ return verifier().then(function(e){ return e === 'oui'; }); },
    raison: function(e){ return e && e.code === 'NON_CONFIRME' ? 'non_confirme' : ''; },
    actif: function(){ return su === true; },
    etat: etat,
    verifier: verifier,
    suivre: function(fn){ if (typeof fn === 'function') suiveurs.push(fn); },
    abonnement: function(){ return abo ? JSON.parse(aboCle) : null; },
    suivreAbonnement: function(fn){ if (typeof fn === 'function') suiveursAbo.push(fn); },
    finPrevue: function(){ return su === true && fin ? fin : null; },
    ancien: function(){ return su === false && ancien ? JSON.parse(ancienCle) : null; },
    suivreAncien: function(fn){ if (typeof fn === 'function') suiveursAncien.push(fn); },
    essaiDispo: function(offre){ return !!essaiDe(offre); },
    essai: essaiDe,
    essaiConnu: function(offre){ return !!paquets[offre]; },
    prix: function(offre){
      var p = produit(offre), pr = p && p.price;
      if (!pr || typeof pr.amountMicros !== 'number') return null;
      var base = p.defaultSubscriptionOption && p.defaultSubscriptionOption.base, sem = base && base.pricePerWeek;
      return {prix: pr.amountMicros / 1e6, texte: pr.formattedPrice || '', parSemaine: sem && sem.formattedPrice || '', devise: pr.currency || '', intro: null};
    },
    sortieDispo: function(){ return false; },
    prixConnus: prixConnus,
    prixEtat: function(){ return utilisateur() ? prixEtat() : 'attente'; },
    suivrePrix: function(fn){ if (typeof fn === 'function') suiveursPrix.push(fn); },
    rechargerPrix: function(){ if (!prixConnus()) prixRate = false; return chargerOffres().then(prixEtat, prixEtat); },
    gerer: function(){ return gestion; },
    lierCompte: lierCompte,
    delierCompte: delierCompte
  };
  /* Un compte déjà connecté à l'ouverture : son abonnement et les prix tout de suite. */
  if (utilisateur()) { verifier().then(function(){ chargerOffres(); }); }
  try { if (typeof window.obGardeDemarrer === 'function') window.obGardeDemarrer(); } catch (e) {}
})();
