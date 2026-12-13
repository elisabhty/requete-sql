/* Elisa, 13 décembre, 15 h 30 : sa capture de l’étape 11 (« 1 000+ personnes apprécient Requête ») sur ordinateur, sans un mot : le
   haut du visage de Sofia B. coupé, les yeux sous le bord de la carte. La photo, plus large que haute sur un écran large, n’en
   montrait qu’une bande et le lecteur en couvre le bas ; le cadrage fixe (50 %, 13 h 43) tombait sur la bouche. Dans un navigateur,
   il se calcule maintenant à chaque taille de la carte. Vu dans Chromium à 1 440 × 900, 1 440 × 780, 1 280 × 680 et 877 × 800. */
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';

const app = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const fonction = nom => { const i = app.indexOf(`function ${nom}(`); assert.ok(i >= 0, nom); return app.slice(i, app.indexOf('\n}\n', i) + 3); };

test('le visage au milieu de ce qui reste visible au-dessus du lecteur', () => {
  const essai = (W, H, voixTop) => {
    const img = {naturalWidth: 640, naturalHeight: 640, style: {}};
    const ph = {clientWidth: W, clientHeight: H, querySelector: s => s === '.ob-tv-img' ? img : {offsetTop: voixTop}};
    const ctx = vm.createContext({document: {querySelector: () => ph}, appWeb: () => true, Math});
    vm.runInContext('const OB_TV_VISAGE=.35;' + fonction('obTvCadrer') + ';obTvCadrer();', ctx);
    const y = -parseFloat(img.style.objectPosition.split(' ')[1]);
    const D = 640 * Math.max(W / 640, H / 640);
    return {haut: y / D, bas: (y + voixTop) / D};   // la part de la photo visible au-dessus du lecteur
  };
  for (const [W, H, v] of [[419, 273, 190], [445, 220, 138], [504, 190, 108], [419, 249, 166]]) {
    const r = essai(W, H, v);
    assert.ok(r.haut < .29 && r.bas > .44, `${W} × ${H} : les yeux (30 %) et la bouche (45 %) visibles (${r.haut.toFixed(2)} à ${r.bas.toFixed(2)})`);
  }
  /* La photo ne sort jamais de la carte : décalage entre 0 et le bas de la photo */
  const img = {naturalWidth: 640, naturalHeight: 640, style: {}};
  const ph = {clientWidth: 400, clientHeight: 420, querySelector: s => s === '.ob-tv-img' ? img : {offsetTop: 330}};
  vm.runInContext('const OB_TV_VISAGE=.35;' + fonction('obTvCadrer') + ';obTvCadrer();', vm.createContext({document: {querySelector: () => ph}, appWeb: () => true, Math}));
  assert.equal(img.style.objectPosition, '50% 0px', 'une carte presque carrée : la photo depuis le haut');
});

test('dans un navigateur seulement, et à chaque taille de la carte', () => {
  assert.match(fonction('obTvCadrer'), /if\(!\(typeof appWeb==='function'&&appWeb\(\)\)\)return;/, 'l’app iPhone et Android gardent leur cadrage');
  const b = fonction('obTemoinsBrancher');
  assert.match(b, /t\.ro=new ResizeObserver\(\(\)=>obTvCadrer\(\)\);t\.ro\.observe\(ph\);/);
  assert.match(fonction('obTemoinsCouper'), /if\(obTv&&obTv\.ro\)\{try\{obTv\.ro\.disconnect\(\);\}catch\(e\)\{\}obTv\.ro=null;\}/);
});
