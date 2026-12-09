import { z } from "zod";
import { aujourdhuiParis } from "@/lib/format";
import { lireSession } from "@/lib/session";

// RGPD (CLAUDE.md §11) : export des données d'une personne, au format JSON lisible.
// Réservé à la direction ; la lecture passe par sa session (RLS).

export async function GET(_requete: Request, { params }: RouteContext<"/contacts/[id]/export">) {
  const session = await lireSession();
  if (session?.profil?.role !== "direction") return new Response("Accès refusé.", { status: 403 });
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) return new Response("Contact inconnu.", { status: 404 });
  const { supabase } = session;

  const { data: contact } = await supabase
    .from("contacts")
    .select("type, societe, prenom, nom, telephone, email, ville, notes, tags, created_at, updated_at, archived_at")
    .eq("id", id)
    .maybeSingle();
  if (!contact) return new Response("Contact introuvable.", { status: 404 });

  const [agence, echanges, operations, chantiers, demandes, lots] = await Promise.all([
    supabase
      .from("agences")
      .select("ref, reseau, ville, origine, statut, date_premier_appel, dernier_contact, resultat, nb_biens_transmis, prochaine_action, prochaine_date")
      .eq("contact_id", id)
      .maybeSingle(),
    supabase.from("interactions").select("type, date_interaction, resume, resultat").eq("contact_id", id).order("date_interaction"),
    supabase.from("operations").select("ref, titre, ville, statut").eq("contact_source_id", id),
    supabase.from("chantiers").select("ref, nom, ville, statut").eq("client_id", id),
    supabase.from("leads_renovation").select("ref, ville, etape").eq("client_id", id),
    supabase.from("lots_revente").select("nom, statut, operations(ref)").eq("acheteur_id", id),
  ]);

  const document = {
    export: { date: new Date().toISOString(), motif: "Demande d'accès aux données personnelles (RGPD, article 15)" },
    contact,
    agence: agence.data,
    echanges: echanges.data ?? [],
    dossiers_lies: {
      operations_apportees: operations.data ?? [],
      chantiers_client: chantiers.data ?? [],
      demandes_renovation: demandes.data ?? [],
      lots_achetes: (lots.data ?? []).map((l) => ({ operation: l.operations?.ref ?? null, lot: l.nom, statut: l.statut })),
    },
  };
  const nomFichier = `donnees-${(contact.nom ?? "contact").normalize("NFD").replace(/[^\w]+/g, "-").toLowerCase()}-${aujourdhuiParis()}.json`;
  return new Response(JSON.stringify(document, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="${nomFichier}"`,
      "Cache-Control": "no-store",
    },
  });
}
