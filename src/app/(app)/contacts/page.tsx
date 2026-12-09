import { Mail, Phone, Plus, Users } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { EnTetePage } from "@/components/commun/en-tete-page";
import { EtatVide } from "@/components/commun/etat-vide";
import { Filtre, texteParam } from "@/components/commun/filtre";
import { Pastille, type Ton } from "@/components/commun/pastille";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { libelleTypeContact, LIBELLES_TYPES_CONTACT, nomContact, TYPES_CONTACT } from "@/lib/contacts";
import { aujourdhuiParis, date } from "@/lib/format";
import { exigerAcces } from "@/lib/session";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Contacts" };

const TON_AGENCE: Record<string, Ton> = {
  "À contacter": "info",
  Contacté: "neutre",
  "Partenaire actif": "bon",
  "Pas intéressé": "discret",
};

/** Recherche tolérante : sans accents ni majuscules. */
function correspond(recherche: string, valeurs: (string | null | undefined)[]): boolean {
  if (!recherche) return true;
  const n = (v: string) => v.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const r = n(recherche);
  return valeurs.some((v) => v && n(v).includes(r));
}

function Onglets({ actif, q }: { actif: string; q: string }) {
  const onglets = [
    { valeur: "contacts", libelle: "Contacts" },
    { valeur: "agences", libelle: "Agences" },
  ];
  return (
    <nav aria-label="Contacts ou agences" className="mb-4 inline-flex rounded-lg border bg-muted p-0.5">
      {onglets.map((o) => (
        <Link
          key={o.valeur}
          aria-current={actif === o.valeur ? "page" : undefined}
          href={`/contacts?onglet=${o.valeur}${q ? `&q=${encodeURIComponent(q)}` : ""}`}
          className={cn(
            "flex h-9 items-center rounded-md px-4 text-sm font-medium",
            actif === o.valeur ? "bg-background shadow-sm" : "text-muted-foreground hover:text-foreground",
          )}
        >
          {o.libelle}
        </Link>
      ))}
    </nav>
  );
}

function Telephone({ numero }: { numero: string | null | undefined }) {
  if (!numero) return <span className="text-muted-foreground">—</span>;
  return (
    <a href={`tel:${numero.replace(/\s/g, "")}`} className="relative z-10 inline-flex min-h-8 items-center gap-1.5 text-primary">
      <Phone className="size-3.5" aria-hidden="true" />
      <span className="chiffres">{numero}</span>
    </a>
  );
}

function Relance({ jour, aujourdhui }: { jour: string | null; aujourdhui: string }) {
  if (!jour) return null;
  if (jour < aujourdhui) return <Pastille ton="danger">En retard · {date(jour)}</Pastille>;
  if (jour === aujourdhui) return <Pastille ton="alerte">Aujourd&apos;hui</Pastille>;
  return <span className="chiffres text-xs text-muted-foreground">{date(jour)}</span>;
}

function BoutonNouveau({ agence }: { agence: boolean }) {
  return (
    <Button asChild className="h-10 shrink-0 gap-1.5">
      <Link href={agence ? "/contacts/nouveau?type=agence" : "/contacts/nouveau"}>
        <Plus className="size-4" aria-hidden="true" />
        {agence ? "Nouvelle agence" : "Nouveau contact"}
      </Link>
    </Button>
  );
}

export default async function PageContacts({ searchParams }: PageProps<"/contacts">) {
  const { supabase } = await exigerAcces("/contacts");
  const params = await searchParams;
  const q = texteParam(params.q);
  const onglet = params.onglet === "agences" ? "agences" : "contacts";
  const aujourdhui = aujourdhuiParis();

  if (onglet === "agences") {
    const { data } = await supabase
      .from("agences")
      .select("id, ref, reseau, ville, statut, nb_biens_transmis, prochaine_action, prochaine_date, contact_id, contacts(societe, prenom, nom, telephone)")
      .is("archived_at", null)
      .order("prochaine_date", { ascending: true, nullsFirst: false });
    const agences = (data ?? []).filter((a) => correspond(q, [a.ref, a.ville, a.reseau, a.contacts?.societe, a.contacts?.nom]));
    const aRelancer = (data ?? []).filter((a) => a.prochaine_date && a.prochaine_date <= aujourdhui).length;
    return (
      <>
        <EnTetePage
          titre="Contacts"
          description={`${data?.length ?? 0} agences suivies${aRelancer ? ` · ${aRelancer} à relancer aujourd'hui ou en retard` : ""}`}
          actions={
            <>
              <Filtre q={q} placeholder="Agence, ville, réseau…" action="/contacts" extra={{ onglet }} />
              <BoutonNouveau agence />
            </>
          }
        />
        <Onglets actif={onglet} q={q} />
        {agences.length === 0 ? (
          <EtatVide Icone={Users} titre="Aucune agence" description="Aucune agence ne correspond à cette recherche." />
        ) : (
          <>
            <div className="relative hidden overflow-x-auto rounded-xl border bg-card md:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Agence</TableHead>
                    <TableHead>Statut</TableHead>
                    <TableHead className="text-right">Biens transmis</TableHead>
                    <TableHead>Prochaine action</TableHead>
                    <TableHead>Téléphone</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {agences.map((a) => (
                    <TableRow key={a.id} className="relative">
                      <TableCell>
                        <Link href={`/contacts/${a.contact_id}`} className="block font-medium after:absolute after:inset-0 hover:underline">
                          {a.contacts?.societe ?? a.ref}
                        </Link>
                        <span className="block text-xs text-muted-foreground">
                          {[a.ref, a.contacts ? nomContact(a.contacts) : null, a.ville, a.reseau].filter(Boolean).join(" · ")}
                        </span>
                      </TableCell>
                      <TableCell>
                        <Pastille ton={TON_AGENCE[a.statut]}>{a.statut}</Pastille>
                      </TableCell>
                      <TableCell className="chiffres text-right">{a.nb_biens_transmis}</TableCell>
                      <TableCell className="text-sm">
                        <span className="block">{a.prochaine_action ?? "—"}</span>
                        <Relance jour={a.prochaine_date} aujourdhui={aujourdhui} />
                      </TableCell>
                      <TableCell>
                        <Telephone numero={a.contacts?.telephone} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <ul className="grid gap-2 md:hidden">
              {agences.map((a) => (
                <li key={a.id} className="relative rounded-xl border bg-card p-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <Link href={`/contacts/${a.contact_id}`} className="block truncate font-medium after:absolute after:inset-0">
                        {a.contacts?.societe ?? a.ref}
                      </Link>
                      <p className="truncate text-xs text-muted-foreground">
                        {[a.contacts ? nomContact(a.contacts) : null, a.ville].filter(Boolean).join(" · ")}
                      </p>
                    </div>
                    <Pastille ton={TON_AGENCE[a.statut]}>{a.statut}</Pastille>
                  </div>
                  {a.prochaine_action && (
                    <p className="mt-2 flex flex-wrap items-center gap-2 text-sm">
                      {a.prochaine_action} <Relance jour={a.prochaine_date} aujourdhui={aujourdhui} />
                    </p>
                  )}
                  <div className="mt-1 flex items-center justify-between text-sm">
                    <Telephone numero={a.contacts?.telephone} />
                    <span className="chiffres text-xs text-muted-foreground">
                      {a.nb_biens_transmis} bien{a.nb_biens_transmis > 1 ? "s" : ""} transmis
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </>
    );
  }

  const type = texteParam(params.type);
  const { data } = await supabase
    .from("contacts")
    .select("id, type, societe, prenom, nom, telephone, email, ville")
    .is("archived_at", null)
    .order("nom");
  const trouves = (data ?? []).filter((c) => correspond(q, [c.nom, c.prenom, c.societe, c.ville, c.telephone, c.email]));
  const contacts = trouves.filter((c) => !type || c.type === type);
  const nombres = new Map<string, number>();
  for (const c of trouves) nombres.set(c.type, (nombres.get(c.type) ?? 0) + 1);

  return (
    <>
      <EnTetePage
        titre="Contacts"
        description={`${data?.length ?? 0} contacts · une fiche unique par personne, avec tout son historique`}
        actions={
          <>
            <Filtre q={q} placeholder="Nom, société, ville, téléphone…" action="/contacts" extra={{ type }} />
            <BoutonNouveau agence={false} />
          </>
        }
      />
      <Onglets actif={onglet} q={q} />
      <nav aria-label="Filtrer par type" className="relative -mx-4 mb-4 flex gap-2 overflow-x-auto px-4 pb-1 lg:mx-0 lg:flex-wrap lg:px-0">
        {[{ valeur: "", libelle: "Tous", nombre: trouves.length }, ...TYPES_CONTACT.map((t) => ({ valeur: t, libelle: LIBELLES_TYPES_CONTACT[t], nombre: nombres.get(t) ?? 0 }))]
          .filter((o) => o.valeur === "" || o.nombre > 0 || o.valeur === type)
          .map((o) => {
            const p = new URLSearchParams();
            if (o.valeur) p.set("type", o.valeur);
            if (q) p.set("q", q);
            const actif = type === o.valeur;
            return (
              <Link
                key={o.valeur || "tous"}
                href={p.size ? `/contacts?${p}` : "/contacts"}
                scroll={false}
                aria-current={actif ? "page" : undefined}
                className={cn(
                  "flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3 text-xs font-medium whitespace-nowrap transition-colors",
                  actif ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-accent",
                )}
              >
                {o.libelle}
                <span className="chiffres opacity-70">{o.nombre}</span>
              </Link>
            );
          })}
      </nav>
      {contacts.length === 0 ? (
        <EtatVide Icone={Users} titre="Aucun contact" description="Aucun contact ne correspond à cette recherche." />
      ) : (
        <ul className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
          {contacts.map((c) => (
            <li key={c.id} className="relative rounded-xl border bg-card p-3.5 transition-colors hover:bg-accent/40">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <Link href={`/contacts/${c.id}`} className="block truncate font-medium after:absolute after:inset-0">
                    {nomContact(c)}
                  </Link>
                  <p className="truncate text-xs text-muted-foreground">{[c.societe, c.ville].filter(Boolean).join(" · ")}</p>
                </div>
                <Pastille ton="discret">{libelleTypeContact(c.type)}</Pastille>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-x-4 text-sm">
                <Telephone numero={c.telephone} />
                {c.email && (
                  <a href={`mailto:${c.email}`} className="relative z-10 inline-flex min-h-8 min-w-0 items-center gap-1.5 text-primary">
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
