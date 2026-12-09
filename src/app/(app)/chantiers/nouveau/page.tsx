import type { Metadata } from "next";
import { FormulaireNouveauChantier } from "@/components/chantiers/formulaires";
import { EnTetePage } from "@/components/commun/en-tete-page";
import { exigerRole } from "@/lib/session";

export const metadata: Metadata = { title: "Nouveau chantier" };

export default async function PageNouveauChantier() {
  const { supabase } = await exigerRole(["direction"]);
  const { data } = await supabase.from("profiles").select("id, nom").in("role", ["direction", "execution"]).eq("actif", true).order("nom");
  return (
    <>
      <EnTetePage
        titre="Nouveau chantier"
        description="Un chantier client ou interne. Ceux des opérations achetées se créent tout seuls au passage à « Acheté »."
      />
      <FormulaireNouveauChantier personnes={data ?? []} />
    </>
  );
}
