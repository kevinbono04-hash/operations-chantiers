-- =============================================================================
-- 14. Photos des opérations (annonce, visite) et photo de couverture
-- =============================================================================

-- Rangement verrouillé, pour tous les types de médias :
--   chantier (et ses tâches, problèmes, journal) → chantiers/<id du chantier>/
--   opération                                    → operations/<id de l'opération>/
--   autre objet sans chantier                    → <type>s/<id de l'objet>/
-- La lecture d'un fichier dépend de la ligne medias qui le cite : sans ce
-- verrou, on pourrait citer un fichier d'ailleurs pour l'ouvrir.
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

  v_prefixe := case
    when new.chantier_id is not null then 'chantiers/' || new.chantier_id || '/'
    when new.objet_type = 'operation' then 'operations/' || new.objet_id || '/'
    else new.objet_type || 's/' || new.objet_id || '/'
  end;
  foreach v_chemin in array array[new.bucket_path, new.miniature_path, new.annotation_path] loop
    continue when v_chemin is null;
    if not starts_with(v_chemin, v_prefixe) then
      raise exception 'Fichier rangé hors du dossier de son chantier ou de son opération.' using errcode = '42501';
    end if;
  end loop;
  return new;
end;
$$;

-- « operations/<uuid>/… » → uuid ; tout autre chemin → null.
create or replace function private.operation_du_chemin(p_chemin text)
returns uuid
language plpgsql
immutable
set search_path = ''
as $$
begin
  if split_part(p_chemin, '/', 1) <> 'operations' then
    return null;
  end if;
  return split_part(p_chemin, '/', 2)::uuid;
exception
  when invalid_text_representation then
    return null;
end;
$$;

-- Envoi des photos d'une opération : direction et développement (ceux qui
-- travaillent l'immobilier), dans le dossier d'une opération existante.
create policy "Photos : envoi sur les opérations" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'photos'
    and (select private.a_role('direction', 'developpement'))
    and exists (select 1 from public.operations o where o.id = private.operation_du_chemin(name))
  );

-- Les photos d'une opération sont partagées par l'équipe immobilier : chacun
-- peut les légender, les retirer (archivage) ou choisir la couverture.
create policy "Photos des opérations : équipe immobilier" on public.medias
  for update to authenticated
  using (objet_type = 'operation' and (select private.a_role('direction', 'developpement')))
  with check (objet_type = 'operation' and (select private.a_role('direction', 'developpement')));

-- Photo de couverture : l'étiquette « couverture » passe sur la photo choisie,
-- et seulement sur elle, en une seule instruction (sous la RLS de l'appelant).
create or replace function public.choisir_couverture(p_media uuid)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_n integer;
begin
  update public.medias m
  set tags = case
    when m.id = p_media then array_append(array_remove(m.tags, 'couverture'), 'couverture')
    else array_remove(m.tags, 'couverture')
  end
  from public.medias choisie
  where choisie.id = p_media
    and choisie.objet_type = 'operation'
    and choisie.archived_at is null
    and m.objet_type = choisie.objet_type
    and m.objet_id = choisie.objet_id;
  get diagnostics v_n = row_count;
  if v_n = 0 then
    raise exception 'Photo introuvable.' using errcode = '42501';
  end if;
  return v_n;
end;
$$;
revoke all on function public.choisir_couverture(uuid) from public, anon;
grant execute on function public.choisir_couverture(uuid) to authenticated;

create index medias_operation_idx on public.medias (objet_id, created_at) where objet_type = 'operation' and archived_at is null;

-- Une photo par opération pour les listes (kanban, tableau) : la couverture,
-- sinon la plus ancienne. security_invoker : la RLS de medias s'applique.
create view public.couvertures_operations
with (security_invoker = true)
as
select distinct on (m.objet_id)
  m.objet_id as operation_id,
  m.id as media_id,
  m.bucket_path,
  m.miniature_path
from public.medias m
where m.objet_type = 'operation'
  and m.archived_at is null
order by m.objet_id, ('couverture' = any (m.tags)) desc, m.created_at, m.id;

revoke all on public.couvertures_operations from anon;
revoke insert, update, delete, truncate on public.couvertures_operations from authenticated;
grant select on public.couvertures_operations to authenticated;
