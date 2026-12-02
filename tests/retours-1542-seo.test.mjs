/* 2 décembre, 15 h 42 (Elisa : « Améliorer le seo de l’application (site internet) »).
   - La fiche du parcours (module.html) n’était dessinée qu’en JavaScript : une page vide pour un moteur de recherche. Elle est
     écrite dans le HTML (tools/vitrine/prerendre.mjs), en français et en anglais, avec son titre, sa description, son adresse
     principale et ses données structurées (Course, BreadcrumbList). Si modules.js change, il faut relancer le script : ce test le dit.
   - L’accueil : une description à la longueur que Google affiche, l’organisation, le site et l’appli (schema.org), sans prix.
   - La racine (l’appli, qui renvoie au site) et la vidéo : leur adresse principale. Le plan du site : la fiche et la vidéo en plus. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const lire = p => fs.readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const SITE = 'https://requeteapp.com/decouvrir/';
const modules = f => { const ctx = {window: {}}; vm.runInNewContext(lire(f), ctx); return ctx.window.MODULES.find(m => m.id === 'sql'); };
const donnees = h => { const m = h.match(/<!-- donnees-structurees:debut --><script type="application\/ld\+json">([\s\S]*?)<\/script><!-- donnees-structurees:fin -->/); assert.ok(m, 'les données structurées'); return JSON.parse(m[1])['@graph']; };
const echap = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const espaces = s => s.replace(/&nbsp;|\u00a0|\u202f/g, ' ');   // « choisir ? » : une espace insécable d’un côté ou de l’autre

for (const [langue, dossier] of [['fr', 'decouvrir/'], ['en', 'decouvrir/en/']]) {
  test(`la fiche du parcours (${langue}) : écrite dans le HTML, à jour de modules.js, avec ses balises`, () => {
    const h = lire(dossier + 'module.html'), m = modules(dossier + 'modules.js');
    const main = ((h.match(/<main id="page" data-notrad>([\s\S]*?)<\/main>/) || [])[1] || '').replace(/&nbsp;|\u00a0|\u202f/g, ' ');
    assert.ok(main.includes('<h1>' + echap(m.titre) + '</h1>'), 'le titre du parcours');
    for (const chap of m.programme) {
      assert.ok(main.includes(espaces(echap(chap.titre))), chap.titre);
      for (const l of chap.lecons) assert.ok(main.includes(espaces(echap(l[0]))), `${l[0]} : relancer node tools/vitrine/prerendre.mjs`);
    }
    assert.ok(m.seoTitre && m.seoDescription && m.seoDescription.length <= 160, 'un titre et une description à la bonne longueur');
    assert.ok(h.includes(`<title>${echap(m.seoTitre)}</title>`));
    assert.ok(h.includes(`<meta name="description" content="${m.seoDescription}">`));
    assert.ok(h.includes(`<meta property="og:title" content="${m.seoTitre}">`));
    const url = SITE + (langue === 'en' ? 'en/' : '') + 'module.html';
    assert.ok(h.includes(`<link rel="canonical" href="${url}">`) && h.includes(`<meta property="og:url" content="${url}">`));
    const g = donnees(h), cours = g.find(x => x['@type'] === 'Course');
    assert.equal(cours.name, m.titre);
    assert.equal(cours.inLanguage, langue);
    assert.equal(cours.syllabusSections.length, m.programme.length, 'les 15 modules');
    assert.ok(/^PT\d+H(\d+M)?$/.test(cours.timeRequired));
    assert.equal(g.find(x => x['@type'] === 'BreadcrumbList').itemListElement.at(-1).item, url);
  });

  test(`l’accueil (${langue}) : la description, l’organisation, le site et l’appli ; aucun prix`, () => {
    const h = lire(dossier + 'index.html');
    const desc = h.match(/<meta name="description" content="([^"]*)">/)[1];
    assert.ok(desc.length <= 160, `${desc.length} caractères`);
    const g = donnees(h), types = g.map(x => x['@type']);
    assert.deepEqual(types, ['Organization', 'WebSite', 'MobileApplication']);
    const appli = g[2];
    assert.equal(appli.operatingSystem, 'iOS, Android');
    assert.equal(appli.inLanguage, langue);
    assert.deepEqual(appli.installUrl, ['https://apps.apple.com/app/id6830361256', 'https://play.google.com/store/apps/details?id=fr.requete.app']);
    assert.ok(!/"(offers|price|priceCurrency|aggregateRating)"/.test(JSON.stringify(g)), 'pas de prix ni de note sur le site');
    assert.ok(h.includes('"@type":"FAQPage"'), 'la FAQ reste');
  });
}

test('la racine renvoie au site, la vidéo a son adresse ; le plan du site', () => {
  assert.ok(lire('index.html').includes('<link rel="canonical" href="https://requeteapp.com/decouvrir/">'));
  assert.ok(lire('decouvrir/video.html').includes('<link rel="canonical" href="https://requeteapp.com/decouvrir/video.html">'));
  assert.ok(lire('decouvrir/en/video.html').includes('<link rel="canonical" href="https://requeteapp.com/decouvrir/en/video.html">'));
  const plan = lire('sitemap.xml');
  for (const p of ['', 'module.html', 'video.html', 'conditions.html', 'confidentialite.html', 'mentions-legales.html'])
    for (const loc of [SITE + p, SITE + 'en/' + p]) assert.ok(plan.includes(`<loc>${loc}</loc>`), loc);
  assert.ok(!plan.includes('connexion.html'), 'pas la page de renvoi (noindex)');
  assert.ok(lire('robots.txt').includes('Sitemap: https://requeteapp.com/sitemap.xml'));
});

test('le script est là et documenté', () => {
  const t = lire('tools/vitrine/prerendre.mjs');
  for (const k of ["'tools/langue/site.mjs', '--langue', 'en', 'construire'", "'@type': 'Course'", "'@type': 'MobileApplication'", 'data-notrad'])
    assert.ok(t.includes(k), k);
  assert.ok(lire('CARTE-DU-CODE.md').includes('tools/vitrine/prerendre.mjs'));
});
