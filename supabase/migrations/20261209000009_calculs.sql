-- =============================================================================
-- 9. Calculs (CLAUDE.md §4) et vues de lecture
-- =============================================================================
-- Les formules sont écrites une seule fois ici, en SQL, et une fois en TypeScript
-- (src/lib/calculs/) pour le calculateur en direct. Les deux sont testées sur le
-- même exemple chiffré (décision D-011).

-- -----------------------------------------------------------------------------
-- Opération : coût total, revente nette, bénéfice, marge, lecture avec TVA
-- -----------------------------------------------------------------------------
create or replace function private.calculer_operation(
  p_prix_demande numeric,
  p_offre_cible numeric,
  p_surface_m2 numeric,
  p_frais_notaire numeric,
  p_travaux numeric,
  p_financement numeric,
  p_portage numeric,
  p_revente_fai numeric,
  p_frais_vente numeric,
  p_apport numeric,
  p_montant_emprunte numeric,
  p_regime_tva text,
  p_tva_taux_pct numeric
)
returns table (
  prix_achat numeric,
  prix_m2 numeric,
  cout_total numeric,
  revente_nette numeric,
  benefice numeric,
  marge_pct numeric,
  tva_due numeric,
  benefice_avec_tva numeric,
  marge_avec_tva_pct numeric,
  capital_necessaire numeric
)
language sql
immutable
set search_path = ''
as $$
  with a as (
    select coalesce(p_offre_cible, p_prix_demande) as prix_achat,
           p_tva_taux_pct / 100 as t
  ), b as (
    select a.*,
           a.prix_achat + coalesce(p_frais_notaire, 0) + coalesce(p_travaux, 0)
             + coalesce(p_financement, 0) + coalesce(p_portage, 0) as cout_total,
           p_revente_fai - coalesce(p_frais_vente, 0) as revente_nette
    from a
  ), c as (
    select b.*,
           b.revente_nette - b.cout_total as benefice,
           case
             when b.revente_nette is null or b.prix_achat is null or b.t is null then null
             when p_regime_tva = 'prix_total'
               then b.revente_nette * b.t / (1 + b.t) - coalesce(p_travaux, 0) * b.t / (1 + b.t)
             else greatest(0, b.revente_nette - b.prix_achat) * b.t / (1 + b.t)
           end as tva_due
    from b
  )
  select
    c.prix_achat,
    p_prix_demande / nullif(p_surface_m2, 0),
    c.cout_total,
    c.revente_nette,
    c.benefice,
    c.benefice / nullif(c.cout_total, 0) * 100,
    c.tva_due,
    c.benefice - c.tva_due,
    (c.benefice - c.tva_due) / nullif(c.cout_total, 0) * 100,
    coalesce(p_apport, c.cout_total - p_montant_emprunte)
  from c
$$;

create or replace function private.parametre(p_cle text)
returns numeric
language sql
stable
security definer
set search_path = ''
as $$
  select valeur from public.parametres where cle = p_cle
$$;

-- Lecture des opérations avec leurs calculs. security_invoker : la RLS de
-- `operations` s'applique telle quelle (exécution et sous-traitants : rien).
create view public.operations_vue
with (security_invoker = true)
as
select
  o.*,
  case when o.mode_revente = 'lots' then l.revente_fai else o.revente_fai end as revente_fai_retenue,
  case when o.mode_revente = 'lots' then l.frais_vente else o.frais_vente end as frais_vente_retenus,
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
  private.parametre('tva_taux') as tva_taux_pct
from public.operations o
left join lateral (
  select sum(lr.prix_vente_fai) as revente_fai,
         sum(coalesce(lr.frais_vente, 0)) as frais_vente,
         count(*) as nb_lots,
         count(*) filter (where lr.statut = 'Vendu') as nb_lots_vendus
  from public.lots_revente lr
  where lr.operation_id = o.id and lr.archived_at is null
) l on true
cross join lateral private.calculer_operation(
  o.prix_demande, o.offre_cible, o.surface_m2, o.frais_notaire, o.travaux, o.financement, o.portage,
  case when o.mode_revente = 'lots' then l.revente_fai else o.revente_fai end,
  case when o.mode_revente = 'lots' then l.frais_vente else o.frais_vente end,
  o.apport, o.montant_emprunte, o.regime_tva, private.parametre('tva_taux')
) k;

-- -----------------------------------------------------------------------------
-- Lead de rénovation : coût direct, marge brute, marge %, marge pondérée
-- -----------------------------------------------------------------------------
create or replace function private.calculer_lead(
  p_materiaux numeric,
  p_main_oeuvre numeric,
  p_sous_traitance numeric,
  p_autres numeric,
  p_devis_ht numeric,
  p_probabilite numeric
)
returns table (cout_direct numeric, marge_brute numeric, marge_pct numeric, marge_ponderee numeric)
language sql
immutable
set search_path = ''
as $$
  with a as (
    select case
             when num_nonnulls(p_materiaux, p_main_oeuvre, p_sous_traitance, p_autres) = 0 then null
             else coalesce(p_materiaux, 0) + coalesce(p_main_oeuvre, 0)
                  + coalesce(p_sous_traitance, 0) + coalesce(p_autres, 0)
           end as cout_direct
  )
  select
    a.cout_direct,
    p_devis_ht - a.cout_direct,
    (p_devis_ht - a.cout_direct) / nullif(p_devis_ht, 0) * 100,
    (p_devis_ht - a.cout_direct) * p_probabilite / 100
  from a
$$;

create view public.leads_vue
with (security_invoker = true)
as
select
  l.*,
  k.cout_direct,
  k.marge_brute,
  k.marge_pct,
  k.marge_ponderee,
  l.visite_faite_le + make_interval(hours => coalesce(private.parametre('reno_delai_devis_h'), 72)::int)
    as devis_attendu_avant
from public.leads_renovation l
cross join lateral private.calculer_lead(
  l.materiaux, l.main_oeuvre, l.sous_traitance, l.autres_couts, l.devis_ht, l.probabilite
) k;

-- -----------------------------------------------------------------------------
-- Chantier : budget, dépensé, engagé, facturé, encaissé, avancement, retard
-- -----------------------------------------------------------------------------
create or replace function private.calculer_avancement(
  p_debut date,
  p_fin_prevue date,
  p_fin_reelle date,
  p_avancement_reel numeric,
  p_aujourdhui date
)
returns table (avancement_prevu numeric, ecart numeric, jours_retard integer)
language sql
immutable
set search_path = ''
as $$
  with a as (
    select case
             when p_debut is null or p_fin_prevue is null then null
             when p_fin_reelle is not null then 100::numeric
             else least(100, greatest(0,
                    (p_aujourdhui - p_debut + 1)::numeric / (p_fin_prevue - p_debut + 1) * 100))
           end as prevu
  )
  select
    a.prevu,
    p_avancement_reel - a.prevu,
    case
      when p_fin_prevue is null then null
      when p_fin_reelle is not null then greatest(0, p_fin_reelle - p_fin_prevue)
      else greatest(
        0,
        p_aujourdhui - p_fin_prevue,
        coalesce(ceil((a.prevu - p_avancement_reel) / 100 * (p_fin_prevue - p_debut + 1))::integer, 0)
      )
    end
  from a
$$;

-- Vue « security definer » assumée : la table brute est réservée à la direction ;
-- cette vue filtre elle-même les lignes (private.peut_voir_chantier) et masque :
--   * le prix de vente (devis HT, facturé, encaissé) à tous sauf la direction ;
--   * les coûts (budget, dépensé, engagé) au développement et aux sous-traitants.
create view public.chantiers_vue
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
  k.jours_retard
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

create view public.lots_vue
with (security_barrier = true)
as
select
  lo.id, lo.chantier_id, lo.nom, lo.ordre, lo.created_at, lo.updated_at, lo.created_by, lo.archived_at,
  case when private.a_role('direction', 'execution') then lo.budget end as budget,
  case when private.a_role('direction', 'execution') then coalesce(d.depense_ht, 0) end as depense_ht,
  t.avancement_reel
from public.lots lo
left join lateral (
  select sum(dp.montant_ht) as depense_ht
  from public.depenses dp
  where dp.lot_id = lo.id and dp.archived_at is null and dp.validation_statut <> 'Refusée'
) d on true
left join lateral (
  select round(sum(ta.avancement * (coalesce(ta.fin - ta.debut, 0) + 1))::numeric
               / nullif(sum(coalesce(ta.fin - ta.debut, 0) + 1), 0), 1) as avancement_reel
  from public.taches ta
  where ta.lot_id = lo.id and ta.archived_at is null
) t on true
where private.peut_voir_chantier(lo.chantier_id);

revoke all on public.operations_vue, public.leads_vue, public.chantiers_vue, public.lots_vue from anon;
revoke insert, update, delete, truncate on public.operations_vue, public.leads_vue, public.chantiers_vue, public.lots_vue from authenticated;
grant select on public.operations_vue, public.leads_vue, public.chantiers_vue, public.lots_vue to authenticated;

comment on view public.chantiers_vue is 'Chantiers visibles par l''utilisateur, montants masqués selon le rôle.';
comment on view public.lots_vue is 'Lots des chantiers visibles, budget masqué selon le rôle.';
