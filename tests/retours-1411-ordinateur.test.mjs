/* Elisa, 13 décembre, 14 h 11, avec des captures de Preply (l’inscription en deux moitiés) et d’Uxcel (menu à gauche) : « regarde ces
   pages, elles s’adaptent bien au format écran d’ordi par rapport à mon site / appli que je trouve pas assez responsive quand il s’agit
   de switch vers un Mac ou ordi -> vérifie toutes les pages pour faire des ajustements niveau UI UX, ajoute ou modifie des trucs (appli
   web) et vérifie qu’on est bien fluide quand on passe de page en page (pas de petit grand flash, saut, etc.) depuis que l’on est sur
   mon site internet et qu’on clique sur commencer / pouvoir continuer sans inscription (sans compte) ».
   Vu dans Chromium, filmé image par image du site à l’onboarding puis jusqu’au paywall, et du paywall à l’appli, à 1 024 × 680,
   1 100 × 760, 1 280 × 800 et 1 440 × 900, en français et en anglais :
   - plus de cadre arrondi ni de marge : l’appli occupe la fenêtre ; le menu à gauche dès 900 px ;
   - l’onboarding en deux moitiés dès 1 024 px : le panneau de ton parcours à gauche, la page à droite ;
   - le bouton jaune ne bouge plus d’une page à l’autre (il montait de 50 px sur l’âge, le métier, « Comment as-tu connu… ») ;
   - venu du site, plus de logo qui s’affiche une demi-seconde avant l’onboarding ; l’onboarding refermé s’efface en fondu. */
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';

const lire = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const app = lire('index.html'), css = lire('responsive.css'), vit = lire('onboarding-vitrine.css'), en = lire('langue-en.js');
const bloc = (src, q, depuis = 0) => {
  const i = src.indexOf(`${q}{`, depuis); assert.ok(i >= 0, q);
  for (let k = src.indexOf('{', i), n = 0; k < src.length; k++) {
    if (src[k] === '{') n++;
    else if (src[k] === '}' && !--n) return src.slice(src.indexOf('{', i) + 1, k);
  }
};
const fonction = nom => { const i = app.indexOf(`function ${nom}(`); assert.ok(i >= 0, nom); return app.slice(i, app.indexOf('\n}\n', i) + 3); };

test('le script de tête marque le navigateur (html.rq-web) et ne montre le logo du chargement qu’au bout de 700 ms', () => {
  const tete = app.slice(app.indexOf('<script>(function(){try{var q=location.search') + 8, app.indexOf('</script>', app.indexOf('<script>(function(){try{var q=location.search')));
  const visite = (search, hote = 'requeteapp.com') => {
    const classes = new Set(), minuteurs = [], loader = {classList: new Set()};
    const doc = {documentElement: {classList: {add: c => classes.add(c)}}, getElementById: id => id === 'loader' ? {classList: {add: c => loader.classList.add(c)}} : null};
    const win = {};
    vm.runInContext(tete, vm.createContext({window: win, document: doc, setTimeout: (f, ms) => minuteurs.push([f, ms]),
      location: {search, hostname: hote, protocol: 'https:', replace() {}}, navigator: {}, localStorage: {getItem: () => null}}));
    minuteurs.forEach(([f]) => f());
    return {web: !!win.__rqWeb, classes: [...classes], lent: loader.classList.has('rq-lent'), ms: minuteurs.map(m => m[1])};
  };
  assert.deepEqual(visite('?depuis=site'), {web: true, classes: ['rq-web'], lent: true, ms: [700]}, '« Commencer » sur le site');
  assert.deepEqual(visite('?depuis=site', 'localhost'), {web: false, classes: [], lent: false, ms: []}, 'la mise au point, sans le web');
  assert.deepEqual(visite('?web=1', 'localhost'), {web: true, classes: ['rq-web'], lent: true, ms: [700]}, '?web=1 en local');
  assert.match(css, /html\.lq\.rq-web #loader:not\(\.fatal\):not\(\.rq-lent\)>\*\{opacity:0!important\}/, 'le logo caché tant que ça va vite');
});

test('sur le web, l’écran de chargement part dès que l’appli est prête ; ailleurs, il reste au moins une seconde', () => {
  const code = app.slice(app.indexOf('const LOADER_MIN_MS='), app.indexOf('\n}', app.indexOf('function hideLoader(')) + 2);
  const essai = web => {
    const minuteurs = [], loader = {classList: {contains: () => false, add() {}}, style: {}};
    const ctx = vm.createContext({window: web ? {__rqWeb: 1} : {}, document: {getElementById: () => loader}, performance: {now: () => 200},
      setTimeout: (f, ms) => minuteurs.push(ms)});
    vm.runInContext(code + ';hideLoader();', ctx);
    return minuteurs[0];
  };
  assert.equal(essai(true), 0, 'web : tout de suite');
  assert.equal(essai(false), 800, 'iPhone, Android, local : au moins 1 000 ms après l’ouverture');
});

test('dans un navigateur : plus de cadre arrondi, l’appli occupe la fenêtre ; le menu à gauche (complet dès 1 024 px depuis 15 h 18, retours-1518)', () => {
  const plein = bloc(css, '@media (min-width:600px)', css.indexOf('/* ---------- 10.'));
  assert.match(plein, /html\.lq\.rq-web body\{padding:0\}/);
  assert.match(plein, /html\.lq\.rq-web #app\{height:100dvh;min-height:100dvh;max-width:none;border-radius:0;box-shadow:none\}/);
  assert.match(plein, /html\.lq\.rq-web \.kbar\{bottom:0;width:100%;border-radius:0\}/);
  const menu = bloc(css, '@media (min-width:1024px) and (max-width:1179px)');
  assert.match(menu, /html\.lq\.rq-web\{--rq-side:216px;--tabbar-h:0px/);
  assert.match(menu, /html\.lq\.rq-web #app>\.stage\{margin-left:var\(--rq-side\)\}/);
  assert.match(menu, /html\.lq\.rq-web #app>\.tabbar\.tabbar\{\s*top:0;bottom:0;left:0;right:auto;width:var\(--rq-side\);/);
  assert.match(menu, /html\.lq\.rq-web #app>\.tabbar \.tab\{\s*flex:none!important;flex-direction:row;/);
  assert.match(menu, /html\.lq\.rq-web body\.in-lesson #app>\.stage\{margin-left:0\}/, 'pendant un cours, le menu s’efface');
  assert.match(bloc(css, '@media (min-width:720px)', css.indexOf('/* La barre de touches SQL : en bas de la fenêtre')),
    /html\.lq\.rq-web body:not\(\.in-lesson\) \.kbar\{left:var\(--rq-side\);right:auto;width:calc\(100% - var\(--rq-side\)\);margin:0;border-radius:0\}/);
  assert.ok(!/(^|[^.\w-])html\.lq #app\{height:100dvh/.test(css.slice(css.indexOf('/* ---------- 10.'))), 'l’app iPhone et Android gardent leur cadre (seulement html.rq-web)');
});

test('l’onboarding en deux moitiés dès 1 024 px : le panneau à gauche, la même taille dans le CSS et dans le code', () => {
  assert.ok(app.includes(`<aside class="ob-cote" id="ob-cote" aria-hidden="true"></aside>\n    <div class="ob-progress" id="ob-progress"></div>`), 'le panneau, décoratif');
  assert.ok(app.includes("const OB_COTE_MQ='(min-width:1024px) and (min-height:620px)';"));
  const deux = bloc(css, '@media (min-width:1024px) and (min-height:620px)');
  assert.match(deux, /html\.lq\.rq-web\{--ob-cote:clamp\(360px,40vw,620px\)\}/);
  assert.match(deux, /html\.lq\.rq-web #onboarding\.ob-vitrine\.ob-cote-on\{padding-left:var\(--ob-cote\)\}/);
  assert.match(deux, /html\.lq\.rq-web #onboarding\.ob-vitrine\.ob-cote-on>\.ob-cote\{display:flex\}/);
  /* 15 h 56 : dans une fenêtre d’au moins 720 px de haut (plus basse, la page a besoin de la place) */
  assert.match(bloc(css, '@media (min-width:1024px) and (min-height:720px)'), /\.ob-foot:not\(\.is-sans-bouton\)\{min-height:calc\(clamp\(34px,6\.6vh,58px\) \+ 160px\);padding-top:12px!important;justify-content:flex-start\}/,
    'le bouton jaune reste à la même hauteur, avec ou sans « Passer » dessous');
  assert.match(css, /#onboarding>\.ob-cote\{display:none\}/, 'caché partout ailleurs');
  assert.ok(app.includes("  obCote(slide);   // le panneau de gauche"), 'peint avec chaque page, avant sa mesure');
  assert.ok(app.includes("  obCote(slide);   // le panneau de gauche, dans un navigateur d’ordinateur (13 décembre, 14 h 11) : avant la mesure de la page\n  if(body.parentElement)body.parentElement.scrollTop=0;\n  obFitSoon();"));
  assert.ok(app.includes("  if(champ==='name'&&typeof obCote==='function')obCote('name');"), 'le prénom s’écrit dans le panneau en même temps');
  const c = fonction('obCote');
  assert.match(c, /const on=typeof appWeb==='function'&&appWeb\(\)&&typeof matchMedia==='function'&&matchMedia\(OB_COTE_MQ\)\.matches;/, 'jamais dans l’app iPhone ni Android');
  assert.match(c, /if\(!cote\.firstElementChild\)cote\.innerHTML=obCoteHTML\(\);/, 'le squelette une seule fois : rien ne clignote');
  /* Le paywall garde sa colonne à droite quand le panneau est là ; sans lui (iPad, fenêtre plus étroite), ses deux colonnes */
  const pw = bloc(vit, '@media (min-width:900px)', vit.indexOf('/* 13 décembre, 14 h 11 : dans un navigateur'));
  assert.equal((pw.match(/html #onboarding\.ob-vitrine:not\(\.ob-cote-on\) \./g) || []).length, 8);
  assert.ok(!/html #onboarding\.ob-vitrine \.(ob-screen\.)?ob-paywall/.test(pw));
});

test('le panneau : ce qui t’attend, puis une ligne par réponse, qui se remplit', () => {
  const draft = {name: 'Elisa', pays: 'FR', ageRange: '25-34', job: 'data', goal: 'career', niveau: 'bases', rythme: 'intensif', freq: 5};
  const ctx = vm.createContext({draft, paysNom: c => ({FR: 'France'})[c], accord: (f, h, n) => n, genreDe: () => '', natifTexte: t => t});
  for (const nom of ['OB_AGES', 'OB_JOBS', 'OB_GOALS', 'RYTHMES', 'OB_JOURS']) {
    const i = app.indexOf(`const ${nom}=`), j = app.indexOf('];', i) + 2; vm.runInContext(app.slice(i, j).replace('const ', 'var '), ctx);
  }
  vm.runInContext(fonction('obJobNom') + fonction('obRythmeMinutes') + fonction('obCoteValeur'), ctx);
  const v = k => vm.runInContext(`obCoteValeur(${JSON.stringify(k)})`, ctx);
  assert.deepEqual(['name', 'pays', 'age', 'job', 'goal', 'niveau', 'rythme', 'freq'].map(v),
    ['Elisa', 'France', '25 à 34 ans', 'Data ou développement', 'Me reconvertir dans la data', 'Je connais les bases', '30 min par séance', '5 jours par semaine']);
  draft.freq = 7; assert.equal(v('freq'), 'Tous les jours');
  draft.goal = ''; assert.equal(v('goal'), '', 'pas encore répondu');
  const h = fonction('obCoteHTML');
  assert.match(h, /Ce qui t’attend/); assert.match(h, /modules, du premier SELECT à l’entretien/);
  assert.match(h, /Ton parcours sur mesure/); assert.match(h, /font déjà confiance à Requête/);
  const c = fonction('obCote');
  assert.match(c, /passe\?'Non précisé':''/, 'une question passée : « Non précisé »');
  assert.match(c, /Fin estimée le \$\{e\}/, 'la date de fin, une fois les jours choisis');
  assert.match(c, /\.style\.setProperty\('--obc-p'/, 'pas --p : déjà déclaré ailleurs (@property, sans héritage)');
  for (const k of ['Ce qui t’attend', '{1} modules, du premier SELECT à l’entretien', '+ {1} autres modules', 'leçons vidéo', 'Ton parcours sur mesure',
    'Ton parcours prend forme', '{prenom}, ton parcours prend forme', 'Âge', 'Activité', 'Objectif', 'Séance', 'Rythme', 'Non précisé',
    '{1} min par séance', '{1} jours par semaine', 'Fin estimée le {1} {m1}', '<1>+{1} apprenant·es</1> font déjà confiance à Requête'])
    assert.ok(en.includes(`    ${JSON.stringify(k)}: `), `en anglais : ${k}`);
});

test('l’onboarding refermé dans un navigateur : son violet s’efface sur l’appli, au lieu d’un passage sec', () => {
  const v = fonction('obVoileWeb');
  assert.match(v, /if\(!\(typeof appWeb==='function'&&appWeb\(\)\)\|\|prefersReduceMotion\(\)\)return;/, 'web seulement, et pas en mouvement réduit');
  assert.ok(fonction('closeOnboardingAuth').includes('  obVoileWeb();\n'));
  assert.ok(fonction('obTerminer').includes("  if(typeof obVoileWeb==='function')obVoileWeb();\n"));
  assert.match(css, /\.rq-voile-ob\{position:absolute;inset:0;z-index:179;pointer-events:none;/, 'sous l’onboarding (z-index 180) s’il se rouvre aussitôt (la garde)');
});
