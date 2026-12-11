import Link from "next/link";
import { PastilleSociete } from "@/components/coque/selecteur-societe";
import { MiniCourbe } from "@/components/finances/courbe-tresorerie";
import { Card } from "@/components/ui/card";
import { remunerationClub } from "@/lib/calculs/spv";
import { date, euros } from "@/lib/format";
import type { Societe } from "@/lib/societes";
import { listerSocietes } from "@/lib/societes-serveur";
import { chiffresSociete } from "@/lib/societes-tableau";
import type { createClient } from "@/lib/supabase/server";
import { lireTresorerie } from "@/lib/tresorerie-serveur";
import { cn } from "@/lib/utils";

type Client = Awaited<ReturnType<typeof createClient>>;

const ACTIVES = ["Nouveau", "À chiffrer", "Analysé", "Visité", "Offre faite", "Offre acceptée", "Compromis", "Acheté", "En travaux", "En vente"];
const TON = { bon: "text-success", alerte: "text-warning-foreground dark:text-warning", danger: "text-destructive" } as const;

/**
 * Une carte par société (direction) : sa trésorerie prévue en courbe, puis les chiffres de son
 * activité. Les leads de rénovation, qui n'ont pas de société, vont à la société de rénovation.
 */
export async function CartesSocietes({ supabase, societe }: { supabase: Client; societe: Societe | null }) {
  const toutes = (await listerSocietes()).filter((s) => !societe || s.id === societe.id);
  const renovation = toutes.find((s) => s.activite === "Rénovation");
  const [ops, chantiers, leads, club, tresorerie] = await Promise.all([
    supabase.from("operations_vue").select("id, societe_id, statut, benefice, capital_necessaire").in("statut", ACTIVES).is("archived_at", null),
    supabase
      .from("chantiers_vue")
      .select("societe_id, statut, budget, depense_ht, engage_ht, jours_retard, reste_a_encaisser")
      .neq("statut", "Terminé")
      .is("archived_at", null),
    renovation ? supabase.from("leads_vue").select("etape, devis_ht, marge_ponderee").is("archived_at", null) : Promise.resolve({ data: [] }),
    toutes.some((s) => s.activite === "Club")
      ? supabase.from("accompagnements_club").select("operation_id, formule, honoraires, pourcentage").is("archived_at", null)
      : Promise.resolve({ data: [] }),
    lireTresorerie(supabase, toutes),
  ]);
  const operations = ops.data ?? [];

  const cartes = toutes.map((s) => {
    const siennes = operations.filter((o) => o.societe_id === s.id);
    const remunerations = (club.data ?? []).flatMap((a) => {
      const op = siennes.find((o) => o.id === a.operation_id);
      return op ? [remunerationClub({ ...a, benefice: op.benefice })] : [];
    });
    return {
      societe: s,
      tresorerie: tresorerie.societes.find((t) => t.societe.id === s.id) ?? null,
      chiffres: chiffresSociete(s.activite, {
        operations: siennes,
        chantiers: (chantiers.data ?? []).filter((c) => c.societe_id === s.id),
        leads: s.id === renovation?.id ? (leads.data ?? []) : [],
        remunerationsClub: remunerations,
      }),
    };
  });

  return (
    <section aria-labelledby="titre-societes">
      <div className="mb-2 flex items-baseline justify-between gap-2">
        <h2 id="titre-societes" className="text-sm font-semibold">
          {societe ? "La société" : "Vos sociétés"}
        </h2>
        <Link href="/finances/tresorerie" className="text-xs text-muted-foreground hover:text-foreground">
          Trésorerie détaillée
        </Link>
      </div>
      <ul className={cn("grid gap-3", cartes.length > 1 && "lg:grid-cols-2")} data-testid="par-societe">
        {cartes.map(({ societe: s, tresorerie: t, chiffres }) => {
          const bas = t?.projection.plusBas ?? null;
          const basInquietant = bas !== null && (bas.solde < 0 || (tresorerie.seuil !== null && tresorerie.seuil > 0 && bas.solde < tresorerie.seuil));
          return (
            <li key={s.id} data-testid="carte-societe">
              <Card className="h-full gap-3 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <PastilleSociete societe={s} />
                    <p className="mt-1 text-xs text-muted-foreground">{s.activite}</p>
                  </div>
                  {t && (
                    <div className="text-right">
                      <p className="chiffres text-lg leading-tight font-semibold">{euros(t.solde)}</p>
                      <p className="text-xs text-muted-foreground">{t.aActualiser ? "Solde à actualiser" : "En banque aujourd'hui"}</p>
                    </div>
                  )}
                </div>
                {t && bas ? (
                  <div>
                    <p className="text-xs text-muted-foreground">Trésorerie prévue sur {tresorerie.horizon} jours</p>
                    <MiniCourbe serie={{ id: s.id, nom: s.nom, couleur: s.couleur, points: t.projection.points }} seuil={tresorerie.seuil} />
                    <p className={cn("text-xs", basInquietant ? "text-destructive" : "text-muted-foreground")}>
                      Point bas : {euros(bas.solde)} le {date(bas.date)}
                    </p>
                  </div>
                ) : (
                  <p className="rounded-lg border border-dashed p-3 text-xs text-muted-foreground">
                    Aucun compte bancaire saisi.{" "}
                    <Link href="/finances/tresorerie" className="underline underline-offset-2 hover:text-foreground">
                      Ajouter un compte
                    </Link>{" "}
                    pour voir sa trésorerie.
                  </p>
                )}
                <dl className="grid grid-cols-2 gap-x-3 gap-y-3 border-t pt-3">
                  {chiffres.map((c) => (
                    <div key={c.libelle} className="min-w-0">
                      <dt className="text-xs text-muted-foreground">{c.libelle}</dt>
                      <dd className={cn("chiffres font-semibold", c.ton && TON[c.ton])}>
                        {c.href ? (
                          <Link href={c.href} className="hover:underline">
                            {c.valeur}
                          </Link>
                        ) : (
                          c.valeur
                        )}
                      </dd>
                      {c.detail && <dd className="truncate text-xs text-muted-foreground">{c.detail}</dd>}
                    </div>
                  ))}
                </dl>
              </Card>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
