/* Elisa, 4 décembre, 0 h 44 : l’appli Android est publiée, mais les statistiques n’en montraient aucune. Toute appli installée
   était notée « ios » (p:natif?'ios':'web'). L’installation et l’ouverture du jour disent maintenant « android », « ios » ou « web »,
   comme les réponses de l’accueil. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const app = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const debut = app.indexOf('function statOuverture(){');
const corps = app.slice(debut, app.indexOf('\n}\n', debut) + 2);

const plateforme = (natif, android) => {
  const appels = [];
  const ctx = vm.createContext({
    statActif: () => true, appliNative: () => natif, appAndroid: () => android, statJour: () => '2026-12-04', statVersion: () => 'v3168',
    statUneFois: (type, cle, v, d) => appels.push([type, d]), stat: () => {}, streakJours: () => 0, statReponsesRattraper: () => {},
    localStorage: {getItem: () => null, setItem: () => {}}, STAT_SERIE: 'serie'
  });
  vm.runInContext(corps + '\nstatOuverture();', ctx);
  return appels;
};

test('l’installation et l’ouverture disent la bonne plateforme', () => {
  for (const [natif, android, p] of [[true, true, 'android'], [true, false, 'ios'], [false, false, 'web']]) {
    const appels = plateforme(natif, android);
    assert.deepEqual(appels.map(([t]) => t), ['installation', 'ouverture']);
    for (const [, d] of appels) assert.equal(d.p, p);
  }
  assert.ok(!app.includes("p:natif?'ios':'web'"), 'plus d’appli Android notée « ios »');
});
