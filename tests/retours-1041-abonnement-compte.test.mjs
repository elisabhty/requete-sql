/* 29 novembre, 10 h 41 (Elisa, après l'audit « Best-in-Class iOS App » : « Corrige le 3 et la bannière du site »).
   - Point 3 : sous « Gérer mon abonnement », Mon compte dit l'offre en cours et sa prochaine date (le livre : montrer l'état de
     l'abonnement, sa date de renouvellement et l'offre). achat.js lit l'abonnement actif de RevenueCat (REQUETE_ACHAT.abonnement)
     et prévient quand il change (suivreAbonnement) ; index.html l'écrit (abonnementResume), en français et en anglais.
   - Point 10 : la bannière App Store de Safari (balise apple-itunes-app) sur les pages du site, en français et en anglais. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const lire = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const ACHAT = lire('achat.js'), app = lire('index.html'), MOTEUR = lire('langues.js'), EN = lire('langue-en.js');

/* ---------- achat.js, avec un faux RevenueCat ---------- */
function monde(reponses, {android = false} = {}) {
  const store = {}, win = {};
  let n = 0;
  const lu = () => { const r = reponses[Math.min(n, reponses.length - 1)]; n++; return Promise.resolve(r); };
  const plugin = {
    configure: () => Promise.resolve(),
    getCustomerInfo: lu,
    getOfferings: () => Promise.resolve({current: {availablePackages: []}}),
    restorePurchases: lu,
  };
  win.Capacitor = {isNativePlatform: () => true, getPlatform: () => (android ? 'android' : 'ios'), Plugins: {Purchases: plugin}};
  vm.runInNewContext(ACHAT, {
    window: win,
    localStorage: {getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }},
    document: {visibilityState: 'visible', addEventListener() {}},
    Promise, Error, Object, Number, String, Date, JSON, isFinite, setTimeout: (f, ms) => setTimeout(f, Math.min(ms, 5)), clearTimeout,
  });
  return win.REQUETE_ACHAT;
}
const attendre = () => new Promise(r => setTimeout(r, 20));
const FIN = Date.UTC(2026, 11, 2, 9, 0, 0);
const client = (premium, quand = new Date().toISOString()) => ({customerInfo: {entitlements: {active: premium ? {premium} : {}}, requestDate: quand}});
const droit = (o = {}) => ({identifier: 'premium', isActive: true, productIdentifier: 'fr.requete.app.annuel', periodType: 'TRIAL',
  willRenew: true, expirationDate: new Date(FIN).toISOString(), expirationDateMillis: FIN, billingIssueDetectedAt: null, ...o});

test('achat.js : l’abonnement actif, tel que RevenueCat le donne (offre, essai, fin, renouvellement, problème de paiement)', async () => {
  const A = monde([client(droit())]);
  await attendre();
  assert.deepEqual(A.abonnement(), {offre: 'an', essai: true, fin: FIN, renouvele: true, probleme: false});
  const copie = A.abonnement(); copie.offre = 'x';
  assert.equal(A.abonnement().offre, 'an', 'une copie : la page ne peut pas le modifier');

  const hebdo = monde([client(droit({productIdentifier: 'fr.requete.app.hebdo:hebdo', periodType: 'NORMAL', willRenew: false,
    expirationDateMillis: null, billingIssueDetectedAt: '2026-11-28T10:00:00Z'}))], {android: true});
  await attendre();
  assert.deepEqual(hebdo.abonnement(), {offre: 'semaine', essai: false, fin: FIN, renouvele: false, probleme: true},
    'Google Play : le forfait de base après les deux-points ; la date lue dans expirationDate quand les millisecondes manquent');

  const bienvenue = monde([client(droit({productIdentifier: 'fr.requete.app.annuel.bienvenue', periodType: 'INTRO'}))]);
  await attendre();
  assert.equal(bienvenue.abonnement().offre, 'bienvenue');
  const inconnu = monde([client(droit({productIdentifier: 'rc_test_annuel'}))]);
  await attendre();
  assert.equal(inconnu.abonnement().offre, '');
  const rien = monde([client(null)]);
  await attendre();
  assert.equal(rien.abonnement(), null, 'pas abonné : rien');
});

test('achat.js : suivreAbonnement prévient à chaque changement, une seule fois, y compris quand l’abonnement s’arrête', async () => {
  const plusTard = new Date(Date.now() + 60000).toISOString();
  const A = monde([client(droit()), client(droit()), client(droit({willRenew: false})), client(null, plusTard)]);
  const vus = [];
  A.suivreAbonnement(a => vus.push(a));
  await attendre();
  assert.deepEqual(vus.map(a => a && a.renouvele), [true]);
  await A.verifier(); await attendre();
  assert.equal(vus.length, 1, 'la même réponse : personne n’est prévenu deux fois');
  await A.verifier(); await attendre();
  assert.deepEqual(vus.map(a => a && a.renouvele), [true, false], 'résilié dans les réglages d’Apple : toujours actif, mais plus renouvelé');
  assert.equal(A.etat(), 'oui');
  await A.verifier(); await attendre();
  assert.equal(vus.at(-1), null, 'une réponse plus récente du serveur dit « fini »');
  assert.equal(A.abonnement(), null);
});

test('achat.js : documenté dans l’en-tête', () => {
  assert.ok(ACHAT.includes('29 novembre, 10 h 41') && ACHAT.includes('abonnement() → {offre, essai, fin, renouvele, probleme} ou null'));
  assert.ok(ACHAT.includes('suivreAbonnement(fn)'));
});

/* ---------- index.html : la ligne de Mon compte ---------- */
function fonction(nom) {
  const i = app.indexOf(`function ${nom}(`);
  assert.ok(i >= 0, nom);
  let k = app.indexOf('{', i), prof = 0;
  for (; k < app.length; k++) { if (app[k] === '{') prof++; else if (app[k] === '}' && --prof === 0) break; }
  return app.slice(i, k + 1);
}
const MAINTENANT = new Date(2026, 10, 29, 10, 41).getTime();
class Horloge extends Date { constructor(...a) { if (a.length) super(...a); else super(MAINTENANT); } static now() { return MAINTENANT; } }
function resume(abo, L = null) {
  const ctx = {window: {REQUETE_ACHAT: {abonnement: () => abo}}, Date: Horloge, isNaN, Object, String};
  ctx.obLangue = () => L;
  ctx.obLoc = () => (L && L.locale) || 'fr-FR';
  vm.runInNewContext([fonction('obPh'), fonction('abonnementDate'), fonction('abonnementResume')].join('\n'), ctx);
  return ctx.abonnementResume();
}
const jour = (m, j, a = 2026) => new Date(a, m, j, 12).getTime();

test('Mon compte, en français : l’offre et sa prochaine date, l’année seulement si ce n’est pas celle d’aujourd’hui ; la date ne se coupe jamais', () => {
  assert.equal(resume({offre: 'an', essai: true, fin: jour(11, 2), renouvele: true, probleme: false}), 'Annuel · essai gratuit jusqu’au 2\u00a0décembre');
  assert.equal(resume({offre: 'bienvenue', essai: false, fin: jour(10, 28, 2027), renouvele: true, probleme: false}), 'Annuel · renouvellement le 28\u00a0novembre\u00a02027');
  assert.equal(resume({offre: 'semaine', essai: false, fin: jour(11, 6), renouvele: false, probleme: false}), 'Hebdomadaire · prend fin le 6\u00a0décembre');
  assert.equal(resume({offre: 'an', essai: true, fin: jour(11, 1), renouvele: false, probleme: false}), 'Essai gratuit · prend fin le 1er\u00a0décembre');
  assert.equal(resume({offre: 'an', essai: false, fin: jour(11, 1), renouvele: true, probleme: true}), 'Annuel · paiement à mettre à jour');
  assert.equal(resume({offre: '', essai: false, fin: jour(11, 6), renouvele: true, probleme: false}), 'Premium · renouvellement le 6\u00a0décembre');
  assert.equal(resume({offre: 'an', essai: false, fin: null, renouvele: true, probleme: false}), 'Annuel');
  assert.equal(resume(null), '', 'sans réponse de RevenueCat : la ligne garde son texte d’avant');
});

/* langues.js et langue-en.js dans une fausse page, l'anglais choisi (comme tests/retours-1230-langues.test.mjs) */
function anglais() {
  const ecrits = [], local = {'requete-langue': 'en'}, win = {};
  const ctx = {window: win, navigator: {language: 'en-US'}, Intl: {DateTimeFormat: () => ({resolvedOptions: () => ({timeZone: 'America/New_York'})})},
    localStorage: {getItem: k => (k in local ? local[k] : null), setItem: (k, v) => { local[k] = String(v); }, removeItem: k => { delete local[k]; }},
    document: {write: h => ecrits.push(h), documentElement: {}, title: '', addEventListener() {}}, Map, WeakMap, JSON, Object, Array, String, RegExp, Math};
  vm.runInNewContext(MOTEUR, ctx);
  assert.ok(ecrits.length, 'le fichier anglais est demandé');
  vm.runInNewContext(EN, ctx);
  return win.REQUETE_LANGUE;
}

test('Mon compte, en anglais : les mêmes phrases, les dates à l’américaine', () => {
  const L = anglais();
  assert.equal(L.code, 'en');
  assert.equal(resume({offre: 'an', essai: true, fin: jour(11, 2), renouvele: true, probleme: false}, L), 'Yearly · free trial until December\u00a02');
  assert.equal(resume({offre: 'an', essai: false, fin: jour(10, 28, 2027), renouvele: true, probleme: false}, L), 'Yearly · renews November\u00a028,\u00a02027');
  assert.equal(resume({offre: 'semaine', essai: false, fin: jour(11, 6), renouvele: false, probleme: false}, L), 'Weekly · ends December\u00a06');
  assert.equal(resume({offre: 'an', essai: true, fin: jour(11, 1), renouvele: false, probleme: false}, L), 'Free trial · ends December\u00a01');
  assert.equal(resume({offre: 'an', essai: false, fin: jour(11, 1), renouvele: true, probleme: true}, L), 'Yearly · payment needs updating');
});

test('la ligne « Gérer mon abonnement » : la phrase quand elle est connue, déjà traduite (data-notrad) ; sinon le texte d’avant', () => {
  assert.ok(app.includes("(()=>{const r=abonnementResume();return `<button class=\"account-setting-row\" type=\"button\" onclick=\"abonnementGerer()\">"));
  assert.ok(app.includes("<b>Gérer mon abonnement</b><small${r?obNt():''}>${r?esc(r):'Changer d’offre ou annuler'}</small>"));
  assert.ok(/a\.suivreAbonnement\(\(\)=>\{try\{if\(activeTab==='compte'&&typeof renderCompte==='function'\)renderCompte\(\);\}catch\(e\)\{\}\}\)/.test(app),
    'Mon compte se redessine quand RevenueCat répond');
});

/* ---------- La bannière App Store du site (point 10) ---------- */
test('la bannière App Store : sur les pages du site, en français et en anglais ; pas sur la vidéo, le renvoi, ni dans l’appli', () => {
  const balise = '<meta name="apple-itunes-app" content="app-id=6830361256">';
  for (const p of ['index.html', 'module.html', 'conditions.html', 'confidentialite.html', 'mentions-legales.html'])
    for (const d of ['decouvrir/', 'decouvrir/en/']) assert.equal(lire(d + p).split(balise).length - 1, 1, d + p);
  for (const p of ['decouvrir/video.html', 'decouvrir/connexion.html', 'decouvrir/en/video.html', 'decouvrir/en/connexion.html', 'index.html'])
    assert.ok(!lire(p).includes('apple-itunes-app'), p);
  assert.ok(app.includes("apps.apple.com/app/id6830361256"), 'le même identifiant que la fiche App Store de l’appli');
});
