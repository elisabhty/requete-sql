/* Elisa, 13 décembre, 11 h 05 : « là c à toi je veux une semaine d’essai plutot que 3 jour et bien expliqué comme on l’avait dit
   début : profitez de votre essai sans pression etc pour le paywall ».
   - Le reste des réglages du paiement par carte, fait : RevenueCat (les deux produits web dans l’offre « default », la clé rcb_ dans
     achat-web.js) et Google Cloud (l’origine et le retour du client « Web application » : WEB_GOOGLE = true dans connexion.js).
   - L’essai d’une semaine : Google Play (l’offre de l’annuel : 7 jours), RevenueCat Web Billing (1 semaine) ; l’App Store reste à
     régler par Elisa (WEB.md). Sans boutique, OB_OFFRES dit 7 jours. Une semaine s’écrit « 7 jours » : le même essai partout, et
     « Essayer gratuitement 7 jours » tient sur une ligne sur un iPhone SE.
   - Le paywall : sous les offres, la frise « Profite de ton essai sans pression » (aujourd’hui : tout débloqué, 0 € ; le rappel deux
     jours avant la fin ; le premier prélèvement, sa date et son montant, « sauf annulation »). Le rappel n’est promis que si l’app du
     téléphone peut prévenir ; sinon « Annule quand tu veux, sans frais ». L’hebdomadaire choisie : « Sans engagement, sans pression ».
   - La promesse est tenue : une notification deux jours avant la fin de l’essai (essaiRappelAuto, id 600), retirée si l’essai est
     annulé, payé ou s’il n’y a plus d’abonnement.
   - Les pages légales : le paiement par carte (Stripe, RevenueCat), la résiliation dans Mon compte, le droit de rétractation de
     14 jours sur le web.
   Vérifié dans Chromium : 393 × 852 (les deux offres, l’anglais), 375 × 667 (iPhone SE : tout tient, sans défiler) et 1280 × 800
   (le navigateur). */
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';

const lire = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const app = lire('index.html'), css = lire('onboarding-vitrine.css');
const fn = name => { const i = app.indexOf(`function ${name}(`); assert.ok(i >= 0, name); const j = app.indexOf('\n}\n', i); return app.slice(i, j + 3); };
const cut = (a, b) => { const i = app.indexOf(a); assert.ok(i >= 0, a); const j = app.indexOf(b, i + a.length); assert.ok(j > i, b); return app.slice(i, j + b.length); };
const nb = x => String(x).replace(/&nbsp;/g, ' ').replace(/[  ]/g, ' ');
const court = n => { const d = new Date(); d.setDate(d.getDate() + n); return nb(d.toLocaleDateString('fr-FR', {day: 'numeric', month: 'short'})); };

test('une semaine d’essai : sans boutique, OB_OFFRES ; une semaine s’écrit « 7 jours »', () => {
  assert.ok(app.includes("const OB_OFFRES={an:{prix:44.99,titre:'Annuel',par:'par an',semaines:52,essai:7},semaine:{prix:5.99,titre:'Hebdomadaire',par:'par semaine',semaines:1}};"));
  const ctx = vm.createContext({});
  vm.runInContext(fn('obEssaiTexte') + fn('obEssaiJours'), ctx);
  assert.equal(nb(ctx.obEssaiTexte({n: 1, unite: 'semaine'})), '7 jours');
  assert.equal(nb(ctx.obEssaiTexte({n: 2, unite: 'semaine'})), '14 jours');
  assert.equal(nb(ctx.obEssaiTexte({n: 3, unite: 'jour'})), '3 jours', 'les jours ne changent pas');
  assert.equal(ctx.obEssaiTexte({n: 7, unite: 'jour'}), '7 jours', 'Google Play (7 jours) : pareil, l’espace insécable');
  assert.equal(ctx.obEssaiJours({n: 1, unite: 'semaine'}), 7);
  assert.equal(ctx.obEssaiJours({n: 7, unite: 'jour'}), 7);
  assert.equal(ctx.obEssaiJours(null), 0);
});

function frise({rappel = true, essai = {n: 1, unite: 'semaine'}, offre = 'an'} = {}) {
  const ctx = vm.createContext({window: {}, Date, Math, Object, String, Number});
  vm.runInContext(`function obLangue(){return null;}function obLoc(){return 'fr-FR';}function obNt(){return '';}
    function obOffreInfo(){return {zero:'0&nbsp;€'};}function obPrixTexte(k){return k==='an'?'44,99 €':'5,99 €';}
    function obEssaiRappelPrevu(){return ${rappel};}` + fn('obPh') + fn('obEssaiJours') + fn('obDateCourte')
    + cut('const PW_FRISE_ICO={', '\n};') + fn('obPaywallFriseHTML'), ctx);
  return nb(ctx.obPaywallFriseHTML(offre, essai));
}

test('la frise : « Profite de ton essai sans pression », trois étapes, le rappel deux jours avant la fin', () => {
  const h = frise();
  assert.ok(h.startsWith('<div class="pw-frise" data-offre="an"><div class="pw-fr is-an"><p class="pw-fr-t">Profite de ton essai <em>sans pression</em></p><ol class="pw-fr-l">'));
  assert.ok(h.includes('<li class="is-fait"><i class="pw-fr-p" aria-hidden="true"><svg'), 'aujourd’hui : la pastille menthe, déjà faite');
  assert.ok(h.includes('<span class="pw-fr-q">Aujourd’hui</span><b>0 €, tout débloqué</b></li>'));   // 11 h 17 : « 0 € » d’abord
  assert.ok(h.includes(`<span class="pw-fr-q">${court(5)}</span><b>On te prévient avant la fin</b></li>`), 'le rappel : deux jours avant la fin');
  assert.ok(h.includes(`<span class="pw-fr-q">${court(7)}</span><b>44,99 € par an, sauf annulation</b></li>`), 'le premier prélèvement : sa date, son montant');
  /* L’hebdomadaire, posée dessous, invisible pour VoiceOver tant que l’annuelle est choisie */
  assert.ok(h.includes('<div class="pw-fr is-semaine" aria-hidden="true"><p class="pw-fr-t">Sans engagement, <em>sans pression</em></p>'));
  assert.ok(h.includes('<b>5,99 €, tout débloqué</b>') && h.includes('<span class="pw-fr-q">Chaque semaine</span><b>Renouvellement automatique</b>') && h.includes('<span class="pw-fr-q">Quand tu veux</span><b>Tu arrêtes, sans frais</b>'));
  const s = frise({offre: 'semaine'});
  assert.ok(s.includes('data-offre="semaine"') && s.includes('<div class="pw-fr is-an" aria-hidden="true">') && s.includes('<div class="pw-fr is-semaine"><p'));
});

test('la frise ne promet le rappel que si l’app peut prévenir ; sans essai, pas de frise', () => {
  const h = frise({rappel: false});
  assert.ok(h.includes('<span class="pw-fr-q">Pendant l’essai</span><b>Annule quand tu veux, sans frais</b>') && !h.includes('On te prévient'));
  assert.ok(!frise({essai: {n: 2, unite: 'jour'}}).includes('On te prévient'), 'un essai de deux jours : pas de rappel deux jours avant');
  assert.equal(frise({essai: null}), '');
  /* Dans le paywall : sous les offres, seulement si la boutique confirme l’essai */
  assert.ok(app.includes("<div class=\"pw-offres\" role=\"radiogroup\" aria-label=\"Choisis ton offre\">${carteAn}${carteSe}</div>${essaiAn&&obEssaiConnu('an')?obPaywallFriseHTML(o,essaiAn):''}"));
  /* Promis seulement par l’app du téléphone, notifications acceptées (le navigateur : jamais) */
  const prevu = (C, rappel) => { const ctx = vm.createContext({window: {Capacitor: C}, rappelOn: () => rappel}); vm.runInContext(fn('obEssaiRappelPrevu'), ctx); return ctx.obEssaiRappelPrevu(); };
  const natif = {isNativePlatform: () => true, Plugins: {LocalNotifications: {}}};
  assert.equal(prevu(natif, true), true);
  assert.equal(prevu(natif, false), false, 'notifications refusées');
  assert.equal(prevu(undefined, true), false, 'le navigateur');
  /* Changer d’offre : la frise suit, l’autre garde la place */
  assert.ok(fn('obPaywallChoisir').includes("document.querySelectorAll('#ob-body .pw-frise').forEach(fr=>{fr.dataset.offre=k;"));
});

test('le rappel de fin d’essai : quand, quoi, et retiré dès que l’essai est annulé ou payé', async () => {
  const ctx = vm.createContext({window: {}, Date, Math, Promise, Number, String, Object, JSON});
  vm.runInContext(`function obLangue(){return null;}function obLoc(){return 'fr-FR';}function obPrixTexte(k){return k==='an'?'44,99 €':'5,99 €';}
    let relanceFile=null;let etatGarde='inconnu';function obGardeEtat(){return etatGarde;}function rappelHeure(){return '19:00';}function natifLangue(){return 'fr';}
    function lnSansExact(l){return l;}` + fn('obPh') + cut('const ESSAI_ID=600;', 'let essaiSig=\'\';') + fn('essaiRappelEtat') + fn('essaiRappelQuand')
    + fn('essaiRappelTexte') + fn('essaiRappelAuto') + ';this.attendre=()=>relanceFile;this.garde=e=>{etatGarde=e;};', ctx);
  /* Quand : deux jours avant la fin, à l’heure du rappel ; sinon la veille ; jamais dans les 10 minutes */
  const fin = new Date(2026, 11, 20, 14, 0).getTime(), maintenant = new Date(2026, 11, 13, 14, 0).getTime();
  let q = ctx.essaiRappelQuand(fin, maintenant, 19, 0);
  assert.deepEqual([q.avant, q.at.getDate(), q.at.getHours()], [2, 18, 19], 'le 18 à 19 h, pour une fin le 20');
  q = ctx.essaiRappelQuand(fin, new Date(2026, 11, 18, 20, 0).getTime(), 19, 0);
  assert.deepEqual([q.avant, q.at.getDate()], [1, 19], 'trop tard pour deux jours : la veille');
  assert.equal(ctx.essaiRappelQuand(fin, new Date(2026, 11, 19, 19, 0).getTime(), 19, 0), null, 'trop tard : rien');
  /* Quoi : la date et le montant du premier prélèvement */
  const t = ctx.essaiRappelTexte({fin, offre: 'an'}, 2);
  assert.equal(t.titre, '⏰ Ton essai se termine dans 2 jours');
  assert.equal(nb(t.texte), 'Le 20 décembre, ton abonnement annuel démarre (44,99 €), sauf si tu l’annules avant.');
  assert.equal(ctx.essaiRappelTexte({fin, offre: 'an'}, 1).titre, '⏰ Ton essai se termine demain');
  assert.equal(nb(ctx.essaiRappelTexte({fin: new Date(2027, 0, 1, 9).getTime(), offre: ''}, 2).texte), 'Le 1er janvier, ton abonnement démarre, sauf si tu l’annules avant.');
  /* L’état : l’essai en cours et renouvelé ; annulé, payé, ou plus d’abonnement : retiré ; sans réponse : on n’y touche pas */
  const avec = ab => { ctx.window.REQUETE_ACHAT = {abonnement: () => ab}; return ctx.essaiRappelEtat(); };
  const plusTard = Date.now() + 5 * 864e5;
  assert.deepEqual({...avec({essai: true, renouvele: true, fin: plusTard, offre: 'an'})}, {fin: plusTard, offre: 'an'});
  assert.equal(avec({essai: true, renouvele: false, fin: plusTard, offre: 'an'}), 'non', 'essai annulé');
  assert.equal(avec({essai: false, renouvele: true, fin: plusTard, offre: 'an'}), 'non', 'essai payé');
  assert.equal(avec(null), null, 'pas encore de réponse');
  ctx.garde('non'); assert.equal(avec(null), 'non', 'plus d’abonnement'); ctx.garde('inconnu');
  /* La notification posée, puis retirée */
  const appels = [];
  const LN = {cancel: async o => appels.push(['cancel', Array.from(o.notifications, n => n.id)]), schedule: async o => appels.push(['schedule', Array.from(o.notifications)]),
    checkPermissions: async () => ({display: ctx.permis})};
  ctx.window.Capacitor = {isNativePlatform: () => true, Plugins: {LocalNotifications: LN}};
  ctx.permis = 'granted';
  ctx.window.REQUETE_ACHAT = {abonnement: () => ({essai: true, renouvele: true, fin: plusTard, offre: 'an'})};
  ctx.essaiRappelAuto(); await ctx.attendre();
  assert.deepEqual(appels[0], ['cancel', [600]]);
  const n = appels[1][1][0];
  assert.deepEqual([appels[1][0], n.id, n.title, n.extra.rq, n.schedule.allowWhileIdle], ['schedule', 600, '⏰ Ton essai se termine dans 2 jours', 'essai', true]);
  assert.equal(n.schedule.at.getHours(), 19);
  appels.length = 0; ctx.essaiRappelAuto(); await ctx.attendre();
  assert.deepEqual(appels, [], 'rien n’a changé : on ne repose rien');
  ctx.window.REQUETE_ACHAT = {abonnement: () => ({essai: true, renouvele: false, fin: plusTard, offre: 'an'})};
  ctx.essaiRappelAuto(); await ctx.attendre();
  assert.deepEqual(appels, [['cancel', [600]]], 'annulé : la notification est retirée');
  appels.length = 0; ctx.permis = 'denied';
  ctx.window.REQUETE_ACHAT = {abonnement: () => ({essai: true, renouvele: true, fin: plusTard + 1, offre: 'an'})};
  ctx.essaiRappelAuto(); await ctx.attendre();
  assert.deepEqual(appels, [['cancel', [600]]], 'sans l’autorisation : rien de posé');
  /* Branché sur les changements de l’abonnement (rappelAuto) */
  assert.ok(app.includes("      try{if(typeof essaiRappelAuto==='function')essaiRappelAuto();}catch(e){}   // le rappel de fin d’essai (13 décembre)"));
  assert.ok(app.includes("a.suivreAbonnement(()=>{try{rappelAuto(0);}catch(e){}})"));
});

test('la frise à l’écran : la carte translucide, l’autre offre invisible mais à sa place, le dernier palier plus serré', () => {
  for (const r of ['html #onboarding.ob-vitrine .pw-frise{display:grid;margin-top:13px;',
    'html #onboarding.ob-vitrine .pw-fr{grid-area:1/1;min-width:0;',
    'html #onboarding.ob-vitrine .pw-frise[data-offre="an"] .pw-fr.is-semaine,html #onboarding.ob-vitrine .pw-frise[data-offre="semaine"] .pw-fr.is-an{visibility:hidden;opacity:0;',
    'html #onboarding.ob-vitrine .pw-fr-t em{color:var(--v-sun);font-style:italic}',
    'html #onboarding.ob-vitrine .pw-fr-l li.is-fait .pw-fr-p{background:var(--v-mint);color:var(--v-ink)}',
    'html #onboarding.ob-vitrine.ob-fit-5 .pw-fr-l li{flex-direction:row;flex-wrap:wrap;justify-content:center;align-items:center;align-content:flex-start;column-gap:4px}',
    'html #onboarding.ob-vitrine.ob-fit-5 .ob-paywall:has(.pw-frise) .pw-ico{width:20px;height:20px}',
    'html:not([data-motion="reduce"]) #onboarding.ob-vitrine.ob-enter .pw-frise{animation:pwMonte .45s var(--v-pop) .68s both}'])
    assert.ok(css.includes(r), r);
  assert.ok(app.includes('<link rel="stylesheet" href="onboarding-vitrine.css?v=93">') && lire('sw.js').includes("'./onboarding-vitrine.css?v=93',"));
});

test('en anglais : la frise et le rappel', () => {
  const en = lire('langue-en.js');
  for (const [fr, an] of [['Profite de ton essai <1>sans pression</1>', 'Enjoy your trial <1>stress-free</1>'], ['On te prévient avant la fin', 'We’ll remind you before it ends'],
    ['{prix} {par}, sauf annulation', '{prix} {par}, unless you cancel'], ['⏰ Ton essai se termine dans {n} jours', '⏰ Your trial ends in {n} days'],
    ['Le {date}, ton abonnement annuel démarre ({prix}), sauf si tu l’annules avant.', 'On {date}, your yearly subscription starts ({prix}), unless you cancel before then.']])
    assert.ok(en.includes(`"${fr}": "${an}"`), fr);
});

test('le paiement par carte branché : la clé de RevenueCat Web Billing, la connexion Google du web', () => {
  assert.ok(lire('achat-web.js').includes("  var RC_CLE_WEB = 'rcb_FRDImVlTIYYEKBYBpaWGkjREJMaq';"));
  assert.ok(lire('connexion.js').includes('  var WEB_GOOGLE = true;'));   // 11 h 40 : Apple aussi, depuis (retours-1140-apple-web)
  assert.ok(app.includes('<script src="connexion.js?v=8"></script>') && app.includes('<script src="achat-web.js?v=6"></script>'));
  const sw = lire('sw.js');
  assert.ok(sw.includes("'./connexion.js?v=8',") && sw.includes("'./achat-web.js?v=6',"));
  const web = lire('WEB.md');
  assert.ok(web.includes('## L’essai d’une semaine (13 décembre)') && web.includes('durée **1 semaine**'), 'l’App Store : la marche à suivre pour Elisa');
});

test('les pages légales : la carte (Stripe, RevenueCat), la résiliation, le droit de rétractation sur le web', () => {
  const c = lire('decouvrir/conditions.html'), p = lire('decouvrir/confidentialite.html');
  assert.ok(c.includes('<p class="lg-maj">Dernière mise à jour&nbsp;: 17 décembre 2026</p>'));
  assert.ok(p.includes('<p class="lg-maj">Dernière mise à jour&nbsp;: 15 décembre 2026</p>'));   // 15 décembre : les cartes mémo ouvertes (retours-2156-stat-carte)
  assert.ok(c.includes('Dans le navigateur, le paiement par carte est traité par Stripe, par l’intermédiaire de RevenueCat&nbsp;: Requête ne voit ni ne conserve ton numéro de carte.'));
  assert.ok(c.includes('Un abonnement pris dans le navigateur se résilie depuis Mon compte › «&nbsp;Gérer mon abonnement&nbsp;».'));
  assert.ok(c.includes('tu disposes du droit de rétractation de 14&nbsp;jours prévu par le Code de la consommation'));
  assert.ok(p.includes('<b>Dans le navigateur.</b> L’abonnement pris sur requeteapp.com se paie par carte.') && p.includes('l’adresse e-mail de ce compte (pour le reçu et la gestion de l’abonnement)'));
  const ce = lire('decouvrir/en/conditions.html'), pe = lire('decouvrir/en/confidentialite.html');
  assert.ok(ce.includes('you have the 14-day right of withdrawal') && ce.includes('Last updated: December 17, 2026'));
  assert.ok(pe.includes('<b>In the browser.</b> A subscription taken at requeteapp.com is paid by card.'));
});
