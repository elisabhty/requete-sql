/* 1er décembre, 19 h 51 (Elisa : « mettre un indicateur dans la base pour savoir qui a cliqué sur restaurer ») : chaque toucher
   de « Restaurer » devient un événement anonyme « restaurer » (issue r : ok, rien, erreur ; plateforme p), que la base accepte et
   que le tableau de bord compte (restaurer_touche, restaurer_resultats). « restaure » (la réussite) ne change pas. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const lire = p => fs.readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const app = lire('index.html');
const MIG = lire('supabase/migrations/20261201185405_stat_restaurer.sql');
const bout = (a, b) => { const i = app.indexOf(a); assert.ok(i >= 0, a); return app.slice(i, app.indexOf(b, i)); };

async function toucher(issue, android = false) {
  const stats = [], dits = [];
  let entre = false;
  const ctx = vm.createContext({
    window: {REQUETE_ACHAT: {restaurer: async () => { if (issue === 'erreur') throw new Error('réseau'); return issue === 'ok'; }}},
    document: {getElementById: () => ({})},
    stat: (t, v, d) => stats.push(d ? [t, JSON.parse(JSON.stringify(d))] : [t]),
    pwMessage: t => dits.push(t), natifTexte: t => t, obPaywallEntrer: () => { entre = true; },
    appAndroid: () => android,
  });
  vm.runInContext(bout('async function obPaywallRestaurer', 'function obFinSuivante') + ';this.go=obPaywallRestaurer;', ctx);
  await ctx.go();
  return {stats, dits, entre};
}

test('« Restaurer » : chaque toucher est noté, avec son issue et la plateforme', async () => {
  const ok = await toucher('ok');
  assert.deepEqual(ok.stats, [['restaurer', {r: 'ok', p: 'ios'}], ['restaure']], 'réussie : « restaure » reste noté aussi');
  assert.equal(ok.entre, true);
  const rien = await toucher('rien', true);
  assert.deepEqual(rien.stats, [['restaurer', {r: 'rien', p: 'android'}]]);
  assert.equal(rien.dits.length, 1, 'le message « Aucun abonnement à restaurer » reste');
  const erreur = await toucher('erreur');
  assert.deepEqual(erreur.stats, [['restaurer', {r: 'erreur', p: 'ios'}]]);
  assert.deepEqual(erreur.dits, ['La restauration n’a pas abouti, réessaie.']);
});

test('la base accepte « restaurer » ; le tableau de bord compte les touchers et leurs issues', () => {
  assert.match(MIG, /'sticker','partage','widget_pose','restaurer'\];/, 'dans la liste des événements acceptés');
  assert.ok(MIG.includes("'restaurer_touche', (select count(*) from ev where type = 'restaurer'),"));
  assert.ok(MIG.includes("coalesce(details->>'r', '?') || ':' || coalesce(details->>'p', '?')"), 'par issue et plateforme');
  assert.ok(MIG.includes("grant execute on function public.stat_noter(text, jsonb) to anon, authenticated;"));
  assert.ok(/^[a-z_]{3,24}$/.test('restaurer'), 'un nom que stat() laisse passer');
});
