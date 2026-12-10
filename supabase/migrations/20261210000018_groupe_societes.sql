-- =============================================================================
-- 18. Groupe : les sociétés (phase 7a, décisions D-070 et D-071)
-- =============================================================================
-- Chaque opération, chantier, dépense et facture appartient à une société du groupe.
-- Les comptes de sociétés différentes ne se compensent jamais : les totaux se lisent
-- société par société, ou « toutes sociétés » sans compensation.
-- Les noms des quatre sociétés sont de la configuration (structure du groupe) ; les
-- autres informations (associés, mentions légales) se saisissent dans l'application.

create table public.societes (
  id uuid primary key default gen_random_uuid(),
  nom text not null unique,
  nom_court text,
  activite text not null default 'Marchand de biens'
    check (activite in ('Marchand de biens', 'Rénovation', 'Club', 'Holding', 'Autre')),
  couleur text not null default 'bleu'
    check (couleur in ('bleu', 'violet', 'orange', 'vert', 'rose', 'cyan', 'ambre', 'gris')),
  statut text not null default 'Existe' check (statut in ('Existe', 'À créer')),
  forme_juridique text,
  associes text,
  siret text,
  rcs text,
  capital_social numeric(12, 2) check (capital_social >= 0),
  tva_intracom text,
  adresse text,
  regime_tva text check (regime_tva in ('marge', 'prix_total', 'aucune')),
  assurance_decennale text,
  conditions_paiement text,
  notes text,
  ordre integer not null default 0
);
select private.standardiser('public.societes');
comment on table public.societes is 'Sociétés du groupe : chaque opération, chantier, dépense et facture en dépend.';

insert into public.societes (nom, nom_court, activite, couleur, statut, ordre) values
  ('AM INVEST', 'AM INVEST', 'Marchand de biens', 'bleu', 'Existe', 10),
  ('Cargnoni Immobilier', 'Cargnoni', 'Marchand de biens', 'violet', 'Existe', 20),
  ('Société de rénovation', 'Rénovation', 'Rénovation', 'orange', 'À créer', 30),
  ('Club des marchands de biens', 'Club', 'Club', 'vert', 'À créer', 40);

create policy "Membres actifs : lecture des sociétés" on public.societes
  for select to authenticated using ((select private.mon_role()) is not null);
create policy "Direction : création des sociétés" on public.societes
  for insert to authenticated with check ((select private.est_direction()));
create policy "Direction : modification des sociétés" on public.societes
  for update to authenticated
  using ((select private.est_direction())) with check ((select private.est_direction()));

-- -----------------------------------------------------------------------------
-- Rattachement des objets à une société
-- -----------------------------------------------------------------------------
alter table public.operations add column societe_id uuid references public.societes (id) on delete set null;
alter table public.chantiers add column societe_id uuid references public.societes (id) on delete set null;
alter table public.depenses add column societe_id uuid references public.societes (id) on delete set null;
alter table public.factures add column societe_id uuid references public.societes (id) on delete set null;
create index operations_societe_idx on public.operations (societe_id);
create index chantiers_societe_idx on public.chantiers (societe_id);
create index depenses_societe_idx on public.depenses (societe_id);
create index factures_societe_idx on public.factures (societe_id);

-- Première société active d'une activité (ordre d'affichage), pour les valeurs par défaut.
create or replace function private.societe_par_defaut(p_activite text)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select s.id
  from public.societes s
  where s.activite = p_activite and s.archived_at is null
  order by s.ordre, s.nom
  limit 1
$$;

-- Valeur par défaut quand la société n'est pas choisie :
--   opération → première société de marchand de biens ;
--   chantier  → société de rénovation (elle réalise les travaux, même pour une opération du groupe) ;
--   dépense   → société du chantier, sinon de l'opération ;
--   facture   → société du chantier.
create or replace function private.completer_societe()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.societe_id is null then
    if tg_table_name = 'operations' then
      new.societe_id := private.societe_par_defaut('Marchand de biens');
    elsif tg_table_name = 'chantiers' then
      new.societe_id := private.societe_par_defaut('Rénovation');
    elsif tg_table_name = 'depenses' then
      new.societe_id := coalesce(
        (select c.societe_id from public.chantiers c where c.id = new.chantier_id),
        (select o.societe_id from public.operations o where o.id = new.operation_id)
      );
    elsif tg_table_name = 'factures' then
      new.societe_id := (select c.societe_id from public.chantiers c where c.id = new.chantier_id);
    end if;
  end if;
  return new;
end;
$$;

create trigger completer_societe before insert on public.operations
  for each row execute function private.completer_societe();
create trigger completer_societe before insert on public.chantiers
  for each row execute function private.completer_societe();
create trigger completer_societe before insert on public.depenses
  for each row execute function private.completer_societe();
create trigger completer_societe before insert on public.factures
  for each row execute function private.completer_societe();

-- Données déjà en base (mise en ligne) : même règle que pour les nouvelles lignes.
update public.operations set societe_id = private.societe_par_defaut('Marchand de biens') where societe_id is null;
update public.chantiers set societe_id = private.societe_par_defaut('Rénovation') where societe_id is null;
update public.depenses d
set societe_id = coalesce(
  (select c.societe_id from public.chantiers c where c.id = d.chantier_id),
  (select o.societe_id from public.operations o where o.id = d.operation_id)
)
where d.societe_id is null;
update public.factures f
set societe_id = (select c.societe_id from public.chantiers c where c.id = f.chantier_id)
where f.societe_id is null;

-- -----------------------------------------------------------------------------
-- Villes : n'importe quelle ville s'ajoute à la volée (D-071), par la direction
-- et le développement (création d'opération, de chantier ou de lead).
-- -----------------------------------------------------------------------------
drop policy "Direction : création des villes" on public.villes;
create policy "Direction et développement : création des villes" on public.villes
  for insert to authenticated with check ((select private.a_role('direction', 'developpement')));
insert into public.villes (nom, secteur, ordre) values ('Valbonne', 'Moyen pays', 210), ('Nice', 'Nice', 220)
on conflict (nom) do nothing;

-- -----------------------------------------------------------------------------
-- Vues : la société devient lisible dans operations_vue et chantiers_vue.
-- operations_vue commence par « o.* » : on la recrée pour y inclure la nouvelle colonne.
-- La vue `alertes` en dépend : on la recrée à l'identique (définition relue en base).
-- -----------------------------------------------------------------------------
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

-- chantiers_vue liste ses colonnes une à une : on ajoute la société à la fin.
create or replace view public.chantiers_vue
with (security_barrier = true)
as
select
  c.id, c.ref, c.nom, c.operation_id, c.lead_id, c.client_id, c.adresse, c.ville,
  c.latitude, c.longitude, c.date_debut, c.date_fin_prevue, c.date_fin_reelle,
  c.responsable_id, c.equipe, c.statut, c.demarrage_force,
  c.created_at, c.updated_at, c.created_by, c.archived_at,
  case when r.voit_couts then c.budget end as budget,
  case when r.voit_couts then coalesce(d.depense_ht, 0) end as depense_ht,
  case when r.voit_couts then coalesce(d.engage_ht, 0) end as engage_ht,
  case when r.voit_couts then c.budget - coalesce(d.depense_ht, 0) - coalesce(d.engage_ht, 0) end as reste_budget,
  case when r.voit_couts then coalesce(d.en_attente, 0) end as depenses_en_attente,
  case when r.voit_prix then c.devis_ht end as devis_ht,
  case when r.voit_prix then coalesce(f.facture_ttc, 0) end as facture_ttc,
  case when r.voit_prix then coalesce(e.encaisse, 0) end as encaisse,
  case when r.voit_prix then coalesce(f.facture_ttc, 0) - coalesce(e.encaisse, 0) end as reste_a_encaisser,
  t.avancement_reel,
  t.nb_taches,
  t.nb_taches_bloquees,
  p.nb_problemes_ouverts,
  k.avancement_prevu,
  k.ecart as ecart_avancement,
  k.jours_retard,
  c.societe_id
from public.chantiers c
cross join lateral (
  select private.est_direction() as voit_prix,
         private.a_role('direction', 'execution') as voit_couts
) r
left join lateral (
  select sum(dp.montant_ht) filter (where dp.statut = 'Payé') as depense_ht,
         sum(dp.montant_ht) filter (where dp.statut = 'Engagé') as engage_ht,
         count(*) filter (where dp.validation_statut = 'En attente') as en_attente
  from public.depenses dp
  where dp.chantier_id = c.id and dp.archived_at is null and dp.validation_statut <> 'Refusée'
) d on true
left join lateral (
  select sum(fa.montant_ttc) as facture_ttc
  from public.factures fa
  where fa.chantier_id = c.id and fa.archived_at is null and fa.statut not in ('Brouillon', 'Annulée')
) f on true
left join lateral (
  select sum(en.montant) as encaisse
  from public.encaissements en
  join public.factures fa on fa.id = en.facture_id
  where fa.chantier_id = c.id and en.archived_at is null and fa.archived_at is null
) e on true
left join lateral (
  select round(sum(ta.avancement * (coalesce(ta.fin - ta.debut, 0) + 1))::numeric
               / nullif(sum(coalesce(ta.fin - ta.debut, 0) + 1), 0), 1) as avancement_reel,
         count(*) as nb_taches,
         count(*) filter (where ta.statut = 'Bloquée') as nb_taches_bloquees
  from public.taches ta
  where ta.chantier_id = c.id and ta.archived_at is null
) t on true
left join lateral (
  select count(*) as nb_problemes_ouverts
  from public.problemes pr
  where pr.chantier_id = c.id and pr.archived_at is null and pr.statut <> 'Résolu'
) p on true
cross join lateral private.calculer_avancement(
  c.date_debut, c.date_fin_prevue, c.date_fin_reelle, t.avancement_reel, current_date
) k
where private.peut_voir_chantier(c.id);
