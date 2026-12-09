import { dateHeure } from "@/lib/format";

export type EntreeJournal = {
  id: string | number;
  ref: string | null;
  action: string;
  resume: string | null;
  created_at: string;
  auteur: string | null;
  table_name: string;
};

const OBJETS: Record<string, string> = {
  operations: "Opération",
  lots_revente: "Lot",
  scenarios: "Scénario",
  contacts: "Contact",
  agences: "Agence",
  interactions: "Échange",
};

/** Historique d'une fiche, tiré du journal d'activité (rempli par la base). */
export function Historique({ entrees }: { entrees: EntreeJournal[] }) {
  if (entrees.length === 0) return <p className="text-sm text-muted-foreground">Aucune modification enregistrée pour l&apos;instant.</p>;
  return (
    <ol className="relative grid gap-4 border-l pl-5">
      {entrees.map((e) => (
        <li key={e.id} className="relative text-sm">
          <span className="absolute top-1.5 -left-[25px] size-2.5 rounded-full border-2 border-background bg-primary" aria-hidden="true" />
          <p className="text-xs text-muted-foreground">
            {dateHeure(e.created_at)} · {e.auteur ?? "Système"}
          </p>
          <p>
            <span className="font-medium">{OBJETS[e.table_name] ?? e.table_name}</span>
            {e.table_name !== "operations" && e.ref ? ` « ${e.ref} »` : ""} : {e.resume ?? e.action}
          </p>
        </li>
      ))}
    </ol>
  );
}
