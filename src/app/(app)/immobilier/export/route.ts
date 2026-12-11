import { versCsv, type Cellule } from "@/lib/csv";
import { aujourdhuiParis } from "@/lib/format";
import { filtrerOperations, lireFiltres } from "@/lib/liste-operations";
import { etapeOperation } from "@/lib/operations";
import { peutAcceder } from "@/lib/roles";
import { lireSession } from "@/lib/session";
import { lireSocieteActive, listerSocietes } from "@/lib/societes-serveur";

// Export CSV de la liste des opérations, avec les mêmes filtres que l'écran.
// La lecture passe par la session de l'utilisateur : la RLS s'applique.

type Noms = { personne: (id: string | null) => string; societe: (id: string | null) => string };

const COLONNES: [string, (o: Ligne, nom: Noms) => Cellule][] = [
  ["Réf.", (o) => o.ref],
  ["Société", (o, nom) => nom.societe(o.societe_id)],
  ["Titre", (o) => o.titre],
  ["Type", (o) => o.type],
  ["Ville", (o) => o.ville],
  ["Secteur", (o) => o.secteur],
  ["Adresse", (o) => o.adresse],
  ["Étape", (o) => etapeOperation(o.statut ?? "")],
  ["Jalon", (o) => o.statut],
  ["Potentiel", (o) => o.potentiel],
  ["Responsable", (o, nom) => nom.personne(o.responsable_id)],
  ["Source", (o) => o.source],
  ["Prix demandé", (o) => o.prix_demande],
  ["Offre cible", (o) => o.offre_cible],
  ["Prix d'achat retenu", (o) => o.prix_achat],
  ["Surface (m²)", (o) => o.surface_m2],
  ["Prix au m²", (o) => o.prix_m2],
  ["Frais de notaire", (o) => o.frais_notaire_retenus],
  ["Travaux", (o) => o.travaux],
  ["Financement", (o) => o.financement_retenu],
  ["Portage", (o) => o.portage],
  ["Coût total", (o) => o.cout_total],
  ["Revente FAI", (o) => o.revente_fai_retenue],
  ["Frais de vente", (o) => o.frais_vente_retenus],
  ["Revente nette", (o) => o.revente_nette],
  ["Bénéfice", (o) => o.benefice],
  ["Marge (%)", (o) => o.marge_pct],
  ["TVA due", (o) => o.tva_due],
  ["Bénéfice avec TVA", (o) => o.benefice_avec_tva],
  ["Marge avec TVA (%)", (o) => o.marge_avec_tva_pct],
  ["Capital nécessaire", (o) => o.capital_necessaire],
  ["Durée (mois)", (o) => o.duree_mois],
  ["Revente", (o) => (o.mode_revente === "lots" ? `${o.nb_lots ?? 0} lots` : "Global")],
  ["Vérifications faites", (o) => o.nb_verifications_faites],
  ["Vérifications", (o) => o.nb_verifications],
  ["Problèmes", (o) => o.nb_verifications_probleme],
  ["Date d'offre", (o) => o.date_offre],
  ["Compromis", (o) => o.date_compromis],
  ["Fin des conditions", (o) => o.date_fin_conditions],
  ["Acte d'achat", (o) => o.date_acte_achat],
  ["Mise en vente", (o) => o.date_mise_en_vente],
  ["Vente", (o) => o.date_vente],
  ["Échéance", (o) => o.echeance],
  ["Prochaine action", (o) => o.prochaine_action],
  ["Décision", (o) => o.decision],
  ["Motif", (o) => o.motif],
  ["Lien annonce", (o) => o.lien_annonce],
];

type Ligne = Awaited<ReturnType<typeof lire>>[number];

async function lire(supabase: NonNullable<Awaited<ReturnType<typeof lireSession>>>["supabase"], societeId: string | null) {
  let requete = supabase.from("operations_vue").select("*").is("archived_at", null);
  if (societeId) requete = requete.eq("societe_id", societeId);
  const { data } = await requete;
  return data ?? [];
}

export async function GET(requete: Request) {
  const session = await lireSession();
  if (!session?.profil || !peutAcceder(session.profil.role, "/immobilier")) {
    return new Response("Accès refusé.", { status: 403 });
  }
  const { supabase } = session;
  const filtres = lireFiltres(Object.fromEntries(new URL(requete.url).searchParams));
  const active = await lireSocieteActive();
  const [ops, { data: equipe }, societes] = await Promise.all([
    lire(supabase, active?.id ?? null),
    supabase.from("profiles").select("id, nom"),
    listerSocietes(),
  ]);
  const noms = new Map((equipe ?? []).map((p) => [p.id, p.nom]));
  const nomsSocietes = new Map(societes.map((s) => [s.id, s.nom]));
  const nom: Noms = {
    personne: (id) => (id ? (noms.get(id) ?? "") : ""),
    societe: (id) => (id ? (nomsSocietes.get(id) ?? "") : ""),
  };

  const lignes = filtrerOperations(ops, filtres).map((o) => COLONNES.map(([, f]) => f(o, nom)));
  const csv = versCsv(
    COLONNES.map(([titre]) => titre),
    lignes,
  );
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="operations-${aujourdhuiParis()}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
