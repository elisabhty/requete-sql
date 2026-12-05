// Les notifications de RevenueCat (webhook) : la logique, testée à part (tests/retours-2024-abonnements-base.test.mjs).
// 5 décembre, 20 h 24 (Elisa : « Ok ») : chaque achat, renouvellement, annulation ou fin d'abonnement d'un compte Requête arrive
// dans la base (requete_private.compte_abonnement, par abonnement_noter). RevenueCat envoie l'en-tête Authorization réglé dans son
// tableau de bord ; sans le bon secret, rien n'est pris. Une erreur renvoie 500 : RevenueCat réessaie plus tard.
const json = (status, corps) => new Response(JSON.stringify(corps), {status, headers: {'Content-Type': 'application/json'}});

// Comparaison en temps constant (le secret ne se devine pas caractère par caractère)
export function egal(a, b) {
  a = String(a || ''); b = String(b || '');
  let d = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) d |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return d === 0;
}

export function createAbonnementHandler({secret, noter, journal = () => {}}) {
  return async (req) => {
    if (req.method !== 'POST') return json(405, {ok: false});
    if (!secret) return json(503, {ok: false, raison: 'veille'});
    const auth = req.headers.get('authorization') || '';
    if (!egal(auth, 'Bearer ' + secret) && !egal(auth, secret)) return json(401, {ok: false});
    let corps;
    try { corps = await req.json(); } catch { return json(400, {ok: false}); }
    const evt = corps && corps.event;
    if (!evt || typeof evt !== 'object' || typeof evt.type !== 'string' || typeof evt.id !== 'string') return json(400, {ok: false});
    try {
      return json(200, (await noter(evt)) || {ok: true});
    } catch (e) {
      journal('abonnement_noter a échoué');
      return json(500, {ok: false});
    }
  };
}
