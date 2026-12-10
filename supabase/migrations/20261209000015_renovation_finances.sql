-- =============================================================================
-- 15. Rénovation et finances : leads, visite technique (23 points), devis et
--     avenants, chantier créé à la signature, factures et encaissements,
--     justificatifs de dépense, réserves pointées sur un plan.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Lead : budget estimé en fourchette (min – max), date de visite faite
-- -----------------------------------------------------------------------------
alter table public.leads_renovation
  add column budget_estime_max numeric check (budget_estime_max >= 0),
  add constraint leads_budget_fourchette check (
    budget_estime_max is null or budget_estime is null or budget_estime_max >= budget_estime
  );

-- -----------------------------------------------------------------------------
-- Devis : type (devis client ou avenant d'un chantier), dates d'envoi et d'accord
-- -----------------------------------------------------------------------------
alter table public.devis
  add column type text not null default 'Devis' check (type in ('Devis', 'Avenant')),
  add column envoye_le timestamptz,
  add column accepte_le timestamptz,
  add constraint devis_avenant_chantier check (type <> 'Avenant' or chantier_id is not null);

-- Totaux d'un devis (prix, coût interne, marge, TVA, acompte). security_invoker :
-- la RLS de devis s'applique (direction et développement seulement).
create view public.devis_vue
with (security_invoker = true)
as
select
  d.*,
  t.total_ht,
  t.cout_total,
  t.total_ht - t.cout_total as marge_ht,
  case when t.total_ht > 0 then round((t.total_ht - t.cout_total) / t.total_ht * 100, 2) end as marge_pct,
  round(t.total_ht * d.tva_taux / 100, 2) as tva,
  round(t.total_ht * (1 + d.tva_taux / 100), 2) as total_ttc,
  round(round(t.total_ht * (1 + d.tva_taux / 100), 2) * coalesce(d.acompte_pct, 0) / 100, 2) as acompte_ttc,
  t.nb_lignes
from public.devis d
cross join lateral (
  select
    coalesce(sum(l.total_ht), 0) as total_ht,
    coalesce(sum(round(l.quantite * coalesce(l.cout_unitaire, 0), 2)), 0) as cout_total,
    count(*)::integer as nb_lignes
  from public.lignes_devis l
  where l.devis_id = d.id and l.archived_at is null
) t;

revoke all on public.devis_vue from anon;
revoke insert, update, delete, truncate on public.devis_vue from authenticated;
grant select on public.devis_vue to authenticated;

-- Un devis envoyé ne se modifie plus : on en crée une nouvelle version.
create or replace function private.proteger_lignes_devis()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_statut text;
begin
  if (select auth.uid()) is null then
    return coalesce(new, old);
  end if;
  select d.statut into v_statut from public.devis d where d.id = coalesce(new.devis_id, old.devis_id);
  if v_statut is distinct from 'Brouillon' then
    raise exception 'Un devis envoyé ne se modifie plus : créez une nouvelle version.' using errcode = '42501';
  end if;
  if tg_op = 'UPDATE' and new.devis_id is distinct from old.devis_id then
    raise exception 'Une ligne ne change pas de devis.' using errcode = '42501';
  end if;
  return coalesce(new, old);
end;
$$;

create trigger proteger_lignes_devis
  before insert or update or delete on public.lignes_devis
  for each row execute function private.proteger_lignes_devis();

-- Cycle de vie : Brouillon → Envoyé → Accepté | Refusé (ou Brouillon → Refusé).
create or replace function private.cycle_devis()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.statut is not distinct from old.statut then
    if old.statut <> 'Brouillon' and (select auth.uid()) is not null
       and (new.tva_taux, new.acompte_pct, new.type, new.lead_id, new.version)
           is distinct from (old.tva_taux, old.acompte_pct, old.type, old.lead_id, old.version) then
      raise exception 'Un devis envoyé ne se modifie plus : créez une nouvelle version.' using errcode = '42501';
    end if;
    return new;
  end if;
  if not (
    (old.statut = 'Brouillon' and new.statut in ('Envoyé', 'Refusé'))
    or (old.statut = 'Envoyé' and new.statut in ('Accepté', 'Refusé'))
  ) then
    raise exception 'Un devis « % » ne peut pas passer à « % ».', old.statut, new.statut using errcode = '42501';
  end if;
  if new.statut = 'Envoyé' then
    if not exists (select 1 from public.lignes_devis l where l.devis_id = new.id and l.archived_at is null) then
      raise exception 'Ajoutez au moins une ligne avant d''envoyer le devis.' using errcode = '23514';
    end if;
    new.envoye_le := now();
  elsif new.statut = 'Accepté' then
    new.accepte_le := now();
  end if;
  return new;
end;
$$;

create trigger cycle_devis
  before update on public.devis
  for each row execute function private.cycle_devis();

-- -----------------------------------------------------------------------------
-- Lead signé → chantier (lots et budget repris du devis accepté)
-- -----------------------------------------------------------------------------
create or replace function private.chantier_depuis_lead(p_lead uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_chantier uuid;
  v_devis uuid;
  v_budget numeric;
  v_devis_ht numeric;
begin
  select c.id into v_chantier from public.chantiers c where c.lead_id = p_lead and c.archived_at is null limit 1;
  if v_chantier is not null then
    return v_chantier;
  end if;

  -- Le devis accepté, sinon la dernière version non refusée qui a des lignes.
  select d.id, d.cout_total, d.total_ht into v_devis, v_budget, v_devis_ht
  from public.devis_vue d
  where d.lead_id = p_lead and d.type = 'Devis' and d.archived_at is null and d.nb_lignes > 0
    and d.statut <> 'Refusé'
  order by (d.statut = 'Accepté') desc, d.version desc
  limit 1;

  insert into public.chantiers (nom, lead_id, client_id, adresse, ville, budget, devis_ht)
  select left(coalesce(nullif(trim(l.besoin), ''), 'Rénovation ' || l.ref), 120),
         l.id, l.client_id, l.adresse, l.ville,
         coalesce(v_budget, nullif(coalesce(l.materiaux, 0) + coalesce(l.main_oeuvre, 0) + coalesce(l.sous_traitance, 0) + coalesce(l.autres_couts, 0), 0)),
         coalesce(v_devis_ht, l.devis_ht)
  from public.leads_renovation l
  where l.id = p_lead
  returning id into v_chantier;

  if v_devis is not null and exists (
    select 1 from public.lignes_devis x where x.devis_id = v_devis and x.archived_at is null and nullif(trim(x.lot), '') is not null
  ) then
    insert into public.lots (chantier_id, nom, ordre, budget)
    select v_chantier, g.lot, row_number() over (order by g.premier), g.cout
    from (
      select trim(x.lot) as lot, min(x.ordre) as premier, sum(round(x.quantite * coalesce(x.cout_unitaire, 0), 2)) as cout
      from public.lignes_devis x
      where x.devis_id = v_devis and x.archived_at is null and nullif(trim(x.lot), '') is not null
      group by trim(x.lot)
    ) g;
  else
    perform private.ajouter_lots_types(v_chantier);
  end if;

  update public.devis set chantier_id = v_chantier where lead_id = p_lead and chantier_id is null;
  return v_chantier;
end;
$$;

create or replace function private.suivre_lead()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and new.etape is distinct from old.etape then
    if new.etape = 'Visite faite' and new.visite_faite_le is null then
      new.visite_faite_le := now();
    elsif new.etape = 'Signé' then
      new.probabilite := 100;
    elsif new.etape = 'Perdu' then
      new.probabilite := 0;
    end if;
  end if;
  return new;
end;
$$;

create trigger suivre_lead
  before update on public.leads_renovation
  for each row execute function private.suivre_lead();

create or replace function private.signer_lead()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.etape = 'Signé' and old.etape is distinct from 'Signé' then
    perform private.chantier_depuis_lead(new.id);
  end if;
  return null;
end;
$$;

create trigger signer_lead
  after update of etape on public.leads_renovation
  for each row execute function private.signer_lead();

-- Devis accepté : le lead est signé (les autres versions sont refusées) ;
-- un avenant accepté met à jour le budget et le devis du chantier.
create or replace function private.devis_accepte()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v record;
begin
  -- Devis envoyé : le lead suit (sans jamais le faire reculer).
  if new.statut = 'Envoyé' and old.statut = 'Brouillon' and new.type = 'Devis' and new.lead_id is not null then
    update public.leads_renovation set etape = 'Devis envoyé'
    where id = new.lead_id and etape in ('Nouveau', 'Qualifié', 'Visite planifiée', 'Visite faite', 'Devis en cours');
    return null;
  end if;
  if new.statut <> 'Accepté' or old.statut = 'Accepté' then
    return null;
  end if;
  select d.total_ht, d.cout_total into v from public.devis_vue d where d.id = new.id;
  if new.type = 'Avenant' then
    update public.chantiers
    set budget = coalesce(budget, 0) + v.cout_total,
        devis_ht = coalesce(devis_ht, 0) + v.total_ht
    where id = new.chantier_id;
  elsif new.lead_id is not null then
    update public.devis
    set statut = 'Refusé'
    where lead_id = new.lead_id and id <> new.id and type = 'Devis' and statut in ('Brouillon', 'Envoyé');
    update public.leads_renovation set etape = 'Signé' where id = new.lead_id and etape <> 'Signé';
  end if;
  return null;
end;
$$;

create trigger devis_accepte
  after update of statut on public.devis
  for each row execute function private.devis_accepte();

-- Premier devis d'un lead : le lead passe à « Devis en cours ».
create or replace function private.devis_cree()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.type = 'Devis' and new.lead_id is not null then
    update public.leads_renovation set etape = 'Devis en cours'
    where id = new.lead_id and etape in ('Nouveau', 'Qualifié', 'Visite planifiée', 'Visite faite');
  end if;
  return null;
end;
$$;

create trigger devis_cree
  after insert on public.devis
  for each row execute function private.devis_cree();

-- Nouvelle version d'un devis (copie des lignes), en brouillon.
create or replace function public.nouvelle_version_devis(p_devis uuid)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_nouveau uuid;
begin
  insert into public.devis (lead_id, chantier_id, type, version, date_devis, objet, statut, tva_taux, conditions_paiement, acompte_pct)
  select d.lead_id, d.chantier_id, d.type,
         (select max(x.version) + 1 from public.devis x
          where x.type = d.type and x.lead_id is not distinct from d.lead_id
            and (d.type = 'Devis' or x.chantier_id = d.chantier_id)),
         current_date, d.objet, 'Brouillon', d.tva_taux, d.conditions_paiement, d.acompte_pct
  from public.devis d
  where d.id = p_devis
  returning id into v_nouveau;
  if v_nouveau is null then
    raise exception 'Devis introuvable.' using errcode = '42501';
  end if;
  insert into public.lignes_devis (devis_id, ordre, lot, designation, quantite, unite, prix_unitaire_ht, cout_unitaire)
  select v_nouveau, l.ordre, l.lot, l.designation, l.quantite, l.unite, l.prix_unitaire_ht, l.cout_unitaire
  from public.lignes_devis l
  where l.devis_id = p_devis and l.archived_at is null;
  return v_nouveau;
end;
$$;
revoke all on function public.nouvelle_version_devis(uuid) from public, anon;
grant execute on function public.nouvelle_version_devis(uuid) to authenticated;

-- Le lead affiche les chiffres de son devis courant dès qu'il a des lignes
-- (sinon l'estimation saisie à la main).
create or replace view public.leads_vue
with (security_invoker = true)
as
select
  l.id, l.ref, l.date_lead, l.segment, l.ville, l.adresse, l.client_id, l.besoin, l.budget_estime,
  l.date_visite_prevue, l.visite_faite_le, l.materiaux, l.main_oeuvre, l.sous_traitance, l.autres_couts,
  coalesce(dv.total_ht, l.devis_ht)::numeric(12, 2) as devis_ht,
  l.probabilite, l.etape, l.prochaine_action, l.responsable_id, l.echeance, l.motif_perte,
  l.created_at, l.updated_at, l.created_by, l.archived_at,
  k.cout_direct, k.marge_brute, k.marge_pct, k.marge_ponderee,
  (l.visite_faite_le + make_interval(hours => coalesce(private.parametre('reno_delai_devis_h'), 72)::integer)) as devis_attendu_avant,
  l.budget_estime_max,
  dv.id as devis_courant_id,
  dv.ref as devis_courant_ref,
  dv.statut as devis_courant_statut
from public.leads_renovation l
left join lateral (
  select d.id, d.ref, d.statut, d.total_ht, d.cout_total
  from public.devis_vue d
  where d.lead_id = l.id and d.type = 'Devis' and d.archived_at is null and d.nb_lignes > 0 and d.statut <> 'Refusé'
  order by (d.statut = 'Accepté') desc, d.version desc
  limit 1
) dv on true
cross join lateral private.calculer_lead(
  case when dv.id is null then l.materiaux else dv.cout_total end,
  case when dv.id is null then l.main_oeuvre else 0 end,
  case when dv.id is null then l.sous_traitance else 0 end,
  case when dv.id is null then l.autres_couts else 0 end,
  coalesce(dv.total_ht, l.devis_ht),
  l.probabilite::numeric
) k (cout_direct, marge_brute, marge_pct, marge_ponderee);

-- -----------------------------------------------------------------------------
-- Visite technique : modèle de 23 points, généré à la création
-- -----------------------------------------------------------------------------
create table public.modele_visite (
  id uuid primary key default gen_random_uuid(),
  rubrique text not null,
  point text not null,
  ordre integer not null default 0,
  actif boolean not null default true
);
select private.standardiser('public.modele_visite', null, false);

create policy "Modèle de visite : lecture" on public.modele_visite
  for select to authenticated
  using ((select private.a_role('direction', 'developpement', 'execution')));
create policy "Modèle de visite : création (direction)" on public.modele_visite
  for insert to authenticated with check ((select private.est_direction()));
create policy "Modèle de visite : modification (direction)" on public.modele_visite
  for update to authenticated using ((select private.est_direction())) with check ((select private.est_direction()));

insert into public.modele_visite (ordre, rubrique, point) values
  (1, 'Client', 'Besoin exact, niveau de finition et exclusions'),
  (2, 'Client', 'Budget annoncé et mode de décision'),
  (3, 'Planning', 'Date de démarrage et date impérative de fin'),
  (4, 'Accès', 'Stationnement, étage, ascenseur et horaires'),
  (5, 'Accès', 'Zone de stockage et évacuation des gravats'),
  (6, 'Documents', 'Plans, règlement, diagnostics et autorisations'),
  (7, 'Mesures', 'Surfaces, hauteurs et métrés par pièce'),
  (8, 'Structure', 'Murs porteurs, fissures et planchers'),
  (9, 'Électricité', 'Tableau, puissance, réseau et conformité'),
  (10, 'Plomberie', 'Arrivées, évacuations, pression et chauffe-eau'),
  (11, 'CVC', 'Chauffage, climatisation et ventilation'),
  (12, 'Humidité', 'Infiltrations, étanchéité et moisissures'),
  (13, 'Menuiseries', 'Fenêtres, portes et dimensions'),
  (14, 'Finitions', 'Sols, murs, plafonds et faïence'),
  (15, 'Cuisine', 'Implantation, réseaux et équipements'),
  (16, 'Salles d''eau', 'Étanchéité, réseaux et ventilation'),
  (17, 'Extérieurs', 'Façade, toiture, terrasse, jardin ou piscine'),
  (18, 'Logistique', 'Commandes longues et contraintes de livraison'),
  (19, 'Voisinage', 'Nuisances, syndic et parties communes'),
  (20, 'Risques', 'Inconnues nécessitant un sondage ou une réserve'),
  (21, 'Budget', 'Coûts directs estimés par lot'),
  (22, 'Planning', 'Durée estimée par lot et dépendances'),
  (23, 'Validation', 'Documents manquants avant devis');

create or replace function private.generer_points_visite()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.lignes_visite (visite_id, ordre, rubrique, point, created_by)
  select new.id, m.ordre, m.rubrique, m.point, new.created_by
  from public.modele_visite m
  where m.actif and m.archived_at is null;
  return null;
end;
$$;

create trigger generer_points_visite
  after insert on public.visites_techniques
  for each row execute function private.generer_points_visite();

-- Une visite conclue fait passer le lead à « Visite faite » (le compte à
-- rebours du devis démarre).
create or replace function private.visite_conclue()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.lead_id is not null and new.conclusion is not null and old.conclusion is null then
    update public.leads_renovation
    set etape = 'Visite faite', visite_faite_le = coalesce(visite_faite_le, new.date_visite, now())
    where id = new.lead_id and etape in ('Nouveau', 'Qualifié', 'Visite planifiée');
  end if;
  return null;
end;
$$;

create trigger visite_conclue
  after update of conclusion on public.visites_techniques
  for each row execute function private.visite_conclue();

-- -----------------------------------------------------------------------------
-- Médias : photos des points de visite, justificatifs de dépense, plans
-- -----------------------------------------------------------------------------
alter table public.medias drop constraint medias_objet_type_check;
alter table public.medias add constraint medias_objet_type_check check (
  objet_type in ('operation', 'chantier', 'tache', 'visite', 'point_visite', 'probleme', 'depense', 'journal')
);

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
    when 'depense' then (select d.chantier_id from public.depenses d where d.id = new.objet_id)
    when 'visite' then (select v.chantier_id from public.visites_techniques v where v.id = new.objet_id)
    when 'point_visite' then (
      select v.chantier_id from public.lignes_visite l join public.visites_techniques v on v.id = l.visite_id where l.id = new.objet_id
    )
    else null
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
    when new.objet_type = 'depense' then
      'operations/' || (select d.operation_id from public.depenses d where d.id = new.objet_id) || '/'
    when new.objet_type = 'visite' then 'visites/' || new.objet_id || '/'
    when new.objet_type = 'point_visite' then
      'visites/' || (select l.visite_id from public.lignes_visite l where l.id = new.objet_id) || '/'
    else new.objet_type || 's/' || new.objet_id || '/'
  end;
  if v_prefixe is null then
    raise exception 'Photo rattachée à un objet introuvable.' using errcode = '42501';
  end if;
  foreach v_chemin in array array[new.bucket_path, new.miniature_path, new.annotation_path] loop
    continue when v_chemin is null;
    if not starts_with(v_chemin, v_prefixe) then
      raise exception 'Fichier rangé hors du dossier de son chantier ou de son opération.' using errcode = '42501';
    end if;
  end loop;
  return new;
end;
$$;

-- Le justificatif d'une dépense est sa première photo.
create or replace function private.rattacher_justificatif()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.objet_type = 'depense' then
    update public.depenses set justificatif_media_id = new.id
    where id = new.objet_id and justificatif_media_id is null;
  end if;
  return null;
end;
$$;

create trigger rattacher_justificatif
  after insert on public.medias
  for each row execute function private.rattacher_justificatif();

-- Qui peut rattacher une photo : la règle existante, plus le développement
-- sur ses propres dépenses et sur les points de visite.
drop policy "Ajout de médias" on public.medias;
create policy "Ajout de médias" on public.medias
  for insert to authenticated
  with check (
    auteur_id = (select auth.uid())
    and (
      (select private.est_direction())
      or (
        (select private.a_role('developpement'))
        and (
          objet_type in ('operation', 'visite', 'point_visite')
          or (objet_type = 'depense' and exists (
            select 1 from public.depenses d where d.id = objet_id and d.proposee_par = (select auth.uid())
          ))
        )
      )
      or ((select private.a_role('execution')) and chantier_id is not null and private.est_mon_chantier(chantier_id))
      or ((select private.a_role('sous_traitant')) and objet_type = 'tache' and private.est_ma_tache_st(objet_id))
    )
  );

-- « visites/<uuid>/… » → uuid ; tout autre chemin → null.
create or replace function private.visite_du_chemin(p_chemin text)
returns uuid
language plpgsql
immutable
set search_path = ''
as $$
begin
  if split_part(p_chemin, '/', 1) <> 'visites' then
    return null;
  end if;
  return split_part(p_chemin, '/', 2)::uuid;
exception
  when invalid_text_representation then
    return null;
end;
$$;

create policy "Photos : envoi sur les visites" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'photos'
    and (select private.a_role('direction', 'developpement'))
    and private.peut_voir_visite(private.visite_du_chemin(name))
  );

-- -----------------------------------------------------------------------------
-- Factures : client repris du chantier, statut tenu par les encaissements
-- -----------------------------------------------------------------------------
create or replace function private.preparer_facture()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.client_id is null then
    select c.client_id into new.client_id from public.chantiers c where c.id = new.chantier_id;
  end if;
  if new.montant_ttc < new.montant_ht then
    raise exception 'Le montant TTC ne peut pas être inférieur au montant HT.' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger preparer_facture
  before insert or update of chantier_id, montant_ht, montant_ttc on public.factures
  for each row execute function private.preparer_facture();

create or replace function private.suivre_encaissements()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_facture uuid := coalesce(new.facture_id, old.facture_id);
  v_total numeric;
  v_ttc numeric;
begin
  select coalesce(sum(e.montant), 0) into v_total
  from public.encaissements e where e.facture_id = v_facture and e.archived_at is null;
  select f.montant_ttc into v_ttc from public.factures f where f.id = v_facture;
  if v_total > v_ttc then
    raise exception 'Le total encaissé (% €) dépasse le montant de la facture (% €).',
      replace(trim_scale(v_total)::text, '.', ','), replace(trim_scale(v_ttc)::text, '.', ',') using errcode = '23514';
  end if;
  update public.factures
  set statut = case
    when v_total >= v_ttc and v_ttc > 0 then 'Payée'
    when v_total > 0 then 'Partiellement payée'
    when statut in ('Payée', 'Partiellement payée') then 'Émise'
    else statut
  end
  where id = v_facture and statut <> 'Annulée';
  return null;
end;
$$;

create trigger suivre_encaissements
  after insert or update or delete on public.encaissements
  for each row execute function private.suivre_encaissements();

-- -----------------------------------------------------------------------------
-- Réserves : repère facultatif sur un plan du chantier (coordonnées 0 à 1)
-- -----------------------------------------------------------------------------
alter table public.problemes
  add column plan_media_id uuid references public.medias (id) on delete set null,
  add column plan_x numeric check (plan_x between 0 and 1),
  add column plan_y numeric check (plan_y between 0 and 1),
  add constraint problemes_repere_complet check (
    (plan_media_id is null and plan_x is null and plan_y is null)
    or (plan_media_id is not null and plan_x is not null and plan_y is not null)
  );

-- -----------------------------------------------------------------------------
-- Temps réel : les écrans suivent les dépenses (déjà publiées), les factures
-- et les encaissements.
-- -----------------------------------------------------------------------------
alter publication supabase_realtime add table public.factures, public.encaissements;

create index devis_lead_idx on public.devis (lead_id) where archived_at is null;
create index devis_chantier_idx on public.devis (chantier_id) where archived_at is null;

-- -----------------------------------------------------------------------------
-- Mentions en bas des devis (modifiable dans Paramètres → Modèles)
-- -----------------------------------------------------------------------------
insert into public.modeles_messages (code, nom, canal, texte) values
  ('mentions_devis', 'Mentions des devis', 'Courrier',
   E'Devis valable 3 mois à compter de sa date.\n'
   'Bon pour accord : date, signature et mention « Lu et approuvé ».')
on conflict (code) do nothing;

-- -----------------------------------------------------------------------------
-- Visite : la conclusion reste un choix (Devis, Étude complémentaire, Refus),
-- la synthèse écrite l'accompagne.
-- -----------------------------------------------------------------------------
alter table public.visites_techniques
  add column synthese text check (char_length(synthese) <= 3000);
