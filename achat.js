/* =====================================================================
   ACHAT.JS : les abonnements de l'app iPhone, branchés sur RevenueCat
   ---------------------------------------------------------------------
   En bref : ce fichier définit window.REQUETE_ACHAT, le crochet que le
   paywall de l'onboarding attend (index.html, obPaywallHTML). Tant qu'il
   n'est pas défini, le paywall laisse passer (« Continuer ») ; une fois
   défini, seul le paiement passe la page et « Restaurer » apparaît.

   Mis en place le 10 novembre (Elisa : « ouvre RevenueCat et App Store
   Connect et fais-le ») :
   - App Store Connect : groupe « Requête Premium » (22566229), avec
     fr.requete.app.annuel (1 an, 44,99 €, 3 jours gratuits pour
     commencer) et fr.requete.app.hebdo (1 semaine, 5,99 €), base France ;
   - RevenueCat : projet « Requête », droit d'accès « premium », offre
     par défaut avec le paquet annuel et le paquet hebdomadaire.

   22 h 50 : l'app App Store est reliée dans RevenueCat (clé d'achat
   intégré et clé API App Store Connect reprises de Diction AI, même
   compte Apple), les deux produits importés, rattachés à « premium » et
   aux paquets $rc_annual et $rc_weekly de l'offre « default ». La clé
   publique iOS est dans RC_CLE_IOS. Le plugin est dans package.json
   (npm install, puis npm run ios). Sur le site, ou sans le plugin, rien
   ne change : le paywall garde « Continuer ».

   Le crochet :
   - acheter('an' | 'semaine') → Promise<bool> : true si l'abonnement est
     actif après l'achat, false si la personne a annulé la feuille Apple ;
     une vraie erreur est relancée (le paywall dit « Le paiement n'a pas
     abouti »).
   - restaurer() → Promise<bool> : true si un abonnement actif revient.
   - actif() → bool, tout de suite : la dernière réponse connue, gardée
     dans localStorage pour que l'ouverture suivante saute le paywall
     même hors ligne.
   - essaiDispo(offre) → bool : faux si Apple dit que ce compte a déjà
     eu l'essai (il ne doit pas revoir « 3 jours gratuits »).
   - prix(offre) → {prix, texte, parSemaine, devise} ou null : les prix de la
     boutique du pays de la personne (en dollars aux États-Unis…), pour
     que le paywall n'affiche pas des euros à tout le monde.

   12 novembre, 16 h 34 (Elisa : « fais-le pour le −50 ») : l'offre de
   bienvenue. Un deuxième abonnement annuel du même groupe,
   fr.requete.app.annuel.bienvenue : même prix que l'annuel, avec une
   offre de lancement Apple « payée d'avance, 1 an » à moitié prix (et
   pas d'essai gratuit : Apple n'accorde qu'une offre de lancement par
   personne et par groupe). Le paywall ne la propose qu'à qui referme la
   feuille de paiement d'Apple (index.html, obSortieProposer).
   - 'bienvenue' est une troisième offre pour acheter() et prix() ;
     prix('bienvenue').intro = {prix, texte} : ce qu'Apple facture la
     première année ;
   - sortieDispo() → bool : vrai seulement si la boutique renvoie le
     produit, son prix de lancement sur un an, et qu'Apple dit en clair
     que ce compte y a droit (statut 2). Dans le doute, l'offre ne se
     montre pas : personne ne doit lire « −50 % » puis voir le plein tarif
     sur la feuille d'Apple.

   12 novembre, 21 h 06 (Elisa : « j'ai changé de compte et j'ai pas eu
   le paywall » ; « ok pour le 1 ») : la garde. L'abonnement reste celui
   du compte Apple de l'iPhone (pas du compte Requête), et l'app le
   vérifie à chaque ouverture, à chaque retour au premier plan et après
   chaque connexion (index.html, obGardeVoir) : sans abonnement actif,
   le paywall.
   - etat() → 'oui' | 'non' | 'inconnu', tout de suite : ce qu'on sait.
     'inconnu' (jamais eu de réponse de RevenueCat) ne bloque personne.
   - verifier() → Promise<etat> : redemande à RevenueCat.
   - suivre(fn) : fn(etat) à chaque changement (réponse du serveur,
     achat, restauration, retour dans l'app).
   Une abonnée hors ligne n'est jamais bloquée : RevenueCat rend d'abord
   ce qu'il a en mémoire, et une vieille réponse peut dire « expiré »
   alors qu'Apple a renouvelé depuis. Un « non » ne remplace donc un
   « oui » que s'il vient d'une réponse du serveur plus récente que
   celle qui disait « oui » (requestDate, gardée dans GARDE_VU). Sans
   réseau, on garde le « oui ».

   13 novembre, 2 h 41 (Elisa : « pour chaque pays on a les bons prix
   sur le paywall ? ») : oui, dès que la boutique a répondu. Mais la
   garde ouvrait le paywall avant (au lancement, ou hors ligne), avec
   les prix en euros écrits dans index.html, et il ne se repeignait
   jamais : hors de la zone euro, on lisait « 44,99 € » puis un autre
   prix sur la feuille d'Apple. Le paywall attend maintenant la boutique :
   - prixConnus() → bool : l'annuel et l'hebdomadaire sont lus ;
   - prixEtat() → 'oui' | 'attente' | 'echec' (pas de réponse au bout de
     12 s, erreur, offre vide) ;
   - suivrePrix(fn) : fn(etat) à chaque réponse de la boutique ;
   - rechargerPrix() → Promise<etat> : redemande (« Réessayer »). C'est
     aussi fait au retour du réseau et au retour dans l'app.

   14 novembre, 19 h 12 (l'audit App Review, règle 3.1.2 ; Elisa : « On
   travaille sur essai 3 jours ») : l'essai n'est plus écrit en dur dans
   le paywall. « Essayer gratuitement 3 jours » et « 0 € aujourd'hui »
   s'affichaient même pour un produit sans essai ou quand Apple ne
   répondait pas. Maintenant :
   - essai(offre) → {n, unite} ou null : seulement si le produit a une
     offre de lancement gratuite ET qu'Apple dit en clair que ce compte
     y a droit (statut 2). La durée est celle de la boutique (n jours,
     semaines, mois ou ans : « 3 jours », « 1 semaine »…) ;
   - essaiConnu(offre) → bool : Apple a répondu (1, 2 ou 3). Sans
     réponse, le paywall ne dit ni « 0 € aujourd'hui » ni « 44,99 €
     aujourd'hui », seulement le prix et le renouvellement.

   29 novembre, 10 h 41 (Elisa, d'après l'audit « Best-in-Class iOS
   App », point 3 : « Corrige le 3 ») : Mon compte dit l'offre en cours
   et sa prochaine date. Le livre : montrer l'état de l'abonnement, sa
   date de renouvellement et l'offre (« Show Timely Information »).
   - abonnement() → {offre, essai, fin, renouvele, probleme} ou null,
     tout de suite : l'abonnement actif tel que RevenueCat le donne.
     offre : 'an' | 'semaine' | 'bienvenue' | '' (produit inconnu) ;
     essai : la période gratuite est en cours ; fin : la date de fin de
     la période (essai ou année), en millisecondes, ou null ;
     renouvele : il repartira à cette date (faux après une résiliation) ;
     probleme : Apple ou Google n'a pas pu débiter (délai de grâce).
   - suivreAbonnement(fn) : fn(abonnement()) à chaque changement (une
     résiliation ne change pas etat() : l'abonnement reste actif
     jusqu'à sa fin).

   29 novembre, 21 h 09 (Elisa : « Comment transformer ces notifications
   du coup en notifications pour quelqu'un qui s'est déjà abonné ? »,
   puis « Allez, let's go, on met ça ») : les notifications distinguent
   l'ancien abonné de celui qui ne s'est jamais abonné, et s'arrêtent à
   la fin d'un abonnement résilié.
   - finPrevue() → millisecondes ou null : abonné (etat() 'oui') dont
     l'abonnement ne repartira pas (résilié) : sa date de fin. Gardée
     sur l'appareil, pour la savoir aussi hors ligne.
   - ancien() → {fin, paiement} ou null : pas abonné (etat() 'non'),
     mais RevenueCat connaît un abonnement fini sur ce compte
     (entitlements.all) : fin, la date où il a pris fin (ms) ;
     paiement, vrai quand il s'est arrêté sur un paiement refusé sans
     résiliation. Gardé sur l'appareil.
   - suivreAncien(fn) : fn(ancien()) à chaque changement.
   ===================================================================== */
(function(){
  'use strict';
  /* La clé publique iOS de RevenueCat (Projet Requête › Apps & providers › App Store › Public API key).
     Elle est faite pour être dans l'app : ce n'est pas un secret. */
  var RC_CLE_IOS = 'appl_qLAPPmCbplIcNyriYbILgTzVYYQ';
  /* La clé publique Android de RevenueCat (Projet Requête › Apps & providers › Requête (Play Store) › Public API key), mise le
     26 novembre quand l'appli Google Play a été reliée à RevenueCat. Pas un secret non plus. */
  var RC_CLE_ANDROID = 'goog_YzIcsUCwtWLfnRnpkRqsvVOUFHC';
  var DROIT = 'premium';
  var GARDE = 'requete-premium';
  var GARDE_VU = 'requete-premium-vu';
  var GARDE_FIN = 'requete-premium-fin';          /* 29 novembre : la fin d'un abonnement résilié qui court encore */
  var GARDE_ANCIEN = 'requete-premium-ancien';    /* 29 novembre : l'abonnement fini, {fin, paiement} */
  var PRODUITS = {an:'fr.requete.app.annuel', semaine:'fr.requete.app.hebdo', bienvenue:'fr.requete.app.annuel.bienvenue'};

  var C = window.Capacitor;
  var natif = !!(C && typeof C.isNativePlatform === 'function' && C.isNativePlatform());
  var P = natif && C.Plugins && C.Plugins.Purchases;
  /* 28 novembre (audit des abonnements) : sans Capacitor (hors de l'app), C n'existe pas ; on ne lit plus C.getPlatform dans ce cas. */
  var ANDROID = !!(C && typeof C.getPlatform === 'function' && C.getPlatform() === 'android');
  var CLE = ANDROID ? RC_CLE_ANDROID : RC_CLE_IOS;
  if (!CLE || !P) return;

  /* Ce qu'on sait : true (abonnée), false (pas abonnée), null (jamais eu de réponse). Et la date de la réponse qui l'a dit. */
  var su = null, vu = '';
  try { var g = localStorage.getItem(GARDE); su = g === '1' ? true : g === '0' ? false : null; vu = localStorage.getItem(GARDE_VU) || ''; } catch (e) {}
  var actifConnu = su === true;
  var finGardee = null, ancien = null, ancienCle = 'null', suiveursAncien = [];
  try {
    var fg = Number(localStorage.getItem(GARDE_FIN)); if (isFinite(fg) && fg > 0) finGardee = fg;
    var ag = JSON.parse(localStorage.getItem(GARDE_ANCIEN) || 'null');
    if (ag && isFinite(Number(ag.fin))) { ancien = {fin: Number(ag.fin), paiement: ag.paiement === true}; ancienCle = JSON.stringify(ancien); }
  } catch (e) {}
  var suiveurs = [], dit = null;
  var paquets = {};      /* 'an' | 'semaine' → le paquet RevenueCat (à repasser tel quel à purchasePackage) */
  var essais = {};       /* 'an' | 'semaine' → false si Apple dit « déjà eu l'essai » */
  var statuts = {};      /* la réponse d'Apple telle quelle : 0 inconnu, 1 pas éligible, 2 éligible, 3 pas d'offre de lancement */

  function etat(){ return su === true ? 'oui' : su === false ? 'non' : 'inconnu'; }
  /* Les suiveurs sont prévenus après coup (au tour suivant) : l'achat ou la restauration en cours finit d'abord, le paywall
     ouvre l'app lui-même, puis la garde constate que tout est en ordre. */
  var plusTard = typeof setTimeout === 'function' ? function(f){ setTimeout(f, 0); } : function(f){ Promise.resolve().then(f); };
  function prevenir(){
    var e = etat();
    if (e === dit) return;
    dit = e;
    plusTard(function(){ suiveurs.slice().forEach(function(fn){ try { fn(e); } catch (x) {} }); });
  }
  /* L'abonnement actif, pour Mon compte (29 novembre, voir l'en-tête). Sur Google Play, l'identifiant porte aussi le forfait de
     base (« fr.requete.app.annuel:annuel ») : seul l'abonnement compte. */
  var abo = null, aboCle = 'null', suiveursAbo = [];
  function lireAbo(ent){
    var id = String(ent.productIdentifier || '').split(':')[0];
    var offre = id === PRODUITS.bienvenue ? 'bienvenue' : id === PRODUITS.an ? 'an' : id === PRODUITS.semaine ? 'semaine' : '';
    var fin = ent.expirationDateMillis != null ? Number(ent.expirationDateMillis) : Date.parse(String(ent.expirationDate || ''));
    return {
      offre: offre,
      essai: String(ent.periodType || '').toUpperCase() === 'TRIAL',
      fin: isFinite(fin) && fin > 0 ? fin : null,
      renouvele: ent.willRenew === true,
      probleme: !!ent.billingIssueDetectedAt
    };
  }
  function noterAbo(ent){
    var n = ent ? lireAbo(ent) : null, cle = JSON.stringify(n);
    /* La fin d'un abonnement résilié, gardée pour la savoir hors ligne (les rappels s'arrêtent à cette date). */
    finGardee = n && !n.renouvele && n.fin ? n.fin : null;
    try { if (finGardee) localStorage.setItem(GARDE_FIN, String(finGardee)); else localStorage.removeItem(GARDE_FIN); } catch (e) {}
    if (cle === aboCle) return;
    abo = n; aboCle = cle;
    plusTard(function(){ suiveursAbo.slice().forEach(function(fn){ try { fn(abo ? JSON.parse(aboCle) : null); } catch (x) {} }); });
  }
  /* L'abonnement fini que RevenueCat connaît encore (entitlements.all) : sa date de fin, et s'il s'est arrêté sur un paiement refusé
     (un problème de paiement, sans résiliation). Sans date lisible : la date de la réponse. */
  function noterAncien(ent, date){
    var n = null;
    if (ent) {
      var fin = ent.expirationDateMillis != null ? Number(ent.expirationDateMillis) : Date.parse(String(ent.expirationDate || ''));
      if (!(isFinite(fin) && fin > 0)) fin = Date.parse(String(date || ''));
      if (!(isFinite(fin) && fin > 0)) fin = Date.now();
      n = {fin: fin, paiement: !!ent.billingIssueDetectedAt && !ent.unsubscribeDetectedAt};
    }
    var cle = JSON.stringify(n);
    if (cle === ancienCle) return;
    ancien = n; ancienCle = cle;
    try { if (n) localStorage.setItem(GARDE_ANCIEN, cle); else localStorage.removeItem(GARDE_ANCIEN); } catch (e) {}
    plusTard(function(){ suiveursAncien.slice().forEach(function(fn){ try { fn(n ? JSON.parse(ancienCle) : null); } catch (x) {} }); });
  }
  function noterClient(info){
    var ci = info && (info.customerInfo || info);
    if (!ci || !ci.entitlements) return actifConnu;      /* rien de lisible : on garde ce qu'on sait */
    var ent = ci.entitlements.active && ci.entitlements.active[DROIT];
    var a = !!ent;
    if (ent) noterAbo(ent);
    var date = String(ci.requestDate || ''), t = Date.parse(date), tVu = Date.parse(vu);
    if (!a && su === true) {
      /* « Non » alors qu'on la savait abonnée : seulement si le serveur a répondu depuis (voir l'en-tête). */
      var plusRecent = isFinite(t) && isFinite(tVu) && t > tVu;
      if (!plusRecent) {
        if (!vu && date) { vu = date; try { localStorage.setItem(GARDE_VU, date); } catch (e) {} }
        return actifConnu;
      }
    }
    su = a; actifConnu = a;
    if (!a) noterAbo(null);
    noterAncien(a ? null : (ci.entitlements.all && ci.entitlements.all[DROIT]) || null, date);
    if (date) vu = date;
    try { localStorage.setItem(GARDE, a ? '1' : '0'); if (date) localStorage.setItem(GARDE_VU, date); } catch (e) {}
    prevenir();
    return a;
  }
  function offreDe(pq){
    /* Sur Google Play, l'identifiant porte aussi le forfait de base (« fr.requete.app.annuel:annuel ») : seul l'abonnement compte. */
    var t = pq && (pq.packageType || ''), id = pq && pq.product && String(pq.product.identifier || '').split(':')[0];
    /* Le produit de bienvenue d'abord : c'est aussi un annuel, il ne doit jamais prendre la place du paquet « an ». */
    if (id === PRODUITS.bienvenue) return 'bienvenue';
    if (t === 'ANNUAL' || id === PRODUITS.an) return 'an';
    if (t === 'WEEKLY' || id === PRODUITS.semaine) return 'semaine';
    return '';
  }
  /* Les prix de la boutique : lus, attendus ou en échec (voir l'en-tête, 13 novembre). */
  var prixCharge = null, prixRate = false, suiveursPrix = [], DELAI_PRIX = 12000;
  function prixConnus(){ return !!(paquets.an && paquets.semaine); }
  function prixEtat(){ return prixConnus() ? 'oui' : (prixRate && !prixCharge ? 'echec' : 'attente'); }
  function direPrix(){
    var e = prixEtat();
    plusTard(function(){ suiveursPrix.slice().forEach(function(fn){ try { fn(e); } catch (x) {} }); });
  }
  function chargerOffres(){
    if (prixCharge) return prixCharge;
    var lecture = lireOffres();
    /* Une boutique qui ne répond pas (réseau coupé en route) : au bout de 12 s, « Réessayer » plutôt qu'une attente sans fin.
       Si elle répond plus tard quand même, ses prix sont pris et le paywall prévenu. */
    var delai = typeof setTimeout === 'function' ? new Promise(function(_, non){ setTimeout(function(){ non(new Error('delai')); }, DELAI_PRIX); }) : null;
    var fin = function(rate){ prixRate = rate || !prixConnus(); prixCharge = null; direPrix(); };
    lecture.then(function(){ if (!prixCharge && prixConnus() && prixRate) { prixRate = false; direPrix(); } }, function(){});
    prixCharge = (delai ? Promise.race([lecture, delai]) : lecture).then(function(){ fin(false); }, function(){ fin(true); });
    return prixCharge;
  }
  function lireOffres(){
    return P.getOfferings().then(function(r){
      var cur = r && (r.current || (r.all && r.all['default']));
      var liste = (cur && cur.availablePackages) || [];
      liste.forEach(function(pq){ var k = offreDe(pq); if (k) paquets[k] = pq; });
      /* 24 novembre, Android : Google Play ne renvoie que les offres auxquelles la personne a droit (l'essai, le prix de lancement),
         et il n'y a pas de question à poser comme chez Apple. Une offre présente vaut donc « a droit » (statut 2), absente « pas
         d'offre » (3). Le prix de lancement est mis sous la même forme qu'iOS (introPrice), pour le paywall et l'offre de bienvenue. */
      if (ANDROID) {
        Object.keys(paquets).forEach(function(k){
          var p = paquets[k].product;
          if (p && !p.introPrice) p.introPrice = introGoogle(p);
          essais[k] = true;
          statuts[k] = p && p.introPrice ? 2 : 3;
        });
        return;
      }
      var ids = Object.keys(paquets).map(function(k){ return paquets[k].product.identifier; });
      if (!ids.length || typeof P.checkTrialOrIntroductoryPriceEligibility !== 'function') return;
      return P.checkTrialOrIntroductoryPriceEligibility({productIdentifiers: ids}).then(function(el){
        Object.keys(paquets).forEach(function(k){
          var s = el && el[paquets[k].product.identifier];
          /* 1 = pas éligible (déjà eu l'essai) ; 0 = inconnu, 2 = éligible, 3 = pas d'offre : on ne cache l'essai que sur un « non » net. */
          essais[k] = !(s && Number(s.status) === 1);
          statuts[k] = s ? Number(s.status) : 0;
        });
      }, function(){});   /* sans réponse sur l'essai : les prix restent bons, l'essai reste proposé (essaiDispo) */
    });
  }
  /* L'essai gratuit d'un produit, tel que la boutique le donne (14 novembre) : {n, unite} ('jour', 'semaine', 'mois', 'an') seulement
     si son offre de lancement ne coûte rien et qu'Apple dit que ce compte y a droit (statut 2). Dans le doute : null, pas d'essai promis. */
  var UNITES = {DAY: 'jour', WEEK: 'semaine', MONTH: 'mois', YEAR: 'an'}, LETTRES = {D: 'DAY', W: 'WEEK', M: 'MONTH', Y: 'YEAR'};
  function essaiDe(k){
    var pq = paquets[k], p = pq && pq.product, i = p && p.introPrice;
    if (!i || statuts[k] !== 2 || typeof i.price !== 'number' || i.price !== 0) return null;
    var u = String(i.periodUnit || '').toUpperCase(), n = Number(i.periodNumberOfUnits);
    if (!UNITES[u] || !(n > 0)) {
      var m = /^P(\d+)([DWMY])$/.exec(String(i.period || '').toUpperCase());
      if (!m) return null;
      n = Number(m[1]); u = LETTRES[m[2]];
    }
    var cycles = i.cycles != null && Number(i.cycles) > 0 ? Number(i.cycles) : 1;
    n = Math.round(n * cycles);
    return n > 0 && UNITES[u] ? {n: n, unite: UNITES[u]} : null;
  }
  /* Le prix de lancement d'un produit : {prix, texte} seulement s'il est payant et couvre un an d'un coup (« P1Y », un seul cycle). */
  /* Android : la première étape de l'offre choisie par RevenueCat (defaultOption), essai gratuit ou prix de lancement, sous la forme
     d'un introPrice d'iOS : {price, priceString, period ('P3D', 'P1Y'…), periodUnit, periodNumberOfUnits, cycles}. Rien : null. */
  var UNITES_G = {D: 'DAY', W: 'WEEK', M: 'MONTH', Y: 'YEAR'};
  function introGoogle(p){
    var o = p && p.defaultOption, ph = o && (o.freePhase || o.introPhase);
    if (!ph) return null;
    var prix = ph.price || {}, per = ph.billingPeriod || {}, iso = String(per.iso8601 || ph.billingPeriod || '').toUpperCase();
    var m = /^P(\d+)([DWMY])$/.exec(iso), montant = prix.amountMicros != null ? Number(prix.amountMicros) / 1e6 : (o.freePhase === ph ? 0 : NaN);
    if (!m || isNaN(montant)) return null;
    return {price: montant, priceString: prix.formatted || '', period: iso, periodUnit: UNITES_G[m[2]], periodNumberOfUnits: Number(m[1]),
      cycles: ph.billingCycleCount != null ? Number(ph.billingCycleCount) : 1};
  }
  function introDe(p){
    var i = p && p.introPrice;
    if (!i || typeof i.price !== 'number' || !(i.price > 0) || !i.priceString) return null;
    var unAn = String(i.period || '').toUpperCase() === 'P1Y' || (String(i.periodUnit || '').toUpperCase() === 'YEAR' && Number(i.periodNumberOfUnits) === 1);
    if (!unAn || (i.cycles != null && Number(i.cycles) !== 1)) return null;
    return {prix: i.price, texte: i.priceString};
  }
  /* 28 novembre (audit des abonnements, Elisa : « oui […] corrige les erreurs ») : la feuille d'Apple ou de Google refermée se
     reconnaît à son code seulement (RevenueCat : « 1 », PURCHASE_CANCELLED_ERROR ; Capacitor range les détails sous data), plus à
     un message qui contiendrait « cancel ». Un paiement en attente (« Demander l'autorisation d'achat », validation de la banque)
     a son code à lui (« 20 », PAYMENT_PENDING_ERROR) : ce n'est ni une annulation ni un échec. Et un achat passé que RevenueCat ne
     montre pas encore comme abonnement n'est plus pris pour une feuille refermée (voir acheter). raison(e) le dit au paywall. */
  function codeErreur(e){
    if (!e) return '';
    var c = e.code != null ? e.code : (e.data && e.data.code);
    return c == null ? '' : String(c);
  }
  function annule(e){
    return !!(e && (e.userCancelled === true || (e.data && e.data.userCancelled === true) || codeErreur(e) === '1'));
  }
  function raison(e){
    var c = codeErreur(e);
    if (c === '20') return 'attente';
    if (c === 'NON_CONFIRME') return 'non_confirme';
    return '';
  }
  function nonConfirme(){
    var e = new Error('achat passé, abonnement pas encore confirmé par RevenueCat');
    e.code = 'NON_CONFIRME';
    return e;
  }

  /* 13 novembre, 2 h 41 : les prix se lisent en même temps que l'abonnement, dès que RevenueCat a démarré ; acheter, restaurer et
     vérifier n'attendent plus la lecture des prix (elle pouvait durer). */
  var demarre = P.configure({apiKey: CLE});
  var pret = demarre
    .then(function(){
      /* RevenueCat rend d'abord ce qu'il a en mémoire, puis interroge son serveur : la vraie réponse arrive ici, un peu plus tard.
         (Le pont de Capacitor attend (options, fonction) pour une méthode à rappel.) */
      try { if (typeof P.addCustomerInfoUpdateListener === 'function') P.addCustomerInfoUpdateListener({}, function(info){ if (info) noterClient(info); }); } catch (e) {}
      return P.getCustomerInfo().then(noterClient).catch(function(){});
    })
    .catch(function(){});
  demarre.then(chargerOffres, function(){ prixRate = true; direPrix(); });   /* RevenueCat ne démarre pas : pas de prix, le paywall le dit */

  /* 26 novembre, 17 h 27 (Elisa, sur Android : « il n'a pas reconnu l'abonnement que j'avais sur mon compte. Je me suis connectée
     avec Google, il n'a pas reconnu. Et quand j'ai fait restaurer, il a trouvé. Mais normalement, ça doit reconnaître, non ?
     Directement. ») : RevenueCat ne connaît un abonnement de Google Play que s'il lui a été envoyé depuis cette installation de
     l'appli ; réinstallée, ou repartie de zéro, elle ne le voyait plus. Sur Android, quand RevenueCat ne voit pas d'abonnement
     actif, l'appli lui envoie d'elle-même ce que Google Play sait du compte Google du téléphone, comme « Restaurer » (rien ne
     s'affiche sur Android) : au démarrage, à chaque vérification (après une connexion) et au retour dans l'appli, une fois par
     minute au plus. Un abonnement retrouvé ferme le paywall (index.html, obGardeDemarrer). iOS ne change pas. */
  var relieEn = null, relieA = 0;
  function relierGoogle(){
    if (!ANDROID || su === true || typeof P.restorePurchases !== 'function') return Promise.resolve(etat());
    if (relieEn) return relieEn;
    var t = Date.now();
    if (t - relieA < 60000) return Promise.resolve(etat());
    relieA = t;
    relieEn = pret.then(function(){ return P.restorePurchases(); }).then(noterClient).catch(function(){})
      .then(function(){ relieEn = null; return etat(); });
    return relieEn;
  }
  function relierSiBesoin(){ return ANDROID && su !== true ? relierGoogle() : etat(); }
  pret.then(relierSiBesoin);

  /* 5 décembre, 19 h 50 (Elisa : « pourquoi tu fais pas la liaison avec les abonnements ? Il faut faire la liaison. ») : avec un
     compte connecté, RevenueCat connaît l'abonnement sous l'identifiant du compte (logIn) au lieu d'un identifiant anonyme. Un achat
     fait avant la connexion rejoint le compte (RevenueCat les relie), et l'abonnement est retrouvé sur un autre téléphone connecté au
     même compte, iPhone ou Android. Sans compte, rien ne change. À la déconnexion et à la suppression du compte : logOut, l'appareil
     redevient anonyme. Appelé par l'appli (csPret) quand un compte s'ouvre, et ici au démarrage si un compte l'est déjà. */
  var lieA = null, lieEn = null;
  function lierCompte(uid){
    uid = uid == null ? '' : String(uid);
    if (!/^[0-9a-f-]{36}$/i.test(uid) || typeof P.logIn !== 'function') return Promise.resolve(false);
    if (lieA === uid) return lieEn || Promise.resolve(true);
    lieA = uid;
    lieEn = pret.then(function(){ return P.logIn({appUserID: uid}); })
      .then(function(r){ if (r && r.customerInfo) noterClient(r.customerInfo); return true; })
      .catch(function(){ if (lieA === uid) lieA = null; return false; })
      .then(function(ok){ lieEn = null; if (ok) relierSiBesoin(); return ok; });
    return lieEn;
  }
  function delierCompte(){
    lieA = null;
    if (typeof P.logOut !== 'function') return Promise.resolve(false);
    return pret
      .then(function(){ return typeof P.isAnonymous === 'function' ? P.isAnonymous() : {isAnonymous: false}; })
      .then(function(r){
        if (r && r.isAnonymous) return false;   /* déjà anonyme : logOut refuserait */
        return P.logOut().then(function(x){ if (x && x.customerInfo) noterClient(x.customerInfo); return true; });
      })
      .catch(function(){ return false; });
  }
  pret.then(function(){
    try {
      var A = window.REQUETE_AUTH, u = A && typeof A.connecte === 'function' && A.connecte() && typeof A.utilisateur === 'function' && A.utilisateur();
      if (u && u.id) lierCompte(u.id);
    } catch (e) {}
  });

  function rechargerPrix(){
    if (!prixConnus()) prixRate = false;   /* tout de suite « attente » : le paywall se repeint avant la réponse */
    return pret.then(function(){ return prixConnus() ? null : chargerOffres(); }).then(prixEtat, prixEtat);
  }
  /* De retour dans l'app (abonnement annulé ou repris dans les réglages Apple) : on relit le droit ; et les prix, s'ils manquent. */
  document.addEventListener('visibilitychange', function(){
    if (document.visibilityState !== 'visible') return;
    pret.then(function(){ return P.getCustomerInfo(); }).then(noterClient).catch(function(){}).then(relierSiBesoin);
    if (!prixConnus() && prixRate) rechargerPrix();
  });
  /* Le réseau revient : les prix qui manquaient sont redemandés. */
  try { if (typeof window.addEventListener === 'function') window.addEventListener('online', function(){ if (!prixConnus()) rechargerPrix(); }); } catch (e) {}

  window.REQUETE_ACHAT = {
    acheter: function(offre){
      return pret.then(function(){ return paquets[offre] ? null : chargerOffres(); }).then(function(){
        var pq = paquets[offre];
        if (!pq) throw new Error('offre indisponible');
        return P.purchasePackage({aPackage: pq}).then(function(r){
          if (noterClient(r)) return true;
          /* L'achat est passé, mais RevenueCat ne montre pas encore l'abonnement : on relit une fois, 2 s plus tard. Toujours
             rien : une erreur à part (le paywall dit de toucher « Restaurer »), jamais l'offre de bienvenue d'une feuille refermée. */
          return new Promise(function(ok){ setTimeout(ok, 2000); })
            .then(function(){ return P.getCustomerInfo(); })
            .then(noterClient, function(){ return false; })
            .then(function(a){ if (a) return true; throw nonConfirme(); });
        }, function(e){ if (annule(e)) return false; throw e; });
      });
    },
    restaurer: function(){ return pret.then(function(){ return P.restorePurchases(); }).then(noterClient); },
    raison: raison,
    actif: function(){ return actifConnu; },
    etat: etat,
    verifier: function(){ return pret.then(function(){ return P.getCustomerInfo(); }).then(noterClient).catch(function(){}).then(relierSiBesoin); },
    suivre: function(fn){ if (typeof fn === 'function') suiveurs.push(fn); },
    abonnement: function(){ return abo ? JSON.parse(aboCle) : null; },
    suivreAbonnement: function(fn){ if (typeof fn === 'function') suiveursAbo.push(fn); },
    finPrevue: function(){ return su === true && finGardee ? finGardee : null; },
    ancien: function(){ return su === false && ancien ? JSON.parse(ancienCle) : null; },
    suivreAncien: function(fn){ if (typeof fn === 'function') suiveursAncien.push(fn); },
    essaiDispo: function(offre){ return essais[offre] !== false; },
    essai: function(offre){ return essaiDe(offre); },
    essaiConnu: function(offre){ var s = statuts[offre]; return s === 1 || s === 2 || s === 3; },
    prix: function(offre){
      var pq = paquets[offre], p = pq && pq.product;
      if (!p || typeof p.price !== 'number') return null;
      return {prix: p.price, texte: p.priceString || '', parSemaine: p.pricePerWeekString || '', devise: p.currencyCode || '', intro: introDe(p)};
    },
    sortieDispo: function(){
      var pq = paquets.bienvenue, p = pq && pq.product, i = introDe(p);
      return !!(i && typeof p.price === 'number' && i.prix < p.price && statuts.bienvenue === 2);
    },
    prixConnus: prixConnus,
    prixEtat: prixEtat,
    suivrePrix: function(fn){ if (typeof fn === 'function') suiveursPrix.push(fn); },
    rechargerPrix: rechargerPrix,
    lierCompte: lierCompte,
    delierCompte: delierCompte
  };
  /* L'app est peut-être déjà ouverte (ce fichier se charge après elle) : la garde démarre dès que le crochet existe. */
  try { if (typeof window.obGardeDemarrer === 'function') window.obGardeDemarrer(); } catch (e) {}
})();
