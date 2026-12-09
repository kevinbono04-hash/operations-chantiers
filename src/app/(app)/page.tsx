import type { Metadata } from "next";
import { AccesRefuse } from "@/components/commun/acces-refuse";
import { TableauDeveloppement } from "@/components/tableaux/developpement";
import { TableauDirection } from "@/components/tableaux/direction";
import { TableauExecution } from "@/components/tableaux/execution";
import { TableauSousTraitant } from "@/components/tableaux/sous-traitant";
import { exigerProfil } from "@/lib/session";

export const metadata: Metadata = { title: "Tableau de bord" };

export default async function PageTableauDeBord({ searchParams }: PageProps<"/">) {
  const { supabase, profil } = await exigerProfil();
  const { acces } = await searchParams;
  const props = { supabase, profil };
  return (
    <>
      {acces === "refuse" && <AccesRefuse />}
      {profil.role === "direction" && <TableauDirection {...props} />}
      {profil.role === "developpement" && <TableauDeveloppement {...props} />}
      {profil.role === "execution" && <TableauExecution {...props} />}
      {profil.role === "sous_traitant" && <TableauSousTraitant {...props} />}
    </>
  );
}
