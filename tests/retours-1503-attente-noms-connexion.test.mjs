/* Elisa, 13 décembre, 15 h 03, quatre captures :
   - le message de réception et la carte de l’e-mail : « mettre ça qu’après 1 min, ça veut dire que je ne suis pas connectée ; sinon
     garder les … est en train d’écrire pendant une minute 30 s ; si je réponds pas, mettre ça » ;
   - « d’ailleurs, dans l’icône, on ne voit pas toute la deuxième oreille » ;
   - « dans la conv, au début, mettre Requête, ensuite moi, ensuite Requête, etc., car on ne voit pas qui écrit » ;
   - ref 2 (le panneau de gauche de l’onboarding) : « en bas trop collé quand on ne met pas en plein écran » ;
   - ref 1 (la connexion, sur ordinateur) : « Retour au mauvais endroit, le cadre connexion trop petit, il y a de l’espace autour qui
     permet au cadre de prendre plus de place ».
   Vu dans Chromium (horloge simulée pour la minute et demie ; 1 440 × 900, 1 440 × 780, 1 440 × 720, 1 280 × 680). */
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';

const lire = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const js = lire('decouvrir/discussion.js'), dcss = lire('decouvrir/discussion.css'), css = lire('responsive.css'), app = lire('index.html');
const fn = nom => { const i = js.indexOf(`  function ${nom}(`); assert.ok(i >= 0, nom); return js.slice(i, js.indexOf('\n  }\n', i) + 4); };

test('après une question tapée : Requête « écrit » 1 min 30, puis le message de réception et l’e-mail, sauf si la réponse arrive', () => {
  assert.ok(js.includes('  var ATTENTE_MS = 90000;'));
  assert.match(js, /\/\* « Requête est en train d'écrire… » pendant 1 min 30 au plus, puis le message de réception \(attendre, finAttente\) \*\/\n        attendre\(\);/);
  assert.ok(!js.includes('setTimeout(function () { S.ecrit = false; S.versReponse = true; dessiner(); }, 1500);'), 'plus de 1,5 s');
  /* attendre puis finAttente, avec une horloge simulée */
  const minuteurs = [];
  const ctx = vm.createContext({S: {attente: 0, ecrit: false, minuteurAttente: 0, ouvert: true, versReponse: false}, ATTENTE_MS: 90000, Date: {now: () => 1000},
    setTimeout: (f, ms) => { minuteurs.push({f, ms}); return minuteurs.length; }, clearTimeout() {}, dessins: 0});
  vm.runInContext(fn('attendre') + fn('finAttente') + ';function dessiner(){dessins++;}', ctx);
  vm.runInContext('attendre()', ctx);
  assert.deepEqual({attente: ctx.S.attente, ecrit: ctx.S.ecrit, ms: minuteurs[0].ms}, {attente: 91000, ecrit: true, ms: 90000}, 'les trois points, 90 s');
  minuteurs[0].f();
  assert.deepEqual({attente: ctx.S.attente, ecrit: ctx.S.ecrit, vers: ctx.S.versReponse, dessins: ctx.dessins}, {attente: 0, ecrit: false, vers: true, dessins: 1},
    'sans réponse : le message de réception (et la carte de l’e-mail), le fil s’arrête dessus');
  assert.match(fn('lire'), /if \(S\.attente && der && der\.de === 'elisa'\) finAttente\(false\);/, 'la réponse d’Elisa arrive : les points s’en vont');
  assert.match(fn('planifier'), /S\.attente \? 3000 : S\.ouvert \? 4000 : 60000/, 'pendant l’attente, on regarde toutes les 3 s');
  assert.match(fn('fils'), /if \(!repondu && !S\.ecrit\) items\.push\(\{de: 'recu', t: tder \+ 1\}\);/, 'le message de réception, une fois les points partis');
  assert.match(fn('ouvrir'), /var versReponse = S\.versReponse;\n    dessiner\(\);\n    if \(!versReponse\) fil\.scrollTop = fil\.scrollHeight;/, 'rouverte : sur la réponse');
});

test('qui écrit : « Requête » puis « Moi », au début de chaque série de messages', () => {
  assert.ok(js.includes("elisa: 'Requête', moi: 'Moi',") && js.includes("elisa: 'Requête', moi: 'Me',"));
  assert.match(fn('bulleChat'), /col\.appendChild\(el\('span', 'rqd-nom', T\.elisa\)\);/, 'le message d’accueil et le message de réception aussi');
  assert.match(fn('dessiner'), /if \(!suite\) col\.appendChild\(el\('span', 'rqd-nom' \+ \(moi \? ' rqd-nom-moi' : ''\), moi \? T\.moi : T\.elisa\)\);/);
  assert.match(fn('dessiner'), /if \(!avant \|\| avant\.de !== 'moi'\) col\.appendChild\(el\('span', 'rqd-nom rqd-nom-moi', T\.moi\)\);/, 'un message en cours d’envoi');
  assert.ok(dcss.includes('.rqd-nom-moi{margin:0 4px 3px 0;text-align:right}'));
});

test('l’icône du chat : la tête recadrée, les deux oreilles dans le rond', () => {
  const b = readFileSync(new URL('../decouvrir/discussion-chat.webp', import.meta.url));
  assert.equal(b.toString('ascii', 0, 4), 'RIFF'); assert.equal(b.toString('ascii', 8, 12), 'WEBP');
  assert.ok(dcss.includes('.rqd-tete{display:block;width:100%;height:100%;border-radius:50%;background:url(discussion-chat.webp?v=2) 50% 50%/100% no-repeat}'));
  assert.ok(dcss.includes('.rqd-av-chat{background:#F3EFFF url(discussion-chat.webp?v=2) 50% 50%/100% no-repeat;'));
  assert.ok(!dcss.includes('112%'), 'plus de zoom qui coupait l’oreille');
});

test('le panneau de gauche ne touche plus la preuve du bas dans une fenêtre moins haute', () => {
  const i = app.indexOf('function obCoteAjuster(cote){'), f = app.slice(i, app.indexOf('\n}\n', i) + 3);
  assert.match(f, /const z=dispo>0&&besoin>dispo-6\?Math\.max\(\.6,\(dispo-6\)\/besoin\):1;/);
  assert.ok(app.includes('    if(decouverte){obCoteAjuster(cote);return;}') && app.includes('    obCoteAjuster(cote);\n  }catch(e){}'));
  assert.match(css, /html\.lq\.rq-web \.ob-cote \.obc-centre\{flex:1;min-height:0;display:grid;align-items:center;justify-items:center;overflow:hidden\}/);
  assert.match(css, /margin-top:calc\(var\(--chat-w\) \* 1\.16 - 22px\);/, 'la mascotte posée sur la carte compte dans sa hauteur');
  /* Simulé : 520 px de place pour une carte de 600 px (mascotte comprise) */
  const cartes = [{style: {}, offsetHeight: 520}, {style: {}, offsetHeight: 480}];
  const cote = {querySelector: () => ({clientHeight: 520}), querySelectorAll: () => cartes};
  vm.runInContext(f + ';obCoteAjuster(cote);', vm.createContext({cote, getComputedStyle: () => ({marginTop: '80', marginBottom: '0'}), Math, String}));
  assert.equal(cartes[0].style.zoom, '0.856');
});

test('la connexion sur ordinateur : une carte, plus grande, « Retour » à la même place que sur les autres pages', () => {
  const m = css.slice(css.indexOf('/* La connexion dans un navigateur'));
  assert.match(m, /@media \(min-width:600px\) and \(min-height:560px\)\{\n  html\.lq\.rq-web #onboarding\.ob-vitrine\.ob-compte-feuille \.ob-slides\{background-color:transparent;box-shadow:none\}/, 'plus de haut assombri');
  assert.match(m, /\.ob-compte-feuille #ob-body\{--ob-px:24px;--ob-pb:22px;/, 'les mêmes marges que les autres pages');
  assert.match(m, /\.ob-account\.is-feuille>\.ob-acc-feuille\{padding-top:24px;padding-bottom:20px;border-radius:30px;/, 'arrondie partout, plus coupée par le bas');
  const d = css.slice(css.indexOf('@media (min-width:1024px) and (min-height:560px){'));
  assert.match(d, /\.ob-cote-on \.ob-account\.is-feuille>\.ob-acc-fond\{display:none\}/, 'avec le panneau de gauche, « Ton parcours est prêt » est déjà dit');
  assert.match(d, /\.ob-cote-on \.ob-account\.is-feuille>\.ob-acc-feuille\{margin:auto 0!important\}/, 'au milieu de la colonne');
});
