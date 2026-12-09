import { PHASES_OPERATION, phaseOperation } from "@/lib/operations";
import { cn } from "@/lib/utils";

/** Barre « avancement par phase » (D-008) : Étude, Achat, Travaux, Vente. */
export function BarrePhases({ statut, compacte }: { statut: string; compacte?: boolean }) {
  const actuelle = phaseOperation(statut);
  if (actuelle === null) {
    return <p className="text-xs text-muted-foreground">{compacte ? "Hors phases" : "Opération abandonnée : hors des phases."}</p>;
  }
  return (
    <ol aria-label={`Phase en cours : ${PHASES_OPERATION[actuelle]?.nom}`} className="grid grid-cols-4 gap-1">
      {PHASES_OPERATION.map((p, i) => (
        <li key={p.nom} aria-current={i === actuelle ? "step" : undefined} className="min-w-0">
          <span
            className={cn(
              "block h-1.5 rounded-full",
              i < actuelle || statut === "Vendu" ? "bg-success" : i === actuelle ? "bg-primary" : "bg-muted",
            )}
          />
          {!compacte && (
            <span className={cn("mt-1 block truncate text-xs", i === actuelle ? "font-medium" : "text-muted-foreground")}>{p.nom}</span>
          )}
        </li>
      ))}
    </ol>
  );
}
