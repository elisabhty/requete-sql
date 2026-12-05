// Les notifications de RevenueCat (webhook) : le point d'entrée (la logique est dans handler.mjs).
// Déployée sans vérification de JWT (verify_jwt=false) : c'est RevenueCat qui l'appelle, avec l'en-tête Authorization réglé dans
// son tableau de bord (Integrations › Webhooks), égal au secret REVENUECAT_WEBHOOK_SECRET (Edge Functions › Secrets).
// Sans ce secret, la fonction répond « veille » et ne prend rien.
import {createAbonnementHandler} from './handler.mjs';

const base = Deno.env.get('SUPABASE_URL') ?? '';
const service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
const secret = Deno.env.get('REVENUECAT_WEBHOOK_SECRET') ?? '';

async function noter(evt: unknown) {
  const r = await fetch(`${base}/rest/v1/rpc/abonnement_noter`, {method: 'POST',
    headers: {apikey: service, Authorization: `Bearer ${service}`, 'Content-Type': 'application/json'},
    body: JSON.stringify({p_evt: evt})});
  const texte = await r.text();
  if (!r.ok) throw new Error('RPC refusé');
  return texte ? JSON.parse(texte) : null;
}

Deno.serve(createAbonnementHandler({secret, noter, journal: (q: string) => console.error('revenuecat-abonnement :', q)}));
