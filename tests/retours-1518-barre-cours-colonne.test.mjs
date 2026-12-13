/* Elisa, 13 décembre, 15 h 18, deux captures (le paywall et un cours en vidéo, sa fenêtre d’environ 880 px de large) :
   « ref 1 : le cours passe devant ; ref 2 : on peut prendre la largeur jusqu’au bouton jaune, sinon ça fait chelou ; quand on rentre
   dans l’appli, c’est pas encore top au niveau de l’UI UX ».
   Vu dans Chromium à 760, 877, 1 100 et 1 440 px de large : la barre étroite à gauche, le menu complet, le cours en plein écran, les
   pages de l’onboarding à la largeur du bouton jaune, la connexion en carte. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const css = readFileSync(new URL('../responsive.css', import.meta.url), 'utf8');
const bloc = (q, depuis = 0) => {
  const i = css.indexOf(`${q}{`, depuis); assert.ok(i >= 0, q);
  for (let k = css.indexOf('{', i), n = 0; k < css.length; k++) {
    if (css[k] === '{') n++;
    else if (css[k] === '}' && !--n) return css.slice(css.indexOf('{', i) + 1, k);
  }
};

test('de 720 à 1 023 px : une barre étroite à gauche, les icônes et leur nom dessous', () => {
  const b = bloc('@media (min-width:720px) and (max-width:1023px)');
  assert.match(b, /html\.lq\.rq-web\{--rq-side:92px;--tabbar-h:0px/);
  assert.match(b, /html\.lq\.rq-web #app>\.stage\{margin-left:var\(--rq-side\)\}/);
  assert.match(b, /html\.lq\.rq-web #app>\.tabbar\.tabbar\{\s*top:0;bottom:0;left:0;right:auto;width:var\(--rq-side\);/);
  assert.match(b, /html\.lq\.rq-web #app>\.tabbar \.tab\{\s*flex:none!important;flex-direction:column;/, 'l’icône, puis le nom dessous');
  assert.match(b, /\.tab-label\{display:block;max-width:none;height:auto!important;min-height:0!important;line-height:1\.15;text-align:center;white-space:nowrap\}/);
  assert.match(b, /html\.lq\.rq-web #app>\.tabbar\.tabbar::after\{content:none\}/, 'pas de nom de l’appli à côté du logo, trop étroit');
  assert.match(b, /html\.lq\.rq-web body\.in-lesson #app>\.stage\{margin-left:0\}/, 'pendant un cours, la barre s’efface');
  assert.ok(css.includes('@media (min-width:1024px) and (max-width:1179px){'), 'le menu complet dès 1 024 px');
  assert.ok(!css.includes('@media (min-width:900px) and (max-width:1179px)'));
});

test('le cours en vidéo prend toute la fenêtre dans un navigateur, la vidéo au milieu', () => {
  const b = bloc('@media (min-width:600px) and (min-height:501px)', css.indexOf('/* Le cours en vidéo (15 h 18'));
  assert.match(b, /html\.lq\.rq-web \.lv\{top:0;bottom:0;left:0;right:0;width:auto;margin:0;border-radius:0;box-shadow:none;/);
  assert.match(b, /padding-left:max\(var\(--safe-area-inset-left,0px\),calc\(\(100% - 760px\) \/ 2\)\)/, 'les commandes à leur largeur, 760 px au plus');
});

test('les pages de l’onboarding à la largeur du bouton jaune, sur toutes les tailles du web', () => {
  const b = bloc('@media (min-width:600px)', css.indexOf('/* La colonne de l’onboarding (15 h 03'));
  assert.match(b, /html\.lq\.rq-web #onboarding\.ob-vitrine \.ob-screen\{max-width:min\(560px,calc\(480px \/ var\(--obz,1\)\)\)\}/,
    '480 px à l’écran, comme le bouton (qui ne change pas d’échelle)');
  assert.match(css, /html\.lq #onboarding \.ob-foot\{padding-left:max\(24px,calc\(\(100% - 480px\) \/ 2\)\)!important;/, 'le bouton : 480 px');
});
