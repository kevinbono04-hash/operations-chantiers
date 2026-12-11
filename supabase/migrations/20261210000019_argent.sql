-- =============================================================================
-- Phase 7b : l'argent du groupe (docs/phase7.md, D-076 à D-079)
--   - comptes bancaires et soldes datés, par société (jamais compensés entre sociétés) ;
--   - registre des financements (apports, comptes courants, prêts, investisseurs) ;
--   - mouvements prévus (entrées et sorties saisies à la main) ;
--   - opérations : réel saisi (achat, notaire, revente) et résultat figé à la clôture.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Règles (CLAUDE.md §5 : jamais codées en dur)
-- -----------------------------------------------------------------------------
insert into public.parametres (cle, valeur, unite, description, categorie, ordre) values
  ('tresorerie_actualiser_jours', 7, 'jours', 'Un solde bancaire plus ancien est signalé « à actualiser ».', 'Finances', 300),
  ('tresorerie_horizon_jours', 30, 'jours', 'Horizon de la projection de trésorerie (entrées et sorties prévues).', 'Finances', 310),
  ('tresorerie_seuil_bas', 10000, '€', 'Solde prévu sous lequel une société est signalée en rouge.', 'Finances', 320);

-- -----------------------------------------------------------------------------
-- Comptes bancaires et soldes
-- -----------------------------------------------------------------------------
create table public.comptes_bancaires (
  id uuid primary key default gen_random_uuid(),
  societe_id uuid not null references public.societes (id),
  nom text not null check (char_length(nom) between 1 and 80),
  banque text check (char_length(banque) <= 80),
  -- Les 4 derniers caractères de l'IBAN seulement, pour reconnaître le compte.
  fin_iban text check (fin_iban ~ '^[0-9A-Z]{1,4}$'),
  ordre integer not null default 0
);
select private.standardiser('public.comptes_bancaires');
create index comptes_bancaires_societe_idx on public.comptes_bancaires (societe_id);
comment on table public.comptes_bancaires is 'Comptes bancaires des sociétés du groupe (aucun identifiant bancaire complet).';

create table public.soldes_bancaires (
  id uuid primary key default gen_random_uuid(),
  compte_id uuid not null references public.comptes_bancaires (id) on delete cascade,
  date_solde date not null default current_date,
  montant numeric(14, 2) not null check (abs(montant) < 1e12),
  note text check (char_length(note) <= 300)
);
select private.standardiser('public.soldes_bancaires');
create index soldes_bancaires_compte_idx on public.soldes_bancaires (compte_id, date_solde desc);

-- Dernier solde connu de chaque compte.
create view public.comptes_vue with (security_invoker = true) as
select
  c.id, c.societe_id, c.nom, c.banque, c.fin_iban, c.ordre, c.archived_at,
  s.montant as solde, s.date_solde
from public.comptes_bancaires c
left join lateral (
  select x.montant, x.date_solde
  from public.soldes_bancaires x
  where x.compte_id = c.id and x.archived_at is null
  order by x.date_solde desc, x.created_at desc
  limit 1
) s on true;

-- -----------------------------------------------------------------------------
-- Registre des financements
-- -----------------------------------------------------------------------------
create table public.financements (
  id uuid primary key default gen_random_uuid(),
  societe_id uuid references public.societes (id),
  operation_id uuid references public.operations (id) on delete cascade,
  contact_id uuid references public.contacts (id) on delete set null,
  type text not null check (type in ('Apport', 'Compte courant d''associé', 'Prêt bancaire', 'Prêt investisseur', 'Crédit vendeur', 'Autre')),
  libelle text not null check (char_length(libelle) between 1 and 140),
  montant numeric(14, 2) not null check (montant >= 0 and montant < 1e11),
  taux_annuel_pct numeric(6, 3) check (taux_annuel_pct >= 0 and taux_annuel_pct <= 100),
  date_debut date,
  echeance date,
  ordre_remboursement smallint check (ordre_remboursement between 1 and 20),
  statut text not null default 'À vérifier' check (statut in ('À vérifier', 'Connu', 'Signé')),
  rembourse_le date,
  notes text check (char_length(notes) <= 2000),
  check (echeance is null or date_debut is null or echeance >= date_debut)
);
select private.standardiser('public.financements');
create index financements_operation_idx on public.financements (operation_id);
create index financements_societe_idx on public.financements (societe_id);
comment on table public.financements is 'Qui finance quoi : apports, comptes courants, prêts et investisseurs, par société et par opération.';

-- -----------------------------------------------------------------------------
-- Mouvements prévus (saisis à la main : TVA, salaires, honoraires…)
-- -----------------------------------------------------------------------------
create table public.mouvements_prevus (
  id uuid primary key default gen_random_uuid(),
  societe_id uuid not null references public.societes (id),
  sens text not null check (sens in ('Entrée', 'Sortie')),
  libelle text not null check (char_length(libelle) between 1 and 140),
  montant numeric(14, 2) not null check (montant > 0 and montant < 1e11),
  date_prevue date not null,
  operation_id uuid references public.operations (id) on delete set null,
  chantier_id uuid references public.chantiers (id) on delete set null,
  realise boolean not null default false
);
select private.standardiser('public.mouvements_prevus');
create index mouvements_prevus_date_idx on public.mouvements_prevus (societe_id, date_prevue) where not realise;

-- La société d'un financement ou d'un mouvement suit son opération, sinon son chantier.
create or replace function private.completer_societe_argent()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.societe_id is null and new.operation_id is not null then
    select o.societe_id into new.societe_id from public.operations o where o.id = new.operation_id;
  end if;
  -- Seuls les mouvements ont un chantier : champ lu dynamiquement pour les deux tables.
  if new.societe_id is null and tg_table_name = 'mouvements_prevus' then
    select c.societe_id into new.societe_id from public.chantiers c where c.id = (to_jsonb(new) ->> 'chantier_id')::uuid;
  end if;
  return new;
end;
$$;
create trigger completer_societe before insert on public.financements
  for each row execute function private.completer_societe_argent();
create trigger completer_societe before insert on public.mouvements_prevus
  for each row execute function private.completer_societe_argent();

-- -----------------------------------------------------------------------------
-- Droits : la trésorerie est réservée à la direction ; le développement voit et
-- prépare le financement des opérations qu'il suit (onglet « Financement »).
-- -----------------------------------------------------------------------------
do $$
declare
  t text;
begin
  foreach t in array array['comptes_bancaires', 'soldes_bancaires', 'mouvements_prevus'] loop
    execute format('create policy "Direction : lecture" on public.%I for select to authenticated using ((select private.est_direction()))', t);
    execute format('create policy "Direction : création" on public.%I for insert to authenticated with check ((select private.est_direction()))', t);
    execute format(
      'create policy "Direction : modification" on public.%I for update to authenticated
         using ((select private.est_direction())) with check ((select private.est_direction()))', t);
  end loop;
end;
$$;

create policy "Direction, et développement sur les opérations : lecture" on public.financements
  for select to authenticated
  using ((select private.est_direction()) or (operation_id is not null and (select private.a_role('developpement'))));
create policy "Direction, et développement sur les opérations : création" on public.financements
  for insert to authenticated
  with check ((select private.est_direction()) or (operation_id is not null and (select private.a_role('developpement'))));
create policy "Direction, et développement sur les opérations : modification" on public.financements
  for update to authenticated
  using ((select private.est_direction()) or (operation_id is not null and (select private.a_role('developpement'))))
  with check ((select private.est_direction()) or (operation_id is not null and (select private.a_role('developpement'))));

revoke all on public.comptes_vue from anon;
revoke insert, update, delete, truncate on public.comptes_vue from authenticated;
grant select on public.comptes_vue to authenticated;
grant all on public.comptes_vue to service_role;

-- -----------------------------------------------------------------------------
-- Prévu, réel et écart (D-078) : ce qui ne se calcule pas se saisit sur la fiche.
-- Le travaux réels viennent des dépenses du chantier, les autres frais des dépenses
-- de l'opération, le coût du financement du registre. Le résultat est figé au
-- passage en « Vendu » (cloture_*) par l'application.
-- -----------------------------------------------------------------------------
alter table public.operations
  add column prix_achat_reel numeric(14, 2) check (prix_achat_reel >= 0),
  add column frais_notaire_reels numeric(14, 2) check (frais_notaire_reels >= 0),
  add column revente_reelle numeric(14, 2) check (revente_reelle >= 0),
  add column frais_vente_reels numeric(14, 2) check (frais_vente_reels >= 0),
  add column cloture_benefice numeric(14, 2),
  add column cloture_marge_pct numeric(8, 2),
  add column cloture_le date;

-- operations_vue commence par « o.* » : on la recrée (même définition qu'en 7a) pour
-- qu'elle voie les nouvelles colonnes, avec la vue des alertes qui en dépend.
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
