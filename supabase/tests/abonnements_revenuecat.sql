-- Owner SQL editor only (or a throwaway local database). All fixtures are rolled back.
-- Les notifications de RevenueCat (migration abonnements_revenuecat) : un abonnement suivi de l'essai à la fin, une notification
-- reçue deux fois, une en retard, un achat sans compte, un transfert, le compte supprimé, et les droits.
begin;
do $$
declare
  a uuid := 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  b uuid := 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
  t0 bigint := (extract(epoch from now()) * 1000)::bigint - 3600000;
  j constant bigint := 86400000;
  r jsonb;
  l requete_private.compte_abonnement;
  evt jsonb;
begin
  insert into auth.users (id) values (a), (b);

  -- 1. Un essai : actif, renouvellement prévu, pas de problème de paiement
  r := public.abonnement_noter(jsonb_build_object('type', 'INITIAL_PURCHASE', 'id', 'e1', 'app_user_id', a::text,
    'original_app_user_id', '$RCAnonymousID:x', 'aliases', jsonb_build_array('$RCAnonymousID:x', a::text),
    'product_id', 'requete_annuel', 'period_type', 'TRIAL', 'store', 'PLAY_STORE', 'environment', 'PRODUCTION',
    'event_timestamp_ms', t0, 'expiration_at_ms', t0 + 3 * j, 'price', 0, 'subscriber_attributes', jsonb_build_object('$email', jsonb_build_object('value', 'x@y.z'))));
  if r <> '{"ok": true, "compte": true}'::jsonb then raise exception 'FAIL 1 : %', r; end if;
  select * into l from requete_private.compte_abonnement where user_id = a;
  if l.periode <> 'trial' or l.boutique <> 'PLAY_STORE' or not l.renouvellement or l.probleme_paiement or l.expire_le <= now()
     or l.produit <> 'requete_annuel' or l.premier_achat is null then raise exception 'FAIL 1 ligne : %', row_to_json(l); end if;

  -- 2. La même notification renvoyée : rien ne change
  r := public.abonnement_noter(jsonb_build_object('type', 'INITIAL_PURCHASE', 'id', 'e1', 'app_user_id', a::text, 'event_timestamp_ms', t0));
  if r <> '{"ok": true, "deja": true}'::jsonb then raise exception 'FAIL 2 : %', r; end if;

  -- 3. Annulée pendant l'essai : encore active jusqu'à la fin, plus de renouvellement
  r := public.abonnement_noter(jsonb_build_object('type', 'CANCELLATION', 'id', 'e2', 'app_user_id', a::text, 'period_type', 'TRIAL',
    'event_timestamp_ms', t0 + 1000, 'expiration_at_ms', t0 + 3 * j, 'cancel_reason', 'UNSUBSCRIBE'));
  select * into l from requete_private.compte_abonnement where user_id = a;
  if l.renouvellement or l.dernier_evenement <> 'CANCELLATION' or l.expire_le <= now() then raise exception 'FAIL 3 : %', row_to_json(l); end if;

  -- 4. Une notification plus ancienne, arrivée en retard : ignorée
  r := public.abonnement_noter(jsonb_build_object('type', 'RENEWAL', 'id', 'e0', 'app_user_id', a::text, 'event_timestamp_ms', t0 - 5000,
    'expiration_at_ms', t0 + 400 * j));
  if r->>'ancien' is distinct from 'true' then raise exception 'FAIL 4 : %', r; end if;
  select * into l from requete_private.compte_abonnement where user_id = a;
  if l.renouvellement or l.expire_le > now() + interval '10 days' then raise exception 'FAIL 4 ligne : %', row_to_json(l); end if;

  -- 5. Réactivée, puis problème de paiement, puis renouvelée en annuel normal
  perform public.abonnement_noter(jsonb_build_object('type', 'UNCANCELLATION', 'id', 'e3', 'app_user_id', a::text, 'event_timestamp_ms', t0 + 2000));
  perform public.abonnement_noter(jsonb_build_object('type', 'BILLING_ISSUE', 'id', 'e4', 'app_user_id', a::text, 'event_timestamp_ms', t0 + 3000,
    'expiration_at_ms', t0 + 6 * j));
  select * into l from requete_private.compte_abonnement where user_id = a;
  if not l.renouvellement or not l.probleme_paiement then raise exception 'FAIL 5a : %', row_to_json(l); end if;
  perform public.abonnement_noter(jsonb_build_object('type', 'RENEWAL', 'id', 'e5', 'app_user_id', a::text, 'period_type', 'NORMAL',
    'product_id', 'requete_annuel', 'event_timestamp_ms', t0 + 4000, 'expiration_at_ms', t0 + 368 * j));
  select * into l from requete_private.compte_abonnement where user_id = a;
  if l.probleme_paiement or l.periode <> 'normal' or l.expire_le < now() + interval '300 days' then raise exception 'FAIL 5b : %', row_to_json(l); end if;

  -- 6. Un achat sans compte (identifiant anonyme seulement) : noté reçu, rien sur un compte
  r := public.abonnement_noter(jsonb_build_object('type', 'INITIAL_PURCHASE', 'id', 'e6', 'app_user_id', '$RCAnonymousID:y',
    'aliases', jsonb_build_array('$RCAnonymousID:y'), 'event_timestamp_ms', t0));
  if r <> '{"ok": true, "compte": false}'::jsonb then raise exception 'FAIL 6 : %', r; end if;
  -- Un identifiant qui ressemble à un compte mais n'en est pas un : rien non plus
  r := public.abonnement_noter(jsonb_build_object('type', 'INITIAL_PURCHASE', 'id', 'e7', 'app_user_id', 'cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'event_timestamp_ms', t0));
  if r <> '{"ok": true, "compte": false}'::jsonb then raise exception 'FAIL 6b : %', r; end if;
  if (select count(*) from requete_private.compte_abonnement) <> 1 then raise exception 'FAIL 6c'; end if;

  -- 7. Le test de RevenueCat (bouton « Send test event ») : accepté, rien de noté
  r := public.abonnement_noter(jsonb_build_object('type', 'TEST', 'id', 'e8', 'app_user_id', a::text));
  if r <> '{"ok": true, "test": true}'::jsonb then raise exception 'FAIL 7 : %', r; end if;
  if exists (select 1 from requete_private.revenuecat_recu where id = 'e8') then raise exception 'FAIL 7b'; end if;

  -- 8. Transfert du compte a vers le compte b : a n'a plus d'abonnement actif, b est noté
  perform public.abonnement_noter(jsonb_build_object('type', 'TRANSFER', 'id', 'e9', 'app_user_id', b::text,
    'transferred_from', jsonb_build_array(a::text), 'transferred_to', jsonb_build_array(b::text), 'event_timestamp_ms', t0 + 5000));
  select * into l from requete_private.compte_abonnement where user_id = a;
  if l.expire_le > now() or l.renouvellement then raise exception 'FAIL 8a : %', row_to_json(l); end if;
  if not exists (select 1 from requete_private.compte_abonnement where user_id = b and dernier_evenement = 'TRANSFER') then raise exception 'FAIL 8b'; end if;

  -- 9. Fin : EXPIRATION
  perform public.abonnement_noter(jsonb_build_object('type', 'EXPIRATION', 'id', 'e10', 'app_user_id', b::text, 'event_timestamp_ms', t0 + 6000,
    'expiration_at_ms', t0 - j, 'expiration_reason', 'UNSUBSCRIBE'));
  select * into l from requete_private.compte_abonnement where user_id = b;
  if l.expire_le > now() or l.renouvellement then raise exception 'FAIL 9 : %', row_to_json(l); end if;

  -- 10. Le résumé : des nombres seulement
  r := public.abonnements_resume();
  if (r->>'comptes')::int <> 2 or (r->>'actifs')::int <> 0 then raise exception 'FAIL 10 : %', r; end if;

  -- 11. Mauvaises entrées
  if public.abonnement_noter('[]'::jsonb)->>'ok' <> 'false' or public.abonnement_noter('{"type":"RENEWAL"}'::jsonb)->>'ok' <> 'false' then
    raise exception 'FAIL 11'; end if;

  -- 12. Le compte supprimé : son abonnement et ses notifications partent avec lui
  delete from auth.users where id = a;
  if exists (select 1 from requete_private.compte_abonnement where user_id = a) or exists (select 1 from requete_private.revenuecat_recu where user_id = a) then
    raise exception 'FAIL 12'; end if;

  -- 13. Les droits : ni l'appli (anon, authenticated) ni personne d'autre que le serveur
  if has_function_privilege('anon', 'public.abonnement_noter(jsonb)', 'execute') or has_function_privilege('authenticated', 'public.abonnement_noter(jsonb)', 'execute')
     or not has_function_privilege('service_role', 'public.abonnement_noter(jsonb)', 'execute')
     or has_function_privilege('anon', 'public.abonnements_resume()', 'execute') or has_function_privilege('authenticated', 'public.abonnements_resume()', 'execute')
     or has_function_privilege('service_role', 'public.abonnements_resume()', 'execute')
     or has_table_privilege('authenticated', 'requete_private.compte_abonnement', 'select') then
    raise exception 'FAIL 13 droits'; end if;
  raise notice 'abonnements_revenuecat : tout est bon';
end $$;
rollback;
