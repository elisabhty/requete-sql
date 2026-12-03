/* Elisa, 3 décembre, 23 h 52 (61 personnes sur 117 quittent le paywall sans rien toucher) : « est-ce possible de mettre en évidence
   qu’il y a 3 jours d’essai sur Apple et sur Android ? ». Quand la boutique confirme l’essai de l’annuelle, la pastille du haut du
   paywall l’annonce (« Commence par 3 jours d’essai 🎁 ») à la place de « Ton parcours est prêt » ; sans essai confirmé, rien ne
   change et rien n’est promis. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const app = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const en = fs.readFileSync(new URL('../langue-en.js', import.meta.url), 'utf8');

test('la pastille du haut annonce l’essai, seulement quand la boutique le confirme', () => {
  assert.ok(app.includes("const essaiTag=etatPrix==='oui'&&essaiAn?`<span class=\"pw-tag is-essai\">Commence par ${obEssaiTexte(essaiAn)} d’essai&nbsp;🎁</span>`:'';"));
  assert.ok(app.includes("${essaiTag||`<span class=\"pw-tag\">${garde?'Ton parcours t’attend':'Ton parcours est prêt'}&nbsp;🚀</span>`}"));
  /* essaiAn vient de la boutique (obEssai), la même pour l’App Store et Google Play : pas d’essai confirmé, pas de pastille d’essai */
  assert.ok(app.includes("essaiAn=obEssai('an'),etatPrix=obPrixEtat();"));
});

test('en anglais aussi', () => {
  assert.ok(en.includes('"Commence par {1} jours d’essai 🎁": "Start with a {1}-day trial 🎁",'));
});
