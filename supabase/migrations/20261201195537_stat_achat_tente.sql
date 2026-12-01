-- 1er décembre, 20 h 54 (Elisa : « Go », pour « ce qui se passe au moment de payer » : sur 96 choix d'offre, 10 essais).
-- Chaque toucher de « S'abonner » (et de l'offre de bienvenue) devient un événement anonyme « achat_tente » : details.r (ok, annule,
-- attente, non_confirme, erreur), details.o (an, semaine, bienvenue), details.p (ios, android), details.e (essai proposé),
-- details.c (le code de RevenueCat, en cas d'erreur). Le tableau de bord ajoute achat_touche, achat_touche_appareils,
-- achat_resultats (issue:offre:plateforme) et achat_erreurs (code:plateforme) après restaurer_touche.

create or replace function public.stat_noter(p_cle text, p_evts jsonb)
returns jsonb language plpgsql security definer set search_path to '' as $$
declare
  v_cle text := public.jeu_cle(p_cle);
  v_app text;
  v_jour date := (now() at time zone 'Europe/Paris')::date;
  n integer;
  types constant text[] := array['installation','ouverture','flamme','serie_cassee','semaine_feu','lecon_debut','lecon_validee',
    'video_quittee','moment','module_termine','defi','partie','salle_creee','salle_rejointe','paywall_vu','offre','paywall_passe',
    'essai','achat','restaure','connexion','compte','rappel_oui','rappel_non','widget','erreur',
    'invitation','rappel_ouvert','revision','qcm','entretien','indice','salle_quittee','raccourci','duree','console','import',
    'sticker','partage','widget_pose','restaurer','achat_tente'];
begin
  if v_cle is null then raise exception 'clé invalide' using errcode = '22023'; end if;
  if p_evts is null or jsonb_typeof(p_evts) <> 'array' or jsonb_array_length(p_evts) > 40 then
    return jsonb_build_object('ok', false, 'raison', 'invalide');
  end if;
  v_app := encode(extensions.digest(v_cle || ':stat', 'sha256'), 'hex');
  if (select count(*) from requete_private.stat_evenement where appareil = v_app and cree > now() - interval '1 day') >= 1500
     or (select count(*) from requete_private.stat_evenement where cree > now() - interval '1 hour') >= 200000 then
    return jsonb_build_object('ok', false, 'raison', 'trop');
  end if;
  insert into requete_private.stat_evenement (appareil, type, jour, valeur, details)
  select v_app, e->>'t',
    case when coalesce(e->>'j', '') ~ '^\d{4}-\d{2}-\d{2}$' and (e->>'j')::date between v_jour - 3 and v_jour + 1 then (e->>'j')::date else v_jour end,
    case when jsonb_typeof(e->'v') = 'number' then greatest(-1000000, least(1000000, round((e->>'v')::numeric)))::integer end,
    case when jsonb_typeof(e->'d') = 'object' and octet_length((e->'d')::text) <= 300 then e->'d' end
  from jsonb_array_elements(p_evts) as e
  where jsonb_typeof(e) = 'object' and (e->>'t') = any(types);
  get diagnostics n = row_count;
  return jsonb_build_object('ok', true, 'n', n);
end; $$;
revoke all on function public.stat_noter(text, jsonb) from public;
grant execute on function public.stat_noter(text, jsonb) to anon, authenticated;

do $do$
declare d text := pg_get_functiondef('public.stat_tableau(integer)'::regprocedure);
  avant constant text := $t$'restaurer_touche', (select count(*) from ev where type = 'restaurer'),$t$;
begin
  if position('achat_touche' in d) > 0 then return; end if;
  if position(avant in d) = 0 then raise exception 'stat_tableau : « restaurer_touche » introuvable'; end if;
  d := replace(d, avant, avant || $t$
      'achat_touche', (select count(*) from ev where type = 'achat_tente'),
      'achat_touche_appareils', (select count(distinct appareil) from ev where type = 'achat_tente'),
      'achat_resultats', (select coalesce(jsonb_object_agg(r, c), '{}'::jsonb) from
         (select coalesce(details->>'r', '?') || ':' || coalesce(details->>'o', '?') || ':' || coalesce(details->>'p', '?') r, count(*) c from ev where type = 'achat_tente' group by 1) x),
      'achat_erreurs', (select coalesce(jsonb_object_agg(r, c), '{}'::jsonb) from
         (select coalesce(details->>'c', '?') || ':' || coalesce(details->>'p', '?') r, count(*) c from ev where type = 'achat_tente' and details->>'r' = 'erreur' group by 1) x),$t$);
  execute d;
end $do$;
