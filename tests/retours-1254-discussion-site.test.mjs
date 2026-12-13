/* Elisa, 13 décembre, 12 h 54 : « est-ce qu'on peut faire comme un chat mais avec le chat en bas avec une bulle on peut parler avec
   lui, mais comment je peux répondre à la personne ? » ; « oui » à la bulle faite maison, réponses depuis Telegram ; 13 h 01 :
   « non le chat sera que sur le site internet et s'arrête sur la partie de switch sur l'appli ».
   Ici, la bulle (decouvrir/discussion.js et discussion.css) : sur les cinq pages du site, en français et en anglais, et nulle part
   ailleurs (ni la vidéo de « Commencer », ni la connexion, ni l'appli) ; ses appels à la base ; ce qu'elle garde sur l'appareil ;
   la politique de confidentialité qui la décrit. Vue dans Chromium (bureau 1280 × 800, iPhone 390 × 844, site anglais) avec une
   base simulée : fermée, ouverte (accueil du chat et trois questions toutes prêtes), en discussion (réponse d'Elisa, e-mail). */
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import crypto from 'node:crypto';
import {readFileSync, existsSync} from 'node:fs';

const lire = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const empreinte = f => crypto.createHash('sha1').update(readFileSync(new URL('../' + f, import.meta.url))).digest('hex').slice(0, 8);
const js = lire('decouvrir/discussion.js'), css = lire('decouvrir/discussion.css');
const PAGES = ['index', 'module', 'conditions', 'confidentialite', 'mentions-legales'];

test('la bulle est sur les cinq pages du site, en français et en anglais, à la bonne version', () => {
  const vc = empreinte('decouvrir/discussion.css'), vj = empreinte('decouvrir/discussion.js');
  for (const p of PAGES) {
    const fr = lire(`decouvrir/${p}.html`), en = lire(`decouvrir/en/${p}.html`);
    assert.ok(fr.includes(`<link rel="stylesheet" href="discussion.css?v=${vc}">`), p);
    assert.ok(fr.includes(`<script src="discussion.js?v=${vj}" defer></script>`), p);
    assert.ok(en.includes(`<link rel="stylesheet" href="../discussion.css?v=${vc}">`), 'en/' + p);
    assert.ok(en.includes(`<script src="../discussion.js?v=${vj}" defer=""></script>`), 'en/' + p);
    assert.ok(!/class="rqd/.test(fr) && !/class="rqd/.test(en), 'rien de la bulle écrit dans la page (la construction du site anglais ne la dessine pas)');
  }
});

test('pas de bulle ailleurs : ni la vidéo de « Commencer », ni la connexion, ni l’appli', () => {
  for (const f of ['decouvrir/video.html', 'decouvrir/connexion.html', 'decouvrir/en/video.html', 'decouvrir/en/connexion.html', 'index.html']) {
    assert.ok(!lire(f).includes('discussion.js'), f);
  }
  assert.ok(!lire('sw.js').includes('discussion'), 'pas dans l’appli');
  assert.ok(js.includes("if (window.top !== window) return;"), 'ni dans un cadre');
  assert.ok(js.includes("if (document.documentElement.classList.contains('depuis-appli')) return;"), 'ni ouverte depuis l’appli');
  assert.ok(js.includes('if (navigator.webdriver && !essai) return;'), 'ni pour le navigateur qui construit le site anglais');
});

test('les appels : les trois fonctions ouvertes au site, avec la clé publique du site', () => {
  const appels = [...js.matchAll(/appel\('(discussion_\w+)'/g)].map(m => m[1]).sort();
  assert.deepEqual([...new Set(appels)], ['discussion_email', 'discussion_envoyer', 'discussion_lire']);
  assert.ok(js.includes("var BASE = 'https://ynuenrxozcpkrjdbeftc.supabase.co/rest/v1/rpc/';"));
  assert.ok(js.includes("var CLE_API = 'sb_publishable_xhqZIRNKel3gXW_rH_GajQ_8Jb7iNhv';"), 'la même clé publique que le compteur de visites');
  assert.ok(lire('decouvrir/mesure.js').includes("apikey: 'sb_publishable_xhqZIRNKel3gXW_rH_GajQ_8Jb7iNhv'"));
  assert.ok(js.includes("p_cle: S.cle, p_texte: e.texte, p_ref: e.ref, p_page: page(), p_langue: EN ? 'en' : 'fr'"));
  assert.ok(js.includes("p_cle: S.cle, p_apres: S.dernier, p_ouverte: ouvert"));
  assert.ok(js.includes("S.ouvert ? 4000 : 60000") && js.includes('if (document.hidden || !S.cle) return;'), 'relue toutes les 4 s ouverte, toutes les minutes sinon, jamais page cachée ni sans discussion');
});

test('sur l’appareil : rien avant le premier message, puis une clé au hasard que la base accepte', () => {
  assert.ok(js.includes("if (!S.cle) { S.cle = alea(43); garder(GARDE, S.cle); }"), 'la clé naît au premier message');
  assert.ok(/^[A-Za-z0-9_-]{32,64}$/.test('A'.repeat(43)) && js.includes("'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'"), 'les signes et la longueur que demande discussion_envoyer');
  assert.ok(js.includes('crypto.getRandomValues(o)'));
  assert.ok(js.includes("garder(VU, '1', true)") && js.includes("garder(PLUS_TARD, '1', true)"), 'le petit mot vu et « Plus tard » : le temps de la visite seulement');
  assert.ok(!/localStorage\.setItem\(VU|garder\(VU, '1'\)/.test(js));
});

test('les textes : tutoiement, espaces insécables du français, et l’anglais', () => {
  const fr = js.slice(js.indexOf("  } : {\n    bouton: 'Une question"), js.indexOf('  };', js.indexOf("  } : {\n    bouton: 'Une question")));
  for (const m of fr.matchAll(/'([^'\n]*)'/g)) assert.ok(!/ [?!:]/.test(m[1]), `espace insécable avant ? ! : dans « ${m[1]} »`);
  assert.ok(fr.includes('Une question ? Je suis là 🐾'));
  assert.ok(fr.includes('Écris-la ici : Requête te répond directement.'));
  assert.ok(fr.includes("idees: ['Comment marche l’essai gratuit ?', 'Je débute en SQL, c’est pour moi ?', 'Ça marche sur Android ?']"));
  assert.ok(js.includes("idees: ['How does the free trial work?', 'I’m new to SQL, is it for me?', 'Does it work on Android?']"));
  assert.ok(js.includes("var EN = /^en\\b/i.test(document.documentElement.lang || '');"), 'la langue de la page');
  /* 13 h 35, Elisa : « Ne pas mettre Elisa, mais Requete te répond » : aucun texte visible ne dit « Elisa » */
  const textes = js.slice(js.indexOf('  var T = EN ? {'), js.indexOf('  /* ---------- Petits outils'));
  assert.ok(!/Elisa/.test(textes), 'pas « Elisa » dans les textes');
  assert.ok(fr.includes("sousTitre: 'Requête te répond'") && js.includes("sousTitre: 'Requête replies to you'"));
  assert.ok(fr.includes("elisa: 'Requête'") && js.includes("l.appendChild(el('span', 'rqd-av rqd-av-chat' + (suite ? ' rqd-av-vide' : '')));"), 'ses réponses signées Requête, avec la mascotte');
});

test('les liens d’Elisa sont cliquables, le reste n’est que du texte', () => {
  const i = js.indexOf('  function morceaux(t) {'), j = js.indexOf('\n  }\n', i);
  const ctx = vm.createContext({});
  vm.runInContext(js.slice(i, j + 4), ctx);
  const r = JSON.parse(JSON.stringify(ctx.morceaux('Voici : https://requeteapp.com/decouvrir/conditions.html. Et <b>ça</b>')));
  assert.deepEqual(r, [{t: 'Voici : '}, {lien: 'https://requeteapp.com/decouvrir/conditions.html'}, {t: '. Et <b>ça</b>'}]);
  assert.ok(!/innerHTML\s*=\s*[^'";]*(texte|m\.texte|e\.texte)/.test(js), 'jamais de innerHTML avec un message');
  assert.ok(js.includes("a.rel = 'noopener noreferrer'"));
});

test('la bulle : la mascotte, plein écran sur téléphone, accessible', () => {
  assert.ok(existsSync(new URL('../decouvrir/discussion-chat.webp', import.meta.url)));
  assert.ok(css.includes('background:url(discussion-chat.webp) 50% 28%/112% no-repeat'), 'adresse relative au fichier : la même pour le site anglais');
  assert.ok(css.includes('@media (max-width:560px)') && css.includes('.rqd-panneau{position:fixed;inset:0;width:100%;height:100%;height:100dvh;border-radius:0;'));
  assert.ok(css.includes('@media (prefers-reduced-motion:reduce)'));
  assert.ok(js.includes('role="dialog" aria-labelledby="rqd-titre"') && js.includes('role="log" aria-live="polite"') && js.includes("ev.key === 'Escape'"));
  assert.ok(js.includes('<input class="rqd-pot" name="site" tabindex="-1" autocomplete="off" aria-hidden="true">') && js.includes('if (!t || pot.value) return;'), 'un piège à robots');
  assert.ok(js.includes("if (/[?&]discussion=1(?:&|$)/.test(location.search)) ouvrir();"), 'le lien de l’e-mail ouvre la discussion');
});

test('la politique de confidentialité décrit la discussion, en français et en anglais', () => {
  const fr = lire('decouvrir/confidentialite.html'), en = lire('decouvrir/en/confidentialite.html');
  assert.ok(fr.includes('<li id="discussion"><b>La discussion du site.</b>') && fr.includes('Telegram (Telegram Messenger Inc., hors de l’Union européenne)'));
  assert.ok(fr.includes('<li><b>La discussion du site</b>&nbsp;: effacée automatiquement 12&nbsp;mois après son dernier message.</li>'));
  assert.ok(fr.includes('la clé qui retrouve ta discussion (le temps de ta visite, il retient aussi que tu as vu le petit mot de la bulle)'));
  assert.ok(en.includes('<li id="discussion"><b>The website chat.</b>') && en.includes('(Telegram Messenger Inc., outside the European Union)'));
  assert.ok(en.includes('<b>The website chat</b>: automatically deleted 12&nbsp;months after its last message.'));
  assert.ok(js.includes("lienC.href = 'confidentialite.html#discussion';"));
});
