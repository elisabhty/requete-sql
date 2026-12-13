/* Elisa, 13 décembre, 22 h 57 : « le c'est bon Elisa, on récupère ta progression du site internet est pas traduit en anglais ».
   Le passage après la connexion (16 h 46, index.html, obConnexionPassage) : chacun de ses textes a sa traduction. Vu dans Chromium
   en anglais : « All set, Elisa! », « Getting your subscription… », « Getting your offers ready… », « Your subscription is here, let’s go! ». */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const app = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const en = readFileSync(new URL('../langue-en.js', import.meta.url), 'utf8');
const textes = {
  'C’est bon, {prenom} !': 'All set, {prenom}!',
  'C’est bon, {x1} !': 'All set, {x1}!',
  'C’est bon !': 'All set!',
  'On récupère ta progression…': 'Getting your progress…',
  'On récupère ton abonnement…': 'Getting your subscription…',
  'On prépare tes offres…': 'Getting your offers ready…',
  'Ton abonnement est là, on y va !': 'Your subscription is here, let’s go!',
  'On reprend là où tu en étais…': 'Picking up where you left off…',
};

test('chaque texte du passage a sa traduction anglaise, une seule fois', () => {
  for (const [fr, tr] of Object.entries(textes)) {
    const ligne = `    ${JSON.stringify(fr)}: ${JSON.stringify(tr)},`;
    assert.equal(en.split(ligne).length - 1, 1, fr);
  }
});

test('les textes traduits sont bien ceux de la carte', () => {
  for (const fr of ['On récupère ton abonnement…', 'On prépare tes offres…', 'Ton abonnement est là, on y va !', 'On reprend là où tu en étais…', 'On récupère ta progression…'])
    assert.ok(app.includes(`'${fr}'`), fr);
  assert.ok(app.includes("${p.prenom?`C’est bon, ${esc(p.prenom)}&nbsp;!`:'C’est bon&nbsp;!'}"));
});
