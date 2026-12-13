// La discussion du site, côté Telegram : le point d'entrée (la logique est dans handler.mjs).
// Déployée sans vérification de JWT (verify_jwt=false) : la base l'appelle (pg_net) et Telegram aussi (webhook, contrôlé par son
// en-tête secret). Appelée sans cet en-tête, elle ne fait qu'envoyer plus tôt ce qui attendait.
// Secret à ajouter dans Supabase (Edge Functions › Secrets), par Elisa : TELEGRAM_BOT_TOKEN (la clé donnée par @BotFather).
// Déjà là pour les retours de l'appli : RESEND_API_KEY, et facultatifs ALERTE_MAIL_DE (l'expéditeur des e-mails) et
// ALERTE_MAIL_A (l'adresse de réponse des e-mails, contact@requeteapp.com par défaut).
// Puis ouvrir une fois https://ynuenrxozcpkrjdbeftc.supabase.co/functions/v1/discussion-telegram?installer=1 : le lien donné relie
// la conversation Telegram d'Elisa.
import {createDiscussionHandler, RESEND, TELEGRAM} from './handler.mjs';

const base = Deno.env.get('SUPABASE_URL') ?? '';
const service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
const jeton = Deno.env.get('TELEGRAM_BOT_TOKEN') ?? '';
const cleResend = Deno.env.get('RESEND_API_KEY') ?? '';
const de = Deno.env.get('ALERTE_MAIL_DE') ?? 'Requête <onboarding@resend.dev>';
const repondreA = Deno.env.get('ALERTE_MAIL_A') ?? 'contact@requeteapp.com';
const entetes = {apikey: service, Authorization: `Bearer ${service}`, 'Content-Type': 'application/json'};

async function rpc(name: string, args: unknown) {
  const response = await fetch(`${base}/rest/v1/rpc/${name}`, {method: 'POST', headers: entetes, body: JSON.stringify(args)});
  const texte = await response.text();
  if (!response.ok) throw new Error(`RPC ${name} refusé (${response.status})`);
  return texte ? JSON.parse(texte) : null;
}

async function telegram(methode: string, corps: unknown) {
  const r = await fetch(`${TELEGRAM}/bot${jeton}/${methode}`, {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(corps)});
  try { return await r.json(); } catch { return {ok: false, description: `HTTP ${r.status}`}; }
}

async function envoyerMail(corps: unknown, unique: string) {
  if (!cleResend) return {ok: false, raison: 'pas de clé Resend'};
  const r = await fetch(RESEND, {method: 'POST', headers: {Authorization: `Bearer ${cleResend}`, 'Content-Type': 'application/json',
    'Idempotency-Key': unique}, body: JSON.stringify(corps)});
  let raison = '';
  try {
    const j = await r.json() as {message?: string, name?: string};
    if (!r.ok) raison = [j.name, j.message].filter(Boolean).join(' : ').slice(0, 240);
  } catch { raison = ''; }
  return {ok: r.ok, raison};
}

Deno.serve(createDiscussionHandler({
  jeton, rpc, telegram, envoyerMail,
  url: `${base}/functions/v1/discussion-telegram`,
  mailDe: de, mailRepondreA: repondreA,
  journal: (quoi: string) => console.error('discussion-telegram :', quoi)
}));
