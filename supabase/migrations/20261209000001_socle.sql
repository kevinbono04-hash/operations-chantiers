-- =============================================================================
-- 1. Socle : outils communs, profils, paramètres, villes, journal d'activité
-- =============================================================================
-- Conventions (CLAUDE.md §4) :
--   * toutes les tables ont created_at, updated_at, created_by, archived_at ;
--   * identifiants lisibles (IM-001, RV-001, CH-001, AG-001, ST-001, DV-001, FA-001) ;
--   * RLS activée partout (les règles sont dans la migration 8) ;
--   * les fonctions internes vivent dans le schéma `private`, non exposé par l'API.

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated, service_role;

-- -----------------------------------------------------------------------------
-- Outils génériques
-- -----------------------------------------------------------------------------

create or replace function private.maj_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- Compteurs des références lisibles (IM-001…), sûrs en concurrence.
create table private.compteurs (
  prefixe text primary key,
  valeur integer not null default 0
);

create or replace function private.prochaine_ref(p_prefixe text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v integer;
begin
  insert into private.compteurs as c (prefixe, valeur)
  values (p_prefixe, 1)
  on conflict (prefixe) do update set valeur = c.valeur + 1
  returning valeur into v;
  return p_prefixe || '-' || lpad(v::text, 3, '0');
end;
$$;

create or replace function private.attribuer_ref()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.ref is null or new.ref = '' then
    new.ref := private.prochaine_ref(tg_argv[0]);
  end if;
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- Profils (un par utilisateur Supabase Auth)
-- -----------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  nom text not null default '',
  email text,
  role text not null default 'execution'
    check (role in ('direction', 'developpement', 'execution', 'sous_traitant')),
  telephone text,
  actif boolean not null default true,
  sous_traitant_id uuid, -- clé étrangère ajoutée avec la table sous_traitants
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.profiles (id) on delete set null,
  archived_at timestamptz
);

comment on table public.profiles is 'Membres de l''équipe. Le rôle détermine les droits (appliqués en RLS).';

-- Rôle de l'utilisateur connecté (null si inactif ou inconnu).
create or replace function private.mon_role()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select p.role
  from public.profiles p
  where p.id = (select auth.uid())
    and p.actif
    and p.archived_at is null
$$;

create or replace function private.a_role(variadic p_roles text[])
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(private.mon_role() = any (p_roles), false)
$$;

create or replace function private.est_direction()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.a_role('direction')
$$;

-- Création automatique du profil à la création d'un compte (invitation).
-- Le rôle ne vient JAMAIS des métadonnées modifiables par l'utilisateur :
-- seulement de app_metadata (écrit par le serveur) ; sinon « execution ».
create or replace function private.creer_profil()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role text := coalesce(new.raw_app_meta_data ->> 'role', 'execution');
begin
  if v_role not in ('direction', 'developpement', 'execution', 'sous_traitant') then
    v_role := 'execution';
  end if;
  insert into public.profiles (id, nom, email, role, telephone)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data ->> 'nom', ''), split_part(new.email, '@', 1)),
    new.email,
    v_role,
    new.raw_user_meta_data ->> 'telephone'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger creer_profil
after insert on auth.users
for each row execute function private.creer_profil();

-- Seule la direction (ou le serveur) peut changer un rôle ou désactiver un compte.
create or replace function private.proteger_profil()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is not null and not private.est_direction() then
    if new.role is distinct from old.role
       or new.actif is distinct from old.actif
       or new.sous_traitant_id is distinct from old.sous_traitant_id
       or new.archived_at is distinct from old.archived_at
       or new.email is distinct from old.email then
      raise exception 'Seule la direction peut modifier le rôle, l''état ou l''email d''un compte.'
        using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

create trigger proteger_profil
before update on public.profiles
for each row execute function private.proteger_profil();

create trigger maj_updated_at
before update on public.profiles
for each row execute function private.maj_updated_at();

alter table public.profiles enable row level security;

-- -----------------------------------------------------------------------------
-- Journal d'activité (audit « qui a modifié quoi et quand »)
-- Ne contient jamais de montant : seulement la table, la référence et un résumé.
-- -----------------------------------------------------------------------------

create table public.journal_activite (
  id bigint generated always as identity primary key,
  table_name text not null,
  record_id text,
  ref text,
  action text not null check (action in ('Création', 'Modification', 'Archivage')),
  resume text,
  auteur uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create index journal_activite_created_at_idx on public.journal_activite (created_at desc);
alter table public.journal_activite enable row level security;

create or replace function private.journaliser()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  j_new jsonb := to_jsonb(new);
  j_old jsonb;
  v_action text := 'Création';
  v_resume text;
  v_champ text;
begin
  if tg_op = 'UPDATE' then
    j_old := to_jsonb(old);
    -- Ignore les mises à jour sans changement réel.
    if (j_new - 'updated_at') = (j_old - 'updated_at') then
      return null;
    end if;
    if j_new ->> 'archived_at' is not null and j_old ->> 'archived_at' is null then
      v_action := 'Archivage';
    else
      v_action := 'Modification';
      foreach v_champ in array array['statut', 'etape', 'validation_statut'] loop
        if (j_new ? v_champ) and (j_new ->> v_champ) is distinct from (j_old ->> v_champ) then
          v_resume := case v_champ when 'etape' then 'Étape' when 'validation_statut' then 'Validation' else 'Statut' end
            || ' : ' || coalesce(j_old ->> v_champ, '—') || ' → ' || coalesce(j_new ->> v_champ, '—');
          exit;
        end if;
      end loop;
    end if;
  end if;

  -- Règles de gestion : un libellé lisible plutôt que la clé technique.
  if tg_table_name = 'parametres' then
    v_resume := split_part(j_new ->> 'description', ' :', 1);
    if tg_op = 'UPDATE' and (j_new ->> 'valeur') is distinct from (j_old ->> 'valeur') then
      v_resume := v_resume || ' : ' || coalesce(j_old ->> 'valeur', 'à définir') || ' → '
        || coalesce(j_new ->> 'valeur', 'à définir') || coalesce(' ' || (j_new ->> 'unite'), '');
    end if;
  end if;

  insert into public.journal_activite (table_name, record_id, ref, action, resume, auteur)
  values (
    tg_table_name,
    coalesce(j_new ->> 'id', j_new ->> 'cle'),
    case when tg_table_name = 'parametres' then 'Règle'
         else coalesce(j_new ->> 'ref', j_new ->> 'cle', j_new ->> 'nom') end,
    v_action,
    v_resume,
    (select auth.uid())
  );
  return null;
end;
$$;

-- Ajoute les colonnes communes, les déclencheurs (updated_at, référence, audit)
-- et active la RLS. Appelée juste après chaque create table.
create or replace function private.standardiser(
  p_table regclass,
  p_prefixe text default null,
  p_audit boolean default true
)
returns void
language plpgsql
set search_path = ''
as $$
begin
  execute format(
    'alter table %s
       add column if not exists created_at timestamptz not null default now(),
       add column if not exists updated_at timestamptz not null default now(),
       add column if not exists created_by uuid default auth.uid()
         references public.profiles (id) on delete set null,
       add column if not exists archived_at timestamptz',
    p_table
  );
  execute format(
    'create trigger maj_updated_at before update on %s
       for each row execute function private.maj_updated_at()',
    p_table
  );
  if p_prefixe is not null then
    execute format(
      'create trigger attribuer_ref before insert on %s
         for each row execute function private.attribuer_ref(%L)',
      p_table, p_prefixe
    );
  end if;
  if p_audit then
    execute format(
      'create trigger journaliser after insert or update on %s
         for each row execute function private.journaliser()',
      p_table
    );
  end if;
  execute format('alter table %s enable row level security', p_table);
end;
$$;

-- -----------------------------------------------------------------------------
-- Paramètres (règles de gestion, CLAUDE.md §5) : jamais codés en dur
-- -----------------------------------------------------------------------------

create table public.parametres (
  cle text primary key,
  valeur numeric,
  unite text,
  description text not null,
  categorie text not null
    check (categorie in ('Immobilier', 'Rénovation', 'Chantiers', 'Finances', 'Sous-traitants', 'Système')),
  ordre integer not null default 0
);

select private.standardiser('public.parametres');

insert into public.parametres (cle, valeur, unite, description, categorie, ordre) values
  ('immo_marge_min', 15, '%', 'Marge minimale d''une opération : pastille rouge et alerte en dessous.', 'Immobilier', 10),
  ('immo_benefice_min', 70000, '€', 'Bénéfice minimal d''une opération : alerte en dessous.', 'Immobilier', 20),
  ('immo_duree_max_mois', 12, 'mois', 'Durée maximale d''une opération : alerte au-dessus.', 'Immobilier', 30),
  ('immo_apport_max', null, '€', 'Apport maximal par opération : alerte au-dessus (à définir).', 'Immobilier', 40),
  ('immo_frais_notaire_pct', 3, '%', 'Hypothèse par défaut : frais de notaire en % du prix d''achat (modifiable sur chaque opération).', 'Immobilier', 50),
  ('immo_frais_vente_pct', 3, '%', 'Hypothèse par défaut : frais de vente en % de la revente FAI (modifiable sur chaque opération).', 'Immobilier', 60),
  ('immo_taux_credit_annuel', null, '%', 'Hypothèse par défaut du mini-calculateur de financement (à définir).', 'Immobilier', 70),
  ('tva_taux', 20, '%', 'Taux de TVA utilisé pour la lecture « avec TVA » des opérations.', 'Immobilier', 80),
  ('reno_marge_min', 20, '%', 'Marge minimale d''un devis : alerte en dessous, confirmation exigée avant l''envoi.', 'Rénovation', 10),
  ('reno_delai_devis_h', 72, 'h', 'Délai pour envoyer le devis après la visite : compte à rebours puis alerte.', 'Rénovation', 20),
  ('chantiers_simultanes_max', 2, 'chantiers', 'Avertissement au passage d''un chantier de plus « En cours ».', 'Chantiers', 10),
  ('acompte_min', 30, '%', 'Démarrage du chantier bloqué tant que cet acompte n''est pas encaissé (la direction peut forcer).', 'Chantiers', 20),
  ('seuil_validation_depense_ht', 1500, '€ HT', 'Au-dessus, une dépense proposée attend la validation de la direction (à 0 : toutes).', 'Finances', 10),
  ('assurance_alerte_jours', 30, 'jours', 'Alerte quand l''assurance décennale d''un sous-traitant expire dans ce délai.', 'Sous-traitants', 10),
  ('stockage_alerte_pct', 80, '%', 'Alerte quand le stockage des fichiers dépasse ce pourcentage du quota gratuit.', 'Système', 10);

-- -----------------------------------------------------------------------------
-- Villes du secteur (de Théoule à Menton, hors Nice)
-- -----------------------------------------------------------------------------

create table public.villes (
  id uuid primary key default gen_random_uuid(),
  nom text not null unique,
  secteur text not null,
  ordre integer not null default 0
);

select private.standardiser('public.villes', null, false);

insert into public.villes (nom, secteur, ordre) values
  ('Théoule-sur-Mer', 'Ouest cannois', 10),
  ('Mandelieu-la-Napoule', 'Ouest cannois', 20),
  ('Cannes', 'Ouest cannois', 30),
  ('Le Cannet', 'Ouest cannois', 40),
  ('Mougins', 'Ouest cannois', 50),
  ('Vallauris', 'Antibes et Vallauris', 60),
  ('Golfe-Juan', 'Antibes et Vallauris', 70),
  ('Antibes', 'Antibes et Vallauris', 80),
  ('Juan-les-Pins', 'Antibes et Vallauris', 90),
  ('Biot', 'Antibes et Vallauris', 100),
  ('Villeneuve-Loubet', 'Ouest niçois', 110),
  ('Cagnes-sur-Mer', 'Ouest niçois', 120),
  ('Saint-Laurent-du-Var', 'Ouest niçois', 130),
  ('Villefranche-sur-Mer', 'Riviera', 140),
  ('Beaulieu-sur-Mer', 'Riviera', 150),
  ('Èze', 'Riviera', 160),
  ('Cap-d''Ail', 'Riviera', 170),
  ('Monaco', 'Riviera', 180),
  ('Roquebrune-Cap-Martin', 'Riviera', 190),
  ('Menton', 'Riviera', 200);
