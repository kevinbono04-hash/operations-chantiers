
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "accompagnements_club": {
                  Row: {
                    "archived_at": string | null,"created_at": string,"created_by": string | null,"formule": string,"honoraires": number | null,"id": string,"membre_id": string | null,"notes": string | null,"operation_id": string,"pourcentage": number | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"formule"?: string,"honoraires"?: number | null,"id"?: string,"membre_id"?: string | null,"notes"?: string | null,"operation_id": string,"pourcentage"?: number | null,"updated_at"?: string
                  }
                  Update: {
                    "archived_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"formule"?: string,"honoraires"?: number | null,"id"?: string,"membre_id"?: string | null,"notes"?: string | null,"operation_id"?: string,"pourcentage"?: number | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "accompagnements_club_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "accompagnements_club_membre_id_fkey"
      columns: ["membre_id"]
isOneToOne: false
      referencedRelation: "contacts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "accompagnements_club_operation_id_fkey"
      columns: ["operation_id"]
isOneToOne: true
      referencedRelation: "operations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "accompagnements_club_operation_id_fkey"
      columns: ["operation_id"]
isOneToOne: true
      referencedRelation: "operations_vue"
      referencedColumns: ["id"]
    }
                  ]
                },"activites_equipe": {
                  Row: {
                    "archived_at": string | null,"created_at": string,"created_by": string | null,"id": string,"nom": string,"ordre": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"id"?: string,"nom": string,"ordre"?: number,"updated_at"?: string
                  }
                  Update: {
                    "archived_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"id"?: string,"nom"?: string,"ordre"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "activites_equipe_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"agences": {
                  Row: {
                    "archived_at": string | null,"contact_id": string,"created_at": string,"created_by": string | null,"date_premier_appel": string | null,"dernier_contact": string | null,"id": string,"nb_biens_transmis": number,"origine": string | null,"prochaine_action": string | null,"prochaine_date": string | null,"ref": string | null,"reseau": string | null,"resultat": string | null,"statut": string,"updated_at": string,"ville": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"contact_id": string,"created_at"?: string,"created_by"?: string | null,"date_premier_appel"?: string | null,"dernier_contact"?: string | null,"id"?: string,"nb_biens_transmis"?: number,"origine"?: string | null,"prochaine_action"?: string | null,"prochaine_date"?: string | null,"ref"?: string | null,"reseau"?: string | null,"resultat"?: string | null,"statut"?: string,"updated_at"?: string,"ville"?: string | null
                  }
                  Update: {
                    "archived_at"?: string | null,"contact_id"?: string,"created_at"?: string,"created_by"?: string | null,"date_premier_appel"?: string | null,"dernier_contact"?: string | null,"id"?: string,"nb_biens_transmis"?: number,"origine"?: string | null,"prochaine_action"?: string | null,"prochaine_date"?: string | null,"ref"?: string | null,"reseau"?: string | null,"resultat"?: string | null,"statut"?: string,"updated_at"?: string,"ville"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "agences_contact_id_fkey"
      columns: ["contact_id"]
isOneToOne: false
      referencedRelation: "contacts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "agences_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"alertes_vues": {
                  Row: {
                    "cle": string,"profil_id": string,"vue_le": string
                  }
                  ComputedFields: never
                  Insert: {
                    "cle": string,"profil_id"?: string,"vue_le"?: string
                  }
                  Update: {
                    "cle"?: string,"profil_id"?: string,"vue_le"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "alertes_vues_profil_id_fkey"
      columns: ["profil_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"bibliotheque_prix": {
                  Row: {
                    "archived_at": string | null,"cout_unitaire": number | null,"created_at": string,"created_by": string | null,"designation": string,"id": string,"lot": string,"prix_vente_ht": number | null,"unite": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"cout_unitaire"?: number | null,"created_at"?: string,"created_by"?: string | null,"designation": string,"id"?: string,"lot": string,"prix_vente_ht"?: number | null,"unite"?: string,"updated_at"?: string
                  }
                  Update: {
                    "archived_at"?: string | null,"cout_unitaire"?: number | null,"created_at"?: string,"created_by"?: string | null,"designation"?: string,"id"?: string,"lot"?: string,"prix_vente_ht"?: number | null,"unite"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "bibliotheque_prix_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"chantiers": {
                  Row: {
                    "adresse": string | null,"archived_at": string | null,"budget": number | null,"client_id": string | null,"created_at": string,"created_by": string | null,"date_debut": string | null,"date_fin_prevue": string | null,"date_fin_reelle": string | null,"demarrage_force": boolean,"devis_ht": number | null,"equipe": (string)[],"id": string,"latitude": number | null,"lead_id": string | null,"longitude": number | null,"nom": string,"operation_id": string | null,"ref": string | null,"responsable_id": string | null,"societe_id": string | null,"statut": string,"updated_at": string,"ville": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "adresse"?: string | null,"archived_at"?: string | null,"budget"?: number | null,"client_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"date_debut"?: string | null,"date_fin_prevue"?: string | null,"date_fin_reelle"?: string | null,"demarrage_force"?: boolean,"devis_ht"?: number | null,"equipe"?: (string)[],"id"?: string,"latitude"?: number | null,"lead_id"?: string | null,"longitude"?: number | null,"nom": string,"operation_id"?: string | null,"ref"?: string | null,"responsable_id"?: string | null,"societe_id"?: string | null,"statut"?: string,"updated_at"?: string,"ville"?: string | null
                  }
                  Update: {
                    "adresse"?: string | null,"archived_at"?: string | null,"budget"?: number | null,"client_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"date_debut"?: string | null,"date_fin_prevue"?: string | null,"date_fin_reelle"?: string | null,"demarrage_force"?: boolean,"devis_ht"?: number | null,"equipe"?: (string)[],"id"?: string,"latitude"?: number | null,"lead_id"?: string | null,"longitude"?: number | null,"nom"?: string,"operation_id"?: string | null,"ref"?: string | null,"responsable_id"?: string | null,"societe_id"?: string | null,"statut"?: string,"updated_at"?: string,"ville"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "chantiers_client_id_fkey"
      columns: ["client_id"]
isOneToOne: false
      referencedRelation: "contacts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "chantiers_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "chantiers_lead_fk"
      columns: ["lead_id"]
isOneToOne: false
      referencedRelation: "leads_renovation"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "chantiers_lead_fk"
      columns: ["lead_id"]
isOneToOne: false
      referencedRelation: "leads_vue"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "chantiers_operation_id_fkey"
      columns: ["operation_id"]
isOneToOne: false
      referencedRelation: "operations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "chantiers_operation_id_fkey"
      columns: ["operation_id"]
isOneToOne: false
      referencedRelation: "operations_vue"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "chantiers_responsable_id_fkey"
      columns: ["responsable_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "chantiers_societe_id_fkey"
      columns: ["societe_id"]
isOneToOne: false
      referencedRelation: "societes"
      referencedColumns: ["id"]
    }
                  ]
                },"comptes_bancaires": {
                  Row: {
                    "archived_at": string | null,"banque": string | null,"created_at": string,"created_by": string | null,"fin_iban": string | null,"id": string,"nom": string,"ordre": number,"societe_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"banque"?: string | null,"created_at"?: string,"created_by"?: string | null,"fin_iban"?: string | null,"id"?: string,"nom": string,"ordre"?: number,"societe_id": string,"updated_at"?: string
                  }
                  Update: {
                    "archived_at"?: string | null,"banque"?: string | null,"created_at"?: string,"created_by"?: string | null,"fin_iban"?: string | null,"id"?: string,"nom"?: string,"ordre"?: number,"societe_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "comptes_bancaires_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "comptes_bancaires_societe_id_fkey"
      columns: ["societe_id"]
isOneToOne: false
      referencedRelation: "societes"
      referencedColumns: ["id"]
    }
                  ]
                },"comptes_rendus": {
                  Row: {
                    "analyses": number,"appels": number,"archived_at": string | null,"biens_recus": number,"blocages": string | null,"contacts_utiles": number,"created_at": string,"created_by": string | null,"date_cr": string,"devis": number,"id": string,"meilleure_opportunite": string | null,"priorites": (string)[],"profil_id": string,"relances": number,"signatures": number,"statut": string,"texte": string | null,"updated_at": string,"visites": number
                  }
                  ComputedFields: never
                  Insert: {
                    "analyses"?: number,"appels"?: number,"archived_at"?: string | null,"biens_recus"?: number,"blocages"?: string | null,"contacts_utiles"?: number,"created_at"?: string,"created_by"?: string | null,"date_cr"?: string,"devis"?: number,"id"?: string,"meilleure_opportunite"?: string | null,"priorites"?: (string)[],"profil_id"?: string,"relances"?: number,"signatures"?: number,"statut"?: string,"texte"?: string | null,"updated_at"?: string,"visites"?: number
                  }
                  Update: {
                    "analyses"?: number,"appels"?: number,"archived_at"?: string | null,"biens_recus"?: number,"blocages"?: string | null,"contacts_utiles"?: number,"created_at"?: string,"created_by"?: string | null,"date_cr"?: string,"devis"?: number,"id"?: string,"meilleure_opportunite"?: string | null,"priorites"?: (string)[],"profil_id"?: string,"relances"?: number,"signatures"?: number,"statut"?: string,"texte"?: string | null,"updated_at"?: string,"visites"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "comptes_rendus_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "comptes_rendus_profil_id_fkey"
      columns: ["profil_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"contacts": {
                  Row: {
                    "archived_at": string | null,"created_at": string,"created_by": string | null,"email": string | null,"id": string,"nom": string,"notes": string | null,"prenom": string | null,"societe": string | null,"tags": (string)[],"telephone": string | null,"type": string,"updated_at": string,"ville": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"email"?: string | null,"id"?: string,"nom": string,"notes"?: string | null,"prenom"?: string | null,"societe"?: string | null,"tags"?: (string)[],"telephone"?: string | null,"type"?: string,"updated_at"?: string,"ville"?: string | null
                  }
                  Update: {
                    "archived_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"email"?: string | null,"id"?: string,"nom"?: string,"notes"?: string | null,"prenom"?: string | null,"societe"?: string | null,"tags"?: (string)[],"telephone"?: string | null,"type"?: string,"updated_at"?: string,"ville"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "contacts_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"decisions": {
                  Row: {
                    "archived_at": string | null,"chantier_id": string | null,"contexte": string | null,"created_at": string,"created_by": string | null,"decidee_le": string | null,"decideur_id": string | null,"decision_prise": string | null,"echeance": string | null,"id": string,"impact": string,"operation_id": string | null,"ref": string | null,"societe_id": string | null,"statut": string,"titre": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"chantier_id"?: string | null,"contexte"?: string | null,"created_at"?: string,"created_by"?: string | null,"decidee_le"?: string | null,"decideur_id"?: string | null,"decision_prise"?: string | null,"echeance"?: string | null,"id"?: string,"impact"?: string,"operation_id"?: string | null,"ref"?: string | null,"societe_id"?: string | null,"statut"?: string,"titre": string,"updated_at"?: string
                  }
                  Update: {
                    "archived_at"?: string | null,"chantier_id"?: string | null,"contexte"?: string | null,"created_at"?: string,"created_by"?: string | null,"decidee_le"?: string | null,"decideur_id"?: string | null,"decision_prise"?: string | null,"echeance"?: string | null,"id"?: string,"impact"?: string,"operation_id"?: string | null,"ref"?: string | null,"societe_id"?: string | null,"statut"?: string,"titre"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "decisions_chantier_id_fkey"
      columns: ["chantier_id"]
isOneToOne: false
      referencedRelation: "chantiers"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "decisions_chantier_id_fkey"
      columns: ["chantier_id"]
isOneToOne: false
      referencedRelation: "chantiers_vue"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "decisions_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "decisions_decideur_id_fkey"
      columns: ["decideur_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "decisions_operation_id_fkey"
      columns: ["operation_id"]
isOneToOne: false
      referencedRelation: "operations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "decisions_operation_id_fkey"
      columns: ["operation_id"]
isOneToOne: false
      referencedRelation: "operations_vue"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "decisions_societe_id_fkey"
      columns: ["societe_id"]
isOneToOne: false
      referencedRelation: "societes"
      referencedColumns: ["id"]
    }
                  ]
                },"depenses": {
                  Row: {
                    "archived_at": string | null,"chantier_id": string | null,"created_at": string,"created_by": string | null,"date_depense": string,"fournisseur_id": string | null,"id": string,"justificatif_media_id": string | null,"libelle": string,"lot_id": string | null,"montant_ht": number,"montant_ttc": number | null,"motif_refus": string | null,"operation_id": string | null,"proposee_par": string | null,"societe_id": string | null,"statut": string,"tva": number,"updated_at": string,"validation_requise": boolean,"validation_statut": string,"validee_le": string | null,"validee_par": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"chantier_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"date_depense"?: string,"fournisseur_id"?: string | null,"id"?: string,"justificatif_media_id"?: string | null,"libelle": string,"lot_id"?: string | null,"montant_ht": number,"montant_ttc"?: never,"motif_refus"?: string | null,"operation_id"?: string | null,"proposee_par"?: string | null,"societe_id"?: string | null,"statut"?: string,"tva"?: number,"updated_at"?: string,"validation_requise"?: boolean,"validation_statut"?: string,"validee_le"?: string | null,"validee_par"?: string | null
                  }
                  Update: {
                    "archived_at"?: string | null,"chantier_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"date_depense"?: string,"fournisseur_id"?: string | null,"id"?: string,"justificatif_media_id"?: string | null,"libelle"?: string,"lot_id"?: string | null,"montant_ht"?: number,"montant_ttc"?: never,"motif_refus"?: string | null,"operation_id"?: string | null,"proposee_par"?: string | null,"societe_id"?: string | null,"statut"?: string,"tva"?: number,"updated_at"?: string,"validation_requise"?: boolean,"validation_statut"?: string,"validee_le"?: string | null,"validee_par"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "depenses_chantier_id_fkey"
      columns: ["chantier_id"]
isOneToOne: false
      referencedRelation: "chantiers"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "depenses_chantier_id_fkey"
      columns: ["chantier_id"]
isOneToOne: false
      referencedRelation: "chantiers_vue"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "depenses_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "depenses_fournisseur_id_fkey"
      columns: ["fournisseur_id"]
isOneToOne: false
      referencedRelation: "contacts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "depenses_justificatif_media_id_fkey"
      columns: ["justificatif_media_id"]
isOneToOne: false
      referencedRelation: "couvertures_operations"
      referencedColumns: ["media_id"]
    },{
      foreignKeyName: "depenses_justificatif_media_id_fkey"
      columns: ["justificatif_media_id"]
isOneToOne: false
      referencedRelation: "medias"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "depenses_lot_id_fkey"
      columns: ["lot_id"]
isOneToOne: false
      referencedRelation: "lots"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "depenses_lot_id_fkey"
      columns: ["lot_id"]
isOneToOne: false
      referencedRelation: "lots_vue"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "depenses_operation_id_fkey"
      columns: ["operation_id"]
isOneToOne: false
      referencedRelation: "operations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "depenses_operation_id_fkey"
      columns: ["operation_id"]
isOneToOne: false
      referencedRelation: "operations_vue"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "depenses_proposee_par_fkey"
      columns: ["proposee_par"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "depenses_societe_id_fkey"
      columns: ["societe_id"]
isOneToOne: false
      referencedRelation: "societes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "depenses_validee_par_fkey"
      columns: ["validee_par"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"devis": {
                  Row: {
                    "accepte_le": string | null,"acompte_pct": number | null,"archived_at": string | null,"chantier_id": string | null,"conditions_paiement": string | null,"created_at": string,"created_by": string | null,"date_devis": string,"envoye_le": string | null,"id": string,"lead_id": string | null,"objet": string | null,"ref": string | null,"statut": string,"tva_taux": number,"type": string,"updated_at": string,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "accepte_le"?: string | null,"acompte_pct"?: number | null,"archived_at"?: string | null,"chantier_id"?: string | null,"conditions_paiement"?: string | null,"created_at"?: string,"created_by"?: string | null,"date_devis"?: string,"envoye_le"?: string | null,"id"?: string,"lead_id"?: string | null,"objet"?: string | null,"ref"?: string | null,"statut"?: string,"tva_taux"?: number,"type"?: string,"updated_at"?: string,"version"?: number
                  }
                  Update: {
                    "accepte_le"?: string | null,"acompte_pct"?: number | null,"archived_at"?: string | null,"chantier_id"?: string | null,"conditions_paiement"?: string | null,"created_at"?: string,"created_by"?: string | null,"date_devis"?: string,"envoye_le"?: string | null,"id"?: string,"lead_id"?: string | null,"objet"?: string | null,"ref"?: string | null,"statut"?: string,"tva_taux"?: number,"type"?: string,"updated_at"?: string,"version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "devis_chantier_id_fkey"
      columns: ["chantier_id"]
isOneToOne: false
      referencedRelation: "chantiers"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "devis_chantier_id_fkey"
      columns: ["chantier_id"]
isOneToOne: false
      referencedRelation: "chantiers_vue"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "devis_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "devis_lead_id_fkey"
      columns: ["lead_id"]
isOneToOne: false
      referencedRelation: "leads_renovation"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "devis_lead_id_fkey"
      columns: ["lead_id"]
isOneToOne: false
      referencedRelation: "leads_vue"
      referencedColumns: ["id"]
    }
                  ]
                },"echeancier_type": {
                  Row: {
                    "archived_at": string | null,"created_at": string,"created_by": string | null,"id": string,"libelle": string,"moment": string,"ordre": number,"pct": number,"type_facture": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"id"?: string,"libelle": string,"moment": string,"ordre"?: number,"pct": number,"type_facture": string,"updated_at"?: string
                  }
                  Update: {
                    "archived_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"id"?: string,"libelle"?: string,"moment"?: string,"ordre"?: number,"pct"?: number,"type_facture"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "echeancier_type_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"encaissements": {
                  Row: {
                    "archived_at": string | null,"created_at": string,"created_by": string | null,"date_encaissement": string,"facture_id": string,"id": string,"montant": number,"moyen": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"date_encaissement"?: string,"facture_id": string,"id"?: string,"montant": number,"moyen"?: string,"updated_at"?: string
                  }
                  Update: {
                    "archived_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"date_encaissement"?: string,"facture_id"?: string,"id"?: string,"montant"?: number,"moyen"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "encaissements_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "encaissements_facture_id_fkey"
      columns: ["facture_id"]
isOneToOne: false
      referencedRelation: "factures"
      referencedColumns: ["id"]
    }
                  ]
                },"engagements_investisseurs": {
                  Row: {
                    "archived_at": string | null,"contact_id": string,"created_at": string,"created_by": string | null,"financement_id": string | null,"id": string,"montant": number,"niveau": string,"notes": string | null,"operation_id": string | null,"prochaine_date": string | null,"prochaine_etape": string | null,"societe_id": string | null,"taux_annuel_pct": number | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"contact_id": string,"created_at"?: string,"created_by"?: string | null,"financement_id"?: string | null,"id"?: string,"montant": number,"niveau"?: string,"notes"?: string | null,"operation_id"?: string | null,"prochaine_date"?: string | null,"prochaine_etape"?: string | null,"societe_id"?: string | null,"taux_annuel_pct"?: number | null,"updated_at"?: string
                  }
                  Update: {
                    "archived_at"?: string | null,"contact_id"?: string,"created_at"?: string,"created_by"?: string | null,"financement_id"?: string | null,"id"?: string,"montant"?: number,"niveau"?: string,"notes"?: string | null,"operation_id"?: string | null,"prochaine_date"?: string | null,"prochaine_etape"?: string | null,"societe_id"?: string | null,"taux_annuel_pct"?: number | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "engagements_investisseurs_contact_id_fkey"
      columns: ["contact_id"]
isOneToOne: false
      referencedRelation: "contacts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "engagements_investisseurs_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "engagements_investisseurs_financement_id_fkey"
      columns: ["financement_id"]
isOneToOne: false
      referencedRelation: "financements"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "engagements_investisseurs_operation_id_fkey"
      columns: ["operation_id"]
isOneToOne: false
      referencedRelation: "operations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "engagements_investisseurs_operation_id_fkey"
      columns: ["operation_id"]
isOneToOne: false
      referencedRelation: "operations_vue"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "engagements_investisseurs_societe_id_fkey"
      columns: ["societe_id"]
isOneToOne: false
      referencedRelation: "societes"
      referencedColumns: ["id"]
    }
                  ]
                },"etapes_club": {
                  Row: {
                    "archived_at": string | null,"created_at": string,"created_by": string | null,"date_prevue": string | null,"faite_le": string | null,"id": string,"livrable": string | null,"nom": string,"operation_id": string,"ordre": number,"statut": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"date_prevue"?: string | null,"faite_le"?: string | null,"id"?: string,"livrable"?: string | null,"nom": string,"operation_id": string,"ordre"?: number,"statut"?: string,"updated_at"?: string
                  }
                  Update: {
                    "archived_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"date_prevue"?: string | null,"faite_le"?: string | null,"id"?: string,"livrable"?: string | null,"nom"?: string,"operation_id"?: string,"ordre"?: number,"statut"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "etapes_club_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "etapes_club_operation_id_fkey"
      columns: ["operation_id"]
isOneToOne: false
      referencedRelation: "operations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "etapes_club_operation_id_fkey"
      columns: ["operation_id"]
isOneToOne: false
      referencedRelation: "operations_vue"
      referencedColumns: ["id"]
    }
                  ]
                },"factures": {
                  Row: {
                    "archived_at": string | null,"chantier_id": string,"client_id": string | null,"created_at": string,"created_by": string | null,"echeance": string | null,"emise_le": string,"id": string,"libelle": string | null,"montant_ht": number,"montant_ttc": number,"ref": string | null,"societe_id": string | null,"statut": string,"type": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"chantier_id": string,"client_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"echeance"?: string | null,"emise_le"?: string,"id"?: string,"libelle"?: string | null,"montant_ht": number,"montant_ttc": number,"ref"?: string | null,"societe_id"?: string | null,"statut"?: string,"type": string,"updated_at"?: string
                  }
                  Update: {
                    "archived_at"?: string | null,"chantier_id"?: string,"client_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"echeance"?: string | null,"emise_le"?: string,"id"?: string,"libelle"?: string | null,"montant_ht"?: number,"montant_ttc"?: number,"ref"?: string | null,"societe_id"?: string | null,"statut"?: string,"type"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "factures_chantier_id_fkey"
      columns: ["chantier_id"]
isOneToOne: false
      referencedRelation: "chantiers"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "factures_chantier_id_fkey"
      columns: ["chantier_id"]
isOneToOne: false
      referencedRelation: "chantiers_vue"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "factures_client_id_fkey"
      columns: ["client_id"]
isOneToOne: false
      referencedRelation: "contacts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "factures_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "factures_societe_id_fkey"
      columns: ["societe_id"]
isOneToOne: false
      referencedRelation: "societes"
      referencedColumns: ["id"]
    }
                  ]
                },"financements": {
                  Row: {
                    "archived_at": string | null,"contact_id": string | null,"created_at": string,"created_by": string | null,"date_debut": string | null,"echeance": string | null,"id": string,"libelle": string,"montant": number,"notes": string | null,"operation_id": string | null,"ordre_remboursement": number | null,"rembourse_le": string | null,"societe_id": string | null,"statut": string,"taux_annuel_pct": number | null,"type": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"contact_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"date_debut"?: string | null,"echeance"?: string | null,"id"?: string,"libelle": string,"montant": number,"notes"?: string | null,"operation_id"?: string | null,"ordre_remboursement"?: number | null,"rembourse_le"?: string | null,"societe_id"?: string | null,"statut"?: string,"taux_annuel_pct"?: number | null,"type": string,"updated_at"?: string
                  }
                  Update: {
                    "archived_at"?: string | null,"contact_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"date_debut"?: string | null,"echeance"?: string | null,"id"?: string,"libelle"?: string,"montant"?: number,"notes"?: string | null,"operation_id"?: string | null,"ordre_remboursement"?: number | null,"rembourse_le"?: string | null,"societe_id"?: string | null,"statut"?: string,"taux_annuel_pct"?: number | null,"type"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "financements_contact_id_fkey"
      columns: ["contact_id"]
isOneToOne: false
      referencedRelation: "contacts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "financements_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "financements_operation_id_fkey"
      columns: ["operation_id"]
isOneToOne: false
      referencedRelation: "operations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "financements_operation_id_fkey"
      columns: ["operation_id"]
isOneToOne: false
      referencedRelation: "operations_vue"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "financements_societe_id_fkey"
      columns: ["societe_id"]
isOneToOne: false
      referencedRelation: "societes"
      referencedColumns: ["id"]
    }
                  ]
                },"interactions": {
                  Row: {
                    "archived_at": string | null,"contact_id": string,"created_at": string,"created_by": string | null,"date_interaction": string,"id": string,"objet_id": string | null,"objet_type": string | null,"resultat": string | null,"resume": string | null,"type": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"contact_id": string,"created_at"?: string,"created_by"?: string | null,"date_interaction"?: string,"id"?: string,"objet_id"?: string | null,"objet_type"?: string | null,"resultat"?: string | null,"resume"?: string | null,"type": string,"updated_at"?: string
                  }
                  Update: {
                    "archived_at"?: string | null,"contact_id"?: string,"created_at"?: string,"created_by"?: string | null,"date_interaction"?: string,"id"?: string,"objet_id"?: string | null,"objet_type"?: string | null,"resultat"?: string | null,"resume"?: string | null,"type"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "interactions_contact_id_fkey"
      columns: ["contact_id"]
isOneToOne: false
      referencedRelation: "contacts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "interactions_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"journal_activite": {
                  Row: {
                    "action": string,"auteur": string | null,"created_at": string,"id": number,"record_id": string | null,"ref": string | null,"resume": string | null,"table_name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"auteur"?: string | null,"created_at"?: string,"id"?: never,"record_id"?: string | null,"ref"?: string | null,"resume"?: string | null,"table_name": string
                  }
                  Update: {
                    "action"?: string,"auteur"?: string | null,"created_at"?: string,"id"?: never,"record_id"?: string | null,"ref"?: string | null,"resume"?: string | null,"table_name"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "journal_activite_auteur_fkey"
      columns: ["auteur"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"journal_chantier": {
                  Row: {
                    "archived_at": string | null,"auteur_id": string | null,"chantier_id": string,"created_at": string,"created_by": string | null,"date_journal": string,"id": string,"meteo": string | null,"presents": string | null,"texte": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"auteur_id"?: string | null,"chantier_id": string,"created_at"?: string,"created_by"?: string | null,"date_journal"?: string,"id"?: string,"meteo"?: string | null,"presents"?: string | null,"texte": string,"updated_at"?: string
                  }
                  Update: {
                    "archived_at"?: string | null,"auteur_id"?: string | null,"chantier_id"?: string,"created_at"?: string,"created_by"?: string | null,"date_journal"?: string,"id"?: string,"meteo"?: string | null,"presents"?: string | null,"texte"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "journal_chantier_auteur_id_fkey"
      columns: ["auteur_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "journal_chantier_chantier_id_fkey"
      columns: ["chantier_id"]
isOneToOne: false
      referencedRelation: "chantiers"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "journal_chantier_chantier_id_fkey"
      columns: ["chantier_id"]
isOneToOne: false
      referencedRelation: "chantiers_vue"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "journal_chantier_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"leads_renovation": {
                  Row: {
                    "adresse": string | null,"archived_at": string | null,"autres_couts": number | null,"besoin": string | null,"budget_estime": number | null,"budget_estime_max": number | null,"client_id": string | null,"created_at": string,"created_by": string | null,"date_lead": string,"date_visite_prevue": string | null,"devis_ht": number | null,"echeance": string | null,"etape": string,"id": string,"main_oeuvre": number | null,"materiaux": number | null,"motif_perte": string | null,"probabilite": number | null,"prochaine_action": string | null,"ref": string | null,"responsable_id": string | null,"segment": string | null,"sous_traitance": number | null,"updated_at": string,"ville": string | null,"visite_faite_le": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "adresse"?: string | null,"archived_at"?: string | null,"autres_couts"?: number | null,"besoin"?: string | null,"budget_estime"?: number | null,"budget_estime_max"?: number | null,"client_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"date_lead"?: string,"date_visite_prevue"?: string | null,"devis_ht"?: number | null,"echeance"?: string | null,"etape"?: string,"id"?: string,"main_oeuvre"?: number | null,"materiaux"?: number | null,"motif_perte"?: string | null,"probabilite"?: number | null,"prochaine_action"?: string | null,"ref"?: string | null,"responsable_id"?: string | null,"segment"?: string | null,"sous_traitance"?: number | null,"updated_at"?: string,"ville"?: string | null,"visite_faite_le"?: string | null
                  }
                  Update: {
                    "adresse"?: string | null,"archived_at"?: string | null,"autres_couts"?: number | null,"besoin"?: string | null,"budget_estime"?: number | null,"budget_estime_max"?: number | null,"client_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"date_lead"?: string,"date_visite_prevue"?: string | null,"devis_ht"?: number | null,"echeance"?: string | null,"etape"?: string,"id"?: string,"main_oeuvre"?: number | null,"materiaux"?: number | null,"motif_perte"?: string | null,"probabilite"?: number | null,"prochaine_action"?: string | null,"ref"?: string | null,"responsable_id"?: string | null,"segment"?: string | null,"sous_traitance"?: number | null,"updated_at"?: string,"ville"?: string | null,"visite_faite_le"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "leads_renovation_client_id_fkey"
      columns: ["client_id"]
isOneToOne: false
      referencedRelation: "contacts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "leads_renovation_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "leads_renovation_responsable_id_fkey"
      columns: ["responsable_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"lignes_devis": {
                  Row: {
                    "archived_at": string | null,"cout_unitaire": number | null,"created_at": string,"created_by": string | null,"designation": string,"devis_id": string,"id": string,"lot": string | null,"ordre": number,"prix_unitaire_ht": number,"quantite": number,"total_ht": number | null,"unite": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"cout_unitaire"?: number | null,"created_at"?: string,"created_by"?: string | null,"designation": string,"devis_id": string,"id"?: string,"lot"?: string | null,"ordre"?: number,"prix_unitaire_ht"?: number,"quantite"?: number,"total_ht"?: never,"unite"?: string,"updated_at"?: string
                  }
                  Update: {
                    "archived_at"?: string | null,"cout_unitaire"?: number | null,"created_at"?: string,"created_by"?: string | null,"designation"?: string,"devis_id"?: string,"id"?: string,"lot"?: string | null,"ordre"?: number,"prix_unitaire_ht"?: number,"quantite"?: number,"total_ht"?: never,"unite"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "lignes_devis_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "lignes_devis_devis_id_fkey"
      columns: ["devis_id"]
isOneToOne: false
      referencedRelation: "devis"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "lignes_devis_devis_id_fkey"
      columns: ["devis_id"]
isOneToOne: false
      referencedRelation: "devis_vue"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "lignes_devis_devis_id_fkey"
      columns: ["devis_id"]
isOneToOne: false
      referencedRelation: "leads_vue"
      referencedColumns: ["devis_courant_id"]
    }
                  ]
                },"lignes_visite": {
                  Row: {
                    "action": string | null,"archived_at": string | null,"created_at": string,"created_by": string | null,"id": string,"ordre": number,"point": string,"reponse": string | null,"responsable_id": string | null,"risque": string | null,"rubrique": string,"updated_at": string,"visite_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "action"?: string | null,"archived_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"id"?: string,"ordre"?: number,"point": string,"reponse"?: string | null,"responsable_id"?: string | null,"risque"?: string | null,"rubrique": string,"updated_at"?: string,"visite_id": string
                  }
                  Update: {
                    "action"?: string | null,"archived_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"id"?: string,"ordre"?: number,"point"?: string,"reponse"?: string | null,"responsable_id"?: string | null,"risque"?: string | null,"rubrique"?: string,"updated_at"?: string,"visite_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "lignes_visite_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "lignes_visite_responsable_id_fkey"
      columns: ["responsable_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "lignes_visite_visite_id_fkey"
      columns: ["visite_id"]
isOneToOne: false
      referencedRelation: "visites_techniques"
      referencedColumns: ["id"]
    }
                  ]
                },"lots": {
                  Row: {
                    "archived_at": string | null,"budget": number | null,"chantier_id": string,"created_at": string,"created_by": string | null,"id": string,"nom": string,"ordre": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"budget"?: number | null,"chantier_id": string,"created_at"?: string,"created_by"?: string | null,"id"?: string,"nom": string,"ordre"?: number,"updated_at"?: string
                  }
                  Update: {
                    "archived_at"?: string | null,"budget"?: number | null,"chantier_id"?: string,"created_at"?: string,"created_by"?: string | null,"id"?: string,"nom"?: string,"ordre"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "lots_chantier_id_fkey"
      columns: ["chantier_id"]
isOneToOne: false
      referencedRelation: "chantiers"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "lots_chantier_id_fkey"
      columns: ["chantier_id"]
isOneToOne: false
      referencedRelation: "chantiers_vue"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "lots_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"lots_revente": {
                  Row: {
                    "acheteur_id": string | null,"archived_at": string | null,"created_at": string,"created_by": string | null,"date_vente": string | null,"frais_vente": number | null,"id": string,"nom": string,"operation_id": string,"ordre": number,"prix_vente_fai": number | null,"statut": string,"surface_m2": number | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "acheteur_id"?: string | null,"archived_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"date_vente"?: string | null,"frais_vente"?: number | null,"id"?: string,"nom": string,"operation_id": string,"ordre"?: number,"prix_vente_fai"?: number | null,"statut"?: string,"surface_m2"?: number | null,"updated_at"?: string
                  }
                  Update: {
                    "acheteur_id"?: string | null,"archived_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"date_vente"?: string | null,"frais_vente"?: number | null,"id"?: string,"nom"?: string,"operation_id"?: string,"ordre"?: number,"prix_vente_fai"?: number | null,"statut"?: string,"surface_m2"?: number | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "lots_revente_acheteur_id_fkey"
      columns: ["acheteur_id"]
isOneToOne: false
      referencedRelation: "contacts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "lots_revente_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "lots_revente_operation_id_fkey"
      columns: ["operation_id"]
isOneToOne: false
      referencedRelation: "operations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "lots_revente_operation_id_fkey"
      columns: ["operation_id"]
isOneToOne: false
      referencedRelation: "operations_vue"
      referencedColumns: ["id"]
    }
                  ]
                },"lots_types": {
                  Row: {
                    "archived_at": string | null,"created_at": string,"created_by": string | null,"id": string,"nom": string,"ordre": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"id"?: string,"nom": string,"ordre"?: number,"updated_at"?: string
                  }
                  Update: {
                    "archived_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"id"?: string,"nom"?: string,"ordre"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "lots_types_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"medias": {
                  Row: {
                    "annotation_path": string | null,"archived_at": string | null,"auteur_id": string | null,"bucket_path": string,"chantier_id": string | null,"created_at": string,"created_by": string | null,"etiquette": string | null,"id": string,"latitude": number | null,"legende": string | null,"longitude": number | null,"lot_id": string | null,"miniature_path": string | null,"objet_id": string,"objet_type": string,"pris_le": string,"tags": (string)[],"type": string,"updated_at": string,"zone": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "annotation_path"?: string | null,"archived_at"?: string | null,"auteur_id"?: string | null,"bucket_path": string,"chantier_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"etiquette"?: string | null,"id"?: string,"latitude"?: number | null,"legende"?: string | null,"longitude"?: number | null,"lot_id"?: string | null,"miniature_path"?: string | null,"objet_id": string,"objet_type": string,"pris_le"?: string,"tags"?: (string)[],"type"?: string,"updated_at"?: string,"zone"?: string | null
                  }
                  Update: {
                    "annotation_path"?: string | null,"archived_at"?: string | null,"auteur_id"?: string | null,"bucket_path"?: string,"chantier_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"etiquette"?: string | null,"id"?: string,"latitude"?: number | null,"legende"?: string | null,"longitude"?: number | null,"lot_id"?: string | null,"miniature_path"?: string | null,"objet_id"?: string,"objet_type"?: string,"pris_le"?: string,"tags"?: (string)[],"type"?: string,"updated_at"?: string,"zone"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "medias_auteur_id_fkey"
      columns: ["auteur_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "medias_chantier_id_fkey"
      columns: ["chantier_id"]
isOneToOne: false
      referencedRelation: "chantiers"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "medias_chantier_id_fkey"
      columns: ["chantier_id"]
isOneToOne: false
      referencedRelation: "chantiers_vue"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "medias_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "medias_lot_id_fkey"
      columns: ["lot_id"]
isOneToOne: false
      referencedRelation: "lots"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "medias_lot_id_fkey"
      columns: ["lot_id"]
isOneToOne: false
      referencedRelation: "lots_vue"
      referencedColumns: ["id"]
    }
                  ]
                },"modele_verifications": {
                  Row: {
                    "actif": boolean,"archived_at": string | null,"categorie": string,"created_at": string,"created_by": string | null,"id": string,"ordre": number,"point": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actif"?: boolean,"archived_at"?: string | null,"categorie": string,"created_at"?: string,"created_by"?: string | null,"id"?: string,"ordre"?: number,"point": string,"updated_at"?: string
                  }
                  Update: {
                    "actif"?: boolean,"archived_at"?: string | null,"categorie"?: string,"created_at"?: string,"created_by"?: string | null,"id"?: string,"ordre"?: number,"point"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "modele_verifications_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"modele_visite": {
                  Row: {
                    "actif": boolean,"archived_at": string | null,"created_at": string,"created_by": string | null,"id": string,"ordre": number,"point": string,"rubrique": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actif"?: boolean,"archived_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"id"?: string,"ordre"?: number,"point": string,"rubrique": string,"updated_at"?: string
                  }
                  Update: {
                    "actif"?: boolean,"archived_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"id"?: string,"ordre"?: number,"point"?: string,"rubrique"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "modele_visite_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"modeles_messages": {
                  Row: {
                    "archived_at": string | null,"canal": string,"code": string | null,"created_at": string,"created_by": string | null,"id": string,"nom": string,"texte": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"canal": string,"code"?: string | null,"created_at"?: string,"created_by"?: string | null,"id"?: string,"nom": string,"texte": string,"updated_at"?: string
                  }
                  Update: {
                    "archived_at"?: string | null,"canal"?: string,"code"?: string | null,"created_at"?: string,"created_by"?: string | null,"id"?: string,"nom"?: string,"texte"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "modeles_messages_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"mouvements_prevus": {
                  Row: {
                    "archived_at": string | null,"chantier_id": string | null,"created_at": string,"created_by": string | null,"date_prevue": string,"id": string,"libelle": string,"montant": number,"operation_id": string | null,"realise": boolean,"sens": string,"societe_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"chantier_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"date_prevue": string,"id"?: string,"libelle": string,"montant": number,"operation_id"?: string | null,"realise"?: boolean,"sens": string,"societe_id": string,"updated_at"?: string
                  }
                  Update: {
                    "archived_at"?: string | null,"chantier_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"date_prevue"?: string,"id"?: string,"libelle"?: string,"montant"?: number,"operation_id"?: string | null,"realise"?: boolean,"sens"?: string,"societe_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "mouvements_prevus_chantier_id_fkey"
      columns: ["chantier_id"]
isOneToOne: false
      referencedRelation: "chantiers"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "mouvements_prevus_chantier_id_fkey"
      columns: ["chantier_id"]
isOneToOne: false
      referencedRelation: "chantiers_vue"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "mouvements_prevus_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "mouvements_prevus_operation_id_fkey"
      columns: ["operation_id"]
isOneToOne: false
      referencedRelation: "operations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "mouvements_prevus_operation_id_fkey"
      columns: ["operation_id"]
isOneToOne: false
      referencedRelation: "operations_vue"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "mouvements_prevus_societe_id_fkey"
      columns: ["societe_id"]
isOneToOne: false
      referencedRelation: "societes"
      referencedColumns: ["id"]
    }
                  ]
                },"objectifs": {
                  Row: {
                    "archived_at": string | null,"cible": number,"created_at": string,"created_by": string | null,"date_debut": string,"date_fin": string,"id": string,"indicateur": string,"profil_id": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"cible": number,"created_at"?: string,"created_by"?: string | null,"date_debut": string,"date_fin": string,"id"?: string,"indicateur": string,"profil_id"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "archived_at"?: string | null,"cible"?: number,"created_at"?: string,"created_by"?: string | null,"date_debut"?: string,"date_fin"?: string,"id"?: string,"indicateur"?: string,"profil_id"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "objectifs_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "objectifs_profil_id_fkey"
      columns: ["profil_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"operations": {
                  Row: {
                    "adresse": string | null,"apport": number | null,"archived_at": string | null,"cloture_benefice": number | null,"cloture_le": string | null,"cloture_marge_pct": number | null,"contact_source_id": string | null,"created_at": string,"created_by": string | null,"date_acte_achat": string | null,"date_compromis": string | null,"date_fin_conditions": string | null,"date_mise_en_vente": string | null,"date_offre": string | null,"date_vente": string | null,"decision": string | null,"documents_complets": boolean,"duree_mois": number | null,"echeance": string | null,"financement": number | null,"financement_calcule": boolean,"frais_financement": number | null,"frais_notaire": number | null,"frais_notaire_pct": number | null,"frais_notaire_reels": number | null,"frais_vente": number | null,"frais_vente_pct": number | null,"frais_vente_reels": number | null,"id": string,"latitude": number | null,"lien_annonce": string | null,"longitude": number | null,"mode_revente": string,"modele": string,"montant_emprunte": number | null,"motif": string | null,"notes": string | null,"offre_cible": number | null,"portage": number | null,"potentiel": string | null,"prix_achat_reel": number | null,"prix_demande": number | null,"prochaine_action": string | null,"ref": string | null,"regime_tva": string,"responsable_id": string | null,"revente_fai": number | null,"revente_reelle": number | null,"secteur": string | null,"societe_id": string | null,"source": string | null,"spv_part_surplus_investisseurs_pct": number | null,"spv_rendement_prioritaire_pct": number | null,"statut": string,"surface_m2": number | null,"taux_credit_annuel": number | null,"titre": string | null,"travaux": number | null,"type": string | null,"updated_at": string,"ville": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "adresse"?: string | null,"apport"?: number | null,"archived_at"?: string | null,"cloture_benefice"?: number | null,"cloture_le"?: string | null,"cloture_marge_pct"?: number | null,"contact_source_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"date_acte_achat"?: string | null,"date_compromis"?: string | null,"date_fin_conditions"?: string | null,"date_mise_en_vente"?: string | null,"date_offre"?: string | null,"date_vente"?: string | null,"decision"?: string | null,"documents_complets"?: boolean,"duree_mois"?: number | null,"echeance"?: string | null,"financement"?: number | null,"financement_calcule"?: boolean,"frais_financement"?: number | null,"frais_notaire"?: number | null,"frais_notaire_pct"?: number | null,"frais_notaire_reels"?: number | null,"frais_vente"?: number | null,"frais_vente_pct"?: number | null,"frais_vente_reels"?: number | null,"id"?: string,"latitude"?: number | null,"lien_annonce"?: string | null,"longitude"?: number | null,"mode_revente"?: string,"modele"?: string,"montant_emprunte"?: number | null,"motif"?: string | null,"notes"?: string | null,"offre_cible"?: number | null,"portage"?: number | null,"potentiel"?: string | null,"prix_achat_reel"?: number | null,"prix_demande"?: number | null,"prochaine_action"?: string | null,"ref"?: string | null,"regime_tva"?: string,"responsable_id"?: string | null,"revente_fai"?: number | null,"revente_reelle"?: number | null,"secteur"?: string | null,"societe_id"?: string | null,"source"?: string | null,"spv_part_surplus_investisseurs_pct"?: number | null,"spv_rendement_prioritaire_pct"?: number | null,"statut"?: string,"surface_m2"?: number | null,"taux_credit_annuel"?: number | null,"titre"?: string | null,"travaux"?: number | null,"type"?: string | null,"updated_at"?: string,"ville"?: string | null
                  }
                  Update: {
                    "adresse"?: string | null,"apport"?: number | null,"archived_at"?: string | null,"cloture_benefice"?: number | null,"cloture_le"?: string | null,"cloture_marge_pct"?: number | null,"contact_source_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"date_acte_achat"?: string | null,"date_compromis"?: string | null,"date_fin_conditions"?: string | null,"date_mise_en_vente"?: string | null,"date_offre"?: string | null,"date_vente"?: string | null,"decision"?: string | null,"documents_complets"?: boolean,"duree_mois"?: number | null,"echeance"?: string | null,"financement"?: number | null,"financement_calcule"?: boolean,"frais_financement"?: number | null,"frais_notaire"?: number | null,"frais_notaire_pct"?: number | null,"frais_notaire_reels"?: number | null,"frais_vente"?: number | null,"frais_vente_pct"?: number | null,"frais_vente_reels"?: number | null,"id"?: string,"latitude"?: number | null,"lien_annonce"?: string | null,"longitude"?: number | null,"mode_revente"?: string,"modele"?: string,"montant_emprunte"?: number | null,"motif"?: string | null,"notes"?: string | null,"offre_cible"?: number | null,"portage"?: number | null,"potentiel"?: string | null,"prix_achat_reel"?: number | null,"prix_demande"?: number | null,"prochaine_action"?: string | null,"ref"?: string | null,"regime_tva"?: string,"responsable_id"?: string | null,"revente_fai"?: number | null,"revente_reelle"?: number | null,"secteur"?: string | null,"societe_id"?: string | null,"source"?: string | null,"spv_part_surplus_investisseurs_pct"?: number | null,"spv_rendement_prioritaire_pct"?: number | null,"statut"?: string,"surface_m2"?: number | null,"taux_credit_annuel"?: number | null,"titre"?: string | null,"travaux"?: number | null,"type"?: string | null,"updated_at"?: string,"ville"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "operations_contact_source_id_fkey"
      columns: ["contact_source_id"]
isOneToOne: false
      referencedRelation: "contacts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "operations_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "operations_responsable_id_fkey"
      columns: ["responsable_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "operations_societe_id_fkey"
      columns: ["societe_id"]
isOneToOne: false
      referencedRelation: "societes"
      referencedColumns: ["id"]
    }
                  ]
                },"parametres": {
                  Row: {
                    "archived_at": string | null,"categorie": string,"cle": string,"created_at": string,"created_by": string | null,"description": string,"ordre": number,"unite": string | null,"updated_at": string,"valeur": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"categorie": string,"cle": string,"created_at"?: string,"created_by"?: string | null,"description": string,"ordre"?: number,"unite"?: string | null,"updated_at"?: string,"valeur"?: number | null
                  }
                  Update: {
                    "archived_at"?: string | null,"categorie"?: string,"cle"?: string,"created_at"?: string,"created_by"?: string | null,"description"?: string,"ordre"?: number,"unite"?: string | null,"updated_at"?: string,"valeur"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "parametres_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"priorites_semaine": {
                  Row: {
                    "archived_at": string | null,"created_at": string,"created_by": string | null,"faite": boolean,"id": string,"rang": number,"semaine": string,"texte": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"faite"?: boolean,"id"?: string,"rang": number,"semaine": string,"texte": string,"updated_at"?: string
                  }
                  Update: {
                    "archived_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"faite"?: boolean,"id"?: string,"rang"?: number,"semaine"?: string,"texte"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "priorites_semaine_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"problemes": {
                  Row: {
                    "archived_at": string | null,"chantier_id": string,"created_at": string,"created_by": string | null,"description": string | null,"est_reserve": boolean,"gravite": string,"id": string,"plan_media_id": string | null,"plan_x": number | null,"plan_y": number | null,"resolu_le": string | null,"statut": string,"tache_id": string | null,"titre": string,"updated_at": string,"zone": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"chantier_id": string,"created_at"?: string,"created_by"?: string | null,"description"?: string | null,"est_reserve"?: boolean,"gravite"?: string,"id"?: string,"plan_media_id"?: string | null,"plan_x"?: number | null,"plan_y"?: number | null,"resolu_le"?: string | null,"statut"?: string,"tache_id"?: string | null,"titre": string,"updated_at"?: string,"zone"?: string | null
                  }
                  Update: {
                    "archived_at"?: string | null,"chantier_id"?: string,"created_at"?: string,"created_by"?: string | null,"description"?: string | null,"est_reserve"?: boolean,"gravite"?: string,"id"?: string,"plan_media_id"?: string | null,"plan_x"?: number | null,"plan_y"?: number | null,"resolu_le"?: string | null,"statut"?: string,"tache_id"?: string | null,"titre"?: string,"updated_at"?: string,"zone"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "problemes_chantier_id_fkey"
      columns: ["chantier_id"]
isOneToOne: false
      referencedRelation: "chantiers"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "problemes_chantier_id_fkey"
      columns: ["chantier_id"]
isOneToOne: false
      referencedRelation: "chantiers_vue"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "problemes_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "problemes_plan_media_id_fkey"
      columns: ["plan_media_id"]
isOneToOne: false
      referencedRelation: "couvertures_operations"
      referencedColumns: ["media_id"]
    },{
      foreignKeyName: "problemes_plan_media_id_fkey"
      columns: ["plan_media_id"]
isOneToOne: false
      referencedRelation: "medias"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "problemes_tache_id_fkey"
      columns: ["tache_id"]
isOneToOne: false
      referencedRelation: "taches"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "actif": boolean,"archived_at": string | null,"created_at": string,"created_by": string | null,"email": string | null,"id": string,"nom": string,"role": string,"sous_traitant_id": string | null,"telephone": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actif"?: boolean,"archived_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"email"?: string | null,"id": string,"nom"?: string,"role"?: string,"sous_traitant_id"?: string | null,"telephone"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "actif"?: boolean,"archived_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"email"?: string | null,"id"?: string,"nom"?: string,"role"?: string,"sous_traitant_id"?: string | null,"telephone"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "profiles_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "profiles_sous_traitant_fk"
      columns: ["sous_traitant_id"]
isOneToOne: false
      referencedRelation: "sous_traitants"
      referencedColumns: ["id"]
    }
                  ]
                },"qui_fait_quoi": {
                  Row: {
                    "activite_id": string,"archived_at": string | null,"created_at": string,"created_by": string | null,"id": string,"lettre": string | null,"profil_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "activite_id": string,"archived_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"id"?: string,"lettre"?: string | null,"profil_id": string,"updated_at"?: string
                  }
                  Update: {
                    "activite_id"?: string,"archived_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"id"?: string,"lettre"?: string | null,"profil_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "qui_fait_quoi_activite_id_fkey"
      columns: ["activite_id"]
isOneToOne: false
      referencedRelation: "activites_equipe"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "qui_fait_quoi_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "qui_fait_quoi_profil_id_fkey"
      columns: ["profil_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"relances": {
                  Row: {
                    "archived_at": string | null,"created_at": string,"created_by": string | null,"date_prevue": string,"id": string,"modele": string | null,"objet_id": string,"objet_type": string,"responsable_id": string | null,"statut": string,"texte": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"date_prevue": string,"id"?: string,"modele"?: string | null,"objet_id": string,"objet_type": string,"responsable_id"?: string | null,"statut"?: string,"texte"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "archived_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"date_prevue"?: string,"id"?: string,"modele"?: string | null,"objet_id"?: string,"objet_type"?: string,"responsable_id"?: string | null,"statut"?: string,"texte"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "relances_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "relances_responsable_id_fkey"
      columns: ["responsable_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"rendez_vous": {
                  Row: {
                    "archived_at": string | null,"chantier_id": string | null,"contact_id": string | null,"created_at": string,"created_by": string | null,"debut": string,"fin": string | null,"id": string,"lieu": string | null,"notes": string | null,"operation_id": string | null,"participants": (string)[],"titre": string,"type": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"chantier_id"?: string | null,"contact_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"debut": string,"fin"?: string | null,"id"?: string,"lieu"?: string | null,"notes"?: string | null,"operation_id"?: string | null,"participants"?: (string)[],"titre": string,"type"?: string,"updated_at"?: string
                  }
                  Update: {
                    "archived_at"?: string | null,"chantier_id"?: string | null,"contact_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"debut"?: string,"fin"?: string | null,"id"?: string,"lieu"?: string | null,"notes"?: string | null,"operation_id"?: string | null,"participants"?: (string)[],"titre"?: string,"type"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "rendez_vous_chantier_id_fkey"
      columns: ["chantier_id"]
isOneToOne: false
      referencedRelation: "chantiers"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "rendez_vous_chantier_id_fkey"
      columns: ["chantier_id"]
isOneToOne: false
      referencedRelation: "chantiers_vue"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "rendez_vous_contact_id_fkey"
      columns: ["contact_id"]
isOneToOne: false
      referencedRelation: "contacts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "rendez_vous_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "rendez_vous_operation_id_fkey"
      columns: ["operation_id"]
isOneToOne: false
      referencedRelation: "operations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "rendez_vous_operation_id_fkey"
      columns: ["operation_id"]
isOneToOne: false
      referencedRelation: "operations_vue"
      referencedColumns: ["id"]
    }
                  ]
                },"revue_coches": {
                  Row: {
                    "archived_at": string | null,"created_at": string,"created_by": string | null,"fait": boolean,"id": string,"point_id": string,"semaine": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"fait"?: boolean,"id"?: string,"point_id": string,"semaine": string,"updated_at"?: string
                  }
                  Update: {
                    "archived_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"fait"?: boolean,"id"?: string,"point_id"?: string,"semaine"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "revue_coches_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "revue_coches_point_id_fkey"
      columns: ["point_id"]
isOneToOne: false
      referencedRelation: "revue_points"
      referencedColumns: ["id"]
    }
                  ]
                },"revue_points": {
                  Row: {
                    "archived_at": string | null,"created_at": string,"created_by": string | null,"id": string,"libelle": string,"ordre": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"id"?: string,"libelle": string,"ordre"?: number,"updated_at"?: string
                  }
                  Update: {
                    "archived_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"id"?: string,"libelle"?: string,"ordre"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "revue_points_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"scenarios": {
                  Row: {
                    "archived_at": string | null,"created_at": string,"created_by": string | null,"duree_mois": number | null,"financement": number | null,"frais_notaire": number | null,"frais_vente": number | null,"id": string,"nom": string,"operation_id": string,"portage": number | null,"prix_achat": number | null,"revente_fai": number | null,"travaux": number | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"duree_mois"?: number | null,"financement"?: number | null,"frais_notaire"?: number | null,"frais_vente"?: number | null,"id"?: string,"nom": string,"operation_id": string,"portage"?: number | null,"prix_achat"?: number | null,"revente_fai"?: number | null,"travaux"?: number | null,"updated_at"?: string
                  }
                  Update: {
                    "archived_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"duree_mois"?: number | null,"financement"?: number | null,"frais_notaire"?: number | null,"frais_vente"?: number | null,"id"?: string,"nom"?: string,"operation_id"?: string,"portage"?: number | null,"prix_achat"?: number | null,"revente_fai"?: number | null,"travaux"?: number | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "scenarios_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "scenarios_operation_id_fkey"
      columns: ["operation_id"]
isOneToOne: false
      referencedRelation: "operations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "scenarios_operation_id_fkey"
      columns: ["operation_id"]
isOneToOne: false
      referencedRelation: "operations_vue"
      referencedColumns: ["id"]
    }
                  ]
                },"societes": {
                  Row: {
                    "activite": string,"adresse": string | null,"archived_at": string | null,"associes": string | null,"assurance_decennale": string | null,"capital_social": number | null,"conditions_paiement": string | null,"couleur": string,"created_at": string,"created_by": string | null,"forme_juridique": string | null,"id": string,"nom": string,"nom_court": string | null,"notes": string | null,"ordre": number,"rcs": string | null,"regime_tva": string | null,"siret": string | null,"statut": string,"tva_intracom": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "activite"?: string,"adresse"?: string | null,"archived_at"?: string | null,"associes"?: string | null,"assurance_decennale"?: string | null,"capital_social"?: number | null,"conditions_paiement"?: string | null,"couleur"?: string,"created_at"?: string,"created_by"?: string | null,"forme_juridique"?: string | null,"id"?: string,"nom": string,"nom_court"?: string | null,"notes"?: string | null,"ordre"?: number,"rcs"?: string | null,"regime_tva"?: string | null,"siret"?: string | null,"statut"?: string,"tva_intracom"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "activite"?: string,"adresse"?: string | null,"archived_at"?: string | null,"associes"?: string | null,"assurance_decennale"?: string | null,"capital_social"?: number | null,"conditions_paiement"?: string | null,"couleur"?: string,"created_at"?: string,"created_by"?: string | null,"forme_juridique"?: string | null,"id"?: string,"nom"?: string,"nom_court"?: string | null,"notes"?: string | null,"ordre"?: number,"rcs"?: string | null,"regime_tva"?: string | null,"siret"?: string | null,"statut"?: string,"tva_intracom"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "societes_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"soldes_bancaires": {
                  Row: {
                    "archived_at": string | null,"compte_id": string,"created_at": string,"created_by": string | null,"date_solde": string,"id": string,"montant": number,"note": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"compte_id": string,"created_at"?: string,"created_by"?: string | null,"date_solde"?: string,"id"?: string,"montant": number,"note"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "archived_at"?: string | null,"compte_id"?: string,"created_at"?: string,"created_by"?: string | null,"date_solde"?: string,"id"?: string,"montant"?: number,"note"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "soldes_bancaires_compte_id_fkey"
      columns: ["compte_id"]
isOneToOne: false
      referencedRelation: "comptes_bancaires"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "soldes_bancaires_compte_id_fkey"
      columns: ["compte_id"]
isOneToOne: false
      referencedRelation: "comptes_vue"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "soldes_bancaires_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"sous_traitants": {
                  Row: {
                    "archived_at": string | null,"assurance_decennale": boolean,"assurance_expire_le": string | null,"base_tarifaire": string | null,"contact_id": string,"created_at": string,"created_by": string | null,"disponibilite": string | null,"id": string,"kbis_expire_le": string | null,"kbis_recu": boolean,"metiers": (string)[],"notes": string | null,"qualite": number | null,"rc_pro_expire_le": string | null,"reactivite": number | null,"ref": string | null,"statut": string,"updated_at": string,"urssaf_expire_le": string | null,"zone": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"assurance_decennale"?: boolean,"assurance_expire_le"?: string | null,"base_tarifaire"?: string | null,"contact_id": string,"created_at"?: string,"created_by"?: string | null,"disponibilite"?: string | null,"id"?: string,"kbis_expire_le"?: string | null,"kbis_recu"?: boolean,"metiers"?: (string)[],"notes"?: string | null,"qualite"?: number | null,"rc_pro_expire_le"?: string | null,"reactivite"?: number | null,"ref"?: string | null,"statut"?: string,"updated_at"?: string,"urssaf_expire_le"?: string | null,"zone"?: string | null
                  }
                  Update: {
                    "archived_at"?: string | null,"assurance_decennale"?: boolean,"assurance_expire_le"?: string | null,"base_tarifaire"?: string | null,"contact_id"?: string,"created_at"?: string,"created_by"?: string | null,"disponibilite"?: string | null,"id"?: string,"kbis_expire_le"?: string | null,"kbis_recu"?: boolean,"metiers"?: (string)[],"notes"?: string | null,"qualite"?: number | null,"rc_pro_expire_le"?: string | null,"reactivite"?: number | null,"ref"?: string | null,"statut"?: string,"updated_at"?: string,"urssaf_expire_le"?: string | null,"zone"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "sous_traitants_contact_id_fkey"
      columns: ["contact_id"]
isOneToOne: false
      referencedRelation: "contacts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "sous_traitants_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"spv_apports": {
                  Row: {
                    "archived_at": string | null,"contact_id": string | null,"created_at": string,"created_by": string | null,"id": string,"montant": number,"notes": string | null,"operation_id": string,"updated_at": string,"verse_le": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"contact_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"id"?: string,"montant": number,"notes"?: string | null,"operation_id": string,"updated_at"?: string,"verse_le"?: string | null
                  }
                  Update: {
                    "archived_at"?: string | null,"contact_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"id"?: string,"montant"?: number,"notes"?: string | null,"operation_id"?: string,"updated_at"?: string,"verse_le"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "spv_apports_contact_id_fkey"
      columns: ["contact_id"]
isOneToOne: false
      referencedRelation: "contacts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "spv_apports_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "spv_apports_operation_id_fkey"
      columns: ["operation_id"]
isOneToOne: false
      referencedRelation: "operations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "spv_apports_operation_id_fkey"
      columns: ["operation_id"]
isOneToOne: false
      referencedRelation: "operations_vue"
      referencedColumns: ["id"]
    }
                  ]
                },"taches": {
                  Row: {
                    "archived_at": string | null,"assigne_profil_id": string | null,"assigne_sous_traitant_id": string | null,"avancement": number,"chantier_id": string,"checklist": NonNullable<Json>,"created_at": string,"created_by": string | null,"debut": string | null,"depend_de": string | null,"description": string | null,"fin": string | null,"id": string,"lot_id": string | null,"ordre": number,"priorite": string,"statut": string,"titre": string,"updated_at": string,"zone": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"assigne_profil_id"?: string | null,"assigne_sous_traitant_id"?: string | null,"avancement"?: number,"chantier_id": string,"checklist"?: NonNullable<Json>,"created_at"?: string,"created_by"?: string | null,"debut"?: string | null,"depend_de"?: string | null,"description"?: string | null,"fin"?: string | null,"id"?: string,"lot_id"?: string | null,"ordre"?: number,"priorite"?: string,"statut"?: string,"titre": string,"updated_at"?: string,"zone"?: string | null
                  }
                  Update: {
                    "archived_at"?: string | null,"assigne_profil_id"?: string | null,"assigne_sous_traitant_id"?: string | null,"avancement"?: number,"chantier_id"?: string,"checklist"?: NonNullable<Json>,"created_at"?: string,"created_by"?: string | null,"debut"?: string | null,"depend_de"?: string | null,"description"?: string | null,"fin"?: string | null,"id"?: string,"lot_id"?: string | null,"ordre"?: number,"priorite"?: string,"statut"?: string,"titre"?: string,"updated_at"?: string,"zone"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "taches_assigne_profil_id_fkey"
      columns: ["assigne_profil_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "taches_assigne_sous_traitant_id_fkey"
      columns: ["assigne_sous_traitant_id"]
isOneToOne: false
      referencedRelation: "sous_traitants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "taches_chantier_id_fkey"
      columns: ["chantier_id"]
isOneToOne: false
      referencedRelation: "chantiers"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "taches_chantier_id_fkey"
      columns: ["chantier_id"]
isOneToOne: false
      referencedRelation: "chantiers_vue"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "taches_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "taches_depend_de_fkey"
      columns: ["depend_de"]
isOneToOne: false
      referencedRelation: "taches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "taches_lot_id_fkey"
      columns: ["lot_id"]
isOneToOne: false
      referencedRelation: "lots"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "taches_lot_id_fkey"
      columns: ["lot_id"]
isOneToOne: false
      referencedRelation: "lots_vue"
      referencedColumns: ["id"]
    }
                  ]
                },"verifications": {
                  Row: {
                    "archived_at": string | null,"categorie": string,"created_at": string,"created_by": string | null,"id": string,"media_id": string | null,"notes": string | null,"operation_id": string,"ordre": number,"point": string,"responsable_id": string | null,"statut": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"categorie": string,"created_at"?: string,"created_by"?: string | null,"id"?: string,"media_id"?: string | null,"notes"?: string | null,"operation_id": string,"ordre"?: number,"point": string,"responsable_id"?: string | null,"statut"?: string,"updated_at"?: string
                  }
                  Update: {
                    "archived_at"?: string | null,"categorie"?: string,"created_at"?: string,"created_by"?: string | null,"id"?: string,"media_id"?: string | null,"notes"?: string | null,"operation_id"?: string,"ordre"?: number,"point"?: string,"responsable_id"?: string | null,"statut"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "verifications_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "verifications_media_fk"
      columns: ["media_id"]
isOneToOne: false
      referencedRelation: "couvertures_operations"
      referencedColumns: ["media_id"]
    },{
      foreignKeyName: "verifications_media_fk"
      columns: ["media_id"]
isOneToOne: false
      referencedRelation: "medias"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "verifications_operation_id_fkey"
      columns: ["operation_id"]
isOneToOne: false
      referencedRelation: "operations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "verifications_operation_id_fkey"
      columns: ["operation_id"]
isOneToOne: false
      referencedRelation: "operations_vue"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "verifications_responsable_id_fkey"
      columns: ["responsable_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"villes": {
                  Row: {
                    "archived_at": string | null,"created_at": string,"created_by": string | null,"id": string,"nom": string,"ordre": number,"secteur": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"id"?: string,"nom": string,"ordre"?: number,"secteur": string,"updated_at"?: string
                  }
                  Update: {
                    "archived_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"id"?: string,"nom"?: string,"ordre"?: number,"secteur"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "villes_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"visites_techniques": {
                  Row: {
                    "archived_at": string | null,"chantier_id": string | null,"conclusion": string | null,"created_at": string,"created_by": string | null,"date_visite": string,"id": string,"lead_id": string | null,"realisee_par": string | null,"synthese": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"chantier_id"?: string | null,"conclusion"?: string | null,"created_at"?: string,"created_by"?: string | null,"date_visite"?: string,"id"?: string,"lead_id"?: string | null,"realisee_par"?: string | null,"synthese"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "archived_at"?: string | null,"chantier_id"?: string | null,"conclusion"?: string | null,"created_at"?: string,"created_by"?: string | null,"date_visite"?: string,"id"?: string,"lead_id"?: string | null,"realisee_par"?: string | null,"synthese"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "visites_techniques_chantier_id_fkey"
      columns: ["chantier_id"]
isOneToOne: false
      referencedRelation: "chantiers"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "visites_techniques_chantier_id_fkey"
      columns: ["chantier_id"]
isOneToOne: false
      referencedRelation: "chantiers_vue"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "visites_techniques_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "visites_techniques_lead_id_fkey"
      columns: ["lead_id"]
isOneToOne: false
      referencedRelation: "leads_renovation"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "visites_techniques_lead_id_fkey"
      columns: ["lead_id"]
isOneToOne: false
      referencedRelation: "leads_vue"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "visites_techniques_realisee_par_fkey"
      columns: ["realisee_par"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            "alertes": {
                  Row: {
                    "categorie": string | null,"cle": string | null,"depuis": string | null,"detail": string | null,"gravite": string | null,"href": string | null,"objet_ref": string | null,"regle": string | null,"titre": string | null
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                },"chantiers_vue": {
                  Row: {
                    "adresse": string | null,"archived_at": string | null,"avancement_prevu": number | null,"avancement_reel": number | null,"budget": number | null,"client_id": string | null,"created_at": string,"created_by": string | null,"date_debut": string | null,"date_fin_prevue": string | null,"date_fin_reelle": string | null,"demarrage_force": boolean,"depense_ht": number | null,"depenses_en_attente": number | null,"devis_ht": number | null,"ecart_avancement": number | null,"encaisse": number | null,"engage_ht": number | null,"equipe": (string)[],"facture_ttc": number | null,"id": string,"jours_retard": number | null,"latitude": number | null,"lead_id": string | null,"longitude": number | null,"nb_problemes_ouverts": number | null,"nb_taches": number | null,"nb_taches_bloquees": number | null,"nom": string,"operation_id": string | null,"ref": string | null,"responsable_id": string | null,"reste_a_encaisser": number | null,"reste_budget": number | null,"societe_id": string | null,"statut": string,"updated_at": string,"ville": string | null
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "chantiers_client_id_fkey"
      columns: ["client_id"]
isOneToOne: false
      referencedRelation: "contacts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "chantiers_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "chantiers_lead_fk"
      columns: ["lead_id"]
isOneToOne: false
      referencedRelation: "leads_renovation"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "chantiers_lead_fk"
      columns: ["lead_id"]
isOneToOne: false
      referencedRelation: "leads_vue"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "chantiers_operation_id_fkey"
      columns: ["operation_id"]
isOneToOne: false
      referencedRelation: "operations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "chantiers_operation_id_fkey"
      columns: ["operation_id"]
isOneToOne: false
      referencedRelation: "operations_vue"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "chantiers_responsable_id_fkey"
      columns: ["responsable_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "chantiers_societe_id_fkey"
      columns: ["societe_id"]
isOneToOne: false
      referencedRelation: "societes"
      referencedColumns: ["id"]
    }
                  ]
                },"comptes_vue": {
                  Row: {
                    "archived_at": string | null,"banque": string | null,"date_solde": string | null,"fin_iban": string | null,"id": string,"nom": string,"ordre": number,"societe_id": string,"solde": number | null
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "comptes_bancaires_societe_id_fkey"
      columns: ["societe_id"]
isOneToOne: false
      referencedRelation: "societes"
      referencedColumns: ["id"]
    }
                  ]
                },"couvertures_operations": {
                  Row: {
                    "bucket_path": string,"media_id": string,"miniature_path": string | null,"operation_id": string
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                },"devis_vue": {
                  Row: {
                    "accepte_le": string | null,"acompte_pct": number | null,"acompte_ttc": number | null,"archived_at": string | null,"chantier_id": string | null,"conditions_paiement": string | null,"cout_total": number | null,"created_at": string,"created_by": string | null,"date_devis": string,"envoye_le": string | null,"id": string,"lead_id": string | null,"marge_ht": number | null,"marge_pct": number | null,"nb_lignes": number | null,"objet": string | null,"ref": string | null,"statut": string,"total_ht": number | null,"total_ttc": number | null,"tva": number | null,"tva_taux": number,"type": string,"updated_at": string,"version": number
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "devis_chantier_id_fkey"
      columns: ["chantier_id"]
isOneToOne: false
      referencedRelation: "chantiers"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "devis_chantier_id_fkey"
      columns: ["chantier_id"]
isOneToOne: false
      referencedRelation: "chantiers_vue"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "devis_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "devis_lead_id_fkey"
      columns: ["lead_id"]
isOneToOne: false
      referencedRelation: "leads_renovation"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "devis_lead_id_fkey"
      columns: ["lead_id"]
isOneToOne: false
      referencedRelation: "leads_vue"
      referencedColumns: ["id"]
    }
                  ]
                },"leads_vue": {
                  Row: {
                    "adresse": string | null,"archived_at": string | null,"autres_couts": number | null,"besoin": string | null,"budget_estime": number | null,"budget_estime_max": number | null,"client_id": string | null,"cout_direct": number | null,"created_at": string,"created_by": string | null,"date_lead": string,"date_visite_prevue": string | null,"devis_attendu_avant": string | null,"devis_courant_id": string | null,"devis_courant_ref": string | null,"devis_courant_statut": string | null,"devis_ht": number | null,"echeance": string | null,"etape": string,"id": string,"main_oeuvre": number | null,"marge_brute": number | null,"marge_pct": number | null,"marge_ponderee": number | null,"materiaux": number | null,"motif_perte": string | null,"probabilite": number | null,"prochaine_action": string | null,"ref": string | null,"responsable_id": string | null,"segment": string | null,"sous_traitance": number | null,"updated_at": string,"ville": string | null,"visite_faite_le": string | null
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "leads_renovation_client_id_fkey"
      columns: ["client_id"]
isOneToOne: false
      referencedRelation: "contacts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "leads_renovation_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "leads_renovation_responsable_id_fkey"
      columns: ["responsable_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"lots_vue": {
                  Row: {
                    "archived_at": string | null,"avancement_reel": number | null,"budget": number | null,"chantier_id": string,"created_at": string,"created_by": string | null,"depense_ht": number | null,"id": string,"nom": string,"ordre": number,"updated_at": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "lots_chantier_id_fkey"
      columns: ["chantier_id"]
isOneToOne: false
      referencedRelation: "chantiers"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "lots_chantier_id_fkey"
      columns: ["chantier_id"]
isOneToOne: false
      referencedRelation: "chantiers_vue"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "lots_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"objectifs_vue": {
                  Row: {
                    "archived_at": string | null,"cible": number,"created_at": string,"created_by": string | null,"date_debut": string,"date_fin": string,"id": string,"indicateur": string,"profil_id": string | null,"profil_nom": string | null,"realise": number | null,"realise_pct": number | null,"updated_at": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "objectifs_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "objectifs_profil_id_fkey"
      columns: ["profil_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"operations_vue": {
                  Row: {
                    "adresse": string | null,"apport": number | null,"archived_at": string | null,"benefice": number | null,"benefice_avec_tva": number | null,"capital_necessaire": number | null,"cloture_benefice": number | null,"cloture_le": string | null,"cloture_marge_pct": number | null,"contact_source_id": string | null,"cout_total": number | null,"created_at": string,"created_by": string | null,"date_acte_achat": string | null,"date_compromis": string | null,"date_fin_conditions": string | null,"date_mise_en_vente": string | null,"date_offre": string | null,"date_vente": string | null,"decision": string | null,"documents_complets": boolean,"duree_mois": number | null,"echeance": string | null,"financement": number | null,"financement_calcule": boolean,"financement_retenu": number | null,"frais_financement": number | null,"frais_notaire": number | null,"frais_notaire_pct": number | null,"frais_notaire_reels": number | null,"frais_notaire_retenus": number | null,"frais_vente": number | null,"frais_vente_pct": number | null,"frais_vente_reels": number | null,"frais_vente_retenus": number | null,"id": string,"latitude": number | null,"lien_annonce": string | null,"longitude": number | null,"marge_avec_tva_pct": number | null,"marge_pct": number | null,"mode_revente": string,"modele": string,"montant_emprunte": number | null,"motif": string | null,"nb_lots": number | null,"nb_lots_vendus": number | null,"nb_verifications": number | null,"nb_verifications_faites": number | null,"nb_verifications_probleme": number | null,"notes": string | null,"offre_cible": number | null,"portage": number | null,"potentiel": string | null,"prix_achat": number | null,"prix_achat_reel": number | null,"prix_achat_retenu": number | null,"prix_demande": number | null,"prix_m2": number | null,"prochaine_action": string | null,"ref": string | null,"regime_tva": string,"responsable_id": string | null,"revente_fai": number | null,"revente_fai_retenue": number | null,"revente_nette": number | null,"revente_reelle": number | null,"secteur": string | null,"societe_id": string | null,"source": string | null,"spv_part_surplus_investisseurs_pct": number | null,"spv_rendement_prioritaire_pct": number | null,"statut": string,"surface_m2": number | null,"taux_credit_annuel": number | null,"titre": string | null,"travaux": number | null,"tva_due": number | null,"tva_taux_pct": number | null,"type": string | null,"updated_at": string,"ville": string | null
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "operations_contact_source_id_fkey"
      columns: ["contact_source_id"]
isOneToOne: false
      referencedRelation: "contacts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "operations_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "operations_responsable_id_fkey"
      columns: ["responsable_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "operations_societe_id_fkey"
      columns: ["societe_id"]
isOneToOne: false
      referencedRelation: "societes"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Functions: {
            "anonymiser_contact":
{ Args: { "p_contact": string }; Returns: undefined
                           },
"choisir_couverture":
{ Args: { "p_media": string }; Returns: number
                           },
"creer_chantier":
{ Args: { "p_adresse"?: string,"p_budget"?: number,"p_date_debut"?: string,"p_date_fin_prevue"?: string,"p_lots_types"?: boolean,"p_nom": string,"p_responsable"?: string,"p_ville"?: string }; Returns: string
                           },
"mon_activite":
{ Args: { "p_jour"?: string }; Returns: {
              "indicateur": string,"valeur": number
            }[]
                           },
"nouvelle_version_devis":
{ Args: { "p_devis": string }; Returns: string
                           },
"replanifier_taches":
{ Args: { "p_changements": Json }; Returns: number
                           },
"resume_activite":
{ Args: { "p_debut": string,"p_fin": string }; Returns: {
              "indicateur": string,"profil": string,"valeur": number
            }[]
                           },
"sante":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"stockage_utilisation":
{ Args: Record<PropertyKey, never>; Returns: {
              "octets": number,"pct": number,"quota_octets": number
            }[]
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "public": {
          Enums: {
            
          }
        }
} as const
