-- =============================================================================
-- 6. Finances (dépenses, factures, encaissements) et médias
-- =============================================================================

create table public.medias (
  id uuid primary key default gen_random_uuid(),
  bucket_path text not null,
  miniature_path text,
  type text not null default 'photo' check (type in ('photo', 'plan', 'pdf', 'autre')),
  objet_type text not null
    check (objet_type in ('operation', 'chantier', 'tache', 'visite', 'probleme', 'depense', 'journal')),
  objet_id uuid not null,
  chantier_id uuid references public.chantiers (id) on delete cascade, -- dénormalisé pour la RLS et la galerie
  lot_id uuid references public.lots (id) on delete set null,
  legende text,
  pris_le timestamptz not null default now(),
  auteur_id uuid default auth.uid() references public.profiles (id) on delete set null,
  latitude numeric(9, 6),
  longitude numeric(9, 6),
  etiquette text check (etiquette in ('Avant', 'Pendant', 'Après')),
  tags text[] not null default '{}'
);
select private.standardiser('public.medias');
create index medias_objet_idx on public.medias (objet_type, objet_id);
create index medias_chantier_idx on public.medias (chantier_id, pris_le desc);

alter table public.verifications
  add constraint verifications_media_fk foreign key (media_id) references public.medias (id) on delete set null;

create table public.depenses (
  id uuid primary key default gen_random_uuid(),
  chantier_id uuid references public.chantiers (id) on delete cascade,
  operation_id uuid references public.operations (id) on delete cascade,
  lot_id uuid references public.lots (id) on delete set null,
  fournisseur_id uuid references public.contacts (id) on delete set null,
  date_depense date not null default current_date,
  libelle text not null,
  montant_ht numeric(12, 2) not null check (montant_ht >= 0),
  tva numeric(12, 2) not null default 0 check (tva >= 0),
  montant_ttc numeric(12, 2) generated always as (montant_ht + tva) stored,
  statut text not null default 'Engagé' check (statut in ('Engagé', 'Payé')),
  justificatif_media_id uuid references public.medias (id) on delete set null,
  proposee_par uuid default auth.uid() references public.profiles (id) on delete set null,
  validation_requise boolean not null default false,
  validation_statut text not null default 'Non requise'
    check (validation_statut in ('Non requise', 'En attente', 'Validée', 'Refusée')),
  validee_par uuid references public.profiles (id) on delete set null,
  validee_le timestamptz,
  motif_refus text,
  check (num_nonnulls(chantier_id, operation_id) = 1)
);
select private.standardiser('public.depenses');
create index depenses_chantier_idx on public.depenses (chantier_id);
create index depenses_operation_idx on public.depenses (operation_id);
create index depenses_attente_idx on public.depenses (validation_statut) where validation_statut = 'En attente';

-- Validation des dépenses (décision D-014) : le seuil vient de `parametres`,
-- une seule validation par la direction, et personne d'autre ne peut la modifier.
create or replace function private.preparer_depense()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_seuil numeric;
  v_direction boolean := (select auth.uid()) is null or private.est_direction();
begin
  select coalesce(valeur, 0) into v_seuil
  from public.parametres where cle = 'seuil_validation_depense_ht';
  v_seuil := coalesce(v_seuil, 0);

  if tg_op = 'INSERT' then
    new.validation_requise := new.montant_ht > v_seuil;
    if not new.validation_requise then
      new.validation_statut := 'Non requise';
      new.validee_par := null;
      new.validee_le := null;
    elsif (select auth.uid()) is not null and private.est_direction() then
      -- Une dépense saisie par la direction est validée par son auteur.
      new.validation_statut := 'Validée';
      new.validee_par := (select auth.uid());
      new.validee_le := now();
    elsif (select auth.uid()) is not null or new.validation_statut not in ('Validée', 'Refusée') then
      new.validation_statut := 'En attente';
      new.validee_par := null;
      new.validee_le := null;
    end if;
    return new;
  end if;

  -- UPDATE
  if not v_direction then
    if new.validation_statut is distinct from old.validation_statut
       or new.validee_par is distinct from old.validee_par
       or new.validee_le is distinct from old.validee_le
       or new.validation_requise is distinct from old.validation_requise
       or new.proposee_par is distinct from old.proposee_par then
      raise exception 'Seule la direction peut valider ou refuser une dépense.' using errcode = '42501';
    end if;
    if old.validation_statut in ('Validée', 'Refusée') and new.montant_ht is distinct from old.montant_ht then
      raise exception 'Le montant d''une dépense déjà validée ou refusée ne peut plus être modifié.'
        using errcode = '42501';
    end if;
  end if;

  if new.montant_ht is distinct from old.montant_ht and old.validation_statut in ('Non requise', 'En attente') then
    new.validation_requise := new.montant_ht > v_seuil;
    new.validation_statut := case when new.validation_requise then 'En attente' else 'Non requise' end;
  end if;

  if new.validation_statut is distinct from old.validation_statut
     and new.validation_statut in ('Validée', 'Refusée') then
    new.validee_par := coalesce((select auth.uid()), new.validee_par);
    new.validee_le := now();
  end if;
  return new;
end;
$$;

create trigger preparer_depense
before insert or update on public.depenses
for each row execute function private.preparer_depense();

create table public.factures (
  id uuid primary key default gen_random_uuid(),
  ref text unique,
  chantier_id uuid not null references public.chantiers (id) on delete restrict,
  client_id uuid references public.contacts (id) on delete set null,
  type text not null check (type in ('Acompte', 'Situation', 'Solde')),
  montant_ht numeric(12, 2) not null check (montant_ht >= 0),
  montant_ttc numeric(12, 2) not null check (montant_ttc >= 0),
  emise_le date not null default current_date,
  echeance date,
  statut text not null default 'Brouillon'
    check (statut in ('Brouillon', 'Émise', 'Partiellement payée', 'Payée', 'Annulée'))
);
select private.standardiser('public.factures', 'FA');
create index factures_chantier_idx on public.factures (chantier_id);

create table public.encaissements (
  id uuid primary key default gen_random_uuid(),
  facture_id uuid not null references public.factures (id) on delete cascade,
  date_encaissement date not null default current_date,
  montant numeric(12, 2) not null check (montant > 0),
  moyen text not null default 'Virement' check (moyen in ('Virement', 'Chèque', 'Carte', 'Espèces', 'Autre'))
);
select private.standardiser('public.encaissements');
create index encaissements_facture_idx on public.encaissements (facture_id);
