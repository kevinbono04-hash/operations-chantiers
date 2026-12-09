-- =============================================================================
-- 3. Immobilier : opérations, lots de revente, vérifications, scénarios
-- =============================================================================

create table public.operations (
  id uuid primary key default gen_random_uuid(),
  ref text unique,
  titre text,
  ville text,
  secteur text,
  adresse text,
  type text check (type in ('Appartement', 'Maison', 'Villa', 'Immeuble', 'Local', 'Terrain', 'Division')),
  source text,
  contact_source_id uuid references public.contacts (id) on delete set null,
  lien_annonce text,
  -- Chiffres (en euros). Les travaux sont saisis TTC (décision D-011).
  prix_demande numeric(12, 2) check (prix_demande >= 0),
  offre_cible numeric(12, 2) check (offre_cible >= 0),
  surface_m2 numeric(8, 2) check (surface_m2 > 0),
  frais_notaire numeric(12, 2) check (frais_notaire >= 0),
  travaux numeric(12, 2) check (travaux >= 0),
  financement numeric(12, 2) check (financement >= 0),
  portage numeric(12, 2) check (portage >= 0),
  revente_fai numeric(12, 2) check (revente_fai >= 0),
  frais_vente numeric(12, 2) check (frais_vente >= 0),
  duree_mois numeric(5, 1) check (duree_mois >= 0),
  apport numeric(12, 2) check (apport >= 0),
  montant_emprunte numeric(12, 2) check (montant_emprunte >= 0),
  -- Revente : un montant global, ou la somme des lots (décision D-013, choix par opération).
  mode_revente text not null default 'global' check (mode_revente in ('global', 'lots')),
  -- Lecture « avec TVA » (décision D-011).
  regime_tva text not null default 'marge' check (regime_tva in ('marge', 'prix_total')),
  documents_complets boolean not null default false,
  potentiel text check (potentiel in ('Fort', 'Moyen', 'Faible')),
  statut text not null default 'Nouveau'
    check (statut in ('Nouveau', 'À chiffrer', 'Analysé', 'Visité', 'Offre faite', 'Offre acceptée',
                      'Compromis', 'Acheté', 'En travaux', 'En vente', 'Vendu', 'Abandonné')),
  decision text,
  prochaine_action text,
  responsable_id uuid references public.profiles (id) on delete set null,
  echeance date,
  motif text,
  notes text,
  -- Dates clés (idée reprise de MaBrik, voir docs/fusion.md)
  date_offre date,
  date_compromis date,
  date_acte_achat date,
  date_mise_en_vente date,
  date_vente date,
  latitude numeric(9, 6),
  longitude numeric(9, 6)
);
select private.standardiser('public.operations', 'IM');
create index operations_statut_idx on public.operations (statut) where archived_at is null;
create index operations_responsable_idx on public.operations (responsable_id);

create table public.lots_revente (
  id uuid primary key default gen_random_uuid(),
  operation_id uuid not null references public.operations (id) on delete cascade,
  nom text not null,
  surface_m2 numeric(8, 2) check (surface_m2 > 0),
  prix_vente_fai numeric(12, 2) check (prix_vente_fai >= 0),
  frais_vente numeric(12, 2) check (frais_vente >= 0),
  statut text not null default 'À vendre'
    check (statut in ('À vendre', 'En vente', 'Sous compromis', 'Vendu')),
  acheteur_id uuid references public.contacts (id) on delete set null,
  date_vente date,
  ordre integer not null default 0
);
select private.standardiser('public.lots_revente');
create index lots_revente_operation_idx on public.lots_revente (operation_id);

create table public.verifications (
  id uuid primary key default gen_random_uuid(),
  operation_id uuid not null references public.operations (id) on delete cascade,
  categorie text not null
    check (categorie in ('Bien', 'Copropriété', 'Technique', 'Urbanisme', 'Finance', 'Commercial', 'Documents')),
  point text not null,
  ordre integer not null default 0,
  statut text not null default 'À vérifier' check (statut in ('À vérifier', 'OK', 'Problème', 'Sans objet')),
  responsable_id uuid references public.profiles (id) on delete set null,
  media_id uuid, -- clé étrangère ajoutée avec la table medias
  notes text
);
select private.standardiser('public.verifications', null, false);
create index verifications_operation_idx on public.verifications (operation_id);

create table public.scenarios (
  id uuid primary key default gen_random_uuid(),
  operation_id uuid not null references public.operations (id) on delete cascade,
  nom text not null check (nom in ('Prudent', 'Cible', 'Optimiste')),
  prix_achat numeric(12, 2) check (prix_achat >= 0),
  frais_notaire numeric(12, 2) check (frais_notaire >= 0),
  travaux numeric(12, 2) check (travaux >= 0),
  financement numeric(12, 2) check (financement >= 0),
  portage numeric(12, 2) check (portage >= 0),
  revente_fai numeric(12, 2) check (revente_fai >= 0),
  frais_vente numeric(12, 2) check (frais_vente >= 0),
  duree_mois numeric(5, 1) check (duree_mois >= 0),
  unique (operation_id, nom)
);
select private.standardiser('public.scenarios');
