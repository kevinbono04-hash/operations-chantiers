import { Calendar, Mail, MessageCircle, Phone, Users } from "lucide-react";
import Link from "next/link";
import { dateHeure } from "@/lib/format";

export type Echange = {
  id: string;
  type: string;
  date_interaction: string;
  resume: string | null;
  resultat: string | null;
  auteur?: string | null;
  contact?: { id: string; libelle: string } | null;
  /** Dossier concerné (opération, chantier…), affiché « à propos de IM-008 ». */
  objet?: { libelle: string; href: string } | null;
};

const ICONES = {
  Appel: Phone,
  Email: Mail,
  WhatsApp: MessageCircle,
  Visite: Users,
  "Rendez-vous": Calendar,
} as const;

/** Fil des échanges (appels, emails, visites…), du plus récent au plus ancien. */
export function ListeEchanges({ echanges, vide = "Aucun échange noté pour l'instant." }: { echanges: Echange[]; vide?: string }) {
  if (echanges.length === 0) return <p className="text-sm text-muted-foreground">{vide}</p>;
  return (
    <ol className="grid gap-3">
      {echanges.map((e) => {
        const Icone = ICONES[e.type as keyof typeof ICONES] ?? Phone;
        return (
          <li key={e.id} className="flex gap-3">
            <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
              <Icone className="size-4" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1 text-sm">
              <p className="text-xs text-muted-foreground">
                {e.type} · {dateHeure(e.date_interaction)}
                {e.auteur && ` · ${e.auteur}`}
                {e.contact && (
                  <>
                    {" · "}
                    <Link href={`/contacts/${e.contact.id}`} className="underline-offset-2 hover:underline">
                      {e.contact.libelle}
                    </Link>
                  </>
                )}
              </p>
              {e.objet && (
                <p className="text-xs text-muted-foreground">
                  à propos de{" "}
                  <Link href={e.objet.href} className="font-medium text-foreground underline-offset-2 hover:underline">
                    {e.objet.libelle}
                  </Link>
                </p>
              )}
              {e.resume && <p className="mt-0.5 whitespace-pre-line">{e.resume}</p>}
              {e.resultat && <p className="mt-0.5 font-medium">→ {e.resultat}</p>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
