/* Elisa, 13 décembre, 12 h 17, sa capture du paywall : « est-tu sure que c’est lisible sur telephone ».
   Non : la frise de l’essai, ajoutée sous les offres, rendait la page plus haute, et la page entière rapetissait pour tenir. Mesuré
   dans Chromium (taille de texte à l’écran = taille × échelle) :
     iPhone 15 (393 × 852) : échelle 0,972 avant la frise ; 0,866 avec (petits textes à 10,4 px) ; 0,967 maintenant (11,6 px ; la
       frise : 11,6 et 13,1 px).
     iPhone SE (375 × 667) : 0,86 avant ; 0,80 avec (frise à 8,4 px) ; 0,86 maintenant (frise : 10,3 et 11,6 px).
     iPhone 15 dans Safari (390 × 664) : 0,86 avant ; la page défilait avec ; 0,854 maintenant, sans défiler.
   Sur un téléphone (moins de 900 px de large), la frise passe dans la carte de l’annuelle, à la place des trois repères, en étapes
   d’une ligne : « Aujourd’hui · 0 € », « 18 déc. · On te prévient », « 20 déc. · 44,99 € / an ». Les grands écrans gardent la frise
   sous les offres et les repères. */
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';

const lire = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const app = lire('index.html'), css = lire('onboarding-vitrine.css');
const fn = name => { const i = app.indexOf(`function ${name}(`); assert.ok(i >= 0, name); const j = app.indexOf('\n}\n', i); return app.slice(i, j + 3); };
const cut = (a, b) => { const i = app.indexOf(a); assert.ok(i >= 0, a); const j = app.indexOf(b, i + a.length); return app.slice(i, j + b.length); };
const nb = x => String(x).replace(/&nbsp;/g, ' ').replace(/[  ]/g, ' ');
const court = n => { const d = new Date(); d.setDate(d.getDate() + n); return nb(d.toLocaleDateString('fr-FR', {day: 'numeric', month: 'short'})); };

function carte(rappel) {
  const ctx = vm.createContext({window: {}, Date, Math, Object, String, Number});
  vm.runInContext(`function obLangue(){return null;}function obLoc(){return 'fr-FR';}function obNt(){return '';}
    function obOffreInfo(){return {zero:'0&nbsp;€'};}function obPrixTexte(k){return '44,99 €';}function obEssaiRappelPrevu(){return ${rappel};}`
    + fn('obPh') + fn('obEssaiJours') + fn('obDateCourte') + cut('const PW_FRISE_ICO={', '\n};') + fn('obCarteFriseHTML'), ctx);
  return nb(ctx.obCarteFriseHTML({n: 1, unite: 'semaine'}));
}

test('dans la carte de l’annuelle : des étapes d’une ligne', () => {
  const h = carte(true);
  assert.ok(h.startsWith('<span class="pw-o-frise"><span class="pw-of-t">Profite de ton essai <em>sans pression</em></span><span class="pw-of-l">'), 'des span : on est dans un bouton');
  assert.ok(h.includes('<span class="pw-of-q">Aujourd’hui</span></span><b>0 €</b></span>'));
  assert.ok(h.includes(`<span class="pw-of-q">${court(5)}</span></span><b>On te prévient</b></span>`));
  assert.ok(h.includes(`<span class="pw-of-q">${court(7)}</span></span><b>44,99 € / an</b></span>`));
  assert.ok(!/<(div|p|ol|li)\b/.test(h), 'rien d’interdit dans un bouton');
  const s = carte(false);
  assert.ok(s.includes('<span class="pw-of-q">Pendant l’essai</span></span><b>Résiliable</b></span>') && !s.includes('On te prévient'), 'sans rappel possible, rien de promis');
  assert.ok(app.includes("${essaiAn&&etatPrix==='oui'&&obEssaiConnu('an')?obCarteFriseHTML(essaiAn):''}`,"));
});

test('à l’écran : sur un téléphone, la frise dans la carte et plus sous les offres ; les grands écrans comme avant', () => {
  const i = css.indexOf('@media (max-width:899px){\n  html #onboarding.ob-vitrine .pw-offre.is-an:has(.pw-o-frise) .pw-o-plus{display:none}');
  assert.ok(i > 0);
  const bloc = css.slice(i, css.indexOf('\n}', i));
  assert.ok(bloc.includes('html #onboarding.ob-vitrine .pw-o-frise{display:block}') && bloc.includes('html #onboarding.ob-vitrine .ob-paywall:has(.pw-o-frise)>.pw-frise{display:none}'));
  assert.ok(css.includes('html #onboarding.ob-vitrine .pw-o-frise{grid-area:x;display:none;'), 'hors téléphone : cachée, les repères restent');
  for (const r of ['html #onboarding.ob-vitrine .pw-of-q{overflow:hidden;color:var(--v-ink-2);font:600 12px/1.2 var(--v-ui);white-space:nowrap;text-overflow:ellipsis}',
    'html #onboarding.ob-vitrine .pw-of-e b{color:var(--v-ink);font:800 13.5px/1.2 var(--v-ui);white-space:nowrap}', 'html #onboarding.ob-vitrine .pw-of-e.is-fait b{color:#0E8A4F}'])
    assert.ok(css.includes(r), r);
  assert.ok(app.includes('<link rel="stylesheet" href="onboarding-vitrine.css?v=93">') && lire('sw.js').includes("'./onboarding-vitrine.css?v=93',"));
  const en = lire('langue-en.js');
  assert.ok(en.includes('"On te prévient": "We remind you"') && en.includes('"{prix} / an": "{prix} / year"'));
});
