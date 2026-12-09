import { aujourdhuiParis, date, euros } from "@/lib/format";
import { lireParametres } from "@/lib/parametres";
import { pdfLettreOffre } from "@/lib/pdf/lettre-offre";
import { lireSession } from "@/lib/session";

// Lettre d'offre d'achat en PDF, générée à la demande (direction et développement).

function remplir(modele: string, variables: Record<string, string>): string {
  return modele.replace(/\{(\w+)\}/g, (tout, cle: string) => variables[cle] ?? tout);
}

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
  const c = op.contacts;
  const jour = date(aujourdhuiParis());
  const adresse = op.adresse ?? "(adresse à compléter)";
  const ville = op.ville ?? "";
  const corps = remplir(modele("lettre_offre_achat"), {
    adresse,
    ville,
    prix_offre: euros(op.offre_cible),
    validite: String(p.valeur("immo_offre_validite_jours") ?? 10),
    date: jour,
    signataire: profil.nom,
    vendeur: c ? [c.prenom, c.nom].filter(Boolean).join(" ") : "",
  });
  const destinataire =
    c?.type === "agence"
      ? [c.societe ?? c.nom, `À l'attention de ${[c.prenom, c.nom].filter(Boolean).join(" ")}`, "pour transmission au vendeur"]
      : c
        ? [[c.prenom, c.nom].filter(Boolean).join(" "), ...(c.societe ? [c.societe] : [])]
        : ["À l'attention du vendeur"];

  const pdf = await pdfLettreOffre({
    entete: modele("entete_documents") || "Opérations & Chantiers",
    destinataire,
    lieuDate: `Le ${jour}`,
    objet: `Objet : offre d'achat, ${adresse}, ${ville}`,
    corps,
    reference: op.ref ?? ref,
  });
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="Offre ${op.ref}.pdf"`,
      "Cache-Control": "no-store",
    },
  });
}
