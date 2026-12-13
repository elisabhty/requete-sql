/* Elisa, 5 novembre, 14 h : « Fais en sorte qu’on puisse partager le code qui mène vers l’application : rejoins-moi… La personne
   devra s’inscrire obligatoirement si elle n’a pas de compte ; si elle en a un, elle rejoint la salle sans taper le code ».
   - Salle d’attente : « Partager l’invitation » (la feuille de partage du téléphone, sinon l’invitation copiée) : « Rejoins-moi… »,
     le code, et le lien ?partie=CODE&de=pseudo.
   - Le lien mène à l’appli, jamais au site (le script de tête renvoyait un nouveau visiteur vers decouvrir/, l’invitation perdue).
   - Pas encore inscrit : l’accueil annonce l’invitation, « Je m’inscris », tout le parcours de bienvenue, puis « Rejoindre la salle ».
   - Déjà inscrit : on entre dans la salle sans taper le code.
   Vérifié dans un navigateur (402 et 320 px ; accueil aussi à 375 × 667 et 320 × 568) : l’hôte partage, une nouvelle venue s’inscrit
   puis entre, un inscrit entre directement ; l’hôte les voit arriver. */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import test from 'node:test';

const ROOT = path.resolve(import.meta.dirname, '..');
const lire = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const app = lire('index.html'), sw = lire('sw.js');
const cut = (a, b) => { const i = app.indexOf(a); assert.ok(i >= 0, a); const j = app.indexOf(b, i + a.length); assert.ok(j > i, b); return app.slice(i, j); };
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const pseudo = cut('const PS_CAR=', 'function psForme(v)') + cut('function psForme(v)', '\n') + '\n';
const nettoyer = cut('function jeuCleanCode(v){', '\n}\n') + '\n}\n';
const memoire = () => { const m = new Map(); return { m, getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) }; };

/* 13 novembre, 1 h 44 (Elisa : « retirer l’appli sur mon site ») : l’appli ne s’ouvre plus dans un navigateur. Le lien d’une
   invitation mène à la section iPhone du site, qui redit le code à entrer dans l’app (retours-0144-site.test.mjs). */
test('le lien d’une invitation mène à la section iPhone du site, qui redit le code ; l’app, le local et les tests gardent l’appli', () => {
  const tete = cut('<script>(function(){try{var q=location.search', '</script>').slice('<script>'.length);
  const visite = (search, { hote = 'requeteapp.com', protocole = 'https:', capacitor = false, pilote = false, local = {} } = {}) => {
    const vers = [], retires = [];
    const caches = { keys: () => ({ then: f => f(['requete-2026']) }), delete: k => retires.push('cache ' + k) };
    vm.runInContext(tete, vm.createContext({ location: { search, hostname: hote, protocol: protocole, replace: u => vers.push(u) },
      window: capacitor ? { Capacitor: {} } : { caches }, caches, localStorage: { getItem: k => (k in local ? local[k] : null) },
      navigator: { webdriver: pilote, serviceWorker: { getRegistrations: () => ({ then: f => f([{ unregister: () => retires.push('service worker') }]) }) } } }));
    return { vers, retires };
  };
  assert.deepEqual(visite('?partie=pret02&de=elisa_sql'), { vers: ['decouvrir/?partie=PRET02#mobile'], retires: ['service worker', 'cache requete-2026'] }, 'invité : la section iPhone, le code redit, l’ancienne appli hors ligne retirée');
  assert.deepEqual(visite('').vers, ['decouvrir/'], 'sans invitation : le site');
  /* 13 décembre (retours-0940-appli-web.test.mjs) : l’appli revient dans le navigateur. « Commencer » (?depuis=site), les anciens liens
     vers l’appli et l’aperçu de l’onboarding l’ouvrent ; qui a un parcours dans ce navigateur y revient par l’adresse principale. */
  assert.deepEqual(visite('?depuis=vitrine').vers, [], 'les anciens liens vers l’appli : l’appli');
  assert.deepEqual(visite('?depuis=site').vers, [], '« Commencer » sur le site');
  assert.deepEqual(visite('?app=onboarding').vers, []);
  assert.deepEqual(visite('', { local: { 'requete-sql-v3': '{"lessons":{},"onboarded":true}' } }).vers, [], 'un parcours dans ce navigateur');
  assert.deepEqual(visite('', { local: { 'requete-onboarding-reprise': '{"v":1}' } }).vers, [], 'un onboarding commencé');
  assert.deepEqual(visite('?partie=PRET02', { local: { 'requete-sql-v3': '{"onboarded":false}' } }).vers, ['decouvrir/?partie=PRET02#mobile'], 'un parcours pas commencé : le site');
  assert.deepEqual(visite('?partie=PRE02').vers, ['decouvrir/'], 'un code abîmé : le site, sans code');
  /* L’app iPhone, la mise au point en local et les navigateurs pilotés par les tests gardent l’appli */
  for (const o of [{ capacitor: true }, { hote: 'localhost' }, { hote: '127.0.0.1' }, { pilote: true }, { protocole: 'capacitor:' }, { protocole: 'file:' }])
    assert.deepEqual(visite('?partie=PRET02', o), { vers: [], retires: [] }, JSON.stringify(o));
  assert.ok(!app.includes('rq-vu-appli'), 'plus rien à retenir sur l’appareil');
});

test('l’invitation : lue dans le lien, gardée le temps de l’inscription, puis on entre dans la salle sans taper le code', () => {
  const bloc = cut('const JEU_INV=', 'function jeuEntrerInvitation(code){');
  const ouvrir = ({ search = '', onboarded = false, ss = memoire() } = {}) => {
    const appels = [];
    const ctx = vm.createContext({ URL, URLSearchParams, sessionStorage: ss, state: { onboarded },
      location: { search, href: 'https://requeteapp.com/' + search },
      history: { state: null, replaceState: (s, t, u) => appels.push('adresse ' + u) }, jeuEntrerInvitation: c => appels.push('entre ' + c) });
    vm.runInContext(pseudo + nettoyer + bloc, ctx);
    return { ctx, ss, appels };
  };
  /* Pas encore inscrit : gardée, rien d’autre */
  const a = ouvrir({ search: '?partie=pret02&de=Elisa_SQL&jeu=local' });
  assert.deepEqual(JSON.parse(JSON.stringify(a.ctx.jeuInvitation())), { code: 'PRET02', de: '@elisa_sql' });
  a.ctx.jeuFromUrl();
  assert.deepEqual(a.appels, []);
  assert.deepEqual([...a.ss.m], [['rq-jeu-invite', 'PRET02'], ['rq-jeu-invite-de', '@elisa_sql']]);
  /* Inscrite, la même page (l’adresse a pu perdre son invitation) : on entre, l’adresse et la mémoire nettoyées */
  const b = ouvrir({ onboarded: true, ss: a.ss });
  b.ctx.jeuFromUrl();
  assert.deepEqual(b.appels, ['adresse /', 'entre PRET02']);
  assert.equal(a.ss.m.size, 0);
  /* Déjà inscrit qui ouvre le lien : on entre tout de suite ; seuls partie et de quittent l’adresse */
  const c = ouvrir({ search: '?partie=PRET02&de=elisa_sql&jeu=local', onboarded: true });
  c.ctx.jeuFromUrl();
  assert.deepEqual(c.appels, ['adresse /?jeu=local', 'entre PRET02']);
  /* Un lien abîmé ne fait rien ; un pseudo bizarre est ramené à un pseudo possible */
  assert.equal(ouvrir({ search: '?partie=PRE02' }).ctx.jeuInvitation(), null);
  assert.equal(ouvrir({ search: '?partie=PRET02&de=%3Cb%3Ex%3C/b%3E' }).ctx.jeuInvitation().de, '@bxb');
  assert.equal(ouvrir({ search: '?partie=PRET02' }).ctx.jeuInvitation().de, '');
});

test('entrer : Défis passe derrière (la carte au code rempli si ça échoue), en pleine leçon on cherche sur place (19 h 40)', () => {
  const entrer = cut('function jeuEntrerInvitation(code){', '\n}\n') + '\n}\n';
  const lancer = ({ lecon = false, salle = null } = {}) => {
    const appels = [];
    const ctx = vm.createContext({ JEU: salle, jeuInvite: '', document: { body: { classList: { contains: c => c === 'in-lesson' && lecon } } },
      openJeu: c => { appels.push('défis ' + c); ctx.jeuInvite = c; }, jeuJoin: c => appels.push('rejoint ' + c), requestAnimationFrame: f => f(),
      jeuPseudoPuis: f => f(), jeuStart: (c, h, x, o) => appels.push('cherche ' + c + (o && o.verif && o.enLecon ? ' sur place' : '')) });
    vm.runInContext('var jeuInvite="";' + entrer, ctx);
    ctx.jeuEntrerInvitation('PRET02');
    return appels;
  };
  assert.deepEqual(lancer(), ['défis PRET02', 'rejoint PRET02']);
  assert.deepEqual(lancer({ lecon: true }), ['cherche PRET02 sur place'], '19 h 40 : en plein défi, on cherche la salle sans quitter la page');
  assert.deepEqual(lancer({ lecon: true, salle: { code: 'PRET02' } }), [], 'déjà dans cette salle (rechargement) : rien');
  /* La salle se rejoint comme d’habitude : le pseudo réservé sans rien demander, puis la salle (jeuJoin) */
  assert.ok(app.includes('  jeuPseudoPuis(()=>jeuStart(c,false,null,{nomId:\'jeu-nom\',parCode:true}));'));
  /* 8 novembre, 0 h 23 : personne dans la salle d’un code tapé (ou d’un lien) : retour à sa feuille, « Code introuvable. Vérifie-le et réessaie. » */
  assert.ok(app.includes("if(J.parCode&&typeof jeuCodeIntrouvable==='function'){jeuCodeIntrouvable(code);return;}") && app.includes("jeuCodeKo=jeuCleanCode(code);jeuInvite='';"));
});

test('pas encore inscrite : l’accueil annonce l’invitation, « Je m’inscris », tout le parcours, puis « Rejoindre la salle »', () => {
  const html = cut('function obInviteHTML(){', '\n}\n') + '\n}\n';
  const accueil = (inv, onboarded = false) => {
    const ctx = vm.createContext({ state: { onboarded }, esc, jeuInvitation: () => inv, lqStkSvg: k => `<svg data-k="${k}"></svg>` });
    vm.runInContext(html, ctx);
    return ctx.obInviteHTML();
  };
  const h = accueil({ code: 'PRET02', de: '@elisa_sql' });
  assert.ok(h.startsWith('<div class="ob-invite" role="note"><span class="ob-invite-stk" aria-hidden="true"><svg data-k="target"></svg></span>'), 'la cible des salles');
  assert.ok(h.includes('<b>@elisa_sql t’invite à un défi SQL</b><small>Inscris-toi pour rejoindre sa salle&nbsp;: tu y entres juste après.</small>'));
  assert.ok(accueil({ code: 'PRET02', de: '' }).includes('<b>Tu es invité·e à un défi SQL</b><small>Inscris-toi pour rejoindre la salle&nbsp;:'));
  assert.equal(accueil({ code: 'PRET02', de: '<i>' }).includes('<i>'), false, 'échappé');
  assert.equal(accueil(null), '');
  assert.equal(accueil({ code: 'PRET02', de: '@x' }, true), '', 'déjà inscrit : rien à annoncer');
  /* Sous le titre, à la place de la démo de la console ; le bouton dit « Je m’inscris » ; la vidéo du métier passe d’abord, comme pour
     tout nouveau venu (15 h 01 : « l’onboarding depuis le début ») */
  assert.ok(app.includes('Apprends à ton rythme, où que tu sois.</p>${invite}\n      <div class="ob-welcome-demo'), 'sous le texte d’accueil (le sien depuis le 11 novembre, 17 h 47)');
  assert.ok(app.includes("    obSetFooter(invite?'Je m’inscris':'Personnaliser mon parcours',()=>obGoto('questions'),"));
  assert.ok(app.includes("    obSetFooter(invite?'Je m’inscris':'Commencer',()=>obGoto('welcome'),"), '12 novembre : « Je m’inscris » dès la page « bonjour »');
  assert.ok(app.includes('  #onboarding .ob-screen.welcome.has-invite .ob-welcome-demo{display:none!important}'));
  /* 12 novembre, 18 h 06 (« Supprime la vidéo ») : plus de vidéo du métier dans l’appli, invité ou non */
  assert.ok(!app.includes('obVideoVoulue'));
  /* La dernière page */
  assert.ok(app.includes("    const inv=!state.onboarded&&typeof jeuInvitation==='function'?jeuInvitation():null;"));
  assert.ok(app.includes("<p class=\"ob-lead\">${inv?`${inv.de?`<b>${esc(inv.de)}</b> t’attend dans sa salle de défi`:'Ta salle de défi t’attend'}. Ta première leçon sera là à ton retour.`:'Commence par ta première leçon et avance jusqu’à ton objectif.'}</p>"));
  assert.ok(app.includes("    if(inv)obSetFooter('Rejoindre la salle',()=>obApresPret('salle'),'',''"), 'un seul bouton : la salle, après la connexion et le paywall (10 novembre)');
  /* 12 novembre, 12 h 24 (« pas de texte notifié noir ») : la reprise n’a plus de bandeau ; la dernière page annonce la salle */
  assert.ok(!app.includes("'On reprend là où tu en étais. La salle t’attend à la fin.'"));
});

/* 13 novembre, 9 h 56 : sans invitation, la fin de l’inscription mène à l’accueil (avant, elle ouvrait la première leçon). */
test('l’inscription finie : Défis puis la salle, sans ouvrir la première leçon ; sans invitation, l’accueil', () => {
  const fin = cut('function obTerminer(action){', '\nfunction celebrate(){');
  const terminer = (action, inv) => {
    const appels = [];
    const el = { classList: { remove() {} }, setAttribute() {} };
    const ctx = vm.createContext({ document: { getElementById: () => el }, obBarreEtat() {}, renderGreeting() {}, renderHomeHero() {}, renderProgress() {}, renderPlanning() {}, renderCompte() {},
      celebrate() {}, semaineOffset: 0, jourSel: null, state: { plan: { sessions: [{ lessons: [7] }] } }, isDefiId: () => false,
      switchTab: t => appels.push('onglet ' + t), openLesson: id => appels.push('leçon ' + id), requestAnimationFrame: f => f(),
      jeuInvitation: () => inv, jeuFromUrl() {}, setTimeout: (f, t) => appels.push(f === ctx.jeuFromUrl ? `invitation ${t} ms` : 'minuteur') });
    vm.runInContext('var semaineOffset=0,jourSel=null,OB_CHATS=[];' + cut('function obVersAccueil(){', '\n}') + '\n}\n' + fin, ctx);
    ctx.obTerminer(action);
    return appels;
  };
  assert.deepEqual(terminer('salle', { code: 'PRET02' }), ['onglet defis', 'invitation 450 ms']);
  assert.deepEqual(terminer('home', { code: 'PRET02' }), ['onglet defis', 'invitation 450 ms'], 'une invitation en attente passe avant la leçon');
  assert.deepEqual(terminer('home', null), ['onglet learn', 'invitation 450 ms'], 'l’accueil, sans leçon ouverte');
  assert.deepEqual(terminer('plan-ready', null), ['onglet planning', 'invitation 450 ms']);
});

test('« Partager l’invitation » : la feuille de partage avec « Rejoins-moi… », le code et le lien ; sinon l’invitation copiée', async () => {
  const bloc = cut('const JEU_SHARE_SVG=', 'async function jeuShare(){') + cut('async function jeuShare(){', '\n}\n') + '\n}\n';
  const partager = async ({ share = true, protocole = 'https:', search = '' } = {}) => {
    const vu = { partage: null, copie: null };
    const out = { textContent: '', classList: { remove() {} } };
    const ctx = vm.createContext({ JEU: { code: 'PRET02', nom: '@elisa_sql' }, encodeURIComponent,
      location: { protocol: protocole, origin: protocole === 'https:' ? 'https://requeteapp.com' : 'capacitor://localhost', pathname: protocole === 'https:' ? '/' : '/index.html', search },
      navigator: share ? { share: async d => { vu.partage = d; } } : {}, document: { getElementById: id => (id === 'jeu-copied' ? out : null) },
      jeuCopyText: async t => { vu.copie = t; }, buzz() {} });
    vm.runInContext(pseudo + bloc, ctx);
    await ctx.jeuShare();
    return { ...vu, dit: out.textContent };
  };
  const a = await partager();
  assert.deepEqual(JSON.parse(JSON.stringify(a.partage)), { title: 'Défi SQL sur Requête', text: 'Rejoins-moi sur Requête pour un défi SQL ! Code de la salle : PRET02', url: 'https://requeteapp.com/?partie=PRET02&de=elisa_sql' });
  const b = await partager({ protocole: 'capacitor:' });
  assert.equal(b.partage.url, 'https://requeteapp.com/?partie=PRET02&de=elisa_sql', 'depuis l’app iOS : le site public, pas l’adresse locale');
  const c = await partager({ share: false });
  assert.equal(c.copie, 'Rejoins-moi sur Requête pour un défi SQL ! Code de la salle : PRET02\nhttps://requeteapp.com/?partie=PRET02&de=elisa_sql');
  assert.equal(c.dit, 'Invitation copiée : colle-la dans un message à tes amis.');
  /* Collée dans « Entre le code », l’invitation donne le code, avec ou sans le lien */
  const n = vm.createContext({}); vm.runInContext(nettoyer, n);
  assert.equal(n.jeuCleanCode(c.copie), 'PRET02');
  assert.equal(n.jeuCleanCode('Rejoins-moi sur Requête pour un défi SQL ! Code de la salle : PRET02'), 'PRET02');
  assert.equal(n.jeuCleanCode('k7m 2qx'), 'K7M2QX');
  /* Dans la carte de la salle : le bouton plein, puis « Copier le code » */
  /* 10 novembre, 9 h 10 (Elisa : « Copier le code avant partager ») */
  assert.ok(app.includes('${codeTuiles()}<button type="button" class="jeu-btn is-wide jeu-copy" id="jeu-copy" onclick="jeuCopyCode()">${JEU_COPY_SVG}<span>Copier le code</span></button><button type="button" class="jeu-btn is-wide jeu-share${jeuPartageCalme()?\' is-calme\':\'\'}" id="jeu-share" onclick="jeuShare()">${JEU_SHARE_SVG}<span>Partager l’invitation</span></button>'));
  assert.ok(app.includes("'Tes amis entrent avec le lien de l’invitation, ou avec ce code.'") && !app.includes('J.pour'));
  assert.ok(app.includes('  html.lq #jeu-root .jeu-share{display:flex;align-items:center;justify-content:center;gap:9px;background:var(--accent)!important;'));
  assert.ok(sw.includes("const CACHE = 'requete-2026-11-29-module-v3176';") && app.includes("const SW_CACHE='requete-2026-11-29-module-v3176';"));
});
