-- 3 décembre, 21 h 51 (Elisa : « il faut que tu enregistres les réponses et même l'onboarding […] même si on ne sait pas c'est
-- qui »). Les réponses aux questions de l'accueil deviennent un événement anonyme « reponses », une fois par appareil, avec les
-- autres statistiques (seulement après « oui ») : details.o (objectif), a (tranche d'âge), g (genre), m (métier), s (« Comment
-- as-tu connu Requête ? »), n (niveau), r (temps par séance), f (jours par semaine), c (pays), ca (pays deviné), i (jour
-- d'inscription, pour les inscrits d'avant), p (ios, android, web).
-- Des codes seulement : ni prénom, ni texte libre. stat_reponses(jours) en fait le compte, réservé au propriétaire.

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
    'sticker','partage','widget_pose','restaurer','achat_tente','reponses'];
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


create or replace function public.stat_reponses(p_jours integer default 30)
returns jsonb language sql stable security definer set search_path to '' as $$
  with ev as (
    select details from requete_private.stat_evenement
    where type = 'reponses' and details is not null
      and jour > ((now() at time zone 'Europe/Paris')::date - greatest(1, least(coalesce(p_jours, 30), 400)))
  )
  select jsonb_build_object(
    'periode', greatest(1, least(coalesce(p_jours, 30), 400)),
    'appareils', (select count(*) from ev),
    'questions', (select coalesce(jsonb_object_agg(k, r), '{}'::jsonb) from
      (select k, jsonb_object_agg(v, c) r from
        (select e.key k, e.value v, count(*) c from ev, jsonb_each_text(ev.details) e where e.key <> 'i' group by 1, 2) x
       group by k) y)
  );
$$;
revoke all on function public.stat_reponses(integer) from public, anon, authenticated;
