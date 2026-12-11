-- Phase 7d : Équipe et Ma semaine (docs/decisions.md, D-083 à D-086).
--  1. Registre des décisions, relié à une société, une opération ou un chantier.
--  2. Les 3 priorités de la semaine et la revue hebdomadaire (points cochés semaine par semaine).
--  3. Qui fait quoi : activités × personnes (R réalise, A arbitre, C consulté).
-- L'agenda des 7 jours et la charge de travail se calculent à partir des données existantes.

-- 1. Registre des décisions -----------------------------------------------------------
create table public.decisions (
  id uuid primary key default gen_random_uuid(),
  ref text unique,
  titre text not null check (char_length(titre) between 1 and 200),
  contexte text check (char_length(contexte) <= 2000),
  societe_id uuid references public.societes (id),
  operation_id uuid references public.operations (id) on delete set null,
  chantier_id uuid references public.chantiers (id) on delete set null,
  decideur_id uuid references public.profiles (id) on delete set null,
  echeance date,
  impact text not null default 'Moyen' check (impact in ('Faible', 'Moyen', 'Fort')),
  statut text not null default 'Ouverte' check (statut in ('Ouverte', 'Décidée', 'Abandonnée')),
  decision_prise text check (char_length(decision_prise) <= 2000),
  decidee_le date,
  check (statut <> 'Décidée' or (decision_prise is not null and decidee_le is not null))
);
select private.standardiser('public.decisions', 'DC');
create index decisions_ouvertes_idx on public.decisions (echeance) where statut = 'Ouverte';
comment on table public.decisions is 'Registre des décisions entre associés : qui tranche, pour quand, avec quel impact, et ce qui a été décidé.';

-- La société suit l'opération ou le chantier (même fonction que l'argent, étendue aux décisions).
-- « security definer » : elle lit seulement la société du dossier visé, même quand la personne
-- qui écrit ne voit pas ce chantier (le développement ne voit pas tous les chantiers).
create or replace function private.completer_societe_argent()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.societe_id is null and new.operation_id is not null then
    select o.societe_id into new.societe_id from public.operations o where o.id = new.operation_id;
  end if;
  -- Seuls les mouvements et les décisions ont un chantier : champ lu dynamiquement.
  if new.societe_id is null and tg_table_name in ('mouvements_prevus', 'decisions') then
    select c.societe_id into new.societe_id from public.chantiers c where c.id = (to_jsonb(new) ->> 'chantier_id')::uuid;
  end if;
  return new;
end;
$$;
create trigger completer_societe before insert on public.decisions
  for each row execute function private.completer_societe_argent();

-- 2. Priorités et revue de la semaine -----------------------------------------------
create table public.priorites_semaine (
  id uuid primary key default gen_random_uuid(),
  semaine date not null check (extract(isodow from semaine) = 1),
  rang smallint not null check (rang between 1 and 3),
  texte text not null check (char_length(texte) between 1 and 200),
  faite boolean not null default false,
  unique (semaine, rang)
);
select private.standardiser('public.priorites_semaine');
comment on column public.priorites_semaine.semaine is 'Le lundi de la semaine.';

create table public.revue_points (
  id uuid primary key default gen_random_uuid(),
  libelle text not null check (char_length(libelle) between 1 and 140),
  ordre smallint not null default 100
);
select private.standardiser('public.revue_points');
comment on table public.revue_points is 'Points à passer en revue chaque semaine (modifiables par la direction).';

create table public.revue_coches (
  id uuid primary key default gen_random_uuid(),
  semaine date not null check (extract(isodow from semaine) = 1),
  point_id uuid not null references public.revue_points (id) on delete cascade,
  fait boolean not null default true,
  unique (semaine, point_id)
);
-- Pas d'historique dans le fil d'activité : cocher une case n'est pas une modification de dossier.
select private.standardiser('public.revue_coches', null, false);

-- 3. Qui fait quoi ------------------------------------------------------------------
create table public.activites_equipe (
  id uuid primary key default gen_random_uuid(),
  nom text not null check (char_length(nom) between 1 and 120),
  ordre smallint not null default 100
);
select private.standardiser('public.activites_equipe');

create table public.qui_fait_quoi (
  id uuid primary key default gen_random_uuid(),
  activite_id uuid not null references public.activites_equipe (id) on delete cascade,
  profil_id uuid not null references public.profiles (id) on delete cascade,
  lettre text check (lettre in ('R', 'A', 'C')),
  unique (activite_id, profil_id)
);
select private.standardiser('public.qui_fait_quoi', null, false);
comment on column public.qui_fait_quoi.lettre is 'R : réalise ; A : arbitre ; C : consulté ; vide : pas concerné.';

-- Droits ------------------------------------------------------------------------------
-- Décisions : direction et développement. Priorités et revue : la direction écrit, le
-- développement lit. Qui fait quoi : toute l'équipe lit, la direction écrit.
create policy "Direction et développement : lecture" on public.decisions
  for select to authenticated using ((select private.a_role('direction', 'developpement')));
create policy "Direction et développement : création" on public.decisions
  for insert to authenticated with check ((select private.a_role('direction', 'developpement')));
create policy "Direction et développement : modification" on public.decisions
  for update to authenticated
  using ((select private.a_role('direction', 'developpement')))
  with check ((select private.a_role('direction', 'developpement')));

do $$
declare
  t text;
begin
  foreach t in array array['priorites_semaine', 'revue_points', 'revue_coches', 'activites_equipe', 'qui_fait_quoi'] loop
    if t in ('activites_equipe', 'qui_fait_quoi') then
      execute format('create policy "Équipe : lecture" on public.%I for select to authenticated
                        using ((select private.a_role(''direction'', ''developpement'', ''execution'')))', t);
    else
      execute format('create policy "Direction et développement : lecture" on public.%I for select to authenticated
                        using ((select private.a_role(''direction'', ''developpement'')))', t);
    end if;
    execute format('create policy "Direction : création" on public.%I for insert to authenticated with check ((select private.est_direction()))', t);
    execute format(
      'create policy "Direction : modification" on public.%I for update to authenticated
         using ((select private.est_direction())) with check ((select private.est_direction()))', t);
  end loop;
end
$$;

alter table public.parametres drop constraint parametres_categorie_check;
alter table public.parametres add constraint parametres_categorie_check
  check (categorie in ('Immobilier', 'Rénovation', 'Chantiers', 'Finances', 'Sous-traitants', 'Équipe', 'Système'));
insert into public.parametres (cle, valeur, unite, description, categorie, ordre) values
  ('charge_seuil_dossiers', 15, 'dossiers', 'Nombre de dossiers ouverts à partir duquel une personne est signalée « chargée » (ou 3 retards).', 'Équipe', 400);

-- Points de revue par défaut (modifiables ensuite) ; les activités se créent dans l'écran.
insert into public.revue_points (libelle, ordre) values
  ('Soldes bancaires de chaque société actualisés', 10),
  ('Dépenses en attente validées', 20),
  ('Décisions ouvertes passées en revue', 30),
  ('Avancement et retards des chantiers vérifiés', 40),
  ('Relances et agences de la semaine faites', 50),
  ('Investisseurs et financements relancés', 60),
  ('Comptes rendus de l''équipe lus', 70);

insert into public.activites_equipe (nom, ordre) values
  ('Sourcing et agences', 10),
  ('Analyse et offres', 20),
  ('Financement et banques', 30),
  ('Relation investisseurs', 40),
  ('Devis de rénovation', 50),
  ('Suivi des chantiers', 60),
  ('Validation des dépenses', 70),
  ('Trésorerie et comptabilité', 80),
  ('Commercialisation', 90);
