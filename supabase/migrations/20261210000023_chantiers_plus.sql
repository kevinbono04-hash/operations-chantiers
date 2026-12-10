-- Phase 7f : Chantiers (docs/decisions.md, D-091 à D-095).
--  1. Provision pour imprévus : un pourcentage des coûts, pour le prix conseillé des devis et le reste du budget.
--  2. Échéancier de facturation type : il prépare les factures (en brouillon) d'un chantier signé.
--  3. Rendez-vous à heure fixe (réunions, visites, appels) pour l'agenda à la semaine et au mois.

-- 1. Provision pour imprévus ------------------------------------------------------------
insert into public.parametres (cle, valeur, unite, description, categorie, ordre) values
  ('provision_imprevus_pct', 5, '%',
   'Provision pour imprévus, en % des coûts : ajoutée au coût du devis pour le prix conseillé, et réservée sur le budget du chantier.',
   'Chantiers', 150);

-- 2. Échéancier de facturation type -----------------------------------------------------
create table public.echeancier_type (
  id uuid primary key default gen_random_uuid(),
  ordre integer not null default 0,
  libelle text not null check (char_length(libelle) between 1 and 80),
  moment text not null check (moment in ('Signature', 'Démarrage', 'Mi-chantier', 'Réception')),
  type_facture text not null check (type_facture in ('Acompte', 'Situation', 'Solde')),
  pct numeric(5, 2) not null check (pct > 0 and pct <= 100)
);
select private.standardiser('public.echeancier_type');
comment on table public.echeancier_type is 'Échéancier de facturation type : les tranches (en % du devis HT) proposées pour préparer les factures d''un chantier.';

insert into public.echeancier_type (ordre, libelle, moment, type_facture, pct) values
  (10, 'Acompte à la signature', 'Signature', 'Acompte', 30),
  (20, 'Démarrage des travaux', 'Démarrage', 'Situation', 20),
  (30, 'Avancement à mi-chantier', 'Mi-chantier', 'Situation', 30),
  (40, 'Réception des travaux', 'Réception', 'Solde', 20);

create policy "Direction : lecture" on public.echeancier_type
  for select to authenticated using ((select private.est_direction()));
create policy "Direction : création" on public.echeancier_type
  for insert to authenticated with check ((select private.est_direction()));
create policy "Direction : modification" on public.echeancier_type
  for update to authenticated using ((select private.est_direction())) with check ((select private.est_direction()));

-- Le nom de la tranche, sur la facture préparée (« Démarrage des travaux »).
alter table public.factures add column libelle text check (char_length(libelle) <= 80);

-- 3. Rendez-vous à heure fixe -----------------------------------------------------------
create table public.rendez_vous (
  id uuid primary key default gen_random_uuid(),
  titre text not null check (char_length(titre) between 1 and 200),
  type text not null default 'Rendez-vous' check (type in ('Réunion', 'Rendez-vous', 'Visite', 'Appel')),
  debut timestamptz not null,
  fin timestamptz,
  lieu text check (char_length(lieu) <= 200),
  operation_id uuid references public.operations (id) on delete set null,
  chantier_id uuid references public.chantiers (id) on delete set null,
  contact_id uuid references public.contacts (id) on delete set null,
  participants uuid[] not null default '{}',
  notes text check (char_length(notes) <= 2000),
  check (fin is null or fin > debut)
);
select private.standardiser('public.rendez_vous');
create index rendez_vous_debut_idx on public.rendez_vous (debut) where archived_at is null;
comment on table public.rendez_vous is 'Rendez-vous à heure fixe : réunions, visites, rendez-vous et appels, affichés dans l''agenda.';

-- Direction et développement voient tout ; l'exécution voit ceux où elle est invitée ou qu'elle a créés.
create policy "Agenda : lecture" on public.rendez_vous
  for select to authenticated using (
    (select private.a_role('direction', 'developpement'))
    or ((select private.a_role('execution')) and ((select auth.uid()) = any (participants) or created_by = (select auth.uid())))
  );
create policy "Agenda : création" on public.rendez_vous
  for insert to authenticated with check (
    (select private.a_role('direction', 'developpement'))
    or ((select private.a_role('execution')) and created_by = (select auth.uid()))
  );
create policy "Agenda : modification" on public.rendez_vous
  for update to authenticated
  using ((select private.a_role('direction', 'developpement')) or ((select private.a_role('execution')) and created_by = (select auth.uid())))
  with check ((select private.a_role('direction', 'developpement')) or ((select private.a_role('execution')) and created_by = (select auth.uid())));
