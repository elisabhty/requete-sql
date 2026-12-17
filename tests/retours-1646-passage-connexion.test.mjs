/* Elisa, 13 décembre, 16 h 46 : « c’est vraiment brutal et pas fluide quand on fait la connexion -> récupère offre, c’est trop
   rapide ». Dans le navigateur, la fenêtre d’Apple ou de Google refermée, la page sautait au paywall (offres pas encore là) ou, pour
   une abonnée, au paywall puis à l’appli. Un passage dans la carte de connexion : la coche, « C’est bon, Elisa ! », ce qui se passe,
   le temps que l’abonnement et les prix répondent (1,6 s au moins) ; puis la carte s’efface et le paywall entre, offres prêtes, ou
   l’appli arrive sous le voile violet. Vu dans Chromium, connexion et abonnement simulés (abonnée et pas abonnée). */
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';

const app = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const css = readFileSync(new URL('../responsive.css', import.meta.url), 'utf8');
const fonction = nom => { const i = app.lastIndexOf(`function ${nom}(`); assert.ok(i >= 0, nom); return app.slice(i, app.indexOf('\n}', i) + 2); };
const auth = app.slice(app.lastIndexOf('async function obStartAuth('), app.indexOf('\n}', app.lastIndexOf('async function obStartAuth(')));

const passage = async ({abo, achat = false, garde = false}) => {
  const vu = [];
  const ctx = vm.createContext({
    window: {REQUETE_ACHAT: {verifier: async () => abo, rechargerPrix: async () => { vu.push('prix'); return 'oui'; }}},
    document: {querySelector: () => null}, setTimeout: (f) => f(), Date, Promise, String,
    appWeb: () => true, prefersReduceMotion: () => true, paintOb: () => vu.push('peint'), esc: x => x,
    obAuthBusy: false, obAuthFait: false, obAuthMessage: '', obPassage: null, obAchatApresCompte: achat, obGarde: garde,
  });
  vm.runInContext(['obPassageActif', 'obPassageHTML', 'obPassageTexte', 'obPassageOuvrir'].map(fonction).join('\n') + '\nasync ' + fonction('obConnexionPassage'), ctx);
  const textes = [];
  vm.runInContext('const _t=obPassageTexte;obPassageTexte=t=>{this.textes.push(t);_t(t);}', Object.assign(ctx, {textes}));
  const fin = vm.runInContext('obConnexionPassage("Elisa")', ctx);
  const pendant = vm.runInContext('[obPassageActif(),obPassageHTML(),obAuthBusy]', ctx);
  await fin;
  return {pendant, textes, vu, apres: vm.runInContext('[obPassage,obAuthBusy]', ctx)};
};

test('la carte du passage : la coche, « C’est bon, Elisa ! », ce qui se passe', async () => {
  const r = await passage({abo: 'non'});
  assert.equal(r.pendant[0], true);
  assert.match(r.pendant[1], /class="ob-passage" role="status" aria-live="polite"/);
  assert.match(r.pendant[1], /C’est bon, Elisa&nbsp;!/);
  assert.match(r.pendant[1], /On récupère ton abonnement…/);
  assert.equal(r.pendant[2], true, 'les boutons restent inactifs pendant le passage');
  assert.deepEqual([...r.apres], [null, false], 'la suite repart d’un état propre');
});

test('pas abonnée : l’appli, sans passer par les offres (17 décembre, retours-1219)', async () => {
  const r = await passage({abo: 'non'});
  assert.ok(r.textes.includes('On prépare ton parcours…') && !r.textes.includes('On prépare tes offres…'));
  assert.ok(!r.vu.includes('prix'));
});

test('pas abonnée, connectée depuis le paywall : les offres se préparent avant qu’il revienne', async () => {
  const r = await passage({abo: 'non', garde: true});
  assert.ok(r.textes.includes('On prépare tes offres…'));
  assert.ok(r.vu.includes('prix'), 'les prix rechargés avant d’ouvrir le paywall');
});

test('abonnée : « Ton abonnement est là, on y va ! », sans détour par les prix', async () => {
  const r = await passage({abo: 'oui'});
  assert.ok(r.textes.includes('Ton abonnement est là, on y va !'));
  assert.ok(!r.vu.includes('prix'));
});

test('connectée pour payer : l’achat reprend', async () => {
  const r = await passage({abo: 'non', achat: true});
  assert.ok(r.textes.includes('On reprend là où tu en étais…'));
});

test('un temps minimum, un temps maximum', () => {
  const f = fonction('obConnexionPassage');
  assert.match(f, /const reste=1600-\(Date\.now\(\)-debut\);/);
  assert.match(f, /attendre\(6000\)\.then\(\(\)=>'inconnu'\)/);
  assert.match(f, /attendre\(4000\)/);
  assert.match(f, /\.ob-acc-feuille/, 'la carte s’efface avant le paywall');
});

test('branché après la connexion, dans le navigateur seulement', () => {
  assert.match(auth, /if\(typeof appWeb==='function'&&appWeb\(\)&&!autre&&\(draft\.finVoulue\|\|\(obEntry==='account'&&state\.onboarded\)\)\)await obConnexionPassage\(/);
  assert.ok(app.includes("let obAuthQui='',obAuthFait=false;\nlet obPassage=null;"));
  assert.match(auth, /if\(passage\)obPassageOuvrir\(prenomCompte\|\|state\.name\|\|draft\.name,'On récupère ta progression…'\);/, '« J’ai déjà un compte » aussi');
  assert.match(auth, /else\{obAuthBusy=true;obAuthFait=true;obAuthMessage=obTypo\('C’est bon ! On récupère ta progression…'\);paintOb\(\);\}/, 'l’iPhone ne change pas');
  const ctx = vm.createContext({appWeb: () => false, obPassage: {texte: 'x'}});
  vm.runInContext(fonction('obPassageActif') + ';this.r=obPassageActif();', ctx);
  assert.equal(ctx.r, false);
});

test('pendant le passage : ni « Retour », ni « Plus tard », ni boutons', () => {
  assert.match(fonction('obSansCompteHTML'), /if\(typeof obPassageActif==='function'&&obPassageActif\(\)\)return '';/);
  assert.match(fonction('obFlowHeader'), /if\(slide==='account'&&typeof obPassageActif==='function'&&obPassageActif\(\)\)return '<div class="ob-flow-top ob-flow-solo"><\/div>';/);
  assert.ok(app.includes("      ${typeof obPassageActif==='function'&&obPassageActif()?obPassageHTML():''}<div class=\"ob-provider-list\">"));
  assert.ok(css.includes('html.lq.rq-web #onboarding.ob-vitrine .ob-passage~.ob-provider-list,html.lq.rq-web #onboarding.ob-vitrine #ob-body:has(.ob-passage) .ob-acc-astuce{display:none!important}'));
  assert.match(css, /@keyframes obPassageBarre/);
  assert.match(css, /prefers-reduced-motion:reduce\)\{html\.lq\.rq-web #onboarding\.ob-vitrine :is\(\.ob-passage,\.ob-passage-ok,\.ob-passage-barre i\)\{animation:none\}/);
});
