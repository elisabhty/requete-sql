/* Elisa, 6 novembre, 11 h 12 : « ne mets jamais “prochainement”, car l’app sera publiée et je vais oublier de les enlever pour la
   mise en prod ». Son choix (« Ceux liés à la sortie ») : sur le site, plus de « Bientôt sur l’App Store » ni de Google Play ;
   le badge de l’App Store est un lien vers la fiche de Requête ; « Requête, dans ta poche » ; les conditions parlent de
   l’application pour iPhone. Les autres « bientôt » (langues du site, connexion, parcours à venir) ne dépendent pas de la sortie. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const lire = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const FICHE = 'https://apps.apple.com/app/id6830361256';
const PAGES = ['index.html', 'conditions.html', 'confidentialite.html', 'mentions-legales.html', 'module.html'];

/* 13 novembre, 2 h 41 (Elisa : « mettre sur le site bientôt pour Google Play, sans lien ») : un badge « Bientôt sur Google Play »
   sans lien. 1er décembre, 10 h 16 (l'appli Android en ligne depuis le 29 novembre ; Elisa : « Oui » pour un bouton Google Play à
   côté de celui de l'App Store) : le badge devient un vrai lien vers la fiche Google Play, « Disponible sur Google Play », sombre
   comme celui de l'App Store, avec l'icône de téléphone (pas le logo de Google) ; la FAQ ne dit plus « arrive bientôt ». */
const PLAY = 'https://play.google.com/store/apps/details?id=fr.requete.app';
test('le site : le badge de l’App Store mène à sa fiche ; « Disponible sur Google Play » à côté, vers la fiche Google Play', () => {
  for (const f of PAGES) {
    const p = lire('decouvrir/' + f);
    assert.doesNotMatch(p, /Bientôt sur l’App Store|Bientôt sur Google Play|bientôt dans ta poche|bientôt en application|class="store soon"/, f);
    const badges = p.match(/<a class="store plat-ios" href="[^"]+" target="_blank" rel="noopener" aria-label="Télécharger dans l’App Store"><svg[\s\S]*?<\/svg><span><small>Télécharger dans<\/small><b>l’App Store<\/b><\/span><\/a>/g) || [];
    assert.equal(badges.length, f === 'index.html' || f === 'module.html' ? 2 : 1, f + ' : le badge, en lien (2 décembre : la fiche du parcours, écrite dans la page, a aussi les siens)');
    for (const b of badges) assert.ok(b.includes(`href="${FICHE}"`), f + ' : la fiche de Requête');
    const play = p.match(/<\/a><a class="store gp plat-android" href="([^"]+)" target="_blank" rel="noopener" aria-label="Disponible sur Google Play"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"[^>]*aria-hidden="true"><rect [^>]*\/?>(?:<\/rect>)?<path [^>]*\/?>(?:<\/path>)?<\/svg><span><small>Disponible sur<\/small><b>Google Play<\/b><\/span><\/a><\/div>/g) || [];
    assert.equal(play.length, badges.length, f + ' : après chaque badge de l’App Store, dans la même rangée');
    for (const b of play) assert.ok(b.includes(`href="${PLAY}"`), f + ' : la fiche Google Play de Requête');
    assert.equal((p.match(/Google Play/g) || []).length, play.length * 2 + (f === 'index.html' ? 4 : f === 'mentions-legales.html' ? 1 : f === 'confidentialite.html' ? 3 : f === 'conditions.html' ? 4 : 0), f + ' : nulle part ailleurs (sauf la FAQ de l’accueil et les marques citées dans les mentions légales ; 2 décembre : la description, raccourcie, ne le cite plus)');
    assert.doesNotMatch(p, /#00D7FE|#00F076/, f + ' : pas le logo de Google');
  }
  const css = lire('decouvrir/vitrine.css');
  assert.ok(!css.includes('.store.soon'), 'plus de badge en pointillé');
  const h = lire('decouvrir/index.html');
  assert.ok(h.includes('"text":"Oui : Requête est une application à part entière, à télécharger dans l’App Store sur iPhone, et sur Google Play sur Android."'), 'la FAQ, données structurées');
  assert.ok(h.includes('<p>Oui&nbsp;: Requête est une application à part entière, à télécharger <span class="plat-ios">dans l’App Store sur iPhone</span><span class="hors-appli">, et </span><span class="plat-android">sur Google Play sur Android</span>.</p>'), 'la FAQ à l’écran ; depuis l’appli, sa plateforme seulement');
  assert.ok(!h.includes('arrive bientôt'));
  const en = lire('decouvrir/en/index.html');
  assert.ok(en.includes('aria-label="Get it on Google Play"') && en.includes('<small>Get it on</small><b>Google Play</b>') && en.includes(`href="${PLAY}"`), 'en anglais aussi');
  assert.ok(lire('index.html').includes(`function appStoreFiche(){return appAndroid()?playFiche():'${FICHE}';}`), 'la même fiche que dans l’app');
});

test('la section « mobile » : « Requête, dans ta poche », sur iPhone et Android (13 novembre : l’iPhone seulement ; 1er décembre : l’appli Android en ligne)', () => {
  const h = lire('decouvrir/index.html');
  assert.ok(h.includes('<span class="sticker lav"><span><span class="plat-ios">iPhone</span><span class="hors-appli"> et </span><span class="plat-android">Android</span></span><svg'), 'iPhone et Android ; depuis l’appli, sa plateforme seulement');
  assert.ok(h.includes('<h2 id="mobile-h">Requête, <em>dans ta poche</em>.</h2>'));
  /* 13 novembre, 1 h 44 : l’appli ne s’ouvre plus dans un navigateur (retours-0144-site) */
  assert.ok(!h.includes('Pas d’iPhone') && !h.includes('connexion.html') && !h.includes('ajoute-la à ton écran d’accueil'));
  assert.ok(h.includes('<span>Connexion en un geste avec Apple ou Google&nbsp;: ta progression te suit.</span>'));
  assert.ok(!h.includes('En attendant, Requête'), 'plus d’« en attendant »');
  assert.ok(lire('decouvrir/module.html').includes(`+'<p class="label">L’appli mobile</p>'+document.querySelector('footer .stores').outerHTML`), 'la fiche d’un parcours');
  assert.ok(lire('decouvrir/conditions.html').includes('Requête est une application pour iPhone et Android, à télécharger dans l’App Store ou sur Google Play, qui s’ouvre aussi dans un navigateur, sur requeteapp.com&nbsp;; ce site la présente.'))   // 13 décembre : et dans le navigateur   // 4 décembre : les conditions aussi;
  const css = lire('decouvrir/vitrine.css');
  assert.ok(css.includes('a.store{cursor:pointer;color:#fff;text-decoration:none;') && css.includes('a.store:focus-visible{outline:3px solid var(--accent);outline-offset:3px}'), 'un lien qui se touche');
});

test('l’app : plus de « Bientôt sur l’App Store », rien à basculer le jour de la sortie', () => {
  const app = lire('index.html');
  assert.doesNotMatch(app, /Bientôt sur l’App Store|arrive bientôt sur l’App Store|bientôt sur l’App Store|appStoreEnLigne/);
});
