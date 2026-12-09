-- =============================================================================
-- 5. Rénovation : leads, visites techniques, devis, bibliothèque de prix
-- =============================================================================

create table public.leads_renovation (
  id uuid primary key default gen_random_uuid(),
  ref text unique,
  date_lead date not null default current_date,
  segment text check (segment in ('Particulier', 'Marchand de biens', 'Investisseur', 'Syndic', 'Professionnel')),
  ville text,
  adresse text,
  client_id uuid references public.contacts (id) on delete set null,
  besoin text,
  budget_estime numeric(12, 2) check (budget_estime >= 0),
  date_visite_prevue timestamptz,
  visite_faite_le timestamptz, -- départ du compte à rebours reno_delai_devis_h
  materiaux numeric(12, 2) check (materiaux >= 0),
  main_oeuvre numeric(12, 2) check (main_oeuvre >= 0),
  sous_traitance numeric(12, 2) check (sous_traitance >= 0),
  autres_couts numeric(12, 2) check (autres_couts >= 0),
  devis_ht numeric(12, 2) check (devis_ht >= 0),
  probabilite smallint check (probabilite between 0 and 100),
  etape text not null default 'Nouveau'
    check (etape in ('Nouveau', 'Qualifié', 'Visite planifiée', 'Visite faite', 'Devis en cours',
                     'Devis envoyé', 'Négociation', 'Signé', 'Perdu')),
  prochaine_action text,
  responsable_id uuid references public.profiles (id) on delete set null,
  echeance date,
  motif_perte text
);
select private.standardiser('public.leads_renovation', 'RV');
create index leads_etape_idx on public.leads_renovation (etape) where archived_at is null;

alter table public.chantiers
  add constraint chantiers_lead_fk
  foreign key (lead_id) references public.leads_renovation (id) on delete set null;

create table public.visites_techniques (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid references public.leads_renovation (id) on delete cascade,
  chantier_id uuid references public.chantiers (id) on delete cascade,
  date_visite timestamptz not null default now(),
  realisee_par uuid references public.profiles (id) on delete set null,
  conclusion text check (conclusion in ('Devis', 'Étude complémentaire', 'Refus')),
  check (num_nonnulls(lead_id, chantier_id) = 1)
);
select private.standardiser('public.visites_techniques');

create table public.lignes_visite (
  id uuid primary key default gen_random_uuid(),
  visite_id uuid not null references public.visites_techniques (id) on delete cascade,
  ordre integer not null default 0,
  rubrique text not null,
  point text not null,
  reponse text,
  risque text check (risque in ('Faible', 'Moyen', 'Élevé')),
  action text,
  responsable_id uuid references public.profiles (id) on delete set null
);
select private.standardiser('public.lignes_visite', null, false);
create index lignes_visite_visite_idx on public.lignes_visite (visite_id);

create table public.devis (
  id uuid primary key default gen_random_uuid(),
  ref text unique,
  lead_id uuid references public.leads_renovation (id) on delete set null,
  chantier_id uuid references public.chantiers (id) on delete set null,
  version integer not null default 1 check (version >= 1),
  date_devis date not null default current_date,
  objet text,
  statut text not null default 'Brouillon' check (statut in ('Brouillon', 'Envoyé', 'Accepté', 'Refusé')),
  tva_taux numeric(5, 2) not null default 10 check (tva_taux >= 0),
  conditions_paiement text,
  acompte_pct numeric(5, 2) check (acompte_pct between 0 and 100),
  check (num_nonnulls(lead_id, chantier_id) >= 1)
);
select private.standardiser('public.devis', 'DV');

create table public.lignes_devis (
  id uuid primary key default gen_random_uuid(),
  devis_id uuid not null references public.devis (id) on delete cascade,
  ordre integer not null default 0,
  lot text,
  designation text not null,
  quantite numeric(12, 3) not null default 1 check (quantite >= 0),
  unite text not null default 'u',
  prix_unitaire_ht numeric(12, 2) not null default 0 check (prix_unitaire_ht >= 0),
  cout_unitaire numeric(12, 2) check (cout_unitaire >= 0), -- coût interne
  total_ht numeric(14, 2) generated always as (round(quantite * prix_unitaire_ht, 2)) stored
);
select private.standardiser('public.lignes_devis', null, false);
create index lignes_devis_devis_idx on public.lignes_devis (devis_id);

create table public.bibliotheque_prix (
  id uuid primary key default gen_random_uuid(),
  lot text not null,
  designation text not null,
  unite text not null default 'u',
  cout_unitaire numeric(12, 2) check (cout_unitaire >= 0),
  prix_vente_ht numeric(12, 2) check (prix_vente_ht >= 0)
);
select private.standardiser('public.bibliotheque_prix', null, false);
