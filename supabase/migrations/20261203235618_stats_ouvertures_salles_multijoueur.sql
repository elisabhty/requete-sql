-- Historique agrégé : une ouverture multijoueur réussie est comptée une seule fois.
-- Garder la date (fuseau Europe/Paris) et le total, sans code, hôte ni pseudo.
create table requete_private.stats_ouvertures_salles (
  jour date primary key,
  salles_ouvertes bigint not null check (salles_ouvertes > 0)
);

alter table requete_private.stats_ouvertures_salles enable row level security;
revoke all on table requete_private.stats_ouvertures_salles from public, anon, authenticated;

comment on table requete_private.stats_ouvertures_salles is
  'Ouvertures de salles de défi multijoueur par jour Europe/Paris, depuis la mise en service du compteur. Aucun historique reconstitué.';

create function requete_private.compter_ouverture_salle()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  insert into requete_private.stats_ouvertures_salles as stats (jour, salles_ouvertes)
  values ((new.cree at time zone 'Europe/Paris')::date, 1)
  on conflict (jour) do update set salles_ouvertes = stats.salles_ouvertes + 1;
  return new;
end;
$$;

revoke all on function requete_private.compter_ouverture_salle() from public, anon, authenticated;

create trigger stats_ouverture_salle_multijoueur
after insert on requete_private.salle
for each row when (new.solo is false)
execute function requete_private.compter_ouverture_salle();
