-- 1er décembre, 19 h 51 (Elisa : « mettre un indicateur dans la base pour savoir qui a cliqué sur restaurer »).
-- Chaque toucher de « Restaurer » (le paywall) devient un événement anonyme « restaurer », avec son issue (details.r : ok,
-- rien, erreur) et la plateforme (details.p : ios, android). « restaure » (la restauration réussie) reste tel quel.
-- Le tableau de bord ajoute « restaurer_touche » (les touchers) et « restaurer_resultats » (par issue) à côté de « restaurations ».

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
    'sticker','partage','widget_pose','restaurer'];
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

-- Le tableau de bord : on reprend sa définition en place et on ajoute les deux chiffres après « restaurations ».
do $do$
declare d text := pg_get_functiondef('public.stat_tableau(integer)'::regprocedure);
  avant constant text := $t$'restaurations', (select count(*) from ev where type = 'restaure'),$t$;
begin
  if position('restaurer_touche' in d) > 0 then return; end if;
  if position(avant in d) = 0 then raise exception 'stat_tableau : « restaurations » introuvable'; end if;
  d := replace(d, avant, avant || $t$
      'restaurer_touche', (select count(*) from ev where type = 'restaurer'),
      'restaurer_resultats', (select coalesce(jsonb_object_agg(r, c), '{}'::jsonb) from
         (select coalesce(details->>'r', '?') || ':' || coalesce(details->>'p', '?') r, count(*) c from ev where type = 'restaurer' group by 1) x),$t$);
  execute d;
end $do$;
