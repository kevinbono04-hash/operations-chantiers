import { Star } from "lucide-react";
import type { Ton } from "@/components/commun/pastille";
import { date } from "@/lib/format";

export function Note({ valeur, libelle }: { valeur: number | null; libelle: string }) {
  if (valeur === null) return <span className="text-muted-foreground">—</span>;
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`${libelle} : ${valeur} sur 5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star key={i} className={i <= valeur ? "size-3.5 fill-warning text-warning" : "size-3.5 text-muted-foreground/40"} aria-hidden="true" />
      ))}
    </span>
  );
}

export function etatAssurance(expire: string | null, aRecu: boolean, jours: number): { ton: Ton; texte: string } {
  if (!aRecu || !expire) return { ton: "danger", texte: "Décennale non reçue" };
  const restant = Math.ceil((new Date(`${expire}T12:00:00Z`).getTime() - Date.now()) / 86_400_000);
  if (restant < 0) return { ton: "danger", texte: `Expirée le ${date(expire)}` };
  if (restant <= jours) return { ton: "alerte", texte: `Expire le ${date(expire)}` };
  return { ton: "bon", texte: `Valable jusqu'au ${date(expire)}` };
}

