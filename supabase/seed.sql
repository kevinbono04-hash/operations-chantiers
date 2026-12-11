-- =============================================================================
-- Données de démonstration (CLAUDE.md §9) : personnes et sociétés FICTIVES.
-- Uniquement pour le développement local (supabase db reset). Jamais en production.
-- Les dates sont relatives au jour du chargement, pour que la démo reste vivante.
-- Mot de passe des 4 comptes de démo : voir README (local uniquement).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Les 4 utilisateurs (un par rôle)
-- -----------------------------------------------------------------------------
do $$
declare
  u record;
begin
  for u in
    select * from (values
      ('11111111-1111-4111-8111-111111111111'::uuid, 'direction@example.com', 'Claire Morel', 'direction', '06 11 22 33 44'),
      ('22222222-2222-4222-8222-222222222222'::uuid, 'developpement@example.com', 'Hugo Lambert', 'developpement', '06 22 33 44 55'),
      ('33333333-3333-4333-8333-333333333333'::uuid, 'execution@example.com', 'Karim Benali', 'execution', '06 33 44 55 66'),
      ('44444444-4444-4444-8444-444444444444'::uuid, 'soustraitant@example.com', 'Sébastien Roux', 'sous_traitant', '06 44 55 66 77')
    ) as t (id, email, nom, role, tel)
  loop
    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change_token_new, email_change,
      email_change_token_current, phone_change, phone_change_token, reauthentication_token
    ) values (
      '00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated', u.email,
      extensions.crypt('demo-2026', extensions.gen_salt('bf')), now(),
      jsonb_build_object('provider', 'email', 'providers', jsonb_build_array('email'), 'role', u.role),
      jsonb_build_object('nom', u.nom, 'telephone', u.tel),
      now() - interval '60 days', now(),
      '', '', '', '', '', '', '', ''
    );
    insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    values (
      gen_random_uuid(), u.id, u.id::text,
      jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
      'email', now(), now(), now()
    );
  end loop;
end;
$$;

-- -----------------------------------------------------------------------------
-- 2. Contacts, agences, sous-traitants
-- -----------------------------------------------------------------------------
insert into public.contacts (id, type, societe, nom, prenom, telephone, email, ville, tags) values
  ('c0000000-0000-4000-8000-000000000001', 'agence', 'Riviera Prestige Immobilier', 'Duval', 'Sophie', '04 93 10 20 01', 'sophie@riviera-prestige.example', 'Cannes', '{partenaire}'),
  ('c0000000-0000-4000-8000-000000000002', 'agence', 'Azur Habitat Conseil', 'Martin', 'Julien', '04 93 10 20 02', 'julien@azur-habitat.example', 'Antibes', '{partenaire}'),
  ('c0000000-0000-4000-8000-000000000003', 'agence', 'Cap Soleil Immobilier', 'Bernard', 'Laura', '04 93 10 20 03', 'laura@cap-soleil.example', 'Juan-les-Pins', '{}'),
  ('c0000000-0000-4000-8000-000000000004', 'agence', 'L''Agence des Pins', 'Petit', 'Marc', '04 93 10 20 04', 'marc@agence-des-pins.example', 'Mougins', '{}'),
  ('c0000000-0000-4000-8000-000000000005', 'agence', 'Menton Rivage', 'Robert', 'Élodie', '04 93 10 20 05', 'elodie@menton-rivage.example', 'Menton', '{partenaire}'),
  ('c0000000-0000-4000-8000-000000000006', 'agence', 'Baie des Anges Transactions', 'Richard', 'Thomas', '04 93 10 20 06', 'thomas@baie-anges.example', 'Saint-Laurent-du-Var', '{}'),
  ('c0000000-0000-4000-8000-000000000007', 'agence', 'Villa & Jardin', 'Durand', 'Camille', '04 93 10 20 07', 'camille@villa-jardin.example', 'Vallauris', '{}'),
  ('c0000000-0000-4000-8000-000000000008', 'agence', 'Côté Port Immobilier', 'Leroy', 'Nicolas', '04 93 10 20 08', 'nicolas@cote-port.example', 'Villefranche-sur-Mer', '{}'),
  ('c0000000-0000-4000-8000-000000000009', 'agence', 'Les Terrasses du Cannet', 'Moreau', 'Inès', '04 93 10 20 09', 'ines@terrasses-cannet.example', 'Le Cannet', '{}'),
  ('c0000000-0000-4000-8000-000000000010', 'agence', 'Horizon Cagnes', 'Simon', 'Antoine', '04 93 10 20 10', 'antoine@horizon-cagnes.example', 'Cagnes-sur-Mer', '{}'),
  ('c0000000-0000-4000-8000-000000000011', 'agence', 'Mandelieu Bord de Mer', 'Laurent', 'Chloé', '04 93 10 20 11', 'chloe@mandelieu-bdm.example', 'Mandelieu-la-Napoule', '{}'),
  ('c0000000-0000-4000-8000-000000000012', 'agence', 'Èze Panorama', 'Lefebvre', 'Hugo', '04 93 10 20 12', 'hugo@eze-panorama.example', 'Èze', '{}'),
  ('c0000000-0000-4000-8000-000000000013', 'agence', 'Biot Village Immobilier', 'Michel', 'Manon', '04 93 10 20 13', 'manon@biot-village.example', 'Biot', '{}'),
  ('c0000000-0000-4000-8000-000000000014', 'agence', 'Roquebrune Conseil', 'Garcia', 'Lucas', '04 93 10 20 14', 'lucas@roquebrune-conseil.example', 'Roquebrune-Cap-Martin', '{}'),
  ('c0000000-0000-4000-8000-000000000015', 'agence', 'Golfe Immobilier', 'David', 'Sarah', '04 93 10 20 15', 'sarah@golfe-immo.example', 'Golfe-Juan', '{}'),
  ('c0000000-0000-4000-8000-000000000016', 'agence', 'Théoule Rivages', 'Bertrand', 'Paul', '04 93 10 20 16', 'paul@theoule-rivages.example', 'Théoule-sur-Mer', '{}'),
  ('c0000000-0000-4000-8000-000000000017', 'agence', 'Beaulieu Patrimoine', 'Roux', 'Léa', '04 93 10 20 17', 'lea@beaulieu-patrimoine.example', 'Beaulieu-sur-Mer', '{}'),
  ('c0000000-0000-4000-8000-000000000018', 'agence', 'Cap-d''Ail Habitat', 'Vincent', 'Maxime', '04 93 10 20 18', 'maxime@capdail-habitat.example', 'Cap-d''Ail', '{}'),
  ('c0000000-0000-4000-8000-000000000019', 'agence', 'Villeneuve Immobilier', 'Fournier', 'Emma', '04 93 10 20 19', 'emma@villeneuve-immo.example', 'Villeneuve-Loubet', '{}'),
  ('c0000000-0000-4000-8000-000000000020', 'agence', 'Monaco Résidences Conseil', 'Morel', 'Arthur', '04 93 10 20 20', 'arthur@monaco-residences.example', 'Monaco', '{}'),
  -- Clients, vendeurs, notaire, banque, fournisseurs
  ('c0000000-0000-4000-8000-000000000031', 'client', null, 'Girard', 'Isabelle', '06 70 00 00 31', 'isabelle.girard@mail.example', 'Le Cannet', '{}'),
  ('c0000000-0000-4000-8000-000000000032', 'client', null, 'Bonnet', 'Philippe', '06 70 00 00 32', 'philippe.bonnet@mail.example', 'Cannes', '{}'),
  ('c0000000-0000-4000-8000-000000000033', 'client', 'SCI Les Mimosas', 'Faure', 'Nathalie', '06 70 00 00 33', 'contact@sci-mimosas.example', 'Antibes', '{investisseur}'),
  ('c0000000-0000-4000-8000-000000000034', 'client', 'Syndic Azur Gestion', 'André', 'Olivier', '04 93 70 00 34', 'olivier@azur-gestion.example', 'Cagnes-sur-Mer', '{syndic}'),
  ('c0000000-0000-4000-8000-000000000035', 'client', null, 'Mercier', 'Valérie', '06 70 00 00 35', 'valerie.mercier@mail.example', 'Biot', '{}'),
  ('c0000000-0000-4000-8000-000000000036', 'client', null, 'Blanc', 'François', '06 70 00 00 36', 'francois.blanc@mail.example', 'Menton', '{}'),
  ('c0000000-0000-4000-8000-000000000041', 'apporteur', null, 'Chevalier', 'Bruno', '06 70 00 00 41', 'bruno.chevalier@mail.example', 'Antibes', '{}'),
  ('c0000000-0000-4000-8000-000000000042', 'vendeur', null, 'Lemoine', 'Gérard', '06 70 00 00 42', null, 'Mougins', '{}'),
  ('c0000000-0000-4000-8000-000000000043', 'notaire', 'Étude Azur Notaires', 'Perrin', 'Anne', '04 93 70 00 43', 'anne.perrin@azur-notaires.example', 'Cannes', '{}'),
  ('c0000000-0000-4000-8000-000000000044', 'banque', 'Banque du Littoral', 'Masson', 'Damien', '04 93 70 00 44', 'damien.masson@banque-littoral.example', 'Antibes', '{}'),
  ('c0000000-0000-4000-8000-000000000045', 'fournisseur', 'Matériaux de la Siagne', 'Colin', 'Yves', '04 93 70 00 45', 'pro@materiaux-siagne.example', 'Mandelieu-la-Napoule', '{}'),
  ('c0000000-0000-4000-8000-000000000046', 'fournisseur', 'Carrelages du Midi', 'Henry', 'Sylvie', '04 93 70 00 46', 'pro@carrelages-midi.example', 'Antibes', '{}'),
  ('c0000000-0000-4000-8000-000000000047', 'fournisseur', 'Cuisines Méditerranée', 'Gauthier', 'Rémi', '04 93 70 00 47', 'pro@cuisines-med.example', 'Cannes', '{}'),
  -- Sous-traitants
  ('c0000000-0000-4000-8000-000000000051', 'sous_traitant', 'Roux Plomberie', 'Roux', 'Sébastien', '06 44 55 66 77', 'contact@roux-plomberie.example', 'Antibes', '{}'),
  ('c0000000-0000-4000-8000-000000000052', 'sous_traitant', 'Élec Azur', 'Fontaine', 'Kevin', '06 80 00 00 52', 'contact@elec-azur.example', 'Cannes', '{}'),
  ('c0000000-0000-4000-8000-000000000053', 'sous_traitant', 'Carrelage Riviera', 'Da Silva', 'Paulo', '06 80 00 00 53', 'contact@carrelage-riviera.example', 'Cagnes-sur-Mer', '{}'),
  ('c0000000-0000-4000-8000-000000000054', 'sous_traitant', 'Peinture & Déco 06', 'Lopez', 'Miguel', '06 80 00 00 54', 'contact@peinture-deco06.example', 'Vallauris', '{}'),
  ('c0000000-0000-4000-8000-000000000055', 'sous_traitant', 'Menuiserie Bellet', 'Rousseau', 'Jérôme', '06 80 00 00 55', 'contact@menuiserie-bellet.example', 'Saint-Laurent-du-Var', '{}'),
  ('c0000000-0000-4000-8000-000000000056', 'sous_traitant', 'Bati Sud Maçonnerie', 'Nicolas', 'Ahmed', '06 80 00 00 56', 'contact@batisud.example', 'Le Cannet', '{}'),
  ('c0000000-0000-4000-8000-000000000057', 'sous_traitant', 'Plâtrerie du Loup', 'Guerin', 'Fabrice', '06 80 00 00 57', 'contact@platrerie-loup.example', 'Villeneuve-Loubet', '{}'),
  ('c0000000-0000-4000-8000-000000000058', 'sous_traitant', 'Clim Confort', 'Boyer', 'Stéphane', '06 80 00 00 58', 'contact@clim-confort.example', 'Mougins', '{}'),
  ('c0000000-0000-4000-8000-000000000059', 'sous_traitant', 'Atelier Cuisine Pose', 'Muller', 'Romain', '06 80 00 00 59', 'contact@atelier-cuisine.example', 'Antibes', '{}'),
  ('c0000000-0000-4000-8000-000000000060', 'sous_traitant', 'Étanchéité Littoral', 'Lambert', 'Cédric', '06 80 00 00 60', 'contact@etancheite-littoral.example', 'Menton', '{}');

insert into public.agences (ref, contact_id, reseau, ville, origine, date_premier_appel, resultat, nb_biens_transmis,
                            dernier_contact, prochaine_action, prochaine_date, statut)
select
  'AG-' || lpad(n::text, 3, '0'),
  ('c0000000-0000-4000-8000-0000000000' || lpad(n::text, 2, '0'))::uuid,
  (array['Indépendant', 'Réseau Horizon', 'Réseau Lumière', 'Indépendant'])[1 + n % 4],
  c.ville,
  (array['Prospection téléphonique', 'Recommandation', 'Salon immobilier', 'Annonce en ligne'])[1 + n % 4],
  current_date - (90 - n * 3),
  case when n in (1, 2, 5) then 'Partenaire : nous envoie ses biens à rénover'
       when n in (12, 20) then 'Pas de biens adaptés à notre cible'
       when n <= 11 then 'Intéressée, attend un bien adapté'
       else null end,
  case when n in (1, 2, 5) then 4 + n % 3 when n <= 11 then n % 3 else 0 end,
  case when n <= 14 then current_date - (n * 2) end,
  case when n in (12, 20) then null
       when n <= 11 then 'Relancer pour les nouveaux mandats'
       else 'Premier appel de présentation' end,
  case when n in (12, 20) then null
       when n in (3, 4, 15, 16) then current_date
       when n <= 11 then current_date + n
       else current_date + 1 end,
  case when n in (1, 2, 5) then 'Partenaire actif'
       when n in (12, 20) then 'Pas intéressé'
       when n <= 11 then 'Contacté'
       else 'À contacter' end
from generate_series(1, 20) as n
join public.contacts c on c.id = ('c0000000-0000-4000-8000-0000000000' || lpad(n::text, 2, '0'))::uuid;

insert into public.sous_traitants (id, ref, contact_id, metiers, zone, assurance_decennale, assurance_expire_le, kbis_recu,
                                   base_tarifaire, qualite, reactivite, disponibilite, statut, notes) values
  ('5a000000-0000-4000-8000-000000000001', 'ST-001', 'c0000000-0000-4000-8000-000000000051', '{Plomberie}', 'Cannes – Antibes', true, current_date + 240, true, '55 € / h', 5, 4, 'Disponible', 'Validé', 'Très soigneux, rapide sur les dépannages.'),
  ('5a000000-0000-4000-8000-000000000002', 'ST-002', 'c0000000-0000-4000-8000-000000000052', '{Électricité}', 'Ouest cannois', true, current_date + 20, true, '50 € / h', 4, 3, 'Sous 2 semaines', 'Validé', 'Assurance décennale à renouveler.'),
  ('5a000000-0000-4000-8000-000000000003', 'ST-003', 'c0000000-0000-4000-8000-000000000053', '{Carrelage}', 'Antibes – Cagnes', true, current_date + 300, true, '45 € / m²', 5, 5, 'Sous 1 mois', 'Validé', 'Excellent sur le grand format.'),
  ('5a000000-0000-4000-8000-000000000004', 'ST-004', 'c0000000-0000-4000-8000-000000000054', '{Peinture}', 'Toute la zone', true, current_date + 180, true, '28 € / m²', 4, 4, 'Disponible', 'Validé', null),
  ('5a000000-0000-4000-8000-000000000005', 'ST-005', 'c0000000-0000-4000-8000-000000000055', '{Menuiserie}', 'Nice ouest – Antibes', true, current_date + 400, true, 'Sur devis', 4, 3, 'Sous 1 mois', 'Validé', null),
  ('5a000000-0000-4000-8000-000000000006', 'ST-006', 'c0000000-0000-4000-8000-000000000056', '{Maçonnerie,Démolition}', 'Ouest cannois', true, current_date + 150, true, '48 € / h', 3, 4, 'Disponible', 'Validé', null),
  ('5a000000-0000-4000-8000-000000000007', 'ST-007', 'c0000000-0000-4000-8000-000000000057', '{Plâtrerie}', 'Antibes – Villeneuve', false, null, true, '35 € / m²', null, null, 'Sous 2 semaines', 'À qualifier', 'Attestation décennale demandée.'),
  ('5a000000-0000-4000-8000-000000000008', 'ST-008', 'c0000000-0000-4000-8000-000000000058', '{Climatisation}', 'Toute la zone', true, current_date + 90, true, 'Sur devis', 4, 5, 'Disponible', 'Validé', null),
  ('5a000000-0000-4000-8000-000000000009', 'ST-009', 'c0000000-0000-4000-8000-000000000059', '{Cuisine}', 'Cannes – Antibes', true, current_date + 210, false, 'Forfait par cuisine', 3, 2, 'Indisponible', 'À éviter', 'Deux retards de livraison en 2026.'),
  ('5a000000-0000-4000-8000-000000000010', 'ST-010', 'c0000000-0000-4000-8000-000000000060', '{Étanchéité,Toiture}', 'Riviera', true, current_date + 365, true, 'Sur devis', 5, 4, 'Sous 2 semaines', 'Validé', null);

update public.profiles set sous_traitant_id = '5a000000-0000-4000-8000-000000000001'
where id = '44444444-4444-4444-8444-444444444444';

-- -----------------------------------------------------------------------------
-- 3. Opérations (15, tous les statuts ; IM-005 et IM-009 sous la marge minimale)
--    Frais de notaire et de vente : 3 % (hypothèses par défaut, D-012)
-- -----------------------------------------------------------------------------
insert into public.operations (
  id, ref, titre, ville, secteur, adresse, type, source, contact_source_id, surface_m2,
  prix_demande, offre_cible, frais_notaire, travaux, financement, portage, revente_fai, frais_vente,
  duree_mois, apport, montant_emprunte, mode_revente, documents_complets, potentiel, statut,
  prochaine_action, responsable_id, echeance, motif, created_by,
  date_offre, date_compromis, date_acte_achat, date_mise_en_vente, date_vente, latitude, longitude
)
select
  ('0b000000-0000-4000-8000-0000000000' || lpad(o.n::text, 2, '0'))::uuid,
  'IM-' || lpad(o.n::text, 3, '0'),
  o.titre, o.ville, v.secteur, o.adresse, o.type, o.source, o.contact_source::uuid, o.surface,
  o.prix, o.offre,
  case when o.prix is null then null else round(coalesce(o.offre, o.prix) * 0.03) end,
  o.travaux, o.financement, o.portage, o.revente,
  case when o.revente is null then null else round(o.revente * 0.03) end,
  o.duree,
  case when o.prix is null then null else round((coalesce(o.offre, o.prix) * 1.03 + coalesce(o.travaux, 0)) * 0.2, -3) end,
  case when o.prix is null then null else round((coalesce(o.offre, o.prix) * 1.03 + coalesce(o.travaux, 0)) * 0.8, -3) end,
  o.mode_revente, o.docs, o.potentiel, o.statut, o.action,
  o.resp::uuid, current_date + o.ech, o.motif, '22222222-2222-4222-8222-222222222222'::uuid,
  case when o.n >= 7 then current_date - (150 - o.n * 9) end,
  case when o.n >= 9 then current_date - (130 - o.n * 9) end,
  case when o.n >= 10 then current_date - (100 - o.n * 6) end,
  case when o.n in (12, 13) then current_date - 40 end,
  case when o.n = 13 then current_date - 12 end,
  o.lat, o.lng
from (values
  (1, '3 pièces vue mer, dernier étage', 'Antibes', '12 avenue des Mimosas', 'Appartement', 'Agence', 'c0000000-0000-4000-8000-000000000002', 62, 395000, null, 60000, 9000, 4000, 590000, 8, 'global', false, 'Fort', 'Nouveau', 'Appeler l''agence pour la visite', '22222222-2222-4222-8222-222222222222', 1, null, 43.5808, 7.1239),
  (2, '2 pièces à rafraîchir, centre', 'Menton', '4 rue Partouneaux', 'Appartement', 'Agence', 'c0000000-0000-4000-8000-000000000005', 45, 230000, null, 35000, 5500, 2500, 335000, 7, 'global', false, 'Moyen', 'Nouveau', 'Demander les charges de copropriété', '22222222-2222-4222-8222-222222222222', 2, null, 43.7765, 7.5048),
  (3, 'Maison de ville avec jardin', 'Le Cannet', '27 boulevard Carnot', 'Maison', 'Apporteur', 'c0000000-0000-4000-8000-000000000041', 110, 620000, null, null, null, null, null, null, 'global', false, null, 'À chiffrer', 'Chiffrer les travaux avec Karim', '22222222-2222-4222-8222-222222222222', 3, null, 43.5769, 7.0186),
  (4, '3 pièces terrasse, résidence calme', 'Cagnes-sur-Mer', '8 chemin des Vespins', 'Appartement', 'Agence', 'c0000000-0000-4000-8000-000000000010', 75, 340000, 315000, 70000, 8500, 3500, 500000, 9, 'global', true, 'Fort', 'Analysé', 'Planifier la visite', '22222222-2222-4222-8222-222222222222', 4, null, 43.6637, 7.1489),
  (5, 'Villa années 70 à moderniser', 'Mandelieu-la-Napoule', '15 avenue de Fréjus', 'Villa', 'Agence', 'c0000000-0000-4000-8000-000000000011', 160, 890000, 840000, 180000, 28000, 9000, 1190000, 11, 'global', false, 'Faible', 'Analysé', 'Renégocier le prix : marge insuffisante', '22222222-2222-4222-8222-222222222222', -2, null, 43.5464, 6.9381),
  (6, 'Maison de village avec cour', 'Vallauris', '3 rue du Plan', 'Maison', 'Agence', 'c0000000-0000-4000-8000-000000000007', 95, 410000, 385000, 95000, 11000, 4500, 610000, 10, 'global', true, 'Moyen', 'Visité', 'Faire chiffrer la toiture', '22222222-2222-4222-8222-222222222222', 5, null, 43.5793, 7.0545),
  (7, '2 pièces à 200 m de la plage', 'Juan-les-Pins', '21 avenue Dautheville', 'Appartement', 'Agence', 'c0000000-0000-4000-8000-000000000003', 58, 365000, 340000, 55000, 8000, 3500, 500000, 8, 'global', true, 'Fort', 'Offre faite', 'Attendre la réponse du vendeur', '11111111-1111-4111-8111-111111111111', 2, null, 43.5686, 7.1110),
  (8, '3 pièces vue baie, à rénover', 'Roquebrune-Cap-Martin', '6 avenue Winston-Churchill', 'Appartement', 'Agence', 'c0000000-0000-4000-8000-000000000014', 70, 420000, 395000, 80000, 10000, 4000, 610000, 9, 'global', true, 'Fort', 'Offre acceptée', 'Envoyer le dossier au notaire', '11111111-1111-4111-8111-111111111111', 6, null, 43.7580, 7.4672),
  (9, '2 pièces sur le port', 'Villefranche-sur-Mer', '2 quai Courbet', 'Appartement', 'Agence', 'c0000000-0000-4000-8000-000000000008', 52, 450000, 430000, 60000, 11000, 4500, 590000, 8, 'global', true, 'Moyen', 'Compromis', 'Lever la condition de prêt', '11111111-1111-4111-8111-111111111111', 9, null, 43.7040, 7.3115),
  (10, 'Maison avec piscine, à rénover', 'Mougins', '40 chemin de la Grande Bastide', 'Maison', 'Vendeur direct', 'c0000000-0000-4000-8000-000000000042', 130, 720000, 680000, 150000, 19000, 7000, 1080000, 11, 'global', true, 'Fort', 'Acheté', 'Préparer le chantier', '11111111-1111-4111-8111-111111111111', 7, null, 43.6000, 6.9950),
  (11, '4 pièces bourgeois, rénovation complète', 'Antibes', '9 boulevard Albert-Ier', 'Appartement', 'Agence', 'c0000000-0000-4000-8000-000000000002', 85, 480000, 455000, 110000, 13000, 5000, 735000, 10, 'global', true, 'Fort', 'En travaux', 'Point chantier hebdomadaire', '11111111-1111-4111-8111-111111111111', 3, null, 43.5795, 7.1263),
  (12, '3 pièces rénové, quartier Banane', 'Cannes', '18 rue d''Antibes', 'Appartement', 'Agence', 'c0000000-0000-4000-8000-000000000001', 68, 410000, 390000, 75000, 10500, 4000, 598000, 9, 'global', true, 'Fort', 'En vente', 'Organiser les visites du samedi', '22222222-2222-4222-8222-222222222222', 4, null, 43.5513, 7.0174),
  (13, '2 pièces rénové avec balcon', 'Saint-Laurent-du-Var', '5 avenue du Général-Leclerc', 'Appartement', 'Agence', 'c0000000-0000-4000-8000-000000000006', 60, 260000, 245000, 50000, 6500, 2500, 375000, 8, 'global', true, 'Moyen', 'Vendu', null, '22222222-2222-4222-8222-222222222222', -12, null, 43.6730, 7.1900),
  (14, 'Villa d''architecte, vue mer', 'Èze', '1 route de la Moyenne Corniche', 'Villa', 'Agence', 'c0000000-0000-4000-8000-000000000012', 200, 1450000, 1380000, 300000, 45000, 15000, 2200000, 14, 'global', false, 'Moyen', 'Abandonné', null, '22222222-2222-4222-8222-222222222222', -20, 'Copropriété en procédure avec le promoteur', 43.7280, 7.3610),
  (15, 'Maison divisible en 3 appartements', 'Golfe-Juan', '11 avenue de la Liberté', 'Division', 'Agence', 'c0000000-0000-4000-8000-000000000015', 140, 690000, 650000, 170000, 18000, 7000, null, 12, 'lots', true, 'Fort', 'Visité', 'Valider la division avec l''urbanisme', '22222222-2222-4222-8222-222222222222', 8, null, 43.5700, 7.0750)
) as o (n, titre, ville, adresse, type, source, contact_source, surface, prix, offre, travaux, financement, portage,
        revente, duree, mode_revente, docs, potentiel, statut, action, resp, ech, motif, lat, lng)
left join public.villes v on v.nom = o.ville;

insert into public.lots_revente (operation_id, nom, surface_m2, prix_vente_fai, frais_vente, statut, ordre) values
  ('0b000000-0000-4000-8000-000000000015', 'Lot A – 2 pièces rez-de-jardin', 42, 330000, 9900, 'À vendre', 1),
  ('0b000000-0000-4000-8000-000000000015', 'Lot B – 2 pièces étage', 40, 320000, 9600, 'À vendre', 2),
  ('0b000000-0000-4000-8000-000000000015', 'Lot C – 3 pièces dernier étage', 55, 420000, 12600, 'À vendre', 3);

-- Dates clés à venir : la fin des conditions suspensives d'IM-009 déclenche une alerte.
update public.operations set date_fin_conditions = current_date + 5, date_acte_achat = current_date + 45 where ref = 'IM-009';
update public.operations set date_compromis = current_date + 6 where ref = 'IM-008';

-- Phase 7a (D-070) : les opérations sont portées par les deux sociétés de marchand de biens.
-- Le déclencheur a tout mis sur AM INVEST ; un tiers passe chez Cargnoni Immobilier.
update public.operations o set societe_id = s.id
from public.societes s
where s.nom = 'Cargnoni Immobilier' and o.ref in ('IM-002', 'IM-004', 'IM-008', 'IM-011', 'IM-014');

-- Vérifications avant achat : la base a généré les 39 points de chaque opération
-- (déclencheur generer_verifications). On simule l'avancement réel des dossiers.
update public.verifications v set statut = 'OK', responsable_id = o.responsable_id
from public.operations o
where v.operation_id = o.id and o.statut in ('Compromis', 'Acheté', 'En travaux', 'En vente', 'Vendu');

update public.verifications v set statut = 'OK', responsable_id = o.responsable_id
from public.operations o
where v.operation_id = o.id and o.statut in ('Visité', 'Offre faite', 'Offre acceptée')
  and v.categorie in ('Bien', 'Commercial', 'Finance');

update public.verifications v set statut = 'OK', responsable_id = o.responsable_id
from public.operations o
where v.operation_id = o.id and o.statut = 'Analysé' and v.categorie = 'Finance';

update public.verifications v set statut = 'Sans objet'
from public.operations o
where v.operation_id = o.id and o.type in ('Maison', 'Villa', 'Division') and v.categorie = 'Copropriété';

update public.verifications v set statut = 'Problème', notes = x.notes
from public.operations o,
  (values
    ('IM-006', 'Toiture et façade', 'Tuiles cassées côté cour : devis du couvreur demandé.'),
    ('IM-009', 'Humidité et infiltrations', 'Traces d''humidité sous la fenêtre de la chambre : passage d''un étancheur prévu.'),
    ('IM-005', 'Prix de revente net justifié', 'Comparables vendus autour de 6 800 €/m² : la revente visée paraît trop haute.'),
    ('IM-015', 'Possibilité de division', 'Rendez-vous au service urbanisme à prendre : la division doit être validée avant l''offre.')
  ) as x (ref, point, notes)
where v.operation_id = o.id and o.ref = x.ref and v.point = x.point;

-- Scénarios Prudent / Cible / Optimiste sur deux opérations, avec les écarts par défaut
-- des Paramètres (revente −5 % / +5 %, travaux +10 % / −5 %, 3 mois de portage en plus).
insert into public.scenarios (operation_id, nom, prix_achat, frais_notaire, travaux, financement, portage, revente_fai, frais_vente, duree_mois, created_by)
select o.id, s.nom,
  coalesce(o.offre_cible, o.prix_demande),
  o.frais_notaire,
  round(o.travaux * s.k_travaux),
  round(o.financement * (o.duree_mois + s.mois_sup) / o.duree_mois),
  round(o.portage * (o.duree_mois + s.mois_sup) / o.duree_mois),
  round(o.revente_fai * s.k_revente),
  round(o.frais_vente * s.k_revente),
  o.duree_mois + s.mois_sup,
  o.responsable_id
from public.operations o
cross join (values ('Prudent', 1.10, 0.95, 3), ('Cible', 1.00, 1.00, 0), ('Optimiste', 0.95, 1.05, 0))
  as s (nom, k_travaux, k_revente, mois_sup)
where o.ref in ('IM-006', 'IM-008');

-- -----------------------------------------------------------------------------
-- 4. Leads de rénovation (12, toutes les étapes)
-- -----------------------------------------------------------------------------
insert into public.leads_renovation (
  id, ref, date_lead, segment, ville, adresse, client_id, besoin, budget_estime, date_visite_prevue, visite_faite_le,
  materiaux, main_oeuvre, sous_traitance, autres_couts, devis_ht, probabilite, etape, prochaine_action,
  responsable_id, echeance, motif_perte, created_by
)
select
  ('1e000000-0000-4000-8000-0000000000' || lpad(l.n::text, 2, '0'))::uuid,
  'RV-' || lpad(l.n::text, 3, '0'),
  current_date - l.age, l.segment, l.ville, l.adresse, l.client::uuid, l.besoin, l.budget,
  case when l.visite_dans is not null then (current_date + l.visite_dans)::timestamptz + interval '10 hours' end,
  case when l.visite_faite_h is not null then now() - make_interval(hours => l.visite_faite_h) end,
  l.mat, l.mo, l.st, l.autres, l.devis, l.proba, l.etape, l.action,
  '22222222-2222-4222-8222-222222222222'::uuid, current_date + l.ech, l.motif,
  '22222222-2222-4222-8222-222222222222'::uuid
from (values
  (1, 2, 'Particulier', 'Biot', '7 chemin des Combes', 'c0000000-0000-4000-8000-000000000035', 'Rénovation salle de bain', 15000, null, null, null, null, null, null, null, 20, 'Nouveau', 'Rappeler pour qualifier le besoin', 1, null),
  (2, 5, 'Investisseur', 'Antibes', '30 avenue Thiers', 'c0000000-0000-4000-8000-000000000033', 'Studio à remettre en location', 25000, null, null, null, null, null, null, null, 30, 'Qualifié', 'Proposer un créneau de visite', 2, null),
  (3, 8, 'Particulier', 'Menton', '12 promenade du Soleil', 'c0000000-0000-4000-8000-000000000036', 'Cuisine ouverte et peinture', 30000, 3, null, null, null, null, null, null, 40, 'Visite planifiée', 'Préparer la visite technique', 3, null),
  (4, 10, 'Syndic', 'Cagnes-sur-Mer', 'Résidence Les Oliviers', 'c0000000-0000-4000-8000-000000000034', 'Ravalement de la cage d''escalier', 45000, null, 60, 9000, 14000, 12000, 1500, null, 50, 'Visite faite', 'Envoyer le devis (délai de 72 h)', 0, null),
  (5, 14, 'Particulier', 'Le Cannet', '9 rue de la Victoire', 'c0000000-0000-4000-8000-000000000031', 'Rénovation complète 3 pièces', 80000, null, 120, 22000, 26000, 15000, 3000, 88000, 60, 'Devis en cours', 'Finaliser les lignes du devis', 1, null),
  (6, 18, 'Marchand de biens', 'Cannes', '44 boulevard de la République', null, 'Remise en état avant revente', 40000, null, 200, 12000, 14000, 6000, 1500, 46000, 50, 'Devis envoyé', 'Relance J+4', 0, null),
  (7, 21, 'Professionnel', 'Antibes', '2 place Nationale', null, 'Aménagement d''un local commercial', 60000, null, 300, 16000, 20000, 9000, 2000, 62000, 40, 'Devis envoyé', 'Relance J+10', 0, null),
  (8, 25, 'Particulier', 'Mougins', '18 avenue Saint-Basile', null, 'Extension et terrasse', 120000, null, 400, 38000, 32000, 28000, 4000, 139000, 70, 'Négociation', 'Rendez-vous de négociation', 2, null),
  (9, 40, 'Particulier', 'Le Cannet', '9 rue de la Victoire', 'c0000000-0000-4000-8000-000000000031', 'Salle de bain et cuisine', 60000, null, 900, 16000, 18000, 12000, 2000, 68000, 100, 'Signé', null, 0, null),
  (10, 35, 'Particulier', 'Cannes', '3 rue Hoche', 'c0000000-0000-4000-8000-000000000032', 'Rénovation 2 pièces', 40000, null, 800, 12000, 13000, 8000, 1500, 44000, 100, 'Signé', null, 0, null),
  (11, 30, 'Particulier', 'Villeneuve-Loubet', '6 avenue de la Mer', null, 'Remplacement des menuiseries', 18000, null, 600, 7000, 4000, 2000, 500, 17500, 0, 'Perdu', null, -10, 'Prix trop élevé face à un concurrent'),
  (12, 28, 'Investisseur', 'Théoule-sur-Mer', '1 corniche d''Or', null, 'Rénovation villa locative', 150000, null, 500, null, null, null, null, null, 0, 'Perdu', null, -15, 'Projet reporté par le client')
) as l (n, age, segment, ville, adresse, client, besoin, budget, visite_dans, visite_faite_h, mat, mo, st, autres, devis,
        proba, etape, action, ech, motif);

-- -----------------------------------------------------------------------------
-- 5. Chantiers (3) : CH-001 en avance, CH-002 en retard, CH-003 en dépassement de budget
-- -----------------------------------------------------------------------------
insert into public.chantiers (id, ref, nom, operation_id, lead_id, client_id, adresse, ville, latitude, longitude,
                              date_debut, date_fin_prevue, budget, devis_ht, responsable_id, equipe, statut) values
  ('c4000000-0000-4000-8000-000000000001', 'CH-001', 'Appartement Albert-Ier – rénovation complète',
   '0b000000-0000-4000-8000-000000000011', null, null, '9 boulevard Albert-Ier', 'Antibes', 43.5795, 7.1263,
   current_date - 30, current_date + 30, 92000, null, '33333333-3333-4333-8333-333333333333', '{}', 'En cours'),
  ('c4000000-0000-4000-8000-000000000002', 'CH-002', 'Maison Girard – salle de bain et cuisine',
   null, '1e000000-0000-4000-8000-000000000009', 'c0000000-0000-4000-8000-000000000031', '9 rue de la Victoire', 'Le Cannet', 43.5769, 7.0186,
   current_date - 40, current_date + 5, 48000, 68000, '33333333-3333-4333-8333-333333333333', '{}', 'En cours'),
  ('c4000000-0000-4000-8000-000000000003', 'CH-003', 'Appartement Bonnet – rénovation 2 pièces',
   null, '1e000000-0000-4000-8000-000000000010', 'c0000000-0000-4000-8000-000000000032', '3 rue Hoche', 'Cannes', 43.5528, 7.0205,
   current_date - 20, current_date + 25, 34000, 44000, '11111111-1111-4111-8111-111111111111', '{}', 'En cours');

insert into public.lots (id, chantier_id, nom, ordre, budget) values
  ('10700000-0000-4000-8000-000000000101', 'c4000000-0000-4000-8000-000000000001', 'Démolition', 1, 8000),
  ('10700000-0000-4000-8000-000000000102', 'c4000000-0000-4000-8000-000000000001', 'Plomberie', 2, 14000),
  ('10700000-0000-4000-8000-000000000103', 'c4000000-0000-4000-8000-000000000001', 'Électricité', 3, 15000),
  ('10700000-0000-4000-8000-000000000104', 'c4000000-0000-4000-8000-000000000001', 'Plâtrerie', 4, 12000),
  ('10700000-0000-4000-8000-000000000105', 'c4000000-0000-4000-8000-000000000001', 'Carrelage', 5, 16000),
  ('10700000-0000-4000-8000-000000000106', 'c4000000-0000-4000-8000-000000000001', 'Cuisine', 6, 17000),
  ('10700000-0000-4000-8000-000000000107', 'c4000000-0000-4000-8000-000000000001', 'Peinture', 7, 10000),
  ('10700000-0000-4000-8000-000000000201', 'c4000000-0000-4000-8000-000000000002', 'Démolition', 1, 4000),
  ('10700000-0000-4000-8000-000000000202', 'c4000000-0000-4000-8000-000000000002', 'Plomberie', 2, 11000),
  ('10700000-0000-4000-8000-000000000203', 'c4000000-0000-4000-8000-000000000002', 'Salle de bain', 3, 14000),
  ('10700000-0000-4000-8000-000000000204', 'c4000000-0000-4000-8000-000000000002', 'Cuisine', 4, 15000),
  ('10700000-0000-4000-8000-000000000205', 'c4000000-0000-4000-8000-000000000002', 'Peinture', 5, 4000),
  ('10700000-0000-4000-8000-000000000301', 'c4000000-0000-4000-8000-000000000003', 'Démolition', 1, 3000),
  ('10700000-0000-4000-8000-000000000302', 'c4000000-0000-4000-8000-000000000003', 'Électricité', 2, 9000),
  ('10700000-0000-4000-8000-000000000303', 'c4000000-0000-4000-8000-000000000003', 'Carrelage', 3, 12000),
  ('10700000-0000-4000-8000-000000000304', 'c4000000-0000-4000-8000-000000000003', 'Peinture', 4, 10000);

-- Tâches : (chantier, lot, titre, zone, début, fin relatifs à aujourd'hui, statut, avancement, sous-traitant)
insert into public.taches (chantier_id, lot_id, titre, zone, debut, fin, statut, avancement, priorite,
                           assigne_profil_id, assigne_sous_traitant_id, ordre)
select t.ch::uuid, t.lot::uuid, t.titre, t.zone, current_date + t.d, current_date + t.f, t.statut, t.av, t.prio,
       case when t.st is null then '33333333-3333-4333-8333-333333333333'::uuid end, t.st::uuid, t.o
from (values
  -- CH-001 : en avance sur le planning
  ('c4000000-0000-4000-8000-000000000001', '10700000-0000-4000-8000-000000000101', 'Dépose des cloisons et des sols', 'Tout l''appartement', -30, -24, 'Terminée', 100, 'Normale', '5a000000-0000-4000-8000-000000000006', 1),
  ('c4000000-0000-4000-8000-000000000001', '10700000-0000-4000-8000-000000000102', 'Réseaux d''eau et évacuations', 'Salle de bain, cuisine', -23, -12, 'Terminée', 100, 'Haute', '5a000000-0000-4000-8000-000000000001', 2),
  ('c4000000-0000-4000-8000-000000000001', '10700000-0000-4000-8000-000000000103', 'Tableau et réseau électrique', 'Tout l''appartement', -23, -8, 'Terminée', 100, 'Haute', '5a000000-0000-4000-8000-000000000002', 3),
  ('c4000000-0000-4000-8000-000000000001', '10700000-0000-4000-8000-000000000104', 'Cloisons et faux plafonds', 'Séjour, chambres', -10, 6, 'En cours', 85, 'Normale', '5a000000-0000-4000-8000-000000000007', 4),
  ('c4000000-0000-4000-8000-000000000001', '10700000-0000-4000-8000-000000000105', 'Pose du carrelage grand format', 'Séjour, cuisine', 2, 14, 'En cours', 30, 'Normale', '5a000000-0000-4000-8000-000000000003', 5),
  ('c4000000-0000-4000-8000-000000000001', '10700000-0000-4000-8000-000000000106', 'Pose de la cuisine', 'Cuisine', 12, 20, 'À faire', 0, 'Normale', null, 6),
  ('c4000000-0000-4000-8000-000000000001', '10700000-0000-4000-8000-000000000107', 'Peintures et finitions', 'Tout l''appartement', 18, 30, 'À faire', 0, 'Basse', '5a000000-0000-4000-8000-000000000004', 7),
  -- CH-002 : en retard (fin prévue dans 5 jours, moins de la moitié fait)
  ('c4000000-0000-4000-8000-000000000002', '10700000-0000-4000-8000-000000000201', 'Dépose salle de bain et cuisine', 'Salle de bain, cuisine', -40, -34, 'Terminée', 100, 'Normale', '5a000000-0000-4000-8000-000000000006', 1),
  ('c4000000-0000-4000-8000-000000000002', '10700000-0000-4000-8000-000000000202', 'Nouvelles arrivées et évacuations', 'Salle de bain', -33, -20, 'En cours', 70, 'Haute', '5a000000-0000-4000-8000-000000000001', 2),
  ('c4000000-0000-4000-8000-000000000002', '10700000-0000-4000-8000-000000000203', 'Douche à l''italienne et faïence', 'Salle de bain', -19, -5, 'Bloquée', 20, 'Urgente', '5a000000-0000-4000-8000-000000000003', 3),
  ('c4000000-0000-4000-8000-000000000002', '10700000-0000-4000-8000-000000000204', 'Pose de la cuisine', 'Cuisine', -12, 0, 'À faire', 0, 'Haute', '5a000000-0000-4000-8000-000000000009', 4),
  ('c4000000-0000-4000-8000-000000000002', '10700000-0000-4000-8000-000000000205', 'Peintures', 'Salle de bain, cuisine', 0, 5, 'À faire', 0, 'Normale', '5a000000-0000-4000-8000-000000000004', 5),
  -- CH-003 : dans les temps, mais budget dépassé
  ('c4000000-0000-4000-8000-000000000003', '10700000-0000-4000-8000-000000000301', 'Dépose des sols et de la cuisine', 'Tout l''appartement', -20, -16, 'Terminée', 100, 'Normale', '5a000000-0000-4000-8000-000000000006', 1),
  ('c4000000-0000-4000-8000-000000000003', '10700000-0000-4000-8000-000000000302', 'Mise aux normes électriques', 'Tout l''appartement', -15, -3, 'Terminée', 100, 'Haute', '5a000000-0000-4000-8000-000000000002', 2),
  ('c4000000-0000-4000-8000-000000000003', '10700000-0000-4000-8000-000000000303', 'Carrelage et plinthes', 'Séjour, entrée', -2, 12, 'En cours', 25, 'Normale', '5a000000-0000-4000-8000-000000000003', 3),
  ('c4000000-0000-4000-8000-000000000003', '10700000-0000-4000-8000-000000000304', 'Peintures', 'Tout l''appartement', 13, 25, 'À faire', 0, 'Normale', '5a000000-0000-4000-8000-000000000004', 4)
) as t (ch, lot, titre, zone, d, f, statut, av, prio, st, o);

insert into public.problemes (chantier_id, titre, description, gravite, statut, created_by, created_at) values
  ('c4000000-0000-4000-8000-000000000002', 'Faïence livrée dans la mauvaise teinte',
   'Le fournisseur a livré du gris clair au lieu du sable. Remplacement annoncé sous 10 jours : la salle de bain est bloquée.',
   'Bloquante', 'Ouvert', '33333333-3333-4333-8333-333333333333', now() - interval '3 days'),
  ('c4000000-0000-4000-8000-000000000002', 'Évacuation existante en fonte fissurée',
   'Découverte à la dépose : remplacement à prévoir sur 3 mètres.', 'Haute', 'En cours',
   '33333333-3333-4333-8333-333333333333', now() - interval '9 days'),
  ('c4000000-0000-4000-8000-000000000001', 'Prise manquante dans la chambre 2',
   'Oubli au plan électrique, à ajouter avant les faux plafonds.', 'Faible', 'Résolu',
   '33333333-3333-4333-8333-333333333333', now() - interval '12 days'),
  ('c4000000-0000-4000-8000-000000000003', 'Chape à reprendre dans l''entrée',
   'Défaut de planéité supérieur à 5 mm : ragréage supplémentaire nécessaire.', 'Moyenne', 'Ouvert',
   '11111111-1111-4111-8111-111111111111', now() - interval '1 day');
update public.problemes set resolu_le = now() - interval '10 days' where statut = 'Résolu';

insert into public.journal_chantier (chantier_id, date_journal, auteur_id, meteo, presents, texte)
select ch::uuid, current_date - d, '33333333-3333-4333-8333-333333333333'::uuid, meteo, presents, texte
from (values
  ('c4000000-0000-4000-8000-000000000001', 1, 'Ensoleillé', 'Karim, Plâtrerie du Loup', 'Faux plafonds du séjour terminés. Bandes en cours dans les chambres.'),
  ('c4000000-0000-4000-8000-000000000001', 4, 'Nuageux', 'Karim, Élec Azur', 'Contrôle du tableau électrique : conforme. Consuel demandé.'),
  ('c4000000-0000-4000-8000-000000000002', 2, 'Pluie', 'Karim, Roux Plomberie', 'Remplacement de l''évacuation en fonte. Attente de la nouvelle faïence.'),
  ('c4000000-0000-4000-8000-000000000002', 6, 'Ensoleillé', 'Karim', 'Visite avec Mme Girard : choix des façades de cuisine validé.')
) as j (ch, d, meteo, presents, texte);

-- -----------------------------------------------------------------------------
-- 6. Finances : dépenses (dont une en attente de validation), factures, encaissements
-- -----------------------------------------------------------------------------
insert into public.depenses (chantier_id, operation_id, lot_id, fournisseur_id, date_depense, libelle, montant_ht, tva,
                             statut, proposee_par, validation_statut, validee_par, validee_le)
select d.ch::uuid, d.op::uuid, d.lot::uuid, d.fourn::uuid, current_date - d.age, d.libelle, d.ht, round(d.ht * d.taux / 100, 2),
       d.statut, d.par::uuid,
       case when d.ht > 1500 then 'Validée' else 'Non requise' end,
       case when d.ht > 1500 then '11111111-1111-4111-8111-111111111111'::uuid end,
       case when d.ht > 1500 then now() - make_interval(days => d.age) end
from (values
  -- CH-001 (budget 92 000 € HT) : en ligne avec le budget
  ('c4000000-0000-4000-8000-000000000001', null, '10700000-0000-4000-8000-000000000101', null, 28, 'Démolition et évacuation des gravats', 7400, 20, 'Payé', '11111111-1111-4111-8111-111111111111'),
  ('c4000000-0000-4000-8000-000000000001', null, '10700000-0000-4000-8000-000000000102', null, 14, 'Plomberie – situation 1', 12800, 10, 'Payé', '11111111-1111-4111-8111-111111111111'),
  ('c4000000-0000-4000-8000-000000000001', null, '10700000-0000-4000-8000-000000000103', null, 9, 'Électricité – tableau et réseau', 14100, 10, 'Payé', '11111111-1111-4111-8111-111111111111'),
  ('c4000000-0000-4000-8000-000000000001', null, '10700000-0000-4000-8000-000000000104', 'c0000000-0000-4000-8000-000000000045', 6, 'Plaques et rails', 3200, 20, 'Payé', '33333333-3333-4333-8333-333333333333'),
  ('c4000000-0000-4000-8000-000000000001', null, '10700000-0000-4000-8000-000000000105', 'c0000000-0000-4000-8000-000000000046', 3, 'Carrelage grand format 60 m²', 6900, 20, 'Engagé', '11111111-1111-4111-8111-111111111111'),
  ('c4000000-0000-4000-8000-000000000001', null, null, null, 2, 'Petites fournitures', 380, 20, 'Payé', '33333333-3333-4333-8333-333333333333'),
  -- CH-002 (budget 48 000 € HT)
  ('c4000000-0000-4000-8000-000000000002', null, '10700000-0000-4000-8000-000000000201', null, 36, 'Dépose et évacuation', 3600, 10, 'Payé', '11111111-1111-4111-8111-111111111111'),
  ('c4000000-0000-4000-8000-000000000002', null, '10700000-0000-4000-8000-000000000202', null, 18, 'Plomberie – situation 1', 6500, 10, 'Payé', '11111111-1111-4111-8111-111111111111'),
  ('c4000000-0000-4000-8000-000000000002', null, '10700000-0000-4000-8000-000000000204', 'c0000000-0000-4000-8000-000000000047', 15, 'Cuisine (meubles et plan de travail)', 9800, 20, 'Engagé', '11111111-1111-4111-8111-111111111111'),
  ('c4000000-0000-4000-8000-000000000002', null, '10700000-0000-4000-8000-000000000202', 'c0000000-0000-4000-8000-000000000045', 8, 'Tube PVC et raccords', 420, 20, 'Payé', '33333333-3333-4333-8333-333333333333'),
  -- CH-003 (budget 34 000 € HT) : dépassement
  ('c4000000-0000-4000-8000-000000000003', null, '10700000-0000-4000-8000-000000000301', null, 18, 'Dépose et évacuation', 3900, 10, 'Payé', '11111111-1111-4111-8111-111111111111'),
  ('c4000000-0000-4000-8000-000000000003', null, '10700000-0000-4000-8000-000000000302', null, 4, 'Mise aux normes électriques', 11800, 10, 'Payé', '11111111-1111-4111-8111-111111111111'),
  ('c4000000-0000-4000-8000-000000000003', null, '10700000-0000-4000-8000-000000000303', 'c0000000-0000-4000-8000-000000000046', 6, 'Carrelage et ragréage', 13600, 20, 'Payé', '11111111-1111-4111-8111-111111111111'),
  ('c4000000-0000-4000-8000-000000000003', null, '10700000-0000-4000-8000-000000000304', null, 1, 'Peintures (commande)', 7900, 20, 'Engagé', '11111111-1111-4111-8111-111111111111'),
  -- Opérations (proposées par le développement)
  (null, '0b000000-0000-4000-8000-000000000010', null, null, 20, 'Diagnostics complets avant achat', 650, 20, 'Payé', '22222222-2222-4222-8222-222222222222'),
  (null, '0b000000-0000-4000-8000-000000000015', null, null, 6, 'Géomètre : plan de division', 1400, 20, 'Engagé', '22222222-2222-4222-8222-222222222222')
) as d (ch, op, lot, fourn, age, libelle, ht, taux, statut, par);

-- La dépense en attente de validation (proposée depuis le chantier par l'exécution) :
insert into public.depenses (chantier_id, lot_id, fournisseur_id, date_depense, libelle, montant_ht, tva, statut, proposee_par, created_at)
values ('c4000000-0000-4000-8000-000000000002', '10700000-0000-4000-8000-000000000203', 'c0000000-0000-4000-8000-000000000046',
        current_date, 'Faïence de remplacement (teinte sable)', 2400, 480, 'Engagé', '33333333-3333-4333-8333-333333333333',
        now() - interval '2 hours');

insert into public.factures (id, ref, chantier_id, client_id, type, montant_ht, montant_ttc, emise_le, echeance, statut) values
  ('fa000000-0000-4000-8000-000000000001', 'FA-001', 'c4000000-0000-4000-8000-000000000002', 'c0000000-0000-4000-8000-000000000031', 'Acompte', 20400, 22440, current_date - 45, current_date - 35, 'Payée'),
  ('fa000000-0000-4000-8000-000000000002', 'FA-002', 'c4000000-0000-4000-8000-000000000002', 'c0000000-0000-4000-8000-000000000031', 'Situation', 17000, 18700, current_date - 10, current_date + 20, 'Émise'),
  ('fa000000-0000-4000-8000-000000000003', 'FA-003', 'c4000000-0000-4000-8000-000000000003', 'c0000000-0000-4000-8000-000000000032', 'Acompte', 13200, 14520, current_date - 25, current_date - 15, 'Payée'),
  ('fa000000-0000-4000-8000-000000000004', 'FA-004', 'c4000000-0000-4000-8000-000000000003', 'c0000000-0000-4000-8000-000000000032', 'Situation', 13200, 14520, current_date - 5, current_date + 25, 'Partiellement payée');

insert into public.encaissements (facture_id, date_encaissement, montant, moyen) values
  ('fa000000-0000-4000-8000-000000000001', current_date - 41, 22440, 'Virement'),
  ('fa000000-0000-4000-8000-000000000003', current_date - 22, 14520, 'Virement'),
  ('fa000000-0000-4000-8000-000000000004', current_date - 2, 7000, 'Chèque');

-- -----------------------------------------------------------------------------
-- 7. Devis, bibliothèque de prix, relances
-- -----------------------------------------------------------------------------
insert into public.bibliotheque_prix (lot, designation, unite, cout_unitaire, prix_vente_ht) values
  ('Démolition', 'Dépose de cloison en plâtre', 'm²', 14, 25),
  ('Démolition', 'Évacuation des gravats (benne 10 m³)', 'u', 420, 650),
  ('Plomberie', 'Création d''un point d''eau complet', 'u', 380, 620),
  ('Plomberie', 'Douche à l''italienne (receveur à carreler)', 'u', 1400, 2300),
  ('Électricité', 'Tableau électrique neuf 3 rangées', 'u', 900, 1500),
  ('Électricité', 'Point lumineux ou prise', 'u', 60, 110),
  ('Plâtrerie', 'Cloison placo 72/48 isolée', 'm²', 38, 65),
  ('Carrelage', 'Pose de carrelage grand format', 'm²', 42, 75),
  ('Peinture', 'Peinture murs et plafonds (2 couches)', 'm²', 14, 28),
  ('Cuisine', 'Pose d''une cuisine équipée', 'ml', 220, 380);

insert into public.devis (id, ref, lead_id, chantier_id, version, date_devis, objet, statut, tva_taux, conditions_paiement, acompte_pct, envoye_le, accepte_le) values
  ('de000000-0000-4000-8000-000000000001', 'DV-001', '1e000000-0000-4000-8000-000000000006', null, 1, current_date - 9, 'Remise en état avant revente', 'Envoyé', 10, '30 % à la commande, solde à la réception', 30, now() - interval '9 days', null),
  ('de000000-0000-4000-8000-000000000002', 'DV-002', '1e000000-0000-4000-8000-000000000007', null, 1, current_date - 12, 'Aménagement du local commercial', 'Envoyé', 20, '30 % à la commande, 40 % à mi-chantier, solde à la réception', 30, now() - interval '12 days', null),
  ('de000000-0000-4000-8000-000000000003', 'DV-003', '1e000000-0000-4000-8000-000000000008', null, 2, current_date - 4, 'Extension et terrasse', 'Envoyé', 10, '30 % à la commande, situations mensuelles', 30, now() - interval '4 days', null),
  ('de000000-0000-4000-8000-000000000004', 'DV-004', '1e000000-0000-4000-8000-000000000009', 'c4000000-0000-4000-8000-000000000002', 1, current_date - 48, 'Salle de bain et cuisine', 'Accepté', 10, '30 % à la commande, situations, solde à la réception', 30, now() - interval '48 days', now() - interval '45 days');

insert into public.lignes_devis (devis_id, ordre, lot, designation, quantite, unite, prix_unitaire_ht, cout_unitaire) values
  ('de000000-0000-4000-8000-000000000004', 1, 'Démolition', 'Dépose salle de bain et cuisine', 1, 'forfait', 5200, 3600),
  ('de000000-0000-4000-8000-000000000004', 2, 'Plomberie', 'Réseaux d''eau et évacuations', 1, 'forfait', 14800, 11000),
  ('de000000-0000-4000-8000-000000000004', 3, 'Salle de bain', 'Douche à l''italienne, faïence, meuble vasque', 1, 'forfait', 20000, 14000),
  ('de000000-0000-4000-8000-000000000004', 4, 'Cuisine', 'Fourniture et pose de la cuisine', 1, 'forfait', 22500, 15000),
  ('de000000-0000-4000-8000-000000000004', 5, 'Peinture', 'Peintures salle de bain et cuisine', 1, 'forfait', 5500, 4000),
  ('de000000-0000-4000-8000-000000000001', 1, 'Peinture', 'Peinture murs et plafonds (2 couches)', 520, 'm²', 28, 14),
  ('de000000-0000-4000-8000-000000000001', 2, 'Carrelage', 'Pose de carrelage grand format', 180, 'm²', 75, 42),
  ('de000000-0000-4000-8000-000000000001', 3, 'Électricité', 'Points lumineux et prises', 60, 'u', 110, 60),
  ('de000000-0000-4000-8000-000000000002', 1, 'Démolition', 'Curage du local', 1, 'forfait', 4500, 3200),
  ('de000000-0000-4000-8000-000000000002', 2, 'Plâtrerie', 'Cloisons et faux plafonds', 1, 'forfait', 16000, 12000),
  ('de000000-0000-4000-8000-000000000002', 3, 'Électricité', 'Mise aux normes du local recevant du public', 1, 'forfait', 18000, 14000),
  ('de000000-0000-4000-8000-000000000002', 4, 'Peinture', 'Peinture murs et plafonds (2 couches)', 380, 'm²', 28, 14),
  ('de000000-0000-4000-8000-000000000002', 5, 'Sols', 'Sol PVC à usage commercial', 1, 'forfait', 12860, 12480),
  ('de000000-0000-4000-8000-000000000003', 1, 'Gros œuvre', 'Fondations et élévation de l''extension', 1, 'forfait', 58000, 43000),
  ('de000000-0000-4000-8000-000000000003', 2, 'Charpente', 'Charpente et couverture', 1, 'forfait', 26000, 19000),
  ('de000000-0000-4000-8000-000000000003', 3, 'Menuiseries', 'Baies vitrées aluminium', 3, 'u', 4200, 3200),
  ('de000000-0000-4000-8000-000000000003', 4, 'Terrasse', 'Terrasse en bois exotique', 45, 'm²', 180, 120),
  ('de000000-0000-4000-8000-000000000003', 5, 'Électricité', 'Électricité de l''extension', 1, 'forfait', 9300, 6900),
  ('de000000-0000-4000-8000-000000000003', 6, 'Finitions', 'Plâtrerie et peintures', 1, 'forfait', 25000, 18100);

-- Visite technique de RV-004 (les 23 points sont créés par la base), en partie remplie.
insert into public.visites_techniques (id, lead_id, date_visite, realisee_par, conclusion, synthese) values
  ('7a000000-0000-4000-8000-000000000004', '1e000000-0000-4000-8000-000000000004', now() - interval '30 hours',
   '22222222-2222-4222-8222-222222222222', 'Devis',
   'Rénovation de la salle de bain et de la cuisine. Électricité à reprendre entièrement ; prévoir un sondage du plancher de la salle de bain.');
update public.lignes_visite l set reponse = v.reponse, risque = v.risque, action = v.action
from (values
  (1, 'Salle de bain complète et cuisine ouverte, finitions milieu de gamme.', null, null),
  (2, 'Entre 35 et 50 k€, décision du couple sous 15 jours.', null, null),
  (4, '3e étage sans ascenseur, stationnement difficile.', 'Moyen', 'Prévoir monte-matériaux'),
  (9, 'Tableau ancien sans différentiel 30 mA.', 'Élevé', 'Reprise complète du tableau et des circuits'),
  (10, 'Évacuations en fonte, pression correcte.', 'Faible', 'Remplacer les évacuations de la salle de bain'),
  (12, 'Traces d''humidité sous la baignoire.', 'Moyen', 'Sondage du plancher avant démarrage'),
  (15, 'Cuisine à déplacer côté fenêtre (3,2 ml).', null, 'Créer les arrivées et l''évacuation')
) as v(ordre, reponse, risque, action)
where l.visite_id = '7a000000-0000-4000-8000-000000000004' and l.ordre = v.ordre;

-- Les relances des devis envoyés sont créées par le déclencheur relances_devis (J+1, J+4, J+10) ;
-- les plus anciennes sont marquées faites pour la démonstration.
update public.relances set statut = 'Faite' where objet_type = 'devis' and date_prevue < current_date - 3;
insert into public.relances (objet_type, objet_id, date_prevue, modele, statut, texte, responsable_id) values
  ('agence', (select id from public.agences where ref = 'AG-003'), current_date, 'Relance agence J+3', 'À faire',
   (select private.remplir_modele('relance_agence', c.prenom, a.ref, a.ville) from public.agences a join public.contacts c on c.id = a.contact_id where a.ref = 'AG-003'), '22222222-2222-4222-8222-222222222222'),
  ('agence', (select id from public.agences where ref = 'AG-004'), current_date, 'Relance agence J+3', 'À faire',
   (select private.remplir_modele('relance_agence', c.prenom, a.ref, a.ville) from public.agences a join public.contacts c on c.id = a.contact_id where a.ref = 'AG-004'), '22222222-2222-4222-8222-222222222222');

insert into public.interactions (contact_id, objet_type, objet_id, type, date_interaction, resume, resultat, created_by) values
  ('c0000000-0000-4000-8000-000000000002', 'operation', '0b000000-0000-4000-8000-000000000001', 'Appel', now() - interval '1 day', 'Présentation du 3 pièces vue mer', 'Visite possible jeudi', '22222222-2222-4222-8222-222222222222'),
  ('c0000000-0000-4000-8000-000000000001', 'agence', (select id from public.agences where ref = 'AG-001'), 'Rendez-vous', now() - interval '3 days', 'Point mensuel sur les mandats', 'Deux biens à venir en janvier', '22222222-2222-4222-8222-222222222222'),
  ('c0000000-0000-4000-8000-000000000031', 'lead', '1e000000-0000-4000-8000-000000000005', 'Visite', now() - interval '5 days', 'Visite technique du 3 pièces', 'Devis attendu sous 72 h', '22222222-2222-4222-8222-222222222222'),
  -- Phase 2 : l'agence Roquebrune Conseil a apporté IM-008 (fiche contact et onglet Contacts).
  ('c0000000-0000-4000-8000-000000000014', 'operation', '0b000000-0000-4000-8000-000000000008', 'Visite', now() - interval '20 days', 'Visite du 3 pièces vue baie avec Lucas', 'Vendeur ouvert à une offre autour de 395 000 €', '22222222-2222-4222-8222-222222222222'),
  ('c0000000-0000-4000-8000-000000000014', 'operation', '0b000000-0000-4000-8000-000000000008', 'Appel', now() - interval '6 days', 'Offre de 395 000 € transmise au vendeur', 'Offre acceptée, compromis à caler chez le notaire', '11111111-1111-4111-8111-111111111111');

-- -----------------------------------------------------------------------------
-- 8. Pilotage : 2 semaines de comptes rendus, objectifs du mois
-- -----------------------------------------------------------------------------
insert into public.comptes_rendus (profil_id, date_cr, appels, contacts_utiles, biens_recus, analyses, visites, devis,
                                   relances, signatures, meilleure_opportunite, blocages, priorites, texte, statut)
select
  p.id, d::date,
  case when p.role = 'developpement' then 12 + (extract(doy from d)::int * 7) % 11 else 2 + extract(doy from d)::int % 3 end,
  case when p.role = 'developpement' then 4 + extract(doy from d)::int % 5 else 1 end,
  case when p.role = 'developpement' then extract(doy from d)::int % 4 else 0 end,
  case when p.role = 'developpement' then 1 + extract(doy from d)::int % 3 else 0 end,
  case when p.role = 'developpement' then extract(doy from d)::int % 2 else 0 end,
  case when p.role = 'developpement' then extract(doy from d)::int % 2 else 0 end,
  case when p.role = 'developpement' then 3 + extract(doy from d)::int % 4 else 0 end,
  case when p.role = 'developpement' and extract(doy from d)::int % 7 = 0 then 1 else 0 end,
  case when p.role = 'developpement' then (array['IM-001 : 3 pièces vue mer à Antibes', 'IM-015 : division à Golfe-Juan', 'RV-008 : extension à Mougins'])[1 + extract(doy from d)::int % 3]
       else (array['CH-001 : faux plafonds terminés', 'CH-002 : évacuation remplacée', 'CH-001 : carrelage démarré'])[1 + extract(doy from d)::int % 3] end,
  case when extract(doy from d)::int % 4 = 0 then 'Attente de documents de copropriété' else null end,
  case when p.role = 'developpement' then array['Relancer les agences partenaires', 'Visiter IM-001', 'Finaliser le devis RV-005']
       else array['Réceptionner la faïence', 'Contrôler les faux plafonds', 'Préparer la pose de cuisine'] end,
  null,
  'Envoyé'
from public.profiles p
cross join generate_series(current_date - 14, current_date - 1, interval '1 day') as d
where p.role in ('developpement', 'execution') and extract(isodow from d) < 6;

insert into public.objectifs (profil_id, date_debut, date_fin, indicateur, cible)
select '22222222-2222-4222-8222-222222222222'::uuid, date_trunc('month', current_date)::date,
       (date_trunc('month', current_date) + interval '1 month - 1 day')::date, i, c
from (values ('appels', 300), ('visites', 12), ('analyses', 25), ('devis', 6), ('signatures', 2)) as o (i, c);
insert into public.objectifs (profil_id, date_debut, date_fin, indicateur, cible) values
  (null, date_trunc('month', current_date)::date, (date_trunc('month', current_date) + interval '1 month - 1 day')::date, 'operations_achetees', 1),
  (null, date_trunc('month', current_date)::date, (date_trunc('month', current_date) + interval '1 month - 1 day')::date, 'chiffre_affaires_ht', 120000);

-- Photos de démonstration : des dessins (supabase/photos-demo), pas de vraies photos.
insert into public.medias (bucket_path, miniature_path, objet_type, objet_id, chantier_id, lot_id,
                           legende, zone, etiquette, pris_le, auteur_id)
select 'chantiers/' || ch || '/' || f || '.jpg', 'chantiers/' || ch || '/' || f || '-mini.jpg',
       'chantier', ch::uuid, ch::uuid, lot::uuid, legende, zone, etiquette,
       now() - make_interval(hours => h), '33333333-3333-4333-8333-333333333333'::uuid
from (values
  ('c4000000-0000-4000-8000-000000000001', 'demo-sejour-avant', '10700000-0000-4000-8000-000000000101', 'Séjour avant travaux', 'Séjour', 'Avant', 720),
  ('c4000000-0000-4000-8000-000000000001', 'demo-sejour-pendant', '10700000-0000-4000-8000-000000000101', 'Cloison du séjour déposée', 'Séjour', 'Pendant', 500),
  ('c4000000-0000-4000-8000-000000000001', 'demo-cuisine-saignees', '10700000-0000-4000-8000-000000000103', 'Saignées électriques de la cuisine', 'Cuisine', 'Pendant', 30),
  ('c4000000-0000-4000-8000-000000000002', 'demo-sdb-avant', '10700000-0000-4000-8000-000000000203', 'Salle de bain d''origine', 'Salle de bain', 'Avant', 960),
  ('c4000000-0000-4000-8000-000000000002', 'demo-sdb-apres', '10700000-0000-4000-8000-000000000203', 'Douche à l''italienne posée', 'Salle de bain', 'Après', 5),
  ('c4000000-0000-4000-8000-000000000002', 'demo-cuisine-meubles', '10700000-0000-4000-8000-000000000204', 'Meubles bas de la cuisine posés', 'Cuisine', 'Pendant', 26),
  ('c4000000-0000-4000-8000-000000000003', 'demo-entree-ragreage', '10700000-0000-4000-8000-000000000303', 'Ragréage de l''entrée avant carrelage', 'Entrée', 'Pendant', 20),
  ('c4000000-0000-4000-8000-000000000003', 'demo-chambre-avant', '10700000-0000-4000-8000-000000000304', 'Chambre avant peinture', 'Chambre', 'Avant', 400)
) as p (ch, f, lot, legende, zone, etiquette, h);

-- -----------------------------------------------------------------------------
-- 9. Fil d'activité : on remplace le journal technique du chargement par une
--    semaine d'activité réaliste (auteurs et heures variés).
-- -----------------------------------------------------------------------------
truncate public.journal_activite;
insert into public.journal_activite (table_name, record_id, ref, action, resume, auteur, created_at) values
  ('depenses', null, 'CH-002', 'Création', 'Dépense proposée : faïence de remplacement', '33333333-3333-4333-8333-333333333333', now() - interval '2 hours'),
  ('problemes', null, 'CH-003', 'Création', 'Problème signalé : chape à reprendre', '11111111-1111-4111-8111-111111111111', now() - interval '1 day'),
  ('operations', '0b000000-0000-4000-8000-000000000001', 'IM-001', 'Création', 'Nouvelle opération : 3 pièces vue mer, Antibes', '22222222-2222-4222-8222-222222222222', now() - interval '1 day 3 hours'),
  ('taches', null, 'CH-001', 'Modification', 'Statut : À faire → En cours (carrelage)', '33333333-3333-4333-8333-333333333333', now() - interval '2 days'),
  ('leads_renovation', '1e000000-0000-4000-8000-000000000004', 'RV-004', 'Modification', 'Étape : Visite planifiée → Visite faite', '22222222-2222-4222-8222-222222222222', now() - interval '2 days 5 hours'),
  ('problemes', null, 'CH-002', 'Création', 'Problème signalé : faïence dans la mauvaise teinte', '33333333-3333-4333-8333-333333333333', now() - interval '3 days'),
  ('devis', 'de000000-0000-4000-8000-000000000003', 'DV-003', 'Modification', 'Statut : Brouillon → Envoyé', '22222222-2222-4222-8222-222222222222', now() - interval '4 days'),
  ('operations', '0b000000-0000-4000-8000-000000000007', 'IM-007', 'Modification', 'Statut : Visité → Offre faite', '11111111-1111-4111-8111-111111111111', now() - interval '5 days'),
  ('operations', '0b000000-0000-4000-8000-000000000008', 'IM-008', 'Modification', 'Statut : Offre faite → Offre acceptée', '11111111-1111-4111-8111-111111111111', now() - interval '6 days'),
  ('operations', '0b000000-0000-4000-8000-000000000008', 'IM-008', 'Modification', 'Statut : Visité → Offre faite', '11111111-1111-4111-8111-111111111111', now() - interval '9 days'),
  ('operations', '0b000000-0000-4000-8000-000000000008', 'IM-008', 'Création', 'Nouvelle opération : 3 pièces vue baie, Roquebrune-Cap-Martin', '22222222-2222-4222-8222-222222222222', now() - interval '25 days'),
  ('taches', null, 'CH-001', 'Modification', 'Statut : En cours → Terminée (électricité)', '33333333-3333-4333-8333-333333333333', now() - interval '8 days');

-- -----------------------------------------------------------------------------
-- 10. Compteurs des références : alignés sur les références saisies ci-dessus
-- -----------------------------------------------------------------------------
insert into private.compteurs (prefixe, valeur)
select split_part(ref, '-', 1), max(split_part(ref, '-', 2)::int)
from (
  select ref from public.operations union all select ref from public.leads_renovation
  union all select ref from public.chantiers union all select ref from public.agences
  union all select ref from public.sous_traitants union all select ref from public.devis
  union all select ref from public.factures
) r
where ref is not null
group by 1
on conflict (prefixe) do update set valeur = excluded.valeur;

-- -----------------------------------------------------------------------------
-- Photos d'annonce de démonstration (dessins) : elles servent de vignette dans
-- la liste et le kanban. La façade de IM-001 est choisie comme couverture.
insert into public.medias (bucket_path, miniature_path, objet_type, objet_id, legende, tags, created_at, pris_le, auteur_id)
select 'operations/' || op || '/' || f || '.jpg', 'operations/' || op || '/' || f || '-mini.jpg',
       'operation', op::uuid, legende, tags, now() - make_interval(hours => h), now() - make_interval(hours => h),
       '22222222-2222-4222-8222-222222222222'::uuid
from (values
  ('0b000000-0000-4000-8000-000000000001', 'annonce-sejour', 'Séjour avec vue mer (annonce)', '{}'::text[], 200),
  ('0b000000-0000-4000-8000-000000000001', 'annonce-facade', 'Façade de la résidence', '{couverture}'::text[], 190),
  ('0b000000-0000-4000-8000-000000000002', 'annonce-facade', 'Façade sur rue', '{}'::text[], 180),
  ('0b000000-0000-4000-8000-000000000003', 'annonce-facade', 'Maison de ville côté rue', '{}'::text[], 170),
  ('0b000000-0000-4000-8000-000000000003', 'annonce-jardin', 'Le jardin', '{}'::text[], 160),
  ('0b000000-0000-4000-8000-000000000004', 'annonce-facade', 'Résidence et terrasses', '{}'::text[], 150),
  ('0b000000-0000-4000-8000-000000000005', 'annonce-facade', 'Villa et piscine', '{}'::text[], 140),
  ('0b000000-0000-4000-8000-000000000006', 'annonce-facade', 'Maison de village', '{}'::text[], 130),
  ('0b000000-0000-4000-8000-000000000007', 'annonce-facade', 'Immeuble près de la plage', '{}'::text[], 120),
  ('0b000000-0000-4000-8000-000000000008', 'annonce-facade', 'Immeuble vue baie', '{}'::text[], 110),
  ('0b000000-0000-4000-8000-000000000010', 'annonce-facade', 'Maison avec piscine', '{}'::text[], 100)
) as p (op, f, legende, tags, h);

-- 11. IM-010 est achetée : son chantier est créé comme le ferait l'application
--     (règle « Acheté → chantier », migration 000013), avec les lots types.
-- -----------------------------------------------------------------------------
select private.chantier_depuis_operation('0b000000-0000-4000-8000-000000000010');

-- -----------------------------------------------------------------------------
-- 12. Argent (phase 7b) : comptes, soldes datés, financements, mouvements prévus.
--     Montants et banques FICTIFS. Les vrais chiffres se saisissent en ligne (D-074).
-- -----------------------------------------------------------------------------
insert into public.contacts (id, type, societe, nom, prenom, telephone, email, ville, tags) values
  ('c0000000-0000-4000-8000-0000000000a1', 'investisseur', 'Famille Ravel', 'Ravel', 'Hélène', '06 70 00 00 01', 'helene.ravel@exemple.example', 'Cannes', '{investisseur}'),
  ('c0000000-0000-4000-8000-0000000000a2', 'investisseur', null, 'Fontaine', 'Gérard', '06 70 00 00 02', 'gerard.fontaine@exemple.example', 'Antibes', '{investisseur}'),
  ('c0000000-0000-4000-8000-0000000000a3', 'investisseur', 'Club Riviera Invest', 'Marchetti', 'Paul', '06 70 00 00 03', 'paul.marchetti@exemple.example', 'Monaco', '{investisseur,club}');

insert into public.comptes_bancaires (id, societe_id, nom, banque, fin_iban, ordre)
select c.id::uuid, s.id, c.nom, c.banque, c.fin, c.ordre
from (values
  ('cb000000-0000-4000-8000-000000000001', 'AM INVEST', 'Compte courant', 'Banque du Littoral', '4821', 10),
  ('cb000000-0000-4000-8000-000000000002', 'AM INVEST', 'Compte travaux', 'Banque du Littoral', '0937', 20),
  ('cb000000-0000-4000-8000-000000000003', 'Cargnoni Immobilier', 'Compte courant', 'Banque de la Riviera', '5510', 10),
  ('cb000000-0000-4000-8000-000000000004', 'Société de rénovation', 'Compte courant', 'Banque du Littoral', '7702', 10)
) as c (id, societe, nom, banque, fin, ordre)
join public.societes s on s.nom = c.societe;

insert into public.soldes_bancaires (compte_id, date_solde, montant, note, created_by) values
  ('cb000000-0000-4000-8000-000000000001', current_date - 20, 142000, null, '11111111-1111-4111-8111-111111111111'),
  ('cb000000-0000-4000-8000-000000000001', current_date - 9, 128500, null, '11111111-1111-4111-8111-111111111111'),
  ('cb000000-0000-4000-8000-000000000001', current_date - 2, 118300, 'Relevé de la banque en ligne', '11111111-1111-4111-8111-111111111111'),
  -- Plus de 7 jours : signalé « à actualiser ».
  ('cb000000-0000-4000-8000-000000000002', current_date - 12, 24800, null, '11111111-1111-4111-8111-111111111111'),
  ('cb000000-0000-4000-8000-000000000003', current_date - 1, 86200, null, '11111111-1111-4111-8111-111111111111'),
  ('cb000000-0000-4000-8000-000000000004', current_date - 3, 31400, null, '11111111-1111-4111-8111-111111111111');

-- La vente d'IM-012 est prévue dans 24 jours (acte chez le notaire).
update public.operations set date_vente = current_date + 24 where ref = 'IM-012';

insert into public.financements (operation_id, contact_id, type, libelle, montant, taux_annuel_pct, date_debut, echeance, ordre_remboursement, statut, notes, created_by)
select ('0b000000-0000-4000-8000-0000000000' || f.op)::uuid, f.contact::uuid, f.type, f.libelle, f.montant, f.taux,
       current_date + f.debut, current_date + f.fin, f.ordre, f.statut, f.notes, '11111111-1111-4111-8111-111111111111'::uuid
from (values
  ('09', 'c0000000-0000-4000-8000-000000000044', 'Prêt bancaire', 'Prêt Banque du Littoral', 350000, 4.1, 45, 410, 1, 'À vérifier', 'Offre de prêt attendue avant la fin des conditions suspensives.'),
  ('09', null, 'Apport', 'Apport des associés', 120000, null, 45, null, null, 'Connu', null),
  ('10', 'c0000000-0000-4000-8000-000000000044', 'Prêt bancaire', 'Prêt Banque du Littoral', 560000, 3.8, -36, 329, 1, 'Signé', null),
  ('10', null, 'Apport', 'Apport des associés', 160000, null, -36, null, null, 'Signé', null),
  ('11', 'c0000000-0000-4000-8000-000000000044', 'Prêt bancaire', 'Prêt Banque du Littoral', 364000, 3.9, -84, 281, 1, 'Signé', null),
  ('11', 'c0000000-0000-4000-8000-0000000000a2', 'Compte courant d''associé', 'Compte courant de Gérard Fontaine', 60000, 5, -84, 20, 2, 'Signé', 'Remboursé avant la fin des travaux, comme convenu.'),
  ('12', 'c0000000-0000-4000-8000-0000000000a1', 'Prêt investisseur', 'Prêt de la famille Ravel', 200000, 7, -200, 24, 1, 'Signé', 'Remboursé le jour de la vente.'),
  ('12', null, 'Apport', 'Apport des associés', 95000, null, -200, null, null, 'Signé', null)
) as f (op, contact, type, libelle, montant, taux, debut, fin, ordre, statut, notes);

insert into public.mouvements_prevus (societe_id, sens, libelle, montant, date_prevue, created_by)
select s.id, m.sens, m.libelle, m.montant, current_date + m.j, '11111111-1111-4111-8111-111111111111'::uuid
from (values
  ('AM INVEST', 'Sortie', 'Honoraires de l''expert-comptable', 2400, 5),
  ('AM INVEST', 'Sortie', 'Acompte de TVA sur marge', 18500, 12),
  ('Cargnoni Immobilier', 'Sortie', 'Loyer du bureau', 1800, 3),
  ('Cargnoni Immobilier', 'Sortie', 'Taxe foncière IM-011', 2900, 15),
  ('Société de rénovation', 'Sortie', 'Salaires de décembre', 14600, 18),
  ('Société de rénovation', 'Sortie', 'Charges sociales', 6200, 22),
  ('Société de rénovation', 'Entrée', 'Acompte d''un nouveau client', 12000, 7)
) as m (societe, sens, libelle, montant, j)
join public.societes s on s.nom = m.societe;

-- Réel saisi sur les opérations achetées, résultat figé sur l'opération vendue (D-078).
update public.operations set prix_achat_reel = 675000, frais_notaire_reels = 20250 where ref = 'IM-010';
update public.operations set prix_achat_reel = 452000, frais_notaire_reels = 13600 where ref = 'IM-011';
update public.operations
set prix_achat_reel = 242000, frais_notaire_reels = 7300,
    revente_reelle = revente_fai - 6000, frais_vente_reels = round((revente_fai - 6000) * 0.03)
where ref = 'IM-013';
update public.operations
set cloture_benefice = revente_reelle - frais_vente_reels - (prix_achat_reel + frais_notaire_reels + coalesce(travaux, 0) + coalesce(portage, 0) + coalesce(financement, 0)),
    cloture_marge_pct = round(
      100 * (revente_reelle - frais_vente_reels - (prix_achat_reel + frais_notaire_reels + coalesce(travaux, 0) + coalesce(portage, 0) + coalesce(financement, 0)))
      / (prix_achat_reel + frais_notaire_reels + coalesce(travaux, 0) + coalesce(portage, 0) + coalesce(financement, 0)), 2),
    cloture_le = date_vente
where ref = 'IM-013';

-- -----------------------------------------------------------------------------
-- 13. Partenaires (phase 7c) : engagements des investisseurs, conformité des
--     sous-traitants. Données FICTIVES.
-- -----------------------------------------------------------------------------
insert into public.engagements_investisseurs (contact_id, societe_id, operation_id, montant, taux_annuel_pct, niveau,
                                              prochaine_etape, prochaine_date, financement_id, notes, created_by)
select e.contact::uuid,
       (select s.id from public.societes s where s.nom = e.societe),
       case when e.op is null then null else ('0b000000-0000-4000-8000-0000000000' || e.op)::uuid end,
       e.montant, e.taux, e.niveau, e.etape, current_date + e.j,
       (select f.id from public.financements f
        where e.niveau = 'Contrat signé' and f.contact_id = e.contact::uuid
          and f.operation_id = ('0b000000-0000-4000-8000-0000000000' || e.op)::uuid),
       e.notes, '11111111-1111-4111-8111-111111111111'::uuid
from (values
  ('c0000000-0000-4000-8000-0000000000a1', null, '12', 200000, 7, 'Contrat signé', 'Remboursement à la vente', 24, 'Contrat signé chez le notaire.'),
  ('c0000000-0000-4000-8000-0000000000a2', null, '11', 60000, 5, 'Contrat signé', null, null, null),
  ('c0000000-0000-4000-8000-0000000000a1', 'AM INVEST', null, 150000, 7, 'Accord verbal', 'Envoyer le projet de contrat', 3, 'Prête à suivre sur la prochaine opération à Cannes.'),
  ('c0000000-0000-4000-8000-0000000000a2', 'AM INVEST', null, 80000, 6, 'Intention', 'Présenter le dossier IM-005', 7, null),
  ('c0000000-0000-4000-8000-0000000000a3', 'Cargnoni Immobilier', null, 250000, 8, 'Intention', 'Rendez-vous de présentation', 10, 'Club de 6 investisseurs, tickets de 25 000 à 100 000 €.'),
  ('c0000000-0000-4000-8000-0000000000a3', null, '08', 120000, 8, 'Accord verbal', 'Valider le taux et la durée', -1, null)
) as e (contact, societe, op, montant, taux, niveau, etape, j, notes);

update public.sous_traitants st
set kbis_expire_le = current_date + d.kbis, rc_pro_expire_le = current_date + d.rc, urssaf_expire_le = current_date + d.urssaf
from (values
  ('ST-001', 60, 200, 120), ('ST-002', 45, 160, 90), ('ST-003', 30, 280, 12), ('ST-004', 75, -5, 150),
  ('ST-005', 50, 330, 100), ('ST-006', 20, 140, 60), ('ST-008', 80, 260, 170), ('ST-009', -10, 190, 40),
  ('ST-010', 65, 350, 140)
) as d (ref, kbis, rc, urssaf)
where st.ref = d.ref;

-- -----------------------------------------------------------------------------
-- 14. Équipe et Ma semaine (phase 7d) : décisions, priorités, revue, qui fait quoi.
--     Données FICTIVES.
-- -----------------------------------------------------------------------------
insert into public.decisions (titre, contexte, operation_id, chantier_id, societe_id, decideur_id, echeance, impact, statut,
                              decision_prise, decidee_le, created_by)
select d.titre, d.contexte,
       (select o.id from public.operations o where o.ref = d.op),
       (select c.id from public.chantiers c where c.ref = d.ch),
       (select s.id from public.societes s where s.nom = d.societe),
       d.decideur::uuid, current_date + d.j, d.impact, d.statut, d.decision,
       case when d.statut = 'Décidée' then current_date + d.j end,
       '11111111-1111-4111-8111-111111111111'::uuid
from (values
  ('Monter l''offre à 395 000 € sur la villa années 70 ?', 'Le vendeur a refusé 370 000 €. À 395 000 €, la marge reste à 16 %.', 'IM-005', null, null,
   '11111111-1111-4111-8111-111111111111', 2, 'Fort', 'Ouverte', null),
  ('Diviser la maison en 3 lots ou revendre en un seul bloc ?', 'La division rapporte 60 000 € de plus mais ajoute 4 mois et un permis.', 'IM-015', null, null,
   '11111111-1111-4111-8111-111111111111', 6, 'Fort', 'Ouverte', null),
  ('Changer de plaquiste sur le chantier Girard ?', 'Deux jours de retard cette semaine ; un autre plaquiste est disponible lundi.', null, 'CH-002', null,
   '11111111-1111-4111-8111-111111111111', 1, 'Moyen', 'Ouverte', null),
  ('Recruter un second chef de chantier au printemps ?', 'Trois chantiers en cours pour une seule personne.', null, null, 'Société de rénovation',
   '22222222-2222-4222-8222-222222222222', 20, 'Moyen', 'Ouverte', null),
  ('Accepter une baisse de 15 000 € sur le 3 pièces rénové ?', 'Un acheteur sérieux, financement accordé.', 'IM-012', null, null,
   '11111111-1111-4111-8111-111111111111', -5, 'Fort', 'Décidée', 'Accepté à 10 000 € de baisse : la marge reste au-dessus de 15 %.'),
  ('Ouvrir un second compte bancaire pour les travaux ?', null, null, null, 'AM INVEST',
   '11111111-1111-4111-8111-111111111111', -12, 'Faible', 'Décidée', 'Oui, à la même banque : compte travaux ouvert.')
) as d (titre, contexte, op, ch, societe, decideur, j, impact, statut, decision);

insert into public.priorites_semaine (semaine, rang, texte, faite, created_by)
select date_trunc('week', current_date)::date, p.rang, p.texte, p.faite, '11111111-1111-4111-8111-111111111111'::uuid
from (values
  (1, 'Lever les conditions suspensives du 2 pièces sur le port', false),
  (2, 'Rattraper les 2 jours de retard du chantier Girard', false),
  (3, 'Présenter le dossier au Club Riviera Invest', true)
) as p (rang, texte, faite);

-- 4 points sur 7 déjà passés en revue cette semaine.
insert into public.revue_coches (semaine, point_id, fait)
select date_trunc('week', current_date)::date, r.id, true
from public.revue_points r
where r.ordre in (10, 20, 30, 50);

insert into public.qui_fait_quoi (activite_id, profil_id, lettre)
select a.id, q.profil::uuid, q.lettre
from (values
  ('Sourcing et agences', '22222222-2222-4222-8222-222222222222', 'R'), ('Sourcing et agences', '11111111-1111-4111-8111-111111111111', 'A'),
  ('Analyse et offres', '22222222-2222-4222-8222-222222222222', 'R'), ('Analyse et offres', '11111111-1111-4111-8111-111111111111', 'A'),
  ('Financement et banques', '11111111-1111-4111-8111-111111111111', 'R'), ('Financement et banques', '22222222-2222-4222-8222-222222222222', 'C'),
  ('Relation investisseurs', '11111111-1111-4111-8111-111111111111', 'R'),
  ('Devis de rénovation', '22222222-2222-4222-8222-222222222222', 'R'), ('Devis de rénovation', '33333333-3333-4333-8333-333333333333', 'C'),
  ('Devis de rénovation', '11111111-1111-4111-8111-111111111111', 'A'),
  ('Suivi des chantiers', '33333333-3333-4333-8333-333333333333', 'R'), ('Suivi des chantiers', '11111111-1111-4111-8111-111111111111', 'A'),
  ('Validation des dépenses', '11111111-1111-4111-8111-111111111111', 'A'), ('Validation des dépenses', '33333333-3333-4333-8333-333333333333', 'C'),
  ('Trésorerie et comptabilité', '11111111-1111-4111-8111-111111111111', 'R'),
  ('Commercialisation', '22222222-2222-4222-8222-222222222222', 'R'), ('Commercialisation', '11111111-1111-4111-8111-111111111111', 'A')
) as q (activite, profil, lettre)
join public.activites_equipe a on a.nom = q.activite;

-- -----------------------------------------------------------------------------
-- 15. Modèles d'opération (phase 7e) : un SPV investisseurs et un accompagnement Club.
--     Données FICTIVES.
-- -----------------------------------------------------------------------------
-- SPV : l'apport de 160 000 € de la maison avec piscine vient de 3 investisseurs et de l'opérateur.
update public.operations set modele = 'SPV investisseurs' where ref = 'IM-010';
insert into public.spv_apports (operation_id, contact_id, montant, verse_le, notes, created_by)
select o.id, a.contact::uuid, a.montant, current_date - 36, a.notes, '11111111-1111-4111-8111-111111111111'::uuid
from public.operations o
cross join (values
  ('c0000000-0000-4000-8000-0000000000a1', 60000, 'Versé à la signature de l''acte.'),
  ('c0000000-0000-4000-8000-0000000000a2', 40000, null),
  ('c0000000-0000-4000-8000-0000000000a3', 30000, null),
  (null, 30000, 'Apport d''AM INVEST, l''opérateur.')
) as a (contact, montant, notes)
where o.ref = 'IM-010';

-- Club : un membre accompagné sur la maison de village (20 % de la marge).
insert into public.contacts (id, type, societe, nom, prenom, telephone, email, ville, tags) values
  ('c0000000-0000-4000-8000-0000000000a4', 'client', null, 'Mercier', 'Julien', '06 70 00 00 04', 'julien.mercier@exemple.example', 'Mougins', '{club}');
update public.operations
set modele = 'Accompagnement Club', societe_id = (select id from public.societes where nom = 'Club des marchands de biens')
where ref = 'IM-006';
update public.accompagnements_club
set membre_id = 'c0000000-0000-4000-8000-0000000000a4', formule = 'Pourcentage de la marge', pourcentage = 20,
    notes = 'Premier achat-revente du membre ; il finance seul, nous l''accompagnons de bout en bout.'
where operation_id = (select id from public.operations where ref = 'IM-006');
update public.etapes_club e
set statut = case when e.ordre <= 20 then 'Faite' when e.ordre = 30 then 'En cours' else 'À faire' end,
    faite_le = case when e.ordre = 10 then current_date - 30 when e.ordre = 20 then current_date - 10 end,
    date_prevue = case when e.ordre = 30 then current_date + 5 when e.ordre = 40 then current_date + 20 end
where e.operation_id = (select id from public.operations where ref = 'IM-006');

-- 16. Agenda (phase 7f) : rendez-vous à heure fixe de la semaine et du mois.
insert into public.rendez_vous (titre, type, debut, fin, lieu, chantier_id, operation_id, participants, created_by)
select r.titre, r.type,
       (current_date + r.jours + r.debut::time) at time zone 'Europe/Paris',
       (current_date + r.jours + r.fin::time) at time zone 'Europe/Paris',
       r.lieu,
       (select id from public.chantiers where ref = r.chantier),
       (select id from public.operations where ref = r.operation),
       r.participants::uuid[],
       '11111111-1111-4111-8111-111111111111'::uuid
from (values
  ('Appel du notaire : projet d''acte', 'Appel', 0, '17:00', '17:30', null, null, 'IM-005', '{22222222-2222-4222-8222-222222222222}'),
  ('Réunion de chantier hebdomadaire', 'Réunion', 1, '08:30', '09:30', 'Sur place', 'CH-002', null, '{11111111-1111-4111-8111-111111111111,33333333-3333-4333-8333-333333333333}'),
  ('Rendez-vous banque : financement du SPV', 'Rendez-vous', 2, '14:30', '15:30', 'Agence bancaire', null, 'IM-010', '{11111111-1111-4111-8111-111111111111,22222222-2222-4222-8222-222222222222}'),
  ('Visite avec l''architecte', 'Visite', 8, '10:00', '11:30', null, null, 'IM-015', '{22222222-2222-4222-8222-222222222222}'),
  ('Point mensuel entre associés', 'Réunion', 15, '11:00', '12:30', 'Bureau', null, null, '{11111111-1111-4111-8111-111111111111,22222222-2222-4222-8222-222222222222}')
) as r(titre, type, jours, debut, fin, lieu, chantier, operation, participants);
