import { Check } from "lucide-react";
import { ETAPES_OPERATION, JALONS_STATUT, rangEtape, STATUTS_OPERATION, type StatutOperation } from "@/lib/operations";
import { cn } from "@/lib/utils";

/**
 * Parcours d'une opération (D-073) : les 6 étapes, puis les jalons de l'étape en cours
 * et la condition pour passer à la suivante.
 */
export function ParcoursEtapes({ statut }: { statut: string }) {
  const rang = rangEtape(statut);
  if (rang === null) {
    return <p className="text-sm text-muted-foreground">Opération abandonnée : hors des étapes.</p>;
  }
  const etape = ETAPES_OPERATION[rang];
  const position = STATUTS_OPERATION.indexOf(statut as StatutOperation);
  return (
    <div className="rounded-xl border bg-card p-3 sm:p-4">
      <ol className="grid grid-cols-6 gap-1.5" aria-label={`Étape ${rang + 1} sur 6 : ${etape.nom}`}>
        {ETAPES_OPERATION.map((e, i) => {
          const faite = i < rang || statut === "Vendu";
          return (
            <li key={e.nom} aria-current={i === rang ? "step" : undefined} className="min-w-0">
              <span className={cn("block h-1.5 rounded-full", faite ? "bg-success" : i === rang ? "bg-primary" : "bg-muted")} />
              <span
                className={cn(
                  "mt-1.5 block truncate text-[0.7rem] sm:text-xs",
                  i === rang ? "font-semibold text-foreground" : faite ? "text-success" : "text-muted-foreground",
                )}
              >
                <span className="chiffres mr-1 hidden sm:inline">{i + 1}.</span>
                {e.nom}
              </span>
            </li>
          );
        })}
      </ol>
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 border-t pt-3 text-sm">
        <span className="font-medium">{etape.nom}</span>
        <ul className="flex flex-wrap gap-x-3 gap-y-1" aria-label="Jalons de l'étape">
          {etape.statuts.map((s) => {
            const fait = STATUTS_OPERATION.indexOf(s) <= position;
            return (
              <li key={s} className={cn("flex items-center gap-1", fait ? "text-foreground" : "text-muted-foreground")}>
                <span
                  aria-hidden="true"
                  className={cn(
                    "flex size-4 items-center justify-center rounded-full border",
                    fait ? "border-success bg-success text-white" : "border-muted-foreground/40",
                  )}
                >
                  {fait && <Check className="size-3" />}
                </span>
                {JALONS_STATUT[s]}
                <span className="sr-only">{fait ? " (fait)" : " (à faire)"}</span>
              </li>
            );
          })}
        </ul>
        {etape.passage && (
          <span className="text-xs text-muted-foreground sm:ml-auto">Pour passer à l&apos;étape suivante : {etape.passage.toLowerCase()}</span>
        )}
      </div>
    </div>
  );
}
