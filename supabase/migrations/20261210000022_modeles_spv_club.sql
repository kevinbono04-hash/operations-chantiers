-- Phase 7e : modèles d'opération, SPV investisseurs et accompagnement Club
-- (docs/decisions.md, D-087 à D-090).
--  1. Chaque opération suit un modèle : Achat-revente, SPV investisseurs ou Accompagnement Club.
--  2. SPV : les apports de chaque investisseur et la règle de partage (rendement prioritaire,
--     partage du surplus). La répartition des gains est calculée dans l'application.
--  3. Club : le membre accompagné, la formule d'honoraires et les étapes avec leurs livrables.

-- 1. Modèle et règles SPV sur l'opération --------------------------------------------
alter table public.operations
  add column modele text not null default 'Achat-revente'
    check (modele in ('Achat-revente', 'SPV investisseurs', 'Accompagnement Club')),
  add column spv_rendement_prioritaire_pct numeric(6, 3)
    check (spv_rendement_prioritaire_pct >= 0 and spv_rendement_prioritaire_pct <= 100),
  add column spv_part_surplus_investisseurs_pct numeric(6, 3)
    check (spv_part_surplus_investisseurs_pct >= 0 and spv_part_surplus_investisseurs_pct <= 100);
comment on column public.operations.spv_rendement_prioritaire_pct is
  'SPV : rendement annuel servi aux investisseurs avant tout partage (au prorata du temps).';
comment on column public.operations.spv_part_surplus_investisseurs_pct is
  'SPV : part du surplus (après rendement prioritaire) qui revient aux investisseurs ; le reste revient à l''opérateur.';

insert into public.parametres (cle, valeur, unite, description, categorie, ordre) values
  ('spv_rendement_prioritaire_pct', 8, '%', 'SPV : rendement prioritaire annuel proposé par défaut aux investisseurs.', 'Immobilier', 200),
  ('spv_part_surplus_investisseurs_pct', 50, '%', 'SPV : part du surplus revenant aux investisseurs, proposée par défaut.', 'Immobilier', 210);

-- 2. Apports des investisseurs d'un SPV ----------------------------------------------
create table public.spv_apports (
  id uuid primary key default gen_random_uuid(),
  operation_id uuid not null references public.operations (id) on delete cascade,
  -- Vide : l'apport de l'opérateur (la société du groupe).
  contact_id uuid references public.contacts (id) on delete restrict,
  montant numeric(14, 2) not null check (montant > 0 and montant < 1e11),
  verse_le date,
  notes text check (char_length(notes) <= 2000)
);
select private.standardiser('public.spv_apports');
create index spv_apports_operation_idx on public.spv_apports (operation_id);

-- 3. Accompagnement Club ------------------------------------------------------------
create table public.accompagnements_club (
  id uuid primary key default gen_random_uuid(),
  operation_id uuid not null unique references public.operations (id) on delete cascade,
  membre_id uuid references public.contacts (id) on delete set null,
  formule text not null default 'Honoraires fixes'
    check (formule in ('Honoraires fixes', 'Pourcentage de la marge', 'Participation au capital')),
  honoraires numeric(14, 2) check (honoraires >= 0 and honoraires < 1e11),
  pourcentage numeric(6, 3) check (pourcentage >= 0 and pourcentage <= 100),
  notes text check (char_length(notes) <= 2000)
);
select private.standardiser('public.accompagnements_club');

create table public.etapes_club (
  id uuid primary key default gen_random_uuid(),
  operation_id uuid not null references public.operations (id) on delete cascade,
  ordre smallint not null default 100,
  nom text not null check (char_length(nom) between 1 and 140),
  livrable text check (char_length(livrable) <= 200),
  statut text not null default 'À faire' check (statut in ('À faire', 'En cours', 'Faite')),
  date_prevue date,
  faite_le date
);
select private.standardiser('public.etapes_club');
create index etapes_club_operation_idx on public.etapes_club (operation_id, ordre);

-- Une opération créée (ou passée) en « Accompagnement Club » reçoit sa fiche et ses
-- 7 étapes types, une seule fois ; une opération SPV reçoit les règles par défaut.
create or replace function private.preparer_modele_operation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.modele = 'SPV investisseurs' then
    new.spv_rendement_prioritaire_pct := coalesce(new.spv_rendement_prioritaire_pct, private.parametre('spv_rendement_prioritaire_pct'));
    new.spv_part_surplus_investisseurs_pct := coalesce(new.spv_part_surplus_investisseurs_pct, private.parametre('spv_part_surplus_investisseurs_pct'));
  end if;
  return new;
end;
$$;
create trigger preparer_modele before insert or update of modele on public.operations
  for each row execute function private.preparer_modele_operation();

create or replace function private.creer_accompagnement_club()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.modele = 'Accompagnement Club'
     and not exists (select 1 from public.accompagnements_club a where a.operation_id = new.id) then
    insert into public.accompagnements_club (operation_id, created_by) values (new.id, new.created_by);
    insert into public.etapes_club (operation_id, ordre, nom, livrable, created_by)
    select new.id, e.ordre, e.nom, e.livrable, new.created_by
    from (values
      (10, 'Projet et budget du membre', 'Fiche projet : objectifs, budget, apport, délais'),
      (20, 'Recherche et sélection du bien', 'Sélection commentée de biens'),
      (30, 'Analyse et offre', 'Analyse chiffrée et lettre d''offre'),
      (40, 'Financement', 'Dossier bancaire'),
      (50, 'Compromis et acte', 'Liste des vérifications avant signature'),
      (60, 'Travaux', 'Devis comparés et planning'),
      (70, 'Revente ou location', 'Stratégie de sortie et prix conseillé')
    ) as e (ordre, nom, livrable);
  end if;
  return new;
end;
$$;
create trigger creer_accompagnement_club after insert or update of modele on public.operations
  for each row execute function private.creer_accompagnement_club();

-- Droits : comme les financements des opérations (direction, et développement).
do $$
declare
  t text;
begin
  foreach t in array array['spv_apports', 'accompagnements_club', 'etapes_club'] loop
    execute format('create policy "Direction et développement : lecture" on public.%I for select to authenticated
                      using ((select private.a_role(''direction'', ''developpement'')))', t);
    execute format('create policy "Direction et développement : création" on public.%I for insert to authenticated
                      with check ((select private.a_role(''direction'', ''developpement'')))', t);
    execute format('create policy "Direction et développement : modification" on public.%I for update to authenticated
                      using ((select private.a_role(''direction'', ''developpement'')))
                      with check ((select private.a_role(''direction'', ''developpement'')))', t);
  end loop;
end
$$;

-- operations_vue commence par « o.* » : on la recrée (même définition) pour qu'elle voie
-- les nouvelles colonnes, avec la vue des alertes qui en dépend.
do $migration$
declare
  v_alertes text := pg_get_viewdef('public.alertes'::regclass, true);
begin
  drop view public.alertes;
  drop view public.operations_vue;

  create view public.operations_vue
  with (security_invoker = true)
  as
  select
    o.*,
    r.prix_achat_retenu,
    r.frais_notaire_retenus,
    r.financement_retenu,
    r.revente_fai_retenue,
    r.frais_vente_retenus,
    coalesce(l.nb_lots, 0) as nb_lots,
    coalesce(l.nb_lots_vendus, 0) as nb_lots_vendus,
    k.prix_achat,
    k.prix_m2,
    k.cout_total,
    k.revente_nette,
    k.benefice,
    k.marge_pct,
    k.tva_due,
    k.benefice_avec_tva,
    k.marge_avec_tva_pct,
    k.capital_necessaire,
    private.parametre('tva_taux') as tva_taux_pct,
    coalesce(v.nb_verifications, 0) as nb_verifications,
    coalesce(v.nb_verifications_faites, 0) as nb_verifications_faites,
    coalesce(v.nb_verifications_probleme, 0) as nb_verifications_probleme
  from public.operations o
  left join lateral (
    select sum(lr.prix_vente_fai) as revente_fai,
           sum(coalesce(lr.frais_vente, round(lr.prix_vente_fai * o.frais_vente_pct / 100, 2), 0)) as frais_vente,
           count(*) as nb_lots,
           count(*) filter (where lr.statut = 'Vendu') as nb_lots_vendus
    from public.lots_revente lr
    where lr.operation_id = o.id and lr.archived_at is null
  ) l on true
  left join lateral (
    select count(*) as nb_verifications,
           count(*) filter (where vf.statut in ('OK', 'Sans objet')) as nb_verifications_faites,
           count(*) filter (where vf.statut = 'Problème') as nb_verifications_probleme
    from public.verifications vf
    where vf.operation_id = o.id and vf.archived_at is null
  ) v on true
  cross join lateral (
    select
      coalesce(o.offre_cible, o.prix_demande) as prix_achat_retenu,
      coalesce(o.frais_notaire, round(coalesce(o.offre_cible, o.prix_demande) * o.frais_notaire_pct / 100, 2))
        as frais_notaire_retenus,
      case
        when o.financement_calcule
          then private.cout_financement(o.montant_emprunte, o.taux_credit_annuel, o.duree_mois, o.frais_financement)
        else o.financement
      end as financement_retenu,
      case when o.mode_revente = 'lots' then l.revente_fai else o.revente_fai end as revente_fai_retenue,
      case
        when o.mode_revente = 'lots' then l.frais_vente
        else coalesce(o.frais_vente, round(o.revente_fai * o.frais_vente_pct / 100, 2))
      end as frais_vente_retenus
  ) r
  cross join lateral private.calculer_operation(
    o.prix_demande, o.offre_cible, o.surface_m2, r.frais_notaire_retenus, o.travaux, r.financement_retenu,
    o.portage, r.revente_fai_retenue, r.frais_vente_retenus, o.apport, o.montant_emprunte, o.regime_tva,
    private.parametre('tva_taux')
  ) k;

  execute 'create view public.alertes with (security_invoker = true) as ' || v_alertes;
end;
$migration$;

revoke all on public.operations_vue, public.alertes from anon;
revoke insert, update, delete, truncate on public.operations_vue, public.alertes from authenticated;
grant select on public.operations_vue, public.alertes to authenticated;
grant all on public.operations_vue, public.alertes to service_role;
