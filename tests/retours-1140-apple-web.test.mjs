/* Elisa, 13 décembre, 11 h 40, sa capture de la page du compte dans le navigateur (seul « Continuer avec Google ») : « pouvoir se
   connecter avec apple car sur mon appli comment les gens vont faire le lien et qu’est ce qu’on peut mettre d’autre comme connexion
   sur ordi de pratique ».
   - Apple Developer : l’identifiant de services « fr.requete.web » (Sign in with Apple, App ID principal fr.requete.app, domaine
     requeteapp.com, retours https://requeteapp.com/connexion-retour.html et celui de Supabase). Supabase : Apple › Client IDs :
     fr.requete.app,fr.requete.web. Rattaché à l’App ID de l’appli, il donne le même identifiant Apple que l’iPhone : le même compte
     Requête, le même parcours, le même abonnement (RevenueCat suit l’identifiant du compte).
   - connexion.js : APPLE_WEB = 'fr.requete.web' ; la page du compte du navigateur propose Apple puis Google.
   - Sous les boutons, dans le navigateur seulement : « Déjà inscrit·e sur ton téléphone ? Choisis le même compte que dans l’appli :
     ton parcours et ton abonnement te suivent. » (Mon compte, dans l’appli, dit « Compte connecté avec Apple » ou « … Google ».) */
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {webcrypto} from 'node:crypto';

const lire = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const app = lire('index.html');

function monter() {
  const ctx = {
    __rqWeb: true, localStorage: {getItem: () => null, setItem() {}, removeItem() {}}, fetch: () => Promise.resolve({ok: true, status: 200, json: () => Promise.resolve({})}),
    crypto: webcrypto, TextEncoder, Uint8Array, Promise, JSON, Math, Date, Number, String, Array, Error, Object, encodeURIComponent, setTimeout, clearTimeout, setInterval, clearInterval,
    screen: {width: 1280, height: 800}, open: () => ({location: {}}), addEventListener() {}, removeEventListener() {},
    document: {createElement: () => ({}), head: {appendChild() {}}}, CustomEvent: class { constructor(t) { this.type = t; } }, dispatchEvent: () => {},
    JEU_SB: 'https://exemple.supabase.co', JEU_SB_KEY: 'sb_publishable_test'
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(lire('connexion.js'), ctx);
  return ctx.REQUETE_AUTH;
}

test('dans le navigateur : « Continuer avec Apple » (fr.requete.web), puis Google', () => {
  const c = lire('connexion.js');
  assert.ok(c.includes("  var APPLE_WEB = 'fr.requete.web';") && c.includes('  var WEB_GOOGLE = true;'));
  assert.ok(c.includes("var o = {clientId: APPLE_WEB, scope: 'name email', redirectURI: RETOUR, usePopup: true,"), 'la fenêtre d’Apple, retour sur connexion-retour.html');
  const A = monter();
  assert.deepEqual([...A.fournisseurs], ['apple', 'google'], 'Apple d’abord, comme dans l’appli');
  assert.equal(A.web, true);
  assert.ok(app.includes("const OB_PROVIDERS=[['apple','Apple'],['google','Google'],['email','un e-mail']];"));
  assert.ok(app.includes('<script src="connexion.js?v=8"></script>') && lire('sw.js').includes("'./connexion.js?v=8',"));
});

test('le lien avec le téléphone, dit sous les boutons (navigateur seulement)', () => {
  /* 13 décembre, 15 h 37 : après « Continuer sans compte » (retours-1537) */
  assert.ok(app.includes("      ${authReady?obSansCompteHTML():''}${typeof appWeb==='function'&&appWeb()&&authReady?obCompteWebAstuceHTML():''}"));
  const ctx = vm.createContext({});
  const i = app.indexOf('function obCompteWebAstuceHTML('), j = app.indexOf('\n}\n', i);
  vm.runInContext(app.slice(i, j + 3), ctx);
  /* 11 h 55 : « sur l’application » (retours-1155-compte-titre) */
  assert.equal(ctx.obCompteWebAstuceHTML(), '<p class="ob-acc-astuce"><i aria-hidden="true">📱</i><span><b>Déjà inscrit·e sur l’application&nbsp;?</b> Choisis le même compte&nbsp;: ton parcours et ton abonnement te suivent.</span></p>');
  assert.ok(app.includes('Compte connecté avec ${four}.'), 'Mon compte, dans l’appli, dit avec quoi on est connecté');
  const css = lire('onboarding-vitrine.css');
  assert.ok(css.includes('html #onboarding.ob-vitrine .ob-acc-astuce{display:flex;align-items:flex-start;gap:9px;max-width:360px;margin:12px auto 0;'));
  assert.ok(lire('langue-en.js').includes('"<1>Déjà inscrit·e sur l’application ?</1> Choisis le même compte : ton parcours et ton abonnement te suivent.": "<1>Already signed up in the app?</1> Pick the same account: your path and your subscription come with you."'));
});
