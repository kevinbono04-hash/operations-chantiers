import { Gavel, Pencil } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { EnTetePage } from "@/components/commun/en-tete-page";
import { EtatVide } from "@/components/commun/etat-vide";
import { Pastille } from "@/components/commun/pastille";
import { PastilleSociete } from "@/components/coque/selecteur-societe";
import { BoutonRouvrir, DialogueDecision, DialogueTrancher } from "@/components/semaine";
import { TON_IMPACT } from "@/components/tableaux/semaine";
import { Button } from "@/components/ui/button";
import { aujourdhuiParis, date } from "@/lib/format";
import { exigerAcces } from "@/lib/session";
import { lireSocieteActive, societesParId } from "@/lib/societes-serveur";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Décisions" };

export default async function PageDecisions({ searchParams }: PageProps<"/decisions">) {
  const { supabase, profil } = await exigerAcces("/decisions");
  const tranchees = (await searchParams).vue === "tranchees";
  const [active, societes] = await Promise.all([lireSocieteActive(), societesParId()]);
  const aujourdhui = aujourdhuiParis();
  let requete = supabase
    .from("decisions")
    .select(
      "id, ref, titre, contexte, societe_id, operation_id, chantier_id, decideur_id, echeance, impact, statut, decision_prise, decidee_le, profiles!decisions_decideur_id_fkey(nom), operations(ref, titre), chantiers(ref, nom)",
    )
    .is("archived_at", null);
  requete = tranchees
    ? requete.neq("statut", "Ouverte").order("decidee_le", { ascending: false })
    : requete.eq("statut", "Ouverte").order("echeance", { nullsFirst: false });
  if (active) requete = requete.or(`societe_id.eq.${active.id},societe_id.is.null`);
  const [{ data }, { data: profils }, { data: operations }, { data: chantiers }] = await Promise.all([
    requete,
    supabase.from("profiles").select("id, nom").in("role", ["direction", "developpement"]).eq("actif", true).order("nom"),
    supabase.from("operations").select("id, ref, titre").not("statut", "in", "(Vendu,Abandonné)").is("archived_at", null).order("ref"),
    supabase.from("chantiers").select("id, ref, nom").neq("statut", "Terminé").is("archived_at", null).order("ref"),
  ]);
  const decisions = data ?? [];
  const options = {
    societes: [...societes.values()].map((s) => ({ id: s.id, nom: s.nom })),
    operations: operations ?? [],
    chantiers: chantiers ?? [],
    profils: profils ?? [],
  };

  return (
    <>
      <EnTetePage
        titre={active ? `Décisions · ${active.nom}` : "Décisions"}
        description="Le registre des décisions entre associés : la question, qui tranche, pour quand, et ce qui a été décidé."
        actions={<DialogueDecision {...options} decideurParDefaut={profil.role === "direction" ? profil.id : undefined} />}
      />

      <nav aria-label="Vue du registre" className="mb-4 flex gap-2">
        {[
          { cle: false, libelle: "À prendre", href: "/decisions" },
          { cle: true, libelle: "Tranchées", href: "/decisions?vue=tranchees" },
        ].map((o) => (
          <Link
            key={o.libelle}
            href={o.href}
            aria-current={o.cle === tranchees ? "page" : undefined}
            className={cn(
              "inline-flex min-h-11 items-center rounded-full border px-4 text-sm lg:min-h-9",
              o.cle === tranchees ? "border-primary bg-primary text-primary-foreground" : "hover:bg-accent",
            )}
          >
            {o.libelle}
          </Link>
        ))}
      </nav>

      {decisions.length === 0 ? (
        <EtatVide
          Icone={Gavel}
          titre={tranchees ? "Aucune décision tranchée" : "Aucune décision en attente"}
          description="Notez ici chaque question à trancher entre associés, avec son échéance."
          action={tranchees ? undefined : <DialogueDecision {...options} />}
        />
      ) : (
        <ul className="grid gap-3">
          {decisions.map((d) => {
            const retard = d.statut === "Ouverte" && d.echeance !== null && d.echeance < aujourdhui;
            const societe = d.societe_id ? societes.get(d.societe_id) : null;
            return (
              <li key={d.id} id={d.ref ?? undefined} className="scroll-mt-24 rounded-xl border bg-card p-4" data-testid="decision">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-xs text-muted-foreground">{d.ref}</p>
                    <h2 className="font-semibold">{d.titre}</h2>
                    {d.contexte && <p className="mt-1 text-sm text-muted-foreground">{d.contexte}</p>}
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    {d.statut === "Ouverte" ? (
                      <>
                        <DialogueTrancher id={d.id} titre={d.titre} aujourdhui={aujourdhui} />
                        <DialogueDecision
                          {...options}
                          decision={d}
                          declencheur={
                            <Button variant="ghost" size="icon" className="size-11 lg:size-8" aria-label={`Modifier : ${d.titre}`}>
                              <Pencil className="size-4" aria-hidden="true" />
                            </Button>
                          }
                        />
                      </>
                    ) : (
                      <BoutonRouvrir id={d.id} titre={d.titre} />
                    )}
                  </div>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-1.5 text-sm">
                  <Pastille ton={TON_IMPACT[d.impact]}>Impact {d.impact.toLowerCase()}</Pastille>
                  {d.statut !== "Ouverte" && <Pastille ton={d.statut === "Décidée" ? "bon" : "discret"}>{d.statut}</Pastille>}
                  {societe && <PastilleSociete societe={societe} />}
                  {d.operations && (
                    <Link href={`/immobilier/${d.operations.ref}`} className="font-medium text-primary hover:underline">
                      {d.operations.ref}
                    </Link>
                  )}
                  {d.chantiers && (
                    <Link href={`/chantiers/${d.chantiers.ref}`} className="font-medium text-primary hover:underline">
                      {d.chantiers.ref}
                    </Link>
                  )}
                  <span className="text-muted-foreground">· {d.profiles?.nom ?? "qui tranche ?"}</span>
                  {d.statut === "Ouverte" && d.echeance && (
                    <span className={cn(retard ? "font-medium text-destructive" : "text-muted-foreground")}>
                      · {retard ? "en retard, " : ""}pour le {date(d.echeance)}
                    </span>
                  )}
                </div>
                {d.statut !== "Ouverte" && (
                  <p className="mt-3 rounded-lg bg-muted/60 p-3 text-sm">
                    <span className="font-medium">{d.statut === "Décidée" ? "Décidé" : "Abandonné"} le {date(d.decidee_le)}</span>
                    {d.decision_prise && <> : {d.decision_prise}</>}
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
