/* Elisa, 13 décembre, 11 h 17, avec une maquette de paywall : « faire un mixe avec le commentaire pour donner envie le plus possible
   que la personne clique sur commencer -> vérifier les études, met surtout l’accent sur les mots : essai / 0 euros aujourd’hui /
   résiliable à tout moment etc ». Et : « c’est bon je me suis connecté sur app connect » (l’essai d’une semaine réglé sur l’App Store).
   - Le bouton : « Commencer mon essai gratuit » (la première personne : ContentVerve, 30 à 90 % de clics en plus), et dessous, dans le
     bouton, « 0 € aujourd’hui · Résiliable à tout moment » ; sans essai, « Commencer pour 5,99 € » et « Accès immédiat · Résiliable à
     tout moment ». Le bouton garde sa hauteur.
   - « 0 € » d’abord dans la frise de l’essai ; « 0 € aujourd’hui » en vert sur la carte annuelle, à la même taille (règle 3.1.2
     d’Apple : le montant facturé, 44,99 €, reste le prix le plus visible) ; « Résiliable » dans les réassurances.
   - Rien d’inventé : ni note étoilée, ni avis, ni chiffre d’apprenants autre que celui du site, ni certificat, ni prix barré.
   Vérifié dans Chromium : 393 × 852 (annuel, hebdomadaire, anglais) et 375 × 667 (iPhone SE : tout tient sans défiler). */
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';

const lire = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const app = lire('index.html'), css = lire('onboarding-vitrine.css');
const fn = name => { const i = app.indexOf(`function ${name}(`); assert.ok(i >= 0, name); const j = app.indexOf('\n}\n', i); return app.slice(i, j + 3); };

test('le bouton du paywall : « Commencer mon essai gratuit », et dessous « 0 € aujourd’hui · Résiliable à tout moment »', () => {
  const pied = fn('obPaywallPied');
  assert.ok(pied.includes("const libelle=essai?obPh('Commencer mon essai gratuit'):obPh('Commencer pour {prix}',{prix});"));
  assert.ok(pied.includes("const sous=essai?obPh('{zero} aujourd’hui · Résiliable à tout moment',{zero:obOffreInfo().zero}):obPh('Accès immédiat · Résiliable à tout moment');"));
  assert.ok(pied.includes("if(cta&&typeof cta.insertAdjacentHTML==='function'){cta.classList.add('has-sous');cta.insertAdjacentHTML('beforeend',`<span class=\"ob-cta-sous\"${obNt()}>${sous}</span>`);}"));
  assert.ok(pied.includes("const cta=!testAndroid&&"), 'l’appli d’essai Android garde son bouton d’entrée, sans la ligne');
  assert.ok(pied.includes("${obPh('Résiliable')}</span>") && !pied.includes("obPh('Annulable')"));
  /* Le libellé suivant (une autre page) efface la ligne et sa classe */
  const ctx = vm.createContext({});
  vm.runInContext("const OB_CTA_FLECHE='<i></i>';" + fn('obCtaLibelle'), ctx);
  const classes = new Set(['ob-cta', 'has-sous']), html = [];
  const btn = {classList: {remove: c => classes.delete(c)}, set textContent(t) { html.length = 0; html.push(t); }, insertAdjacentHTML: (p, h) => html.push(h)};
  ctx.obCtaLibelle(btn, 'Continuer');
  assert.deepEqual([[...classes], html], [['ob-cta'], ['Continuer', '<i></i>']]);
});

test('à l’écran : la ligne dans le bouton, le bouton à sa hauteur ; « 0 € aujourd’hui » en vert, à la même taille', () => {
  for (const r of ['html #onboarding.ob-vitrine .ob-cta.has-sous{flex-wrap:wrap;align-content:center;row-gap:3px;padding-top:6px!important;padding-bottom:6px!important}',
    'html #onboarding.ob-vitrine .ob-cta-sous{display:block;flex-basis:100%;width:100%;color:rgba(27,22,64,.8);font:700 12.5px/1.15 var(--v-ui);letter-spacing:0;text-align:center;white-space:nowrap}',
    'html #onboarding.ob-vitrine .pw-o-plus>span.is-zero{color:#0E6E40}'])
    assert.ok(css.includes(r), r);
  assert.ok(!/\.pw-o-plus>span\.is-zero[^{]*\{[^}]*font-size/.test(css), 'pas plus gros que le prix facturé');
  assert.ok(app.includes("essaiAn?['agenda',`<b>${zero}</b><br>${obPh('aujourd’hui')}`,1,'is-zero']"));
  assert.ok(app.includes("obPh('{prix}, tout débloqué',{prix:zero})"), 'la frise : « 0 € » d’abord');
  /* Le prix facturé reste le plus gros : 23 px pour 44,99 € par an */
  assert.ok(css.includes('html #onboarding.ob-vitrine .pw-o-p b{color:var(--v-ink);font:800 23px/1 var(--v-display);letter-spacing:-.02em}'));
});

test('rien d’inventé : pas de note étoilée, pas d’avis, pas de certificat, pas de prix barré', () => {
  const h = fn('obPaywallHTML') + fn('obPaywallFriseHTML') + fn('obPaywallPied');
  for (const x of ['4,9', '★', '12 400', 'Sarah', 'Certificat', 'certificat', 'line-through', '311', 'en 1 clic', 'Netflix', 'Spotify']) assert.ok(!h.includes(x), x);
  assert.ok(h.includes('Chiffre et avis issus du site requeteapp.com'), 'la preuve sociale du site, et d’où elle vient');
});

test('en anglais, et l’App Store réglé', () => {
  const en = lire('langue-en.js');
  for (const [fr, an] of [['Commencer mon essai gratuit', 'Start my free trial'], ['Commencer pour {prix}', 'Start for {prix}'],
    ['{zero} aujourd’hui · Résiliable à tout moment', '{zero} today · Cancel anytime'], ['Accès immédiat · Résiliable à tout moment', 'Instant access · Cancel anytime'],
    ['Résiliable', 'Cancel anytime'], ['{prix}, tout débloqué', '{prix}, everything unlocked']])
    assert.ok(en.includes(`"${fr}": "${an}"`), fr);
  const web = lire('WEB.md');
  assert.ok(web.includes('« Gratuit la première semaine » (durée **1 semaine**) dans les 175 pays') && web.includes('## Le paywall qui donne envie de commencer (13 décembre, 11 h 17)'));
});
