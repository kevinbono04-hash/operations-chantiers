"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo } from "react";
import { toast } from "sonner";
import { euros } from "@/lib/format";
import { createClient } from "@/lib/supabase/client";

type LigneDepense = {
  id: string;
  libelle: string;
  montant_ht: number;
  validation_statut: string;
  proposee_par: string | null;
  validee_par: string | null;
  motif_refus: string | null;
};

/**
 * Dépenses en temps réel (D-014) : la direction voit arriver une dépense à
 * valider sans recharger ; la personne qui l'a proposée voit la décision.
 */
export function EcouteDepenses({ profilId, direction }: { profilId: string; direction: boolean }) {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);

  useEffect(() => {
    const canal = supabase.channel(`depenses-${profilId}`);
    if (direction) {
      canal.on("postgres_changes", { event: "INSERT", schema: "public", table: "depenses" }, ({ new: d }) => {
        const depense = d as LigneDepense;
        if (depense.validation_statut !== "En attente") return;
        toast.info(`Dépense à valider : ${depense.libelle} · ${euros(depense.montant_ht)} HT`, {
          action: { label: "Voir", onClick: () => router.push("/finances") },
        });
        router.refresh();
      });
    }
    canal.on("postgres_changes", { event: "UPDATE", schema: "public", table: "depenses", filter: `proposee_par=eq.${profilId}` }, ({ new: d }) => {
      const depense = d as LigneDepense;
      if (depense.validee_par === profilId || !["Validée", "Refusée"].includes(depense.validation_statut)) return;
      if (depense.validation_statut === "Validée") toast.success(`Dépense validée par la direction : ${depense.libelle}`);
      else toast.error(`Dépense refusée : ${depense.libelle}${depense.motif_refus ? ` (${depense.motif_refus})` : ""}`);
      router.refresh();
    });
    canal.subscribe();
    return () => {
      void supabase.removeChannel(canal);
    };
  }, [supabase, profilId, direction, router]);

  return null;
}
