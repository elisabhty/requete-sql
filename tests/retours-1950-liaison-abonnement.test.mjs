/* 5 décembre, 19 h 50 (Elisa : « pourquoi tu fais pas la liaison avec les abonnements ? Il faut faire la liaison. ») : avec un
   compte connecté, RevenueCat connaît l'abonnement sous l'identifiant du compte (logIn) ; à la déconnexion, à la suppression du
   compte et quand on quitte un compte neuf pendant l'accueil : logOut. Sans compte, rien ne change. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const src = readFileSync(new URL('../achat.js', import.meta.url), 'utf8');
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
const UID = '53051ca0-0000-4523-ae6d-000000000001';

function monde({compte = null} = {}) {
  const appels = [];
  let id = '$RCAnonymousID:abc', actif = false;
  let tic = Date.parse('2026-12-05T18:00:00Z');
  const info = () => ({entitlements: {active: actif ? {premium: {}} : {}, all: {}}, requestDate: new Date(tic += 1000).toISOString()});
  const plugin = {
    configure: () => Promise.resolve(),
    getCustomerInfo: () => Promise.resolve({customerInfo: info()}),
    getOfferings: () => Promise.resolve({current: {availablePackages: []}}),
    checkTrialOrIntroductoryPriceEligibility: () => Promise.resolve({}),
    restorePurchases: () => Promise.resolve({customerInfo: info()}),
    logIn: ({appUserID}) => { appels.push(['logIn', appUserID]); id = appUserID; actif = true; return Promise.resolve({customerInfo: info(), created: false}); },
    logOut: () => { appels.push(['logOut']); id = '$RCAnonymousID:neuf'; actif = false; return Promise.resolve({customerInfo: info()}); },
    isAnonymous: () => Promise.resolve({isAnonymous: id.startsWith('$RCAnonymousID')}),
  };
  const store = {};
  const win = {
    Capacitor: {isNativePlatform: () => true, Plugins: {Purchases: plugin}},
    REQUETE_AUTH: compte ? {connecte: () => true, utilisateur: () => ({id: compte})} : {connecte: () => false, utilisateur: () => null},
  };
  const ctx = {window: win, localStorage: {getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; }},
    document: {visibilityState: 'visible', addEventListener() {}}, Promise, Error, Object, Number, String, JSON, Date, setTimeout};
  vm.runInNewContext(src.replace(/var RC_CLE_IOS = '[^']*';/, "var RC_CLE_IOS = 'appl_test';"), ctx);
  return {win, appels};
}
const attendre = () => new Promise(r => setTimeout(r, 20));

test('un compte déjà connecté au démarrage est donné à RevenueCat, une seule fois', async () => {
  const {win, appels} = monde({compte: UID});
  await attendre();
  assert.deepEqual(appels, [['logIn', UID]]);
  assert.equal(await win.REQUETE_ACHAT.lierCompte(UID), true);
  assert.deepEqual(appels, [['logIn', UID]], 'pas deux fois le même compte');
  assert.equal(win.REQUETE_ACHAT.actif(), true, 'l’abonnement du compte est reconnu');
});

test('sans compte, rien ne part ; un identifiant bizarre non plus', async () => {
  const {win, appels} = monde();
  await attendre();
  assert.equal(await win.REQUETE_ACHAT.lierCompte(''), false);
  assert.equal(await win.REQUETE_ACHAT.lierCompte('Rayan'), false);
  assert.deepEqual(appels, []);
  assert.equal(await win.REQUETE_ACHAT.delierCompte(), false, 'déjà anonyme : pas de logOut (RevenueCat le refuserait)');
  assert.deepEqual(appels, []);
});

test('se connecter rattache l’abonnement ; se déconnecter rend l’appareil anonyme', async () => {
  const {win, appels} = monde();
  await attendre();
  assert.equal(await win.REQUETE_ACHAT.lierCompte(UID), true);
  assert.equal(await win.REQUETE_ACHAT.delierCompte(), true);
  assert.deepEqual(appels, [['logIn', UID], ['logOut']]);
  assert.equal(win.REQUETE_ACHAT.actif(), false);
  assert.equal(await win.REQUETE_ACHAT.lierCompte(UID), true, 'reconnecté : de nouveau rattaché');
  assert.deepEqual(appels.at(-1), ['logIn', UID]);
});

test('l’appli appelle la liaison à l’ouverture du compte et la défait aux trois déconnexions', () => {
  assert.ok(html.includes("CS.user=u.id;CS.prog=M.createProgressionSync(o);CS.docs=M.createDocumentsSync(o);\n    try{localStorage.setItem(COMPTE_DERNIER,u.id);}catch(e){}\n    try{if(window.REQUETE_ACHAT&&typeof window.REQUETE_ACHAT.lierCompte==='function')window.REQUETE_ACHAT.lierCompte(u.id);}catch(e){}"));
  const sorties = html.split("await window.REQUETE_AUTH.signOut();}catch(e){}\n  try{if(window.REQUETE_ACHAT&&typeof window.REQUETE_ACHAT.delierCompte==='function')await window.REQUETE_ACHAT.delierCompte();}catch(e){}").length - 1;
  assert.equal(sorties, 3, 'déconnexion, suppression du compte, compte neuf quitté');
  assert.equal(html.split('await window.REQUETE_AUTH.signOut()').length - 1, 3, 'pas d’autre déconnexion oubliée');
  assert.ok(html.includes('<script src="achat.js?v=15"></script>') && sw.includes("'./achat.js?v=15'"));
});
