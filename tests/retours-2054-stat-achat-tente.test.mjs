/* 1er décembre, 20 h 54 (Elisa : « Go », pour « ce qui se passe au moment de payer » : sur 96 choix d’offre, 10 essais, sans savoir
   pourquoi) : chaque toucher de « S’abonner » (et de l’offre de bienvenue) devient un événement anonyme « achat_tente », avec son
   issue (ok, annule, attente, non_confirme, erreur + code), l’offre, l’essai proposé et la plateforme ; la base l’accepte et le
   tableau de bord le résume. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const lire = p => fs.readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const app = lire('index.html');
const MIG = lire('supabase/migrations/20261201195537_stat_achat_tente.sql');
const bout = (a, b) => { const i = app.indexOf(a); assert.ok(i >= 0, a); return app.slice(i, app.indexOf(b, i)); };

/* Le vrai raison() d’achat.js : « 20 » en attente, NON_CONFIRME, sinon rien */
const raison = e => { const c = e && (e.code != null ? e.code : e.data && e.data.code); return c === '20' ? 'attente' : c === 'NON_CONFIRME' ? 'non_confirme' : ''; };

async function payer({fonction = 'obPaywallAcheter', offre = 'an', issue, essai = false, android = false}) {
  const stats = [], dits = [];
  const ctx = vm.createContext({
    window: {REQUETE_ACHAT: {raison, acheter: async () => { if (issue === true || issue === false) return issue; throw issue; }}},
    document: {getElementById: () => ({})},
    draft: {offre}, obPwBusy: false,
    stat: (t, v, d) => stats.push(d ? [t, JSON.parse(JSON.stringify(d))] : [t]),
    pwMessage: t => dits.push(t), pwEchecTexte: () => 'échec', obPaywallEntrer() {}, obPaywallPied() {}, obSortiePied() {},
    obPrixEtat: () => 'oui', obAchatPret: () => true, obPaywallOuvert: () => true, obEssaiAndroid: () => false,
    obEssai: () => (essai ? {jours: 3} : null), obSortieProposer: () => false, obPwSortie: false,
    appAndroid: () => android,
  });
  vm.runInContext(bout('async function obPaywallAcheter', 'function pwEchecTexte') + bout('async function obSortieAcheter', '/* 26 novembre, 12 h 35 (Elisa, sur son Samsung')
    + `;this.go=${fonction};`, ctx);
  await ctx.go();
  return {stats: stats.filter(s => s[0] === 'achat_tente').map(s => s[1]), tout: stats, dits};
}

test('« S’abonner » : chaque toucher noté avec son issue, l’offre, l’essai proposé et la plateforme', async () => {
  const essai = await payer({issue: true, essai: true});
  assert.deepEqual(essai.stats, [{o: 'an', r: 'ok', p: 'ios', e: 1}]);
  assert.deepEqual(essai.tout.map(s => s[0]), ['achat_tente', 'essai'], 'l’essai reste noté comme avant');
  assert.deepEqual((await payer({offre: 'semaine', issue: true})).stats, [{o: 'semaine', r: 'ok', p: 'ios'}]);
  assert.deepEqual((await payer({issue: false, android: true})).stats, [{o: 'an', r: 'annule', p: 'android'}], 'la feuille refermée');
  assert.deepEqual((await payer({issue: {code: '20'}})).stats, [{o: 'an', r: 'attente', p: 'ios'}]);
  assert.deepEqual((await payer({issue: {code: 'NON_CONFIRME'}})).stats, [{o: 'an', r: 'non_confirme', p: 'ios'}]);
  const refuse = await payer({issue: {data: {code: 3}}});
  assert.deepEqual(refuse.stats, [{o: 'an', r: 'erreur', p: 'ios', c: '3'}], 'le code de RevenueCat (3 : achat non autorisé)');
  assert.deepEqual(refuse.dits, ['échec'], 'le message d’échec reste');
  assert.deepEqual((await payer({issue: new Error('offre indisponible')})).stats, [{o: 'an', r: 'erreur', p: 'ios', c: 'indispo'}]);
});

test('l’offre de bienvenue aussi', async () => {
  assert.deepEqual((await payer({fonction: 'obSortieAcheter', issue: true})).stats, [{o: 'bienvenue', r: 'ok', p: 'ios'}]);
  assert.deepEqual((await payer({fonction: 'obSortieAcheter', issue: false})).stats, [{o: 'bienvenue', r: 'annule', p: 'ios'}]);
  assert.deepEqual((await payer({fonction: 'obSortieAcheter', issue: {code: '2'}, android: true})).stats, [{o: 'bienvenue', r: 'erreur', p: 'android', c: '2'}]);
});

test('la base accepte « achat_tente » ; le tableau de bord résume les touchers, les issues et les codes d’erreur', () => {
  assert.match(MIG, /'sticker','partage','widget_pose','restaurer','achat_tente'\];/);
  for (const k of ["'achat_touche'", "'achat_touche_appareils'", "'achat_resultats'", "'achat_erreurs'"]) assert.ok(MIG.includes(k), k);
  assert.ok(MIG.includes("grant execute on function public.stat_noter(text, jsonb) to anon, authenticated;"));
  assert.ok(/^[a-z_]{3,24}$/.test('achat_tente'), 'un nom que stat() laisse passer');
});
