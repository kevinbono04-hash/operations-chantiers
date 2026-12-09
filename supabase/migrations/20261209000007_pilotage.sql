-- =============================================================================
-- 7. Pilotage : comptes rendus, objectifs, relances, modèles de messages
-- =============================================================================

create table public.comptes_rendus (
  id uuid primary key default gen_random_uuid(),
  profil_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  date_cr date not null default current_date,
  appels integer not null default 0 check (appels >= 0),
  contacts_utiles integer not null default 0 check (contacts_utiles >= 0),
  biens_recus integer not null default 0 check (biens_recus >= 0),
  analyses integer not null default 0 check (analyses >= 0),
  visites integer not null default 0 check (visites >= 0),
  devis integer not null default 0 check (devis >= 0),
  relances integer not null default 0 check (relances >= 0),
  signatures integer not null default 0 check (signatures >= 0),
  meilleure_opportunite text,
  blocages text,
  priorites text[] not null default '{}' check (cardinality(priorites) <= 3),
  texte text,
  statut text not null default 'Brouillon' check (statut in ('Brouillon', 'Envoyé')),
  unique (profil_id, date_cr)
);
select private.standardiser('public.comptes_rendus');

create table public.objectifs (
  id uuid primary key default gen_random_uuid(),
  profil_id uuid references public.profiles (id) on delete cascade, -- vide = toute l'équipe
  date_debut date not null,
  date_fin date not null,
  indicateur text not null
    check (indicateur in ('appels', 'contacts_utiles', 'biens_recus', 'analyses', 'visites', 'devis',
                          'relances', 'signatures', 'operations_achetees', 'chiffre_affaires_ht')),
  cible numeric(12, 2) not null check (cible >= 0),
  check (date_fin >= date_debut)
);
select private.standardiser('public.objectifs');

create table public.relances (
  id uuid primary key default gen_random_uuid(),
  objet_type text not null check (objet_type in ('devis', 'agence', 'lead', 'operation', 'contact')),
  objet_id uuid not null,
  date_prevue date not null,
  modele text,
  statut text not null default 'À faire' check (statut in ('À faire', 'Faite', 'Annulée')),
  texte text,
  responsable_id uuid references public.profiles (id) on delete set null
);
select private.standardiser('public.relances');
create index relances_date_idx on public.relances (date_prevue) where statut = 'À faire';

create table public.modeles_messages (
  id uuid primary key default gen_random_uuid(),
  nom text not null,
  canal text not null check (canal in ('Email', 'SMS', 'WhatsApp')),
  texte text not null
);
select private.standardiser('public.modeles_messages');

insert into public.modeles_messages (nom, canal, texte) values
  ('Relance devis J+1', 'WhatsApp', 'Bonjour {prenom}, je reviens vers vous au sujet du devis {ref} pour {adresse}. Avez-vous pu le consulter ? Je reste disponible pour en parler.'),
  ('Relance devis J+4', 'Email', 'Bonjour {prenom}, je me permets de vous relancer concernant notre devis {ref} pour {adresse}. Souhaitez-vous que nous ajustions certains postes ?'),
  ('Relance devis J+10', 'Email', 'Bonjour {prenom}, sans nouvelles de votre part, je clôturerai prochainement le devis {ref}. N''hésitez pas à me dire si le projet est toujours d''actualité.'),
  ('Relance agence J+3', 'WhatsApp', 'Bonjour {prenom}, suite à notre échange, avez-vous de nouveaux biens à rénover sur votre secteur ? Nous achetons rapidement, sans condition de prêt.');
