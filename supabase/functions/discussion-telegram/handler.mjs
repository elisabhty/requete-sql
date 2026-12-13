// La discussion du site, côté Telegram (Elisa, 13 décembre, 12 h 54 : « est-ce qu'on peut faire comme un chat mais avec le chat en
// bas avec une bulle on peut parler avec lui, mais comment je peux répondre à la personne ? » ; son choix : réponses depuis
// Telegram ; la bulle seulement sur le site).
//
// Une seule fonction pour trois choses :
//   1. la base l'appelle (pg_net, sans en-tête) à chaque message de visiteur, puis une fois par heure s'il en reste : elle prend
//      ce qui attend (discussion_prendre, réservée au serveur) et en envoie une copie à Elisa par son bot Telegram ; le numéro de
//      chaque copie est gardé (discussion_noter) : c'est à lui qu'Elisa répond. Une copie ratée attend de nouveau (discussion_rendre).
//   2. Telegram l'appelle (webhook, avec l'en-tête secret) quand Elisa écrit au bot : « Répondre » sur une copie (ou sur une de
//      ses réponses) envoie sa réponse dans la bulle de la personne (discussion_repondre). Si la personne a quitté le site et a
//      laissé son e-mail, la réponse part aussi par e-mail (Resend). Un 👍 sur sa réponse : c'est arrivé.
//   3. ?installer=1 : branche le webhook de Telegram sur cette fonction et donne, tant que personne n'est relié, le lien qui relie
//      la conversation d'Elisa (« /start <code> »). Le secret du webhook et le code se déduisent de la clé du bot : rien à ajouter.
// Sans la clé TELEGRAM_BOT_TOKEN, elle répond {ok:false, raison:'veille'} et ne prend rien.

export const TELEGRAM = 'https://api.telegram.org';
export const RESEND = 'https://api.resend.com/emails';
export const PAGES = {accueil: 'accueil', module: 'fiche d’un parcours', conditions: 'conditions', confidentialite: 'confidentialité', 'mentions-legales': 'mentions légales'};
const LANGUES = {fr: 'français', en: 'anglais'};
const ADRESSE = /^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;"]{2,}$/;
const SITE = {fr: 'https://requeteapp.com/decouvrir/?discussion=1', en: 'https://requeteapp.com/decouvrir/en/?discussion=1'};

export const TEXTES = {
  bienvenue: 'C’est relié ✅\n\nLes messages de la bulle du site requeteapp.com arriveront ici.\n\nPour répondre à quelqu’un : appui long (ou glisse vers la gauche) sur son message › Répondre, puis écris. Ta réponse apparaît dans sa bulle, et part aussi par e-mail si la personne a quitté le site en laissant son adresse.',
  aide: 'Pour répondre à quelqu’un : appui long (ou glisse vers la gauche) sur son message › Répondre, puis écris.\n\n👍 sur ta réponse : elle est arrivée dans sa bulle.\nTu peux aussi répondre à une de tes réponses : elle part dans la même discussion.',
  pasUneReponse: 'Ce message n’est parti chez personne : pour répondre, fais « Répondre » sur le message de la personne (appui long ou glisse vers la gauche), puis écris.',
  inconnue: 'Je ne retrouve pas cette discussion : fais « Répondre » directement sur le message 💬 de la personne.',
  texteSeul: 'Seul le texte arrive dans la bulle du site : écris ta réponse en texte.',
  rate: 'Pas envoyé : réessaie dans un instant.'
};

const reponse = (corps, status = 200) => new Response(JSON.stringify(corps), {status, headers: {'content-type': 'application/json'}});
export const propre = t => String(t ?? '').replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').trim();
const court = (t, n) => { const s = propre(t).replace(/\s+/g, ' '); return s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s; };
const rangTexte = n => (n === 1 ? '1er message' : `${n}e message`);

export async function empreinte(texte, subtle = globalThis.crypto.subtle) {
  const octets = new Uint8Array(await subtle.digest('SHA-256', new TextEncoder().encode(texte)));
  return [...octets].map(o => o.toString(16).padStart(2, '0')).join('');
}
/* Le secret que Telegram renvoie à chaque appel du webhook, et le code du lien qui relie Elisa : tirés de la clé du bot */
export const secretWebhook = async jeton => (await empreinte('requete-discussion-webhook:' + jeton)).slice(0, 48);
export const codeLien = async jeton => (await empreinte('requete-discussion-lien:' + jeton)).slice(0, 16);

/* La copie d'un message de visiteur, pour Elisa (texte simple : rien à échapper) */
export function copie(m) {
  const n = +m.discussion || 0, rang = +m.rang || 1;
  const lignes = [`💬 Site · discussion n°${n} · ${rangTexte(rang)}`];
  if (rang === 1) lignes.push(`Page : ${PAGES[m.page] || (m.page ? court(m.page, 40) : 'site')} · ${LANGUES[m.langue] || 'français'}`);
  const email = propre(m.email);
  lignes.push(ADRESSE.test(email) ? `E-mail : ${email}` : 'E-mail : pas laissé (pour l’instant)');
  lignes.push('', propre(m.texte));
  if (rang === 1) lignes.push('', '↩️ Fais « Répondre » sur ce message pour lui écrire.');
  return lignes.join('\n');
}

/* L'e-mail de la réponse, pour qui a quitté le site : le texte d'Elisa, son message à elle, et comment continuer. Signé « Requête »,
   jamais « Elisa » (13 h 35, Elisa : « Ne pas mettre Elisa, mais Requete te répond ») */
export function mailReponse({texte, question, langue}) {
  const en = langue === 'en';
  const q = question ? court(question, 300) : '';
  const lignes = en ? [
    'Hi,', '',
    'Requête replied to your message on the website:', '',
    propre(texte), '',
    ...(q ? [`Your message: “${q}”`, ''] : []),
    'To keep talking, just reply to this email, or come back to the website on the same device: the bubble at the bottom right keeps your conversation.',
    SITE.en, '',
    '— Requête · Learn SQL'
  ] : [
    'Bonjour,', '',
    'Requête a répondu à ton message sur le site :', '',
    propre(texte), '',
    ...(q ? [`Ton message : « ${q} »`, ''] : []),
    'Pour continuer, réponds simplement à cet e-mail, ou reviens sur le site depuis le même appareil : la bulle en bas à droite garde ta discussion.',
    SITE.fr, '',
    '— Requête · Apprends le SQL'
  ];
  return {sujet: en ? 'Requête replied to you' : 'Requête t’a répondu', texte: lignes.join('\n') + '\n'};
}

export function createDiscussionHandler({jeton, rpc, telegram, envoyerMail, url, mailDe, mailRepondreA, journal = () => {}}) {
  let secret = '', code = '';
  const dire = (chat, text, extra = {}) => telegram('sendMessage', {chat_id: chat, text, link_preview_options: {is_disabled: true}, ...extra});
  const enReponse = id => ({reply_parameters: {message_id: id, allow_sending_without_reply: true}});
  const reagir = async (chat, id) => { try { await telegram('setMessageReaction', {chat_id: chat, message_id: id, reaction: [{type: 'emoji', emoji: '👍'}]}); } catch { /* sans importance */ } };

  async function envoyerCeQuiAttend() {
    const r = await rpc('discussion_prendre', {});
    if (!r || !r.chat) return {ok: true, raison: 'pas relie', envoyes: 0};
    const rates = [];
    let envoyes = 0;
    for (const m of Array.isArray(r.messages) ? r.messages : []) {
      try {
        const t = await dire(r.chat, copie(m), {reply_markup: {force_reply: true, input_field_placeholder: `Ta réponse à la discussion n°${+m.discussion || 0}`}});
        const id = t && t.ok && t.result && t.result.message_id;
        if (!id) throw new Error('Telegram : ' + court(t && t.description, 120));
        await rpc('discussion_noter', {p_message: m.id, p_telegram: id});
        envoyes++;
      } catch (e) {
        journal(String(e && e.message || e));
        rates.push(m.id);
      }
    }
    if (rates.length) { try { await rpc('discussion_rendre', {p_ids: rates}); } catch { journal('rendre'); } }
    return {ok: !rates.length, envoyes};
  }

  async function installer() {
    const w = await telegram('setWebhook', {url, secret_token: secret, allowed_updates: ['message'], max_connections: 5});
    const moi = await telegram('getMe', {});
    const chat = await rpc('discussion_chat', {});
    const nom = moi && moi.ok && moi.result && moi.result.username;
    return {ok: !!(w && w.ok), bot: nom ? '@' + nom : null, relie: chat != null,
      lien: chat == null && nom ? `https://t.me/${nom}?start=${code}` : null,
      ...(w && !w.ok ? {raison: court(w.description, 160)} : {})};
  }

  async function recevoir(maj) {
    const msg = maj && maj.message;
    if (!msg || !msg.chat || msg.chat.type !== 'private') return;
    const chat = msg.chat.id, texte = typeof msg.text === 'string' ? msg.text : '';
    const admin = await rpc('discussion_chat', {});
    if (/^\/start(\s|$)/.test(texte)) {
      if (admin == null && (texte.split(/\s+/)[1] || '') === code) {
        const l = await rpc('discussion_lier', {p_chat: chat});
        if (l && l.ok) { await dire(chat, TEXTES.bienvenue); await envoyerCeQuiAttend(); }
      } else if (admin === chat) await dire(chat, TEXTES.aide);
      return;
    }
    if (admin == null || admin !== chat) return;   // le bot ne parle qu'à Elisa
    if (/^\/(aide|help)\b/i.test(texte)) { await dire(chat, TEXTES.aide); return; }
    if (!texte.trim()) { await dire(chat, TEXTES.texteSeul, enReponse(msg.message_id)); return; }
    const ra = msg.reply_to_message && msg.reply_to_message.message_id;
    if (!ra) { await dire(chat, TEXTES.pasUneReponse, enReponse(msg.message_id)); return; }

    const r = await rpc('discussion_repondre', {p_chat: chat, p_reponse_a: ra, p_texte: texte, p_telegram: msg.message_id});
    if (!r || !r.ok) { await dire(chat, r && r.raison === 'inconnue' ? TEXTES.inconnue : TEXTES.rate, enReponse(msg.message_id)); return; }
    if (r.deja) return;
    await reagir(chat, msg.message_id);
    if (!r.absente) return;   // la personne est sur le site : elle la voit tout de suite
    const email = propre(r.email);
    if (!ADRESSE.test(email)) {
      await dire(chat, 'La personne n’est plus sur le site et n’a pas laissé d’e-mail : elle verra ta réponse en revenant.', enReponse(msg.message_id));
      return;
    }
    const mail = mailReponse({texte, question: r.question, langue: r.langue});
    let ok = false, raison = '';
    try {
      const e = await envoyerMail({from: mailDe, to: [email], reply_to: mailRepondreA, subject: mail.sujet, text: mail.texte}, `requete-discussion-${r.id}`);
      ok = !!(e && e.ok);
      raison = e && e.raison ? String(e.raison) : '';
    } catch (e) { raison = String(e && e.message || e); }
    if (ok) {
      try { await rpc('discussion_mail_note', {p_message: r.id}); } catch { journal('mail_note'); }
      await dire(chat, `Elle n’est plus sur le site : ta réponse est aussi partie par e-mail (${email}).`, enReponse(msg.message_id));
    } else {
      journal('mail : ' + raison);
      await dire(chat, `Ta réponse est dans sa bulle, mais l’e-mail n’est pas parti${raison ? ` (${court(raison, 160)})` : ''} : elle la verra en revenant sur le site.`, enReponse(msg.message_id));
    }
  }

  return async request => {
    if (!jeton) return reponse({ok: false, raison: 'veille'});
    if (!secret) { secret = await secretWebhook(jeton); code = await codeLien(jeton); }
    let installe = false;
    try { installe = new URL(request.url).searchParams.get('installer') === '1'; } catch { installe = false; }
    if (installe) {
      try { return reponse(await installer()); } catch (e) { journal(String(e && e.message || e)); return reponse({ok: false, raison: 'telegram'}, 502); }
    }
    if (request.method !== 'POST') return reponse({ok: false}, 405);
    const s = request.headers.get('x-telegram-bot-api-secret-token');
    if (s !== null) {
      if (s !== secret) return reponse({ok: false}, 401);
      let maj;
      try { maj = await request.json(); } catch { return reponse({ok: true}); }
      try { await recevoir(maj); return reponse({ok: true}); } catch (e) {
        journal(String(e && e.message || e));
        return reponse({ok: false}, 500);   // Telegram réessaie ; une réponse déjà écrite ne l'est pas deux fois
      }
    }
    try { return reponse(await envoyerCeQuiAttend()); } catch (e) {
      journal(String(e && e.message || e));
      return reponse({ok: false, raison: 'base'}, 500);
    }
  };
}
