/* 4 novembre, 18 h 55 – 19 h 10 (Elisa) : « Est-ce que tu peux me proposer quelque chose au niveau fonctionnel niveau défis, je suis
   perdue ? Est-ce qu’il y a des choses à revoir ? Des écrans à construire en plus ? Je me disais peut-être qu’on peut voir toutes les
   salles dispo plutôt que les amis (amis aussi, mais les deux). Il faut qu’on voie aussi le pays sur le compte au niveau défis. »
   Puis : « Pas remis à jour tous les lundis, all time, mais on peut voir par semaine ; bien faire attention à glisser par page, par
   ex. max 5, ensuite page 2, etc. » Ses choix : salle publique par défaut, drapeau affiché d’office, les trois onglets seulement.
   Vérifié dans un navigateur (390 × 844) avec une base simulée : un vrai glissé du doigt passe de la page 1 à la page 2. */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import test from 'node:test';

const ROOT = path.resolve(import.meta.dirname, '..');
const lire = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const app = lire('index.html'), lq = lire('ludique.css'), sw = lire('sw.js');
const MIG = fs.readdirSync(path.join(ROOT, 'supabase/migrations')).find(f => f.endsWith('_defis_trois_onglets.sql'));
const sql = MIG ? lire('supabase/migrations/' + MIG) : '';
const fn = (name, next) => { const i = app.lastIndexOf(`function ${name}(`); assert.ok(i > 0, name); const j = app.indexOf(next, i); assert.ok(j > i, next); return app.slice(i, j); };
const DEBUT = '/* ---------- Les défis en trois onglets : Jouer, Classement, Amis ----------';
const bloc = app.slice(app.indexOf(DEBUT), app.indexOf('function showScreen(){', app.indexOf(DEBUT)));

/* Le bloc des onglets dans un bac à sable : une base simulée (clsRpc), un document minimal, des minuteries à la main. */
function bac(o = {}) {
  const els = {}, appels = [], minut = [];
  const el = id => els[id] || (els[id] = { id, innerHTML: '', textContent: '', hidden: false, disabled: false, children: [], classList: { toggle() {}, add() {}, remove() {} }, querySelector: () => null, querySelectorAll: () => [], addEventListener() {}, getBoundingClientRect: () => ({ top: 0 }) });
  const ctx = vm.createContext({
    state: { salle: Object.assign({ pseudo: '@elisa_sql', pts: 2640 }, o.salle || {}), profile: { pays: 'FR' } },
    save() {}, localStorage: { getItem: () => o.prefs || null }, navigator: {}, Date, Math, JSON, Promise, Number, Object, Array, Set, Map, String, RegExp,
    document: { getElementById: id => (o.absents || []).includes(id) ? null : el(id), querySelector: () => null, querySelectorAll: () => [], hidden: false },
    setTimeout: (f, ms) => { minut.push([f, ms]); return minut.length; }, clearTimeout() {}, setInterval: () => 1, clearInterval() {}, requestAnimationFrame: f => f(),
    jeuSavedNom: () => 'elisa_sql'.replace(/^/, '@'), paysDuProfil: () => 'FR', paysNom: c => ({ FR: 'France', BE: 'Belgique' })[c] || c,
    paysDrapeau: c => `[${c}]`, salleKpi: () => ({ pts: 2640 }), sallePts: n => `${n} pts`, clsOn: () => !o.horsCls, clsCle: () => 'K'.repeat(32),
    clsSalle() { return ctx.state.salle; }, clsPts: n => String(n), clsQuitter() {}, psPage() {},
    clsRpc: (f, b) => { appels.push([f, b]); const r = o.rpc ? o.rpc(f, b) : {}; return r instanceof Promise ? r : Promise.resolve(r); },
    esc: s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'), escAttr: s => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;'),
    jeuInitial: n => String(n || '?').replace(/^@+/, '').charAt(0).toUpperCase(), perfColor: () => 2, lqStkSvg: k => `<svg data-k="${k}"></svg>`,
    JEU_NIVL: { f: 'Facile', m: 'Moyen', d: 'Difficile' }, jeuChallenges: () => [1, 2, 3, 4, 5], jeuNivAuto: () => 'f', jeuNiv: 'm', jeuNivUser: true,
    DEF_CHEV_SVG: '<svg data-k="chev"></svg>', CLS_FLAG_SVG: '<svg data-k="flag"></svg>', perfDay: () => 'Hier', CHALLENGES: [1], SQL: {},
    jeuStart: (...a) => appels.push(['jeuStart', ...a]), jeuPseudoPuis: f => f(), jeuRand: () => 'NOUV01', jeuNom: v => String(v || '').trim(),
    psForme: v => { const h = String(v || '').toLowerCase().replace(/[^a-z0-9._-]/g, '').slice(0, 15); return h ? '@' + h : ''; },
    psLibre: () => Promise.resolve({ ok: false, raison: 'pris' }), lqSay: t => appels.push(['say', t]), buzz() {}, lqAsk: () => Promise.resolve(false),
    prefersReduceMotion: () => true, renderDefisRoom() {}, jeuSavePrefs() {}, renderCompte() {}, jeuPaint() {}, JEU: null, activeTab: 'defis', jeuInvite: '',
    /* 14 novembre : l’historique de Mes stats revient à sa première page ; les pseudos longs vont à la ligne (pseudoBr) */
    perfHistPage: 0, pseudoBr: s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/([_.-])(?=[^\s<])/g, '$1<wbr>'),
  });
  vm.runInContext(bloc, ctx);
  return { ctx, els, el, appels, minut, ev: c => vm.runInContext(c, ctx), tick: () => { const l = minut.splice(0); l.forEach(([f]) => f()); } };
}
const attendre = () => new Promise(r => setImmediate(r));
/* Les objets du bac à sable viennent d’un autre domaine : on les compare par leur JSON. */
const J = v => JSON.parse(JSON.stringify(v));

test('la base : le pays, les salles publiques, les salles ouvertes, les drapeaux, le classement par pages de 5', () => {
  assert.ok(MIG, 'la migration du 4 novembre');
  assert.ok(sql.includes("alter table public.jeu_pseudo add column if not exists pays text;") && sql.includes("check (pays is null or pays ~ '^[A-Z]{2}$')"));
  assert.ok(sql.includes('alter table requete_private.salle add column if not exists publique boolean not null default false;'));
  for (const f of ['jeu_pays(text, text)', 'jeu_drapeaux(text[])', 'jeu_salle_publier(text, text, boolean)', 'jeu_salles_ouvertes(text)', 'jeu_classement_v2(text, text, text, integer, text, text[])']) {
    assert.ok(sql.includes(`revoke all on function public.${f} from public, anon, authenticated;`), f);
    assert.ok(sql.includes(`grant execute on function public.${f} to anon, authenticated;`), f);
  }
  assert.ok(sql.includes('revoke all on function requete_private.classement_base(text, text, text, text, text[]) from public, anon, authenticated;'), 'la base du classement reste privée');
  const ouv = sql.slice(sql.indexOf('create or replace function public.jeu_salles_ouvertes'));
  for (const k of ["where not m.parti and m.vu > now() - interval '55 seconds'", 'where s.publique and not s.solo and not s.fini',
    'not exists (select 1 from requete_private.manche x where x.code = s.code and x.generation = s.generation)', 'having count(v.pid) < 5', 'jj.masque', 'limit 20'])
    assert.ok(ouv.includes(k), k);
  const pub = sql.slice(sql.indexOf('create or replace function public.jeu_salle_publier'));
  assert.ok(pub.includes('m.pid = r.host and m.cle = k') && pub.includes("raise exception 'réservé à l’hôte' using errcode = '42501';"), 'seul l’hôte publie');
  const v2 = sql.slice(sql.indexOf('create or replace function public.jeu_classement_v2'));
  assert.ok(v2.includes('where b.pos > v_page * 5 and b.pos <= v_page * 5 + 5;'), '5 joueurs par page');
  assert.ok(v2.includes("'page', (b.pos - 1) / 5)"), 'la page où se trouve le joueur');
  const base = sql.slice(sql.indexOf('create or replace function requete_private.classement_base'));
  assert.ok(base.includes("p.cree >= (date_trunc('week', now() at time zone 'Europe/Paris') at time zone 'Europe/Paris')"), 'la semaine commence le lundi, heure de Paris');
  assert.ok(base.includes("case when p_periode = 'semaine' then coalesce(w.pts, 0) else j.pts::bigint end"), 'depuis toujours : le total, jamais remis à zéro');
  assert.ok(base.includes('rank() over (order by b.pts desc) as rang') && base.includes('row_number() over (order by b.pts desc, b.maj, b.id) as pos'));
});

test('l’écran : deux onglets (10 novembre), et « Mes stats » garde le tableau de bord et le barème', () => {
  assert.ok(app.includes('<div id="defis-tabs"></div>\n      <div id="defis-jouer" class="defis-panel" role="tabpanel" aria-labelledby="dx-tab-jouer">'));
  assert.ok(app.includes('<div id="defis-classement" class="defis-panel" role="tabpanel" aria-labelledby="dx-tab-classement" hidden></div>'));
  assert.ok(!app.includes('id="defis-amis"'), '10 novembre : plus d’onglet Adversaires');
  assert.ok(fn('renderDefis', '\n}\n').includes("if(typeof defisPeindre==='function')defisPeindre();"));
  const c = bac();
  c.ev("DEFIS.onglet='classement';defisPeindre()");
  assert.match(c.els['defis-tabs'].innerHTML, /role="tablist" aria-label="Défis"/);
  assert.match(c.els['defis-tabs'].innerHTML, /id="dx-tab-classement" class="room-opt on" aria-selected="true"/);
  assert.equal(c.els['defis-jouer'].hidden, true);
  assert.equal(c.els['defis-classement'].hidden, false);
  c.ev("defisOnglet('stats')");
  assert.match(c.els['defis-tabs'].innerHTML, /id="dx-tab-jouer" class="room-opt on"/, '« Mes stats » fait partie de Jouer');
  /* Refonte du 7 novembre : Mes stats est une page à part. Les onglets se cachent ; un seul retour, celui du haut, qui dit « Jouer »
     et y ramène (plus de pastille « ‹ Jouer » dans la page). */
  assert.equal(c.els['defis-tabs'].hidden, true);
  /* 8 novembre, 11 h 08 (« ce niveau premium ») : le bandeau violet de la feuille, ton avatar, « Mes stats », ton pseudo (retours-premium-defis) */
  const tete = c.els['defis-stats-tete'].innerHTML;
  assert.ok(tete.startsWith('<div class="dx-bande dx-stats-bande">') && tete.includes('<p class="room-kicker" id="dx-stats-k">Mes stats</p><h2 class="dx-stats-h" id="dx-stats-h">@elisa_sql</h2>'));
  c.ev("defisOnglet('classement')");
  assert.equal(c.els['defis-tabs'].hidden, false);
  assert.ok(fn('returnToParent', '\n}\n').includes("if(activeTab==='defis'&&typeof DEFIS!=='undefined'&&DEFIS.onglet==='stats'){defisOnglet('jouer');return;}"));
  assert.ok(fn('syncTabBack', '\n}\n').includes("tab==='defis'&&typeof DEFIS!=='undefined'&&DEFIS.onglet==='stats'?['Jouer','à l’onglet Jouer']:tabBackName(tab)"));
});

test('les drapeaux : le sien (masquable), ceux des autres demandés par lots, puis gardés', async () => {
  const c = bac({ rpc: (f, b) => f === 'jeu_drapeaux' ? b.p_pseudos.filter(q => q !== 'inconnu').map(q => ({ q, pseudo: '@' + q, pays: q === 'lea_data' ? 'BE' : null })) : {} });
  assert.equal(c.ev("jeuFlag('@elisa_sql')"), '<i class="jeu-flag" aria-hidden="true">[FR]</i>', 'le sien, depuis le profil');
  c.ctx.state.salle.paysVoir = false;
  assert.equal(c.ev("jeuFlag('@elisa_sql')"), '', 'masqué dans Mon compte');
  assert.equal(c.ev("jeuFlag('@lea_data')"), '', 'pas encore connu');
  c.ev("jeuFlag('@inconnu')");
  assert.equal(c.minut.length, 1, 'un seul lot');
  c.tick(); await attendre();
  assert.deepEqual(J(c.appels.filter(a => a[0] === 'jeu_drapeaux').map(a => a[1].p_pseudos)), [['lea_data', 'inconnu']]);
  assert.equal(c.ev("jeuFlag('@lea_data')"), '<i class="jeu-flag" aria-hidden="true">[BE]</i>');
  assert.equal(c.ev("jeuFlag('@inconnu')"), '', 'un pseudo inconnu n’a pas de drapeau');
  assert.equal(c.ev("jeuFlag('@tom',null)"), '', 'un pays donné vide : pas de drapeau, pas de demande');
  /* Les avatars des défis le portent (salle d’attente, podium, adversaires, « Tu joues en tant que ») */
  for (const k of ["${jeuInitial(p.name)}${typeof jeuFlag==='function'?jeuFlag(p.name):''}</b>", "${jeuInitial(x.name)}${typeof jeuFlag==='function'?jeuFlag(x.name):''}</b>",
    "${jeuInitial(m.n)}${typeof jeuFlag==='function'?jeuFlag(m.n):''}</b>", "${jeuInitial(nom)}${typeof jeuFlag==='function'?jeuFlag(nom):''}</b>"])
    assert.ok(app.includes(k), k);
  assert.ok(lq.includes('html.lq .jeu-av{position:relative}') && lq.includes('html.lq .jeu-av .jeu-flag{position:absolute;right:-6px;bottom:-5px;'));
});

test('le pays part avec le pseudo, une fois, et null quand on le masque', async () => {
  const c = bac({ rpc: f => f === 'jeu_pays' ? { ok: true } : {} });
  c.ev('paysSync()'); await attendre();
  assert.deepEqual(J(c.appels.at(-1)), ['jeu_pays', { p_cle: 'K'.repeat(32), p_pays: 'FR' }]);
  assert.equal(c.ctx.state.salle.paysEnv, 'FR');
  c.ev('paysSync()'); await attendre();
  assert.equal(c.appels.filter(a => a[0] === 'jeu_pays').length, 1, 'rien ne repart tant que rien ne change');
  c.ev('paysMontrer(false)'); await attendre();
  assert.deepEqual(J(c.appels.filter(a => a[0] === 'jeu_pays').at(-1)[1].p_pays), null);
  assert.equal(c.ctx.state.salle.paysVoir, false);
  assert.equal(c.ctx.state.salle.paysEnv, '');
  /* Mon compte : « Afficher mon drapeau », dans la feuille du pays depuis le 15 novembre (21 h 10) ; la ligne Pays dit quand il est masqué */
  assert.ok(!app.includes('dx-drapeau-row'), 'plus dans la liste des réglages');
  assert.ok(app.includes('<b>Afficher mon drapeau</b>') && app.includes('onchange="paysDrapeauBascule(this)" aria-label="Afficher mon drapeau dans les défis"'));
  assert.ok(fn('paysChanger', '\n}\n').includes('},{drapeau:!!paysDuProfil()});'), 'la feuille du pays, ouverte depuis Mon compte, le propose');
  assert.ok(app.includes("${o&&o.drapeau&&typeof paysDrapeauOptHTML==='function'?paysDrapeauOptHTML():''}"), 'sous le titre de la feuille');
  assert.ok(app.includes("(typeof paysMontre==='function'&&!paysMontre()?' · drapeau masqué':'')"), 'la ligne Pays le dit');
  assert.ok(fn('paysDrapeauBascule', '\n}\n').includes('paysMontrer(inp.checked);'));
  assert.ok(fn('psAdopter', '\n}\n').includes("if(typeof paysSync==='function')setTimeout(paysSync,0);"), 'dès que le pseudo est réservé');
  assert.ok(fn('paysChanger', '\n}\n').includes("if(typeof paysSync==='function')paysSync();"), 'quand le pays change');
});

test('Jouer : la carte du joueur ; les salles chargées sans les invalides ni les pleines ; plus de partie rapide', async () => {
  const c = bac();
  c.ev("DEFIS.cls.rangs={monde:12,pays:4,mon_pays:'FR'}");
  const moi = c.ev('defisMoiHTML()');
  /* 8 novembre, 11 h 08 (« ce niveau premium ») : les points dans la pastille jaune de la feuille, le rang à côté */
  assert.ok(moi.includes('<small><span class="dx-pc is-pts"><svg') && moi.includes('<span>2640 pts</span></span><span class="dx-me-rang">4<sup>e</sup> en France</span></small>') && moi.includes('aria-label="@elisa_sql\u00a0: 2640 pts, 4e en France. Voir mes stats"'));
  assert.ok(moi.includes('onclick="defisOnglet(\'stats\')"') && moi.includes('<i class="jeu-flag" aria-hidden="true">[FR]</i>'));
  c.ev("DEFIS.cls.rangs={monde:1,pays:null,mon_pays:null}");
  assert.ok(c.ev('defisMoiHTML()').includes('1<sup>er</sup> au classement'));
  /* Les salles ouvertes */
  const salles = [{ code: 'AAA111', niv: 'm', manches: 3, nb: 2, max: 5, hote: '@lea', pays: 'BE', joueurs: [] }, { code: 'BBB222', niv: 'm', manches: 1, nb: 4, max: 5, hote: '@tom', joueurs: [] },
    { code: 'CCC333', niv: 'f', manches: 1, nb: 4, max: 5, hote: '@kev', joueurs: [] }, { code: 'bad', niv: 'm', nb: 1, max: 5, hote: '@x' }, { code: 'DDD444', niv: 'm', manches: 1, nb: 5, max: 5, hote: '@plein' }];
  const r = bac({ rpc: f => f === 'jeu_salles_ouvertes' ? salles : {} });
  r.ev('sallesCharger(true)'); await attendre(); await attendre();
  assert.deepEqual(J(r.ev('DEFIS.salles.map(s=>s.code)')), ['AAA111', 'BBB222', 'CCC333'], 'les salles invalides ou pleines sont écartées');
  /* 5 novembre, 11 h 37 : plus de « Trouver une salle » ; 12 h 52 : plus de « Créer ma salle » non plus, le cadre n’a qu’un « Créer une salle » */
  assert.equal(r.ev('typeof jeuPartieRapide'), 'undefined');
  assert.equal(r.ev('typeof jeuSalleOuverte'), 'undefined');
});

test('« Rejoins une partie » : l’hôte et son drapeau, les places, le niveau, « Rejoindre » ; sans salle, la phrase d’Elisa', () => {
  const c = bac();
  c.ev("DEFIS.salles=[{code:'AAA111',niv:'m',manches:3,nb:2,max:5,hote:'@lea<b>',pays:'BE',joueurs:[]}]");
  c.ev('sallesRepeindre()');
  const h = c.els['dx-rejoindre'].innerHTML;
  assert.ok(h.includes('<h3 class="dx-rj-h" id="dx-rejoindre-h">Rejoins une partie</h3><span class="dx-live">1 en direct</span>'));
  assert.ok(h.includes('<b><span class="dx-nom">@lea&lt;b&gt;</span><span class="dx-pc is-gens is-doux"><svg') && h.includes('<span>2/5</span></span></b>'), 'le pseudo échappé, les places (la pastille aux silhouettes, 8 novembre)');
  assert.ok(h.includes('<small class="dx-pcs"><span class="dx-pc is-niv is-m is-blanc"><i class="jeu-bars is-m" aria-hidden="true"><b></b><b></b><b></b></i><span>Moyen</span></span><span class="dx-pc-t">3\u00a0manches</span></small>') && h.includes('<i class="jeu-flag" aria-hidden="true">[BE]</i>'));
  assert.ok(h.includes("onclick=\"sallesRejoindre('AAA111',this)\""));
  /* 12 h 52 : un seul cadre ; la rangée du barème reste dessous */
  assert.ok(!h.includes('defisCarte(') && !h.includes('Trouver une salle') && !h.includes('Créer ma salle'));
  assert.ok(c.els['defis-salles'].innerHTML.includes('<b>Comment sont calculés les points&nbsp;?</b>'));
  c.ev('DEFIS.salles=[]'); c.ev('sallesRepeindre()');
  assert.ok(c.els['dx-rejoindre'].innerHTML.endsWith('<p class="dx-vide is-aucune">Aucune salle à ton niveau&nbsp;? Crée la tienne et laisse les autres te rejoindre&nbsp;!</p>'));
  c.ev("DEFIS.salles=null;DEFIS.sallesErr='net'"); c.ev('sallesRepeindre()');
  assert.ok(c.els['dx-rejoindre'].innerHTML.includes('Pas de connexion&nbsp;: les salles ouvertes reviennent avec internet.'));
});

test('une salle créée est publique par défaut ; l’hôte la publie dès que la base la connaît', async () => {
  assert.ok(app.includes("let JEU=null,jeuNiv='f',jeuNb=1,jeuMode='solo',jeuNivUser=false,jeuVis='pub';"), 'publique par défaut (19 h 10)');
  assert.ok(fn('defisFeuilleHTML', '\n}\n').includes("${seg('vis',[['pub','<span aria-hidden=\"true\">🌍</span> Publique'],['priv','<span aria-hidden=\"true\">🔒</span> Privée']],jeuVis)}"), 'Publique ou Privée (8 novembre, 9 h 42)');
  assert.ok(app.includes("else jeuPseudoPuis(()=>jeuStart(jeuRand(6),true,null,{nomId:'jeu-nom',pub:jeuVis==='pub'}));"));
  assert.ok(app.includes("pub:!solo&&!!opts.pub,") && !app.includes('opts.pour') && app.includes("if(host&&JEU.pub&&typeof jeuPublier==='function')jeuPublier(JEU,0);"));
  let n = 0;
  const c = bac({ rpc: f => f === 'jeu_salle_publier' ? (++n < 3 ? { ok: false, raison: 'introuvable' } : { ok: true }) : {} });
  c.ev("JEU={code:'ABC123',solo:false,pub:true,created:true};jeuPublier(JEU,0)");
  for (let k = 0; k < 4; k++) { c.tick(); await attendre(); }
  assert.equal(c.appels.filter(a => a[0] === 'jeu_salle_publier').length, 3, 'des essais jusqu’à ce que la salle existe');
  assert.equal(c.ev('JEU.pubOk'), true);
  assert.deepEqual(J(c.minut.map(m => m[1])), [], 'puis plus rien');
  /* La salle d’attente le dit */
  const r = fn('jeuRender', '\nfunction jeuNextRound(){');
  assert.ok(r.includes("host?(J.pub?'Ta salle de défi':'Invite tes amis')"), '16 novembre : plus de salle « Défie @x » (le bouton Défier est retiré)');
  assert.ok(app.includes("if(host&&live.length<2)return '';"), '20 h 12 : seul dans sa salle, plus de carte sous les joueurs');
});

test('le classement : les 5 premiers, puis « … » et sa place (14 novembre), depuis toujours par défaut, sa place toujours là', async () => {
  const lignes = p => Array.from({ length: p < 4 ? 5 : 3 }, (_, i) => ({ id: 'id' + (p * 5 + i), pseudo: '@j' + (p * 5 + i), pays: 'FR', pts: 900 - (p * 5 + i), parties: 3, rang: p * 5 + i + 1, moi: p * 5 + i === 11 }));
  const c = bac({ rpc: (f, b) => f === 'jeu_classement_v2' ? { lignes: lignes(b.p_page), total: 23, moi: { rang: 12, pts: 889, page: 2 }, rangs: { monde: 12, pays: 4, mon_pays: 'FR' } } : {} });
  assert.equal(c.ev('DEFIS.periode'), 'tout', 'depuis toujours par défaut');
  c.ev('clsPageCharger(0)'); await attendre(); await attendre();
  const cls = c.appels.filter(a => a[0] === 'jeu_classement_v2');
  assert.deepEqual(J(cls[0]), ['jeu_classement_v2', { p_cle: 'K'.repeat(32), p_portee: 'monde', p_periode: 'tout', p_page: 0, p_pays: null, p_pseudos: null }]);
  /* 0 h 41 : 12e, le joueur juste devant (11e) n’est pas dans les 5 premiers : sa page (la 3e) se charge, une fois, pour l’écart */
  assert.deepEqual(cls.map(a => a[1].p_page), [0, 2], 'la page du joueur juste devant');
  assert.ok(c.els['dx-place'].innerHTML.includes('<p class="room-sub">1&nbsp;pt te sépare de @j10, 11<sup>e</sup>.</p><div class="dx-jauge" aria-hidden="true"><span class="dx-jauge-bar"><i style="width:100%"></i></span>'), 'l’écart et la jauge');
  /* 14 novembre, 0 h 32 (Elisa : « les 5 premiers dans les 3 onglets, puis … et ma place à moi ») : une seule liste, plus de pages */
  assert.equal(c.ev('clsPagesNb()'), 1, '23 joueurs : une seule liste');
  c.ev("DEFIS.cls.moi={id:'id11',pseudo:'@j11',pays:'FR',pts:889,parties:3,rang:12,page:2}");
  const suite = c.ev('clsMoiSuiteHTML(DEFIS.cls.pages[0])');
  assert.ok(suite.startsWith('<li class="dx-cls-etc"><span><b aria-hidden="true">…</b> 6\u00a0autres joueurs</span></li><li class="is-me is-r4" style="--i:6">'), '« … 6 autres joueurs » puis sa ligne');
  assert.ok(suite.includes('<span class="dx-rk">12</span>') && suite.includes('<b>@j11</b><small><i>Toi</i>'), 'à sa place, 12e');
  assert.equal(c.ev("clsMoiSuiteHTML([{id:'id11',moi:true,rang:12}])"), '', 'déjà dans les 5 premiers : rien de plus');
  c.ev("DEFIS.cls.moi={id:'id5',pseudo:'@j5',pts:894,parties:3,rang:6}");
  assert.ok(c.ev('clsMoiSuiteHTML(DEFIS.cls.pages[0])').startsWith('<li class="is-me is-r4" style="--i:6">'), '6e, juste derrière le 5e : sa ligne suit, sans « … »');
  c.ev("DEFIS.cls.moi={id:'id7',pseudo:'@j7',pts:892,parties:3,rang:8}");
  assert.ok(c.ev('clsMoiSuiteHTML(DEFIS.cls.pages[0])').includes('<span><b aria-hidden="true">…</b> 2\u00a0autres joueurs</span>'));
  c.ev("DEFIS.cls.moi={id:'x',pts:0,rang:30}");
  assert.equal(c.ev('clsMoiSuiteHTML(DEFIS.cls.pages[0])'), '', 'pas encore de points : pas de ligne');
  assert.ok(app.includes("const h=!v?clsAttenteHTML():i>0?v.map(clsLigneHTML).join(''):clsPodiumHTML(v)+v.filter(x=>Math.floor(+x.rang||0)>3).map(clsLigneHTML).join('')+clsMoiSuiteHTML(v);")
    && app.includes('if(ul._dxH!==h){ul.innerHTML=h;ul._dxH=h;}'), 'le podium, les 4e et 5e, puis sa ligne ; réécrits seulement s’ils changent');
  assert.ok(lq.includes('html.lq #scr-defis .dx-list>li.dx-cls-etc{') && lq.includes('html.lq #scr-defis .dx-cls-etc>span{'));
  /* 0 h 41 (« plus UI/UX ») : le podium des 3 premiers ; une place se touche (sa fiche), la tienne non ; une marche vide attend */
  const pod = c.ev('clsPodiumHTML(DEFIS.cls.pages[0])');
  assert.ok(pod.startsWith('<li class="dx-cls-pod"><div class="dx-pod" role="group" aria-label="Podium"><button type="button" class="dx-pod-m is-1" onclick="dxFicheCls(\'id0\')" aria-label="@j0, 1er, 900 points\u00a0: voir sa fiche">'));
  assert.ok(pod.includes('<span class="dx-pod-n" aria-hidden="true">@j0</span><small aria-hidden="true">900\u00a0pts</small><i class="dx-pod-bloc" aria-hidden="true">'), 'son pseudo, ses points, sa marche');
  const seul = c.ev("clsPodiumHTML([{id:'me',pseudo:'@elisa',pays:'FR',pts:385,parties:2,rang:1,moi:true}])");
  assert.ok(seul.includes('<div class="dx-pod-m is-1 is-me">') && seul.includes('<small aria-hidden="true"><i>Toi</i> · 385\u00a0pts</small>') && seul.includes('<span class="lq-sr">1er\u00a0: toi, @elisa, 385 points</span>'), 'seule classée : 1re, sans bouton');
  assert.ok(seul.includes('<div class="dx-pod-m is-2 is-libre">') && seul.includes('<span class="dx-pod-n" aria-hidden="true">À prendre</span><small aria-hidden="true">2<sup>e</sup> place</small>') && seul.includes('<div class="dx-pod-m is-3 is-libre">'), 'les marches vides attendent');
  assert.ok(lq.includes('html.lq :is(#scr-defis,#jeu-root) .dx-pod-m.is-1{order:2}') && lq.includes('html.lq :is(#scr-defis,#jeu-root) .dx-pod-m.is-2{order:1}'), 'dans l’ordre des places pour le lecteur d’écran, 2-1-3 à l’écran');
  c.ev("DEFIS.cls.moi={rang:12,pts:889,page:2}");
  c.ev('clsPlacePeindre()');
  assert.ok(!c.els['dx-place'].innerHTML.includes('dx-place-go'), 'plus de « Page 3 › » : sa ligne est dans la liste');
  /* La semaine, puis un pays : la clé change, les pages repartent de zéro */
  let n0 = c.appels.length;
  c.ev("DEFIS.periode='semaine';DEFIS.portee='pays';clsPageCharger(0)"); await attendre();
  assert.deepEqual(J(c.appels[n0][1]), { p_cle: 'K'.repeat(32), p_portee: 'pays', p_periode: 'semaine', p_page: 0, p_pays: 'FR', p_pseudos: null });
  n0 = c.appels.length;
  c.ev("DEFIS.portee='amis';clsPageCharger(0)"); await attendre();
  assert.ok(Array.isArray(c.appels[n0][1].p_pseudos), 'mes amis : leurs pseudos');
  /* La page reste dans son conteneur ; une seule, la navigation se cache (clsNavPeindre) */
  assert.ok(bloc.includes('clsNavPeindre();clsPageCharger(p);clsPageCharger(p+1);'), 'la page vue et la suivante se chargent');
});

test('sans la nouvelle base, le classement retombe sur l’ancien Top 12, en pages de 5', async () => {
  const top = Array.from({ length: 12 }, (_, i) => ({ id: 'i' + i, pseudo: '@p' + i, pts: 100 - i, parties: 1, rang: i + 1 }));
  const c = bac({ rpc: f => f === 'jeu_classement_v2' ? Promise.reject({ status: 404, code: 'PGRST202' }) : f === 'jeu_classement' ? { top, total: 40, moi: { id: 'i3', rang: 4, pts: 97 } } : {} });
  c.ev('clsPageCharger(0)'); await attendre(); await attendre(); await attendre();
  assert.equal(c.ev('DEFIS.cls.v1'), true);
  assert.deepEqual(J(c.ev('Object.keys(DEFIS.cls.pages)')), ['0', '1', '2']);
  assert.equal(c.ev('DEFIS.cls.total'), 12);
  assert.equal(c.ev('DEFIS.cls.moi.page'), 0);
});

test('la confidentialité, IOS.md, l’erreur réseau traduite, le cache et les versions', () => {
  const conf = lire('decouvrir/confidentialite.html');
  assert.ok(conf.includes('Une salle publique (le choix proposé quand tu en crées une) apparaît dans la liste des salles ouvertes («&nbsp;Rejoins une partie&nbsp;»)'));
  assert.ok(conf.includes('Ton pays y est enregistré avec lui, pour afficher ton drapeau à côté de ton pseudo dans les défis&nbsp;; tu peux le masquer dans Mon compte › Pays («&nbsp;Afficher mon drapeau&nbsp;»).'));
  assert.ok(conf.includes('Les autres joueurs voient le classement (5 joueurs par page, avec leur drapeau)'));
  assert.ok(conf.includes('<p class="lg-maj">Dernière mise à jour&nbsp;: 13 décembre 2026</p>'), /* 13 décembre : le paiement par carte */ 'mise à jour le 6 novembre (les durées de conservation), le 11 (l’alerte en notification), le 12 (le compte), puis le 14 (le jeu suit le compte)');
  const ios = lire('IOS.md');
  assert.ok(ios.includes('- **Défis en trois onglets**') && ios.includes('« Localisation approximative » (le pays)'));
  const ms = lire('multiplayer-security.js');
  assert.ok(ms.includes("/failed to fetch|load failed|network ?error|network request failed|abort/i.test(raw)") && ms.includes("const text = offline ? 'La salle est indisponible. Vérifie ta connexion et réessaie.' : raw;"), 'plus de « Load failed » brut');
  assert.ok(app.includes('<script src="multiplayer-security.js?v=12"></script>') && sw.includes("'./multiplayer-security.js?v=12',"));
  assert.ok(app.includes('<link rel="stylesheet" href="ludique.css?v=397">'));
  const cache = sw.match(/const CACHE = '([^']+)';/)[1];
  assert.ok(app.includes(`const SW_CACHE='${cache}';`) && cache === 'requete-2026-11-29-module-v3174');
});
