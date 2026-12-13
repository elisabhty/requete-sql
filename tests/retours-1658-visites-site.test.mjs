/* 2 décembre, 16 h 58 (Elisa : « On peut intégrer le nombre de visiteurs dans supa ? »). Le site compte ses visites lui-même,
   dans Supabase (site_noter), sans cookie, sans rien garder sur l’appareil, sans adresse IP ni identifiant : la page, la langue,
   l’arrivée sur le site, le site d’où l’on arrive (ou la source d’un lien de campagne), le type d’appareil. Rien depuis l’appli,
   pour les robots, ni hors de requeteapp.com. La page de confidentialité le dit. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import vm from 'node:vm';

const lire = p => fs.readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const CODE = lire('decouvrir/mesure.js');

function visite({chemin = '/decouvrir/', recherche = '', depuis = '', hote = 'requeteapp.com', robot = false, appli = false, mobile = false, cadre = false, laisse = null} = {}) {
  const envois = [], memo = new Map(laisse === null ? [] : [['rq-mesure-ref', laisse]]);
  const ctx = {
    sessionStorage: {getItem: k => memo.has(k) ? memo.get(k) : null, removeItem: k => memo.delete(k)},
    location: {hostname: hote, pathname: chemin, search: recherche},
    document: {referrer: depuis, documentElement: {classList: {contains: c => appli && c === 'depuis-appli'}}},
    navigator: {webdriver: false, userAgent: robot ? 'Mozilla/5.0 (compatible; Googlebot/2.1)' : 'Mozilla/5.0 (iPhone)'},
    matchMedia: () => ({matches: mobile}), innerWidth: mobile ? 390 : 1280,
    fetch: (url, o) => { envois.push({url, o, corps: JSON.parse(o.body)}); return Promise.resolve(); },
    URL, URLSearchParams, JSON,
  };
  ctx.window = ctx; ctx.top = cadre ? {} : ctx;
  vm.runInNewContext(CODE, ctx);
  envois.reste = memo.get('rq-mesure-ref') ?? null;
  return envois;
}

test('une arrivée depuis Google, puis une page du site : une visite, deux pages vues', () => {
  const [a] = visite({depuis: 'https://www.google.com/', mobile: true});
  assert.match(a.url, /\/rest\/v1\/rpc\/site_noter$/);
  assert.equal(a.o.method, 'POST');
  assert.deepEqual(a.corps, {p: {page: 'accueil', langue: 'fr', entree: true, source: 'google.com', appareil: 'mobile'}});
  const [b] = visite({chemin: '/decouvrir/module.html', depuis: 'https://requeteapp.com/decouvrir/'});
  assert.deepEqual(b.corps.p, {page: 'module', langue: 'fr', entree: false, source: null, appareil: 'ordinateur'});
});

test('un lien de campagne (utm_source) prime sur le site d’origine ; en direct, pas de source ; en anglais', () => {
  assert.equal(visite({recherche: '?utm_source=TikTok&utm_campaign=x', depuis: 'https://www.tiktok.com/'})[0].corps.p.source, 'tiktok');
  const direct = visite()[0].corps.p;
  assert.equal(direct.entree, true);
  assert.equal(direct.source, null);
  assert.equal(visite({chemin: '/decouvrir/en/video.html'})[0].corps.p.langue, 'en');
  assert.equal(visite({chemin: '/decouvrir/en/video.html'})[0].corps.p.page, 'video');
});

test('rien depuis l’appli, pour un robot, hors de requeteapp.com, ni pour la page de renvoi', () => {
  assert.equal(visite({appli: true}).length, 0);
  assert.equal(visite({robot: true}).length, 0);
  assert.equal(visite({hote: '127.0.0.1'}).length, 0);
  assert.equal(visite({chemin: '/decouvrir/connexion.html'}).length, 0);
});

test('le compteur ne garde rien : ni cookie, ni stockage, ni identifiant (il ne fait que lire et effacer rq-mesure-ref)', () => {
  const code = CODE.replace(/\/\*[\s\S]*?\*\//g, '');
  assert.ok(!/cookie|localStorage|indexedDB|setItem/.test(code));
  assert.deepEqual(code.match(/sessionStorage\.\w+\([^)]*\)/g), ["sessionStorage.getItem('rq-mesure-ref')", "sessionStorage.removeItem('rq-mesure-ref')"]);
});

/* 3 décembre : la vidéo intégrée à l’accueil (video.html?site) comptait une page vue de plus à chaque visite ; et le renvoi vers
   la page de la langue du navigateur (/decouvrir/ → /decouvrir/en/) faisait perdre le site d’origine (Google, TikTok…). */
test('la vidéo intégrée à l’accueil ne compte pas ; seule, la page vidéo compte', () => {
  assert.equal(visite({chemin: '/decouvrir/video.html', recherche: '?site', cadre: true}).length, 0);
  assert.equal(visite({chemin: '/decouvrir/video.html'}).length, 1);
});

test('après le renvoi de langue, le site d’origine est retrouvé, puis effacé', () => {
  const [a] = visite({chemin: '/decouvrir/en/', depuis: 'https://requeteapp.com/decouvrir/', laisse: 'google.com'});
  assert.equal(a.corps.p.entree, true); assert.equal(a.corps.p.source, 'google.com'); assert.equal(a.corps.p.langue, 'en');
  const d = visite({chemin: '/decouvrir/en/', depuis: 'https://requeteapp.com/decouvrir/', laisse: '-'});
  assert.equal(d[0].corps.p.entree, true); assert.equal(d[0].corps.p.source, null); assert.equal(d.reste, null);
  const [b] = visite({chemin: '/decouvrir/en/module.html', depuis: 'https://requeteapp.com/decouvrir/en/'});
  assert.equal(b.corps.p.entree, false);   // un clic dans le site reste un clic dans le site
  const [c] = visite({chemin: '/decouvrir/en/', depuis: 'https://www.bing.com/', laisse: 'google.com'});
  assert.equal(c.corps.p.source, 'bing.com');   // un reste d’une autre fois ne remplace pas une vraie origine
});

test('chaque page qui renvoie vers sa langue laisse le site d’origine au compteur', () => {
  for (const f of ['index', 'module', 'conditions', 'confidentialite', 'mentions-legales']) for (const d of ['', 'en/']) {
    const h = lire(`decouvrir/${d}${f}.html`);
    assert.ok(h.includes("if(cible!==p){try{sessionStorage.setItem('rq-mesure-ref',document.referrer?new URL(document.referrer).hostname.replace(/^www\\./,''):'-');}catch(x){}location.replace("), d + f);
  }
});

test('chaque page du site le charge, avec l’empreinte de son contenu ; les pages anglaises aussi', () => {
  const v = crypto.createHash('sha1').update(CODE).digest('hex').slice(0, 8);
  for (const f of ['index', 'module', 'video', 'conditions', 'confidentialite', 'mentions-legales']) {
    assert.ok(lire(`decouvrir/${f}.html`).includes(`<script src="mesure.js?v=${v}" defer></script>`), f);
    assert.ok(lire(`decouvrir/en/${f}.html`).includes(`<script src="../mesure.js?v=${v}" defer=""></script>`), 'en/' + f);   // écrit par le navigateur de site.mjs
  }
});

test('la page de confidentialité le dit, en français et en anglais', () => {
  /* 13 décembre : la phrase des cookies dit aussi la clé de la discussion du site (retours-1254-discussion-site) */
  const fr = lire('decouvrir/confidentialite.html'), en = lire('decouvrir/en/confidentialite.html');
  assert.ok(fr.includes('Ce site ne dépose aucun cookie et ne garde sur ton appareil que la langue choisie et, si tu écris dans la bulle de discussion, la clé qui retrouve ta discussion (le temps de ta visite, il retient aussi que tu as vu le petit mot de la bulle). Il compte lui-même ses visites, de façon anonyme&nbsp;: la page affichée, sa langue, le nom du site d’où tu arrives et le type d’appareil (téléphone ou ordinateur), sans adresse IP ni identifiant.'));
  assert.ok(fr.includes('<li><b>Les visites du site</b>&nbsp;: effacées automatiquement au bout de 13&nbsp;mois.</li>'));
  assert.ok(en.includes('It counts its own visits, anonymously') && en.includes('<b>Website visits</b>: automatically deleted after 13 months.'));
});

test('la base : une table privée, site_noter ouverte à tous, site_tableau au propriétaire, le ménage à 13 mois', () => {
  const m = lire('supabase/migrations/20261202194051_site_visites.sql');
  assert.ok(m.includes('alter table requete_private.site_visite enable row level security;'));
  assert.ok(m.includes('revoke all on requete_private.site_visite from public, anon, authenticated;'));
  assert.ok(m.includes('grant execute on function public.site_noter(jsonb) to anon, authenticated;'));
  assert.ok(m.includes('revoke all on function public.site_tableau(integer) from public, anon, authenticated;'));
  assert.ok(m.includes("interval '400 days'"), '13 mois');
  assert.ok(!/inet|ip_|adresse_ip|user_agent|x-forwarded-for/i.test(m.replace(/--.*$/gm, '')), 'ni adresse IP ni navigateur');
  for (const p of ['accueil', 'module', 'video', 'conditions', 'confidentialite', 'mentions-legales']) assert.ok(m.includes(`'${p}'`), p);
});
