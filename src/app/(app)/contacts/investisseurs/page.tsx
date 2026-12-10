import { CalendarClock, CircleDashed, Handshake, Pencil, ShieldCheck, Sigma } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { CarteChiffre } from "@/components/commun/carte-chiffre";
import { EnTetePage } from "@/components/commun/en-tete-page";
import { EtatVide } from "@/components/commun/etat-vide";
import { Pastille } from "@/components/commun/pastille";
import { PastilleSociete } from "@/components/coque/selecteur-societe";
import { DialogueEngagement, NiveauEngagement } from "@/components/partenaires";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { nomContact } from "@/lib/contacts";
import { aujourdhuiParis, date, euros, pourcent } from "@/lib/format";
import { NIVEAUX_ENGAGEMENT, parInvestisseur, totauxEngagements } from "@/lib/partenaires";
import { exigerAcces } from "@/lib/session";
import { lireSocieteActive, societesParId } from "@/lib/societes-serveur";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Investisseurs" };

const AIDE_NIVEAU: Record<string, string> = {
  Intention: "Intéressé, rien de promis",
  "Accord verbal": "Montant et taux annoncés",
  "Contrat signé": "Engagement ferme",
};

type ContactCourt = { id: string; societe: string | null; prenom: string | null; nom: string | null };
const nomInvestisseur = (c: ContactCourt | null) => (c ? c.societe ?? nomContact(c) : "Investisseur");

export default async function PageInvestisseurs() {
  const { supabase } = await exigerAcces("/contacts/investisseurs");
  const [active, societes] = await Promise.all([lireSocieteActive(), societesParId()]);
  const aujourdhui = aujourdhuiParis();
  let requete = supabase
    .from("engagements_investisseurs")
    .select(
      "id, contact_id, societe_id, operation_id, montant, taux_annuel_pct, niveau, prochaine_etape, prochaine_date, financement_id, notes, contacts(id, societe, prenom, nom), operations(ref, titre)",
    )
    .is("archived_at", null)
    .order("prochaine_date", { nullsFirst: false });
  // Une société choisie : ses engagements, et ceux qui ne visent encore aucune société.
  if (active) requete = requete.or(`societe_id.eq.${active.id},societe_id.is.null`);
  const [{ data }, { data: contacts }, { data: operations }] = await Promise.all([
    requete,
    supabase.from("contacts").select("id, societe, prenom, nom").eq("type", "investisseur").is("archived_at", null).order("nom"),
    supabase.from("operations").select("id, ref, titre").not("statut", "in", "(Vendu,Abandonné)").is("archived_at", null).order("ref"),
  ]);
  const engagements = data ?? [];
  const totaux = totauxEngagements(engagements);
  const groupes = parInvestisseur(engagements);
  const investisseurs = (contacts ?? []).map((c) => ({ id: c.id, nom: nomInvestisseur(c) }));
  const options = [...societes.values()].map((s) => ({ id: s.id, nom: s.nom }));
  const dialogue = { investisseurs, societes: options, operations: operations ?? [] };

  return (
    <>
      <EnTetePage
        titre={active ? `Investisseurs · ${active.nom}` : "Investisseurs"}
        description="Qui est prêt à financer, combien, et où en est chaque engagement : de l'intention au contrat signé."
        actions={<DialogueEngagement {...dialogue} />}
      />

      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <CarteChiffre
          libelle="Signé"
          valeur={euros(totaux.signe)}
          Icone={ShieldCheck}
          ton="bon"
          detail={`${totaux.parNiveau["Contrat signé"].nombre} contrat${totaux.parNiveau["Contrat signé"].nombre > 1 ? "s" : ""}`}
        />
        <CarteChiffre libelle="Accord verbal" valeur={euros(totaux.parNiveau["Accord verbal"].montant)} Icone={Handshake} detail="À transformer en contrat" />
        <CarteChiffre libelle="Intentions" valeur={euros(totaux.parNiveau.Intention.montant)} Icone={CircleDashed} detail="À relancer" />
        <CarteChiffre libelle="Total évoqué" valeur={euros(totaux.evoque)} Icone={Sigma} detail={`Dont ${pourcent(totaux.partSignee)} signé`} />
      </div>

      {engagements.length === 0 ? (
        <EtatVide
          Icone={Handshake}
          titre="Aucun engagement"
          description="Ajoutez un contact de type « Investisseur » dans le carnet, puis notez ce qu'il est prêt à mettre."
          action={<DialogueEngagement {...dialogue} />}
        />
      ) : (
        <>
          <div className="grid gap-4 lg:grid-cols-3">
            {NIVEAUX_ENGAGEMENT.map((niveau) => {
              const liste = engagements.filter((e) => e.niveau === niveau);
              return (
                <section key={niveau} aria-labelledby={`col-${niveau}`} className="rounded-xl border bg-muted/30 p-3" data-testid="colonne-engagements">
                  <header className="mb-3 flex items-baseline justify-between gap-2">
                    <div>
                      <h2 id={`col-${niveau}`} className="font-semibold">
                        {niveau} <span className="text-sm font-normal text-muted-foreground">· {liste.length}</span>
                      </h2>
                      <p className="text-xs text-muted-foreground">{AIDE_NIVEAU[niveau]}</p>
                    </div>
                    <span className="chiffres text-sm font-semibold">{euros(totaux.parNiveau[niveau].montant)}</span>
                  </header>
                  <ul className="space-y-2">
                    {liste.length === 0 && <li className="rounded-lg border border-dashed p-3 text-sm text-muted-foreground">Aucun engagement à ce niveau.</li>}
                    {liste.map((e) => {
                      const nom = nomInvestisseur(e.contacts);
                      const societe = e.societe_id ? societes.get(e.societe_id) : null;
                      const enRetard = e.prochaine_date !== null && e.prochaine_date < aujourdhui && e.niveau !== "Contrat signé";
                      return (
                        <li key={e.id} className="rounded-lg border bg-card p-3 shadow-xs" data-testid="carte-engagement">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <Link href={`/contacts/${e.contact_id}`} className="font-medium hover:underline">
                                {nom}
                              </Link>
                              <p className="chiffres text-lg font-semibold">
                                {euros(e.montant)}
                                {e.taux_annuel_pct !== null && <span className="ml-1.5 text-sm font-normal text-muted-foreground">à {pourcent(e.taux_annuel_pct)}</span>}
                              </p>
                            </div>
                            <DialogueEngagement
                              {...dialogue}
                              engagement={e}
                              declencheur={
                                <Button variant="ghost" size="icon" className="size-11 shrink-0 lg:size-9" aria-label={`Modifier l'engagement de ${nom}`}>
                                  <Pencil className="size-4" aria-hidden="true" />
                                </Button>
                              }
                            />
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-sm">
                            {e.operations ? (
                              <Link href={`/immobilier/${e.operations.ref}?onglet=financement`} className="font-medium text-primary hover:underline">
                                {e.operations.ref}
                              </Link>
                            ) : null}
                            {societe ? <PastilleSociete societe={societe} /> : !e.operations && <span className="text-muted-foreground">Société à préciser</span>}
                            {e.financement_id && <Pastille ton="bon">Dans les financements</Pastille>}
                          </div>
                          {e.prochaine_etape && (
                            <p className={cn("mt-2 flex items-center gap-1.5 text-sm", enRetard ? "text-destructive" : "text-muted-foreground")}>
                              <CalendarClock className="size-4 shrink-0" aria-hidden="true" />
                              <span>
                                {e.prochaine_etape}
                                {e.prochaine_date && ` · ${enRetard ? "en retard depuis le" : "le"} ${date(e.prochaine_date)}`}
                              </span>
                            </p>
                          )}
                          <div className="mt-2">
                            <NiveauEngagement id={e.id} niveau={e.niveau} libelle={`${nom} (${euros(e.montant)})`} />
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              );
            })}
          </div>

          <h2 className="mt-8 mb-3 font-semibold">Par investisseur</h2>
          <div className="relative overflow-x-auto rounded-xl border bg-card">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Investisseur</TableHead>
                  <TableHead className="text-right">Signé</TableHead>
                  <TableHead className="text-right">Évoqué</TableHead>
                  <TableHead className="text-right">Engagements</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {groupes.map((g) => (
                  <TableRow key={g.contact_id} data-testid="ligne-investisseur">
                    <TableCell>
                      <Link href={`/contacts/${g.contact_id}`} className="font-medium hover:underline">
                        {nomInvestisseur(g.engagements[0]?.contacts ?? null)}
                      </Link>
                    </TableCell>
                    <TableCell className="chiffres text-right font-medium">{euros(g.signe)}</TableCell>
                    <TableCell className="chiffres text-right">{euros(g.evoque)}</TableCell>
                    <TableCell className="chiffres text-right">{g.engagements.length}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </>
      )}
    </>
  );
}
