-- Cocorico : suppression des comptes inactifs depuis deux ans.
-- À coller dans Supabase → SQL Editor → Run, après schema.sql. Peut être relancé sans risque.
-- Le lancer ne supprime rien tout de suite : la vérification passe ensuite chaque nuit.
-- Supprimer un compte efface aussi son pseudo, sa photo, ses scores et sa progression. C'est définitif.

-- Dernière activité d'un compte : création, connexion, partie classée ou ouverture du site en étant connecté.
create or replace function public.inactive_accounts() returns table (id uuid, derniere_activite timestamptz)
language sql stable security definer set search_path = '' as $$
  select a.id, a.vu from (
    select u.id, greatest(
      u.created_at,
      u.last_sign_in_at,
      (select max(p.updated_at) from public.progress p where p.user_id = u.id),
      (select max(g.started_at) from public.games g where g.user_id = u.id)
    ) as vu
    from auth.users u
  ) a
  where a.vu < now() - interval '2 years'
$$;

create or replace function public.delete_inactive_accounts() returns void
language sql security definer set search_path = '' as $$
  delete from auth.users u using public.inactive_accounts() i where u.id = i.id
$$;

-- Personne ne peut les appeler depuis le site.
revoke execute on function public.inactive_accounts(), public.delete_inactive_accounts() from public, anon, authenticated;

-- Chaque nuit à 3 h 17 (heure UTC). Relancer ce script remplace la tâche au lieu d'en ajouter une.
create extension if not exists pg_cron;
select cron.schedule('cocorico-comptes-inactifs', '17 3 * * *', 'select public.delete_inactive_accounts()');

-- Résultat affiché : la tâche programmée, et le nombre de comptes qu'elle supprimerait cette nuit (0 attendu au lancement).
select j.jobname as tache, j.schedule as horaire, j.active as active,
  (select count(*) from public.inactive_accounts()) as comptes_a_supprimer
from cron.job j where j.jobname = 'cocorico-comptes-inactifs';

-- Pour arrêter la suppression automatique : select cron.unschedule('cocorico-comptes-inactifs');
