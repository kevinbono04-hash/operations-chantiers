import { aujourdhuiParis } from "@/lib/format";
import { lireSession } from "@/lib/session";
import type { Database } from "@/lib/supabase/database.types";

// Sauvegarde complète en JSON (CLAUDE.md §11), réservée à la direction : toutes les
// tables métier, lues avec la session (RLS). Les fichiers (photos, plans) restent dans
// le stockage ; la sauvegarde contient leurs chemins et légendes.

type Table = keyof Database["public"]["Tables"];
const TABLES: Table[] = [
  "parametres", "villes", "profiles", "contacts", "agences", "interactions",
  "operations", "lots_revente", "verifications", "scenarios",
  "leads_renovation", "visites_techniques", "lignes_visite", "devis", "lignes_devis", "bibliotheque_prix",
  "chantiers", "lots", "taches", "journal_chantier", "problemes", "sous_traitants",
  "depenses", "factures", "encaissements", "medias",
  "comptes_rendus", "objectifs", "relances", "modeles_messages", "modele_verifications", "modele_visite", "lots_types", "journal_activite",
];
const PAGE = 1000;

export async function GET() {
  const session = await lireSession();
  if (session?.profil?.role !== "direction") return new Response("Accès refusé.", { status: 403 });
  const donnees: Record<string, unknown[]> = {};
  for (const table of TABLES) {
    const lignes: unknown[] = [];
    for (let debut = 0; ; debut += PAGE) {
      const { data, error } = await session.supabase.from(table).select("*").range(debut, debut + PAGE - 1);
      if (error) return new Response(`Sauvegarde interrompue (${table}).`, { status: 500 });
      lignes.push(...(data ?? []));
      if (!data || data.length < PAGE) break;
    }
    donnees[table] = lignes;
  }
  const corps = JSON.stringify({ application: "Opérations & Chantiers", exportee_le: new Date().toISOString(), tables: donnees }, null, 1);
  return new Response(corps, {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="sauvegarde-${aujourdhuiParis()}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
