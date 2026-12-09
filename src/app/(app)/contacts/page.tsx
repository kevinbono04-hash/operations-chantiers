import { Mail, Phone, Users } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { EnTetePage } from "@/components/commun/en-tete-page";
import { EtatVide } from "@/components/commun/etat-vide";
import { Filtre, texteParam } from "@/components/commun/filtre";
import { Pastille, type Ton } from "@/components/commun/pastille";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { date } from "@/lib/format";
import { exigerAcces } from "@/lib/session";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Contacts" };

const LIBELLES_TYPES: Record<string, string> = {
  agence: "Agence",
  apporteur: "Apporteur",
  vendeur: "Vendeur",
  client: "Client",
  notaire: "Notaire",
  sous_traitant: "Sous-traitant",
  fournisseur: "Fournisseur",
  banque: "Banque",
  autre: "Autre",
};

const TON_AGENCE: Record<string, Ton> = {
  "À contacter": "info",
  Contacté: "neutre",
  "Partenaire actif": "bon",
  "Pas intéressé": "discret",
};

function Onglets({ actif, q }: { actif: string; q: string }) {
  const onglets = [
    { valeur: "contacts", libelle: "Contacts" },
    { valeur: "agences", libelle: "Agences" },
  ];
  return (
    <div role="tablist" className="mb-4 inline-flex rounded-lg border bg-muted p-0.5">
      {onglets.map((o) => (
        <Link
          key={o.valeur}
          role="tab"
          aria-selected={actif === o.valeur}
          href={`/contacts?onglet=${o.valeur}${q ? `&q=${encodeURIComponent(q)}` : ""}`}
          className={cn(
            "flex h-9 items-center rounded-md px-4 text-sm font-medium",
            actif === o.valeur ? "bg-background shadow-sm" : "text-muted-foreground hover:text-foreground",
          )}
        >
          {o.libelle}
        </Link>
      ))}
    </div>
  );
}

function Telephone({ numero }: { numero: string | null }) {
  if (!numero) return <span className="text-muted-foreground">—</span>;
  return (
    <a href={`tel:${numero.replace(/\s/g, "")}`} className="inline-flex min-h-8 items-center gap-1.5 text-primary">
      <Phone className="size-3.5" aria-hidden="true" />
      <span className="chiffres">{numero}</span>
    </a>
  );
}

export default async function PageContacts({ searchParams }: PageProps<"/contacts">) {
  const { supabase } = await exigerAcces("/contacts");
  const params = await searchParams;
  const q = texteParam(params.q);
  const onglet = params.onglet === "agences" ? "agences" : "contacts";
  const r = q.toLowerCase();

  if (onglet === "agences") {
    const { data } = await supabase
      .from("agences")
      .select("id, ref, reseau, ville, statut, nb_biens_transmis, prochaine_action, prochaine_date, contacts(societe, prenom, nom, telephone)")
      .is("archived_at", null)
      .order("ref");
    const agences = (data ?? []).filter(
      (a) => !r || [a.ref, a.ville, a.contacts?.societe, a.contacts?.nom].some((v) => v?.toLowerCase().includes(r)),
    );
    return (
      <>
        <EnTetePage
          titre="Contacts"
          description={`${data?.length ?? 0} agences suivies`}
          actions={<Filtre q={q} placeholder="Agence, ville…" action="/contacts" extra={{ onglet }} />}
        />
        <Onglets actif={onglet} q={q} />
        <div className="overflow-x-auto rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Réf.</TableHead>
                <TableHead>Agence</TableHead>
                <TableHead>Statut</TableHead>
                <TableHead className="text-right">Biens transmis</TableHead>
                <TableHead>Prochaine action</TableHead>
                <TableHead>Téléphone</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {agences.map((a) => (
                <TableRow key={a.id}>
                  <TableCell className="font-medium">{a.ref}</TableCell>
                  <TableCell>
                    <span className="block font-medium">{a.contacts?.societe}</span>
                    <span className="block text-xs text-muted-foreground">
                      {[a.contacts?.prenom, a.contacts?.nom].filter(Boolean).join(" ")} · {a.ville} · {a.reseau}
                    </span>
                  </TableCell>
                  <TableCell>
                    <Pastille ton={TON_AGENCE[a.statut]}>{a.statut}</Pastille>
                  </TableCell>
                  <TableCell className="chiffres text-right">{a.nb_biens_transmis}</TableCell>
                  <TableCell className="text-sm">
                    {a.prochaine_action ?? "—"}
                    {a.prochaine_date && <span className="block text-xs text-muted-foreground">{date(a.prochaine_date)}</span>}
                  </TableCell>
                  <TableCell>
                    <Telephone numero={a.contacts?.telephone ?? null} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </>
    );
  }

  const { data } = await supabase
    .from("contacts")
    .select("id, type, societe, prenom, nom, telephone, email, ville")
    .is("archived_at", null)
    .order("nom");
  const contacts = (data ?? []).filter(
    (c) => !r || [c.nom, c.prenom, c.societe, c.ville, c.telephone].some((v) => v?.toLowerCase().includes(r)),
  );
  return (
    <>
      <EnTetePage
        titre="Contacts"
        description={`${data?.length ?? 0} contacts · la fiche complète (historique, RGPD) arrive en phase 2`}
        actions={<Filtre q={q} placeholder="Nom, société, ville…" action="/contacts" />}
      />
      <Onglets actif={onglet} q={q} />
      {contacts.length === 0 ? (
        <EtatVide Icone={Users} titre="Aucun contact" description="Aucun contact ne correspond à cette recherche." />
      ) : (
        <ul className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
          {contacts.map((c) => (
            <li key={c.id} className="rounded-xl border bg-card p-3.5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate font-medium">{[c.prenom, c.nom].filter(Boolean).join(" ")}</p>
                  <p className="truncate text-xs text-muted-foreground">{[c.societe, c.ville].filter(Boolean).join(" · ")}</p>
                </div>
                <Pastille ton="discret">{LIBELLES_TYPES[c.type] ?? c.type}</Pastille>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-x-4 text-sm">
                <Telephone numero={c.telephone} />
                {c.email && (
                  <a href={`mailto:${c.email}`} className="inline-flex min-h-8 min-w-0 items-center gap-1.5 text-primary">
                    <Mail className="size-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">{c.email}</span>
                  </a>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
