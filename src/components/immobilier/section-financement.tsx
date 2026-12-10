import { HandCoins, Lock, Pencil } from "lucide-react";
import { EtatVide } from "@/components/commun/etat-vide";
import { Pastille } from "@/components/commun/pastille";
import { DialogueFinancement, FormulaireReel } from "@/components/finances/argent";
import { Bloc } from "@/components/tableaux/commun";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { lirePrevuReel, listeFinanceurs } from "@/lib/argent-serveur";
import type { LignePrevuReel } from "@/lib/calculs/tresorerie";
import { date, euros, pourcent } from "@/lib/format";
import { exigerAcces } from "@/lib/session";
import { listerSocietes } from "@/lib/societes-serveur";
import type { Database } from "@/lib/supabase/database.types";
import { cn } from "@/lib/utils";

type Operation = Database["public"]["Views"]["operations_vue"]["Row"];

/** Un écart est mauvais quand un coût monte ou quand la revente (ou le bénéfice) baisse. */
function tonEcart(l: LignePrevuReel): string {
  if (l.ecart === null || l.ecart === 0) return "text-muted-foreground";
  const mauvais = l.sens === "cout" ? l.ecart > 0 : l.ecart < 0;
  return mauvais ? "text-destructive" : "text-success";
}

/**
 * Onglet « Financement » de la fiche opération (phase 7b) : qui finance quoi et combien
 * ça coûte, puis le prévu, le réel et l'écart sur toute l'opération (D-078).
 */
export async function SectionFinancement({ op, modifiable }: { op: Operation; modifiable: boolean }) {
  const { supabase } = await exigerAcces("/immobilier");
  const id = op.id!;
  const [{ lignes: tableau, financements: lignes, interets }, financeurs, societes] = await Promise.all([
    lirePrevuReel(supabase, op),
    modifiable ? listeFinanceurs(supabase) : Promise.resolve([]),
    modifiable ? listerSocietes() : Promise.resolve([]),
  ]);
  const total = lignes.reduce((s, f) => s + f.montant, 0);
  const resteAFinancer = op.cout_total === null ? null : op.cout_total - total;
  const qui = (c: { societe: string | null; prenom: string | null; nom: string | null } | null) =>
    c ? c.societe ?? [c.prenom, c.nom].filter(Boolean).join(" ") : null;
  const options = societes.map((s) => ({ id: s.id, nom: s.nom }));
  const operations = [{ id, ref: op.ref, titre: op.titre }];

  return (
    <div className="grid gap-4">
      {op.cloture_le && (
        <p role="status" className="flex flex-wrap items-center gap-2 rounded-lg border border-success/40 bg-success/10 px-3 py-2 text-sm">
          <Lock className="size-4 text-success" aria-hidden="true" />
          Résultat figé le {date(op.cloture_le)} : bénéfice <strong className="chiffres">{euros(op.cloture_benefice)}</strong>, marge{" "}
          <strong className="chiffres">{pourcent(op.cloture_marge_pct)}</strong>.
        </p>
      )}

      <Bloc
        titre="Qui finance"
        compteur={lignes.length}
        className="gap-3"
      >
        <div className="grid gap-3 px-4">
          <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
            <p className="text-muted-foreground">
              Total <strong className="chiffres text-foreground">{euros(total)}</strong>
              {resteAFinancer !== null && (
                <>
                  {" "}
                  · coût total <span className="chiffres">{euros(op.cout_total)}</span> ·{" "}
                  {resteAFinancer > 0 ? (
                    <span>
                      reste à financer <strong className="chiffres text-foreground">{euros(resteAFinancer)}</strong>
                    </span>
                  ) : (
                    <span className="text-success">entièrement financé</span>
                  )}
                </>
              )}
            </p>
            {modifiable && <DialogueFinancement societes={options} operations={operations} financeurs={financeurs} operationId={id} />}
          </div>
          {lignes.length === 0 ? (
            <EtatVide Icone={HandCoins} titre="Aucun financement" description="Ajoutez l'apport, le prêt et les investisseurs : le coût réel du financement se calcule tout seul." />
          ) : (
            <ul className="grid gap-2">
              {lignes.map((f, i) => (
                <li key={f.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border px-3 py-2 text-sm" data-testid="financement-operation">
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium">{f.libelle}</span>
                    <span className="text-xs text-muted-foreground">
                      {[
                        f.type,
                        qui(f.contacts),
                        f.taux_annuel_pct !== null ? `${pourcent(f.taux_annuel_pct)} par an` : null,
                        f.echeance ? `échéance ${date(f.echeance)}` : null,
                        f.ordre_remboursement ? `remboursé en ${f.ordre_remboursement === 1 ? "1er" : `${f.ordre_remboursement}e`}` : null,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  </span>
                  <span className="chiffres font-semibold">{euros(f.montant)}</span>
                  {interets.get(f.id) != null && (
                    <span className="chiffres text-xs text-muted-foreground">+ {euros(interets.get(f.id))} d&apos;intérêts</span>
                  )}
                  {f.rembourse_le ? (
                    <Pastille ton="discret">Remboursé</Pastille>
                  ) : (
                    <Pastille ton={f.statut === "Signé" ? "bon" : f.statut === "Connu" ? "info" : "alerte"}>{f.statut}</Pastille>
                  )}
                  {modifiable && (
                    <DialogueFinancement
                      societes={options}
                      operations={operations}
                      financeurs={financeurs}
                      operationId={id}
                      financement={f}
                      declencheur={
                        <Button variant="ghost" size="icon" className="size-9" aria-label={`Modifier ${f.libelle} (${i + 1})`}>
                          <Pencil className="size-4" aria-hidden="true" />
                        </Button>
                      }
                    />
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </Bloc>

      <Bloc titre="Prévu, réel et écart">
        <div className="grid gap-4 px-2 sm:px-4">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Poste</TableHead>
                <TableHead className="text-right">Prévu</TableHead>
                <TableHead className="text-right">Réel</TableHead>
                <TableHead className="text-right">Écart</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {tableau.map((l) => (
                <TableRow key={l.poste} className={cn(l.sens === "resultat" && "border-t-2 font-semibold")}>
                  <TableCell>{l.poste}</TableCell>
                  <TableCell className="chiffres text-right">{euros(l.prevu)}</TableCell>
                  <TableCell className={cn("chiffres text-right", l.reel === null && "text-muted-foreground")}>{l.reel === null ? "à renseigner" : euros(l.reel)}</TableCell>
                  <TableCell className={cn("chiffres text-right", tonEcart(l))}>
                    {l.ecart === null ? "—" : `${l.ecart > 0 ? "+" : l.ecart < 0 ? "−" : ""}${euros(Math.abs(l.ecart))}`}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <p className="px-2 text-xs text-muted-foreground">
            Travaux réels : dépenses du chantier (payées et engagées). Autres frais : dépenses saisies sur l&apos;opération. Financement réel : intérêts des prêts
            du registre. Un poste « à renseigner » reprend le prévu dans le bénéfice réel. Le résultat se fige au passage en « Vendu ».
          </p>
          {modifiable && !op.cloture_le && (
            <div className="border-t px-2 pt-4">
              <FormulaireReel operation={{ id, prix_achat_reel: op.prix_achat_reel, frais_notaire_reels: op.frais_notaire_reels, revente_reelle: op.revente_reelle, frais_vente_reels: op.frais_vente_reels }} />
            </div>
          )}
        </div>
      </Bloc>
    </div>
  );
}
