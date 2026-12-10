// La première leçon offerte (Elisa, 10 décembre, 21 h 56 : « Vas-y pour tous », après les chiffres du paywall : 129 appareils
// l’ont vu, 108 sont repartis sans essai ni achat, et aucun d’eux n’a vu une leçon).
// Sous les offres du paywall, un lien discret : « Essayer la 1re leçon gratuitement ». Il ouvre la première leçon du parcours, et
// elle seule ; en la quittant (retour, autre onglet, autre leçon), le paywall revient par la garde. Le lien reste tant que la leçon
// n’est pas validée. Seulement dans l’app avec l’achat branché, jamais en aperçu. Les jeux, les invitations et les fichiers
// reçus restent derrière le paywall (obGardeBloque ne change pas).
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';

const lire = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const app = lire('index.html'), css = lire('onboarding-vitrine.css');
const stats = lire('supabase/migrations/20261203210440_stat_reponses.sql');
const j = x => JSON.parse(JSON.stringify(x));   // les objets nés dans le contexte vm, comparés par leur contenu
const cut = (a, b) => { const i = app.indexOf(a); assert.ok(i >= 0, a); const j = app.indexOf(b, i + a.length); assert.ok(j > i, b); return app.slice(i, j); };

/* La garde et la leçon offerte, comme dans retours-2106-garde-abonnement (même tranche de index.html) */
function appli({etat = 'non', onboarded = true, apercu = false, branche = true, lecons = {}, offerte, garde = false, ouverte = true} = {}) {
  const appels = [], cls = new Set(['on']), R = {etat};
  const A = {acheter() {}, actif: () => R.etat === 'oui', etat: () => R.etat, suivre() {}, verifier: () => Promise.resolve(R.etat)};
  const state = {onboarded, lessons: lecons, ...(offerte ? {leconOfferte: offerte} : {})};
  const ctx = vm.createContext({natifTexte: x => x, appAndroid: () => false, appels, state, obApercu: apercu, JEU: null,
    window: branche ? {REQUETE_ACHAT: A} : {}, Promise, draft: {offre: 'an'}, allLessons: [{id: 'l0'}, {id: 'l1'}], current: null,
    document: {getElementById: id => (id === 'onboarding' ? {classList: {contains: c => cls.has(c)}} : null)},
    setTimeout: () => 0, clearTimeout() {}, jeuFromUrl() {},
    save: () => appels.push('save'), stat: (t, v, d) => appels.push(['stat', t, d]),
    finishOnboard: a => appels.push(['fin', a]),
    openLesson(id) { appels.push(['lecon', id]); if (ouverte) ctx.current = {id}; }});
  vm.runInContext('let obPwSortie=false,obPwBusy=false;' + cut('function obAchatPret(){', '\n') + '\n' + cut('let obGarde=false,obGardePrete=false', '/* Ce que le compte a rapporté')
    + ';function startOnboarding(k){appels.push(k);obGarde=k==="paywall"&&!!state.onboarded;ouvrir();}'
    + 'function closeOnboardingAuth(){appels.push("ferme");fermer();obGarde=false;obGardeVoir();}'
    + `obGarde=${garde};`, Object.assign(ctx, {ouvrir: () => cls.add('on'), fermer: () => cls.delete('on')}));
  return {ctx, appels, state, cls, R};
}

test('le lien : dans l’app avec l’achat branché, tant que la 1re leçon n’est ni validée ni finie ; jamais en aperçu', () => {
  assert.equal(appli().ctx.pwLeconOfferteDispo(), true);
  assert.equal(appli().ctx.pwLeconOfferteId(), 'l0', 'la première leçon du parcours');
  for (const [nom, o] of [['le site, ou l’app sans le plugin d’achat', {branche: false}], ['aperçu de l’onboarding', {apercu: true}],
    ['la leçon déjà validée', {lecons: {l0: {done: true}}}], ['la leçon offerte déjà finie', {offerte: {id: 'l0', le: 1, fini: 2}}]]) {
    assert.equal(appli(o).ctx.pwLeconOfferteDispo(), false, nom);
  }
  assert.equal(appli({offerte: {id: 'l0', le: 1}}).ctx.pwLeconOfferteDispo(), true, 'prise mais pas finie : on peut y revenir');
});

test('depuis le paywall devant l’appli : la leçon s’ouvre, le paywall se ferme et ne revient pas tant qu’on y est', () => {
  const m = appli({garde: true});
  m.ctx.obPaywallLeconOfferte();
  assert.deepEqual(j(m.appels.slice(0, 3)), [['stat', 'paywall_passe', {o: 'an', par: 'lecon'}], 'save', ['lecon', 'l0']]);
  assert.equal(m.state.leconOfferte.id, 'l0'); assert.equal(typeof m.state.leconOfferte.le, 'number');
  assert.ok(m.appels.includes('ferme') && !m.appels.includes('paywall'), 'refermé, et la garde ne le rouvre pas par-dessus la leçon');
  assert.equal(m.ctx.pwLeconOfferteEnCours(), true);
  assert.equal(m.ctx.obGardeVoir(), false, 'retour au premier plan, réponse de RevenueCat : on reste dans la leçon');
  assert.equal(m.ctx.obGardeBloque(), true, 'les jeux, les invitations et les fichiers reçus restent derrière le paywall');
  /* Quittée : le paywall revient */
  assert.equal(m.ctx.pwLeconOfferteQuitter(), true);
  assert.equal(m.ctx.pwLeconOfferteEnCours(), false); assert.equal(m.appels.at(-1), 'paywall');
  assert.equal(m.ctx.pwLeconOfferteQuitter(), false, 'une seule fois');
});

test('pendant l’onboarding : il se termine (obTerminer ouvre la leçon), sans ouvrir la leçon tout de suite', () => {
  const m = appli({onboarded: false});
  m.ctx.obPaywallLeconOfferte();
  assert.deepEqual(j(m.appels), [['stat', 'paywall_passe', {o: 'an', par: 'lecon'}], 'save', ['fin', 'lecon-offerte']]);
  assert.equal(m.ctx.pwLeconOfferteEnCours(), false);
  assert.ok(cut('function obTerminer(action){', '\nfunction celebrate(').includes("}else if(action==='lecon-offerte'&&typeof pwLeconOfferteOuvrir==='function'){\n    obVersAccueil();pwLeconOfferteOuvrir();"));
});

test('rien sans le lien : déjà finie, achat en cours, ou la leçon qui ne s’ouvre pas', () => {
  const finie = appli({garde: true, offerte: {id: 'l0', le: 1, fini: 2}});
  finie.ctx.obPaywallLeconOfferte(); assert.deepEqual(finie.appels, []);
  const achat = appli({garde: true}); vm.runInContext('obPwBusy=true;', achat.ctx);
  achat.ctx.obPaywallLeconOfferte(); assert.deepEqual(achat.appels, []);
  const rate = appli({garde: true, ouverte: false});
  rate.ctx.obPaywallLeconOfferte();
  assert.equal(rate.ctx.pwLeconOfferteEnCours(), false, 'la leçon ne s’est pas ouverte : pas d’exception à la garde');
  assert.equal(rate.appels.at(-1), 'paywall', 'le paywall revient aussitôt');
});

test('quitter la leçon offerte ramène le paywall : retour, autre onglet, autre leçon ; validée, le lien s’en va', () => {
  const quitter = cut('function leaveLessonScreen(toTab,instant){', '\nfunction exitLessonToTab(');
  assert.ok(quitter.includes("const offerte=typeof pwLeconOfferteEnCours==='function'&&pwLeconOfferteEnCours();"));
  assert.ok(quitter.includes("saveNav({view:'tab',tab});\n    if(offerte&&typeof pwLeconOfferteQuitter==='function')pwLeconOfferteQuitter();"), 'une fois l’accueil revenu');
  assert.ok(cut('function switchTab(name){', '\n  if(name===').includes("if(typeof pwLeconOfferteEnCours==='function'&&pwLeconOfferteEnCours()&&pwLeconOfferteQuitter())return;"));
  assert.ok(cut('function openLesson(id, restoreStep){', '\n  /* 16 novembre').includes("&&String(id)!==String(pwLeconOfferteId())&&pwLeconOfferteQuitter())return;"), 'une autre leçon : le paywall');
  const valider = cut('function markDone(id,review){', '\n}');
  assert.ok(valider.includes("if(!review&&state.leconOfferte&&String(state.leconOfferte.id)===String(id)&&!state.leconOfferte.fini)state.leconOfferte.fini=Date.now();\n  state.lessons[id]=cur; noteActivityDay('lecon'); save();"));
  assert.ok(cut('function obGardeVoir(){', '\n}').includes("if(e!=='non')return false;\n  if(typeof pwLeconOfferteEnCours==='function'&&pwLeconOfferteEnCours())return false;"));
  assert.ok(cut('function obGardeBloque(){', '\n').includes("return !!state.onboarded&&!obApercu&&obGardeEtat()==='non';}"), 'obGardeBloque ne change pas');
});

test('le paywall : le lien sous les offres, discret ; la statistique passe le filtre du serveur', () => {
  const pw = cut('function obPaywallHTML(){', '\nfunction obPaywallPied(');
  assert.ok(pw.includes(`const offerte=typeof pwLeconOfferteDispo==='function'&&pwLeconOfferteDispo()?'<p class="pw-offerte"><button type="button" class="pw-lien pw-offerte-lien" onclick="obPaywallLeconOfferte()">Essayer la 1re leçon gratuitement</button></p>':'';`));
  assert.ok(pw.includes('${offerte}${preuve}'), 'sous les offres, avant la preuve');
  assert.ok(css.includes('html #onboarding.ob-vitrine .pw-offerte{margin:10px 0 0;text-align:center}'));
  assert.ok(css.includes('html #onboarding.ob-vitrine .pw-offerte-lien{text-decoration:underline'));
  assert.ok(/'paywall_passe'/.test(stats), 'paywall_passe est accepté par stat_noter : pas de migration');
});

test('gardée d’un lancement à l’autre : normalizeState la garde (sinon chaque save() l’effaçait)', () => {
  const n = cut('function normalizeState(raw){', '\n}\n');
  assert.ok(n.includes("const loSrc=source.leconOfferte&&typeof source.leconOfferte==='object'&&!Array.isArray(source.leconOfferte)?source.leconOfferte:null;"));
  assert.ok(n.includes(",avis,...(leconOfferte?{leconOfferte}:{})};"));
});
