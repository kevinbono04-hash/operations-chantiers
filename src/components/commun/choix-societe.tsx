"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";
import { changerSociete } from "@/app/actions/societes";
import { SelectNatif } from "@/components/commun/champs";
import type { Societe } from "@/lib/societes";

/** Liste déroulante « Société » d'une fiche (opération, chantier…). */
export function ChoixSociete({
  table,
  id,
  societeId,
  societes,
  className,
}: {
  table: "operations" | "chantiers" | "depenses" | "factures";
  id: string;
  societeId: string | null;
  societes: Pick<Societe, "id" | "nom">[];
  className?: string;
}) {
  const router = useRouter();
  const [enCours, demarrer] = useTransition();
  return (
    <SelectNatif
      aria-label="Société"
      value={societeId ?? ""}
      disabled={enCours}
      className={className ?? "w-52"}
      onChange={(e) => {
        const valeur = e.target.value;
        demarrer(async () => {
          const r = await changerSociete(table, id, valeur);
          if (r.ok) toast.success(r.message);
          else toast.error(r.message);
          router.refresh();
        });
      }}
    >
      <option value="">Sans société</option>
      {societes.map((s) => (
        <option key={s.id} value={s.id}>
          {s.nom}
        </option>
      ))}
    </SelectNatif>
  );
}
