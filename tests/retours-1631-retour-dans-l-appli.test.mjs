/* Elisa, 13 décembre, 16 h 31 : « tu peux rentrer dans l’appli ? ». De retour sur le site sans être connectée (l’onboarding déjà fait),
   elle tombait sur le paywall de la garde (et, le temps que le paiement se charge, sur « Continue sur ton téléphone » et
   « Télécharger l’appli ») ; la connexion n’y était qu’un petit lien, « Mon compte ». Avec le compte obligatoire (16 h 09) : la page
   de connexion d’abord, sans « Retour » ni « Plus tard » ; connectée, l’appli si l’abonnement suit le compte, sinon le paywall.
   Vu dans Chromium, connexion et abonnement simulés (abonnée : l’accueil ; pas abonnée : le paywall). */
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';

const app = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const fonction = nom => { const i = app.indexOf(`function ${nom}(`); assert.ok(i >= 0, nom); return app.slice(i, app.indexOf('\n}', i) + 2); };

test('la page de connexion devant l’appli, dans le navigateur, sans compte connecté', () => {
  const run = ({web = true, onboarded = true, mode = 'guest', apercu = false}) => {
    const ctx = vm.createContext({appWeb: () => web, obAuthReady: () => true, obAchatPret: () => true, state: {onboarded, accountMode: mode}, obApercu: apercu});
    vm.runInContext(fonction('obCompteWeb') + fonction('obCompteBloque') + ';this.b=obCompteBloque();', ctx);
    return ctx.b;
  };
  assert.equal(run({}), true, 'de retour, sans compte : la connexion');
  assert.equal(run({mode: 'connected'}), false, 'connectée : la garde de l’abonnement décide');
  assert.equal(run({onboarded: false}), false, 'pendant l’onboarding : la page du compte a son « Retour »');
  assert.equal(run({web: false}), false, 'l’app iPhone et Android ne changent pas');
});

test('ni « Plus tard » ni « Continuer sans compte » devant l’appli', () => {
  assert.match(fonction('obSansCompteHTML'), /if\(typeof obCompteBloque==='function'&&obCompteBloque\(\)\)return '';/);
});

test('plus d’éclair de « Continue sur ton téléphone » pendant que le paiement se charge', () => {
  const f = fonction('obPrixEtat');
  const etat = (readyState, achat) => {
    const ctx = vm.createContext({window: {REQUETE_ACHAT: achat}, document: {readyState}, appWeb: () => true, obAppIphone: () => false, obEssaiAndroid: () => false});
    vm.runInContext(f + ';this.e=obPrixEtat();', ctx);
    return ctx.e;
  };
  assert.equal(etat('interactive', undefined), 'attente', 'la page se charge encore : les offres arrivent');
  assert.equal(etat('complete', undefined), 'telephone', 'la page chargée sans paiement : le téléphone');
  assert.equal(etat('complete', {acheter() {}, prixEtat: () => 'oui'}), 'oui');
  assert.match(fonction('obGardeDemarrer'), /if\(typeof appWeb==='function'&&appWeb\(\)\)try\{obPaywallPrix\(\);\}catch\(e\)\{\}/, 'le paywall en attente se repeint quand le paiement arrive');
  assert.ok(app.includes("window.addEventListener('load',()=>{try{if(!obAchatPret())obPaywallPrix();}catch(e){}});"));
});
