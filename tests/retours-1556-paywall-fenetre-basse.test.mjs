/* Elisa, 13 décembre, 15 h 56 : sa capture du paywall dans une fenêtre basse (environ 1 210 × 565), sans un mot : la frise de l’essai
   cachée sous le bouton jaune, la preuve aussi ; la page ne tenait plus, même à sa plus petite échelle, et défilait sans le montrer.
   Vu dans Chromium à 1 210 × 565, 1 210 × 650, 1 440 × 800 et 1 440 × 900 : tout tient, sans défilement. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const css = readFileSync(new URL('../responsive.css', import.meta.url), 'utf8');
const app = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

test('le panneau de gauche dès 620 px de haut ; plus bas, la page seule et le paywall sur deux colonnes', () => {
  assert.ok(app.includes("const OB_COTE_MQ='(min-width:1024px) and (min-height:620px)';"));
  assert.ok(css.includes('@media (min-width:1024px) and (min-height:620px){\n  html.lq.rq-web{--ob-cote:clamp(360px,40vw,620px)}'));
  assert.ok(!css.includes('(min-width:1024px) and (min-height:560px)'));
});

test('le paywall : l’espace en plus seulement quand la page a la place ; la preuve n’est pas répétée à côté du panneau', () => {
  assert.ok(css.includes('html.lq.rq-web #onboarding.ob-vitrine:not(.ob-fit-1) .ob-paywall:not(.is-sortie) .pw-offres{gap:16px;margin-top:26px}'));
  assert.ok(!/#onboarding\.ob-vitrine \.ob-paywall:not\(\.is-sortie\) \.pw-offres\{gap:16px/.test(css), 'plus d’espace imposé quand la page se resserre');
  assert.ok(css.includes('  html.lq.rq-web #onboarding.ob-vitrine.ob-cote-on .ob-paywall .pw-preuve{display:none}'));
});

test('le bouton jaune à hauteur fixe seulement dans une fenêtre d’au moins 720 px de haut', () => {
  const i = css.indexOf('@media (min-width:1024px) and (min-height:720px){');
  assert.ok(i > 0 && css.slice(i, css.indexOf('}\n', i)).includes('.ob-foot:not(.is-sans-bouton){min-height:calc(clamp(34px,6.6vh,58px) + 160px)'));
});
