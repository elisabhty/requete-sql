/* Elisa, 5 décembre, 20 h 24 : « Ok », sur « je peux faire arriver l'état de chaque abonnement directement dans ta base Supabase,
   avec une notification automatique de RevenueCat à chaque achat, renouvellement ou annulation ».
   RevenueCat appelle la fonction revenuecat-abonnement avec l'en-tête Authorization réglé dans son tableau de bord ; elle le compare
   au secret REVENUECAT_WEBHOOK_SECRET (posé par Elisa, jamais dans le dépôt) et passe la notification à abonnement_noter, réservée au
   serveur. La base elle-même est vérifiée par supabase/tests/abonnements_revenuecat.sql. */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import test from 'node:test';
import {createAbonnementHandler, egal} from '../supabase/functions/revenuecat-abonnement/handler.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const lire = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const MIGRATION = 'supabase/migrations/20261205193029_abonnements_revenuecat.sql';
const sql = lire(MIGRATION);
const entree = lire('supabase/functions/revenuecat-abonnement/index.ts');
const poignee = lire('supabase/functions/revenuecat-abonnement/handler.mjs');
const controle = lire('supabase/tests/abonnements_revenuecat.sql');

const evt = (plus = {}) => ({type: 'INITIAL_PURCHASE', id: 'evt-1', app_user_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  product_id: 'requete_annuel', period_type: 'TRIAL', store: 'APP_STORE', environment: 'PRODUCTION',
  event_timestamp_ms: 1796500000000, expiration_at_ms: 1796759200000, ...plus});

function monter({secret = 'un-secret-assez-long', casse = false} = {}) {
  const j = {notes: [], journal: []};
  const h = createAbonnementHandler({secret,
    noter: async e => { j.notes.push(e); if (casse) throw new Error('base'); return {ok: true, compte: true}; },
    journal: q => j.journal.push(q)});
  const appeler = async ({method = 'POST', auth = 'Bearer un-secret-assez-long', corps = {api_version: '1.0', event: evt()}} = {}) => {
    const headers = auth == null ? {} : {Authorization: auth};
    const r = await h(new Request('https://x.test/revenuecat-abonnement', {method, headers,
      body: method === 'POST' ? (typeof corps === 'string' ? corps : JSON.stringify(corps)) : undefined}));
    return {status: r.status, corps: await r.json()};
  };
  return {j, appeler};
}

test('la bonne clé : la notification est passée telle quelle à la base, et la réponse vient de la base', async () => {
  const {j, appeler} = monter();
  assert.deepEqual(await appeler(), {status: 200, corps: {ok: true, compte: true}});
  assert.equal(j.notes.length, 1);
  assert.deepEqual(j.notes[0], evt());
  // RevenueCat envoie l'en-tête tel qu'Elisa l'a collé : avec ou sans « Bearer »
  assert.equal((await appeler({auth: 'un-secret-assez-long'})).status, 200);
  assert.equal(j.notes.length, 2);
});

test('sans la bonne clé, rien n’entre dans la base', async () => {
  const {j, appeler} = monter();
  for (const auth of [null, '', 'Bearer ', 'Bearer un-secret', 'Bearer un-secret-assez-longX', 'bearer x', 'Basic dW46c2VjcmV0'])
    assert.equal((await appeler({auth})).status, 401, String(auth));
  assert.equal(j.notes.length, 0);
});

test('sans secret posé, la fonction veille et refuse tout (RevenueCat réessaiera)', async () => {
  const {j, appeler} = monter({secret: ''});
  assert.deepEqual(await appeler({auth: 'Bearer '}), {status: 503, corps: {ok: false, raison: 'veille'}});
  assert.equal(j.notes.length, 0);
});

test('seul un POST bien formé passe', async () => {
  const {j, appeler} = monter();
  assert.equal((await appeler({method: 'GET'})).status, 405);
  assert.equal((await appeler({corps: '{pas du json'})).status, 400);
  assert.equal((await appeler({corps: {}})).status, 400);
  assert.equal((await appeler({corps: {event: {type: 'RENEWAL'}}})).status, 400, 'sans id');
  assert.equal((await appeler({corps: {event: {id: 'x'}}})).status, 400, 'sans type');
  assert.equal(j.notes.length, 0);
  // Le bouton « Send test event » de RevenueCat : accepté (la base répond test: true, sans rien noter)
  assert.equal((await appeler({corps: {event: evt({type: 'TEST', id: 'test-1'})}})).status, 200);
});

test('une panne de la base : 500, pour que RevenueCat réessaie, et rien de la notification dans le journal', async () => {
  const {j, appeler} = monter({casse: true});
  assert.deepEqual(await appeler(), {status: 500, corps: {ok: false}});
  assert.deepEqual(j.journal, ['abonnement_noter a échoué']);
});

test('la comparaison de la clé ne s’arrête pas au premier caractère différent', () => {
  assert.equal(egal('abc', 'abc'), true);
  assert.equal(egal('abc', 'abd'), false);
  assert.equal(egal('abc', 'abcd'), false);
  assert.equal(egal('', ''), true);
  assert.doesNotMatch(poignee, /===\s*secret|secret\s*===|startsWith\(/);
});

test('le point d’entrée : le secret vient de Supabase, la base est appelée en serveur, aucun secret dans le dépôt', () => {
  assert.match(entree, /Deno\.env\.get\('REVENUECAT_WEBHOOK_SECRET'\)/);
  assert.match(entree, /Deno\.env\.get\('SUPABASE_SERVICE_ROLE_KEY'\)/);
  assert.match(entree, /\/rest\/v1\/rpc\/abonnement_noter/);
  assert.match(entree, /body: JSON\.stringify\(\{p_evt: evt\}\)/);
  assert.match(entree, /verify_jwt=false/, 'RevenueCat n’a pas de jeton Supabase');
  assert.doesNotMatch(entree + poignee, /sk_[A-Za-z0-9]{10,}|eyJ[A-Za-z0-9_-]{20,}/);
});

test('la base : réservée au serveur, rien sur le prix ni sur la personne, effacée avec le compte', () => {
  assert.match(sql, /create table if not exists requete_private\.compte_abonnement \(\n  user_id uuid primary key references auth\.users\(id\) on delete cascade,/);
  assert.match(sql, /user_id uuid references auth\.users\(id\) on delete cascade,/, 'les notifications reçues partent aussi avec le compte');
  assert.match(sql, /alter table requete_private\.compte_abonnement enable row level security;/);
  assert.match(sql, /revoke all on requete_private\.compte_abonnement from public, anon, authenticated;/);
  assert.match(sql, /revoke all on function public\.abonnement_noter\(jsonb\) from public, anon, authenticated;\ngrant execute on function public\.abonnement_noter\(jsonb\) to service_role;/);
  assert.match(sql, /revoke all on function public\.abonnements_resume\(\) from public, anon, authenticated, service_role;/);
  const table = sql.slice(sql.indexOf('create table if not exists requete_private.compte_abonnement'), sql.indexOf(');', sql.indexOf('compte_abonnement (')));
  assert.doesNotMatch(table, /prix|price|email|nom |country|pays|ip/i);
  assert.doesNotMatch(sql, /p_evt->>'(price|price_in_purchased_currency|currency|country_code|takehome_percentage|subscriber_attributes)'/);
  assert.match(sql, /if v_type = 'TEST' then return jsonb_build_object\('ok', true, 'test', true\); end if;/);
  assert.match(sql, /on conflict \(id\) do nothing;/, 'une notification reçue deux fois ne compte qu’une fois');
  assert.match(sql, /if found and v_ligne\.evenement_le > v_quand then return/, 'une notification en retard ne revient pas en arrière');
  assert.match(sql, /if exists \(select 1 from auth\.users u where u\.id = v_cand::uuid\)/, 'seul un vrai compte Requête reçoit l’abonnement');
});

test('le contrôle SQL couvre la vie d’un abonnement, les doublons, le retard, le transfert, la suppression et les droits', () => {
  assert.match(controle, /^-- Owner SQL editor only/);
  assert.match(controle, /\nrollback;\n$/);
  for (const n of ['1. Un essai', '2. La même notification', '3. Annulée', '4. Une notification plus ancienne', '6. Un achat sans compte',
    '7. Le test de RevenueCat', '8. Transfert', '9. Fin', '12. Le compte supprimé', '13. Les droits'])
    assert.ok(controle.includes('-- ' + n), n);
});

test('la page de confidentialité le dit, en français et en anglais', () => {
  const page = lire('decouvrir/confidentialite.html');
  const en = JSON.parse(lire('tools/langue/site/en.json'));
  const puce = '<b>Ton abonnement.</b> Si tu as un abonnement Requête Premium, son état est gardé avec ton compte&nbsp;: l’offre, essai ou non, App Store ou Google Play, la date de fin, si le renouvellement est prévu et s’il y a un problème de paiement. RevenueCat nous le transmet à chaque achat, renouvellement, annulation ou fin d’abonnement. Ni prix, ni coordonnées bancaires.';
  assert.ok(page.includes('<li>' + puce + '</li>'));
  assert.match(en[puce], /^<b>Your subscription\.<\/b> /);
  assert.ok(page.includes('Si tu es connecté·e, RevenueCat prévient aussi la base de l’appli à chaque achat, renouvellement, annulation ou fin d’abonnement, pour garder l’état de ton abonnement avec ton compte (voir «&nbsp;Ton compte&nbsp;»).'));
  assert.ok(page.includes('toute la progression sauvegardée et l’état de ton abonnement sont effacés aussi'));
  assert.ok(Object.values(en).some(v => v.includes('all saved progress and your subscription status are erased too')));
});
