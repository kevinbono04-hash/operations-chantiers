-- =============================================================================
-- 8. Droits : fonctions d'accès, gardes de modification et règles RLS
-- =============================================================================
-- Rappel des rôles (CLAUDE.md §3) :
--   direction      : tout voir, tout faire ;
--   developpement  : prospection, opérations, leads, contacts ; chantiers en lecture
--                    seule et sans argent ; propose des dépenses sur SES opérations ;
--   execution      : uniquement SES chantiers (responsable ou membre de l'équipe),
--                    jamais de prix de vente ni de marge ;
--   sous_traitant  : uniquement ses tâches (statut) et ses photos.
-- Les montants sensibles des chantiers passent par des vues masquées (migration 9).

-- -----------------------------------------------------------------------------
-- Fonctions d'accès (security definer : elles lisent les tables sans boucle RLS)
-- -----------------------------------------------------------------------------

create or replace function private.mon_sous_traitant_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select p.sous_traitant_id
  from public.profiles p
  where p.id = (select auth.uid()) and p.role = 'sous_traitant' and p.actif and p.archived_at is null
$$;

-- La fiche contact de l'entreprise du sous-traitant connecté (sa propre fiche, rien d'autre).
create or replace function private.mon_contact_sous_traitant()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select s.contact_id
  from public.sous_traitants s
  where s.id = private.mon_sous_traitant_id()
$$;

create or replace function private.est_mon_chantier(p_chantier uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.chantiers c
    where c.id = p_chantier
      and ((select auth.uid()) = c.responsable_id or (select auth.uid()) = any (c.equipe))
  )
$$;

create or replace function private.st_sur_chantier(p_chantier uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.taches t
    where t.chantier_id = p_chantier
      and t.archived_at is null
      and t.assigne_sous_traitant_id = private.mon_sous_traitant_id()
  )
$$;

-- Lecture d'un chantier (sans préjuger des montants, gérés par les vues).
create or replace function private.peut_voir_chantier(p_chantier uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case private.mon_role()
    when 'direction' then true
    when 'developpement' then true
    when 'execution' then private.est_mon_chantier(p_chantier)
    when 'sous_traitant' then private.st_sur_chantier(p_chantier)
    else false
  end
$$;

-- Travail de terrain sur un chantier : photos, notes, problèmes, journal.
create or replace function private.peut_travailler_chantier(p_chantier uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case private.mon_role()
    when 'direction' then true
    when 'execution' then private.est_mon_chantier(p_chantier)
    else false
  end
$$;

create or replace function private.est_ma_tache_st(p_tache uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.taches t
    where t.id = p_tache
      and t.assigne_sous_traitant_id is not null
      and t.assigne_sous_traitant_id = private.mon_sous_traitant_id()
  )
$$;

-- « Ses » opérations : celles dont on est responsable ou qu'on a créées.
create or replace function private.est_mon_operation(p_operation uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.operations o
    where o.id = p_operation
      and ((select auth.uid()) = o.responsable_id or (select auth.uid()) = o.created_by)
  )
$$;

create or replace function private.est_client_de_mes_chantiers(p_contact uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.chantiers c
    where c.client_id = p_contact
      and ((select auth.uid()) = c.responsable_id or (select auth.uid()) = any (c.equipe))
  )
$$;

create or replace function private.peut_voir_visite(p_visite uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.visites_techniques v
    where v.id = p_visite
      and (private.a_role('direction', 'developpement')
           or (v.chantier_id is not null and private.peut_travailler_chantier(v.chantier_id)))
  )
$$;

-- -----------------------------------------------------------------------------
-- Gardes de modification (ce que la RLS ne peut pas exprimer colonne par colonne)
-- -----------------------------------------------------------------------------

-- Exécution et sous-traitants ne changent que le statut et l'avancement d'une tâche.
create or replace function private.proteger_tache()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_libres text[] := array['statut', 'avancement', 'updated_at'];
begin
  if (select auth.uid()) is not null and not private.est_direction() then
    if (to_jsonb(new) - v_libres) is distinct from (to_jsonb(old) - v_libres) then
      raise exception 'Vous pouvez seulement changer le statut et l''avancement de cette tâche.'
        using errcode = '42501';
    end if;
  end if;
  if new.statut = 'Terminée' and old.statut is distinct from 'Terminée' then
    new.avancement := 100;
  end if;
  return new;
end;
$$;

create trigger proteger_tache
before update on public.taches
for each row execute function private.proteger_tache();

-- Les décisions d'achat appartiennent à la direction (CLAUDE.md §3).
create or replace function private.proteger_operation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_engagements text[] := array['Offre faite', 'Offre acceptée', 'Compromis', 'Acheté'];
begin
  if (select auth.uid()) is not null and not private.est_direction() then
    if new.statut is distinct from old.statut and new.statut = any (v_engagements) then
      raise exception 'Seule la direction peut passer une opération au statut « % ».', new.statut
        using errcode = '42501';
    end if;
    if new.decision is distinct from old.decision then
      raise exception 'Seule la direction peut enregistrer la décision d''achat.' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

create trigger proteger_operation
before update on public.operations
for each row execute function private.proteger_operation();

create or replace function private.proteger_operation_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is not null and not private.est_direction()
     and (new.statut = any (array['Offre faite', 'Offre acceptée', 'Compromis', 'Acheté', 'En travaux', 'En vente', 'Vendu'])
          or new.decision is not null) then
    raise exception 'Une nouvelle opération démarre au stade d''étude ; la décision d''achat revient à la direction.'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger proteger_operation_insert
before insert on public.operations
for each row execute function private.proteger_operation_insert();

-- -----------------------------------------------------------------------------
-- Privilèges : rien pour les visiteurs non connectés
-- -----------------------------------------------------------------------------

revoke all on all tables in schema public from anon;
revoke all on all sequences in schema public from anon;
revoke all on all functions in schema public from anon;
alter default privileges for role postgres in schema public revoke all on tables from anon;
alter default privileges for role postgres in schema public revoke all on sequences from anon;
alter default privileges for role postgres in schema public revoke all on functions from anon;

-- Suppression logique uniquement (archived_at) : pas de DELETE depuis l'application.
revoke delete on all tables in schema public from authenticated;
alter default privileges for role postgres in schema public revoke delete on tables from authenticated;

-- -----------------------------------------------------------------------------
-- Règles RLS, table par table
-- -----------------------------------------------------------------------------

-- Référentiel ------------------------------------------------------------------
create policy "Membres actifs : lecture des profils" on public.profiles
  for select to authenticated using ((select private.mon_role()) is not null);
create policy "Chacun son profil, la direction tous" on public.profiles
  for update to authenticated
  using (id = (select auth.uid()) or (select private.est_direction()))
  with check (id = (select auth.uid()) or (select private.est_direction()));

create policy "Membres actifs : lecture des paramètres" on public.parametres
  for select to authenticated using ((select private.mon_role()) is not null);
create policy "Direction : création des paramètres" on public.parametres
  for insert to authenticated with check ((select private.est_direction()));
create policy "Direction : modification des paramètres" on public.parametres
  for update to authenticated
  using ((select private.est_direction())) with check ((select private.est_direction()));

create policy "Membres actifs : lecture des villes" on public.villes
  for select to authenticated using ((select private.mon_role()) is not null);
create policy "Direction : création des villes" on public.villes
  for insert to authenticated with check ((select private.est_direction()));
create policy "Direction : modification des villes" on public.villes
  for update to authenticated
  using ((select private.est_direction())) with check ((select private.est_direction()));

create policy "Direction : tout le journal ; les autres : leurs actions" on public.journal_activite
  for select to authenticated
  using ((select private.est_direction()) or auteur = (select auth.uid()));

-- Contacts et CRM ----------------------------------------------------------------
create policy "Lecture des contacts selon le rôle" on public.contacts
  for select to authenticated
  using (
    (select private.a_role('direction', 'developpement'))
    or ((select private.a_role('execution'))
        and (type in ('sous_traitant', 'fournisseur') or private.est_client_de_mes_chantiers(id)))
    or id = (select private.mon_contact_sous_traitant())
  );
create policy "Création de contacts" on public.contacts
  for insert to authenticated
  with check (
    (select private.a_role('direction', 'developpement'))
    or ((select private.a_role('execution')) and type = 'fournisseur')
  );
create policy "Modification de contacts" on public.contacts
  for update to authenticated
  using ((select private.a_role('direction', 'developpement')))
  with check ((select private.a_role('direction', 'developpement')));

create policy "Direction et développement : lecture" on public.agences
  for select to authenticated using ((select private.a_role('direction', 'developpement')));
create policy "Direction et développement : création" on public.agences
  for insert to authenticated with check ((select private.a_role('direction', 'developpement')));
create policy "Direction et développement : modification" on public.agences
  for update to authenticated
  using ((select private.a_role('direction', 'developpement')))
  with check ((select private.a_role('direction', 'developpement')));

create policy "Direction et développement : lecture" on public.interactions
  for select to authenticated using ((select private.a_role('direction', 'developpement')));
create policy "Direction et développement : création" on public.interactions
  for insert to authenticated with check ((select private.a_role('direction', 'developpement')));
create policy "Direction et développement : modification" on public.interactions
  for update to authenticated
  using ((select private.a_role('direction', 'developpement')))
  with check ((select private.a_role('direction', 'developpement')));

-- Immobilier et rénovation : direction et développement -------------------------
do $$
declare
  t text;
begin
  foreach t in array array['operations', 'lots_revente', 'verifications', 'scenarios',
                           'leads_renovation', 'devis', 'lignes_devis', 'bibliotheque_prix', 'relances']
  loop
    execute format(
      'create policy "Direction et développement : lecture" on public.%I
         for select to authenticated using ((select private.a_role(''direction'', ''developpement'')))', t);
    execute format(
      'create policy "Direction et développement : création" on public.%I
         for insert to authenticated with check ((select private.a_role(''direction'', ''developpement'')))', t);
    execute format(
      'create policy "Direction et développement : modification" on public.%I
         for update to authenticated
         using ((select private.a_role(''direction'', ''developpement'')))
         with check ((select private.a_role(''direction'', ''developpement'')))', t);
  end loop;
end;
$$;

create policy "Lecture des modèles" on public.modeles_messages
  for select to authenticated using ((select private.a_role('direction', 'developpement')));
create policy "Direction : création des modèles" on public.modeles_messages
  for insert to authenticated with check ((select private.est_direction()));
create policy "Direction : modification des modèles" on public.modeles_messages
  for update to authenticated
  using ((select private.est_direction())) with check ((select private.est_direction()));

-- Visites techniques : sur un lead (direction, développement) ou sur un chantier (+ exécution du chantier)
create policy "Lecture des visites" on public.visites_techniques
  for select to authenticated
  using (
    (select private.a_role('direction', 'developpement'))
    or (chantier_id is not null and private.peut_travailler_chantier(chantier_id))
  );
create policy "Création des visites" on public.visites_techniques
  for insert to authenticated
  with check (
    (select private.a_role('direction', 'developpement'))
    or (chantier_id is not null and private.peut_travailler_chantier(chantier_id))
  );
create policy "Modification des visites" on public.visites_techniques
  for update to authenticated
  using (
    (select private.a_role('direction', 'developpement'))
    or (chantier_id is not null and private.peut_travailler_chantier(chantier_id))
  )
  with check (
    (select private.a_role('direction', 'developpement'))
    or (chantier_id is not null and private.peut_travailler_chantier(chantier_id))
  );

create policy "Lecture des points de visite" on public.lignes_visite
  for select to authenticated using (private.peut_voir_visite(visite_id));
create policy "Création des points de visite" on public.lignes_visite
  for insert to authenticated with check (private.peut_voir_visite(visite_id));
create policy "Modification des points de visite" on public.lignes_visite
  for update to authenticated
  using (private.peut_voir_visite(visite_id)) with check (private.peut_voir_visite(visite_id));

-- Sous-traitants -----------------------------------------------------------------
create policy "Lecture des sous-traitants" on public.sous_traitants
  for select to authenticated
  using (
    (select private.a_role('direction', 'developpement', 'execution'))
    or id = (select private.mon_sous_traitant_id())
  );
create policy "Direction : création des sous-traitants" on public.sous_traitants
  for insert to authenticated with check ((select private.est_direction()));
create policy "Direction : modification des sous-traitants" on public.sous_traitants
  for update to authenticated
  using ((select private.est_direction())) with check ((select private.est_direction()));

-- Chantiers et lots : la table brute (avec les montants) est réservée à la direction ;
-- les autres rôles lisent chantiers_vue et lots_vue, qui masquent les montants.
create policy "Direction : lecture des chantiers" on public.chantiers
  for select to authenticated using ((select private.est_direction()));
create policy "Direction : création des chantiers" on public.chantiers
  for insert to authenticated with check ((select private.est_direction()));
create policy "Direction : modification des chantiers" on public.chantiers
  for update to authenticated
  using ((select private.est_direction())) with check ((select private.est_direction()));

create policy "Direction : lecture des lots" on public.lots
  for select to authenticated using ((select private.est_direction()));
create policy "Direction : création des lots" on public.lots
  for insert to authenticated with check ((select private.est_direction()));
create policy "Direction : modification des lots" on public.lots
  for update to authenticated
  using ((select private.est_direction())) with check ((select private.est_direction()));

-- Tâches
create policy "Lecture des tâches" on public.taches
  for select to authenticated
  using (
    (select private.a_role('direction', 'developpement'))
    or ((select private.a_role('execution')) and private.est_mon_chantier(chantier_id))
    or (assigne_sous_traitant_id is not null and assigne_sous_traitant_id = (select private.mon_sous_traitant_id()))
  );
create policy "Direction : création des tâches" on public.taches
  for insert to authenticated with check ((select private.est_direction()));
create policy "Mise à jour des tâches (statut pour le terrain)" on public.taches
  for update to authenticated
  using (
    (select private.est_direction())
    or ((select private.a_role('execution')) and private.est_mon_chantier(chantier_id))
    or (assigne_sous_traitant_id is not null and assigne_sous_traitant_id = (select private.mon_sous_traitant_id()))
  )
  with check (
    (select private.est_direction())
    or ((select private.a_role('execution')) and private.est_mon_chantier(chantier_id))
    or (assigne_sous_traitant_id is not null and assigne_sous_traitant_id = (select private.mon_sous_traitant_id()))
  );

-- Problèmes et journal de chantier
create policy "Lecture des problèmes" on public.problemes
  for select to authenticated using (private.peut_voir_chantier(chantier_id));
create policy "Signalement des problèmes" on public.problemes
  for insert to authenticated with check (private.peut_travailler_chantier(chantier_id));
create policy "Suivi des problèmes" on public.problemes
  for update to authenticated
  using (private.peut_travailler_chantier(chantier_id))
  with check (private.peut_travailler_chantier(chantier_id));

create policy "Lecture du journal de chantier" on public.journal_chantier
  for select to authenticated
  using ((select private.a_role('direction', 'developpement', 'execution')) and private.peut_voir_chantier(chantier_id));
create policy "Écriture du journal de chantier" on public.journal_chantier
  for insert to authenticated with check (private.peut_travailler_chantier(chantier_id));
create policy "Correction de ses entrées de journal" on public.journal_chantier
  for update to authenticated
  using ((select private.est_direction()) or (auteur_id = (select auth.uid()) and private.peut_travailler_chantier(chantier_id)))
  with check ((select private.est_direction()) or (auteur_id = (select auth.uid()) and private.peut_travailler_chantier(chantier_id)));

-- Médias (photos, plans, documents) ---------------------------------------------
create policy "Lecture des médias" on public.medias
  for select to authenticated
  using (
    (select private.a_role('direction', 'developpement'))
    or ((select private.a_role('execution')) and chantier_id is not null and private.est_mon_chantier(chantier_id))
    or ((select private.a_role('sous_traitant'))
        and (auteur_id = (select auth.uid()) or (objet_type = 'tache' and private.est_ma_tache_st(objet_id))))
  );
create policy "Ajout de médias" on public.medias
  for insert to authenticated
  with check (
    auteur_id = (select auth.uid())
    and (
      (select private.est_direction())
      or ((select private.a_role('developpement')) and objet_type in ('operation', 'visite'))
      or ((select private.a_role('execution')) and chantier_id is not null and private.est_mon_chantier(chantier_id))
      or ((select private.a_role('sous_traitant')) and objet_type = 'tache' and private.est_ma_tache_st(objet_id))
    )
  );
create policy "Légende et étiquettes de ses médias" on public.medias
  for update to authenticated
  using ((select private.est_direction()) or auteur_id = (select auth.uid()))
  with check ((select private.est_direction()) or auteur_id = (select auth.uid()));

-- Dépenses (décision D-014) -------------------------------------------------------
create policy "Lecture des dépenses selon le périmètre" on public.depenses
  for select to authenticated
  using (
    (select private.est_direction())
    or proposee_par = (select auth.uid())
    or ((select private.a_role('execution')) and chantier_id is not null and private.est_mon_chantier(chantier_id))
    or ((select private.a_role('developpement')) and operation_id is not null)
  );
create policy "Proposition de dépenses dans son périmètre" on public.depenses
  for insert to authenticated
  with check (
    (select private.est_direction())
    or (
      proposee_par = (select auth.uid())
      and (
        ((select private.a_role('execution')) and chantier_id is not null and private.est_mon_chantier(chantier_id))
        or ((select private.a_role('developpement')) and operation_id is not null and private.est_mon_operation(operation_id))
      )
    )
  );
create policy "Validation (direction) ou correction de sa proposition" on public.depenses
  for update to authenticated
  using (
    (select private.est_direction())
    or (proposee_par = (select auth.uid()) and validation_statut in ('Non requise', 'En attente'))
  )
  with check (
    (select private.est_direction())
    or (
      proposee_par = (select auth.uid())
      and (
        ((select private.a_role('execution')) and chantier_id is not null and private.est_mon_chantier(chantier_id))
        or ((select private.a_role('developpement')) and operation_id is not null and private.est_mon_operation(operation_id))
      )
    )
  );

-- Factures et encaissements : direction uniquement (ce sont des prix de vente)
create policy "Direction : lecture" on public.factures
  for select to authenticated using ((select private.est_direction()));
create policy "Direction : création" on public.factures
  for insert to authenticated with check ((select private.est_direction()));
create policy "Direction : modification" on public.factures
  for update to authenticated
  using ((select private.est_direction())) with check ((select private.est_direction()));

create policy "Direction : lecture" on public.encaissements
  for select to authenticated using ((select private.est_direction()));
create policy "Direction : création" on public.encaissements
  for insert to authenticated with check ((select private.est_direction()));
create policy "Direction : modification" on public.encaissements
  for update to authenticated
  using ((select private.est_direction())) with check ((select private.est_direction()));

-- Pilotage -------------------------------------------------------------------------
create policy "Son compte rendu ; la direction voit toute l'équipe" on public.comptes_rendus
  for select to authenticated
  using (profil_id = (select auth.uid()) or (select private.est_direction()));
create policy "Rédaction de son compte rendu" on public.comptes_rendus
  for insert to authenticated
  with check (profil_id = (select auth.uid())
              and (select private.a_role('direction', 'developpement', 'execution')));
create policy "Correction de son compte rendu" on public.comptes_rendus
  for update to authenticated
  using (profil_id = (select auth.uid())) with check (profil_id = (select auth.uid()));

create policy "Lecture des objectifs" on public.objectifs
  for select to authenticated
  using (
    (select private.est_direction())
    or ((select private.mon_role()) is not null and (profil_id is null or profil_id = (select auth.uid())))
  );
create policy "Direction : création des objectifs" on public.objectifs
  for insert to authenticated with check ((select private.est_direction()));
create policy "Direction : modification des objectifs" on public.objectifs
  for update to authenticated
  using ((select private.est_direction())) with check ((select private.est_direction()));
