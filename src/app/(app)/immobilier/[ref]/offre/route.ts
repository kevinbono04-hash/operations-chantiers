import { aujourdhuiParis, date, euros } from "@/lib/format";
import { type DonneesLettre, destinataireLettre, remplir, vendeurLettre } from "@/lib/lettre-offre";
import { lireParametres } from "@/lib/parametres";
import { lireSession } from "@/lib/session";

// Données de la lettre d'offre d'achat (direction et développement). Le PDF est mis en page
// dans le navigateur à partir de ces données (D-044).

export async function GET(_requete: Request, { params }: RouteContext<"/immobilier/[ref]/offre">) {
  const session = await lireSession();
  if (!session?.profil || !["direction", "developpement"].includes(session.profil.role)) {
    return new Response("Accès refusé.", { status: 403 });
  }
  const { supabase, profil } = session;
  const ref = decodeURIComponent((await params).ref).toUpperCase();

  const [{ data: op }, { data: modeles }, p] = await Promise.all([
    supabase
      .from("operations")
      .select("ref, adresse, ville, offre_cible, contacts!operations_contact_source_id_fkey(type, societe, nom, prenom)")
      .eq("ref", ref)
      .is("archived_at", null)
      .maybeSingle(),
    supabase.from("modeles_messages").select("code, texte").in("code", ["entete_documents", "lettre_offre_achat"]),
    lireParametres(),
  ]);
  if (!op) return new Response("Opération introuvable.", { status: 404 });
  if (op.offre_cible === null) return new Response("Renseignez l'offre cible avant de générer la lettre.", { status: 409 });

  const modele = (code: string) => modeles?.find((m) => m.code === code)?.texte ?? "";
  const jour = date(aujourdhuiParis());
  const adresse = op.adresse ?? "(adresse à compléter)";
  const ville = op.ville ?? "";
  const donnees: DonneesLettre = {
    entete: modele("entete_documents") || "Opérations & Chantiers",
    destinataire: destinataireLettre(op.contacts),
    lieuDate: `Le ${jour}`,
    objet: `Objet : offre d'achat, ${adresse}, ${ville}`,
    corps: remplir(modele("lettre_offre_achat"), {
      adresse,
      ville,
      prix_offre: euros(op.offre_cible),
      validite: String(p.valeur("immo_offre_validite_jours") ?? 10),
      date: jour,
      signataire: profil.nom,
      vendeur: vendeurLettre(op.contacts),
    }),
    reference: op.ref ?? ref,
  };
  return Response.json(donnees, { headers: { "Cache-Control": "no-store" } });
}
