-- =============================================================================
-- 4. Sous-traitants et chantiers : chantiers, lots, tâches, problèmes, journal
-- =============================================================================

create table public.sous_traitants (
  id uuid primary key default gen_random_uuid(),
  ref text unique,
  contact_id uuid not null references public.contacts (id) on delete restrict,
  metiers text[] not null default '{}',
  zone text,
  assurance_decennale boolean not null default false,
  assurance_expire_le date,
  kbis_recu boolean not null default false,
  base_tarifaire text,
  qualite smallint check (qualite between 1 and 5),
  reactivite smallint check (reactivite between 1 and 5),
  disponibilite text check (disponibilite in ('Disponible', 'Sous 2 semaines', 'Sous 1 mois', 'Indisponible')),
  statut text not null default 'À qualifier' check (statut in ('À qualifier', 'Validé', 'À éviter')),
  notes text
);
select private.standardiser('public.sous_traitants', 'ST');

alter table public.profiles
  add constraint profiles_sous_traitant_fk
  foreign key (sous_traitant_id) references public.sous_traitants (id) on delete set null;

create table public.chantiers (
  id uuid primary key default gen_random_uuid(),
  ref text unique,
  nom text not null,
  operation_id uuid references public.operations (id) on delete set null,
  lead_id uuid, -- clé étrangère ajoutée avec la table leads_renovation
  client_id uuid references public.contacts (id) on delete set null,
  adresse text,
  ville text,
  latitude numeric(9, 6),
  longitude numeric(9, 6),
  date_debut date,
  date_fin_prevue date,
  date_fin_reelle date,
  budget numeric(12, 2) check (budget >= 0),   -- budget des coûts (HT)
  devis_ht numeric(12, 2) check (devis_ht >= 0), -- prix de vente : direction uniquement
  responsable_id uuid references public.profiles (id) on delete set null,
  equipe uuid[] not null default '{}',
  statut text not null default 'À préparer'
    check (statut in ('À préparer', 'Planifié', 'En cours', 'En pause', 'Réception', 'Réserves', 'Terminé')),
  demarrage_force boolean not null default false,
  check (date_fin_prevue is null or date_debut is null or date_fin_prevue >= date_debut)
);
select private.standardiser('public.chantiers', 'CH');
create index chantiers_statut_idx on public.chantiers (statut) where archived_at is null;
create index chantiers_responsable_idx on public.chantiers (responsable_id);
create index chantiers_equipe_idx on public.chantiers using gin (equipe);
create index chantiers_operation_idx on public.chantiers (operation_id);
comment on column public.chantiers.devis_ht is 'Prix de vente HT : masqué à l''exécution et au développement (vue chantiers_vue).';

create table public.lots (
  id uuid primary key default gen_random_uuid(),
  chantier_id uuid not null references public.chantiers (id) on delete cascade,
  nom text not null,
  ordre integer not null default 0,
  budget numeric(12, 2) check (budget >= 0)
);
select private.standardiser('public.lots', null, false);
create index lots_chantier_idx on public.lots (chantier_id);

create table public.taches (
  id uuid primary key default gen_random_uuid(),
  chantier_id uuid not null references public.chantiers (id) on delete cascade,
  lot_id uuid references public.lots (id) on delete set null,
  titre text not null,
  description text,
  zone text, -- pièce ou zone (idée reprise de Réa)
  assigne_profil_id uuid references public.profiles (id) on delete set null,
  assigne_sous_traitant_id uuid references public.sous_traitants (id) on delete set null,
  debut date,
  fin date,
  depend_de uuid references public.taches (id) on delete set null,
  statut text not null default 'À faire' check (statut in ('À faire', 'En cours', 'Bloquée', 'Terminée')),
  avancement smallint not null default 0 check (avancement between 0 and 100),
  priorite text not null default 'Normale' check (priorite in ('Basse', 'Normale', 'Haute', 'Urgente')),
  ordre integer not null default 0,
  check (fin is null or debut is null or fin >= debut),
  check (depend_de is distinct from id)
);
select private.standardiser('public.taches');
create index taches_chantier_idx on public.taches (chantier_id);
create index taches_assigne_profil_idx on public.taches (assigne_profil_id);
create index taches_assigne_st_idx on public.taches (assigne_sous_traitant_id);

create table public.problemes (
  id uuid primary key default gen_random_uuid(),
  chantier_id uuid not null references public.chantiers (id) on delete cascade,
  tache_id uuid references public.taches (id) on delete set null,
  titre text not null,
  description text,
  gravite text not null default 'Moyenne' check (gravite in ('Faible', 'Moyenne', 'Haute', 'Bloquante')),
  statut text not null default 'Ouvert' check (statut in ('Ouvert', 'En cours', 'Résolu')),
  est_reserve boolean not null default false, -- réserve émise à la réception
  resolu_le timestamptz
);
select private.standardiser('public.problemes');
create index problemes_chantier_idx on public.problemes (chantier_id);

create table public.journal_chantier (
  id uuid primary key default gen_random_uuid(),
  chantier_id uuid not null references public.chantiers (id) on delete cascade,
  date_journal date not null default current_date,
  auteur_id uuid default auth.uid() references public.profiles (id) on delete set null,
  meteo text,
  presents text,
  texte text not null
);
select private.standardiser('public.journal_chantier');
create index journal_chantier_chantier_idx on public.journal_chantier (chantier_id, date_journal desc);
