-- =============================================================================
-- 16. Pilotage (phase 5) : alertes, notifications, relances automatiques,
--     comptes rendus du soir, objectifs face au réalisé, stockage
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Nouvelles règles (modifiables dans Paramètres, jamais codées en dur)
-- -----------------------------------------------------------------------------
insert into public.parametres (cle, valeur, unite, description, categorie, ordre) values
  ('relance_devis_1_jours', 1, 'jours', 'Première relance d''un devis envoyé (J+1).', 'Rénovation', 30),
  ('relance_devis_2_jours', 4, 'jours', 'Deuxième relance d''un devis envoyé (J+4).', 'Rénovation', 40),
  ('relance_devis_3_jours', 10, 'jours', 'Dernière relance d''un devis envoyé (J+10).', 'Rénovation', 50),
  ('stockage_quota_mo', 1024, 'Mo', 'Quota de stockage des fichiers (offre gratuite : 1 Go).', 'Système', 20)
on conflict (cle) do nothing;

-- Codes stables des modèles de relance (les noms restent modifiables).
update public.modeles_messages set code = 'relance_devis_1' where nom = 'Relance devis J+1' and code is null;
update public.modeles_messages set code = 'relance_devis_2' where nom = 'Relance devis J+4' and code is null;
update public.modeles_messages set code = 'relance_devis_3' where nom = 'Relance devis J+10' and code is null;
update public.modeles_messages set code = 'relance_agence' where nom = 'Relance agence J+3' and code is null;

-- Jour courant à Paris (les dates métier sont des jours français).
create or replace function private.aujourdhui()
returns date
language sql
stable
set search_path = ''
as $$
  select (now() at time zone 'Europe/Paris')::date
$$;

-- Nombres au format français (1 234,5), quelle que soit la langue du serveur.
create or replace function private.fr(p_n numeric, p_decimales int default 0)
returns text
language sql
immutable
set search_path = ''
as $$
  -- « 15,0 » devient « 15 » ; séparateur des milliers : espace fine insécable, comme en JavaScript.
  select regexp_replace(translate(
    to_char(round(p_n, p_decimales), 'FM999,999,999,990' || case when p_decimales > 0 then '.' || repeat('0', p_decimales) else '' end),
    ',.', ' ,'), ',0+$', '')
$$;

-- Remplit {prenom}, {ref}, {adresse} d'un modèle de message.
create or replace function private.remplir_modele(p_code text, p_prenom text, p_ref text, p_adresse text)
returns text
language sql
stable
set search_path = ''
as $$
  select replace(replace(replace(m.texte,
           '{prenom}', coalesce(nullif(p_prenom, ''), 'Madame, Monsieur')),
           '{ref}', coalesce(p_ref, '')),
           '{adresse}', coalesce(nullif(p_adresse, ''), 'votre projet'))
  from public.modeles_messages m
  where m.code = p_code and m.archived_at is null
$$;

-- -----------------------------------------------------------------------------
-- Relances automatiques des devis (CLAUDE.md §6.4) : J+1, J+4, J+10 à l'envoi ;
-- annulées quand le devis est accepté, refusé ou archivé.
-- -----------------------------------------------------------------------------
create or replace function private.relances_devis()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_base date;
  v_prenom text;
  v_adresse text;
  v_resp uuid;
  v_n int;
  v_jours numeric;
begin
  if new.statut = 'Envoyé' and new.archived_at is null
     and (tg_op = 'INSERT' or old.statut is distinct from 'Envoyé') then
    if exists (select 1 from public.relances r
               where r.objet_type = 'devis' and r.objet_id = new.id and r.statut = 'À faire' and r.archived_at is null) then
      return null;
    end if;
    v_base := (coalesce(new.envoye_le, now()) at time zone 'Europe/Paris')::date;
    select c.prenom, coalesce(nullif(concat_ws(', ', l.adresse, l.ville), ''), ch.adresse),
           coalesce(l.responsable_id, ch.responsable_id, new.created_by)
      into v_prenom, v_adresse, v_resp
    from (select 1) x
    left join public.leads_renovation l on l.id = new.lead_id
    left join public.chantiers ch on ch.id = new.chantier_id
    left join public.contacts c on c.id = coalesce(l.client_id, ch.client_id);
    for v_n in 1..3 loop
      v_jours := private.parametre('relance_devis_' || v_n || '_jours');
      continue when v_jours is null;
      insert into public.relances (objet_type, objet_id, date_prevue, modele, statut, texte, responsable_id)
      values ('devis', new.id, v_base + v_jours::int, 'Relance devis J+' || v_jours::int, 'À faire',
              private.remplir_modele('relance_devis_' || v_n, v_prenom, new.ref, v_adresse), v_resp);
    end loop;
  elsif tg_op = 'UPDATE' and (new.statut in ('Accepté', 'Refusé') or new.archived_at is not null) then
    update public.relances
    set statut = 'Annulée'
    where objet_type = 'devis' and objet_id = new.id and statut = 'À faire';
  end if;
  return null;
end;
$$;

create trigger relances_devis
after insert or update of statut, archived_at on public.devis
for each row execute function private.relances_devis();

-- Agences (CLAUDE.md §6.4) : après chaque échange, relance à J+agence_relance_jours.
create or replace function private.relance_agence()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_jours numeric := private.parametre('agence_relance_jours');
  a record;
begin
  if new.objet_type <> 'agence' or v_jours is null then
    return null;
  end if;
  for a in
    select ag.id, ag.ref, ct.prenom, ag.ville
    from public.agences ag
    join public.contacts ct on ct.id = ag.contact_id
    where ag.id = new.objet_id and ag.archived_at is null and ag.statut <> 'Pas intéressé'
  loop
    update public.relances set statut = 'Annulée'
    where objet_type = 'agence' and objet_id = a.id and statut = 'À faire';
    insert into public.relances (objet_type, objet_id, date_prevue, modele, statut, texte, responsable_id)
    values ('agence', a.id, (new.date_interaction at time zone 'Europe/Paris')::date + v_jours::int,
            'Relance agence J+' || v_jours::int, 'À faire',
            private.remplir_modele('relance_agence', a.prenom, a.ref, a.ville),
            coalesce(new.created_by, auth.uid()));
  end loop;
  return null;
end;
$$;

create trigger relance_agence
after insert on public.interactions
for each row execute function private.relance_agence();

-- -----------------------------------------------------------------------------
-- Stockage des fichiers (jauge et alerte au seuil stockage_alerte_pct)
-- -----------------------------------------------------------------------------
create or replace function private.stockage_octets()
returns bigint
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(sum((o.metadata ->> 'size')::bigint), 0)::bigint from storage.objects o
$$;

-- Réservé à la direction (les autres reçoivent une ligne vide).
create or replace function public.stockage_utilisation()
returns table (octets bigint, quota_octets bigint, pct numeric)
language sql
stable
security definer
set search_path = ''
as $$
  select s.o, q.q, round(100.0 * s.o / nullif(q.q, 0), 1)
  from (select private.stockage_octets() as o) s,
       (select (private.parametre('stockage_quota_mo') * 1024 * 1024)::bigint as q) q
  where private.est_direction()
$$;
revoke all on function public.stockage_utilisation() from public, anon;
grant execute on function public.stockage_utilisation() to authenticated;

-- -----------------------------------------------------------------------------
-- Vue `alertes` (CLAUDE.md §5 et §6.6) : source unique des alertes.
-- security_invoker : chacun ne voit que les alertes des objets qu'il a le droit de voir.
-- -----------------------------------------------------------------------------
create or replace view public.alertes
with (security_invoker = true)
as
with p as (
  select
    private.aujourdhui() as jour,
    private.parametre('immo_marge_min') as immo_marge_min,
    private.parametre('immo_benefice_min') as immo_benefice_min,
    private.parametre('immo_duree_max_mois') as immo_duree_max_mois,
    private.parametre('immo_apport_max') as immo_apport_max,
    private.parametre('immo_frais_notaire_pct') as immo_frais_notaire_pct,
    private.parametre('immo_frais_vente_pct') as immo_frais_vente_pct,
    private.parametre('immo_taux_credit_annuel') as immo_taux_credit_annuel,
    private.parametre('immo_alerte_echeance_jours') as immo_alerte_echeance_jours,
    private.parametre('immo_offre_validite_jours') as immo_offre_validite_jours,
    private.parametre('tva_taux') as tva_taux,
    private.parametre('reno_marge_min') as reno_marge_min,
    private.parametre('chantiers_simultanes_max') as chantiers_simultanes_max,
    private.parametre('seuil_validation_depense_ht') as seuil_validation_depense_ht,
    private.parametre('acompte_min') as acompte_min,
    private.parametre('assurance_alerte_jours') as assurance_alerte_jours,
    private.parametre('stockage_alerte_pct') as stockage_alerte_pct
),
ops as (
  select o.* from public.operations_vue o
  where o.archived_at is null and o.statut not in ('Vendu', 'Abandonné')
),
brut as (
  -- Immobilier : règles de rentabilité ----------------------------------------
  select 'immo_marge_min' as regle, 'Immobilier' as categorie, 'haute' as gravite,
         'marge-' || o.ref as cle, o.ref as objet_ref,
         o.ref || ' : marge de ' || private.fr(o.marge_pct, 1) || ' %' as titre,
         'Sous le minimum de ' || private.fr(p.immo_marge_min, 1) || ' % · ' || coalesce(o.titre, '') as detail,
         '/immobilier/' || o.ref as href, o.updated_at as depuis
  from ops o, p where o.marge_pct < p.immo_marge_min
  union all
  select 'immo_benefice_min', 'Immobilier', 'haute', 'benefice-' || o.ref, o.ref,
         o.ref || ' : bénéfice de ' || private.fr(round(o.benefice), 0) || ' €',
         'Sous le minimum de ' || private.fr(p.immo_benefice_min, 0) || ' € · ' || coalesce(o.titre, ''),
         '/immobilier/' || o.ref, o.updated_at
  from ops o, p where o.benefice < p.immo_benefice_min
  union all
  select 'immo_duree_max_mois', 'Immobilier', 'moyenne', 'duree-' || o.ref, o.ref,
         o.ref || ' : durée de ' || private.fr(o.duree_mois, 1) || ' mois',
         'Au-delà du maximum de ' || p.immo_duree_max_mois || ' mois · ' || coalesce(o.titre, ''),
         '/immobilier/' || o.ref, o.updated_at
  from ops o, p where o.duree_mois > p.immo_duree_max_mois
  union all
  select 'immo_apport_max', 'Immobilier', 'haute', 'apport-' || o.ref, o.ref,
         o.ref || ' : apport de ' || private.fr(round(coalesce(o.apport, o.capital_necessaire)), 0) || ' €',
         'Au-delà de l''apport maximum de ' || private.fr(p.immo_apport_max, 0) || ' € · ' || coalesce(o.titre, ''),
         '/immobilier/' || o.ref, o.updated_at
  from ops o, p where coalesce(o.apport, o.capital_necessaire) > p.immo_apport_max
  union all
  select 'immo_frais_notaire_pct', 'Immobilier', 'moyenne', 'notaire-' || o.ref, o.ref,
         o.ref || ' : frais de notaire sous-estimés',
         private.fr(100 * o.frais_notaire_retenus / o.prix_achat, 1) || ' % du prix d''achat (hypothèse : '
           || private.fr(p.immo_frais_notaire_pct, 1) || ' %)',
         '/immobilier/' || o.ref, o.updated_at
  from ops o, p
  where o.prix_achat > 0 and o.frais_notaire_retenus is not null
    and round(100 * o.frais_notaire_retenus / o.prix_achat, 2) < p.immo_frais_notaire_pct
  union all
  select 'immo_frais_vente_pct', 'Immobilier', 'moyenne', 'vente-' || o.ref, o.ref,
         o.ref || ' : frais de vente sous-estimés',
         private.fr(100 * o.frais_vente_retenus / o.revente_fai_retenue, 1) || ' % du prix de revente (hypothèse : '
           || private.fr(p.immo_frais_vente_pct, 1) || ' %)',
         '/immobilier/' || o.ref, o.updated_at
  from ops o, p
  where o.revente_fai_retenue > 0 and o.frais_vente_retenus is not null
    and round(100 * o.frais_vente_retenus / o.revente_fai_retenue, 2) < p.immo_frais_vente_pct
  union all
  select 'immo_taux_credit_annuel', 'Immobilier', 'moyenne', 'taux-' || o.ref, o.ref,
         o.ref || ' : taux de crédit de ' || private.fr(o.taux_credit_annuel, 2) || ' %',
         'Sous le taux de référence de ' || private.fr(p.immo_taux_credit_annuel, 2) || ' % : coût du financement sous-estimé',
         '/immobilier/' || o.ref, o.updated_at
  from ops o, p
  where o.financement_calcule and o.montant_emprunte > 0 and o.taux_credit_annuel < p.immo_taux_credit_annuel
  union all
  -- Dates clés : compromis, fin des conditions, acte (dans le délai) ; échéance (dans le délai ou dépassée)
  select 'immo_alerte_echeance_jours', 'Immobilier',
         case when d.jour_cle - p.jour <= 2 then 'haute' else 'moyenne' end,
         'echeance-' || o.ref || '-' || d.code, o.ref,
         o.ref || ' : ' || d.libelle,
         case when d.jour_cle < p.jour then 'En retard de ' || (p.jour - d.jour_cle) || ' j'
              when d.jour_cle = p.jour then 'Aujourd''hui'
              else 'Dans ' || (d.jour_cle - p.jour) || ' j (' || to_char(d.jour_cle, 'DD/MM/YYYY') || ')' end
           || coalesce(' · ' || o.titre, ''),
         '/immobilier/' || o.ref, d.jour_cle::timestamptz
  from ops o, p,
  lateral (values
    ('compromis', 'Signature du compromis', o.date_compromis),
    ('conditions', 'Fin des conditions suspensives', o.date_fin_conditions),
    ('acte', 'Acte d''achat', o.date_acte_achat),
    ('action', coalesce('Échéance : ' || o.prochaine_action, 'Échéance'), o.echeance)
  ) as d(code, libelle, jour_cle)
  where d.jour_cle is not null and p.immo_alerte_echeance_jours is not null
    and d.jour_cle <= p.jour + p.immo_alerte_echeance_jours::int
    and (d.jour_cle >= p.jour or d.code = 'action')
  union all
  select 'immo_offre_validite_jours', 'Immobilier', 'moyenne', 'offre-' || o.ref, o.ref,
         o.ref || ' : offre sans réponse',
         'Faite le ' || to_char(o.date_offre, 'DD/MM/YYYY') || ', validité de ' || p.immo_offre_validite_jours || ' jours dépassée',
         '/immobilier/' || o.ref, o.date_offre::timestamptz
  from ops o, p
  where o.statut = 'Offre faite' and o.date_offre + p.immo_offre_validite_jours::int < p.jour
  union all
  -- TVA : un devis à taux réduit doit être justifié (attestation du client)
  select 'tva_taux', 'Rénovation', 'moyenne', 'tva-' || d.ref, d.ref,
         d.ref || ' : TVA à ' || private.fr(d.tva_taux, 1) || ' %',
         'Taux normal ' || private.fr(p.tva_taux, 1) || ' % : attestation de TVA réduite à obtenir du client',
         '/renovation/devis/' || d.ref, d.updated_at
  from public.devis_vue d, p
  where d.archived_at is null and d.statut in ('Brouillon', 'Envoyé') and d.tva_taux < p.tva_taux
  union all
  -- Rénovation ------------------------------------------------------------------
  select 'reno_marge_min', 'Rénovation', 'haute', 'devis-marge-' || d.ref, d.ref,
         d.ref || ' : marge de ' || private.fr(d.marge_pct, 1) || ' %',
         'Sous le minimum de ' || private.fr(p.reno_marge_min, 1) || ' % · ' || coalesce(d.objet, ''),
         '/renovation/devis/' || d.ref, d.updated_at
  from public.devis_vue d, p
  where d.archived_at is null and d.statut in ('Brouillon', 'Envoyé') and d.total_ht > 0 and d.marge_pct < p.reno_marge_min
  union all
  select 'reno_delai_devis_h', 'Rénovation', 'haute', 'delai-devis-' || l.ref, l.ref,
         l.ref || ' : devis en retard',
         'Attendu avant le ' || to_char(l.devis_attendu_avant at time zone 'Europe/Paris', 'DD/MM/YYYY à HH24:MI')
           || coalesce(' · ' || l.ville, ''),
         '/renovation/' || l.ref, l.devis_attendu_avant
  from public.leads_vue l
  where l.archived_at is null and l.devis_attendu_avant < now()
    and l.etape in ('Visite faite', 'Devis en cours')
    and coalesce(l.devis_courant_statut, 'Brouillon') = 'Brouillon'
  union all
  select 'relance', 'Rénovation', 'moyenne', 'relance-' || r.id, coalesce(dv.ref, ag.ref),
         coalesce(dv.ref, ag.ref, 'Relance') || ' : ' || coalesce(r.modele, 'relance') || ' en retard',
         'Prévue le ' || to_char(r.date_prevue, 'DD/MM/YYYY'),
         case when dv.ref is not null then '/renovation/devis/' || dv.ref else '/relances' end, r.date_prevue::timestamptz
  from public.relances r
  cross join p
  left join public.devis dv on r.objet_type = 'devis' and dv.id = r.objet_id
  left join public.agences ag on r.objet_type = 'agence' and ag.id = r.objet_id
  where r.archived_at is null and r.statut = 'À faire' and r.date_prevue < p.jour
  union all
  select 'lead_echeance', 'Rénovation', 'moyenne', 'lead-echeance-' || l.ref, l.ref,
         l.ref || ' : ' || coalesce(l.prochaine_action, 'prochaine action') || ' en retard',
         'Échéance du ' || to_char(l.echeance, 'DD/MM/YYYY'),
         '/renovation/' || l.ref, l.echeance::timestamptz
  from public.leads_renovation l, p
  where l.archived_at is null and l.echeance < p.jour and l.etape not in ('Signé', 'Perdu')
  union all
  -- Chantiers ---------------------------------------------------------------------
  select 'chantiers_simultanes_max', 'Chantiers', 'moyenne', 'charge-equipe', null,
         n.nb || ' chantiers en cours',
         'Au-delà du maximum de ' || p.chantiers_simultanes_max || ' chantiers simultanés',
         '/chantiers', null::timestamptz
  from (select count(*) as nb from public.chantiers_vue c where c.archived_at is null and c.statut = 'En cours') n, p
  where n.nb > p.chantiers_simultanes_max
  union all
  select 'chantiers_simultanes_max', 'Chantiers', 'moyenne', 'charge-' || pr.id, null,
         pr.nom || ' : ' || count(*) || ' chantiers en cours',
         'Charge au-delà de ' || p.chantiers_simultanes_max || ' chantiers simultanés',
         '/chantiers', null::timestamptz
  from public.profiles pr
  join public.chantiers_vue c
    on c.archived_at is null and c.statut = 'En cours' and (c.responsable_id = pr.id or pr.id = any (c.equipe))
  cross join p
  where pr.archived_at is null and pr.actif
  group by pr.id, pr.nom, p.chantiers_simultanes_max
  having count(*) > p.chantiers_simultanes_max
  union all
  select 'acompte_min', 'Chantiers', 'haute', 'acompte-' || c.ref, c.ref,
         c.ref || ' : acompte non encaissé',
         'Démarrage bloqué : ' || private.fr(private.acompte_encaisse_pct(c.id), 1) || ' % encaissé sur '
           || private.fr(p.acompte_min, 1) || ' % requis · ' || c.nom,
         '/chantiers/' || c.ref, c.date_debut::timestamptz
  from public.chantiers_vue c, p
  where c.archived_at is null and c.statut in ('À préparer', 'Planifié') and not c.demarrage_force
    and private.acompte_encaisse_pct(c.id) < p.acompte_min
  union all
  select 'chantier_retard', 'Chantiers', case when c.jours_retard > 7 then 'haute' else 'moyenne' end,
         'retard-' || c.ref, c.ref,
         c.ref || ' : ' || c.jours_retard || ' jours de retard estimés', c.nom,
         '/chantiers/' || c.ref, null::timestamptz
  from public.chantiers_vue c
  where c.archived_at is null and c.statut <> 'Terminé' and c.jours_retard > 0
  union all
  select 'budget', 'Chantiers', 'haute', 'budget-' || c.ref, c.ref,
         c.ref || ' : budget dépassé',
         private.fr(round(-c.reste_budget), 0) || ' € au-delà du budget · ' || c.nom,
         '/chantiers/' || c.ref, null::timestamptz
  from public.chantiers_vue c
  where c.archived_at is null and c.statut <> 'Terminé' and c.reste_budget < 0
  union all
  select 'probleme_bloquant', 'Chantiers', 'haute', 'probleme-' || pb.id, c.ref,
         c.ref || ' : problème bloquant', pb.titre,
         '/chantiers/' || c.ref || '?onglet=problemes', pb.created_at
  from public.problemes pb
  join public.chantiers_vue c on c.id = pb.chantier_id
  where pb.archived_at is null and pb.gravite = 'Bloquante' and pb.statut <> 'Résolu'
  union all
  select 'tache_bloquee', 'Chantiers', 'moyenne', 'tache-' || t.id, c.ref,
         c.ref || ' : tâche bloquée', t.titre,
         '/chantiers/' || c.ref || '?onglet=taches', t.updated_at
  from public.taches t
  join public.chantiers_vue c on c.id = t.chantier_id
  where t.archived_at is null and t.statut = 'Bloquée' and c.archived_at is null
  union all
  -- Finances ----------------------------------------------------------------------
  select 'seuil_validation_depense_ht', 'Finances', 'moyenne', 'depense-' || d.id,
         coalesce(c.ref, o.ref),
         coalesce(c.ref, o.ref, 'Dépense') || ' : dépense à valider',
         d.libelle || ' · ' || private.fr(d.montant_ht, 2) || ' € HT (seuil ' || private.fr(p.seuil_validation_depense_ht, 1) || ' €)',
         '/finances', d.created_at
  from public.depenses d
  cross join p
  left join public.chantiers_vue c on c.id = d.chantier_id
  left join public.operations o on o.id = d.operation_id
  where d.archived_at is null and d.validation_statut = 'En attente'
  union all
  select 'facture_retard', 'Finances', 'haute', 'facture-' || f.ref, f.ref,
         f.ref || ' : facture impayée',
         'Échéance du ' || to_char(f.echeance, 'DD/MM/YYYY') || ' dépassée · ' || private.fr(f.montant_ttc, 2) || ' € TTC',
         '/chantiers/' || c.ref || '?onglet=finances', f.echeance::timestamptz
  from public.factures f
  join public.chantiers_vue c on c.id = f.chantier_id
  cross join p
  where f.archived_at is null and f.statut in ('Émise', 'Partiellement payée') and f.echeance < p.jour
  union all
  -- Sous-traitants -------------------------------------------------------------------
  select 'assurance_alerte_jours', 'Sous-traitants',
         case when s.assurance_expire_le < p.jour then 'haute' else 'moyenne' end,
         'assurance-' || s.ref, s.ref,
         coalesce(ct.societe, s.ref) || ' : assurance décennale '
           || case when s.assurance_expire_le < p.jour then 'expirée' else 'à renouveler' end,
         'Expire le ' || to_char(s.assurance_expire_le, 'DD/MM/YYYY'),
         '/sous-traitants', s.assurance_expire_le::timestamptz
  from public.sous_traitants s
  left join public.contacts ct on ct.id = s.contact_id
  cross join p
  where s.archived_at is null and s.statut <> 'À éviter' and s.assurance_decennale
    and s.assurance_expire_le <= p.jour + p.assurance_alerte_jours::int
  union all
  -- Système (direction) --------------------------------------------------------------
  select 'stockage_alerte_pct', 'Système', 'moyenne', 'stockage', null,
         'Stockage rempli à ' || private.fr(u.pct, 1) || ' %',
         'Seuil d''alerte : ' || private.fr(p.stockage_alerte_pct, 1) || ' %. Archivez ou supprimez des fichiers anciens.',
         '/parametres?onglet=stockage', null::timestamptz
  from public.stockage_utilisation() u, p
  where u.pct >= p.stockage_alerte_pct
  union all
  select 'parametre_a_definir', 'Système', 'moyenne', 'parametre-' || pa.cle, null,
         'Règle à définir : ' || regexp_replace(coalesce(pa.description, pa.cle), '\s*(\(à définir\))?\.?$', ''),
         'Sans valeur, cette règle ne peut pas être vérifiée : renseignez-la dans Paramètres.',
         '/parametres', null::timestamptz
  from public.parametres pa
  where pa.archived_at is null and pa.valeur is null and private.est_direction()
)
select b.cle, b.regle, b.categorie, b.gravite, b.titre, b.detail, b.href, b.objet_ref, b.depuis
from brut b
-- Les sous-traitants n'ont pas d'alertes (ils voient leurs tâches sur leur tableau de bord).
where private.a_role('direction', 'developpement', 'execution');

grant select on public.alertes to authenticated;

-- -----------------------------------------------------------------------------
-- Notifications (cloche) : une alerte non vue est une notification.
-- -----------------------------------------------------------------------------
create table public.alertes_vues (
  profil_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  cle text not null,
  vue_le timestamptz not null default now(),
  primary key (profil_id, cle)
);
alter table public.alertes_vues enable row level security;
create policy "Ses notifications vues : lecture" on public.alertes_vues
  for select to authenticated using (profil_id = (select auth.uid()));
create policy "Ses notifications vues : ajout" on public.alertes_vues
  for insert to authenticated with check (profil_id = (select auth.uid()));
create policy "Ses notifications vues : mise à jour" on public.alertes_vues
  for update to authenticated using (profil_id = (select auth.uid())) with check (profil_id = (select auth.uid()));
create policy "Ses notifications vues : suppression" on public.alertes_vues
  for delete to authenticated using (profil_id = (select auth.uid()));
grant select, insert, update, delete on public.alertes_vues to authenticated;

-- Temps réel : la cloche se met à jour quand une relance ou un compte rendu change.
alter publication supabase_realtime add table public.relances, public.comptes_rendus;

-- -----------------------------------------------------------------------------
-- Activité d'une personne (ou de l'équipe si p_profil est vide) sur une période :
-- sert au brouillon du compte rendu du soir et au réalisé des objectifs.
-- -----------------------------------------------------------------------------
create or replace function private.activite(p_profil uuid, p_debut date, p_fin date)
returns table (indicateur text, valeur numeric)
language sql
stable
security definer
set search_path = ''
as $$
  with bornes as (
    select (p_debut::timestamp at time zone 'Europe/Paris') as d1,
           ((p_fin + 1)::timestamp at time zone 'Europe/Paris') as d2
  )
  select 'appels', count(*)::numeric from public.interactions i, bornes b
  where i.archived_at is null and i.type = 'Appel' and i.date_interaction >= b.d1 and i.date_interaction < b.d2
    and (p_profil is null or i.created_by = p_profil)
  union all
  select 'contacts_utiles', count(*)::numeric from public.interactions i, bornes b
  where i.archived_at is null and nullif(trim(i.resultat), '') is not null
    and i.date_interaction >= b.d1 and i.date_interaction < b.d2
    and (p_profil is null or i.created_by = p_profil)
  union all
  select 'biens_recus', count(*)::numeric from public.operations o, bornes b
  where o.archived_at is null and o.created_at >= b.d1 and o.created_at < b.d2
    and (p_profil is null or o.created_by = p_profil)
  union all
  select 'analyses', count(*)::numeric from public.journal_activite j, bornes b
  where j.table_name = 'operations' and j.resume like 'Statut : % → Analysé%'
    and j.created_at >= b.d1 and j.created_at < b.d2 and (p_profil is null or j.auteur = p_profil)
  union all
  select 'visites', (
    (select count(*) from public.visites_techniques v
     where v.archived_at is null and v.date_visite >= b.d1 and v.date_visite < b.d2
       and (p_profil is null or v.realisee_par = p_profil))
    + (select count(*) from public.interactions i
       where i.archived_at is null and i.type = 'Visite' and i.date_interaction >= b.d1 and i.date_interaction < b.d2
         and (p_profil is null or i.created_by = p_profil)))::numeric
  from bornes b
  union all
  select 'devis', count(*)::numeric from public.devis d, bornes b
  where d.archived_at is null and d.envoye_le >= b.d1 and d.envoye_le < b.d2
    and (p_profil is null or d.created_by = p_profil)
  union all
  select 'relances', count(*)::numeric from public.relances r, bornes b
  where r.archived_at is null and r.statut = 'Faite' and r.updated_at >= b.d1 and r.updated_at < b.d2
    and (p_profil is null or r.responsable_id = p_profil)
  union all
  select 'signatures', (
    (select count(*) from public.devis d
     left join public.leads_renovation l on l.id = d.lead_id
     where d.archived_at is null and d.statut = 'Accepté' and d.accepte_le >= b.d1 and d.accepte_le < b.d2
       and (p_profil is null or coalesce(l.responsable_id, d.created_by) = p_profil))
    + (select count(*) from public.operations o
       where o.archived_at is null and o.date_compromis >= p_debut and o.date_compromis <= p_fin
         and (p_profil is null or o.responsable_id = p_profil)))::numeric
  from bornes b
  union all
  select 'operations_achetees', count(*)::numeric from public.operations o
  where o.archived_at is null and o.date_acte_achat >= p_debut and o.date_acte_achat <= p_fin
    and (p_profil is null or o.responsable_id = p_profil)
  union all
  select 'chiffre_affaires_ht', coalesce(sum(d.total_ht), 0)::numeric
  from public.devis_vue d
  left join public.leads_renovation l on l.id = d.lead_id
  cross join bornes b
  where d.archived_at is null and d.statut = 'Accepté' and d.accepte_le >= b.d1 and d.accepte_le < b.d2
    and (p_profil is null or coalesce(l.responsable_id, d.created_by) = p_profil)
$$;

-- Objectifs avec leur réalisé (calculé, jamais saisi). Pour les compteurs du compte rendu,
-- le réalisé est le plus grand de l'activité enregistrée dans l'application et du total
-- déclaré dans les comptes rendus (un appel passé hors application y est rattrapé).
create or replace function private.cr_total(p_profil uuid, p_debut date, p_fin date, p_indicateur text)
returns numeric
language sql
stable
security definer
set search_path = ''
as $$
  select sum((to_jsonb(c) ->> p_indicateur)::numeric)
  from public.comptes_rendus c
  where c.archived_at is null and c.date_cr between p_debut and p_fin
    and (p_profil is null or c.profil_id = p_profil)
    and p_indicateur in ('appels', 'contacts_utiles', 'biens_recus', 'analyses', 'visites', 'devis', 'relances', 'signatures')
$$;

create or replace view public.objectifs_vue
with (security_invoker = true)
as
select o.*, pr.nom as profil_nom, r.realise,
       case when o.cible > 0 then round(100 * r.realise / o.cible, 1) end as realise_pct
from public.objectifs o
left join public.profiles pr on pr.id = o.profil_id
cross join lateral (
  select x.valeur from private.activite(o.profil_id, o.date_debut, o.date_fin) x where x.indicateur = o.indicateur
) a
cross join lateral (
  select greatest(a.valeur, coalesce(private.cr_total(o.profil_id, o.date_debut, o.date_fin, o.indicateur), 0)) as realise
) r;
grant select on public.objectifs_vue to authenticated;

-- Activité du jour de la personne connectée (préremplissage à la demande).
create or replace function public.mon_activite(p_jour date default null)
returns table (indicateur text, valeur numeric)
language sql
stable
security definer
set search_path = ''
as $$
  select a.indicateur, a.valeur
  from private.activite(auth.uid(), coalesce(p_jour, private.aujourdhui()), coalesce(p_jour, private.aujourdhui())) a
  where auth.uid() is not null
$$;
revoke all on function public.mon_activite(date) from public, anon;
grant execute on function public.mon_activite(date) to authenticated;

-- -----------------------------------------------------------------------------
-- Brouillons des comptes rendus du soir (CLAUDE.md §6.5) : chaque jour à 18 h
-- (heure de Paris), un brouillon prérempli pour chaque utilisateur actif.
-- -----------------------------------------------------------------------------
create or replace function private.preparer_comptes_rendus(p_jour date default null)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_jour date := coalesce(p_jour, private.aujourdhui());
  v_nb integer;
begin
  insert into public.comptes_rendus (profil_id, date_cr, appels, contacts_utiles, biens_recus, analyses, visites,
                                     devis, relances, signatures, statut)
  select pr.id, v_jour,
         max(a.valeur) filter (where a.indicateur = 'appels'),
         max(a.valeur) filter (where a.indicateur = 'contacts_utiles'),
         max(a.valeur) filter (where a.indicateur = 'biens_recus'),
         max(a.valeur) filter (where a.indicateur = 'analyses'),
         max(a.valeur) filter (where a.indicateur = 'visites'),
         max(a.valeur) filter (where a.indicateur = 'devis'),
         max(a.valeur) filter (where a.indicateur = 'relances'),
         max(a.valeur) filter (where a.indicateur = 'signatures'),
         'Brouillon'
  from public.profiles pr
  cross join lateral private.activite(pr.id, v_jour, v_jour) a
  where pr.actif and pr.archived_at is null and pr.role in ('direction', 'developpement', 'execution')
  group by pr.id
  on conflict (profil_id, date_cr) do nothing;
  get diagnostics v_nb = row_count;
  return v_nb;
end;
$$;
revoke all on function private.preparer_comptes_rendus(date) from public, anon, authenticated;

-- Planification : pg_cron tourne en UTC ; on passe à 16 h et 17 h UTC et la
-- fonction ne travaille que s'il est 18 h à Paris (heure d'été comme d'hiver).
create or replace function private.tache_du_soir()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if extract(hour from now() at time zone 'Europe/Paris') = 18 then
    perform private.preparer_comptes_rendus();
  end if;
end;
$$;
revoke all on function private.tache_du_soir() from public, anon, authenticated;

create extension if not exists pg_cron;
select cron.schedule('comptes-rendus-du-soir', '0 16,17 * * *', 'select private.tache_du_soir()');
