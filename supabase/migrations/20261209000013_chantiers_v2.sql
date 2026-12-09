-- =============================================================================
-- 13. Chantiers v2 (phase 3) : photos, lots types, checklist, création
--     automatique du chantier à l'achat, règle d'acompte, replanification.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Colonnes complémentaires
-- -----------------------------------------------------------------------------

-- Checklist d'une tâche : [{ "texte": "…", "fait": false }, …]
alter table public.taches
  add column checklist jsonb not null default '[]'::jsonb
    check (jsonb_typeof(checklist) = 'array');

-- Pièce ou zone (idée reprise de Réa), sur les photos et les problèmes aussi.
alter table public.medias add column zone text;
alter table public.problemes add column zone text;

-- Version annotée d'une photo (l'originale est toujours conservée).
alter table public.medias add column annotation_path text;

create index medias_bucket_path_idx on public.medias (bucket_path);
create index medias_miniature_path_idx on public.medias (miniature_path) where miniature_path is not null;
create index medias_annotation_path_idx on public.medias (annotation_path) where annotation_path is not null;

-- Le terrain peut aussi cocher la checklist de ses tâches (en plus du statut
-- et de l'avancement).
create or replace function private.proteger_tache()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_libres text[] := array['statut', 'avancement', 'checklist', 'updated_at'];
begin
  if (select auth.uid()) is not null and not private.est_direction() then
    if (to_jsonb(new) - v_libres) is distinct from (to_jsonb(old) - v_libres) then
      raise exception 'Vous pouvez seulement changer le statut, l''avancement et la checklist de cette tâche.'
        using errcode = '42501';
    end if;
    -- On coche ou décoche, mais on ne réécrit pas la liste.
    if jsonb_array_length(new.checklist) <> jsonb_array_length(old.checklist)
       or exists (
         select 1
         from jsonb_array_elements(new.checklist) with ordinality n(e, i)
         join jsonb_array_elements(old.checklist) with ordinality o(e, i) using (i)
         where (n.e - 'fait') is distinct from (o.e - 'fait')
       ) then
      raise exception 'Seule la direction modifie le contenu de la checklist.' using errcode = '42501';
    end if;
  end if;
  if new.statut = 'Terminée' and old.statut is distinct from 'Terminée' then
    new.avancement := 100;
  end if;
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- 2. Lots types : la liste proposée à chaque nouveau chantier (Paramètres)
-- -----------------------------------------------------------------------------

create table public.lots_types (
  id uuid primary key default gen_random_uuid(),
  nom text not null,
  ordre integer not null default 0
);
select private.standardiser('public.lots_types');
create unique index lots_types_nom_actif_idx on public.lots_types (lower(nom)) where archived_at is null;

insert into public.lots_types (nom, ordre) values
  ('Démolition', 10), ('Gros œuvre', 20), ('Plomberie', 30), ('Électricité', 40),
  ('Plâtrerie', 50), ('Menuiserie', 60), ('Carrelage', 70), ('Peinture', 80),
  ('Cuisine', 90), ('Salle de bain', 100), ('Extérieurs', 110), ('Nettoyage', 120);

create policy "Lecture des lots types" on public.lots_types
  for select to authenticated using ((select private.a_role('direction', 'execution')));
create policy "Direction : création des lots types" on public.lots_types
  for insert to authenticated with check ((select private.est_direction()));
create policy "Direction : modification des lots types" on public.lots_types
  for update to authenticated
  using ((select private.est_direction())) with check ((select private.est_direction()));

grant select, insert, update on public.lots_types to authenticated;
grant all on public.lots_types to service_role;

comment on table public.lots_types is 'Lots créés d''office sur chaque nouveau chantier (modifiables dans Paramètres).';

-- -----------------------------------------------------------------------------
-- 3. Création d'un chantier, avec ses lots types
-- -----------------------------------------------------------------------------

-- Ajoute les lots types à un chantier qui n'en a encore aucun.
create or replace function private.ajouter_lots_types(p_chantier uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.lots (chantier_id, nom, ordre)
  select p_chantier, lt.nom, lt.ordre
  from public.lots_types lt
  where lt.archived_at is null
    and not exists (select 1 from public.lots l where l.chantier_id = p_chantier)
  order by lt.ordre;
$$;

-- Nouveau chantier saisi à la main : lots types d'office, sauf si demandé.
create or replace function public.creer_chantier(
  p_nom text,
  p_adresse text default null,
  p_ville text default null,
  p_budget numeric default null,
  p_date_debut date default null,
  p_date_fin_prevue date default null,
  p_responsable uuid default null,
  p_lots_types boolean default true
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_id uuid;
begin
  insert into public.chantiers (nom, adresse, ville, budget, date_debut, date_fin_prevue, responsable_id)
  values (p_nom, p_adresse, p_ville, p_budget, p_date_debut, p_date_fin_prevue, p_responsable)
  returning id into v_id;
  if p_lots_types then
    perform private.ajouter_lots_types(v_id);
  end if;
  return v_id;
end;
$$;
revoke all on function public.creer_chantier(text, text, text, numeric, date, date, uuid, boolean) from public, anon;
grant execute on function public.creer_chantier(text, text, text, numeric, date, date, uuid, boolean) to authenticated;

-- Opération passée « Acheté » : le chantier CH-xxx est créé automatiquement
-- (CLAUDE.md §6). Les travaux de l'opération sont saisis TTC (D-011) ; le budget
-- d'un chantier est HT : on le convertit avec tva_taux (décision D-046).
create or replace function private.chantier_depuis_operation(p_operation uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_chantier uuid;
  v_tva numeric;
begin
  select c.id into v_chantier
  from public.chantiers c
  where c.operation_id = p_operation and c.archived_at is null
  limit 1;
  if v_chantier is not null then
    return v_chantier;
  end if;

  select p.valeur into v_tva from public.parametres p where p.cle = 'tva_taux';

  insert into public.chantiers (nom, operation_id, adresse, ville, latitude, longitude, budget)
  select coalesce(nullif(trim(o.titre), ''), 'Opération ' || o.ref),
         o.id, o.adresse, o.ville, o.latitude, o.longitude,
         round(o.travaux / (1 + coalesce(v_tva, 0) / 100), 2)
  from public.operations o
  where o.id = p_operation
  returning id into v_chantier;

  perform private.ajouter_lots_types(v_chantier);
  return v_chantier;
end;
$$;

create or replace function private.creer_chantier_achat()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.statut = 'Acheté' and old.statut is distinct from 'Acheté' then
    perform private.chantier_depuis_operation(new.id);
  end if;
  return null;
end;
$$;

create trigger creer_chantier_achat
after update of statut on public.operations
for each row execute function private.creer_chantier_achat();

-- -----------------------------------------------------------------------------
-- 4. Démarrage d'un chantier : règle d'acompte (CLAUDE.md §5)
-- -----------------------------------------------------------------------------

-- Part du devis HT déjà encaissée, en %. Chaque encaissement (TTC) est ramené
-- en HT avec le rapport HT/TTC de sa facture, ce qui reste juste quel que soit
-- le taux de TVA (10 % en rénovation, 20 % ailleurs).
create or replace function private.acompte_encaisse_pct(p_chantier uuid)
returns numeric
language sql
stable
security definer
set search_path = ''
as $$
  select round(
    100 * coalesce(sum(e.montant * f.montant_ht / nullif(f.montant_ttc, 0)), 0) / nullif(c.devis_ht, 0),
    1)
  from public.chantiers c
  left join public.factures f
    on f.chantier_id = c.id and f.archived_at is null and f.statut <> 'Annulée'
  left join public.encaissements e
    on e.facture_id = f.id and e.archived_at is null
  where c.id = p_chantier
  group by c.devis_ht
$$;

create or replace function private.verifier_demarrage()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_min numeric;
  v_pct numeric;
begin
  if new.statut = 'En cours'
     and old.statut in ('À préparer', 'Planifié')
     and coalesce(new.devis_ht, 0) > 0
     and not new.demarrage_force then
    select p.valeur into v_min from public.parametres p where p.cle = 'acompte_min';
    v_pct := coalesce(private.acompte_encaisse_pct(new.id), 0);
    if v_min is not null and v_pct < v_min then
      raise exception 'Acompte insuffisant : % %% encaissé sur % %% demandé. La direction peut forcer le démarrage.',
        replace(trim_scale(v_pct)::text, '.', ','), replace(trim_scale(v_min)::text, '.', ',')
        using errcode = 'P0001', hint = 'acompte_insuffisant';
    end if;
  end if;
  return new;
end;
$$;

create trigger verifier_demarrage
before update of statut on public.chantiers
for each row execute function private.verifier_demarrage();

-- -----------------------------------------------------------------------------
-- 5. Replanification (Gantt) : toutes les dates d'un coup, ou aucune
-- -----------------------------------------------------------------------------

-- p_changements : [{ "id": "…", "debut": "2026-12-14", "fin": "2026-12-18" }, …]
-- Le décalage en cascade est calculé par l'application (src/lib/planning.ts) ;
-- ici on applique le tout dans une seule transaction, sous la RLS de l'appelant.
create or replace function public.replanifier_taches(p_changements jsonb)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_n integer;
begin
  if jsonb_typeof(p_changements) <> 'array' then
    raise exception 'Format attendu : une liste de tâches.' using errcode = '22023';
  end if;

  update public.taches t
  set debut = (c ->> 'debut')::date,
      fin = (c ->> 'fin')::date
  from jsonb_array_elements(p_changements) c
  where t.id = (c ->> 'id')::uuid;

  get diagnostics v_n = row_count;
  if v_n <> jsonb_array_length(p_changements) then
    raise exception 'Certaines tâches n''ont pas pu être replanifiées.' using errcode = '42501';
  end if;
  return v_n;
end;
$$;
revoke all on function public.replanifier_taches(jsonb) from public, anon;
grant execute on function public.replanifier_taches(jsonb) to authenticated;

-- -----------------------------------------------------------------------------
-- 6. Médias : rattachement cohérent et chemins verrouillés
-- -----------------------------------------------------------------------------

-- Un média de chantier est rangé sous « chantiers/<id du chantier>/ ». La lecture
-- d'un fichier dépend de la ligne medias qui le cite : sans ce verrou, on pourrait
-- citer la photo d'un autre chantier pour l'ouvrir.
create or replace function private.proteger_media()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_prefixe text;
  v_chemin text;
begin
  -- Le chantier se déduit de l'objet : jamais de saisie libre.
  new.chantier_id := case new.objet_type
    when 'chantier' then new.objet_id
    when 'tache' then (select t.chantier_id from public.taches t where t.id = new.objet_id)
    when 'probleme' then (select p.chantier_id from public.problemes p where p.id = new.objet_id)
    when 'journal' then (select j.chantier_id from public.journal_chantier j where j.id = new.objet_id)
    else new.chantier_id
  end;

  if tg_op = 'UPDATE' and (select auth.uid()) is not null and not private.est_direction() then
    if (new.objet_type, new.objet_id, new.chantier_id, new.auteur_id, new.bucket_path, new.miniature_path)
       is distinct from (old.objet_type, old.objet_id, old.chantier_id, old.auteur_id, old.bucket_path, old.miniature_path) then
      raise exception 'Seuls la légende, l''étiquette, la zone et l''annotation d''une photo se modifient.'
        using errcode = '42501';
    end if;
  end if;

  v_prefixe := case when new.chantier_id is not null then 'chantiers/' || new.chantier_id || '/' end;
  foreach v_chemin in array array[new.bucket_path, new.miniature_path, new.annotation_path] loop
    continue when v_chemin is null;
    if v_prefixe is not null and not starts_with(v_chemin, v_prefixe) then
      raise exception 'Fichier rangé hors du dossier de son chantier.' using errcode = '42501';
    end if;
    if v_prefixe is null and starts_with(v_chemin, 'chantiers/') then
      raise exception 'Fichier de chantier rattaché à un autre objet.' using errcode = '42501';
    end if;
  end loop;
  return new;
end;
$$;

create trigger proteger_media
before insert or update on public.medias
for each row execute function private.proteger_media();

-- -----------------------------------------------------------------------------
-- 7. Stockage des photos (bucket privé) et ses règles d'accès
-- -----------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', false, 10485760, array['image/jpeg', 'image/webp', 'image/png'])
on conflict (id) do nothing;

-- « chantiers/<uuid>/… » → uuid ; tout autre chemin → null.
create or replace function private.chantier_du_chemin(p_chemin text)
returns uuid
language plpgsql
immutable
set search_path = ''
as $$
begin
  if split_part(p_chemin, '/', 1) <> 'chantiers' then
    return null;
  end if;
  return split_part(p_chemin, '/', 2)::uuid;
exception
  when invalid_text_representation then
    return null;
end;
$$;

-- Lecture : seulement les fichiers cités par un média que l'on a le droit de
-- voir (la RLS de medias s'applique dans la sous-requête).
create policy "Photos : lecture selon le média" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'photos'
    and exists (
      select 1 from public.medias m
      where m.archived_at is null
        and (m.bucket_path = objects.name or m.miniature_path = objects.name or m.annotation_path = objects.name)
    )
  );

-- Envoi : dans le dossier d'un chantier sur lequel on travaille.
create policy "Photos : envoi sur ses chantiers" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'photos'
    and (
      (select private.est_direction())
      or private.peut_travailler_chantier(private.chantier_du_chemin(name))
      or ((select private.a_role('sous_traitant')) and private.st_sur_chantier(private.chantier_du_chemin(name)))
    )
  );
-- Pas de modification ni de suppression de fichier : une photo envoyée reste
-- (on archive la ligne medias). L'annotation est un nouveau fichier.
