-- =============================================================================
-- 11. Phase 2 : immobilier et contacts
--   * hypothèses gardées sur chaque opération (frais de notaire et de vente en %),
--     mini-calculateur de financement, date de fin des conditions suspensives ;
--   * modèle des 39 vérifications (modifiable) et génération automatique ;
--   * nouveaux paramètres (scénarios, dates clés, lettre d'offre, relance agence) ;
--   * modèles de courrier (en-tête, lettre d'offre d'achat) ;
--   * agences mises à jour à chaque échange ; anonymisation d'un contact (RGPD).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Paramètres de la phase 2 (CLAUDE.md §5 : jamais codés en dur)
-- -----------------------------------------------------------------------------
insert into public.parametres (cle, valeur, unite, description, categorie, ordre) values
  ('immo_alerte_echeance_jours', 7, 'jours', 'Alerte avant une date clé : fin des conditions suspensives, acte d''achat ou échéance d''une opération.', 'Immobilier', 90),
  ('immo_offre_validite_jours', 10, 'jours', 'Validité de la lettre d''offre : durée inscrite sur la lettre d''offre d''achat.', 'Immobilier', 100),
  ('scenario_prudent_baisse_revente_pct', 5, '%', 'Baisse de revente du scénario prudent : par rapport au scénario cible.', 'Immobilier', 110),
  ('scenario_prudent_hausse_travaux_pct', 10, '%', 'Hausse des travaux du scénario prudent : par rapport au scénario cible.', 'Immobilier', 120),
  ('scenario_prudent_duree_sup_mois', 3, 'mois', 'Portage en plus du scénario prudent : mois ajoutés à la durée cible.', 'Immobilier', 130),
  ('scenario_optimiste_hausse_revente_pct', 5, '%', 'Hausse de revente du scénario optimiste : par rapport au scénario cible.', 'Immobilier', 140),
  ('scenario_optimiste_baisse_travaux_pct', 5, '%', 'Baisse des travaux du scénario optimiste : par rapport au scénario cible.', 'Immobilier', 150),
  ('agence_relance_jours', 3, 'jours', 'Relance d''une agence : après un échange, la prochaine relance est proposée ce nombre de jours plus tard.', 'Immobilier', 160);

-- -----------------------------------------------------------------------------
-- Opérations : hypothèses propres à chaque opération
-- -----------------------------------------------------------------------------
-- Un pourcentage est copié depuis Paramètres à la création ; changer le paramètre
-- ne modifie donc jamais une opération existante (décision D-012). Un montant saisi
-- à la main l'emporte toujours sur le pourcentage.
alter table public.operations
  add column frais_notaire_pct numeric(5, 2) check (frais_notaire_pct >= 0),
  add column frais_vente_pct numeric(5, 2) check (frais_vente_pct >= 0),
  -- Mini-calculateur de financement : intérêts simples sur la durée + frais.
  add column financement_calcule boolean not null default false,
  add column taux_credit_annuel numeric(5, 2) check (taux_credit_annuel >= 0),
  add column frais_financement numeric(12, 2) check (frais_financement >= 0),
  add column date_fin_conditions date;

create or replace function private.preremplir_operation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.frais_notaire is null and new.frais_notaire_pct is null then
    new.frais_notaire_pct := private.parametre('immo_frais_notaire_pct');
  end if;
  if new.frais_vente is null and new.frais_vente_pct is null then
    new.frais_vente_pct := private.parametre('immo_frais_vente_pct');
  end if;
  if new.taux_credit_annuel is null then
    new.taux_credit_annuel := private.parametre('immo_taux_credit_annuel');
  end if;
  return new;
end;
$$;

create trigger preremplir_operation
before insert on public.operations
for each row execute function private.preremplir_operation();

-- Coût du financement : montant × taux annuel × durée en mois / 12 + frais.
-- Même formule que coutFinancement() en TypeScript (tests sur le même exemple).
create or replace function private.cout_financement(
  p_montant numeric,
  p_taux_annuel_pct numeric,
  p_duree_mois numeric,
  p_frais numeric
)
returns numeric
language sql
immutable
set search_path = ''
as $$
  select case
    when p_montant is null or p_taux_annuel_pct is null or p_duree_mois is null then null
    else round(p_montant * p_taux_annuel_pct / 100 * p_duree_mois / 12 + coalesce(p_frais, 0), 2)
  end
$$;

-- -----------------------------------------------------------------------------
-- Vue des opérations : valeurs retenues (hypothèses), calculs et vérifications
-- -----------------------------------------------------------------------------
drop view public.operations_vue;

create view public.operations_vue
with (security_invoker = true)
as
select
  o.*,
  r.prix_achat_retenu,
  r.frais_notaire_retenus,
  r.financement_retenu,
  r.revente_fai_retenue,
  r.frais_vente_retenus,
  coalesce(l.nb_lots, 0) as nb_lots,
  coalesce(l.nb_lots_vendus, 0) as nb_lots_vendus,
  k.prix_achat,
  k.prix_m2,
  k.cout_total,
  k.revente_nette,
  k.benefice,
  k.marge_pct,
  k.tva_due,
  k.benefice_avec_tva,
  k.marge_avec_tva_pct,
  k.capital_necessaire,
  private.parametre('tva_taux') as tva_taux_pct,
  coalesce(v.nb_verifications, 0) as nb_verifications,
  coalesce(v.nb_verifications_faites, 0) as nb_verifications_faites,
  coalesce(v.nb_verifications_probleme, 0) as nb_verifications_probleme
from public.operations o
left join lateral (
  select sum(lr.prix_vente_fai) as revente_fai,
         sum(coalesce(lr.frais_vente, round(lr.prix_vente_fai * o.frais_vente_pct / 100, 2), 0)) as frais_vente,
         count(*) as nb_lots,
         count(*) filter (where lr.statut = 'Vendu') as nb_lots_vendus
  from public.lots_revente lr
  where lr.operation_id = o.id and lr.archived_at is null
) l on true
left join lateral (
  select count(*) as nb_verifications,
         count(*) filter (where vf.statut in ('OK', 'Sans objet')) as nb_verifications_faites,
         count(*) filter (where vf.statut = 'Problème') as nb_verifications_probleme
  from public.verifications vf
  where vf.operation_id = o.id and vf.archived_at is null
) v on true
cross join lateral (
  select
    coalesce(o.offre_cible, o.prix_demande) as prix_achat_retenu,
    coalesce(o.frais_notaire, round(coalesce(o.offre_cible, o.prix_demande) * o.frais_notaire_pct / 100, 2))
      as frais_notaire_retenus,
    case
      when o.financement_calcule
        then private.cout_financement(o.montant_emprunte, o.taux_credit_annuel, o.duree_mois, o.frais_financement)
      else o.financement
    end as financement_retenu,
    case when o.mode_revente = 'lots' then l.revente_fai else o.revente_fai end as revente_fai_retenue,
    case
      when o.mode_revente = 'lots' then l.frais_vente
      else coalesce(o.frais_vente, round(o.revente_fai * o.frais_vente_pct / 100, 2))
    end as frais_vente_retenus
) r
cross join lateral private.calculer_operation(
  o.prix_demande, o.offre_cible, o.surface_m2, r.frais_notaire_retenus, o.travaux, r.financement_retenu,
  o.portage, r.revente_fai_retenue, r.frais_vente_retenus, o.apport, o.montant_emprunte, o.regime_tva,
  private.parametre('tva_taux')
) k;

revoke all on public.operations_vue from anon;
revoke insert, update, delete, truncate on public.operations_vue from authenticated;
grant select on public.operations_vue to authenticated;

-- -----------------------------------------------------------------------------
-- Modèle des vérifications avant achat (CLAUDE.md §4 : 39 points), modifiable
-- par la direction ; copié sur chaque nouvelle opération.
-- -----------------------------------------------------------------------------
create table public.modele_verifications (
  id uuid primary key default gen_random_uuid(),
  categorie text not null
    check (categorie in ('Bien', 'Copropriété', 'Technique', 'Urbanisme', 'Finance', 'Commercial', 'Documents')),
  point text not null,
  ordre integer not null default 0,
  actif boolean not null default true
);
select private.standardiser('public.modele_verifications', null, false);

insert into public.modele_verifications (categorie, point, ordre) values
  ('Bien', 'Adresse exacte et références cadastrales', 10),
  ('Bien', 'Surface Carrez et surface au sol', 20),
  ('Bien', 'Plans cotés disponibles', 30),
  ('Bien', 'Occupation et date de libération', 40),
  ('Bien', 'Luminosité, vue, bruit et vis-à-vis', 50),
  ('Bien', 'Parking, cave et annexes', 60),
  ('Copropriété', 'Règlement de copropriété', 110),
  ('Copropriété', 'Trois derniers procès-verbaux d''assemblée', 120),
  ('Copropriété', 'Charges annuelles', 130),
  ('Copropriété', 'Travaux votés et travaux envisagés', 140),
  ('Copropriété', 'Procédures et impayés', 150),
  ('Technique', 'Structure, fissures et planchers', 210),
  ('Technique', 'Humidité et infiltrations', 220),
  ('Technique', 'Toiture et façade', 230),
  ('Technique', 'Électricité', 240),
  ('Technique', 'Plomberie et évacuations', 250),
  ('Technique', 'Chauffage, climatisation et ventilation', 260),
  ('Technique', 'Menuiseries', 270),
  ('Technique', 'Ascenseur et parties communes', 280),
  ('Technique', 'Accès chantier et stockage', 290),
  ('Urbanisme', 'Destination actuelle', 310),
  ('Urbanisme', 'Possibilité de division', 320),
  ('Urbanisme', 'Possibilité de changement de destination', 330),
  ('Urbanisme', 'Autorisations nécessaires', 340),
  ('Urbanisme', 'Servitudes et risques', 350),
  ('Finance', 'Taxe foncière', 410),
  ('Finance', 'Frais de notaire estimés', 420),
  ('Finance', 'Devis travaux détaillé', 430),
  ('Finance', 'Coût de financement et portage', 440),
  ('Finance', 'Prix de revente net justifié', 450),
  ('Commercial', 'Motivation du vendeur', 510),
  ('Commercial', 'Historique du prix', 520),
  ('Commercial', 'Offres déjà reçues', 530),
  ('Commercial', 'Marge de négociation', 540),
  ('Commercial', 'Profil de l''acheteur final', 550),
  ('Documents', 'Diagnostics complets', 610),
  ('Documents', 'Titre de propriété', 620),
  ('Documents', 'Dernier appel de charges', 630),
  ('Documents', 'Documents d''urbanisme', 640);

create policy "Direction et développement : lecture" on public.modele_verifications
  for select to authenticated using ((select private.a_role('direction', 'developpement')));
create policy "Direction : création" on public.modele_verifications
  for insert to authenticated with check ((select private.est_direction()));
create policy "Direction : modification" on public.modele_verifications
  for update to authenticated
  using ((select private.est_direction())) with check ((select private.est_direction()));

-- Automatisation n° 3 (CLAUDE.md §6) : les vérifications naissent avec l'opération.
create or replace function private.generer_verifications()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.verifications (operation_id, categorie, point, ordre, created_by)
  select new.id, m.categorie, m.point, m.ordre, new.created_by
  from public.modele_verifications m
  where m.actif and m.archived_at is null;
  return null;
end;
$$;

create trigger generer_verifications
after insert on public.operations
for each row execute function private.generer_verifications();

-- -----------------------------------------------------------------------------
-- Modèles de courrier : en-tête des documents et lettre d'offre d'achat
-- -----------------------------------------------------------------------------
alter table public.modeles_messages drop constraint modeles_messages_canal_check;
alter table public.modeles_messages
  add constraint modeles_messages_canal_check check (canal in ('Email', 'SMS', 'WhatsApp', 'Courrier'));
alter table public.modeles_messages add column code text unique;

insert into public.modeles_messages (code, nom, canal, texte) values
  ('entete_documents', 'En-tête des documents', 'Courrier',
   E'Votre société\nAdresse\nTéléphone · email'),
  ('lettre_offre_achat', 'Lettre d''offre d''achat', 'Courrier',
   E'Madame, Monsieur,\n\n'
   'Suite à la visite du bien situé {adresse}, {ville}, j''ai l''honneur de vous faire une offre d''achat '
   'au prix de {prix_offre}, frais d''agence éventuels inclus.\n\n'
   'Cette offre est faite sous les conditions suspensives suivantes :\n'
   '– obtention du financement, si nécessaire ;\n'
   '– absence de servitude ou de règle d''urbanisme qui empêcherait le projet ;\n'
   '– diagnostics techniques conformes à ce qui a été annoncé.\n\n'
   'Elle est valable {validite} jours à compter du {date}. En cas d''acceptation, le compromis de vente '
   'pourra être signé chez le notaire de votre choix.\n\n'
   'Je vous prie d''agréer, Madame, Monsieur, l''expression de mes salutations distinguées.\n\n'
   '{signataire}');

-- -----------------------------------------------------------------------------
-- Agences : chaque échange met à jour la fiche (dernier contact, statut)
-- -----------------------------------------------------------------------------
create or replace function private.apres_interaction()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_jour date := (new.date_interaction at time zone 'Europe/Paris')::date;
begin
  update public.agences a
  set dernier_contact = greatest(coalesce(a.dernier_contact, v_jour), v_jour),
      date_premier_appel = coalesce(a.date_premier_appel, v_jour),
      statut = case when a.statut = 'À contacter' then 'Contacté' else a.statut end
  where a.contact_id = new.contact_id and a.archived_at is null;
  return null;
end;
$$;

create trigger apres_interaction
after insert on public.interactions
for each row execute function private.apres_interaction();

-- -----------------------------------------------------------------------------
-- RGPD (CLAUDE.md §11) : anonymiser un contact, réservé à la direction.
-- La fiche reste (historique des opérations), les données personnelles partent.
-- -----------------------------------------------------------------------------
create or replace function public.anonymiser_contact(p_contact uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.est_direction() then
    raise exception 'Seule la direction peut anonymiser un contact.' using errcode = '42501';
  end if;
  update public.contacts
  set nom = 'Contact anonymisé',
      prenom = null,
      societe = case when type in ('agence', 'sous_traitant', 'fournisseur', 'notaire', 'banque') then societe end,
      telephone = null,
      email = null,
      notes = null,
      tags = '{}',
      archived_at = coalesce(archived_at, now())
  where id = p_contact;
  if not found then
    raise exception 'Contact introuvable.' using errcode = 'P0002';
  end if;
  update public.interactions set resume = null, resultat = null where contact_id = p_contact;
  -- Le journal d'activité affiche le nom du contact : on l'efface aussi.
  update public.journal_activite set ref = 'Contact anonymisé'
  where table_name = 'contacts' and record_id = p_contact::text;
end;
$$;

revoke all on function public.anonymiser_contact(uuid) from public, anon;
grant execute on function public.anonymiser_contact(uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- Dates clés remplies au passage du statut (si elles sont encore vides)
-- -----------------------------------------------------------------------------
create or replace function private.dater_statut()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_jour date := (now() at time zone 'Europe/Paris')::date;
begin
  if new.statut is distinct from old.statut then
    case new.statut
      when 'Offre faite' then new.date_offre := coalesce(new.date_offre, v_jour);
      when 'Compromis' then new.date_compromis := coalesce(new.date_compromis, v_jour);
      when 'Acheté' then new.date_acte_achat := coalesce(new.date_acte_achat, v_jour);
      when 'En vente' then new.date_mise_en_vente := coalesce(new.date_mise_en_vente, v_jour);
      when 'Vendu' then new.date_vente := coalesce(new.date_vente, v_jour);
      else null;
    end case;
  end if;
  return new;
end;
$$;

create trigger dater_statut
before update on public.operations
for each row execute function private.dater_statut();
