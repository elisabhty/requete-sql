-- La discussion du site (Elisa, 13 décembre, 12 h 54 : « est-ce qu'on peut faire comme un chat mais avec le chat en bas avec une
-- bulle on peut parler avec lui, mais comment je peux répondre à la personne ? » ; son choix : la bulle faite maison, réponses
-- depuis Telegram ; 13 h 01 : « le chat sera que sur le site internet et s'arrête sur la partie de switch sur l'appli »).
--
-- Sur les pages du site (decouvrir/discussion.js), la mascotte en bas à droite ouvre une discussion. Chaque message est copié sur
-- le Telegram d'Elisa par un bot à elle (supabase/functions/discussion-telegram) ; elle fait « Répondre » sur le message dans
-- Telegram, et sa réponse arrive dans la bulle de la personne (et par e-mail si elle a quitté le site et laissé son adresse).
--
-- Qui a écrit retrouve sa discussion par une clé tirée au hasard par son navigateur (32 octets, gardée sur l'appareil) ; la base
-- n'en garde que l'empreinte SHA-256. Sans la clé, rien ne se lit. Les tables sont privées : seules les fonctions ci-dessous y
-- touchent. Trois sont ouvertes au site (envoyer, lire, laisser son e-mail) ; les autres sont réservées au serveur (service_role).
--
-- Garde-fous : 2 000 signes par message ; par discussion, 12 messages en 10 minutes et 80 par jour ; pour tout le site,
-- 40 nouvelles discussions et 200 messages par heure. Un message renvoyé (même référence) n'est écrit qu'une fois.
-- Une discussion sans nouveau message depuis 12 mois est effacée (tâche de chaque nuit).

create extension if not exists pg_net with schema extensions;

create table if not exists requete_private.discussion (
  id bigint generated always as identity primary key,
  cle text not null unique,
  cree timestamptz not null default now(),
  dernier timestamptz not null default now(),
  email text,
  langue text not null default 'fr' check (langue in ('fr', 'en')),
  page text,
  vu_le timestamptz,
  lu_jusqua bigint not null default 0
);
comment on table requete_private.discussion is 'Discussions de la bulle du site (decouvrir/discussion.js). cle : empreinte SHA-256 de la clé gardée par le navigateur.';
comment on column requete_private.discussion.vu_le is 'Dernière fois que la page de la personne a lu la discussion : absente depuis plus de 90 s, la réponse part aussi par e-mail.';
comment on column requete_private.discussion.lu_jusqua is 'Dernier message d’Elisa affiché dans la bulle ouverte (pour la pastille des messages non lus).';

create table if not exists requete_private.discussion_message (
  id bigint generated always as identity primary key,
  discussion bigint not null references requete_private.discussion (id) on delete cascade,
  cree timestamptz not null default now(),
  de text not null check (de in ('visiteur', 'elisa')),
  texte text not null check (char_length(texte) between 1 and 2000),
  ref text,
  envoi_le timestamptz,
  envoi_essais smallint not null default 0,
  telegram bigint,
  mail_le timestamptz
);
comment on table requete_private.discussion_message is 'Messages de la bulle du site : ceux des visiteurs (copiés sur le Telegram d’Elisa) et les réponses d’Elisa.';
comment on column requete_private.discussion_message.envoi_le is 'Message d’un visiteur : quand sa copie est partie sur le Telegram d’Elisa (vide : pas encore).';
comment on column requete_private.discussion_message.telegram is 'Numéro du message dans la conversation Telegram d’Elisa : la copie d’un message de visiteur, ou la réponse d’Elisa.';
comment on column requete_private.discussion_message.mail_le is 'Réponse d’Elisa : quand elle est aussi partie par e-mail.';

create index if not exists discussion_message_fil on requete_private.discussion_message (discussion, id);
create index if not exists discussion_message_attente on requete_private.discussion_message (id) where envoi_le is null and de = 'visiteur';
create index if not exists discussion_message_heure on requete_private.discussion_message (cree) where de = 'visiteur';
create unique index if not exists discussion_message_telegram on requete_private.discussion_message (telegram) where telegram is not null;
create unique index if not exists discussion_message_ref on requete_private.discussion_message (discussion, ref) where ref is not null;
create index if not exists discussion_creee on requete_private.discussion (cree);

-- La conversation Telegram d'Elisa : la première qui envoie « /start <code> » au bot (le code n'est donné qu'à l'installation).
create table if not exists requete_private.discussion_telegram (
  id smallint primary key default 1 check (id = 1),
  chat bigint not null,
  lie_le timestamptz not null default now()
);
comment on table requete_private.discussion_telegram is 'La conversation Telegram d’Elisa avec son bot (une seule). Pour relier un autre compte : supprimer la ligne, puis /start.';

alter table requete_private.discussion enable row level security;
alter table requete_private.discussion_message enable row level security;
alter table requete_private.discussion_telegram enable row level security;
revoke all on requete_private.discussion, requete_private.discussion_message, requete_private.discussion_telegram from public, anon, authenticated;

-- L'adresse de la fonction, à un seul endroit.
create or replace function requete_private.discussion_url() returns text
language sql immutable set search_path = '' as $$
  select 'https://ynuenrxozcpkrjdbeftc.supabase.co/functions/v1/discussion-telegram'::text;
$$;

create or replace function requete_private.discussion_empreinte(p_cle text) returns text
language sql immutable set search_path = '' as $$
  select encode(sha256(convert_to(p_cle, 'UTF8')), 'hex');
$$;

/* ---------- Ouvert au site ---------- */

-- Envoyer un message. p_ref : la référence du message tirée par la page (un renvoi après une coupure n'écrit rien de plus).
create or replace function public.discussion_envoyer(p_cle text, p_texte text, p_ref text default null, p_page text default null,
  p_langue text default 'fr') returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_h text;
  v_t text;
  v_d bigint;
  v_id bigint;
  v_cree timestamptz;
  v_ref text := nullif(p_ref, '');
  v_page text := nullif(left(regexp_replace(lower(coalesce(p_page, '')), '[^a-z0-9-]', '', 'g'), 40), '');
  v_langue text := case when p_langue = 'en' then 'en' else 'fr' end;
begin
  if p_cle is null or p_cle !~ '^[A-Za-z0-9_-]{32,64}$' then return jsonb_build_object('ok', false, 'raison', 'cle'); end if;
  if v_ref is not null and v_ref !~ '^[A-Za-z0-9_-]{8,40}$' then v_ref := null; end if;
  v_t := btrim(regexp_replace(replace(coalesce(p_texte, ''), E'\r\n', E'\n'), E'[\\x01-\\x08\\x0B\\x0C\\x0E-\\x1F\\x7F]', '', 'g'), E' \n\t');
  if char_length(v_t) < 1 then return jsonb_build_object('ok', false, 'raison', 'vide'); end if;
  if char_length(v_t) > 2000 then return jsonb_build_object('ok', false, 'raison', 'long'); end if;
  v_h := requete_private.discussion_empreinte(p_cle);

  perform pg_advisory_xact_lock(hashtext('requete.discussion'));
  select d.id into v_d from requete_private.discussion d where d.cle = v_h;

  if v_d is not null and v_ref is not null then
    select m.id, m.cree into v_id, v_cree from requete_private.discussion_message m where m.discussion = v_d and m.ref = v_ref;
    if v_id is not null then return jsonb_build_object('ok', true, 'id', v_id, 'cree', v_cree, 'deja', true); end if;
  end if;

  if (select count(*) from requete_private.discussion_message m where m.de = 'visiteur' and m.cree > now() - interval '1 hour') >= 200 then
    return jsonb_build_object('ok', false, 'raison', 'occupe');
  end if;

  if v_d is null then
    if (select count(*) from requete_private.discussion d where d.cree > now() - interval '1 hour') >= 40 then
      return jsonb_build_object('ok', false, 'raison', 'occupe');
    end if;
    insert into requete_private.discussion (cle, langue, page, vu_le) values (v_h, v_langue, v_page, now()) returning id into v_d;
  else
    if (select count(*) from requete_private.discussion_message m
        where m.discussion = v_d and m.de = 'visiteur' and m.cree > now() - interval '10 minutes') >= 12
       or (select count(*) from requete_private.discussion_message m
           where m.discussion = v_d and m.de = 'visiteur' and m.cree > now() - interval '1 day') >= 80 then
      return jsonb_build_object('ok', false, 'raison', 'vite');
    end if;
    update requete_private.discussion set dernier = now(), vu_le = now(), langue = v_langue, page = coalesce(v_page, page)
    where id = v_d;
  end if;

  insert into requete_private.discussion_message (discussion, de, texte, ref) values (v_d, 'visiteur', v_t, v_ref)
  returning id, cree into v_id, v_cree;
  return jsonb_build_object('ok', true, 'id', v_id, 'cree', v_cree);
end $$;

-- Laisser (ou changer, ou retirer avec une adresse vide) son e-mail, pour recevoir la réponse si l'on a quitté le site.
create or replace function public.discussion_email(p_cle text, p_email text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_e text := lower(btrim(coalesce(p_email, '')));
  n integer;
begin
  if p_cle is null or p_cle !~ '^[A-Za-z0-9_-]{32,64}$' then return jsonb_build_object('ok', false, 'raison', 'cle'); end if;
  if v_e <> '' and (char_length(v_e) > 254 or v_e !~ '^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;"]{2,}$') then
    return jsonb_build_object('ok', false, 'raison', 'adresse');
  end if;
  update requete_private.discussion set email = nullif(v_e, '') where cle = requete_private.discussion_empreinte(p_cle);
  get diagnostics n = row_count;
  if n = 0 then return jsonb_build_object('ok', false, 'raison', 'inconnue'); end if;
  return jsonb_build_object('ok', true, 'email', nullif(v_e, ''));
end $$;

-- Lire la discussion (les messages après p_apres). p_ouverte : la bulle est ouverte (les réponses d'Elisa sont lues).
create or replace function public.discussion_lire(p_cle text, p_apres bigint default 0, p_ouverte boolean default false) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_d bigint;
  v_email text;
  v_lu bigint;
  v_dernier bigint;
  v_msgs jsonb;
begin
  if p_cle is null or p_cle !~ '^[A-Za-z0-9_-]{32,64}$' then return jsonb_build_object('ok', false, 'raison', 'cle'); end if;
  select d.id, d.email, d.lu_jusqua into v_d, v_email, v_lu from requete_private.discussion d
  where d.cle = requete_private.discussion_empreinte(p_cle);
  if v_d is null then return jsonb_build_object('ok', true, 'messages', '[]'::jsonb, 'email', null, 'nonlus', 0); end if;

  select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'de', x.de, 'texte', x.texte, 'cree', x.cree) order by x.id), '[]'::jsonb)
  into v_msgs
  from (select m.id, m.de, m.texte, m.cree from requete_private.discussion_message m
        where m.discussion = v_d and m.id > greatest(coalesce(p_apres, 0), 0) order by m.id limit 200) x;

  select max(m.id) into v_dernier from requete_private.discussion_message m where m.discussion = v_d and m.de = 'elisa';
  if coalesce(p_ouverte, false) then
    update requete_private.discussion set vu_le = now(), lu_jusqua = greatest(lu_jusqua, coalesce(v_dernier, 0)) where id = v_d;
    v_lu := greatest(v_lu, coalesce(v_dernier, 0));
  else
    update requete_private.discussion set vu_le = now() where id = v_d;
  end if;

  return jsonb_build_object('ok', true, 'messages', v_msgs, 'email', v_email,
    'nonlus', (select count(*) from requete_private.discussion_message m where m.discussion = v_d and m.de = 'elisa' and m.id > v_lu));
end $$;

/* ---------- Réservé au serveur (la fonction discussion-telegram) ---------- */

-- La conversation Telegram d'Elisa (vide : pas encore reliée).
create or replace function public.discussion_chat() returns bigint
language sql stable security definer set search_path = '' as $$
  select t.chat from requete_private.discussion_telegram t where t.id = 1;
$$;

-- Relier la conversation d'Elisa (une seule fois : ensuite, seule la même conversation est acceptée).
create or replace function public.discussion_lier(p_chat bigint) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v bigint;
begin
  if p_chat is null then return jsonb_build_object('ok', false); end if;
  insert into requete_private.discussion_telegram (id, chat) values (1, p_chat) on conflict (id) do nothing;
  select t.chat into v from requete_private.discussion_telegram t where t.id = 1;
  return jsonb_build_object('ok', v = p_chat);
end $$;

-- Prendre les messages des visiteurs qui attendent leur copie sur Telegram (marqués dans le même geste : jamais pris deux fois).
create or replace function public.discussion_prendre() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_chat bigint := public.discussion_chat();
  v jsonb := '[]'::jsonb;
  r record;
begin
  if v_chat is null then return jsonb_build_object('chat', null, 'messages', v); end if;
  perform pg_advisory_xact_lock(hashtext('requete.discussion.prendre'));
  for r in
    update requete_private.discussion_message m set envoi_le = now(), envoi_essais = m.envoi_essais + 1
    where m.id in (select x.id from requete_private.discussion_message x
                   where x.de = 'visiteur' and x.envoi_le is null and x.envoi_essais < 5 and x.cree > now() - interval '2 days'
                   order by x.id limit 20 for update skip locked)
    returning m.id, m.discussion, m.texte, m.cree
  loop
    v := v || (select jsonb_build_object('id', r.id, 'discussion', r.discussion, 'texte', r.texte,
      'le', to_char(r.cree at time zone 'Europe/Paris', 'DD/MM "à" HH24:MI'),
      'email', d.email, 'page', d.page, 'langue', d.langue,
      'rang', (select count(*) from requete_private.discussion_message y where y.discussion = r.discussion and y.de = 'visiteur' and y.id <= r.id))
      from requete_private.discussion d where d.id = r.discussion);
  end loop;
  return jsonb_build_object('chat', v_chat, 'messages', v);
end $$;

-- La copie est partie : son numéro dans Telegram (c'est à lui qu'Elisa répond).
create or replace function public.discussion_noter(p_message bigint, p_telegram bigint) returns boolean
language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  update requete_private.discussion_message set telegram = p_telegram
  where id = p_message and de = 'visiteur' and telegram is null;
  get diagnostics n = row_count;
  return n > 0;
end $$;

-- La copie n'est pas partie : le message attend de nouveau (le rattrapage de chaque heure réessaie, 5 fois au plus).
create or replace function public.discussion_rendre(p_ids bigint[]) returns integer
language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  if p_ids is null or cardinality(p_ids) > 100 then return 0; end if;
  update requete_private.discussion_message set envoi_le = null where id = any (p_ids) and de = 'visiteur' and telegram is null;
  get diagnostics n = row_count;
  return n;
end $$;

-- La réponse d'Elisa : p_reponse_a, le message Telegram auquel elle répond (la copie d'un message, ou une de ses réponses) ;
-- p_telegram, le numéro de sa réponse (un même envoi de Telegram reçu deux fois n'écrit qu'une réponse).
create or replace function public.discussion_repondre(p_chat bigint, p_reponse_a bigint, p_texte text, p_telegram bigint) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_d bigint;
  v_t text := btrim(coalesce(p_texte, ''), E' \n\t');
  v_id bigint;
  d record;
begin
  if p_chat is null or p_chat is distinct from public.discussion_chat() then return jsonb_build_object('ok', false, 'raison', 'chat'); end if;
  if char_length(v_t) < 1 then return jsonb_build_object('ok', false, 'raison', 'vide'); end if;
  if char_length(v_t) > 2000 then v_t := left(v_t, 1999) || '…'; end if;
  if exists (select 1 from requete_private.discussion_message m where m.telegram = p_telegram) then
    return jsonb_build_object('ok', true, 'deja', true);
  end if;
  select m.discussion into v_d from requete_private.discussion_message m where m.telegram = p_reponse_a;
  if v_d is null then return jsonb_build_object('ok', false, 'raison', 'inconnue'); end if;

  insert into requete_private.discussion_message (discussion, de, texte, telegram, envoi_le)
  values (v_d, 'elisa', v_t, p_telegram, now()) returning id into v_id;
  update requete_private.discussion set dernier = now() where id = v_d returning * into d;

  return jsonb_build_object('ok', true, 'id', v_id, 'discussion', v_d, 'email', d.email, 'langue', d.langue,
    'absente', d.vu_le is null or d.vu_le < now() - interval '90 seconds',
    'question', (select m.texte from requete_private.discussion_message m
                 where m.discussion = v_d and m.de = 'visiteur' order by m.id desc limit 1));
end $$;

-- La réponse est aussi partie par e-mail.
create or replace function public.discussion_mail_note(p_message bigint) returns boolean
language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  update requete_private.discussion_message set mail_le = now() where id = p_message and de = 'elisa';
  get diagnostics n = row_count;
  return n > 0;
end $$;

/* ---------- Prévenir la fonction, rattraper, effacer ---------- */

-- Un nouveau message de visiteur : la fonction est appelée après la validation, sans attendre sa réponse. Une panne ici ne doit
-- jamais empêcher d'écrire le message, d'où le bloc qui avale l'erreur.
create or replace function requete_private.discussion_prevenir() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  begin
    perform net.http_post(url := requete_private.discussion_url(), body := '{}'::jsonb, timeout_milliseconds := 10000);
  exception when others then null;
  end;
  return null;
end $$;

drop trigger if exists discussion_message_prevenir on requete_private.discussion_message;
create trigger discussion_message_prevenir after insert on requete_private.discussion_message
  for each row when (new.de = 'visiteur') execute function requete_private.discussion_prevenir();

create or replace function requete_private.discussion_rattraper() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if public.discussion_chat() is not null and exists (
       select 1 from requete_private.discussion_message m
       where m.de = 'visiteur' and m.envoi_le is null and m.envoi_essais < 5 and m.cree > now() - interval '2 days') then
    perform net.http_post(url := requete_private.discussion_url(), body := '{}'::jsonb, timeout_milliseconds := 10000);
  end if;
exception when others then null;
end $$;

create or replace function requete_private.discussion_effacer() returns integer
language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  delete from requete_private.discussion where dernier < now() - interval '12 months';
  get diagnostics n = row_count;
  return n;
end $$;

revoke all on function requete_private.discussion_url() from public, anon, authenticated;
revoke all on function requete_private.discussion_empreinte(text) from public, anon, authenticated;
revoke all on function requete_private.discussion_prevenir() from public, anon, authenticated;
revoke all on function requete_private.discussion_rattraper() from public, anon, authenticated;
revoke all on function requete_private.discussion_effacer() from public, anon, authenticated;

revoke all on function public.discussion_envoyer(text, text, text, text, text) from public;
revoke all on function public.discussion_email(text, text) from public;
revoke all on function public.discussion_lire(text, bigint, boolean) from public;
grant execute on function public.discussion_envoyer(text, text, text, text, text) to anon, authenticated;
grant execute on function public.discussion_email(text, text) to anon, authenticated;
grant execute on function public.discussion_lire(text, bigint, boolean) to anon, authenticated;

revoke all on function public.discussion_chat() from public, anon, authenticated;
revoke all on function public.discussion_lier(bigint) from public, anon, authenticated;
revoke all on function public.discussion_prendre() from public, anon, authenticated;
revoke all on function public.discussion_noter(bigint, bigint) from public, anon, authenticated;
revoke all on function public.discussion_rendre(bigint[]) from public, anon, authenticated;
revoke all on function public.discussion_repondre(bigint, bigint, text, bigint) from public, anon, authenticated;
revoke all on function public.discussion_mail_note(bigint) from public, anon, authenticated;
grant execute on function public.discussion_chat() to service_role;
grant execute on function public.discussion_lier(bigint) to service_role;
grant execute on function public.discussion_prendre() to service_role;
grant execute on function public.discussion_noter(bigint, bigint) to service_role;
grant execute on function public.discussion_rendre(bigint[]) to service_role;
grant execute on function public.discussion_repondre(bigint, bigint, text, bigint) to service_role;
grant execute on function public.discussion_mail_note(bigint) to service_role;

select cron.schedule('discussion-rattrapage', '23 * * * *', 'select requete_private.discussion_rattraper()');
select cron.schedule('discussion-effacer', '41 3 * * *', 'select requete_private.discussion_effacer()');
