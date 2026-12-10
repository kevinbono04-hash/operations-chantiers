import { Paperclip, Plus, Receipt } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { EnTetePage } from "@/components/commun/en-tete-page";
import { EtatVide } from "@/components/commun/etat-vide";
import { Pastille, TON_VALIDATION } from "@/components/commun/pastille";
import { Button } from "@/components/ui/button";
import { date, euros } from "@/lib/format";
import { exigerAcces } from "@/lib/session";

export const metadata: Metadata = { title: "Mes dépenses" };

export default async function PageMesDepenses() {
  const { supabase, profil } = await exigerAcces("/depenses");
  const { data } = await supabase
    .from("depenses")
    .select("id, libelle, montant_ht, montant_ttc, statut, validation_statut, motif_refus, date_depense, justificatif_media_id, chantiers_vue(ref), operations(ref)")
    .eq("proposee_par", profil.id)
    .is("archived_at", null)
    .order("created_at", { ascending: false })
    .limit(60);
  const depenses = data ?? [];

  return (
    <>
      <EnTetePage
        titre="Mes dépenses"
        description="Celles que vous avez proposées. La décision de la direction s'affiche ici dès qu'elle est prise."
        actions={
          <Button asChild className="h-11 gap-2 lg:h-10">
            <Link href="/depenses/nouvelle">
              <Plus className="size-4" aria-hidden="true" /> Nouvelle dépense
            </Link>
          </Button>
        }
      />
      {depenses.length === 0 ? (
        <EtatVide Icone={Receipt} titre="Aucune dépense" description="« + » puis « Dépense » pour en proposer une, avec la photo du ticket." />
      ) : (
        <ul className="divide-y rounded-xl border bg-card" aria-label="Mes dépenses">
          {depenses.map((d) => (
            <li key={d.id} className="flex min-h-16 items-center gap-3 px-4 py-3 text-sm">
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1.5 font-medium">
                  <span className="truncate">{d.libelle}</span>
                  {d.justificatif_media_id && <Paperclip className="size-3.5 shrink-0 text-muted-foreground" aria-label="Justificatif joint" />}
                </span>
                <span className="block truncate text-xs text-muted-foreground">
                  {d.chantiers_vue?.ref ?? d.operations?.ref} · {date(d.date_depense)} · {d.statut === "Payé" ? "payée" : "engagée"}
                </span>
                {d.validation_statut === "Refusée" && d.motif_refus && <span className="mt-0.5 block text-xs text-destructive">Motif : {d.motif_refus}</span>}
              </span>
              <span className="flex flex-col items-end gap-1">
                <span className="chiffres font-semibold">{euros(d.montant_ht, true)} HT</span>
                {d.validation_statut !== "Non requise" && <Pastille ton={TON_VALIDATION[d.validation_statut]}>{d.validation_statut}</Pastille>}
              </span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
