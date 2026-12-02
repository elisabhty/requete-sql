#!/usr/bin/env node
/* Le référencement du site (2 décembre, Elisa : « Améliorer le seo de l’application (site internet) »).

   La fiche d’un parcours (decouvrir/module.html) est dessinée par JavaScript à partir de modules.js : pour un moteur de recherche,
   une page presque vide (ni le programme, ni les 71 cours). Ce script la dessine dans un navigateur et l’écrit dans le HTML, puis
   écrit les données structurées (schema.org) de l’accueil et de la fiche. Dans l’ordre :
     1. la fiche française : <main id="page" data-notrad> (le site anglais ne la traduit pas, il a la sienne), titre, description ;
        les données structurées françaises (accueil : organisation, site, appli ; fiche : cours, fil d’Ariane) ;
     2. le site anglais : node tools/langue/site.mjs --langue en construire (il garde l’empreinte des pages françaises finies) ;
     3. la fiche anglaise, dessinée depuis en/modules.js, et les données structurées anglaises.
   Dans le navigateur, la fiche se redessine par-dessus (le même contenu) : rien ne change pour le visiteur.

   À lancer après chaque changement de modules.js ou des pages du site, à la place de « site.mjs construire » :
     node tools/vitrine/prerendre.mjs */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { serveur, navigateur } from '../langue/commun.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const SITE = 'https://requeteapp.com/decouvrir/';
const ORG = 'https://requeteapp.com/#organisation';
const ICONE = 'https://requeteapp.com/assets/icon-512.png';
const BOUTIQUES = ['https://apps.apple.com/app/id6830361256', 'https://play.google.com/store/apps/details?id=fr.requete.app'];
const LANGUES = {
  fr: {dossier: 'decouvrir/', url: SITE, appli: 'Requête — Apprends le SQL', accueil: 'Accueil'},
  en: {dossier: 'decouvrir/en/', url: SITE + 'en/', appli: 'Requête — Learn SQL', accueil: 'Home'},
};

const lire = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const ecrire = (f, h) => fs.writeFileSync(path.join(ROOT, f), h);
const attr = s => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const texte = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const duree = sec => { const m = Math.round(sec / 60), h = Math.floor(m / 60); return 'PT' + (h ? h + 'H' : '') + (m % 60 ? (m % 60) + 'M' : h ? '' : '0M'); };
const remplacer = (h, re, par, quoi) => { if (!re.test(h)) throw new Error('introuvable : ' + quoi); return h.replace(re, () => par); };

/* Les données structurées, entre les deux repères de la page */
function donnees(f, graphe) {
  const js = JSON.stringify({'@context': 'https://schema.org', '@graph': graphe}).replace(/</g, '\\u003c');
  ecrire(f, remplacer(lire(f), /<!-- donnees-structurees:debut -->[\s\S]*?<!-- donnees-structurees:fin -->/,
    `<!-- donnees-structurees:debut --><script type="application/ld+json">${js}</script><!-- donnees-structurees:fin -->`, f + ' : les repères des données structurées'));
}

/* La fiche, dessinée par la page elle-même */
async function dessiner(b, srv, page) {
  const ctx = await b.newContext({viewport: {width: 1280, height: 900}, serviceWorkers: 'block'});
  await ctx.route(u => !/^http:\/\/127\.0\.0\.1:\d+\//.test(String(u)) && !/^(data|blob):/.test(String(u)), r => r.fulfill({status: 404, body: ''}));
  const p = await ctx.newPage();
  await p.goto(srv.base + page, {waitUntil: 'load'});
  await p.waitForSelector('#page .mh h1');
  const r = await p.evaluate(() => {
    const c = document.getElementById('page').cloneNode(true);
    c.querySelectorAll('.rv').forEach(e => e.classList.remove('in'));   // l’apparition au défilement repart de zéro
    const V = window.VITRINE, m = V.module('sql');
    return {
      html: c.innerHTML, titre: m.titre, seoTitre: m.seoTitre || m.titre + ' — Requête', description: m.seoDescription || m.accroche,
      niveau: m.niveau.texte, sec: V.secondes(m),
      chapitres: m.programme.map(x => ({titre: x.titre, sous: x.sous, sec: x.lecons.reduce((n, l) => n + (Number(l[2]) || 0), 0)})),
      competences: (m.competences || []).map(x => Array.isArray(x) ? x[0] : String(x)),
    };
  });
  await ctx.close();
  return r;
}

function fiche(langue, f) {
  const L = LANGUES[langue], page = L.dossier + 'module.html', url = L.url + 'module.html';
  let h = lire(page);
  h = remplacer(h, /<main id="page" data-notrad(?:="")?>[\s\S]*?<\/main>/, `<main id="page" data-notrad>${f.html}</main>`, page + ' : <main id="page" data-notrad>');
  h = remplacer(h, /<title>[^<]*<\/title>/, `<title>${texte(f.seoTitre)}</title>`, page + ' : le titre');
  h = remplacer(h, /<meta name="description" content="[^"]*">/, `<meta name="description" content="${attr(f.description)}">`, page + ' : la description');
  h = remplacer(h, /<meta property="og:title" content="[^"]*">/, `<meta property="og:title" content="${attr(f.seoTitre)}">`, page + ' : og:title');
  h = remplacer(h, /<meta property="og:description" content="[^"]*">/, `<meta property="og:description" content="${attr(f.description)}">`, page + ' : og:description');
  ecrire(page, h);
  donnees(page, [
    {'@type': 'Course', '@id': url + '#cours', name: f.titre, description: f.description, url, inLanguage: langue,
      educationalLevel: f.niveau, timeRequired: duree(f.sec), teaches: f.competences,
      provider: {'@type': 'Organization', '@id': ORG, name: 'Requête', url: SITE},
      syllabusSections: f.chapitres.map(c => ({'@type': 'Syllabus', name: c.titre, description: c.sous, timeRequired: duree(c.sec)}))},
    {'@type': 'BreadcrumbList', itemListElement: [
      {'@type': 'ListItem', position: 1, name: L.accueil, item: L.url},
      {'@type': 'ListItem', position: 2, name: f.titre, item: url}]},
  ]);
}

function accueil(langue) {
  const L = LANGUES[langue], page = L.dossier + 'index.html';
  const description = (lire(page).match(/<meta name="description" content="([^"]*)">/) || [])[1];
  if (!description) throw new Error(page + ' : pas de description');
  const desc = description.replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
  donnees(page, [
    {'@type': 'Organization', '@id': ORG, name: 'Requête', url: SITE, logo: ICONE, email: 'contact@requeteapp.com'},
    {'@type': 'WebSite', '@id': L.url + '#site', name: 'Requête', url: L.url, inLanguage: langue, publisher: {'@id': ORG}},
    {'@type': 'MobileApplication', '@id': L.url + '#appli', name: L.appli, description: desc, url: L.url, image: ICONE, inLanguage: langue,
      operatingSystem: 'iOS, Android', applicationCategory: 'EducationalApplication', installUrl: BOUTIQUES, publisher: {'@id': ORG}},
  ]);
}

const srv = await serveur(), b = await navigateur();
try {
  const fr = await dessiner(b, srv, '/decouvrir/module.html');
  fiche('fr', fr); accueil('fr');
  console.log(`Fiche française : ${fr.chapitres.length} modules, « ${fr.seoTitre} »`);
  execFileSync(process.execPath, ['tools/langue/site.mjs', '--langue', 'en', 'construire'], {cwd: ROOT, stdio: 'inherit'});
  const en = await dessiner(b, srv, '/decouvrir/en/module.html');
  fiche('en', en); accueil('en');
  console.log(`Fiche anglaise : ${en.chapitres.length} modules, « ${en.seoTitre} »`);
} finally {
  await b.close(); srv.close();
}
