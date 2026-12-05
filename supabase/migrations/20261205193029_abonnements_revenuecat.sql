-- 5 décembre (Elisa : « Ok », sur « je peux faire arriver l'état de chaque abonnement directement dans ta base Supabase, avec une
-- notification automatique de RevenueCat »). Depuis la v3171, l'appli rattache ses achats au compte Requête (Purchases.logIn avec
-- l'identifiant du compte). RevenueCat prévient la fonction revenuecat-abonnement à chaque achat, renouvellement, annulation,
-- problème de paiement ou fin d'abonnement ; elle appelle abonnement_noter, réservée au serveur (service_role).
-- Pour chaque compte : l'abonnement (produit, essai ou non, boutique, date de fin, renouvellement prévu ou coupé, problème de
-- paiement). Ni prix, ni nom, ni e-mail, ni reçu. Les achats sans compte (identifiant anonyme) ne laissent rien ici.
-- Tout part avec le compte (on delete cascade). abonnements_resume() en fait le compte, réservé au propriétaire.

create table if not exists requete_private.compte_abonnement (
  user_id uuid primary key references auth.users(id) on delete cascade,
  produit text,
  periode text,
  boutique text,
  environnement text,
  expire_le timestamptz,
  renouvellement boolean not null default true,
  probleme_paiement boolean not null default false,
  dernier_evenement text not null,
  evenement_le timestamptz not null,
  premier_achat timestamptz,
  maj timestamptz not null default now()
);
alter table requete_private.compte_abonnement enable row level security;
revoke all on requete_private.compte_abonnement from public, anon, authenticated;

-- Les notifications déjà reçues : RevenueCat peut renvoyer la même (même id) ; elle n'est comptée qu'une fois.
create table if not exists requete_private.revenuecat_recu (
  id text primary key,
  type text not null,
  user_id uuid references auth.users(id) on delete cascade,
  recu timestamptz not null default now()
);
alter table requete_private.revenuecat_recu enable row level security;
revoke all on requete_private.revenuecat_recu from public, anon, authenticated;
create index if not exists revenuecat_recu_recu on requete_private.revenuecat_recu (recu);

create or replace function public.abonnement_noter(p_evt jsonb)
returns jsonb language plpgsql security definer set search_path to '' as $$
declare
  v_type text := left(coalesce(p_evt->>'type', ''), 40);
  v_id text := left(coalesce(p_evt->>'id', ''), 100);
  v_quand timestamptz;
  v_fin timestamptz;
  v_uid uuid;
  v_cand text;
  v_de uuid[];
  v_ligne requete_private.compte_abonnement;
  n integer;
begin
  if p_evt is null or jsonb_typeof(p_evt) <> 'object' or v_type = '' or v_id = '' then
    return jsonb_build_object('ok', false, 'raison', 'invalide');
  end if;
  if v_type = 'TEST' then return jsonb_build_object('ok', true, 'test', true); end if;

  v_quand := case when coalesce(p_evt->>'event_timestamp_ms', '') ~ '^\d{10,14}$'
    then to_timestamp((p_evt->>'event_timestamp_ms')::bigint / 1000.0) else now() end;
  v_fin := case when coalesce(p_evt->>'expiration_at_ms', '') ~ '^\d{10,14}$'
    then to_timestamp((p_evt->>'expiration_at_ms')::bigint / 1000.0) end;

  -- Le compte : le premier identifiant (app_user_id, original_app_user_id, puis les alias) qui est un compte Requête.
  for v_cand in
    select x from (
      select p_evt->>'app_user_id' as x, 0 as o
      union all select p_evt->>'original_app_user_id', 1
      union all select a, 2 from jsonb_array_elements_text(case when jsonb_typeof(p_evt->'aliases') = 'array' then p_evt->'aliases' else '[]'::jsonb end) as a
      union all select a, 3 from jsonb_array_elements_text(case when v_type = 'TRANSFER' and jsonb_typeof(p_evt->'transferred_to') = 'array' then p_evt->'transferred_to' else '[]'::jsonb end) as a
    ) c where x ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' order by o
  loop
    if exists (select 1 from auth.users u where u.id = v_cand::uuid) then v_uid := v_cand::uuid; exit; end if;
  end loop;

  insert into requete_private.revenuecat_recu (id, type, user_id) values (v_id, v_type, v_uid) on conflict (id) do nothing;
  get diagnostics n = row_count;
  if n = 0 then return jsonb_build_object('ok', true, 'deja', true); end if;
  delete from requete_private.revenuecat_recu where recu < now() - interval '400 days';

  -- Un transfert : l'abonnement quitte les anciens comptes.
  if v_type = 'TRANSFER' then
    select coalesce(array_agg(a::uuid), '{}') into v_de
    from jsonb_array_elements_text(case when jsonb_typeof(p_evt->'transferred_from') = 'array' then p_evt->'transferred_from' else '[]'::jsonb end) as a
    where a ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
    update requete_private.compte_abonnement set expire_le = least(coalesce(expire_le, v_quand), v_quand), renouvellement = false,
      dernier_evenement = 'TRANSFER', evenement_le = v_quand, maj = now()
    where user_id = any(v_de) and user_id is distinct from v_uid;
  end if;

  if v_uid is null then return jsonb_build_object('ok', true, 'compte', false); end if;

  select * into v_ligne from requete_private.compte_abonnement where user_id = v_uid;
  -- Une notification plus ancienne que la dernière prise (elles peuvent arriver dans le désordre) ne change rien.
  if found and v_ligne.evenement_le > v_quand then return jsonb_build_object('ok', true, 'ancien', true); end if;

  insert into requete_private.compte_abonnement as c (user_id, produit, periode, boutique, environnement, expire_le, renouvellement,
    probleme_paiement, dernier_evenement, evenement_le, premier_achat)
  values (v_uid,
    left(p_evt->>'product_id', 120), left(lower(p_evt->>'period_type'), 20), left(p_evt->>'store', 30), left(p_evt->>'environment', 20),
    v_fin,
    v_type not in ('CANCELLATION', 'EXPIRATION', 'NON_RENEWING_PURCHASE', 'SUBSCRIPTION_PAUSED'),
    v_type = 'BILLING_ISSUE', v_type, v_quand,
    case when v_type in ('INITIAL_PURCHASE', 'NON_RENEWING_PURCHASE') then v_quand end)
  on conflict (user_id) do update set
    produit = case when v_type in ('INITIAL_PURCHASE', 'RENEWAL', 'UNCANCELLATION', 'NON_RENEWING_PURCHASE', 'SUBSCRIPTION_EXTENDED',
      'REFUND_REVERSED', 'TEMPORARY_ENTITLEMENT_GRANT') then coalesce(excluded.produit, c.produit) else c.produit end,
    periode = coalesce(excluded.periode, c.periode),
    boutique = coalesce(excluded.boutique, c.boutique),
    environnement = coalesce(excluded.environnement, c.environnement),
    expire_le = case when v_type in ('SUBSCRIBER_ALIAS', 'PRODUCT_CHANGE', 'TRANSFER', 'INVOICE_ISSUANCE', 'VIRTUAL_CURRENCY_TRANSACTION')
      then c.expire_le else coalesce(excluded.expire_le, c.expire_le) end,
    renouvellement = case
      when v_type in ('CANCELLATION', 'EXPIRATION', 'NON_RENEWING_PURCHASE', 'SUBSCRIPTION_PAUSED') then false
      when v_type in ('INITIAL_PURCHASE', 'RENEWAL', 'UNCANCELLATION') then true
      else c.renouvellement end,
    probleme_paiement = case
      when v_type = 'BILLING_ISSUE' then true
      when v_type in ('INITIAL_PURCHASE', 'RENEWAL', 'UNCANCELLATION', 'EXPIRATION', 'SUBSCRIPTION_EXTENDED') then false
      else c.probleme_paiement end,
    dernier_evenement = v_type,
    evenement_le = v_quand,
    premier_achat = coalesce(c.premier_achat, excluded.premier_achat),
    maj = now();
  return jsonb_build_object('ok', true, 'compte', true);
end; $$;
revoke all on function public.abonnement_noter(jsonb) from public, anon, authenticated;
grant execute on function public.abonnement_noter(jsonb) to service_role;

-- Le compte des abonnements rattachés à un compte, pour Elisa (propriétaire) : des nombres, jamais qui.
create or replace function public.abonnements_resume()
returns jsonb language sql security definer set search_path to '' as $$
  select jsonb_build_object(
    'comptes', count(*) filter (where prod),
    'actifs', count(*) filter (where prod and expire_le > now()),
    'en_essai', count(*) filter (where prod and expire_le > now() and periode = 'trial'),
    'renouvellement_coupe', count(*) filter (where prod and expire_le > now() and not renouvellement),
    'probleme_paiement', count(*) filter (where prod and expire_le > now() and probleme_paiement),
    'par_boutique', coalesce((select jsonb_object_agg(b, k) from (select coalesce(boutique, '?') as b, count(*) as k
      from requete_private.compte_abonnement where expire_le > now() and coalesce(environnement, '') <> 'SANDBOX' group by 1) s), '{}'::jsonb),
    'bac_a_sable', count(*) filter (where not prod))
  from (select *, coalesce(environnement, '') <> 'SANDBOX' as prod from requete_private.compte_abonnement) c;
$$;
revoke all on function public.abonnements_resume() from public, anon, authenticated, service_role;
