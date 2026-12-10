import type { Metadata } from "next";
import { EnTetePage } from "@/components/commun/en-tete-page";
import { Pastille, type Ton } from "@/components/commun/pastille";
import { aujourdhuiParis } from "@/lib/format";
import { lireParametres } from "@/lib/parametres";
import { LIBELLES_ROLES, type Role } from "@/lib/roles";
import { chargeParPersonne, TYPES_CHARGE, type TypeCharge } from "@/lib/semaine";
import { lireCharge } from "@/lib/semaine-serveur";
import { exigerAcces } from "@/lib/session";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Charge de travail" };

const LIBELLES: Record<TypeCharge, string> = {
  taches: "Tâches de chantier",
  operations: "Opérations suivies",
  leads: "Clients rénovation",
  relances: "Relances à faire",
  decisions: "Décisions à trancher",
};
const TON_NIVEAU: Record<string, Ton> = { Légère: "bon", Normale: "info", Chargée: "danger" };

export default async function PageCharge() {
  const { supabase } = await exigerAcces("/equipe/charge");
  const aujourdhui = aujourdhuiParis();
  const [{ data: profils }, elements, parametres] = await Promise.all([
    supabase.from("profiles").select("id, nom, role").in("role", ["direction", "developpement", "execution"]).eq("actif", true).order("nom"),
    lireCharge(supabase),
    lireParametres(),
  ]);
  const seuil = parametres.valeur("charge_seuil_dossiers") ?? 15;
  const personnes = profils ?? [];
  const charges = chargeParPersonne(elements, personnes.map((p) => p.id), aujourdhui, seuil);
  const maximum = Math.max(seuil, ...charges.map((c) => c.total));

  return (
    <>
      <EnTetePage
        titre="Charge de travail"
        description={`Ce que chacun a en cours : tâches, dossiers suivis, relances et décisions. « Chargée » à partir de ${seuil} dossiers ou de 3 retards.`}
      />
      <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {personnes.map((p) => {
          const c = charges.find((x) => x.profil_id === p.id)!;
          return (
            <li key={p.id} className="rounded-xl border bg-card p-4" data-testid="charge-personne">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="font-semibold">{p.nom}</h2>
                  <p className="text-xs text-muted-foreground">{LIBELLES_ROLES[p.role as Role]}</p>
                </div>
                <Pastille ton={TON_NIVEAU[c.niveau]}>{c.niveau}</Pastille>
              </div>
              <p className="mt-3 flex items-baseline gap-2">
                <span className="chiffres text-2xl font-semibold">{c.total}</span>
                <span className="text-sm text-muted-foreground">dossier{c.total > 1 ? "s" : ""} en cours</span>
                {c.enRetard > 0 && <span className="text-sm font-medium text-destructive">dont {c.enRetard} en retard</span>}
              </p>
              <div
                className="mt-2 h-2 overflow-hidden rounded-full bg-muted"
                role="meter"
                aria-label={`Charge de ${p.nom}`}
                aria-valuemin={0}
                aria-valuemax={maximum}
                aria-valuenow={c.total}
              >
                <div className={cn("h-full rounded-full", c.niveau === "Chargée" ? "bg-destructive" : "bg-primary")} style={{ width: `${(c.total / maximum) * 100}%` }} />
              </div>
              <dl className="mt-3 grid grid-cols-[1fr_auto] gap-x-3 gap-y-1 text-sm">
                {TYPES_CHARGE.filter((t) => c.parType[t] > 0).map((t) => (
                  <div key={t} className="contents">
                    <dt className="text-muted-foreground">{LIBELLES[t]}</dt>
                    <dd className="chiffres text-right font-medium">{c.parType[t]}</dd>
                  </div>
                ))}
              </dl>
            </li>
          );
        })}
      </ul>
    </>
  );
}
