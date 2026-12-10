-- =============================================================================
-- 17. Phase 6 : résumé d'activité pour le serveur MCP (`resume_semaine`)
-- =============================================================================

-- Activité par personne sur une période (mêmes indicateurs que les comptes rendus
-- et les objectifs, D-060 et D-061). La direction voit toute l'équipe (plus une
-- ligne « Équipe ») ; les autres ne voient que leur propre activité.
create or replace function public.resume_activite(p_debut date, p_fin date)
returns table (profil text, indicateur text, valeur numeric)
language sql
stable
security definer
set search_path = ''
as $$
  select pr.nom, a.indicateur, a.valeur
  from public.profiles pr
  cross join lateral private.activite(pr.id, p_debut, p_fin) a
  where pr.actif and pr.archived_at is null and pr.role in ('direction', 'developpement', 'execution')
    and (private.est_direction() or pr.id = auth.uid())
    and p_fin >= p_debut and p_fin - p_debut <= 366
  union all
  select 'Équipe', a.indicateur, a.valeur
  from private.activite(null, p_debut, p_fin) a
  where private.est_direction() and p_fin >= p_debut and p_fin - p_debut <= 366
$$;
revoke all on function public.resume_activite(date, date) from public, anon;
grant execute on function public.resume_activite(date, date) to authenticated;

-- -----------------------------------------------------------------------------
-- Contrôle de santé (sans connexion) : appelé chaque jour par une tâche planifiée
-- GitHub Actions pour que le projet Supabase gratuit ne se mette pas en pause
-- (pause après 7 jours sans activité). Ne renvoie aucune donnée.
-- -----------------------------------------------------------------------------
create or replace function public.sante()
returns text
language sql
stable
set search_path = ''
as $$
  select 'ok'::text
$$;
revoke all on function public.sante() from public;
grant execute on function public.sante() to anon, authenticated;
