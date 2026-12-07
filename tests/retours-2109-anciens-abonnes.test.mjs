/* 29 novembre, 21 h 09 (Elisa : « T’as pris en compte les gens qui ont arrêté leur abonnement et qui ont annulé leur abonnement dans
   les notifications ? », « Comment transformer ces notifications du coup en notifications pour quelqu’un qui s’est déjà abonné ? »,
   puis « Allez, let’s go, on met ça », « Ok » et « tous les 4 jours »).
   - L’ancien abonné ne reçoit plus les relances de l’inscription inachevée, mais ses 15 messages, un tous les 4 jours, le 1er le
     lendemain de la fin de l’abonnement, pendant 60 jours à partir de la dernière ouverture.
   - Un abonnement résilié qui court encore : rappels de séance et absence coupés à sa fin ; ses messages d’ancien abonné posés d’avance.
   - Un paiement refusé sans résiliation : rien. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const lire = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const ACHAT = lire('achat.js'), app = lire('index.html'), EN = lire('langue-en.js');
const bout = (a, b) => { const i = app.indexOf(a); assert.ok(i >= 0, a); return app.slice(i, app.indexOf(b, i)); };

/* ---------- achat.js, avec un faux RevenueCat (le stockage peut survivre à un redémarrage) ---------- */
function monde(reponses, store = {}) {
  const win = {};
  let n = 0;
  const lu = () => { const r = reponses[Math.min(n, reponses.length - 1)]; n++; return Promise.resolve(r); };
  const plugin = {configure: () => Promise.resolve(), getCustomerInfo: lu, restorePurchases: lu,
    getOfferings: () => Promise.resolve({current: {availablePackages: []}})};
  win.Capacitor = {isNativePlatform: () => true, getPlatform: () => 'ios', Plugins: {Purchases: plugin}};
  vm.runInNewContext(ACHAT, {
    window: win,
    localStorage: {getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; }},
    document: {visibilityState: 'visible', addEventListener() {}},
    Promise, Error, Object, Number, String, Date, JSON, isFinite, setTimeout: (f, ms) => setTimeout(f, Math.min(ms, 5)), clearTimeout,
  });
  return win.REQUETE_ACHAT;
}
const attendre = () => new Promise(r => setTimeout(r, 20));
const FIN = Date.UTC(2026, 11, 2, 9, 0, 0);
const droit = (o = {}) => ({identifier: 'premium', isActive: true, productIdentifier: 'fr.requete.app.annuel', periodType: 'NORMAL',
  willRenew: true, expirationDate: new Date(FIN).toISOString(), expirationDateMillis: FIN, billingIssueDetectedAt: null,
  unsubscribeDetectedAt: null, ...o});
const client = (actif, fini, quand = new Date().toISOString()) =>
  ({customerInfo: {entitlements: {active: actif ? {premium: actif} : {}, all: actif ? {premium: actif} : fini ? {premium: fini} : {}}, requestDate: quand}});

test('achat.js : finPrevue, la fin d’un abonnement résilié qui court encore (gardée pour le hors ligne)', async () => {
  const store = {};
  const A = monde([client(droit({willRenew: false}))], store);
  await attendre();
  assert.equal(A.etat(), 'oui');
  assert.equal(A.finPrevue(), FIN);
  assert.equal(A.ancien(), null, 'encore abonné : pas un ancien abonné');
  const horsLigne = monde([{}], store);   // pas de réponse lisible : ce qu’on sait
  await attendre();
  assert.equal(horsLigne.finPrevue(), FIN, 'la date reste connue sans réseau');
  const reparti = monde([client(droit())], store);
  await attendre();
  assert.equal(reparti.finPrevue(), null, 'renouvellement rétabli : plus de date de fin');
});

test('achat.js : ancien, l’abonnement fini que RevenueCat connaît encore ; le paiement refusé à part', async () => {
  const store = {};
  const A = monde([client(null, droit({isActive: false, willRenew: false, unsubscribeDetectedAt: '2026-11-30T10:00:00Z'}))], store);
  const vus = [];
  A.suivreAncien(x => vus.push(x));
  await attendre();
  assert.equal(A.etat(), 'non');
  assert.deepEqual(A.ancien(), {fin: FIN, paiement: false});
  assert.deepEqual(vus, [{fin: FIN, paiement: false}], 'suivreAncien prévient');
  assert.equal(A.finPrevue(), null);
  const relu = monde([{}], store);
  await attendre();
  assert.deepEqual(relu.ancien(), {fin: FIN, paiement: false}, 'gardé sur l’appareil');

  const carte = monde([client(null, droit({isActive: false, billingIssueDetectedAt: '2026-11-29T09:00:00Z'}))]);
  await attendre();
  assert.deepEqual(carte.ancien(), {fin: FIN, paiement: true}, 'paiement refusé, sans résiliation');
  const lesDeux = monde([client(null, droit({isActive: false, billingIssueDetectedAt: '2026-11-29T09:00:00Z', unsubscribeDetectedAt: '2026-11-29T10:00:00Z'}))]);
  await attendre();
  assert.equal(lesDeux.ancien().paiement, false, 'résilié aussi : parti');

  const jamais = monde([client(null, null)]);
  await attendre();
  assert.equal(jamais.ancien(), null, 'jamais abonné');

  const plusTard = new Date(Date.now() + 60000).toISOString();
  const revenu = monde([client(null, droit({isActive: false})), client(droit(), null, plusTard)]);
  await attendre();
  assert.ok(revenu.ancien());
  await revenu.verifier(); await attendre();
  assert.equal(revenu.ancien(), null, 'abonné de nouveau : plus un ancien abonné');
});

/* ---------- index.html : les messages et leur calendrier ---------- */
const MSG = [
  ['👀 SELECT * FROM excuses', 'On a cherché pourquoi tu es parti·e. 0 résultat.'],
  ['💔 C’est un LEFT JOIN ?', 'Parce qu’on a l’impression que tu nous as laissés tout seuls…'],
  ['🐱 Requête a tout vu', 'Tu étais en si bon chemin pour devenir une légende du SQL…'],
  ['😏 On t’a fait peur ?', 'Promis, les sous-requêtes sont plus effrayantes que nos retrouvailles.'],
  ['💜 On ne juge pas…', 'Mais ta progression en pause, elle, te juge un peu.'],
  ['🫢 C’était juste un date ?', 'Nous, on croyait que c’était du sérieux.'],
  ['🐾 Le chat perd patience', 'Il a appris trois jointures depuis ton départ.'],
  ['🍿 Le suspense est insoutenable', 'Vas-tu revenir finir ton parcours ? Réponse au prochain épisode.'],
  ['🏃 Record de vitesse !', 'Tu es parti·e plus vite qu’une requête optimisée.'],
  ['😏 Tu joues avec nos sentiments ?', 'Tu t’abonnes, tu repars… C’est quoi cette relation ?'],
  ['🚨 Suspicion de procrastination', 'Ton parcours est en pause depuis trop longtemps. Les preuves sont accablantes.'],
  ['🍿 Saison 2 : le retour ?', 'Dans le dernier épisode, tu quittais Requête. Et maintenant ?'],
  ['😭 Tu nous as fait un DELETE ?', 'On espère qu’il y avait un ROLLBACK quelque part.'],
  ['🤨 On doit s’inquiéter ?', 'Tu avais si bien commencé. Depuis, silence radio.'],
  ['💍 Peur de l’engagement ?', 'On ne te demande pas en mariage, juste de revenir réviser.'],
];
const calendrier = () => {
  const c = vm.createContext({});
  vm.runInContext(bout('const ANCIEN_IDS', 'function aboFinPrevue') + bout('function ancienSeances', 'let relanceSig')
    + ';this.M=ANCIEN_MSG;this.S=ancienSeances;this.IDS=ANCIEN_IDS;', c);
  return c;
};
const jour = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

test('les 15 messages validés par Elisa, mot pour mot, dans l’ordre', () => {
  const c = calendrier();
  assert.deepEqual(JSON.parse(JSON.stringify(c.M)), MSG);
  assert.equal(c.IDS.length, 15);
  assert.ok(c.IDS.every(id => id >= 500 && id < 515), 'des numéros à part (300 : relances, 400 : absence)');
  for (const [t, b] of MSG) assert.ok(t.length <= 140 && b.length <= 140);
});

test('un tous les 4 jours, le 1er le lendemain de la fin, les 15 sur 60 jours, à l’heure du rappel', () => {
  const c = calendrier(), fin = new Date(2026, 11, 2, 10, 0).getTime();
  const s = c.S(fin, new Date(2026, 11, 1, 12, 0), 19, 0);
  assert.equal(s.length, 15);
  assert.equal(jour(s[0].at), '2026-12-03', 'le lendemain de la fin');
  assert.equal(s[0].at.getHours(), 19);
  for (let i = 1; i < s.length; i++) assert.equal(Math.round((s[i].at - s[i - 1].at) / 864e5), 4);
  assert.deepEqual([...s.map(x => x.m)], Array.from({length: 15}, (_, i) => i + 1), 'dans l’ordre, chacun une fois');
});

test('rouvrir l’appli continue la suite ; 60 jours après la dernière ouverture, plus rien', () => {
  const c = calendrier(), fin = new Date(2026, 11, 2, 10, 0).getTime();
  const s = c.S(fin, new Date(2026, 11, 20, 12, 0), 19, 0);   // rouverte le 20 décembre
  assert.equal(jour(s[0].at), '2026-12-23', 'le prochain jour de la suite (3, 7, 11, 15, 19, 23 décembre…)');
  assert.equal(s[0].m, 6, 'la suite continue : le 6e');
  assert.ok(s.every(x => x.at > new Date(2026, 11, 20, 23, 59)), 'rien le jour où l’appli est ouverte');
  assert.ok(s.at(-1).at < new Date(2027, 1, 19), 'au plus 60 jours après le lendemain de l’ouverture');
  assert.equal(s.length, 15);
  assert.equal(s[10].m, 1, 'après le 15e, on recommence au 1er');
});

/* ---------- index.html : qui les reçoit ---------- */
function qui({etat, ancien = null, fin = null, onb = true, pwVu = true, on = true}) {
  const c = vm.createContext({
    window: {REQUETE_ACHAT: {finPrevue: () => fin, ancien: () => ancien}},
    localStorage: {getItem: k => (k === 'rq-pw-vu' && pwVu ? '2026-11-20' : null)},
    state: {onboarded: onb}, rappelOn: () => on, obGardeEtat: () => etat,
  });
  vm.runInContext(bout('function aboFinPrevue', '/* Les messages de l’ancien abonné') + bout('function relanceQui', 'function relanceJours')
    + ';this.q=relanceQui();', c);
  return JSON.parse(JSON.stringify(c.q));
}

test('l’ancien abonné : ses messages, plus ceux de l’inscription inachevée', () => {
  const q = qui({etat: 'non', ancien: {fin: FIN, paiement: false}});
  assert.equal(q.relance, false, 'plus « Tu étais à un clic de t’abonner »');
  assert.equal(q.ancien, true);
  assert.equal(q.depuis, FIN);
  assert.equal(q.absence, false);
});

test('jamais abonné : les relances de l’inscription, comme avant', () => {
  const q = qui({etat: 'non'});
  assert.equal(q.relance, true);
  assert.equal(q.ancien, false);
});

test('paiement refusé sans résiliation : rien', () => {
  const q = qui({etat: 'non', ancien: {fin: FIN, paiement: true}});
  assert.deepEqual([q.relance, q.absence, q.ancien], [false, false, false]);
});

test('résilié, encore abonné : l’absence et les rappels jusqu’à la fin, ses messages posés d’avance après', () => {
  const q = qui({etat: 'oui', fin: FIN});
  assert.equal(q.absence, true);
  assert.equal(q.ancien, true);
  assert.equal(q.fin, FIN);
  assert.equal(q.depuis, FIN);
  const abonne = qui({etat: 'oui'});
  assert.deepEqual([abonne.ancien, abonne.fin], [false, null], 'abonné qui se renouvelle : rien de changé');
  const sansRappel = qui({etat: 'non', ancien: {fin: FIN, paiement: false}, on: false});
  assert.equal(sansRappel.ancien, false, 'le rappel refusé : aucune notification');
});

test('le code : rappels et absence coupés à la fin, la signature suit, les notifications suivent RevenueCat', () => {
  assert.ok(app.includes("&&!(finAbo&&+d>=finAbo)).map("), 'pas de rappel de séance après la fin');
  assert.ok(app.includes(".filter(x=>!(q.fin&&+x.schedule.at>=q.fin))"), 'pas d’absence après la fin');
  assert.ok(app.includes("rappelJoursPrevus(new Date(),56).map(j=>j+':'+rappelLeconsDuJour(j)),rappelFaitesSemaine(new Date()),typeof aboFinPrevue==='function'?aboFinPrevue()||'':'',typeof flammeDirectPrevus"), 'une résiliation reprogramme les rappels');
  assert.ok(app.includes("RELANCE_IDS.concat(ABSENCE_IDS,ANCIEN_IDS)"), 'les anciens messages retirés avant d’en poser d’autres');
  assert.ok(app.includes("extra:{rq:'ancien',m:x.m}"), 'les statistiques savent lequel a été touché');
  assert.ok(app.includes("if(id>=500&&id<500+ANCIEN_IDS.length)return {k:'ancien',m:cherche(ANCIEN_MSG)};"));
  assert.ok(app.includes("a.suivreAncien(()=>{try{rappelAuto(0);}catch(e){}})"));
  assert.ok(app.includes("const A=x=>typeof accordTexte==='function'?accordTexte(T(x)):T(x);"), '« parti·e » s’accorde au genre');
});

test('en anglais : chaque message a sa traduction', () => {
  const cle = s => s.replace(/\d+/g, '{1}');
  for (const [t, b] of MSG) for (const s of [t, b]) assert.ok(EN.includes(JSON.stringify(cle(s)) + ':'), s);
});
