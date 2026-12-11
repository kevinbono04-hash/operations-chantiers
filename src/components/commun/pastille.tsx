import { cn } from "@/lib/utils";

export type Ton = "neutre" | "info" | "bon" | "alerte" | "danger" | "discret";

const TONS: Record<Ton, string> = {
  neutre: "bg-secondary text-secondary-foreground",
  info: "bg-primary/10 text-primary",
  bon: "bg-success/12 text-success",
  alerte: "bg-warning/15 text-warning-foreground dark:text-warning",
  danger: "bg-destructive/10 text-destructive",
  discret: "bg-muted text-muted-foreground",
};

/** Étiquette de statut, toujours avec du texte (jamais la couleur seule). */
export function Pastille({ ton = "neutre", children, className }: { ton?: Ton; children: React.ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap",
        TONS[ton],
        className,
      )}
    >
      {children}
    </span>
  );
}

// Couleur par statut, partagée par les listes et les tableaux de bord.
export const TON_STATUT_OPERATION: Record<string, Ton> = {
  Nouveau: "info",
  "À chiffrer": "info",
  Analysé: "neutre",
  Visité: "neutre",
  "Offre faite": "alerte",
  "Offre acceptée": "alerte",
  Compromis: "alerte",
  Acheté: "bon",
  "En travaux": "bon",
  "En vente": "bon",
  Vendu: "discret",
  Abandonné: "discret",
};

export const TON_ETAPE_LEAD: Record<string, Ton> = {
  Nouveau: "info",
  Qualifié: "info",
  "Visite planifiée": "neutre",
  "Visite faite": "neutre",
  "Devis en cours": "alerte",
  "Devis envoyé": "alerte",
  Négociation: "alerte",
  Signé: "bon",
  Perdu: "discret",
};

export const TON_STATUT_CHANTIER: Record<string, Ton> = {
  "À préparer": "info",
  Planifié: "info",
  "En cours": "bon",
  "En pause": "alerte",
  Réception: "neutre",
  Réserves: "alerte",
  Terminé: "discret",
};

export const TON_STATUT_TACHE: Record<string, Ton> = {
  "À faire": "neutre",
  "En cours": "info",
  Bloquée: "danger",
  Terminée: "bon",
};

export const TON_VALIDATION: Record<string, Ton> = {
  "Non requise": "discret",
  "En attente": "alerte",
  Validée: "bon",
  Refusée: "danger",
};

export const TON_FACTURE: Record<string, Ton> = {
  Brouillon: "discret",
  Émise: "info",
  "Partiellement payée": "alerte",
  Payée: "bon",
  Annulée: "discret",
};

export const TON_DEVIS: Record<string, Ton> = {
  Brouillon: "discret",
  Envoyé: "info",
  Accepté: "bon",
  Refusé: "danger",
};

// Couleur par étape d'opération (phase 7, D-073).
export const TON_ETAPE_OPERATION: Record<string, Ton> = {
  Opportunité: "info",
  Analyse: "neutre",
  Financement: "alerte",
  Travaux: "bon",
  Commercialisation: "bon",
  Clôturée: "discret",
  Abandonnée: "discret",
};
