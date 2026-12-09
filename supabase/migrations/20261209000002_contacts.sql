-- =============================================================================
-- 2. Contacts et CRM : contacts, agences, interactions
-- =============================================================================

create table public.contacts (
  id uuid primary key default gen_random_uuid(),
  type text not null default 'autre'
    check (type in ('agence', 'apporteur', 'vendeur', 'client', 'notaire', 'sous_traitant',
                    'fournisseur', 'banque', 'autre')),
  societe text,
  nom text not null,
  prenom text,
  telephone text,
  email text,
  ville text,
  notes text,
  tags text[] not null default '{}'
);
select private.standardiser('public.contacts');
create index contacts_type_idx on public.contacts (type);
comment on table public.contacts is 'Fiche unique de toute personne ou société : relie tout ce qu''elle a touché.';

create table public.agences (
  id uuid primary key default gen_random_uuid(),
  ref text unique,
  contact_id uuid not null references public.contacts (id) on delete restrict,
  reseau text,
  ville text,
  origine text,
  date_premier_appel date,
  resultat text,
  nb_biens_transmis integer not null default 0 check (nb_biens_transmis >= 0),
  dernier_contact date,
  prochaine_action text,
  prochaine_date date,
  statut text not null default 'À contacter'
    check (statut in ('À contacter', 'Contacté', 'Partenaire actif', 'Pas intéressé'))
);
select private.standardiser('public.agences', 'AG');
create index agences_contact_idx on public.agences (contact_id);

-- Objet relié polymorphe : (objet_type, objet_id). Les types possibles sont listés ici
-- et contrôlés par la fonction d'accès private.peut_voir_objet (migration 8).
create table public.interactions (
  id uuid primary key default gen_random_uuid(),
  contact_id uuid not null references public.contacts (id) on delete cascade,
  objet_type text check (objet_type in ('operation', 'lead', 'chantier', 'agence', 'devis')),
  objet_id uuid,
  type text not null check (type in ('Appel', 'Email', 'WhatsApp', 'Visite', 'Rendez-vous')),
  date_interaction timestamptz not null default now(),
  resume text,
  resultat text
);
select private.standardiser('public.interactions');
create index interactions_contact_idx on public.interactions (contact_id);
create index interactions_objet_idx on public.interactions (objet_type, objet_id);
