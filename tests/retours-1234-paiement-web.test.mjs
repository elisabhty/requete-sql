/* Elisa, 13 décembre, 12 h 34, sa capture de la fenêtre de paiement par carte (RevenueCat Web Billing) : « on peut améliorer
   l'ui ux de cette page ? ».
   La mise en page appartient à RevenueCat. Ce qui est à nous change :
   - les couleurs de l'appli (fond lavande, bouton jaune comme « Commencer », texte encre, accent violet, pilules), réglées aussi
     dans le tableau de bord RevenueCat (Requête Web › Apparence, thème « Custom ») avec l'icône de l'appli ;
   - la description du produit, affichée sous son nom ;
   - les textes, au tutoiement de l'appli : « 1 semaine d'essai gratuit » (et plus « 1 semaine essai gratuit »), « À payer
     aujourd'hui · 0 EUR », « Commencer mon essai gratuit », « Gratuit jusqu'au …, puis 44,99 EUR par an. Résilie avant cette
     date et tu ne paies rien. » ; à 12 h 47 (« fait juste un bloc »), les mentions sous le bouton tiennent en un seul paragraphe ;
   - plus d'écran « Paiement effectué » après un essai à 0 € : l'appli prend le relais tout de suite (skipSuccessPage).
   Les textes remplacés doivent exister chez RevenueCat et garder les mêmes {{variables}}, sinon la fenêtre afficherait des trous. */
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';

const lire = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const rc = lire('vendor/revenuecat/purchases.umd.js');

/* Le dictionnaire de RevenueCat qui contient ce texte (objet JSON à plat, clés pointées) */
function dico(repere) {
  const i = rc.indexOf(repere);
  assert.ok(i >= 0, repere);
  let a = i, p = 0;
  for (; a > 0; a--) { const c = rc[a]; if (c === '}') p++; else if (c === '{') { if (p === 0) break; p--; } }
  let b = a; p = 0;
  for (;; b++) { const c = rc[b]; if (c === '{') p++; else if (c === '}') { p--; if (p === 0) break; } }
  return JSON.parse(rc.slice(a, b + 1));
}
const RC_FR = dico('"product_info.free_trial_duration":"{{trialDuration}} essai gratuit"');
const RC_EN = dico('"product_info.free_trial_duration":"Try free for {{trialDuration}}"');
const variables = t => [...String(t).matchAll(/\{\{(\w+)\}\}/g)].map(m => m[1]).sort();

async function acheterSimule(langue = 'fr') {
  const vu = [];
  const ci = actif => ({entitlements: {active: actif ? {premium: {isActive: true, productIdentifier: 'fr.requete.web.annuel', periodType: 'trial', expirationDate: new Date(Date.now() + 864e5), willRenew: true}} : {}, all: {}}, managementURL: null});
  let actif = false;
  const prod = (id, m, t) => ({identifier: id, price: {amountMicros: m, currency: 'EUR', formattedPrice: '44,99 €'},
    defaultSubscriptionOption: {base: {pricePerWeek: {amountMicros: 865000, currency: 'EUR', formattedPrice: '0,87 €'}}}, freeTrialPhase: t ? {period: {number: 1, unit: 'week'}, cycleCount: 1} : null});
  const inst = {getCustomerInfo: async () => ci(actif), changeUser: async () => ci(actif),
    getOfferings: async () => ({current: {availablePackages: [{packageType: '$rc_annual', webBillingProduct: prod('fr.requete.web.annuel', 44990000, true)}, {packageType: '$rc_weekly', webBillingProduct: prod('fr.requete.web.hebdo', 5990000, false)}]}}),
    purchase: async o => { vu.push(o); actif = true; return {customerInfo: ci(true)}; }};
  const store = new Map();
  const ctx = {__rqWeb: true, setTimeout, clearTimeout, Promise, JSON, Date, Math, String, Number,
    Purchases: {ErrorCode: {UserCancelledError: 1}, Purchases: {configure: () => inst}},
    REQUETE_AUTH: {web: true, connecte: () => true, utilisateur: () => ({id: '11111111-2222-4333-8444-555555555555', email: 'e@exemple.fr'})},
    REQUETE_LANGUE: {code: langue},
    localStorage: {getItem: k => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v))},
    document: {addEventListener() {}, createElement: () => ({}), head: {appendChild() {}}, visibilityState: 'visible'}, addEventListener() {}};
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(lire('achat-web.js'), ctx);
  await new Promise(ok => setTimeout(ok, 30));
  assert.equal(await ctx.REQUETE_ACHAT.acheter('an'), true);
  return JSON.parse(JSON.stringify(vu[0], (k, v) => (k === 'rcPackage' ? v.packageType : v)));
}

test('la fenêtre de paiement aux couleurs de l’appli, avec la description du produit, sans écran « Paiement effectué »', async () => {
  const o = await acheterSimule();
  assert.equal(o.rcPackage, '$rc_annual');
  assert.deepEqual(o.brandingAppearanceOverride, {color_page_bg: '#EEEAFF', color_product_info_bg: '#EEEAFF', color_form_bg: '#FFFFFF',
    color_buttons_primary: '#FFC83D', color_buttons_primary_text: '#1B1640', color_accent: '#6A4DF4', shapes: 'pill', show_product_description: true});
  assert.equal(o.skipSuccessPage, true, 'l’appli prend le relais tout de suite');
  assert.equal(o.selectedLocale, 'fr');
  assert.equal(o.customerEmail, 'e@exemple.fr', 'l’e-mail du compte déjà rempli');
  /* Les réglages d’apparence sont ceux que RevenueCat connaît */
  const defauts = rc.match(/\{color_buttons_primary:"#576CDB",[^}]*\}/);
  assert.ok(defauts, 'les réglages par défaut de RevenueCat');
  for (const k of Object.keys(o.brandingAppearanceOverride)) assert.ok(defauts[0].includes(k + ':'), k);
  assert.ok(rc.includes('skipSuccessPage:n.skipSuccessPage') && rc.includes('customTranslations:e.labelsOverride'), 'des options lues par RevenueCat');
});

test('les textes : ceux de RevenueCat, mêmes variables, au tutoiement, l’essai, le 0 € et la résiliation en avant', async () => {
  const {labelsOverride: T} = await acheterSimule();
  assert.deepEqual(Object.keys(T).sort(), ['en', 'fr']);
  for (const [lg, RC] of [['fr', RC_FR], ['en', RC_EN]]) {
    for (const [k, v] of Object.entries(T[lg])) {
      assert.ok(k in RC, `${lg} ${k} existe chez RevenueCat`);
      assert.deepEqual(variables(v), variables(RC[k]), `${lg} ${k} : mêmes {{variables}}`);
    }
  }
  const fr = T.fr;
  assert.equal(fr['product_info.free_trial_duration'].replace('{{trialDuration}}', '1 semaine'), '1 semaine d’essai gratuit');
  assert.equal(fr['product_info.total_due_today'], 'À payer aujourd’hui');
  assert.equal(fr['pricing_table.total_due_today'], 'À payer aujourd’hui');
  assert.equal(fr['payment_entry_page.button_start_trial'], 'Commencer mon essai gratuit', 'comme le bouton du paywall');
  assert.equal(fr['payment_entry_page.trial_subscription_terms_info']
    .replace('{{renewalDate}}', '20 déc. 2026').replace('{{price}}', '44,99 EUR').replace('{{perFrequency}}', 'par an'),
    'Gratuit jusqu’au 20 déc. 2026, puis 44,99 EUR par an, renouvelé automatiquement. Résilie avant cette date et tu ne paies rien. Paiement sécurisé.',
    'la date et le renouvellement automatique dits clairement');
  /* 12 h 47, Elisa, sa capture des trois lignes sous le bouton : « fait juste un bloc ». Tout tient dans la première ligne ; les
     deux autres sont vides. Un texte vide retombe sur la langue par défaut (fr, vide aussi), et RevenueCat ne montre
     subscription_info que s’il n’est pas vide. */
  assert.equal(fr['payment_entry_page.subscription_terms_info'].replace('{{appName}}', 'Requête'),
    'En t’abonnant, tu autorises Requête à te facturer selon ses conditions. L’abonnement se renouvelle automatiquement, résiliable à tout moment. Paiement sécurisé.');
  for (const lg of ['fr', 'en']) {
    assert.equal(T[lg]['payment_entry_page.subscription_info'], '', `${lg} : plus de deuxième ligne`);
    assert.equal(T[lg]['payment_entry_page.payment_step_title'], '', `${lg} : plus de troisième ligne`);
    for (const k of ['trial_subscription_terms_info', 'subscription_terms_info', 'subscription_terms_info_without_app_name'])
      assert.match(T[lg]['payment_entry_page.' + k], /automati.*(Paiement sécurisé|Secure payment)\.$/, `${lg} ${k} : tout dans un bloc`);
  }
  assert.ok(rc.includes('a(b)&&!a(k)&&De(Fe)'), 'RevenueCat saute la ligne subscription_info vide');
  assert.ok(rc.includes('return(n==null?void 0:n.translate(e,r))||(i==null?void 0:i.translate(e,r))||""'), 'un texte vide reste vide');
  assert.equal(fr['product_info.cancel_anytime'], 'Résiliable à tout moment');
  assert.equal(fr['payment_entry_page.express_checkout_divider'], 'OU PAR CARTE', 'pas « payer » quand on ne paie rien');
  assert.equal(fr['loading_page.processing_payment'], 'Validation en cours');
  for (const [k, v] of Object.entries(fr)) {
    assert.doesNotMatch(v, /\b(vous|votre|vos|Veuillez)\b/i, `${k} : tutoiement`);
    assert.doesNotMatch(v, /'/, `${k} : apostrophe typographique`);
  }
  assert.equal(T.en['payment_entry_page.button_start_trial'], 'Start my free trial');
  assert.equal(T.en['product_info.total_due_today'], 'Due today');
  const en = await acheterSimule('en');
  assert.equal(en.selectedLocale, 'en');
});

test('la nouvelle version du fichier part sur le site', () => {
  assert.ok(lire('index.html').includes('<script src="achat-web.js?v=5"></script>'));
  assert.ok(lire('sw.js').includes("'./achat-web.js?v=5',"));
  assert.ok(lire('achat-web.js').includes("13 décembre, Elisa (capture de la fenêtre de paiement) : « on peut améliorer l'ui ux de cette page ? »"));
});
