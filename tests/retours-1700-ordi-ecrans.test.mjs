/* Elisa, 13 décembre, 17 h 00 : « regarde maintenant la session que j’ai ouverte pour améliorer la responsivité de manière UI UX ».
   Dans sa session (1 349 × 693, connectée, abonnée), les écrans gardaient la colonne du téléphone étirée sur 1 040 px : le parcours
   de l’accueil avec un grand vide à droite, les réglages de Mon compte en lignes de 1 000 px, la console sur une demi-carte de
   Pratiquer sous un bouton jaune d’un bord à l’autre, la barre de titre du téléphone en haut des onglets. Vu dans Chromium à
   1 100, 1 200, 1 349 et 1 920 px de large, et à 390 px (téléphone, inchangé). */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const app = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const css = readFileSync(new URL('../responsive.css', import.meta.url), 'utf8');
const section = css.slice(css.indexOf('/* ---------- 11. L’appli sur ordinateur, écran par écran'));

test('accueil : les chiffres et la série dans une colonne, dans le navigateur seulement', () => {
  assert.ok(app.includes("const railWeb=typeof appWeb==='function'&&appWeb();"));
  assert.ok(app.includes("const streak=(typeof homeStreakHTML==='function'?homeStreakHTML():'')+(railWeb?'</div>':'');"));
  assert.ok(app.includes("const stats=(railWeb?'<div class=\"lq-rail\">':'')+(typeof homeStatsHTML==='function'?homeStatsHTML():'');"));
  assert.ok(app.includes('</section>${stats}${streak}`'), 'les deux cartes du haut gardent leur ordre');
  assert.ok(section.includes('html.lq #home-hero>.lq-rail{display:flex;flex-direction:column;gap:16px;min-width:0}'));
});

test('accueil dès 1 180 px : le parcours dans la colonne principale, la colonne de droite reste en vue', () => {
  const m = section.slice(section.indexOf('@media (min-width:1180px){'));
  assert.ok(m.includes('html.lq.rq-web #scr-learn:is(.active,.push-back,.swipe-under){display:grid;grid-template-columns:minmax(0,1fr) clamp(300px,30%,350px);grid-template-rows:max-content max-content auto;'),
    'des lignes à leur taille (avec 1fr, la carte du cours, overflow:hidden, tombait à 36 px)');
  assert.ok(m.includes('html.lq.rq-web #scr-learn>#home-hero{display:contents}'));
  assert.ok(m.includes('html.lq.rq-web #scr-learn #home-hero>.lq-rail{grid-column:2;grid-row:2 / 4;align-self:start;position:sticky;top:20px;'));
  assert.ok(m.includes('html.lq.rq-web #scr-learn>#modules{grid-row:3;padding-right:0}'));
});

test('Mon compte dès 1 180 px : deux colonnes sous la carte violette', () => {
  assert.ok(section.includes('html.lq.rq-web #scr-compte #compte-body.acc-stack{display:grid!important;grid-template-columns:minmax(0,1.08fr) minmax(0,.92fr);'));
  assert.ok(section.includes('html.lq.rq-web #scr-compte #compte-body>.acct-col-main{grid-column:1}'));
  assert.ok(section.includes('html.lq.rq-web #scr-compte #compte-body>.acct-col-side{grid-column:2}'));
  assert.ok(app.includes('<div class="acct-col acct-col-main">') && app.includes('<div class="acct-col acct-col-side">'));
});

test('Pratiquer : la console seule prend la largeur, le bouton du défi à sa taille', () => {
  assert.ok(section.includes('html.lq.rq-web #app .journey-hub-list:not(:has(>.journey-resource~.journey-resource))>.journey-resource{grid-column:1 / -1}'));
  assert.ok(section.includes('html.lq.rq-web #app .journey-spotlight>.journey-primary{display:inline-flex;width:auto;min-width:min(320px,100%);'));
});

test('plus de barre de titre du téléphone sur les onglets, à côté du menu', () => {
  assert.ok(section.includes('html.lq.rq-web :is(#scr-planning,#scr-practice,#scr-library,#scr-compte)>.p-bar{display:none!important}'));
});

test('le survol à la souris, sans mouvement si on le refuse', () => {
  assert.ok(section.includes('@media (min-width:720px) and (hover:hover) and (pointer:fine){'));
  assert.ok(section.includes('html.lq.rq-web :is(.lq-stat,.lq-streak,.acct-stat.is-lien):hover{transform:translateY(-2px)}'));
  assert.ok(section.includes('@media (prefers-reduced-motion:reduce){html.lq.rq-web :is(.lq-stat,.lq-streak,.acct-stat.is-lien):hover{transform:none}}'));
});

test('tout est réservé au navigateur (html.rq-web) : l’app iPhone et Android ne changent pas', () => {
  const regles = section.split('\n').filter(l => /^\s*html\.lq[ .]/.test(l));
  for (const l of regles) assert.ok(l.includes('html.lq.rq-web') || l.includes('.lq-rail'), l.slice(0, 90));
});
