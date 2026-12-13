/* Elisa, 13 décembre, 12 h 03, sa capture du paywall sur un ordinateur (la colonne du téléphone serrée au milieu de l’écran, tous
   les paliers de resserrement appliqués) : « on ne peut pas adapter le paywall à la taille de l’écran ? ».
   Sur un écran de 900 px de large et plus, le paywall passe sur deux colonnes, sans toucher à sa page : à gauche l’étiquette, le titre
   et le chat, les trois avantages, la preuve sociale ; à droite les deux offres et la frise de l’essai ; le bouton et les mentions
   dessous, au centre. Le téléphone ne change pas, ni l’offre de bienvenue.
   Vérifié dans Chromium : 1237 × 742 (sa capture) : échelle 1,12 sans palier, au lieu de 0,86 avec les cinq ; 1440 × 900 et
   1024 × 768 : 1,12 ; 900 × 640 : 0,985, sans palier ; 393 × 852 et 375 × 667 : comme avant. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const css = readFileSync(new URL('../onboarding-vitrine.css', import.meta.url), 'utf8');
const app = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

test('écran large : deux colonnes (ce qu’on obtient, ce qu’on choisit), le bouton dessous', () => {
  /* 13 décembre, 14 h 11 : sauf dans un navigateur d’ordinateur, où le panneau de gauche est là (ob-cote-on, retours-1411) */
  const i = css.indexOf('@media (min-width:900px){\n  html #onboarding.ob-vitrine:not(.ob-cote-on) .ob-screen.ob-paywall:not(.is-sortie){');
  assert.ok(i > 0, 'à partir de 900 px, hors offre de bienvenue');
  const bloc = css.slice(i, css.indexOf('\n}', i));
  assert.ok(bloc.includes('display:grid;max-width:900px;grid-template-columns:minmax(0,1fr) minmax(0,1fr);column-gap:40px;align-content:center;'));
  assert.ok(bloc.includes('grid-template-areas:"top top" "hero offres" "plus offres" "preuve frise" "msg msg"'));
  for (const r of ['>.pw-hero{grid-area:hero;align-self:end}', '>.pw-plus{grid-area:plus;align-self:start}',
    '>:is(.pw-offres,.pw-attente,.pw-tel){grid-area:offres;align-self:center;margin-top:14px}', '>.pw-frise{grid-area:frise;align-self:start}',
    '>.pw-preuve{grid-area:preuve;align-self:center;margin-top:16px}', '>.ob-compte-msg{grid-area:msg}'])
    assert.ok(bloc.includes(r), r);
  /* La page elle-même ne change pas : ses blocs, dans le même ordre (le téléphone les empile toujours) */
  assert.ok(app.includes('<ul class="pw-plus">') && app.includes('<div class="pw-offres" role="radiogroup" aria-label="Choisis ton offre">${carteAn}${carteSe}</div>${essaiAn&&obEssaiConnu(\'an\')?obPaywallFriseHTML(o,essaiAn):\'\'}'));
  assert.ok(app.includes('<link rel="stylesheet" href="onboarding-vitrine.css?v=93">'));
});
