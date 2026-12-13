/* Elisa, 13 décembre, 12 h 54 : « est-ce qu'on peut faire comme un chat mais avec le chat en bas avec une bulle on peut parler avec
   lui, mais comment je peux répondre à la personne ? » ; « oui » à la bulle faite maison, réponses depuis Telegram ; 13 h 01 :
   « le chat sera que sur le site internet et s'arrête sur la partie de switch sur l'appli ».
   Ici, la fonction discussion-telegram (supabase/functions/discussion-telegram/handler.mjs), avec une base et un Telegram simulés :
   la copie des messages pour Elisa, le lien qui relie sa conversation, ses réponses (👍, l'e-mail si la personne est partie),
   et le secret du webhook. La base elle-même (la migration) est vérifiée plus bas, sur son texte. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createDiscussionHandler, copie, mailReponse, secretWebhook, codeLien, TEXTES} from '../supabase/functions/discussion-telegram/handler.mjs';

const lire = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const JETON = '123456:ABCdefGhIJKlmnoPQRstuVWxyz';
const URL_F = 'https://ynuenrxozcpkrjdbeftc.supabase.co/functions/v1/discussion-telegram';

function monter({chat = 4242, attente = [], repondre = null, mail = {ok: true}} = {}) {
  const appels = {rpc: [], tg: [], mails: [], journal: []};
  let lie = chat;
  let n = 900;
  const rpc = async (nom, args) => {
    appels.rpc.push([nom, args]);
    if (nom === 'discussion_chat') return lie;
    if (nom === 'discussion_lier') { if (lie == null) lie = args.p_chat; return {ok: lie === args.p_chat}; }
    if (nom === 'discussion_prendre') { const m = attente.splice(0); return {chat: lie, messages: lie == null ? [] : m}; }
    if (nom === 'discussion_repondre') return repondre ? repondre(args) : {ok: false, raison: 'inconnue'};
    return true;
  };
  const telegram = async (methode, corps) => {
    appels.tg.push([methode, corps]);
    if (methode === 'sendMessage') return corps.text.includes('ECHEC') ? {ok: false, description: 'Bad Request: chat not found'} : {ok: true, result: {message_id: ++n}};
    if (methode === 'getMe') return {ok: true, result: {username: 'requete_aide_bot'}};
    return {ok: true, result: true};
  };
  const envoyerMail = async (corps, unique) => { appels.mails.push([corps, unique]); return mail; };
  const h = createDiscussionHandler({jeton: JETON, rpc, telegram, envoyerMail, url: URL_F, mailDe: 'Requête <retours@requeteapp.com>',
    mailRepondreA: 'contact@requeteapp.com', journal: q => appels.journal.push(q)});
  return {h, appels};
}
const post = (corps, entetes = {}) => new Request('https://x/discussion-telegram', {method: 'POST', headers: {'content-type': 'application/json', ...entetes}, body: JSON.stringify(corps)});
const deTelegram = async (corps) => post(corps, {'x-telegram-bot-api-secret-token': await secretWebhook(JETON)});
const message = (texte, {chat = 4242, id = 50, reponseA = null} = {}) => ({update_id: 1, message: {message_id: id, chat: {id: chat, type: 'private'}, text: texte,
  ...(reponseA ? {reply_to_message: {message_id: reponseA}} : {})}});

test('sans la clé du bot : en veille, rien de pris', async () => {
  const h = createDiscussionHandler({jeton: '', rpc: async () => { throw new Error('jamais'); }, telegram: async () => ({}), envoyerMail: async () => ({})});
  assert.deepEqual(await (await h(post({}))).json(), {ok: false, raison: 'veille'});
});

test('la copie d’un message pour Elisa : la discussion, la page, l’e-mail, le texte, et comment répondre', async () => {
  assert.equal(copie({discussion: 12, rang: 1, page: 'accueil', langue: 'fr', email: null, texte: ' Bonjour,\r\nl’essai est gratuit ? '}),
    '💬 Site · discussion n°12 · 1er message\nPage : accueil · français\nE-mail : pas laissé (pour l’instant)\n\nBonjour,\nl’essai est gratuit ?\n\n↩️ Fais « Répondre » sur ce message pour lui écrire.');
  assert.equal(copie({discussion: 12, rang: 3, page: 'module', langue: 'en', email: 'lea@exemple.fr', texte: 'Merci !'}),
    '💬 Site · discussion n°12 · 3e message\nE-mail : lea@exemple.fr\n\nMerci !', 'la suite : sans redire la page ni le mode d’emploi');

  const {h, appels} = monter({attente: [{id: 7, discussion: 12, rang: 1, page: 'accueil', langue: 'fr', texte: 'Salut'}, {id: 8, discussion: 13, rang: 1, texte: 'ECHEC'}]});
  const r = await (await h(post({}))).json();
  assert.deepEqual(r, {ok: false, envoyes: 1});
  const envoi = appels.tg.find(([m]) => m === 'sendMessage')[1];
  assert.equal(envoi.chat_id, 4242);
  assert.deepEqual(envoi.reply_markup, {force_reply: true, input_field_placeholder: 'Ta réponse à la discussion n°12'}, 'Telegram ouvre la réponse tout de suite');
  assert.deepEqual(appels.rpc.filter(([n]) => n === 'discussion_noter').map(([, a]) => a), [{p_message: 7, p_telegram: 901}], 'le numéro de la copie, pour retrouver la discussion');
  assert.deepEqual(appels.rpc.find(([n]) => n === 'discussion_rendre')[1], {p_ids: [8]}, 'la copie ratée attend de nouveau');
});

test('pas encore relié : les messages attendent ; le lien d’installation relie la conversation d’Elisa, une seule fois', async () => {
  const {h, appels} = monter({chat: null, attente: [{id: 1, discussion: 1, rang: 1, texte: 'Coucou'}]});
  assert.deepEqual(await (await h(post({}))).json(), {ok: true, raison: 'pas relie', envoyes: 0});
  const inst = await (await h(new Request('https://x/discussion-telegram?installer=1'))).json();
  const code = await codeLien(JETON);
  assert.deepEqual(inst, {ok: true, bot: '@requete_aide_bot', relie: false, lien: `https://t.me/requete_aide_bot?start=${code}`});
  const wh = appels.tg.find(([m]) => m === 'setWebhook')[1];
  assert.deepEqual(wh, {url: URL_F, secret_token: await secretWebhook(JETON), allowed_updates: ['message'], max_connections: 5});
  assert.match(wh.secret_token, /^[0-9a-f]{48}$/, 'des signes que Telegram accepte');

  await h(await deTelegram(message('/start mauvais', {chat: 666})));
  assert.ok(!appels.rpc.some(([n]) => n === 'discussion_lier'), 'sans le bon code, personne n’est relié');
  await h(await deTelegram(message('/start ' + code, {chat: 4242})));
  assert.deepEqual(appels.rpc.find(([n]) => n === 'discussion_lier')[1], {p_chat: 4242});
  assert.ok(appels.tg.some(([m, c]) => m === 'sendMessage' && c.text === TEXTES.bienvenue));
  const apres = await (await h(new Request('https://x/discussion-telegram?installer=1'))).json();
  assert.equal(apres.relie, true);
  assert.equal(apres.lien, null, 'une fois relié, le lien ne se donne plus');
});

test('le webhook : sans le bon secret, refusé ; le bot ne parle qu’à Elisa', async () => {
  const {h, appels} = monter();
  assert.equal((await h(post(message('Salut'), {'x-telegram-bot-api-secret-token': 'faux'}))).status, 401);
  await h(await deTelegram(message('Bonjour le bot', {chat: 777})));
  assert.ok(!appels.tg.some(([m]) => m === 'sendMessage'), 'un inconnu n’a pas de réponse');
  await h(await deTelegram(message('Je réponds sans « Répondre »')));
  assert.equal(appels.tg.at(-1)[1].text, TEXTES.pasUneReponse);
  await h(await deTelegram(message('/aide')));
  assert.equal(appels.tg.at(-1)[1].text, TEXTES.aide);
  await h(await deTelegram(message('ok', {reponseA: 12345})));
  assert.equal(appels.tg.at(-1)[1].text, TEXTES.inconnue);
});

test('la réponse d’Elisa : un 👍 si la personne est sur le site ; sinon, par e-mail s’il y en a un', async () => {
  const sur = monter({repondre: a => ({ok: true, id: 31, discussion: 12, absente: false, email: 'lea@exemple.fr', langue: 'fr', question: 'Salut'})});
  await sur.h(await deTelegram(message('Oui, 7 jours gratuits !', {id: 60, reponseA: 901})));
  assert.deepEqual(sur.appels.rpc.find(([n]) => n === 'discussion_repondre')[1], {p_chat: 4242, p_reponse_a: 901, p_texte: 'Oui, 7 jours gratuits !', p_telegram: 60});
  assert.deepEqual(sur.appels.tg.at(-1), ['setMessageReaction', {chat_id: 4242, message_id: 60, reaction: [{type: 'emoji', emoji: '👍'}]}]);
  assert.equal(sur.appels.mails.length, 0, 'sur le site : pas d’e-mail');

  const partie = monter({repondre: () => ({ok: true, id: 32, discussion: 12, absente: true, email: 'lea@exemple.fr', langue: 'fr', question: 'L’essai est gratuit ?'})});
  await partie.h(await deTelegram(message('Oui, 7 jours gratuits !', {id: 61, reponseA: 901})));
  const [corps, unique] = partie.appels.mails[0];
  assert.equal(unique, 'requete-discussion-32');
  assert.deepEqual({...corps, text: undefined}, {from: 'Requête <retours@requeteapp.com>', to: ['lea@exemple.fr'], reply_to: 'contact@requeteapp.com', subject: 'Requête t’a répondu', text: undefined});
  assert.ok(corps.text.includes('\nOui, 7 jours gratuits !\n') && corps.text.includes('Ton message : « L’essai est gratuit ? »') && corps.text.includes('https://requeteapp.com/decouvrir/?discussion=1'));
  assert.ok(partie.appels.rpc.some(([n, a]) => n === 'discussion_mail_note' && a.p_message === 32));
  assert.match(partie.appels.tg.at(-1)[1].text, /aussi partie par e-mail \(lea@exemple\.fr\)/);

  const sans = monter({repondre: () => ({ok: true, id: 33, absente: true, email: null, langue: 'fr'})});
  await sans.h(await deTelegram(message('Re', {reponseA: 901})));
  assert.match(sans.appels.tg.at(-1)[1].text, /n’a pas laissé d’e-mail/);

  const rate = monter({mail: {ok: false, raison: 'validation_error : You can only send testing emails to your own email address'}, repondre: () => ({ok: true, id: 34, absente: true, email: 'lea@exemple.fr', langue: 'en'})});
  await rate.h(await deTelegram(message('Re', {reponseA: 901})));
  assert.equal(rate.appels.mails[0][0].subject, 'Requête replied to you', 'en anglais pour le site anglais');
  assert.match(rate.appels.tg.at(-1)[1].text, /l’e-mail n’est pas parti \(validation_error/);

  const deux = monter({repondre: () => ({ok: true, deja: true})});
  await deux.h(await deTelegram(message('Re', {reponseA: 901})));
  assert.equal(deux.appels.tg.length, 0, 'un envoi de Telegram reçu deux fois ne répond pas deux fois');
});

test('l’e-mail de la réponse, en français et en anglais', () => {
  const fr = mailReponse({texte: 'Bonjour !', question: null, langue: 'fr'});
  assert.ok(!fr.texte.includes('Ton message'));
  assert.ok(fr.texte.startsWith('Bonjour,\n\nRequête a répondu à ton message sur le site :\n\nBonjour !\n'));
  const en = mailReponse({texte: 'Hi!', question: 'x'.repeat(400), langue: 'en'});
  assert.ok(en.texte.includes('https://requeteapp.com/decouvrir/en/?discussion=1') && en.texte.includes('…”'), 'la question coupée à 300 signes');
  /* 13 h 35, Elisa : « Ne pas mettre Elisa, mais Requete te répond » */
  assert.ok(!/Elisa/.test(fr.texte + fr.sujet + en.texte + en.sujet), 'jamais « Elisa » chez le visiteur');
});

test('la base : des tables privées, trois fonctions ouvertes au site, la clé jamais gardée, les garde-fous', () => {
  const sql = lire('supabase/migrations/20261213120643_discussion_site.sql');
  for (const t of ['discussion', 'discussion_message', 'discussion_telegram']) {
    assert.ok(sql.includes(`alter table requete_private.${t} enable row level security;`), t);
  }
  assert.ok(sql.includes('revoke all on requete_private.discussion, requete_private.discussion_message, requete_private.discussion_telegram from public, anon, authenticated;'));
  assert.ok(sql.includes("select encode(sha256(convert_to(p_cle, 'UTF8')), 'hex');"), 'seulement l’empreinte de la clé');
  const ouvertes = [...sql.matchAll(/grant execute on function (public\.\w+)\([^)]*\) to anon, authenticated;/g)].map(m => m[1]).sort();
  assert.deepEqual(ouvertes, ['public.discussion_email', 'public.discussion_envoyer', 'public.discussion_lire']);
  for (const f of ['discussion_chat', 'discussion_lier', 'discussion_prendre', 'discussion_noter', 'discussion_rendre', 'discussion_repondre', 'discussion_mail_note']) {
    assert.match(sql, new RegExp(`revoke all on function public\\.${f}\\([^)]*\\) from public, anon, authenticated;`), f);
  }
  assert.ok(sql.includes("p_cle !~ '^[A-Za-z0-9_-]{32,64}$'"));
  assert.ok(sql.includes("interval '10 minutes') >= 12") && sql.includes("interval '1 day') >= 80") && sql.includes("interval '1 hour') >= 200") && sql.includes("interval '1 hour') >= 40"));
  assert.ok(sql.includes("'absente', d.vu_le is null or d.vu_le < now() - interval '90 seconds'"));
  assert.ok(sql.includes("delete from requete_private.discussion where dernier < now() - interval '12 months';"));
  assert.ok(sql.includes("'https://ynuenrxozcpkrjdbeftc.supabase.co/functions/v1/discussion-telegram'"));
  assert.ok(lire('supabase/functions/discussion-telegram/index.ts').includes("url: `${base}/functions/v1/discussion-telegram`"));
});
