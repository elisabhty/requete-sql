/* 3 décembre, 21 h 51 (Elisa : « il faut que tu enregistres les réponses et même l'onboarding […] même si on ne sait pas c'est
   qui »). Les réponses aux questions de l'accueil partent une fois, avec les statistiques anonymes (seulement après « oui ») : des
   codes seulement (objectif, tranche d'âge, genre, métier, « Comment as-tu connu Requête ? », niveau, rythme, jours, pays,
   plateforme), jamais le prénom ni le texte libre. Dès la question de la source passée (beaucoup s'arrêtent au paywall), sinon à
   l'ouverture suivante. La base accepte « reponses » ; stat_reponses en fait le compte, pour le propriétaire seulement. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const lire = p => fs.readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const app = lire('index.html');
const migrations = fs.readdirSync(new URL('../supabase/migrations/', import.meta.url)).filter(f => f.endsWith('_stat_reponses.sql'));
const bout = (a, b) => { const i = app.indexOf(a); assert.ok(i >= 0, a); return app.slice(i, app.indexOf(b, i)); };
const CODE = bout('function statReponsesDetails', '/* Les erreurs de l');

const REPONSES = {goal: 'career', ageRange: '25-34', genre: 'f', job: 'data', source: 'tiktok', referral: 'Ma cousine Léa',
  niveau: 'debutant', pays: 'FR', paysAuto: true, name: 'Elisa'};

function monter({accord = true, onboarded = false, profile = {}, plan = {}, inscritLe = '', reprise = null, android = false, natif = true, apercu = false, deja = false} = {}) {
  const envois = [];
  const ctx = vm.createContext({
    statActif: () => accord, obApercu: apercu,
    statUneFois: (t, cle, v, d) => { if (deja) return false; envois.push({t, cle, v, d: JSON.parse(JSON.stringify(d))}); return true; },
    state: {onboarded, profile, plan, inscritLe},
    obRepriseLire: () => reprise,
    OB_SLIDES: ['bonjour', 'stats', 'welcome', 'questions', 'name', 'level', 'rhythm', 'jours', 'practice', 'source', 'rappel', 'pseudo', 'ready', 'account', 'paywall'],
    PAYS_CODES: 'FR BE CA US',
    appAndroid: () => android, appliNative: () => natif,
  });
  vm.runInContext(CODE, ctx);
  return {ctx, envois};
}

test('dès la question de la source passée : les réponses partent, en codes, sans prénom ni texte libre', () => {
  const {ctx, envois} = monter();
  ctx.statReponses({...REPONSES, rythme: 'regulier', freq: 5}, {});
  assert.deepEqual(envois, [{t: 'reponses', cle: 'reponses', v: null,
    d: {o: 'career', a: '25-34', g: 'f', m: 'data', s: 'tiktok', n: 'debutant', r: 'regulier', f: 5, c: 'FR', ca: 1, p: 'ios'}}]);
  assert.ok(!JSON.stringify(envois).includes('Léa') && !JSON.stringify(envois).includes('Elisa'), 'ni texte libre ni prénom');
});

test('la navigation de l’accueil les envoie en quittant la question de la source vers la suite', () => {
  const nav = bout('function obGoto(target){', 'obLock=true;');
  assert.ok(nav.includes("if(cible>obStep&&OB_SLIDES[obStep]==='source')try{statReponses(draft,{});}catch(e){}"));
  assert.ok(app.lastIndexOf('function obGoto(') === app.indexOf('function obGoto(target){'), 'c’est bien la dernière obGoto, celle qui sert');
});

test('rien sans « oui », ni dans l’aperçu, ni sans aucune réponse ; une seule fois (statUneFois)', () => {
  for (const o of [{accord: false}, {apercu: true}]) { const {ctx, envois} = monter(o); ctx.statReponses(REPONSES, {}); assert.equal(envois.length, 0); }
  const vide = monter(); vide.ctx.statReponses({niveau: 'debutant', rythme: 'regulier', freq: 7}, {}); assert.equal(vide.envois.length, 0, 'on réessaiera');
  const deux = monter({deja: true}); assert.equal(deux.ctx.statReponses(REPONSES, {}), false);
});

test('des valeurs bizarres ne partent pas ; Android et le site se reconnaissent', () => {
  const {ctx, envois} = monter({android: true});
  ctx.statReponses({goal: 'Ma raison à moi', ageRange: '25-34', genre: 'x', job: 'data', source: 'autre site !', pays: 'ZZ', freq: 12}, {});
  assert.deepEqual(envois[0].d, {a: '25-34', m: 'data', p: 'android'});
  const web = monter({natif: false}); web.ctx.statReponses(REPONSES, {}); assert.equal(web.envois[0].d.p, 'web');
});

test('à l’ouverture : une inscription d’avant (avec son jour), ou un accueil laissé après la question de la source', () => {
  const avant = monter({onboarded: true, profile: REPONSES, plan: {niveau: 'avance', rythme: 'court', freq: 3}, inscritLe: '2026-11-20T08:12:00.000Z'});
  avant.ctx.statReponsesRattraper();
  assert.deepEqual(avant.envois[0].d, {o: 'career', a: '25-34', g: 'f', m: 'data', s: 'tiktok', n: 'debutant', r: 'court', f: 3, c: 'FR', ca: 1, p: 'ios', i: '2026-11-20'});
  const paywall = monter({reprise: {slide: 'paywall', draft: {...REPONSES, rythme: 'regulier', freq: 7}}});
  paywall.ctx.statReponsesRattraper(); assert.equal(paywall.envois[0].d.s, 'tiktok');
  const tot = monter({reprise: {slide: 'jours', draft: REPONSES}});
  tot.ctx.statReponsesRattraper(); assert.equal(tot.envois.length, 0, 'pas encore à la question de la source');
  assert.ok(bout('function statOuverture', 'function statReponsesDetails').includes('try{statReponsesRattraper();}catch(e){}'));
});

test('la base accepte « reponses » ; le compte est réservé au propriétaire', () => {
  assert.equal(migrations.length, 1, 'une migration *_stat_reponses.sql');
  const MIG = lire(`supabase/migrations/${migrations[0]}`);
  assert.match(MIG, /'sticker','partage','widget_pose','restaurer','achat_tente','reponses'\];/);
  assert.ok(MIG.includes('grant execute on function public.stat_noter(text, jsonb) to anon, authenticated;'));
  assert.ok(MIG.includes('revoke all on function public.stat_reponses(integer) from public, anon, authenticated;'));
  assert.ok(/^[a-z_]{3,24}$/.test('reponses'), 'un nom que stat() laisse passer');
});

test('la page de confidentialité le dit, en français et en anglais', () => {
  const fr = lire('decouvrir/confidentialite.html'), en = lire('decouvrir/en/confidentialite.html');
  assert.ok(fr.includes('une fois, tes choix aux questions de l’accueil (ton objectif, ta tranche d’âge, ton genre, ton métier, comment tu as connu Requête, ton niveau, ton rythme, tes jours par semaine et ton pays, jamais ton prénom ni ce que tu écris)'));
  assert.ok(fr.includes('Jamais tes requêtes ni tes réponses aux exercices.'));
  assert.ok(en.includes('your choices to the welcome questions'));
});
