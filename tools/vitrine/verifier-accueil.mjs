/* Géométrie du menu et de la première leçon, sans compte ni appels externes.
   Avec Playwright et Chromium installés : node tools/vitrine/verifier-accueil.mjs */
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {serveur, contexte} from '../langue/commun.mjs';

const {chromium} = createRequire(import.meta.url)('playwright');
const formats = [
  [320,568], [568,320], [390,844], [844,390], [844,390,44], [390,844],
  [667,375], [720,320], [740,280], [768,1024], [800,360], [880,700],
  [900,660], [1024,380], [1180,338], [1349,693], [1920,1080]
];

async function accueil(ctx, base, langue) {
  const page = await ctx.newPage();
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto(base + '/?depuis=site&web=1');
  await page.locator('#onboarding.on').waitFor();
  // Réutiliser le rendu local des composants dans une page isolée, sans les scripts de l’appli.
  const contenu = await page.evaluate(async () => {
    state.name = 'Léa';
    state.plan = apercuPlan('debutant', 'regulier', 5);
    renderHomeHero();
    renderModules();
    await new Promise(ok => requestAnimationFrame(() => requestAnimationFrame(ok)));
    const styles = [...document.querySelectorAll('style,link[rel="stylesheet"]')].map(e => e.outerHTML).join('\n');
    const ecran = document.querySelector('#scr-learn').cloneNode(true);
    // Ce tracé décoratif est normalement redessiné par le script à chaque rotation.
    ecran.querySelectorAll('.lq-path').forEach(svg => svg.remove());
    const nav = document.querySelector('#tabbar').outerHTML;
    return '<!doctype html><html class="lq rq-web" lang="' + document.documentElement.lang + '"><head>' + styles +
      '</head><body><div id="app"><div class="stage">' + ecran.outerHTML + '</div>' + nav + '</div></body></html>';
  });
  await page.route(base + '/accueil-test', r => r.fulfill({contentType:'text/html; charset=utf-8', body:contenu}));
  await page.goto(base + '/accueil-test');
  await page.evaluate(() => document.fonts.ready);
  assert.equal(await page.locator('html').getAttribute('lang'), langue);
  await page.locator('.lq-hero-cta').waitFor();
  return page;
}

async function verifier(page, [width, height, encoche = 0]) {
  await page.setViewportSize({width, height});
  return page.evaluate(async bord => {
    const style = document.documentElement.style;
    for (const cote of ['left','right']) style.setProperty('--safe-' + cote, bord + 'px');
    style.setProperty('--safe-bottom', bord ? '21px' : '0px');
    await new Promise(ok => requestAnimationFrame(() => requestAnimationFrame(ok)));
    const erreurs = [], rect = sel => document.querySelector(sel).getBoundingClientRect();
    const onglets = document.querySelectorAll('#tabbar .tab');
    if (onglets.length !== 5) erreurs.push('onglet manquant');
    for (const onglet of onglets) {
      const r = onglet.getBoundingClientRect();
      if (r.height < 44 || r.width < 44 || r.top < 0 || r.bottom > innerHeight || r.left < bord || r.right > innerWidth - bord)
        erreurs.push(onglet.dataset.tab + ' hors cadre');
    }
    const nav = rect('#tabbar'), action = rect('.lq-hero-cta'), cours = rect('.lq-hero'), serie = rect('.lq-rail');
    if (action.height < 44 || action.top < 0 || action.bottom > (nav.top || innerHeight) ||
        action.left < (nav.top ? bord : nav.right) || action.right > innerWidth - bord) erreurs.push('bouton de leçon masqué');
    const zone = document.querySelector('#scr-learn');
    if (zone.scrollWidth > zone.clientWidth + 1) erreurs.push('débordement horizontal');
    if (innerWidth >= 768 && !bord && serie.left < cours.right) erreurs.push('statistiques sous le cours');
    if (innerWidth === 880 && rect('#modules .home-module').top >= innerHeight) erreurs.push('premier module invisible');
    return erreurs;
  }, encoche);
}

const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
const srv = await serveur();
try {
  for (const langue of ['fr','en']) {
    const ctx = await contexte(browser, langue);
    const page = await accueil(ctx, srv.base, langue);
    for (const format of formats) assert.deepEqual(await verifier(page, format), [], langue + ' ' + format.join(' × '));
    await ctx.close();
    console.log(langue, formats.length, 'affichages vérifiés');
  }
} finally {
  await browser.close();
  srv.close();
}
