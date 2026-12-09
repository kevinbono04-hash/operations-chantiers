import { Receipt } from "lucide-react";
import type { Metadata } from "next";
import { CarteChiffre } from "@/components/commun/carte-chiffre";
import { EnTetePage } from "@/components/commun/en-tete-page";
import { EtatVide } from "@/components/commun/etat-vide";
import { Pastille, type Ton } from "@/components/commun/pastille";
import { Bloc } from "@/components/tableaux/commun";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { date, euros, ilYA } from "@/lib/format";
import { lireParametres } from "@/lib/parametres";
import { exigerAcces } from "@/lib/session";

export const metadata: Metadata = { title: "Finances" };

const TON_FACTURE: Record<string, Ton> = {
  Brouillon: "discret",
  Émise: "info",
  "Partiellement payée": "alerte",
  Payée: "bon",
  Annulée: "discret",
};

export default async function PageFinances() {
  const { supabase } = await exigerAcces("/finances");
  const seuil = (await lireParametres()).valeur("seuil_validation_depense_ht");
  const [attente, depenses, factures, chantiers] = await Promise.all([
    supabase
      .from("depenses")
      .select("id, libelle, montant_ht, montant_ttc, date_depense, created_at, chantiers_vue(ref, nom), operations(ref), profiles!depenses_proposee_par_fkey(nom)")
      .eq("validation_statut", "En attente")
      .is("archived_at", null)
      .order("created_at", { ascending: false }),
    supabase
      .from("depenses")
      .select("id, libelle, montant_ht, statut, validation_statut, date_depense, chantiers_vue(ref), operations(ref), contacts(societe)")
      .is("archived_at", null)
      .order("date_depense", { ascending: false })
      .limit(20),
    supabase
      .from("factures")
      .select("id, ref, type, montant_ttc, emise_le, echeance, statut, chantiers_vue(ref, nom), encaissements(montant)")
      .is("archived_at", null)
      .order("emise_le", { ascending: false }),
    supabase.from("chantiers_vue").select("facture_ttc, encaisse, reste_a_encaisser").is("archived_at", null),
  ]);
  const somme = (cle: "facture_ttc" | "encaisse" | "reste_a_encaisser") =>
    (chantiers.data ?? []).reduce((s, c) => s + (c[cle] ?? 0), 0);

  return (
    <>
      <EnTetePage titre="Finances" description={`Validation au-dessus de ${euros(seuil)} HT (Paramètres). Le bouton « Valider » arrive en phase 4.`} />
      <section aria-label="Trésorerie des chantiers" className="mb-4 grid grid-cols-3 gap-3">
        <CarteChiffre libelle="Facturé TTC" valeur={euros(somme("facture_ttc"))} />
        <CarteChiffre libelle="Encaissé" valeur={euros(somme("encaisse"))} ton="bon" />
        <CarteChiffre libelle="Reste à encaisser" valeur={euros(somme("reste_a_encaisser"))} ton="alerte" />
      </section>
      <div className="grid gap-4 lg:grid-cols-2">
        <Bloc titre="Dépenses en attente de validation" compteur={attente.data?.length ?? 0} className="lg:col-span-2">
          {(attente.data ?? []).length === 0 ? (
            <EtatVide Icone={Receipt} titre="Rien à valider" description="Les dépenses proposées au-dessus du seuil apparaîtront ici." />
          ) : (
            <ul className="divide-y">
              {(attente.data ?? []).map((d) => (
                <li key={d.id} className="flex min-h-14 items-center gap-3 py-2.5 text-sm">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{d.libelle}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {d.chantiers_vue ? `${d.chantiers_vue.ref} · ${d.chantiers_vue.nom}` : d.operations?.ref} · proposée par {d.profiles?.nom}{" "}
                      {ilYA(d.created_at)}
                    </span>
                  </span>
                  <Pastille ton="alerte">En attente</Pastille>
                  <span className="chiffres w-24 text-right font-semibold">{euros(d.montant_ht)} HT</span>
                </li>
              ))}
            </ul>
          )}
        </Bloc>
        <Bloc titre="Factures" compteur={factures.data?.length ?? 0}>
          <div className="relative -mx-4 overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-4">Réf.</TableHead>
                  <TableHead>Chantier</TableHead>
                  <TableHead className="text-right">TTC</TableHead>
                  <TableHead className="pr-4">Statut</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(factures.data ?? []).map((f) => (
                  <TableRow key={f.id}>
                    <TableCell className="pl-4 font-medium">
                      {f.ref}
                      <span className="block text-xs font-normal text-muted-foreground">
                        {f.type} · {date(f.emise_le)}
                      </span>
                    </TableCell>
                    <TableCell className="text-sm">{f.chantiers_vue?.ref}</TableCell>
                    <TableCell className="chiffres text-right">{euros(f.montant_ttc)}</TableCell>
                    <TableCell className="pr-4">
                      <Pastille ton={TON_FACTURE[f.statut]}>{f.statut}</Pastille>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </Bloc>
        <Bloc titre="Dernières dépenses">
          <ul className="divide-y">
            {(depenses.data ?? []).map((d) => (
              <li key={d.id} className="flex min-h-11 items-center gap-3 py-2 text-sm">
                <span className="min-w-0 flex-1">
                  <span className="block truncate">{d.libelle}</span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {d.chantiers_vue?.ref ?? d.operations?.ref} · {date(d.date_depense)} · {d.statut}
                    {d.contacts?.societe && ` · ${d.contacts.societe}`}
                  </span>
                </span>
                <span className="chiffres text-right font-medium">{euros(d.montant_ht)}</span>
              </li>
            ))}
          </ul>
        </Bloc>
      </div>
    </>
  );
}
