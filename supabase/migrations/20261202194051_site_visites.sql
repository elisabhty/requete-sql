-- 2 décembre, 16 h 58 (Elisa : « On peut intégrer le nombre de visiteurs dans supa ? »).
-- Les visites du site requeteapp.com, comptées par le site lui-même (decouvrir/mesure.js) : une ligne par page affichée, sans cookie,
-- sans adresse IP ni identifiant. Table privée ; site_noter y écrit (ouverte à tous, comme stat_noter) ; site_tableau calcule les
-- chiffres et n'est lançable que par le propriétaire. Effacées au bout de 13 mois (400 jours), comme les statistiques de l'appli.
create table if not exists requete_private.site_visite (
  id bigint generated always as identity primary key,
  jour date not null default ((now() at time zone 'Europe/Paris')::date),
  page text not null check (page in ('accueil','module','video','conditions','confidentialite','mentions-legales')),
  langue text not null check (langue in ('fr','en')),
  entree boolean not null,
  source text check (source is null or source ~ '^[a-z0-9.-]{1,60}$'),
  appareil text check (appareil is null or appareil in ('mobile','ordinateur')),
  cree timestamptz not null default now()
);
alter table requete_private.site_visite enable row level security;
create index if not exists site_visite_jour on requete_private.site_visite (jour);
create index if not exists site_visite_cree on requete_private.site_visite (cree);
revoke all on requete_private.site_visite from public, anon, authenticated;

create or replace function public.site_noter(p jsonb)
returns jsonb language plpgsql security definer set search_path to '' as $$
declare
  v_page text := p->>'page';
  v_langue text := coalesce(p->>'langue', 'fr');
  v_source text := lower(left(regexp_replace(coalesce(p->>'source', ''), '[^A-Za-z0-9.-]', '', 'g'), 60));
  v_appareil text := p->>'appareil';
begin
  if p is null or jsonb_typeof(p) <> 'object' or octet_length(p::text) > 400
     or v_page is null or v_page not in ('accueil','module','video','conditions','confidentialite','mentions-legales')
     or v_langue not in ('fr','en') then
    return jsonb_build_object('ok', false, 'raison', 'invalide');
  end if;
  if (select count(*) from requete_private.site_visite where cree > now() - interval '1 hour') >= 20000 then
    return jsonb_build_object('ok', false, 'raison', 'trop');
  end if;
  insert into requete_private.site_visite (page, langue, entree, source, appareil)
  values (v_page, v_langue, coalesce((p->>'entree')::boolean, false), nullif(v_source, ''),
          case when v_appareil in ('mobile','ordinateur') then v_appareil end);
  return jsonb_build_object('ok', true);
exception when invalid_text_representation then
  return jsonb_build_object('ok', false, 'raison', 'invalide');
end; $$;
revoke all on function public.site_noter(jsonb) from public;
grant execute on function public.site_noter(jsonb) to anon, authenticated;

create or replace function public.site_tableau(p_jours integer default 30)
returns jsonb language sql stable security definer set search_path to '' as $$
  with v as (
    select * from requete_private.site_visite
    where jour > ((now() at time zone 'Europe/Paris')::date - greatest(1, least(coalesce(p_jours, 30), 400)))
  )
  select jsonb_build_object(
    'periode', greatest(1, least(coalesce(p_jours, 30), 400)),
    'visites', (select count(*) from v where entree),
    'pages_vues', (select count(*) from v),
    'par_jour', (select coalesce(jsonb_agg(jsonb_build_object('jour', jour, 'visites', vi, 'pages_vues', pv) order by jour), '[]'::jsonb)
                 from (select jour, count(*) filter (where entree) vi, count(*) pv from v group by jour) x),
    'pages', (select coalesce(jsonb_object_agg(page || ':' || langue, c), '{}'::jsonb)
              from (select page, langue, count(*) c from v group by 1, 2) x),
    'sources', (select coalesce(jsonb_object_agg(s, c), '{}'::jsonb)
                from (select coalesce(source, 'direct') s, count(*) c from v where entree group by 1) x),
    'appareils', (select coalesce(jsonb_object_agg(coalesce(appareil, '?'), c), '{}'::jsonb)
                  from (select appareil, count(*) c from v where entree group by 1) x),
    'langues', (select coalesce(jsonb_object_agg(langue, c), '{}'::jsonb)
                from (select langue, count(*) c from v where entree group by 1) x)
  );
$$;
revoke all on function public.site_tableau(integer) from public, anon, authenticated;

select cron.schedule('site-menage', '23 4 * * *', $$delete from requete_private.site_visite where cree < now() - interval '400 days'$$)
where not exists (select 1 from cron.job where jobname = 'site-menage');
