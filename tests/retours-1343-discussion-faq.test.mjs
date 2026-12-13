/* Elisa, 13 décembre, 13 h 43, ses captures de la bulle et de l’étape 11 de l’onboarding sur ordinateur :
   « anime avec 3 petits points comme s’il écrivait : appuie sur la bulle si tu as besoin d’aide » ;
   « mettre des réponses toutes faites de la FAQ et si c’est une question que la personne tape faire comme si quand elle a fini :
     animation 3 petits points -> Requête est en train d’écrire » ;
   « au lieu de l’icône, mettre Requête qui s’anime debout avec une bulle avec 3 petits points » ;
   « Pour ne pas rater la réponse — Laisse ton e-mail : même si tu quittes le site, tu recevras la réponse directement dans ta boîte
     mail » (sans « Elisa », comme demandé à 13 h 35) ;
   la petite barre dans la zone d’écriture (entourée en rouge) ;
   « pouvoir continuer sans compte également » (l’appli dans le navigateur) ;
   « ref 1 : on ne voit pas son visage » (l’avis de Sofia B., le lecteur sur sa bouche).
   Vu dans Chromium : la mascotte et sa bulle (bureau, iPhone), la FAQ (« Requête est en train d’écrire… », puis la réponse et
   d’autres questions), une question tapée (les trois points, puis le message de réception), l’avis à 1024, 1280 et 1512 px de large,
   et le parcours sans compte du web avec une connexion simulée (« Continuer sans compte » → paywall → « Commencer » → la page du
   compte avec la raison → connexion → l’achat reprend tout seul). */
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync, existsSync} from 'node:fs';

const lire = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const js = lire('decouvrir/discussion.js'), css = lire('decouvrir/discussion.css'), app = lire('index.html');
const nb = t => String(t).replace(/ /g, ' ');

function faqDuSite(f) {
  const s = lire(f);
  for (const m of s.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    let d; try { d = JSON.parse(m[1]); } catch { continue; }
    for (const it of d['@graph'] || [d]) if (it['@type'] === 'FAQPage') return it.mainEntity.map(q => q.acceptedAnswer.text);
  }
  return [];
}
function faqDeLaBulle(en) {
  const ctx = vm.createContext({});
  const i = js.indexOf('  var FAQ = EN ? ['), j = js.indexOf('  ];\n', i);
  vm.runInContext(`var EN = ${en};` + js.slice(i, j + 5) + ';this.FAQ = FAQ;', ctx);
  return JSON.parse(JSON.stringify(ctx.FAQ));
}

test('les réponses toutes faites sont celles de la FAQ du site, mot pour mot, en français et en anglais', () => {
  for (const [en, page] of [[false, 'decouvrir/index.html'], [true, 'decouvrir/en/index.html']]) {
    const site = faqDuSite(page), bulle = faqDeLaBulle(en);
    assert.equal(bulle.length, 11, 'les onze questions de la FAQ');
    assert.equal(site.length, 11);
    for (const f of bulle) assert.ok(site.includes(nb(f.a)), `${en ? 'en' : 'fr'} : « ${f.q} » a la réponse de la FAQ`);
    assert.equal(new Set(bulle.map(f => f.a)).size, 11, 'chaque réponse une fois');
  }
  const fr = faqDeLaBulle(false);
  assert.deepEqual(fr.slice(0, 4).map(f => nb(f.q)), ['Faut-il savoir programmer pour commencer ?', 'Combien de temps par jour ?', 'Faut-il installer quelque chose ?', 'Ça marche sur téléphone ?'], 'les quatre premiers boutons');
  for (const f of fr) assert.ok(!/ [?!:;]/.test(f.q + f.a), `espaces insécables : ${f.q}`);
  assert.ok(js.includes("if (!items.length && !tapees && !S.ecrit) fil.appendChild(idees(restantes.slice(0, 4)));"), 'quatre questions pour commencer');
  assert.ok(js.includes("fil.appendChild(el('p', 'rqd-autres', T.autres));") && js.includes('fil.appendChild(idees(restantes.slice(0, 3)));'), 'd’autres questions après chaque réponse');
  assert.ok(!/appel\('discussion_envoyer'[^)]*FAQ/.test(js) && js.includes('garder(FAQ_VUES, JSON.stringify(S.faq), true);'), 'la FAQ ne part pas chez Elisa : elle reste le temps de la visite');
});

test('« Requête est en train d’écrire… » : avant une réponse de la FAQ, et après une question tapée', () => {
  assert.ok(js.includes("ecrit: 'Requête est en train d’écrire…'") && js.includes("ecrit: 'Requête is typing…'"));
  assert.ok(js.includes("var POINTS = '<span class=\"rqd-points\" aria-hidden=\"true\"><i></i><i></i><i></i></span>';"));
  assert.ok(js.includes('if (S.ecrit) fil.appendChild(enTrainDEcrire());'));
  /* FAQ : 0,9 s, plus selon la longueur, 2,2 s au plus */
  const i = js.indexOf('  function delai(t) {'), ctx = vm.createContext({});
  vm.runInContext(js.slice(i, js.indexOf('\n', i)), ctx);
  assert.equal(ctx.delai(''), 900);
  assert.equal(ctx.delai('x'.repeat(100)), 1500);
  assert.equal(ctx.delai('x'.repeat(2000)), 2200);
  assert.ok(js.includes('}, delai(FAQ[i].a));'));
  /* Question tapée : les points, puis le message de réception (la vraie réponse vient d’Elisa, plus tard) */
  assert.ok(js.includes('        attendre();'));   // 15 h 03 : les points jusqu’à 1 min 30 (retours-1503-attente-noms-connexion)
  assert.ok(js.includes("if (!repondu && !S.ecrit) items.push({de: 'recu', t: tder + 1});"));
  assert.ok(css.includes('@keyframes rqd-point{0%,60%,100%{opacity:.35;transform:translateY(0)}30%{opacity:1;transform:translateY(-4px)}}'));
});

test('la mascotte entière, animée, avec sa bulle aux trois points ; « Appuie sur la bulle si tu as besoin d’aide »', () => {
  for (const f of ['decouvrir/discussion-presente.webp', 'decouvrir/discussion-presente-fixe.webp']) assert.ok(existsSync(new URL('../' + f, import.meta.url)), f);
  assert.ok(css.includes('.rqd-chat{display:block;width:100%;height:100%;background:url(discussion-presente-fixe.webp) 50% 100%/contain no-repeat}'));
  assert.ok(css.includes('.rqd.rqd-anime .rqd-chat{background-image:url(discussion-presente.webp)}'), 'animée à l’arrivée et au survol');
  assert.ok(js.includes('animer(10080);') && js.includes("Q('.rqd-lanceur').addEventListener('mouseenter', function () { if (!S.ouvert) animer(5040); });"));
  assert.ok(js.includes("'<button type=\"button\" class=\"rqd-dire\" tabindex=\"-1\" aria-hidden=\"true\">' + POINTS + '<span class=\"rqd-dire-t\"></span></button>'"), 'la bulle et ses trois points');
  /* 14 h 53 : après les points, « Tu as besoin d’aide ? », qui reste (retours-1453-discussion-reponse) */
  assert.ok(js.includes("coucou: 'Tu as besoin d’aide\u00a0?'") && js.includes("coucou: 'Need help?'"));
  assert.ok(js.includes("else if (lireGarde(VU, true) !== '1') setTimeout(function () { if (!S.ouvert) parler(T.coucou, true); }, 3000);"), 'tant que la discussion n’a pas été ouverte');
  assert.ok(js.includes("dire.addEventListener('click', ouvrir);"), 'toucher la bulle ouvre la discussion');
  assert.ok(css.includes('@media (prefers-reduced-motion:reduce)') && css.includes('.rqd.rqd-anime .rqd-chat{background-image:url(discussion-presente-fixe.webp)}') && css.includes('.rqd-points i{animation:none;opacity:.6}'), 'mouvement réduit : immobile');
  assert.ok(!/rqd-coucou/.test(js + css), 'l’ancien petit mot est parti');
});

test('l’e-mail : « même si tu quittes le site, tu recevras la réponse directement dans ta boîte mail » ; la zone d’écriture sans barre', () => {
  assert.ok(js.includes("mailTexte: 'Laisse ton e-mail : même si tu quittes le site, tu recevras la réponse directement dans ta boîte mail.'"));
  assert.ok(js.includes("mailTexte: 'Leave your email: even if you leave the site, you’ll get the reply straight to your inbox.'"));
  assert.ok(js.includes("zone.style.overflowY = h > 132 ? 'auto' : 'hidden';"), 'la barre seulement quand le texte dépasse');
  assert.ok(css.includes('resize:none;outline:none;overflow-y:hidden;scrollbar-width:thin}'));
});

test('l’avis de Sofia B. : sur une carte large, la photo descend sur le visage', () => {
  const ov = lire('onboarding-vitrine.css');
  assert.ok(ov.includes('@container (min-width:420px){html #onboarding.ob-vitrine .ob-tv-img{object-position:50% 50%}}'));
  assert.ok(ov.includes('html #onboarding.ob-vitrine .ob-tv-ph{position:relative;flex:1 1 auto;min-height:230px;max-height:470px;overflow:hidden;container-type:inline-size;'), 'la carte est le conteneur');
  assert.ok(ov.includes('object-fit:cover;object-position:50% 24%;'), 'sur un téléphone, rien ne change');
});

test('le web : continuer sans compte ; le compte au moment de payer, puis l’achat reprend tout seul', () => {
  /* 16 h 31 (« compte obligatoire ») : la page de connexion revient devant l’appli dans le navigateur (retours-1631) */
  assert.ok(app.includes("function obCompteBloque(){return obCompteWeb()&&!!state.onboarded&&!obApercu&&state.accountMode!=='connected';}"));
  assert.ok(app.includes("function obWebSansCompte(){return typeof appWeb==='function'&&appWeb()&&obAchatPret()&&obAuthReady()&&!(window.REQUETE_AUTH&&typeof window.REQUETE_AUTH.connecte==='function'&&window.REQUETE_AUTH.connecte());}"));
  assert.ok(app.includes("  if(obPrixEtat()!=='oui')return;   // pas d’achat sans les prix de la boutique sous les yeux\n  if(typeof obWebSansCompte==='function'&&obWebSansCompte()){obCompteDemander('achat');return;}"));
  assert.ok(app.includes("if(typeof obWebSansCompte==='function'&&obWebSansCompte()){obCompteDemander('restaurer');return;}"));
  assert.ok(app.includes("    if(obAchatApresCompte)obAchatReprendre();   // 13 décembre, 13 h 43 : connecté pour payer, l’achat reprend"));
  assert.ok(app.includes("Pour t’abonner, connecte-toi&nbsp;: ton abonnement te suivra aussi sur ton téléphone."));
  assert.ok(app.includes('>Revenir aux offres</button>'));
  /* 15 h 37 : plus de phrase sous « Continuer sans compte » sur le web (retours-1537) */
  assert.ok(!app.includes("'Ta progression reste sur cet appareil. Le compte te sera demandé seulement pour t’abonner.'"));
  const en = lire('langue-en.js');
  for (const k of ['Revenir aux offres', 'Pour t’abonner, connecte-toi : ton abonnement te suivra aussi sur ton téléphone.', 'Connecte-toi avec le compte de ton abonnement pour le retrouver ici.']) {
    assert.ok(en.includes(`    "${k}": "`), k);
  }
  /* Reprendre l’achat : quand le paywall est là et les prix du compte arrivés */
  const i = app.indexOf('function obAchatReprendre(){'), j = app.indexOf('\n}\n', i);
  const appels = [];
  const ctx = vm.createContext({setTimeout: f => f(), OB_SLIDES: ['account', 'paywall'], obStep: 1, obPwBusy: false, obAchatApresCompte: true, obCompteRaison: 'achat',
    obPrixEtat: () => 'oui', obPaywallAcheter: () => appels.push('achat')});
  vm.runInContext(app.slice(i, j + 3).replace('function obAchatReprendre', 'this.reprendre=function'), ctx);
  ctx.reprendre();
  assert.deepEqual(appels, ['achat']);
  assert.equal(ctx.obAchatApresCompte, false, 'une seule fois');
});

/* achat-web.js avec un RevenueCat simulé : sans compte, les prix sous un identifiant anonyme ; jamais d’achat sans compte */
async function monter({connecte = false} = {}) {
  const code = lire('achat-web.js').replace(/var RC_CLE_WEB = '[^']*';/, "var RC_CLE_WEB = 'rcb_test';");
  const store = new Map(), vu = {configure: [], changeUser: [], achats: 0};
  let co = connecte;
  let actif = false;
  const ci = () => ({entitlements: {active: actif ? {premium: {isActive: true, productIdentifier: 'fr.requete.web.annuel', periodType: 'trial', expirationDate: new Date(Date.now() + 864e5), willRenew: true}} : {}, all: {}}, managementURL: null});
  const prod = (id, m, t) => ({identifier: id, price: {amountMicros: m, currency: 'EUR', formattedPrice: '44,99 €'}, defaultSubscriptionOption: {base: {}}, freeTrialPhase: t ? {period: {number: 1, unit: 'week'}, cycleCount: 1} : null});
  const inst = {getCustomerInfo: async () => ci(), changeUser: async id => { vu.changeUser.push(id); return ci(); },
    getOfferings: async () => ({current: {availablePackages: [{packageType: '$rc_annual', webBillingProduct: prod('fr.requete.web.annuel', 44990000, true)}, {packageType: '$rc_weekly', webBillingProduct: prod('fr.requete.web.hebdo', 5990000, false)}]}}),
    purchase: async () => { vu.achats++; actif = true; return {customerInfo: ci()}; }};
  const ctx = {__rqWeb: true, setTimeout, clearTimeout, Promise, JSON, Date, Math, String, Number, Array, Uint8Array, crypto: globalThis.crypto,
    Purchases: {ErrorCode: {UserCancelledError: 1}, Purchases: {configure: o => { vu.configure.push(o); return inst; }}},
    REQUETE_AUTH: {web: true, connecte: () => co, utilisateur: () => (co ? {id: '11111111-2222-4333-8444-555555555555', email: 'e@exemple.fr'} : null)},
    localStorage: {getItem: k => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v))},
    document: {addEventListener() {}, createElement: () => ({}), head: {appendChild() {}}, visibilityState: 'visible'}, addEventListener() {}};
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(code, ctx);
  await new Promise(ok => setTimeout(ok, 20));
  return {A: ctx.REQUETE_ACHAT, vu, store, connecter: () => { co = true; }};
}

test('achat-web.js : sans compte, les prix sous un identifiant anonyme gardé ; l’achat exige le compte', async () => {
  const m = await monter();
  assert.equal(m.vu.configure.length, 0, 'rien au démarrage');
  assert.equal(m.A.prixEtat(), 'attente', 'la première demande charge les prix');
  await new Promise(ok => setTimeout(ok, 30));
  assert.equal(m.A.prixEtat(), 'oui');
  const anon = m.vu.configure[0].appUserId;
  assert.match(anon, /^\$RCAnonymousID:[0-9a-f]{32}$/);
  assert.equal(m.store.get('requete-rc-anonyme'), anon, 'gardé pour la visite suivante');
  assert.deepEqual(JSON.parse(JSON.stringify(m.A.essai('an'))), {n: 1, unite: 'semaine'});
  await assert.rejects(m.A.acheter('an'), e => e.code === 'COMPTE', 'pas d’achat sans compte');
  assert.equal(m.vu.achats, 0);
  m.connecter();
  await m.A.lierCompte('11111111-2222-4333-8444-555555555555');
  assert.deepEqual(m.vu.changeUser, ['11111111-2222-4333-8444-555555555555'], 'connecté : le compte remplace l’anonyme');
  assert.equal(await m.A.acheter('an'), true, 'l’achat passe sous le compte');
  assert.equal(m.A.etat(), 'oui');
  assert.equal(m.vu.achats, 1);
});
