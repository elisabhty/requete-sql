/* Elisa, 13 décembre, 9 h 40 : « faire une version web de requete (l’app) pour que quand on clique sur commencer on est l’onboarding
   https://requeteapp.com/decouvrir/ ». Son choix pour la fin de l’onboarding sur le web : « Paiement par carte (Stripe) ».
   - L’appli revient dans le navigateur (le 13 novembre, elle en était retirée : retours-0144-site, retours-1400). « Commencer », les
     objectifs du héros et « Commencer le parcours » ouvrent ../?depuis=site : l’onboarding, dans la langue de la page du site. Un
     nouveau visiteur de l’adresse principale voit toujours le site ; qui a un parcours dans ce navigateur revient dans l’appli.
   - Le compte du web (connexion.js) : fenêtre de Google (connexion-retour.html rend le jeton) ou d’Apple, puis Supabase comme sur
     l’iPhone. Éteint tant que Google Cloud et Apple ne sont pas réglés (WEB_GOOGLE, APPLE_WEB).
   - L’abonnement du web (achat-web.js) : RevenueCat Web Billing (Stripe), le même droit « premium » que l’iPhone et Android, sous
     l’identifiant du compte, obligatoire avant de payer. Éteint tant que la clé rcb_ n’est pas collée.
   - Jamais d’entrée gratuite sur le web : sans paiement branché, le paywall propose l’appli du téléphone (App Store, Google Play,
     QR code sur ordinateur) ; la garde de l’abonnement ne laisse entrer qu’avec un abonnement confirmé.
   Vérifié dans Chromium (393 × 852 et 1280 × 800) : l’onboarding s’ouvre depuis le site français et anglais, le paywall du téléphone
   (QR code sur ordinateur seulement), puis, avec Google, Supabase et RevenueCat simulés : la connexion obligatoire, les offres de
   RevenueCat, l’achat, l’appli ouverte, rouverte abonnée, le paywall revenu à la fin de l’abonnement, la page du compte après une
   déconnexion. */
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {webcrypto} from 'node:crypto';

const lire = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const app = lire('index.html');
const cut = (a, b) => { const i = app.indexOf(a); assert.ok(i >= 0, a); const j = app.indexOf(b, i + a.length); assert.ok(j > i, b); return app.slice(i, j); };
const fn = name => { const i = app.indexOf(`function ${name}(`); assert.ok(i >= 0, name); const j = app.indexOf('\n}\n', i); return app.slice(i, j + 3); };
const ligne = name => { const i = app.indexOf(`function ${name}(`); assert.ok(i >= 0, name); return app.slice(i, app.indexOf('\n', i)); };

test('le script de tête : l’appli dans le navigateur (window.__rqWeb), le site pour un nouveau visiteur', () => {
  const tete = cut('<script>(function(){try{var q=location.search', '</script>').slice('<script>'.length);
  const visite = (search, {hote = 'requeteapp.com', pilote = false, local = {}} = {}) => {
    const vers = [], win = {};
    vm.runInContext(tete, vm.createContext({window: win, location: {search, hostname: hote, protocol: 'https:', replace: u => vers.push(u)},
      navigator: {webdriver: pilote}, localStorage: {getItem: k => (k in local ? local[k] : null)}}));
    return {vers, web: !!win.__rqWeb};
  };
  assert.deepEqual(visite('?depuis=site'), {vers: [], web: true}, '« Commencer » sur le site');
  assert.deepEqual(visite(''), {vers: ['decouvrir/'], web: true}, 'un nouveau visiteur : le site');
  assert.deepEqual(visite('', {local: {'requete-sql-v3': '{"onboarded":true}'}}), {vers: [], web: true}, 'un parcours ici');
  assert.deepEqual(visite('?partie=pret02'), {vers: ['decouvrir/?partie=PRET02#mobile'], web: true}, 'une invitation, sans parcours');
  assert.deepEqual(visite('?depuis=site', {hote: 'localhost'}), {vers: [], web: false}, 'la mise au point : l’appli, sans le web');
  assert.deepEqual(visite('?web=1', {hote: 'localhost'}), {vers: [], web: true}, '?web=1 : essayer le web en local');
  assert.deepEqual(visite('?web=1', {pilote: true}), {vers: [], web: true}, 'et dans les tests');
  assert.ok(app.includes("    if(window.__rqWeb)return;\n    navigator.serviceWorker.register("), 'pas de service worker sur le web');
  assert.ok(app.includes('function appWeb(){try{return !!window.__rqWeb;}catch(e){return false;}}'));
});

test('le site : « Commencer » et les objectifs ouvrent l’onboarding ; l’appli prend la langue de la page du site', () => {
  for (const f of ['index.html', 'module.html', 'conditions.html', 'confidentialite.html', 'mentions-legales.html']) {
    const h = lire('decouvrir/' + f), e = lire('decouvrir/en/' + f);
    assert.ok(h.includes('<a class="btn btn-p" href="../?depuis=site">Commencer</a>') && h.includes('<a href="../?depuis=site">Commencer</a>'), f);
    assert.ok(e.includes('href="../../?depuis=site"'), 'en/' + f);
    assert.ok(!/href="\.?\/?#video">Commencer/.test(h), f + ' : plus vers la vidéo');
  }
  const h = lire('decouvrir/index.html');
  assert.equal((h.match(/href="\.\.\/\?depuis=site" data-goal="/g) || []).length, 5, 'les cinq objectifs');
  assert.ok(h.includes("try{localStorage.setItem('rq-vitrine-objectif',a.getAttribute('data-goal'));}catch(err){}"), 'l’objectif arrive choisi (obVitrineGoal)');
  assert.ok(app.includes("try{ const g=localStorage.getItem('rq-vitrine-objectif')||''; return OB_GOALS.some(o=>o[0]===g)?g:''; }"));
  /* langues.js : la langue de la page d’où l’on vient */
  const src = lire('langues.js');
  const langue = (referrer, avant = null, web = true) => {
    const store = new Map(avant ? [['requete-langue', avant]] : []);
    const win = {__rqWeb: web};
    vm.runInNewContext(src, {window: win, navigator: {language: 'fr-FR', languages: ['fr-FR']}, Intl, location: {hostname: 'requeteapp.com', search: '?depuis=site'},
      localStorage: {getItem: k => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, v)},
      document: {referrer, write() {}, documentElement: {}, title: '', addEventListener() {}, currentScript: {getAttribute: () => ''}}, console});
    return win.REQUETE_LANGUE.code;
  };
  assert.equal(langue('https://requeteapp.com/decouvrir/en/'), 'en');
  assert.equal(langue('https://requeteapp.com/decouvrir/', 'en'), 'fr', 'le site français : le français, même après un choix');
  assert.equal(langue(''), 'fr', 'sans page d’origine : le navigateur');
  assert.equal(langue('https://requeteapp.com/decouvrir/en/', null, false), 'fr', 'hors du web, rien ne change');
  /* La FAQ dit le navigateur */
  assert.ok(h.includes('<p>Non. Requête s’ouvre directement dans ton navigateur, sur ordinateur comme sur téléphone.'));
});

test('le paywall du web : jamais de « Continuer » ; sans paiement branché, l’appli du téléphone', () => {
  const ctx = vm.createContext({window: {}, appWeb: () => true, obAppIphone: () => false, obEssaiAndroid: () => false, appAndroid: () => false});
  vm.runInContext([ligne('obAchatPret'), ligne('obPaywallOuvert'), ligne('obPrixEtat')].join('\n'), ctx);
  assert.equal(ctx.obPaywallOuvert(), false);
  assert.equal(ctx.obPrixEtat(), 'telephone');
  ctx.appWeb = () => false;
  assert.equal(ctx.obPaywallOuvert(), true, 'hors du web et de l’app (mise au point) : comme avant');
  assert.equal(ctx.obPrixEtat(), 'oui');
  const html = fn('obPaywallTelephoneHTML');
  assert.ok(html.includes('Continue sur ton téléphone') && html.includes('https://apps.apple.com/app/id6830361256') && html.includes('https://play.google.com/store/apps/details?id=fr.requete.app'));
  assert.ok(html.includes("const qr=obTelephoneMobile()?'':") && app.includes("const OB_QR_APPLI='<svg class=\"pw-qr-svg\""), 'le QR code, sur ordinateur seulement');
  assert.ok(app.includes(":etatPrix==='telephone'?obPaywallTelephoneHTML()") && app.includes("obSetFooter('Télécharger l’appli',obPaywallTelephone,'','',{html:liens},false);"));
});

test('la garde du web : l’appli ne s’ouvre qu’avec un abonnement confirmé ; le compte au moment de payer', () => {
  const garde = (web, achat) => {
    const ctx = vm.createContext({window: {REQUETE_ACHAT: achat}, appWeb: () => web});
    vm.runInContext(ligne('obAchatPret') + '\n' + fn('obGardeEtat'), ctx);
    return ctx.obGardeEtat();
  };
  const achat = e => ({acheter() {}, etat: () => e, actif: () => e === 'oui'});
  assert.equal(garde(true, undefined), 'non', 'le web sans paiement : le paywall');
  assert.equal(garde(true, achat('inconnu')), 'non', 'sans réponse : le paywall');
  assert.equal(garde(true, achat('oui')), 'oui');
  assert.equal(garde(false, undefined), 'oui', 'la mise au point ne change pas');
  assert.equal(garde(false, achat('inconnu')), 'inconnu', 'l’iPhone ne change pas');
  const c2 = vm.createContext({window: {REQUETE_AUTH: {signIn() {}}, REQUETE_ACHAT: {acheter() {}}}, appWeb: () => true, state: {onboarded: true, accountMode: 'guest'}, obApercu: false});
  vm.runInContext([ligne('obAuthReady'), ligne('obAchatPret'), ligne('obCompteWeb'), ligne('obCompteBloque')].join('\n'), c2);
  /* 13 décembre, 13 h 43 : plus de page de connexion devant l’appli ; 16 h 09 (« oui compte obligatoire ») et 16 h 31 : elle revient
     dans le navigateur, une fois l’onboarding fait, sans compte connecté (retours-1631) ; plus de « Continuer sans compte » (retours-1610) */
  assert.equal(c2.obCompteBloque(), true, 'sans compte sur le web, l’onboarding fait : la page de connexion d’abord');
});

test('les phrases du paiement disent la carte sur le web', () => {
  const ctx = vm.createContext({appWeb: () => true, appAndroid: () => false});
  vm.runInContext(fn('natifTexte') + fn('webTexte'), ctx);
  assert.equal(ctx.natifTexte('Paiement Apple'), 'Paiement sécurisé');
  assert.equal(ctx.natifTexte('Les prix sont ceux de l’App Store de ton pays.'), 'Paiement par carte, sécurisé par Stripe.');
  assert.equal(ctx.natifTexte('Renouvellement automatique, sauf annulation 24&nbsp;h avant (réglages Apple). '), 'Renouvellement automatique, annulable à tout moment dans Mon compte. ');
  ctx.appWeb = () => false;
  assert.equal(ctx.natifTexte('Paiement Apple'), 'Paiement Apple', 'l’iPhone ne change pas');
  const en = lire('langue-en.js');
  for (const k of ['Continue sur ton téléphone', 'Paiement sécurisé', 'Paiement par carte, sécurisé par Stripe.', 'Télécharger l’appli']) assert.ok(en.includes(`"${k}":`), k);
});

/* connexion.js dans un navigateur simulé */
function monterWeb({google = false, apple = '', reponses = []} = {}) {
  let code = lire('connexion.js');
  /* 13 décembre, 11 h 05 (Elisa : « là c à toi ») : la connexion Google du web est ouverte (WEB_GOOGLE = true) ; le test règle
     l’interrupteur lui-même, pour essayer aussi le web sans fournisseur. */
  code = code.replace(/var WEB_GOOGLE = (true|false);/, `var WEB_GOOGLE = ${google};`);
  /* 13 décembre, 11 h 40 : Apple est branché sur le web (APPLE_WEB = 'fr.requete.web') ; le test règle l’identifiant lui-même */
  code = code.replace(/var APPLE_WEB = '[^']*';/, `var APPLE_WEB = '${apple}';`);
  const store = new Map(), appels = [], ouvertes = [], ecoutes = {};
  const ctx = {
    __rqWeb: true,
    localStorage: {getItem: k => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k)},
    fetch: (url, o) => { appels.push({url, corps: JSON.parse(o.body)}); const r = reponses.shift() || {status: 200, json: {}}; return Promise.resolve({ok: r.status < 400, status: r.status, json: () => Promise.resolve(r.json)}); },
    crypto: webcrypto, TextEncoder, Uint8Array, Promise, JSON, Math, Date, Number, String, Array, Error, Object, encodeURIComponent, setTimeout, clearTimeout, setInterval, clearInterval,
    screen: {width: 1280, height: 800},
    open: u => {
      // Si le nonce est encore en préparation, la fenêtre s’ouvre immédiatement
      // sur about:blank, puis connexion.js renseigne location.href.
      let naviguer;
      ouvertes.push(new Promise(ok => { naviguer = ok; }));
      if (u !== 'about:blank') naviguer(u);
      return {location: {set href(url) { naviguer(url); }}};
    },
    addEventListener: (t, h) => { ecoutes[t] = h; }, removeEventListener: () => {},
    document: {createElement: () => ({}), head: {appendChild() {}}},
    CustomEvent: class { constructor(t) { this.type = t; } }, dispatchEvent: () => {},
    JEU_SB: 'https://exemple.supabase.co', JEU_SB_KEY: 'sb_publishable_test'
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(code, ctx);
  return {ctx, A: ctx.REQUETE_AUTH, store, appels, ouvertes};
}

test('connexion.js sur le web : éteint tant que Google et Apple ne sont pas réglés ; Google par sa fenêtre, puis Supabase', async () => {
  assert.equal(monterWeb().A, undefined, 'aucun fournisseur : pas de compte sur le web (la page de connexion est sautée)');
  assert.deepEqual([...monterWeb({apple: 'fr.requete.web'}).A.fournisseurs], ['apple']);
  const m = monterWeb({google: true, reponses: [{status: 200, json: {access_token: 'acces', refresh_token: 'renouv', expires_in: 3600, user: {id: 'u-1', email: 'e@exemple.fr', user_metadata: {full_name: 'Elisa B'}}}}]});
  assert.equal(m.A.web, true); assert.deepEqual([...m.A.fournisseurs], ['google']);
  const attente = m.A.signIn('google');
  assert.equal(m.ouvertes.length, 1, 'la fenêtre s’ouvre dans le geste même');
  const u = new URL(await m.ouvertes[0]);
  assert.equal(u.origin + u.pathname, 'https://accounts.google.com/o/oauth2/v2/auth');
  assert.equal(u.searchParams.get('client_id'), '473682844926-k354pnsj3g2i3goj23ifmeetgpe93vf7.apps.googleusercontent.com', 'le client « Web application »');
  assert.equal(u.searchParams.get('redirect_uri'), 'https://requeteapp.com/connexion-retour.html');
  assert.equal(u.searchParams.get('response_type'), 'id_token');
  assert.match(u.searchParams.get('nonce'), /^[0-9a-f]{64}$/, 'Google reçoit l’empreinte du nonce');
  /* connexion-retour.html pose la réponse */
  m.store.set('rq-connexion-retour', JSON.stringify({state: u.searchParams.get('state'), id_token: 'jeton-google'}));
  const r = await attente;
  assert.deepEqual({id: r.id, prenom: r.prenom}, {id: 'u-1', prenom: 'Elisa'});
  assert.equal(m.appels[0].url, 'https://exemple.supabase.co/auth/v1/token?grant_type=id_token');
  assert.equal(m.appels[0].corps.provider, 'google'); assert.equal(m.appels[0].corps.id_token, 'jeton-google');
  assert.match(m.appels[0].corps.nonce, /^[0-9a-f]{32}$/, 'Supabase reçoit le nonce lui-même');
  assert.ok(m.A.connecte() && !m.store.has('rq-connexion-retour'), 'la réponse est effacée une fois lue');
  /* Une autre réponse (un autre onglet) n’est pas prise */
  const m2 = monterWeb({google: true});
  const a2 = m2.A.signIn('google');
  m2.store.set('rq-connexion-retour', JSON.stringify({state: new URL(await m2.ouvertes[0]).searchParams.get('state'), error: 'access_denied'}));
  assert.equal(await a2, null, 'refusée chez Google : comme une feuille refermée');
  /* Une fenêtre bloquée se dit */
  const m3 = monterWeb({google: true}); m3.ctx.open = () => null;
  await assert.rejects(m3.A.signIn('google'), e => e.code === 'fenetre');
  assert.ok(app.includes("obAuthMessage=e&&e.code==='fenetre'?'Ton navigateur a bloqué la fenêtre de connexion."));
});

test('connexion-retour.html : le jeton passe à l’appli (même site), l’adresse est effacée, la fenêtre se ferme', () => {
  const h = lire('connexion-retour.html');
  assert.ok(h.includes("localStorage.setItem('rq-connexion-retour',r)") && h.includes("new BroadcastChannel('rq-connexion-retour')") && h.includes("history.replaceState(null,'',location.pathname)"));
  assert.ok(h.includes('window.close()') && h.includes('<meta name="robots" content="noindex">') && !/<script src=|https?:\/\/(?!requeteapp)/.test(h.replace(/<!--[\s\S]*?-->/g, '')), 'rien venu d’ailleurs');
  assert.ok(lire('scripts/build-www.mjs').includes("const skip = new Set(['perf-probe.js', 'connexion-retour.html']);"), 'pas dans l’app');
});

/* achat-web.js avec un RevenueCat simulé */
async function monterAchat({cle = 'rcb_test', connecte = true, actif = false, essai = true} = {}) {
  let code = lire('achat-web.js');
  /* 13 décembre, 11 h 05 : la vraie clé rcb_ est collée ; le test pose la sienne (ou aucune) */
  code = code.replace(/var RC_CLE_WEB = '[^']*';/, `var RC_CLE_WEB = '${cle}';`);
  const store = new Map(), vu = {achats: [], configure: null};
  let estActif = actif;
  const ci = () => ({entitlements: {active: estActif ? {premium: {isActive: true, productIdentifier: 'fr.requete.web.annuel', periodType: 'trial', expirationDate: new Date(Date.now() + 864e5), willRenew: true}} : {}, all: {}}, managementURL: estActif ? 'https://pay.rev.cat/gerer' : null});
  const prod = (id, m, t) => ({identifier: id, price: {amountMicros: m, currency: 'EUR', formattedPrice: (m / 1e6).toFixed(2).replace('.', ',') + ' €'},
    defaultSubscriptionOption: {base: {pricePerWeek: {amountMicros: 865000, currency: 'EUR', formattedPrice: '0,87 €'}}}, freeTrialPhase: t ? {period: {number: 3, unit: 'day'}, cycleCount: 1} : null});
  const inst = {getCustomerInfo: async () => ci(), changeUser: async () => ci(),
    getOfferings: async () => ({current: {availablePackages: [{packageType: '$rc_annual', webBillingProduct: prod('fr.requete.web.annuel', 44990000, essai)}, {packageType: '$rc_weekly', webBillingProduct: prod('fr.requete.web.hebdo', 5990000, false)}]}}),
    purchase: async o => { vu.achats.push(o); estActif = true; return {customerInfo: ci()}; }};
  const ctx = {__rqWeb: true, setTimeout, clearTimeout, Promise, JSON, Date, Math, String, Number,
    Purchases: {ErrorCode: {UserCancelledError: 1}, Purchases: {configure: o => { vu.configure = o; return inst; }}},
    REQUETE_AUTH: {web: true, connecte: () => connecte, utilisateur: () => (connecte ? {id: '11111111-2222-4333-8444-555555555555', email: 'e@exemple.fr'} : null)},
    localStorage: {getItem: k => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v))},
    document: {addEventListener() {}, createElement: () => ({}), head: {appendChild() {}}, visibilityState: 'visible'}, addEventListener() {}};
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(code, ctx);
  await new Promise(ok => setTimeout(ok, 30));
  return {A: ctx.REQUETE_ACHAT, vu, store};
}

test('achat-web.js : éteint sans clé ; sous l’identifiant du compte, les prix et l’essai de RevenueCat, l’achat, la gestion', async () => {
  assert.equal((await monterAchat({cle: ''})).A, undefined, 'sans clé rcb_ : le paywall propose l’appli du téléphone');
  const m = await monterAchat();
  assert.deepEqual(JSON.parse(JSON.stringify(m.vu.configure)), {apiKey: 'rcb_test', appUserId: '11111111-2222-4333-8444-555555555555'}, 'jamais d’identifiant anonyme');
  assert.equal(m.A.etat(), 'non');
  assert.equal(m.A.prixEtat(), 'oui');
  assert.deepEqual(JSON.parse(JSON.stringify(m.A.prix('an'))), {prix: 44.99, texte: '44,99 €', parSemaine: '0,87 €', devise: 'EUR', intro: null});
  assert.deepEqual(JSON.parse(JSON.stringify(m.A.essai('an'))), {n: 3, unite: 'jour'});
  assert.equal(m.A.essai('semaine'), null);
  assert.equal(m.A.sortieDispo(), false, 'pas d’offre de bienvenue sur le web');
  assert.equal(await m.A.acheter('an'), true);
  assert.equal(m.vu.achats[0].rcPackage.packageType, '$rc_annual');
  assert.equal(m.vu.achats[0].customerEmail, 'e@exemple.fr');
  assert.equal(m.A.etat(), 'oui');
  assert.equal(m.A.gerer(), 'https://pay.rev.cat/gerer');
  assert.equal(JSON.parse(m.store.get('requete-premium-web')).etat, 'oui', 'la réponse gardée pour ce compte');
  const p = await monterAchat({connecte: false});
  assert.equal(p.vu.configure, null, 'sans compte, RevenueCat ne démarre pas');
  assert.equal(p.A.etat(), 'inconnu');
  /* Le moteur de RevenueCat n’entre pas dans l’app */
  assert.ok(lire('scripts/build-www.mjs').includes('const webSeulement = src => /[\\\\/]vendor[\\\\/]revenuecat([\\\\/]|$)/.test(src);'));
  assert.ok(app.includes('<script src="connexion.js?v=8"></script>\n<!-- 13 décembre : l’abonnement par carte, dans le navigateur seulement (ne fait rien dans l’app iPhone ni sur Android) -->\n<script src="achat-web.js?v=6"></script>'));
  assert.ok(lire('vendor/revenuecat/LICENSE').startsWith('MIT License'));
});
