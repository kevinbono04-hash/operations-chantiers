import { ETAPES_OPERATION, JALONS_STATUT, rangEtape, type StatutOperation } from "@/lib/operations";
import { cn } from "@/lib/utils";

/** Barre des 6 étapes d'une opération (D-073) : Opportunité → … → Clôturée. */
export function BarreEtapes({ statut, compacte }: { statut: string; compacte?: boolean }) {
  const actuelle = rangEtape(statut);
  if (actuelle === null) {
    return <p className="text-xs text-muted-foreground">{compacte ? "Abandonnée" : "Opération abandonnée : hors des étapes."}</p>;
  }
  const etape = ETAPES_OPERATION[actuelle];
  return (
    <ol
      aria-label={`Étape ${actuelle + 1} sur ${ETAPES_OPERATION.length} : ${etape.nom}, ${JALONS_STATUT[statut as StatutOperation] ?? statut}`}
      className="grid grid-cols-6 gap-1"
    >
      {ETAPES_OPERATION.map((e, i) => (
        <li key={e.nom} aria-current={i === actuelle ? "step" : undefined} className="min-w-0">
          <span
            className={cn(
              "block h-1.5 rounded-full",
              i < actuelle || statut === "Vendu" ? "bg-success" : i === actuelle ? "bg-primary" : "bg-muted",
            )}
          />
          {!compacte && (
            <span className={cn("mt-1 block truncate text-xs", i === actuelle ? "font-medium" : "text-muted-foreground")}>{e.nom}</span>
          )}
        </li>
      ))}
    </ol>
  );
}
