-- Phase 7c : Partenaires (docs/decisions.md, D-080 à D-082).
--  1. Les investisseurs deviennent un type de contact à part entière.
--  2. Engagements des investisseurs : Intention → Accord verbal → Contrat signé.
--  3. Conformité des sous-traitants : Kbis, RC Pro, décennale et URSSAF, avec dates d'expiration,
--     et une alerte par document qui arrive à échéance.

-- 1. Type de contact « investisseur » -----------------------------------------------
alter table public.contacts drop constraint contacts_type_check;
alter table public.contacts add constraint contacts_type_check
  check (type in ('agence', 'apporteur', 'vendeur', 'client', 'notaire', 'sous_traitant',
                  'fournisseur', 'banque', 'investisseur', 'autre'));

-- 2. Engagements des investisseurs ----------------------------------------------------
create table public.engagements_investisseurs (
  id uuid primary key default gen_random_uuid(),
  contact_id uuid not null references public.contacts (id) on delete cascade,
  societe_id uuid references public.societes (id),
  operation_id uuid references public.operations (id) on delete set null,
  montant numeric(14, 2) not null check (montant > 0 and montant < 1e11),
  taux_annuel_pct numeric(6, 3) check (taux_annuel_pct >= 0 and taux_annuel_pct <= 100),
  niveau text not null default 'Intention' check (niveau in ('Intention', 'Accord verbal', 'Contrat signé')),
  prochaine_etape text check (char_length(prochaine_etape) <= 140),
  prochaine_date date,
  -- Financement créé au passage en « Contrat signé » sur une opération (lien réciproque).
  financement_id uuid references public.financements (id) on delete set null,
  notes text check (char_length(notes) <= 2000)
);
select private.standardiser('public.engagements_investisseurs');
create index engagements_contact_idx on public.engagements_investisseurs (contact_id);
create index engagements_operation_idx on public.engagements_investisseurs (operation_id);
comment on table public.engagements_investisseurs is
  'Montants évoqués ou signés par les investisseurs, par société ou par opération, avec la prochaine étape.';

-- La société suit l'opération quand l'engagement en vise une (même règle que les financements).
create trigger completer_societe before insert on public.engagements_investisseurs
  for each row execute function private.completer_societe_argent();

create policy "Direction et développement : lecture" on public.engagements_investisseurs
  for select to authenticated using ((select private.a_role('direction', 'developpement')));
create policy "Direction et développement : création" on public.engagements_investisseurs
  for insert to authenticated with check ((select private.a_role('direction', 'developpement')));
create policy "Direction et développement : modification" on public.engagements_investisseurs
  for update to authenticated
  using ((select private.a_role('direction', 'developpement')))
  with check ((select private.a_role('direction', 'developpement')));

-- 3. Conformité des sous-traitants ---------------------------------------------------
-- La décennale garde ses colonnes historiques (assurance_decennale, assurance_expire_le).
alter table public.sous_traitants
  add column kbis_expire_le date,
  add column rc_pro_expire_le date,
  add column urssaf_expire_le date;
comment on column public.sous_traitants.kbis_expire_le is 'Fin de validité de l''extrait Kbis (3 mois après son édition).';
comment on column public.sous_traitants.urssaf_expire_le is 'Fin de validité de l''attestation de vigilance URSSAF (6 mois).';

update public.parametres
set description = 'Alerte quand un document d''un sous-traitant (Kbis, RC Pro, décennale, URSSAF) expire dans ce délai.'
where cle = 'assurance_alerte_jours';

-- Une alerte par document (Kbis, RC Pro, URSSAF) ajoutée à la vue des alertes, qui
-- gardait déjà la décennale. La définition actuelle est reprise telle quelle.
do $migration$
declare
  v_alertes text := rtrim(pg_get_viewdef('public.alertes'::regclass, true), E'; \n');
begin
  execute 'create or replace view public.alertes with (security_invoker = true) as ' || v_alertes || $sql$
  union all
  select 'conformite-' || d.code || '-' || s.ref, 'assurance_alerte_jours', 'Sous-traitants',
         case when d.expire < private.aujourdhui() then 'haute' else 'moyenne' end,
         coalesce(ct.societe, s.ref) || ' : ' || d.nom || ' '
           || case when d.expire < private.aujourdhui() then d.expire_txt else 'à renouveler' end,
         case when d.expire < private.aujourdhui() then initcap(d.expire_txt) else 'Expire' end
           || ' le ' || to_char(d.expire, 'DD/MM/YYYY'),
         '/sous-traitants', s.ref, d.expire::timestamptz
  from public.sous_traitants s
  left join public.contacts ct on ct.id = s.contact_id
  cross join lateral (values
    ('kbis', 'Kbis', 'expiré', s.kbis_expire_le),
    ('rc-pro', 'RC Pro', 'expirée', s.rc_pro_expire_le),
    ('urssaf', 'attestation URSSAF', 'expirée', s.urssaf_expire_le)
  ) as d (code, nom, expire_txt, expire)
  where s.archived_at is null and s.statut <> 'À éviter' and d.expire is not null
    and d.expire <= private.aujourdhui() + private.parametre('assurance_alerte_jours')::int
    and private.a_role('direction', 'developpement', 'execution')
  $sql$;
end
$migration$;

revoke all on public.alertes from anon;
revoke insert, update, delete, truncate on public.alertes from authenticated;
grant select on public.alertes to authenticated;
