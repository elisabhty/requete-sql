/* Elisa, 13 décembre, 16 h 09 : « oui compte obligatoire » (s’abonner sur le web demande un compte, pas d’achat anonyme), puis 16 h 10 :
   « enlève du coup le continuer sans compte ». Sur le web, la page de connexion ne propose plus « Continuer sans compte » ; l’app
   iPhone et Android le gardent ; depuis Mon compte, « Plus tard » reste. */
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';

const app = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const src = app.slice(app.indexOf('function obSansCompteHTML(){'), app.indexOf('\nfunction obPasserConnexion(){'));

const html = ({web, onboarded = false, entree = 'welcome', raison = ''}) => {
  const ctx = vm.createContext({natifTexte: x => x, appWeb: () => web, state: {onboarded}, obEntry: entree, obAuthBusy: false, obCompteRaison: raison});
  vm.runInContext(src + ';this.h=obSansCompteHTML;', ctx);
  return ctx.h();
};

test('sur le web, plus de « Continuer sans compte » pendant l’onboarding', () => {
  assert.equal(html({web: true}), '');
  assert.ok(html({web: false}).includes('>Continuer sans compte</button>'), 'l’app iPhone et Android le gardent');
  assert.ok(html({web: true, onboarded: true, entree: 'account'}).includes('>Plus tard</button>'), 'depuis Mon compte : « Plus tard »');
  assert.ok(html({web: true, raison: 'achat'}).includes('>Revenir aux offres</button>'), 'ouverte pour payer : retour aux offres');
});
