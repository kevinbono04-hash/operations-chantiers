import type { Metadata } from "next";
import Link from "next/link";
import { EnTetePage } from "@/components/commun/en-tete-page";
import { type CibleDepense, FormulaireDepense, type LotDepense } from "@/components/finances/formulaire-depense";
import { aujourdhuiParis } from "@/lib/format";
import { lireParametres } from "@/lib/parametres";
import { exigerAcces } from "@/lib/session";

export const metadata: Metadata = { title: "Nouvelle dépense" };

const OPERATIONS_ACTIVES = ["Nouveau", "À chiffrer", "Analysé", "Visité", "Offre faite", "Offre acceptée", "Compromis", "Acheté", "En travaux", "En vente"];

export default async function PageNouvelleDepense({ searchParams }: PageProps<"/depenses/nouvelle">) {
  const { supabase, profil } = await exigerAcces("/depenses/nouvelle");
  const sp = await searchParams;
  const p = await lireParametres();

  // Chacun propose dans son périmètre (D-014) ; la base le revérifie.
  let requeteChantiers = supabase.from("chantiers_vue").select("id, ref, nom").is("archived_at", null).neq("statut", "Terminé").order("ref");
  if (profil.role === "execution") requeteChantiers = requeteChantiers.or(`responsable_id.eq.${profil.id},equipe.cs.{${profil.id}}`);
  let requeteOperations = supabase.from("operations").select("id, ref, titre").is("archived_at", null).in("statut", OPERATIONS_ACTIVES).order("ref");
  if (profil.role === "developpement") requeteOperations = requeteOperations.or(`responsable_id.eq.${profil.id},created_by.eq.${profil.id}`);

  const [chantiers, operations] = await Promise.all([
    profil.role === "developpement" ? Promise.resolve({ data: [] as { id: string | null; ref: string | null; nom: string | null }[] }) : requeteChantiers,
    profil.role === "execution" ? Promise.resolve({ data: [] as { id: string; ref: string | null; titre: string | null }[] }) : requeteOperations,
  ]);
  const cibles: CibleDepense[] = [
    ...(chantiers.data ?? []).flatMap((c) => (c.id && c.ref ? [{ type: "chantier" as const, id: c.id, ref: c.ref, libelle: `${c.ref} · ${c.nom ?? ""}` }] : [])),
    ...(operations.data ?? []).flatMap((o) => (o.ref ? [{ type: "operation" as const, id: o.id, ref: o.ref, libelle: `${o.ref} · ${o.titre ?? ""}` }] : [])),
  ];
  const idsChantiers = cibles.filter((c) => c.type === "chantier").map((c) => c.id);
  const { data: lots } = idsChantiers.length
    ? await supabase.from("lots").select("id, nom, chantier_id").in("chantier_id", idsChantiers).is("archived_at", null).order("ordre")
    : { data: [] };
  const demandee = [sp.chantier, sp.operation].find((v): v is string => typeof v === "string" && cibles.some((c) => c.id === v)) ?? null;

  return (
    <>
      <p className="mb-2 text-sm">
        <Link href="/depenses" className="text-muted-foreground hover:text-foreground">
          ← Mes dépenses
        </Link>
      </p>
      <EnTetePage titre="Nouvelle dépense" description="Le montant du ticket, ce qui a été acheté, et la photo du ticket." />
      {cibles.length === 0 ? (
        <p className="text-sm text-muted-foreground">Aucun chantier ni opération sur lesquels vous pouvez proposer une dépense.</p>
      ) : (
        <FormulaireDepense
          cibles={cibles}
          lots={(lots ?? []).map((l): LotDepense => ({ id: l.id, nom: l.nom, chantierId: l.chantier_id }))}
          cibleInitiale={demandee}
          seuil={p.valeur("seuil_validation_depense_ht")}
          tvaDefaut={p.valeur("tva_taux") ?? 20}
          estDirection={profil.role === "direction"}
          aujourdhui={aujourdhuiParis()}
        />
      )}
    </>
  );
}
