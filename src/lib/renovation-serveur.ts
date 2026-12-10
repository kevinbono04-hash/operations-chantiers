import type { OptionPersonne } from "@/components/renovation/formulaire-lead";
import type { exigerAcces } from "@/lib/session";

type Client = Awaited<ReturnType<typeof exigerAcces>>["supabase"];

/** Clients (fiches contact) et personnes qui suivent les leads. */
export async function optionsLead(supabase: Client): Promise<{ clients: OptionPersonne[]; responsables: OptionPersonne[] }> {
  const [clients, responsables] = await Promise.all([
    supabase.from("contacts").select("id, prenom, nom, societe").eq("type", "client").is("archived_at", null).order("nom"),
    supabase.from("profiles").select("id, nom").in("role", ["direction", "developpement"]).eq("actif", true).order("nom"),
  ]);
  return {
    clients: (clients.data ?? []).map((c) => ({
      id: c.id,
      nom: [c.societe, [c.prenom, c.nom].filter(Boolean).join(" ")].filter(Boolean).join(" · ") || "Sans nom",
    })),
    responsables: responsables.data ?? [],
  };
}
