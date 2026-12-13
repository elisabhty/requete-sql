/* Elisa, 13 décembre, 14 h 53, sur la discussion du site : « dans le chat ça passe à la fin et ça reste pas sur la réponse dans le
   chat, et après les … mettre tu as besoin d’aide ? ».
   - Une réponse qui arrive (une question de la FAQ, la réponse de Requête depuis Telegram, le message de réception) : le fil
     s’arrête sur elle, avec la question au-dessus quand les deux tiennent, au lieu de filer tout en bas sous « D’autres
     questions » ou la carte de l’e-mail. Vu dans Chromium à 1 440 × 900 et 390 × 844, après trois questions de la FAQ.
   - La bulle de la mascotte : les trois points, puis « Tu as besoin d’aide ? », qui reste, tant que la discussion n’a pas été
     ouverte pendant la visite. */
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';

const js = readFileSync(new URL('../decouvrir/discussion.js', import.meta.url), 'utf8');
const fonction = nom => { const i = js.indexOf(`  function ${nom}(`); assert.ok(i >= 0, nom); return js.slice(i, js.indexOf('\n  }\n', i) + 4); };

test('une réponse qui arrive : le fil s’arrête sur elle, pas tout en bas', () => {
  const d = fonction('dessiner');
  assert.match(d, /if \(S\.versReponse && reponse\) \{ S\.versReponse = false; montrer\(reponse\); \}\n    else if \(bas \|\| !S\.charge\) fil\.scrollTop = fil\.scrollHeight;/);
  assert.match(d, /reponse = fil\.appendChild\(bulleChat\(T\.recu, 'rqd-l-recu'\)\)/, 'le message de réception aussi');
  assert.match(d, /if \(!moi && !suite\) reponse = l;\n      if \(moi\) reponse = null;/, 'le début de la dernière réponse ; rien si la dernière ligne est une question');
  assert.match(fonction('demander'), /S\.versReponse = true;\n      dessiner\(\);\n    \}, delai\(FAQ\[i\]\.a\)\);/, 'la réponse de la FAQ');
  assert.ok(!fonction('demander').includes('dessiner();\n      fil.scrollTop = fil.scrollHeight;\n    }, delai'), 'plus de saut en bas après la réponse');
  assert.match(fonction('lire'), /if \(S\.ouvert && neuves\.some\(function \(m\) \{ return m\.de === 'elisa'; \}\) && !premier\) S\.versReponse = true;/, 'la réponse de Requête');
  assert.match(js, /setTimeout\(function \(\) \{ S\.ecrit = false; S\.versReponse = true; dessiner\(\); \}, 1500\);/, 'le message de réception');
});

test('montrer : la question et sa réponse en haut du fil si elles tiennent, sinon le début de la réponse', () => {
  const essai = ({q, r, h, sh, doux = false}) => {
    const fil = {scrollTop: 900, clientHeight: h, scrollHeight: sh, getBoundingClientRect: () => ({top: 100}), scrollTo(o) { this.scrollTop = o.top; this.doux = o.behavior; }};
    const el = (top, bas, cls) => ({className: cls, getBoundingClientRect: () => ({top: 100 + top - 900, bottom: 100 + bas - 900})});
    const rep = el(r[0], r[1], 'rqd-l rqd-l-elisa');
    rep.previousElementSibling = el(q[0], q[1], 'rqd-l rqd-l-moi');
    vm.runInContext(fonction('montrer') + ';montrer(rep);', vm.createContext({fil, rep, Math, matchMedia: () => ({matches: !doux})}));
    return fil.scrollTop;
  };
  assert.equal(essai({q: [1000, 1060], r: [1080, 1400], h: 453, sh: 2000}), 988, 'les deux tiennent : la question en haut (12 px de marge)');
  assert.equal(essai({q: [1000, 1060], r: [1080, 1600], h: 453, sh: 2000}), 1068, 'trop longue : le début de la réponse');
  assert.equal(essai({q: [1000, 1060], r: [1080, 1400], h: 453, sh: 1300}), 847, 'jamais au-delà du bas du fil');
  assert.match(fonction('montrer'), /behavior: 'smooth'/, 'en douceur, sauf en mouvement réduit');
});

test('la bulle de la mascotte : les trois points, puis « Tu as besoin d’aide ? », qui reste', () => {
  assert.ok(js.includes("coucou: 'Tu as besoin d’aide ?'"), 'espace insécable devant le point d’interrogation');
  assert.ok(js.includes("coucou: 'Need help?'"));
  assert.ok(js.includes("else if (lireGarde(VU, true) !== '1') setTimeout(function () { if (!S.ouvert) parler(T.coucou, true); }, 3000);"),
    'à chaque page, tant que la discussion n’a pas été ouverte ; parler(…, true) : elle ne s’efface pas au bout de 9 s');
  assert.match(fonction('ouvrir'), /garder\(VU, '1', true\);/, 'la discussion ouverte : la question ne revient plus pendant la visite');
});
