-- Cocorico : comptes, pseudos et classement.
-- À coller en entier dans Supabase → SQL Editor → Run. Peut être relancé sans perdre de données.
--
-- Principe : le navigateur ne peut rien écrire directement dans les tables. Tout passe par les
-- fonctions ci-dessous, et c'est la base qui calcule les points. Seuls les pseudos sont publics.

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  pseudo text not null,
  created_at timestamptz not null default now()
);
alter table public.profiles add column if not exists avatar text;
create unique index if not exists profiles_pseudo_unique on public.profiles (lower(pseudo));

create table if not exists public.games (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  mode text not null check (mode in ('map','cards','sort')),
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  correct int,
  points int,
  ms int
);
-- zone jouée : 'ALL' (toute la France), le code d'une région, 'DROM' (outre-mer), ou un jeu à thème ('VINS', …)
alter table public.games add column if not exists zone text not null default 'ALL';
-- vrai si les questions mélangent tous les types ; faux si un seul type a été choisi (points divisés par deux)
alter table public.games add column if not exists mixte boolean not null default true;
-- jeux à thème (vins, vaches, fromages, plats) : mode 'quiz', et le nom du jeu dans zone ('VINS', …)
alter table public.games drop constraint if exists games_mode_check;
alter table public.games add constraint games_mode_check check (mode in ('map','cards','sort','quiz'));
-- nombre de questions de la partie, pour le taux de bonnes réponses
alter table public.games add column if not exists questions int;
drop index if exists public.games_board;
create index if not exists games_board on public.games (finished_at) where finished_at is not null;
create index if not exists games_user on public.games (user_id);

-- Progression (départements maîtrisés) : {"r": date de remise à zéro, "st": {"75": {c, w, s, t}, …}}, dates en millisecondes.
create table if not exists public.progress (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null default '{"r":0,"st":{}}',
  updated_at timestamptz not null default now()
);
alter table public.progress enable row level security;
revoke all on public.progress from anon, authenticated;

-- Accès : chacun ne lit que ses propres lignes, personne n'écrit directement.
alter table public.profiles enable row level security;
alter table public.games enable row level security;
revoke all on public.profiles, public.games from anon, authenticated;
grant select on public.profiles, public.games to authenticated;
drop policy if exists "lire son profil" on public.profiles;
create policy "lire son profil" on public.profiles for select to authenticated using (id = (select auth.uid()));
drop policy if exists "lire ses parties" on public.games;
create policy "lire ses parties" on public.games for select to authenticated using (user_id = (select auth.uid()));

-- Choisir ou changer son pseudo (3 à 20 caractères : lettres, chiffres, espace, point, tiret, _).
create or replace function public.set_pseudo(p_pseudo text) returns text
language plpgsql security definer set search_path = '' as $$
declare v text := trim(regexp_replace(coalesce(p_pseudo, ''), '\s+', ' ', 'g'));
begin
  if auth.uid() is null then raise exception 'non_connecte'; end if;
  if char_length(v) not between 3 and 20 or v !~ '^[A-Za-zÀ-ÖØ-öø-ÿŒœ0-9][A-Za-zÀ-ÖØ-öø-ÿŒœ0-9 ._-]*$' then
    raise exception 'pseudo_invalide';
  end if;
  insert into public.profiles as p (id, pseudo) values (auth.uid(), v)
    on conflict (id) do update set pseudo = excluded.pseudo;
  return v;
exception when unique_violation then raise exception 'pseudo_pris';
end $$;

-- Ajouter, changer ou retirer (null) sa photo : une vignette de 128 px, envoyée déjà réduite par le site.
create or replace function public.set_avatar(p_avatar text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'non_connecte'; end if;
  if p_avatar is not null and (char_length(p_avatar) > 30000
     or p_avatar !~ '^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$') then
    raise exception 'photo_invalide';
  end if;
  update public.profiles p set avatar = p_avatar where p.id = auth.uid();
end $$;

-- Envoie la progression d'un appareil et renvoie celle du compte, fusionnée : pour chaque département,
-- la réponse la plus récente gagne ; ce qui date d'avant la dernière remise à zéro est oublié.
create or replace function public.sync_progress(p_data jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  cur jsonb; merged jsonb; r numeric;
  maintenant numeric := floor(extract(epoch from clock_timestamp()) * 1000);
begin
  if auth.uid() is null then raise exception 'non_connecte'; end if;
  if p_data is null or jsonb_typeof(p_data) <> 'object' or jsonb_typeof(p_data->'st') is distinct from 'object'
     or char_length(p_data::text) > 30000 then
    raise exception 'progression_invalide';
  end if;
  insert into public.progress (user_id) values (auth.uid()) on conflict (user_id) do nothing;
  select p.data into cur from public.progress p where p.user_id = auth.uid() for update;
  r := greatest((cur->>'r')::numeric, least(coalesce((p_data->>'r')::numeric, 0), maintenant));

  select coalesce(jsonb_object_agg(q.k, jsonb_build_object('c', q.c, 'w', q.w, 's', q.s, 't', q.t)), '{}'::jsonb) into merged
  from (
    select distinct on (e.key) e.key as k, x.c, x.w, x.s, least(coalesce(x.t, 0), maintenant) as t
    from (select * from jsonb_each(cur->'st') union all select * from jsonb_each(p_data->'st')) e,
         lateral jsonb_to_record(e.value) as x(c int, w int, s int, t numeric)
    where e.key ~ '^(0[1-9]|1[0-9]|2[1-9AB]|[3-8][0-9]|9[0-5]|97[12346])$'
      and x.c >= 0 and x.w >= 0 and x.s >= 0
      and least(coalesce(x.t, 0), maintenant) >= r
    order by e.key, least(coalesce(x.t, 0), maintenant) desc, x.c::bigint + x.w desc
  ) q;

  merged := jsonb_build_object('r', r, 'st', merged);
  update public.progress p set data = merged, updated_at = now() where p.user_id = auth.uid();
  return merged;
end $$;

-- Départements d'une zone de jeu (null si la zone n'existe pas).
create or replace function public.zone_codes(p_zone text) returns text[]
language sql immutable set search_path = '' as $$
  select case when p_zone = 'ALL' then array_agg(c) else array_agg(c) filter (where z.zone = p_zone) end
  from (values
    ('ARA', '01,03,07,15,26,38,42,43,63,69,73,74'), ('HDF', '02,59,60,62,80'), ('PAC', '04,05,06,13,83,84'),
    ('GES', '08,10,51,52,54,55,57,67,68,88'), ('OCC', '09,11,12,30,31,32,34,46,48,65,66,81,82'),
    ('NOR', '14,27,50,61,76'), ('NAQ', '16,17,19,23,24,33,40,47,64,79,86,87'), ('CVL', '18,28,36,37,41,45'),
    ('COR', '2A,2B'), ('BFC', '21,25,39,58,70,71,89,90'), ('BRE', '22,29,35,56'), ('PDL', '44,49,53,72,85'),
    ('IDF', '75,77,78,91,92,93,94,95'), ('DROM', '971,972,973,974,976')
  ) as z(zone, codes), lateral unnest(string_to_array(z.codes, ',')) as c
$$;

-- Parties de départements terminées avant l'ajout de la colonne « questions ».
update public.games g set questions = least(20, cardinality(public.zone_codes(g.zone)))
  where g.questions is null and g.finished_at is not null and public.zone_codes(g.zone) is not null;

-- Jeux à thème. Pour en ajouter un : compléter cette liste, relancer ce fichier, et ajouter son nom dans classement.js.
create or replace function public.est_un_jeu(p_zone text) returns boolean
language sql immutable set search_path = '' as $$
  select coalesce(p_zone in ('VINS', 'VACHES', 'FROMAGES', 'PLATS'), false)
$$;

-- Début d'une partie : l'heure de départ est celle de la base.
drop function if exists public.start_game(text);
drop function if exists public.start_game(text, text);
create or replace function public.start_game(p_mode text, p_zone text default 'ALL', p_mixte boolean default true) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if auth.uid() is null then raise exception 'non_connecte'; end if;
  if p_mode is null or (p_mode = 'quiz') <> public.est_un_jeu(p_zone)
     or (p_mode <> 'quiz' and public.zone_codes(p_zone) is null) or (p_mode = 'sort' and p_zone <> 'ALL') then
    raise exception 'partie_invalide';
  end if;
  delete from public.games g
    where g.user_id = auth.uid() and g.finished_at is null and g.started_at < now() - interval '1 hour';
  insert into public.games (user_id, mode, zone, mixte) values (auth.uid(), p_mode, p_zone, coalesce(p_mixte, false)) returning id into v_id;
  return v_id;
end $$;

-- Points retenus : pour chaque joueur, chaque jour (heure de Paris) et chaque zone, la meilleure partie.
-- Le score d'une période est la somme de ces points. Utilisée seulement par les fonctions ci-dessous.
drop function if exists public.kept_games(text);
create function public.kept_games(p_period text)
returns table (user_id uuid, zone text, points int, correct int, questions int, finished_at timestamptz)
language sql stable set search_path = '' as $$
  select distinct on (g.user_id, (g.finished_at at time zone 'Europe/Paris')::date, g.zone)
    g.user_id, g.zone, g.points, g.correct, g.questions, g.finished_at
  from public.games g
  where g.finished_at is not null
    and g.finished_at >= case p_period
      when 'day' then date_trunc('day', now() at time zone 'Europe/Paris') at time zone 'Europe/Paris'
      when 'week' then date_trunc('week', now() at time zone 'Europe/Paris') at time zone 'Europe/Paris'
      else '-infinity'::timestamptz end
  order by g.user_id, (g.finished_at at time zone 'Europe/Paris')::date, g.zone, g.points desc, g.finished_at
$$;

-- Classement : somme des points retenus. Renvoie les 10 premiers et la ligne du joueur connecté.
-- p_period : 'day' (depuis minuit, heure de Paris), 'week' (depuis lundi) ou 'all'. À égalité, le premier arrivé passe devant.
-- jeu, reussite : le jeu où le joueur a le plus fort taux de bonnes réponses sur la période (en %), à partir de
-- 10 questions. Les départements, toutes zones réunies, forment un seul jeu : 'DEPARTEMENTS'.
-- p_mode n'est plus utilisé : gardé pour les pages ouvertes avant la mise à jour du site.
drop function if exists public.leaderboard(text, text);
create function public.leaderboard(p_mode text, p_period text)
returns table (place bigint, pseudo text, avatar text, points bigint, correct bigint, me boolean, jeu text, reussite int)
language sql stable security definer set search_path = '' as $$
  with gardees as (
    select * from public.kept_games(p_period)
  ), total as (
    select k.user_id, sum(k.points) as points, sum(k.correct) as correct, max(k.finished_at) as fini
    from gardees k group by k.user_id
  ), par_jeu as (
    select k.user_id, case when public.est_un_jeu(k.zone) then k.zone else 'DEPARTEMENTS' end as jeu,
           sum(k.correct)::numeric / sum(k.questions) as taux, sum(k.points) as points
    from gardees k group by 1, 2 having sum(k.questions) >= 10
  ), meilleur as (
    select distinct on (j.user_id) j.user_id, j.jeu, round(100 * j.taux)::int as reussite
    from par_jeu j where j.taux > 0 order by j.user_id, j.taux desc, j.points desc, j.jeu
  ), ranked as (
    select t.*, row_number() over (order by t.points desc, t.fini) as pos from total t
  )
  select r.pos, p.pseudo, p.avatar, r.points, r.correct, coalesce(r.user_id = auth.uid(), false), m.jeu, m.reussite
  from ranked r join public.profiles p on p.id = r.user_id left join meilleur m on m.user_id = r.user_id
  where r.pos <= 10 or r.user_id = auth.uid()
  order by r.pos
$$;

-- Points du jour du joueur connecté, zone par zone et jeu par jeu : {"BRE": 280, "VINS": 1750}.
create or replace function public.my_day() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_object_agg(k.zone, k.points), '{}'::jsonb)
  from public.kept_games('day') k where k.user_id = auth.uid()
$$;

-- Fin d'une partie : p_answers = une réponse par question [{"c":"75","ok":true,"ms":2300}, …].
-- Toute la France : 20 questions, 100 points par bonne réponse + 0 à 50 de rapidité (sur 10 secondes).
-- Une région ou l'outre-mer : tous ses départements, 50 points par bonne réponse + 0 à 25 de rapidité.
-- Jeu à thème : 5 à 20 questions sur des sujets différents, mêmes points que toute la France.
-- Un seul type de question au lieu de « Mixte » : tout est divisé par deux.
create or replace function public.submit_game(p_id uuid, p_answers jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  g public.games; zone_c text[]; attendu int; base int; theme boolean;
  elapsed numeric; n int; codes int; valid boolean; total numeric; v_ok int; v_points int; v_place bigint; v_day jsonb;
begin
  select * into g from public.games x
    where x.id = p_id and x.user_id = auth.uid() and x.finished_at is null for update;
  if not found then raise exception 'partie_inconnue'; end if;
  zone_c := public.zone_codes(g.zone);
  theme := public.est_un_jeu(g.zone);
  base := case when theme or g.zone = 'ALL' then 100 else 50 end / case when g.mixte then 1 else 2 end;
  if p_answers is null or jsonb_typeof(p_answers) <> 'array' or char_length(p_answers::text) > 5000 then
    raise exception 'partie_invalide';
  end if;
  attendu := case when theme then jsonb_array_length(p_answers) else least(20, cardinality(zone_c)) end;
  if jsonb_array_length(p_answers) <> attendu or attendu not between (case when theme then 5 else 1 end) and 20 then
    raise exception 'partie_invalide';
  end if;
  elapsed := extract(epoch from (clock_timestamp() - g.started_at)) * 1000;

  select count(*), count(distinct r.c),
         bool_and(coalesce((theme and r.c <> '' or r.c = any(zone_c)) and r.ok is not null and r.ms >= 200, false)),
         sum(r.ms), count(*) filter (where r.ok),
         coalesce(sum(base + floor(greatest(0, base / 2.0 * (1 - r.ms / 10000)))) filter (where r.ok), 0)
    into n, codes, valid, total, v_ok, v_points
    from jsonb_to_recordset(p_answers) as r(c text, ok boolean, ms numeric);

  -- temps impossibles : trop rapide pour un humain, ou plus long que la partie elle-même
  if n <> attendu or codes <> attendu or not valid or total < attendu * (case when g.zone = 'ALL' then 600 else 300 end)
     or total > elapsed + 3000 or elapsed > 3600000 then
    raise exception 'partie_invalide';
  end if;

  update public.games x set finished_at = now(), correct = v_ok, points = v_points, questions = attendu, ms = total::int where x.id = g.id;
  v_day := public.my_day();
  select l.place into v_place from public.leaderboard(null, 'day') l where l.me;
  return jsonb_build_object('points', v_points, 'correct', v_ok, 'place', v_place, 'zone', g.zone, 'day', v_day);
end $$;

-- Supprimer son compte, son pseudo, sa photo, ses scores et sa progression.
create or replace function public.delete_me() returns void
language sql security definer set search_path = '' as $$
  delete from auth.users where id = auth.uid()
$$;

-- Qui peut appeler quoi : le classement est public, le reste demande d'être connecté.
revoke execute on function public.sync_progress(jsonb), public.set_pseudo(text), public.set_avatar(text), public.start_game(text, text, boolean), public.my_day(), public.submit_game(uuid, jsonb),
  public.leaderboard(text, text), public.zone_codes(text), public.est_un_jeu(text), public.kept_games(text), public.delete_me() from public, anon, authenticated;
grant execute on function public.leaderboard(text, text) to anon, authenticated;
grant execute on function public.sync_progress(jsonb), public.set_pseudo(text), public.set_avatar(text), public.start_game(text, text, boolean), public.my_day(), public.submit_game(uuid, jsonb),
  public.delete_me() to authenticated;
