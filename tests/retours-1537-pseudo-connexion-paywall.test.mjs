/* Elisa, 13 décembre, 15 h 37, trois captures sur ordinateur : « on voit pas le dispo, etc. » (le pseudo) ; « continuer sans compte avant
   le bloc déjà inscrit·e… enlève le bloc : ta progression reste sur l’appareil » (la connexion) ; « aérer un peu plus le paywall » (où un
   prénom très long filait sous le chat). Vu dans Chromium à 1 440 × 800, 1 440 × 780, 877 × 800 et 877 × 700. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const lire = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const app = lire('index.html'), css = lire('responsive.css');
const fonction = nom => { const i = app.indexOf(`function ${nom}(`); assert.ok(i >= 0, nom); return app.slice(i, app.indexOf('\n}\n', i) + 3); };
const bloc = css.slice(css.indexOf('/* Le paywall, plus aéré (15 h 37'), css.indexOf('/* L’onboarding en deux moitiés'));

test('le pseudo : « disponible » garde sa place sous le champ et revient en vue après chaque réponse de la base', () => {
  assert.match(bloc, /html\.lq\.rq-web #onboarding\.ob-vitrine \.ob-pseudo \.ps-etat:empty\{display:flex;visibility:hidden;min-height:1\.35em\}/);
  assert.match(fonction('psAfficher'), /if\(scope==='ob'&&typeof obChampEnVue==='function'&&typeof requestAnimationFrame==='function'\)requestAnimationFrame\(\(\)=>requestAnimationFrame\(obChampEnVue\)\);/);
});

test('la connexion : « Continuer sans compte » avant « Déjà inscrit·e », sans phrase dessous sur le web', () => {
  assert.ok(app.includes("      ${authReady?obSansCompteHTML():''}${typeof appWeb==='function'&&appWeb()&&authReady?obCompteWebAstuceHTML():''}\n      ${authReady?`<p class=\"ob-acc-legal\">${legalHtml}</p>`:''}"));
  const h = fonction('obSansCompteHTML');
  assert.match(h, /\(depuisCompte\|\|typeof appWeb==='function'&&appWeb\(\)\?'':'<p class="ob-sans-compte-note">'\+natifTexte\('Ta progression reste sur cet iPhone\. Tu pourras te connecter plus tard, dans Mon compte\.'\)\+'<\/p>'\)/,
    'sur l’iPhone et Android, la phrase reste');
  assert.ok(!h.includes('Le compte te sera demandé seulement pour t’abonner.'));
});

test('le paywall : plus d’espace entre les blocs, un prénom long passe à la ligne', () => {
  assert.match(bloc, /@media \(min-width:600px\)\{/);
  for (const r of ['.pw-plus{margin-top:22px}', '.pw-offres{gap:16px;margin-top:26px}', '.pw-frise{margin-top:18px}', '.pw-preuve{margin-top:18px}'])
    assert.ok(bloc.includes(`html.lq.rq-web #onboarding.ob-vitrine:not(.ob-fit-1) .ob-paywall:not(.is-sortie) ${r}`), r);   // 15 h 56 : seulement quand la page a la place
  assert.ok(bloc.includes('html.lq.rq-web #onboarding.ob-vitrine .ob-paywall .ob-title{overflow-wrap:anywhere}'));
});
