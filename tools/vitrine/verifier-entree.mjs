/* Depuis le vrai lien « Commencer », en local, sans appels aux services externes.
   Avec Playwright et Chromium installés : node tools/vitrine/verifier-entree.mjs */
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {serveur, contexte} from '../langue/commun.mjs';

const {chromium} = createRequire(import.meta.url)('playwright');
const tailles = [[1440,900], [1280,720], [1024,620], [880,700], [1210,565], [768,1024], [390,714], [320,568], [568,320], [844,390]];
const erreurs = [];

async function verifier(page, etape, cibles) {
  await page.locator('#onboarding.on[data-ob-slide="' + etape + '"]').waitFor();
  await page.evaluate(() => document.fonts.ready);
  // Laisser finir l’entrée de la scène et la garde contre le double toucher.
  await page.waitForTimeout(800);
  if (etape === 'bonjour') await page.locator('#loader').waitFor({state:'hidden'});
  for (const [width, height] of tailles) {
    await page.setViewportSize({width, height});
    await page.waitForFunction(([w,h]) => innerWidth === w && innerHeight === h &&
      Math.abs(document.getElementById('app').clientHeight - h) <= 1, [width, height]);
    await page.evaluate(() => new Promise(ok => requestAnimationFrame(() => requestAnimationFrame(ok))));
    const problemes = await page.evaluate(selecteurs => {
      const root = document.querySelector('#onboarding'), cadre = root.querySelector('.ob-slides');
      const pied = root.querySelector('.ob-foot').getBoundingClientRect();
      const bas = pied.height && getComputedStyle(cadre).display !== 'contents' ? pied.top : innerHeight, soucis = [];
      if (cadre.scrollWidth > cadre.clientWidth + 1) soucis.push('défilement horizontal');
      for (const sel of selecteurs) {
        const elements = root.querySelectorAll(sel);
        if (!elements.length) soucis.push(sel + ' absent');
        for (const el of elements) {
          const r = el.getBoundingClientRect();
          if (!r.width || !r.height || r.top < -1 || r.left < -1 || r.right > innerWidth + 1 ||
              r.bottom > (el.closest('.ob-foot') ? innerHeight : bas) + 1) soucis.push(sel + ' hors cadre '+[r.left,r.right,r.top,r.bottom,bas].map(Math.round));
        }
      }
      return soucis;
    }, cibles);
    if (problemes.length) erreurs.push([await page.locator('html').getAttribute('lang'), etape, width, height, ...problemes]);
  }
}

async function verifierOffres(page, langue) {
  await page.waitForFunction(() => !obLock);
  // Afficher le vrai écran avec un parcours fictif. Aucun compte ni service de paiement.
  await page.evaluate(() => {
    Object.assign(draft, {name:'Élise', pays:'FR', genre:'f', niveau:'debutant', rythme:'regulier', freq:7, offre:'an'});
    window.REQUETE_ACHAT = {
      acheter() { throw Error('Achat interdit dans le test'); },
      prixEtat: () => 'oui', essaiConnu: () => true,
      essai: k => k === 'an' ? {n:7, unite:'jour'} : null,
      prix: k => ({prix:k === 'an' ? 44.99 : 5.99, devise:'EUR', texte:k === 'an' ? '44,99 €' : '5,99 €'})
    };
    obStep = OB_SLIDES.indexOf('paywall');
    paintOb();
  });
  await page.locator('.pw-offre.is-an').waitFor();
  await page.waitForTimeout(1200);
  for (const [width, height] of [[1180,757], [900,360], [540,360], ...tailles]) {
    await page.setViewportSize({width, height});
    await page.waitForTimeout(180);
    for (const offre of ['an','semaine']) {
      await page.locator('.pw-offre.is-' + offre).click();
      const problemes = await page.evaluate(async offre => {
        const root = document.querySelector('#onboarding'), soucis = [];
        const rect = sel => root.querySelector(sel).getBoundingClientRect();
        const defiler = async y => {
          root.scrollTop = y;
          await new Promise(ok => requestAnimationFrame(() => requestAnimationFrame(ok)));
        };
        await defiler(0);
        if (root.querySelector('.pw-offre[aria-checked="true"]')?.dataset.offre !== offre) soucis.push('sélection');
        const cadre = root.querySelector('.ob-slides'), pied = rect('.ob-foot');
        if ([root,cadre].some(el => el.scrollWidth > el.clientWidth + 1)) soucis.push('défilement horizontal');
        const plus = rect('.pw-plus'), badge = rect('.pw-reco');
        if (plus.right > rect('.pw-offres').left && badge.top < plus.bottom + 5) soucis.push('badge sur les avantages');
        for (const el of root.querySelectorAll('.pw-top button, .pw-offre, .pw-reco, .pw-frise, .pw-of-q')) {
          const r = el.getBoundingClientRect();
          if (r.width && (r.top < -1 || r.bottom > pied.top + 1 || r.left < -1 || r.right > innerWidth + 1 ||
              el.scrollWidth > el.clientWidth + 1)) soucis.push(el.className + ' hors cadre');
        }
        await defiler(root.scrollHeight);
        for (const sel of ['#ob-next','#ob-foot-note']) {
          // Mesurer le texte, sans le reflet animé ni la zone tactile élargie des liens.
          const r = rect(sel), contenu = document.createRange();
          contenu.selectNodeContents(root.querySelector(sel));
          if (!r.height || r.top < -1 || r.bottom > innerHeight + 1 || r.left < -1 || r.right > innerWidth + 1 ||
              [...contenu.getClientRects()].some(t => t.width && (t.left < r.left - 1 || t.right > r.right + 1)))
            soucis.push(sel + ' tronqué');
        }
        root.scrollTop = 0;
        return soucis;
      }, offre);
      if (problemes.length) erreurs.push([langue, offre, width, height, ...problemes]);
    }
  }
}

async function parcours(browser, base, langue) {
  const ctx = await contexte(browser, langue);
  try {
    const page = await ctx.newPage(), fr = langue === 'fr';
    page.on('pageerror', e => erreurs.push(e.message));
    await page.emulateMedia({reducedMotion: fr ? 'no-preference' : 'reduce'});
    await page.setViewportSize({width:1280, height:720});
    // Le navigateur piloté n’active le mode web qu’avec ce paramètre en local.
    await page.addInitScript(() => {
      if (location.search === '?depuis=site') history.replaceState(null, '', '?depuis=site&web=1');
    });
    // Le moteur SQL en cache peut être prêt avant le script des comptes.
    if (fr) await page.route(url => url.pathname === '/connexion.js', async route => {
      await new Promise(ok => setTimeout(ok, 600));
      await route.continue();
    });
    let wasm = 0;
    page.on('request', r => { if (new URL(r.url()).pathname === '/vendor/sqljs/sql-wasm.wasm') wasm++; });
    await page.goto(base + (fr ? '/decouvrir/' : '/decouvrir/en/'));
    await page.locator(fr ? 'a.btn.btn-p[href*="depuis=site"]' : '#goals [data-goal="work"]').first().click();
    await verifier(page, 'bonjour', ['.ob-bj-bulle', '.ob-bj-chat', '#ob-title', '.ob-bj-lead', '#ob-next', '#ob-skip']);
    assert.equal(wasm, 1, 'Le moteur SQL ne se télécharge qu’une fois');
    assert.equal(await page.locator('html').getAttribute('lang'), langue);
    if (!fr) assert.equal(await page.evaluate(() => draft.goal), 'work');
    await page.locator('#ob-skip').click();
    await verifier(page, 'account', ['.ob-provider', '.ob-acc-legal a']);
    await page.locator('.ob-back').click();
    await page.locator('#onboarding[data-ob-slide="bonjour"]').waitFor();
    await page.waitForTimeout(500);
    await page.locator('#ob-next').click();
    await verifier(page, 'stats', ['.ob-lead', '.ob-stats-l', '.ob-stats-btn']);
    await page.locator('.ob-stats-btn').last().click();
    await verifier(page, 'welcome', ['#ob-title', '.ob-lead', '.ob-welcome-demo', '.ob-proof-stats', '#ob-next']);
    await page.locator('#ob-next').click();
    await verifier(page, 'questions', ['.ob-qs-bulle', '.ob-qs-chat', '#ob-next']);
    await page.locator('#ob-next').click();
    await page.locator('#ob-prenom').fill('Léa');
    await verifier(page, 'name', ['.ob-chat', '#ob-prenom', '#ob-next']);
    await page.locator('#ob-next').click();
    await page.locator('#onboarding[data-ob-slide="pays"]').waitFor();
    await verifierOffres(page, langue);
    console.log(langue, tailles.length, 'tailles pour l’entrée,', tailles.length + 3, 'pour les deux offres');
  } finally { await ctx.close(); }
}

const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
const srv = await serveur();
try {
  for (const langue of ['fr','en']) await parcours(browser, srv.base, langue);
  assert.deepEqual(erreurs, []);
} finally {
  await browser.close();
  srv.close();
}
