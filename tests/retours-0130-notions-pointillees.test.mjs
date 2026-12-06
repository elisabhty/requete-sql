/* Elisa, 6 décembre, 1 h 30 (capture d'une question d'entretien, BETWEEN) : « tu vois les tags en bas. Est-ce que tu peux mettre une
   ligne pointillée ou un truc […] pour séparer le bas avec les tags ». Les notions évaluées sont séparées de la réponse et de la
   syntaxe par un trait pointillé lavande, avec un peu d'air au-dessus et en dessous. */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import test from 'node:test';

const ROOT = path.resolve(import.meta.dirname, '..');
const lire = f => fs.readFileSync(path.join(ROOT, f), 'utf8');

test('questions d’entretien : un trait pointillé au-dessus des notions évaluées', () => {
  const css = lire('ludique.css');
  assert.ok(css.includes('html.lq .ent-focus .ent-notions{display:flex;flex-wrap:wrap;gap:6px;margin:18px 0 2px;padding-top:16px;border-top:2px dashed #DDD6F3}'));
  assert.equal((css.match(/html\.lq \.ent-focus \.ent-notions\{/g) || []).length, 1, 'une seule règle, rien ne l’écrase plus loin');
  const app = lire('index.html');
  assert.ok(app.includes('<link rel="stylesheet" href="ludique.css?v=397">'), 'la feuille change d’adresse : l’appli la recharge');
  assert.ok(app.includes('${x.q.notions?`<div class="ent-notions"'), 'les notions restent dans la carte de la réponse, après la syntaxe');
});
