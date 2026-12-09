import { NotebookPen } from "lucide-react";
import type { Metadata } from "next";
import { EnTetePage } from "@/components/commun/en-tete-page";
import { EtatVide } from "@/components/commun/etat-vide";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { date } from "@/lib/format";
import { exigerAcces } from "@/lib/session";

export const metadata: Metadata = { title: "Comptes rendus" };

export default async function PageComptesRendus() {
  const { supabase, profil } = await exigerAcces("/comptes-rendus");
  const { data } = await supabase
    .from("comptes_rendus")
    .select("id, date_cr, appels, contacts_utiles, visites, devis, relances, signatures, meilleure_opportunite, blocages, statut, profiles!comptes_rendus_profil_id_fkey(nom)")
    .is("archived_at", null)
    .order("date_cr", { ascending: false })
    .limit(40);
  const equipe = profil.role === "direction";
  const liste = data ?? [];
  return (
    <>
      <EnTetePage
        titre="Comptes rendus"
        description={
          equipe
            ? "Les comptes rendus de toute l'équipe. Le formulaire du soir arrive en phase 5."
            : "Votre historique. Le formulaire du soir prérempli arrive en phase 5."
        }
      />
      {liste.length === 0 ? (
        <EtatVide Icone={NotebookPen} titre="Aucun compte rendu" description="Vos comptes rendus du soir apparaîtront ici." />
      ) : (
        <div className="relative overflow-x-auto rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                {equipe && <TableHead>Personne</TableHead>}
                <TableHead className="text-right">Appels</TableHead>
                <TableHead className="text-right">Contacts utiles</TableHead>
                <TableHead className="text-right">Visites</TableHead>
                <TableHead className="text-right">Devis</TableHead>
                <TableHead className="text-right">Signatures</TableHead>
                <TableHead>Meilleure opportunité</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {liste.map((c) => (
                <TableRow key={c.id}>
                  <TableCell className="chiffres font-medium">{date(c.date_cr)}</TableCell>
                  {equipe && <TableCell>{c.profiles?.nom}</TableCell>}
                  <TableCell className="chiffres text-right">{c.appels}</TableCell>
                  <TableCell className="chiffres text-right">{c.contacts_utiles}</TableCell>
                  <TableCell className="chiffres text-right">{c.visites}</TableCell>
                  <TableCell className="chiffres text-right">{c.devis}</TableCell>
                  <TableCell className="chiffres text-right">{c.signatures}</TableCell>
                  <TableCell className="max-w-72 truncate text-sm text-muted-foreground">{c.meilleure_opportunite}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </>
  );
}
