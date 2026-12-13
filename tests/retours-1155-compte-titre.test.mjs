/* Elisa, 13 décembre, 11 h 55, sa capture de l’encart du compte dans le navigateur : « déjà inscrit.e sur l’application ? …
   enlève “Ton compte requete” pour mettre le sous texte en un peu plus gand ».
   - L’encart : « Déjà inscrit·e sur l’application ? Choisis le même compte : ton parcours et ton abonnement te suivent. »
   - Depuis Mon compte, le haut de la feuille de connexion n’a plus de titre : « Connecte-toi en un geste, et c’est parti. » seule,
     plus grande (18,5 px au lieu de 15, 17 px aux derniers paliers). « Bon retour ! » et « Ton parcours est prêt » ne changent pas. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const lire = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const app = lire('index.html'), css = lire('onboarding-vitrine.css');

test('plus de « Ton compte Requête » : la phrase seule, plus grande', () => {
  assert.ok(!app.includes("?'Ton compte Requête':"));
  assert.ok(app.includes("&&obEntry==='account'&&state.onboarded?'':'Bon retour&nbsp;!';"));
  assert.ok(app.includes("${haut?`<b>${haut}</b>`:''}<small${haut?'':' class=\"is-seul\"'}>Connecte-toi en un geste, et c’est parti.</small>"));
  assert.ok(css.includes('html #onboarding.ob-vitrine .ob-acc-fond small.is-seul{margin-top:0;color:rgba(255,255,255,.95);font:600 18.5px/1.35 var(--v-ui);letter-spacing:-.005em;text-wrap:balance}'));
  assert.ok(css.includes('html #onboarding.ob-vitrine:is(.ob-fit-3,.ob-fit-4,.ob-fit-5) .ob-acc-fond small.is-seul{font-size:17px}'));
  assert.ok(app.includes('<link rel="stylesheet" href="onboarding-vitrine.css?v=93">') && lire('sw.js').includes("'./onboarding-vitrine.css?v=93',"));
});

test('l’encart du navigateur : « Déjà inscrit·e sur l’application ? »', () => {
  assert.ok(app.includes('<b>Déjà inscrit·e sur l’application&nbsp;?</b> Choisis le même compte&nbsp;: ton parcours et ton abonnement te suivent.'));
  assert.ok(!app.includes('Déjà inscrit·e sur ton téléphone'));
  assert.ok(lire('langue-en.js').includes('"Déjà inscrit·e sur l’application ?": "Already signed up in the app?"'));
});
