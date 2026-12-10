import { HandCoins, Pencil, Percent, ShieldCheck, TriangleAlert } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { CarteChiffre } from "@/components/commun/carte-chiffre";
import { EnTetePage } from "@/components/commun/en-tete-page";
import { EtatVide } from "@/components/commun/etat-vide";
import { Pastille } from "@/components/commun/pastille";
import { PastilleSociete } from "@/components/coque/selecteur-societe";
import { BoutonRembourse, DialogueFinancement, StatutFinancement } from "@/components/finances/argent";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { listeFinanceurs } from "@/lib/argent-serveur";
import { interetsFinancement } from "@/lib/calculs/tresorerie";
import { aujourdhuiParis, date, euros, pourcent } from "@/lib/format";
import { exigerAcces } from "@/lib/session";
import { lireSocieteActive, societesParId } from "@/lib/societes-serveur";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Financements" };

export default async function PageFinancements() {
  const { supabase } = await exigerAcces("/finances/financements");
  const [active, societes] = await Promise.all([lireSocieteActive(), societesParId()]);
  const aujourdhui = aujourdhuiParis();
  let requete = supabase
    .from("financements")
    .select(
      "id, societe_id, operation_id, contact_id, type, libelle, montant, taux_annuel_pct, date_debut, echeance, ordre_remboursement, statut, rembourse_le, notes, operations(ref, titre), contacts(societe, prenom, nom)",
    )
    .is("archived_at", null)
    .order("rembourse_le", { nullsFirst: true })
    .order("echeance", { nullsFirst: false });
  if (active) requete = requete.eq("societe_id", active.id);
  const [{ data }, operations, financeurs] = await Promise.all([
    requete,
    supabase.from("operations").select("id, ref, titre").not("statut", "in", "(Vendu,Abandonné)").is("archived_at", null).order("ref"),
    listeFinanceurs(supabase),
  ]);
  const lignes = data ?? [];
  const enCours = lignes.filter((f) => !f.rembourse_le);
  const somme = (l: typeof lignes) => l.reduce((s, f) => s + f.montant, 0);
  const coutAnnuel = enCours.filter((f) => f.type !== "Apport").reduce((s, f) => s + (f.montant * (f.taux_annuel_pct ?? 0)) / 100, 0);
  const tauxMoyen = somme(enCours.filter((f) => f.type !== "Apport")) > 0 ? (coutAnnuel / somme(enCours.filter((f) => f.type !== "Apport"))) * 100 : null;
  const aVerifier = enCours.filter((f) => f.statut === "À vérifier");
  const options = [...societes.values()].map((s) => ({ id: s.id, nom: s.nom }));
  const qui = (c: { societe: string | null; prenom: string | null; nom: string | null } | null) =>
    c ? c.societe ?? [c.prenom, c.nom].filter(Boolean).join(" ") : null;

  return (
    <>
      <EnTetePage
        titre={active ? `Financements · ${active.nom}` : "Financements"}
        description="Apports, comptes courants d'associés, prêts et investisseurs : qui finance quoi, à quel taux, et dans quel ordre on rembourse."
        actions={<DialogueFinancement societes={options} operations={operations.data ?? []} financeurs={financeurs} />}
      />

      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <CarteChiffre libelle="En cours" valeur={euros(somme(enCours))} Icone={HandCoins} detail={`${enCours.length} ligne${enCours.length > 1 ? "s" : ""}`} />
        <CarteChiffre
          libelle="Dont signé"
          valeur={euros(somme(enCours.filter((f) => f.statut === "Signé")))}
          Icone={ShieldCheck}
          ton="bon"
          detail="Contrat ou acte signé"
        />
        <CarteChiffre
          libelle="À vérifier"
          valeur={euros(somme(aVerifier))}
          Icone={TriangleAlert}
          ton={aVerifier.length ? "alerte" : "neutre"}
          detail={`${aVerifier.length} ligne${aVerifier.length > 1 ? "s" : ""} à confirmer`}
        />
        <CarteChiffre
          libelle="Coût annuel des intérêts"
          valeur={euros(coutAnnuel)}
          Icone={Percent}
          detail={tauxMoyen === null ? "Aucun prêt" : `Taux moyen ${pourcent(tauxMoyen)}`}
        />
      </div>

      {lignes.length === 0 ? (
        <EtatVide Icone={HandCoins} titre="Aucun financement" description="Ajoutez les apports, prêts et comptes courants : ils alimentent la trésorerie et le coût réel des opérations." />
      ) : (
        <>
          {/* Téléphone : cartes */}
          <ul className="grid gap-3 md:hidden">
            {lignes.map((f) => (
              <li key={f.id}>
                <Card className={cn("gap-2 px-4 py-3", f.rembourse_le && "opacity-70")}>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-medium">{f.libelle}</p>
                      <p className="text-xs text-muted-foreground">
                        {[f.type, qui(f.contacts), f.operations?.ref].filter(Boolean).join(" · ")}
                      </p>
                    </div>
                    <p className="chiffres shrink-0 font-semibold">{euros(f.montant)}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    <PastilleSociete societe={f.societe_id ? societes.get(f.societe_id) : null} />
                    {f.taux_annuel_pct !== null && <span>{pourcent(f.taux_annuel_pct)} par an</span>}
                    {f.echeance && <span>échéance {date(f.echeance)}</span>}
                    {f.rembourse_le ? <Pastille ton="discret">Remboursé le {date(f.rembourse_le)}</Pastille> : <Pastille ton={f.statut === "Signé" ? "bon" : f.statut === "Connu" ? "info" : "alerte"}>{f.statut}</Pastille>}
                  </div>
                </Card>
              </li>
            ))}
          </ul>

          {/* Ordinateur : tableau */}
          <Card className="hidden gap-0 py-0 md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Financement</TableHead>
                  <TableHead>Opération</TableHead>
                  <TableHead className="text-right">Montant</TableHead>
                  <TableHead className="text-right">Taux</TableHead>
                  <TableHead>Échéance</TableHead>
                  <TableHead className="text-right">Intérêts</TableHead>
                  <TableHead className="text-center">Ordre</TableHead>
                  <TableHead>Statut</TableHead>
                  <TableHead>
                    <span className="sr-only">Actions</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {lignes.map((f) => {
                  const interets = f.type === "Apport" ? null : interetsFinancement(f.montant, f.taux_annuel_pct, f.date_debut, f.echeance);
                  const depasse = !f.rembourse_le && f.echeance && f.echeance < aujourdhui;
                  return (
                    <TableRow key={f.id} className={cn(f.rembourse_le && "text-muted-foreground")} data-testid="ligne-financement">
                      <TableCell className="whitespace-normal">
                        <span className="block font-medium">{f.libelle}</span>
                        <span className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                          {!active && <PastilleSociete societe={f.societe_id ? societes.get(f.societe_id) : null} />}
                          {[f.type, qui(f.contacts)].filter(Boolean).join(" · ")}
                        </span>
                      </TableCell>
                      <TableCell>
                        {f.operations?.ref ? (
                          <Link href={`/immobilier/${f.operations.ref}?onglet=financement`} className="font-medium hover:underline">
                            {f.operations.ref}
                          </Link>
                        ) : (
                          <span className="text-muted-foreground">Société</span>
                        )}
                      </TableCell>
                      <TableCell className="chiffres text-right font-medium">{euros(f.montant)}</TableCell>
                      <TableCell className="chiffres text-right">{f.taux_annuel_pct === null ? "—" : pourcent(f.taux_annuel_pct)}</TableCell>
                      <TableCell className="chiffres whitespace-nowrap">
                        {f.rembourse_le ? `Remboursé le ${date(f.rembourse_le)}` : f.echeance ? date(f.echeance) : "—"}
                        {depasse && (
                          <Pastille ton="danger" className="ml-1.5">
                            Dépassée
                          </Pastille>
                        )}
                      </TableCell>
                      <TableCell className="chiffres text-right">{interets === null ? "—" : euros(interets)}</TableCell>
                      <TableCell className="chiffres text-center">{f.ordre_remboursement ?? "—"}</TableCell>
                      <TableCell>{f.rembourse_le ? <Pastille ton="discret">Remboursé</Pastille> : <StatutFinancement id={f.id} statut={f.statut} libelle={f.libelle} />}</TableCell>
                      <TableCell>
                        <span className="flex items-center justify-end gap-1">
                          {!f.rembourse_le && f.type !== "Apport" && <BoutonRembourse id={f.id} libelle={f.libelle} aujourdhui={aujourdhui} />}
                          <DialogueFinancement
                            societes={options}
                            operations={operations.data ?? []}
                            financeurs={financeurs}
                            financement={f}
                            declencheur={
                              <Button variant="ghost" size="icon" className="size-9" aria-label={`Modifier ${f.libelle}`}>
                                <Pencil className="size-4" aria-hidden="true" />
                              </Button>
                            }
                          />
                        </span>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </Card>
        </>
      )}
    </>
  );
}
