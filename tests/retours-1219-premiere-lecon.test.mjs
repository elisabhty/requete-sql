/* Elisa, 17 décembre, 12 h 19 : « est-ce qu’on peut ouvrir l’application à tout le monde et mettre le paywall après avoir fini la
   première leçon ? » ; 12 h 20 : « on finit la première leçon, on a bravo, félicitations […] les stickers […] et quand on veut cliquer
   sur la deuxième leçon, on tombe sur le paywall […] quand on clique sur commencer, on tombe sur l’appli […] on peut faire tout ce
   qu’on veut ».
   - La fin de l’onboarding mène dans l’appli, abonnement ou pas.
   - La première leçon est offerte ; toute autre leçon, sans abonnement, ouvre le paywall, avec « Retour ».
   - Abonnement pris ou retrouvé : le paywall se referme et la leçon touchée s’ouvre.
   - Les rappels de séance jusqu’à la première leçon finie, puis les relances. */
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';

const lire = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const app = lire('index.html'), en = lire('langue-en.js');
const cut = (a, b) => { const i = app.lastIndexOf(a); assert.ok(i >= 0, a); const j = app.indexOf(b, i + a.length); assert.ok(j > i, b); return app.slice(i, j); };

function appli({etat = 'non', onboarded = true, apercu = false, branche = true, natif = true, web = false, essaiAndroid = false, garde = null, invitation = null, faite = false} = {}) {
  const appels = [], timers = [], cls = new Set(), R = {etat, verifs: 0};
  const A = {acheter() {}, actif: () => R.etat === 'oui', etat: () => R.etat, verifier: () => { R.verifs++; return Promise.resolve(R.etat); }};
  const win = {...(branche ? {REQUETE_ACHAT: A} : {}), ...(natif ? {Capacitor: {isNativePlatform: () => true}} : {})};
  const ctx = vm.createContext({appels, state: {onboarded, lessons: faite ? {0: {done: true}} : {}}, obApercu: apercu, window: win, navigator: {userAgent: essaiAndroid ? 'x RequeteEssaiAndroid' : 'x'},
    appWeb: () => web, appAndroid: () => essaiAndroid, localStorage: {getItem: k => (k === 'requete-premium' ? garde : null)}, Promise,
    allLessons: [{id: 0}, {id: 2}, {id: 13}], buzz() {}, openLesson: id => appels.push(['leçon', id]), jeuInvitation: () => invitation, jeuFromUrl: () => appels.push('salle'),
    document: {getElementById: id => (id === 'onboarding' ? {classList: {contains: c => cls.has(c)}} : null)},
    setTimeout: (f, d) => { timers.push({f, d}); return timers.length; }, clearTimeout() {}, ouvrir: () => cls.add('on'), fermer: () => cls.delete('on')});
  vm.runInContext('let obPwSortie=false,obPwBusy=false;' + cut('function obAchatPret(){', '\n') + '\n' + cut('function obAppIphone(){', '\n') + '\n' + cut('function obEssaiAndroid(){', '\n') + '\n'
    + cut('let obGarde=false,obGardePrete=false', '/* Au démarrage de l’appli (lancee)')
    + ';function startOnboarding(k,l=null){appels.push(k);obGarde=k==="paywall"&&!!state.onboarded;obLeconVoulue=obGarde?l:null;ouvrir();}'
    + 'function closeOnboardingAuth(){appels.push("ferme");fermer();obGarde=false;obLeconVoulue=null;}', ctx);
  return {ctx, appels, timers, R};
}

test('la fin de l’onboarding mène dans l’appli, sans paywall', () => {
  const ctx = vm.createContext({draft: {finVoulue: 'home'}, vers: [], finishOnboard: a => ctx.vers.push(a), obGoto: p => ctx.vers.push('page ' + p)});
  vm.runInContext(cut('function obApresCompte(){', '\n') + ';obApresCompte()', ctx);
  assert.deepEqual([...ctx.vers], ['home']);
});

/* 13 h 20 : la version publiée à 12 h 50 reprenait encore sur le paywall pour qui s’y était arrêté avant (à la réouverture de l’appli) */
test('arrêté sur l’ancien paywall de l’onboarding : on reprend sur « Ton parcours est prêt », pas sur le paywall', () => {
  const lire = slide => {
    const ctx = vm.createContext({Date, OB_SLIDES: ['bonjour', 'name', 'pseudo', 'ready', 'account', 'paywall'], OB_WIDGET_SLIDES: [], OB_REPRISE: 'k', localStorage: {getItem: () => JSON.stringify({v: 1, at: Date.now() - 864e5, slide, draft: {name: 'Léa', finVoulue: 'home'}})}});
    return vm.runInContext(cut('function obRepriseLire(){', '\n}\n') + '\n};obRepriseLire()', ctx);
  };
  assert.equal(lire('paywall').slide, 'ready'); assert.equal(lire('paywall').draft.name, 'Léa', 'ses réponses restent');
  assert.equal(lire('name').slide, 'name'); assert.equal(lire('account').slide, 'account');
});

test('sans abonnement : la première leçon est ouverte, les autres sont payantes', () => {
  for (const [nom, o, payante] of [['pas abonnée', {}, true], ['sans réponse de RevenueCat (première ouverture hors ligne)', {etat: 'inconnu'}, true], ['abonnée', {etat: 'oui'}, false],
    ['aperçu de l’onboarding', {apercu: true}, false], ['le web, pas abonnée', {web: true, natif: false}, true], ['le web, abonnée', {web: true, natif: false, etat: 'oui'}, false],
    ['le web, paiement pas chargé', {web: true, natif: false, branche: false}, true], ['mise au point, tests', {natif: false, branche: false}, false], ['l’appli d’essai Android', {branche: false, essaiAndroid: true}, false],
    /* 14 novembre, 12 h 03 : le module d’achat en panne n’ouvre rien ; une abonnée connue n’est pas bloquée */
    ['module d’achat en panne', {branche: false}, true], ['module en panne, abonnée connue', {branche: false, garde: '1'}, false]]) {
    const {ctx} = appli(o);
    assert.equal(ctx.obLeconPayante(0), false, nom + ' : la première');
    assert.equal(ctx.obLeconPayante(2), payante, nom); assert.equal(ctx.obLeconPayante(13), payante, nom);
  }
});

test('openLesson : le verrou du parcours d’abord, puis le paywall ; la reprise au lancement ne l’ouvre pas', () => {
  const o = cut('function openLesson(id, restoreStep){', 'stkLeaveLesson();');
  const v = o.indexOf('if(!leconOuverte(id))'), p = o.indexOf("if(typeof obLeconPayante==='function'&&obLeconPayante(id)){if(!restoringNav)obLeconPaywall(id);return;}");
  assert.ok(v > 0 && p > v && p < o.indexOf("stat('lecon_debut'"), 'ni statistique, ni écran de leçon');
  const ctx = vm.createContext({appels: [], allLessons: [{id: 0}, {id: 2}], MODULES: [], STK_MODULE_IDS: [], lqPathCurrent: null, restoringNav: false, leconOuverte: () => true, obLeconPayante: id => id !== 0, obLeconPaywall: id => ctx.appels.push(['paywall', id]), stat: k => ctx.appels.push(k)});
  vm.runInContext(o + '}', ctx);
  ctx.openLesson(2); assert.deepEqual(JSON.parse(JSON.stringify(ctx.appels)), [['paywall', 2]]);
  ctx.restoringNav = true; ctx.openLesson(2); assert.equal(ctx.appels.length, 1);
  ctx.restoringNav = false; ctx.openLesson(0); assert.equal(ctx.appels.at(-1), 'lecon_debut');
});

test('abonnement pris ou retrouvé : le paywall se referme et la leçon touchée s’ouvre ; une invitation passe avant', async () => {
  const m = appli(); m.ctx.obLeconPaywall(2);
  assert.deepEqual(m.appels, ['paywall']); assert.equal(m.R.verifs, 1, 'l’abonnement est relu');
  m.ctx.obLeconPaywall(13); assert.deepEqual(m.appels, ['paywall'], 'déjà ouvert : pas une deuxième fois');
  assert.equal(m.ctx.obGardeVoir(), true, 'pas abonnée : il reste');
  m.R.etat = 'oui'; assert.equal(m.ctx.obGardeVoir(), false);
  m.timers.filter(t => t.d === 350).forEach(t => t.f());
  assert.deepEqual(m.appels, ['paywall', 'ferme', ['leçon', 2]]);
  const i = appli({invitation: {code: 'ABC234'}}); i.ctx.obLeconPaywall(2); i.R.etat = 'oui'; i.ctx.obGardeVoir(); i.timers.forEach(t => t.f());
  assert.deepEqual(i.appels, ['paywall', 'ferme', 'salle']);
  /* Ouvert depuis Mon compte : aucune leçon à ouvrir */
  const c = appli(); c.ctx.startOnboarding('paywall'); c.R.etat = 'oui'; c.ctx.obGardeVoir(); c.timers.forEach(t => t.f());
  assert.deepEqual(c.appels, ['paywall', 'ferme']);
});

test('les notifications : les rappels de séance jusqu’à la première leçon finie, puis les relances', () => {
  const essai = (etat, faite, ancien = null) => {
    const ctx = vm.createContext({obGardeEtat: () => etat, obLeconLibreFaite: () => faite, aboAncien: () => ancien, aboFinPrevue: () => null, rappelOn: () => true, state: {onboarded: true}, localStorage: {getItem: () => '2026-12-17'}});
    vm.runInContext(cut('function rappelAbonne(){', '\n}\n') + '\n}\n' + cut('function relanceQui(){', '\n}\n') + '\n}', ctx);
    const q = ctx.relanceQui(); return [ctx.rappelAbonne(), q.relance, q.ancien];
  };
  assert.deepEqual(essai('non', false), [true, false, false], 'nouvel inscrit : sa première leçon');
  assert.deepEqual(essai('non', true), [false, true, false], 'leçon finie, pas abonné : les relances');
  assert.deepEqual(essai('oui', true), [true, false, false], 'abonné : les rappels');
  assert.deepEqual(essai('non', false, {fin: 1, paiement: false}), [false, false, true], 'ancien abonné : ses messages à lui');
});

test('Mon compte : « Débloquer toutes les leçons » sans abonnement, « Gérer mon abonnement » sinon ; en anglais aussi', () => {
  assert.ok(app.includes("function abonnementAProposer(){return abonnementIci()&&obGardeEtat()!=='oui';}"));
  assert.ok(app.includes('onclick="abonnementProposer()"') && app.includes('<b>Débloquer toutes les leçons</b><small>Voir les offres, ou restaurer un achat</small>'));
  for (const k of ['"Débloquer toutes les leçons": "Unlock every lesson"', '"Voir les offres, ou restaurer un achat": "See the plans, or restore a purchase"', '"On prépare ton parcours…": "']) assert.ok(en.includes(k), k);
});

test('les conditions le disent, en français et en anglais', () => {
  assert.ok(lire('decouvrir/conditions.html').includes('La première leçon est accessible sans abonnement.'));
  assert.ok(lire('decouvrir/en/conditions.html').includes('The first lesson is available without a subscription.'));
});
