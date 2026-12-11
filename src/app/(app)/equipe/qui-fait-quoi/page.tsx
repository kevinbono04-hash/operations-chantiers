import { Users } from "lucide-react";
import type { Metadata } from "next";
import { EnTetePage } from "@/components/commun/en-tete-page";
import { EtatVide } from "@/components/commun/etat-vide";
import { CelluleRaci, FormulaireActivite } from "@/components/semaine";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { LIBELLES_ROLES, type Role } from "@/lib/roles";
import { LETTRES_RACI } from "@/lib/semaine";
import { exigerAcces } from "@/lib/session";

export const metadata: Metadata = { title: "Qui fait quoi" };

const ORDRE_ROLE: Record<string, number> = { direction: 0, developpement: 1, execution: 2 };

export default async function PageQuiFaitQuoi() {
  const { supabase, profil } = await exigerAcces("/equipe/qui-fait-quoi");
  const modifiable = profil.role === "direction";
  const [{ data: profils }, { data: activites }, { data: cellules }] = await Promise.all([
    supabase.from("profiles").select("id, nom, role").in("role", ["direction", "developpement", "execution"]).eq("actif", true),
    supabase.from("activites_equipe").select("id, nom").is("archived_at", null).order("ordre").order("nom"),
    supabase.from("qui_fait_quoi").select("activite_id, profil_id, lettre"),
  ]);
  const personnes = (profils ?? []).sort((a, b) => ORDRE_ROLE[a.role] - ORDRE_ROLE[b.role] || a.nom.localeCompare(b.nom, "fr"));
  const lettre = (a: string, p: string) => cellules?.find((c) => c.activite_id === a && c.profil_id === p)?.lettre ?? null;

  return (
    <>
      <EnTetePage
        titre="Qui fait quoi"
        description={
          <span>
            {Object.entries(LETTRES_RACI).map(([l, sens], i) => (
              <span key={l}>
                {i > 0 && " · "}
                <strong>{l}</strong> {sens.toLowerCase()}
              </span>
            ))}
            {modifiable ? " · Choisissez une lettre dans chaque case." : ""}
          </span>
        }
      />
      {(activites ?? []).length === 0 ? (
        <EtatVide Icone={Users} titre="Aucune activité" description="Ajoutez les grandes activités du groupe, puis indiquez qui les réalise." action={modifiable ? <FormulaireActivite /> : undefined} />
      ) : (
        <div className="relative overflow-x-auto rounded-xl border bg-card">
          <Table data-testid="matrice-raci">
            <TableHeader>
              <TableRow>
                <TableHead className="sticky left-0 z-10 bg-card">Activité</TableHead>
                {personnes.map((p) => (
                  <TableHead key={p.id} className="text-center">
                    <span className="block">{p.nom}</span>
                    <span className="block text-xs font-normal text-muted-foreground">{LIBELLES_ROLES[p.role as Role]}</span>
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {(activites ?? []).map((a) => (
                <TableRow key={a.id}>
                  <TableCell className="sticky left-0 z-10 bg-card font-medium">{a.nom}</TableCell>
                  {personnes.map((p) => (
                    <TableCell key={p.id} className="text-center">
                      <CelluleRaci activiteId={a.id} profilId={p.id} lettre={lettre(a.id, p.id)} libelle={`${a.nom} : ${p.nom}`} modifiable={modifiable} />
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
      {modifiable && (activites ?? []).length > 0 && (
        <div className="mt-4">
          <FormulaireActivite />
        </div>
      )}
    </>
  );
}
