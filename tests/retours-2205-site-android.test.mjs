/* 3 décembre, 22 h 05 (Elisa) : « mettre les écritures en plus clair » ; « le site peut détecter le téléphone Android ou iPhone
   pour mettre la bonne version » ; « sur le site, il y a écrit c'est une appli iPhone […] Android aussi » ; et la confidentialité
   disait que les bases et fichiers restent sur le téléphone, alors que les projets de la Console (avec leur base) et les réglages
   suivent le compte depuis le 16 novembre. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const lire = p => fs.readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const PAGES = ['index', 'module', 'conditions', 'confidentialite', 'mentions-legales'];
const CSS = lire('decouvrir/vitrine.css');

test('hors de l’appli, un téléphone ne voit que sa boutique ; ordinateur et robots voient les deux', () => {
  for (const f of PAGES) for (const d of ['', 'en/']) {
    const h = lire(`decouvrir/${d}${f}.html`);
    assert.ok(h.includes("else if(sessionStorage.getItem('rq-depuis-appli')!=='1'){var u=navigator.userAgent||'';if(!/bot|crawl|spider|slurp|lighthouse|preview/i.test(u)){if(/Android/i.test(u))document.documentElement.classList.add('tel-android');else if(/iPhone|iPad|iPod/.test(u)||(/Macintosh/.test(u)&&navigator.maxTouchPoints>1))document.documentElement.classList.add('tel-ios');}}"), d + f);
  }
  assert.ok(CSS.includes('html.tel-ios .plat-android,html.tel-android .plat-ios,html.tel-ios .hors-appli,html.tel-android .hors-appli{display:none!important}'));
});

test('les textes blancs sur le violet ne descendent plus sous 90 % (78 % pour le séparateur du fil d’Ariane)', () => {
  for (const [nom, src] of [['vitrine.css', CSS], ['video.html', lire('decouvrir/video.html')]]) {
    const bas = [...src.matchAll(/(?<![-a-z])color:rgba\(255,255,255,(\.\d+)\)/g)].map(m => +m[1]).filter(a => a >= 0.5 && a < 0.78);   // sous 50 % : des décors, pas du texte à lire
    assert.deepEqual(bas, [], nom);
  }
  assert.ok(CSS.includes('.lead{margin:18px 0 0;max-width:31em;font-size:clamp(17px,2.1vw,19px);line-height:1.6;color:rgba(255,255,255,.95)}'));
  assert.ok(CSS.includes('.lg-maj{margin:18px 0 0;font:600 13.5px/1 var(--ui);color:rgba(255,255,255,.9)}'));
});

test('la confidentialité dit iPhone et Android, et ce qui suit vraiment le compte', () => {
  const fr = lire('decouvrir/confidentialite.html'), en = lire('decouvrir/en/confidentialite.html');
  assert.ok(fr.includes('Requête est une appli pour iPhone et Android&nbsp;:'));
  assert.ok(!/sur ton iPhone|ton iPhone\b(?! et)/.test(fr.replace(/<script[\s\S]*?<\/script>/g, '')), 'plus de « sur ton iPhone »');
  for (const bout of ['tes projets de la Console (leur nom, leur base avec les tables que tu as importées, jusqu’à 2&nbsp;Mo par base',
    'et tes réglages (taille du texte, animations, langue, heure du rappel, vitesse des vidéos, place de tes stickers)',
    'Les fichiers d’origine que tu importes, une base de plus de 2&nbsp;Mo',
    'le fichier lui-même ne quitte pas ton appareil',
    'par Google Play sur Android', 'dans Google Play › Abonnements sur Android'])
    assert.ok(fr.includes(bout), bout);
  assert.ok(!fr.includes('Les bases et fichiers que tu importes, et tes réglages.'), 'l’ancienne phrase fausse');
  for (const bout of ['Requête is an iPhone and Android app', 'your Console projects (their name, their database', 'in Google Play › Subscriptions on Android'])
    assert.ok(en.includes(bout), bout);
});
