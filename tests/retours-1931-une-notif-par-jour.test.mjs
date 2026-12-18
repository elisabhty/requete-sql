/* 18 décembre, 19 h 31 (Elisa, une capture de son iPhone : « 🫢 On a parlé de toi » et « 🚩 Red flag détecté », à la même minute) :
   « Pk j’ai deux notif max 1 par jour stp ». Une seule notification de Requête par jour : la fin d’essai d’abord, puis l’absence (ou
   les relances, ou l’ancien abonné), puis le rappel de séance les autres jours. */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import test from 'node:test';
const ROOT = path.resolve(import.meta.dirname, '..');
const app = fs.readFileSync(process.env.RQ_APP || path.join(ROOT, 'index.html'), 'utf8');
const entre = (s, a, b) => { const i = s.indexOf(a), j = s.indexOf(b, i); assert.ok(i >= 0 && j > i, a); return s.slice(i, j); };

const t = new Date(), J = (n, h = 0, m = 0) => new Date(t.getFullYear(), t.getMonth(), t.getDate() + n, h, m);
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/* Un iPhone : abonné·e (essai d’une semaine qui finit dans 6 jours), une séance prévue chaque jour, l’appli ouverte aujourd’hui. */
async function iphone({ essai = true, etat = 'oui' } = {}) {
  const rappel = entre(app, '/* Les jours du rappel (Elisa, 4 novembre, 11 h 08, réf. 2)', '/* Le rappel dans Mon compte (Elisa, 5 novembre, 12 h 12');
  const PATTERN = vm.runInNewContext('(' + entre(app, 'const PATTERN=', 'const JOURS=').replace('const PATTERN=', '').trim().replace(/;$/, '') + ')');
  const poses = new Map();
  const LN = {
    cancel: async o => { for (const n of o.notifications) poses.delete(n.id); },
    checkPermissions: async () => ({ display: 'granted' }),
    schedule: async o => { for (const n of o.notifications) poses.set(n.id, n); },
  };
  const ctx = vm.createContext({
    natifT: x => x, natifSql: x => x, natifLangue: () => 'fr', PATTERN, draft: {},
    state: { onboarded: true, lessons: {}, plan: { freq: 7, sessions: [1, 2, 3, 4, 5, 6, 7].map(n => ({ d: iso(J(n)), lessons: [n] })) } },
    document: { getElementById: () => null }, rappelOn: () => true, rappelHeure: () => '19:00', itemDone: () => false,
    localStorage: { getItem: () => null, setItem() {} },
    obGardeEtat: () => etat, obLeconLibreFaite: () => true,
    auj: () => J(0), dstr: iso, obLangue: () => null, obPrixTexte: () => '44,99 €',
    obPh: (s, v = {}) => String(s).replace(/\{(\w+)\}/g, (_, k) => v[k]),
    window: {
      Capacitor: { isNativePlatform: () => true, Plugins: { LocalNotifications: LN } },
      REQUETE_ACHAT: { abonnement: () => (essai ? { essai: true, renouvele: true, fin: +J(6, 20), offre: 'an' } : { essai: false, renouvele: true, fin: +J(300), offre: 'an' }) },
    },
    setTimeout, clearTimeout,
  });
  vm.runInContext(rappel.replace('const JOURS_NOMS=', 'var JOURS_NOMS='), ctx);
  vm.runInContext('relanceAuto();essaiRappelAuto();rappelNativeSync();', ctx);
  for (let i = 0; i < 12; i++) await new Promise(r => setImmediate(r));
  const genre = n => (n.extra && n.extra.rq) || (n.id >= 100 && n.id < 300 ? 'seance' : 'n' + n.id);
  const parJour = {};
  for (const n of poses.values()) { const j = iso(new Date(n.schedule.at)); (parJour[j] = parJour[j] || []).push(genre(n)); }
  return { parJour, ctx };
}

test('jamais deux notifications le même jour : la séance, l’absence et la fin d’essai se partagent les soirs', async () => {
  const { parJour } = await iphone();
  for (const [j, l] of Object.entries(parJour)) assert.equal(l.length, 1, `${j} : ${l.join(' + ')}`);
  /* l’absence, 3, 4 et 5 jours après l’ouverture ; la fin d’essai, 2 jours avant (le 6e jour) ; la séance les autres soirs */
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7].map(n => (parJour[iso(J(n))] || ['—'])[0]),
    ['seance', 'seance', 'absence', 'essai', 'absence', 'seance', 'seance']);
});

test('sans essai : l’absence passe avant la séance, la séance revient les autres soirs', async () => {
  const { parJour } = await iphone({ essai: false });
  for (const [j, l] of Object.entries(parJour)) assert.equal(l.length, 1, `${j} : ${l.join(' + ')}`);
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7].map(n => (parJour[iso(J(n))] || ['—'])[0]),
    ['seance', 'seance', 'absence', 'absence', 'absence', 'seance', 'seance']);
});

test('les jours pris changent la signature du rappel : la séance est reprogrammée quand l’absence se décale', async () => {
  const { ctx } = await iphone({ essai: false });
  const sig = vm.runInContext('rappelSignature()', ctx);
  assert.ok(sig.includes([3, 4, 5].map(n => iso(J(n))).join(',')), sig);
});

test('« Plus tard », demandé par la personne, reste possible', () => {
  assert.ok(app.includes("const n={id:RAPPEL_PLUS_TARD_ID,title:String(notif.title||''),body:String(notif.body||''),schedule:{at,allowWhileIdle:true},actionTypeId:RAPPEL_BOUTONS};"));
});
