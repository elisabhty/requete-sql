/* 15 décembre, 21 h 56 (Elisa : « Oui compter les ouvertures de carte mémo », pour « est-ce qu’il y a des gens qui ont revu les
   fiches ») : une carte ouverte dans l’album, ou retournée au bilan d’une leçon, devient un événement anonyme « carte » (son numéro
   et l’endroit, rien d’autre) ; la base l’accepte et la politique de confidentialité le dit. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const lire = p => fs.readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const app = lire('index.html');
const fn = n => { const a = app.indexOf(`function ${n}(`); assert.ok(a > 0, n); return app.slice(a, app.indexOf('\n}\n', a) + 2); };
const simple = x => JSON.parse(JSON.stringify(x));

test('l’album : ouvrir une carte débloquée la compte une fois ; une carte verrouillée ou inconnue, non', () => {
  const stats = [];
  const el = () => ({classList: {add() {}, remove() {}}, innerHTML: '', scrollTop: 0, textContent: ''});
  const ctx = vm.createContext({
    stat: (t, v, d) => stats.push([t, v, d]), openCardId: null,
    memoCarte: id => ({11: {cid: 11, lid: 11, c: {k: 'ORDER BY', t: 'Trier'}}, '0b': {cid: '0b', lid: 0, c: {k: 'Clé', t: 'Relier'}}, 12: {cid: 12, lid: 12, c: {}}}[id] || null),
    isUnlocked: lid => lid !== 12, moduleOf: () => 0, MODULES: [{titre: 'Lire une table'}], cardNoteExisting: () => null,
    document: {getElementById: el, querySelector: () => null}, escAttr: s => s, memoSerial: () => '01', memoFace: () => '', memoVerso: () => '',
    memoArg: String, lqStkSvg: () => '', CHECK_SVG: '', mountSqlCopyButtons() {}, cardTilt() {},
  });
  vm.runInContext(fn('openCard') + ';openCard(11);openCard("0b");openCard(12);openCard(99);', ctx);
  assert.deepEqual(simple(stats), [['carte', null, {c: '11', ou: 'album'}], ['carte', null, {c: '0b', ou: 'album'}]]);
});

test('le bilan : retourner la carte la compte, revenir au recto ne compte rien', () => {
  assert.ok(fn('bravoUnlockCarte').includes('<div class="mc-flip" data-k="${k}" data-c="${escAttr(String(e.cid))}">'));
  const stats = [];
  const face = () => ({toggleAttribute() {}, setAttribute() {}, querySelector: () => null, focus() {}});
  const r = face(), v = face(), bascule = {toggle() {}};
  const root = {classList: bascule, querySelectorAll: () => []};
  const box = {dataset: {c: '11'}, classList: bascule, closest: () => root, querySelector: s => (s === '.is-recto' ? r : v)};
  const ctx = vm.createContext({stat: (t, x, d) => stats.push([t, d]), memoFlipFit() {}, prefersReduceMotion: () => true, setTimeout() {}, navigator: {}});
  vm.runInContext(fn('memoFlip') + ';this.go=memoFlip;', ctx);
  const touche = {closest: () => box};
  ctx.go(touche, true); ctx.go(touche, false);
  assert.deepEqual(simple(stats), [['carte', {c: '11', ou: 'bilan'}]]);
});

test('la base accepte « carte », la politique de confidentialité le dit dans les deux langues', () => {
  const m = lire('supabase/migrations/20261215210148_stat_carte.sql');
  assert.match(m, /'achat_tente','reponses','carte'\];/);
  assert.ok(m.includes('grant execute on function public.stat_noter(text, jsonb) to anon, authenticated;'));
  assert.match('carte', /^[a-z_]{3,24}$/, 'un nom que stat() laisse passer');
  assert.ok(lire('decouvrir/confidentialite.html').includes('les stickers gagnés, les cartes mémo ouvertes, les cartes et flammes partagées'));
  assert.ok(lire('decouvrir/en/confidentialite.html').includes('stickers earned, flashcards opened, cards and flames shared'));
});
