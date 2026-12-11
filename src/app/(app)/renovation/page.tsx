import { Columns3, List, PaintRoller, Plus } from "lucide-react";
import Link from "next/link";
import type { Metadata } from "next";
import { BoutonExport } from "@/components/commun/bouton-export";
import { EnTetePage } from "@/components/commun/en-tete-page";
import { EtatVide } from "@/components/commun/etat-vide";
import { Filtre, FiltresStatut, texteParam } from "@/components/commun/filtre";
import { Pastille, TON_ETAPE_LEAD } from "@/components/commun/pastille";
import { type CarteLead, KanbanLeads } from "@/components/renovation/kanban-leads";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { euros, pourcent } from "@/lib/format";
import { lireParametres } from "@/lib/parametres";
import { heuresAvantDevis } from "@/lib/calculs/devis";
import { ETAPES_COMPTE_A_REBOURS, ETAPES_LEAD, fourchetteBudget } from "@/lib/renovation";
import { lirePerimetre } from "@/lib/perimetre-serveur";
import { exigerAcces } from "@/lib/session";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Rénovation" };

export default async function PageRenovation({ searchParams }: PageProps<"/renovation">) {
  const { supabase } = await exigerAcces("/renovation");
  // Les clients et devis appartiennent à la société de rénovation (D-096).
  const perimetre = await lirePerimetre();
  if (perimetre && !perimetre.renovation) {
    return (
      <>
        <EnTetePage titre="Clients et devis" />
        <EtatVide
          Icone={PaintRoller}
          titre={`Rien pour ${perimetre.societe.nom}`}
          description="Les clients, visites et devis de rénovation appartiennent à la société de rénovation. Choisissez-la, ou « Toutes les sociétés », dans le sélecteur en haut de l'écran."
        />
      </>
    );
  }
  const params = await searchParams;
  const q = texteParam(params.q);
  const vue = params.vue === "tableau" ? "tableau" : "kanban";
  const etape = vue === "tableau" ? texteParam(params.statut) : "";
  const p = await lireParametres();
  const margeMin = p.valeur("reno_marge_min");
  const delai = p.valeur("reno_delai_devis_h");
  const maintenant = new Date();

  const { data } = await supabase
    .from("leads_vue")
    .select(
      "id, ref, besoin, segment, ville, etape, devis_ht, marge_pct, probabilite, marge_ponderee, visite_faite_le, budget_estime, budget_estime_max, contacts(prenom, nom, societe)",
    )
    .is("archived_at", null)
    .order("ref", { ascending: false });

  const tous = data ?? [];
  const r = q.toLowerCase();
  const filtres = tous.filter(
    (l) => (!etape || l.etape === etape) && (!r || [l.ref, l.besoin, l.ville, l.segment, l.contacts?.nom].some((v) => v?.toLowerCase().includes(r))),
  );
  const ouverts = tous.filter((l) => l.etape !== "Signé" && l.etape !== "Perdu");
  const margePonderee = ouverts.reduce((s, l) => s + (l.marge_ponderee ?? 0), 0);

  return (
    <>
      <EnTetePage
        titre="Rénovation"
        description={
          <>
            Marge pondérée des leads ouverts : <span className="chiffres font-semibold text-foreground">{euros(margePonderee)}</span>
          </>
        }
        actions={
          <>
            <Filtre q={q} placeholder="Réf., client, ville…" action="/renovation" extra={{ statut: etape, vue: vue === "tableau" ? "tableau" : "" }} />
            <BoutonExport href="/exports/leads" className="h-11 gap-1.5 lg:h-10" />
            <Button asChild className="h-11 gap-2 lg:h-10">
              <Link href="/renovation/nouveau">
                <Plus className="size-4" aria-hidden="true" />
                Nouveau<span className="hidden sm:inline"> lead</span>
              </Link>
            </Button>
          </>
        }
      />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <nav aria-label="Affichage" className="flex shrink-0 rounded-lg border bg-card p-0.5">
          {(
            [
              ["kanban", "Kanban", Columns3],
              ["tableau", "Tableau", List],
            ] as const
          ).map(([v, libelle, Icone]) => (
            <Link
              key={v}
              href={`/renovation?${new URLSearchParams({ ...(v === "tableau" ? { vue: v } : {}), ...(q ? { q } : {}) })}`}
              aria-current={vue === v ? "page" : undefined}
              className={cn(
                "flex h-9 items-center gap-1.5 rounded-md px-3 text-sm font-medium transition-colors",
                vue === v ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-accent",
              )}
            >
              <Icone className="size-4" aria-hidden="true" />
              {libelle}
            </Link>
          ))}
        </nav>
        {vue === "tableau" && (
          <FiltresStatut
            base="/renovation"
            extra={{ vue: "tableau" }}
            actif={etape}
            q={q}
            options={[
              { valeur: "", libelle: "Tous", nombre: tous.length },
              ...ETAPES_LEAD.map((e) => ({
                valeur: e,
                libelle: e,
                nombre: tous.filter((l) => l.etape === e).length,
              })),
            ]}
          />
        )}
      </div>
      {vue === "kanban" ? (
        <KanbanLeads
          margeMin={margeMin}
          leads={filtres.flatMap((l): CarteLead[] =>
            l.id && l.ref && l.etape
              ? [
                  {
                    id: l.id,
                    ref: l.ref,
                    besoin: l.besoin,
                    client: l.contacts?.societe ?? ([l.contacts?.prenom, l.contacts?.nom].filter(Boolean).join(" ") || null),
                    ville: l.ville,
                    etape: l.etape,
                    devisHt: l.devis_ht,
                    margePct: l.marge_pct,
                    margePonderee: l.marge_ponderee,
                    budget: fourchetteBudget(l.budget_estime, l.budget_estime_max),
                    heuresDevis: ETAPES_COMPTE_A_REBOURS.includes(l.etape) ? heuresAvantDevis(l.visite_faite_le, delai, maintenant) : null,
                  },
                ]
              : [],
          )}
        />
      ) : filtres.length === 0 ? (
        <EtatVide Icone={PaintRoller} titre="Aucun lead" description="Aucun lead ne correspond à ce filtre." />
      ) : (
        <>
          <div className="hidden overflow-hidden rounded-xl border bg-card md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Réf.</TableHead>
                  <TableHead>Besoin</TableHead>
                  <TableHead>Étape</TableHead>
                  <TableHead className="text-right">Devis HT</TableHead>
                  <TableHead className="text-right">Marge</TableHead>
                  <TableHead className="text-right">Probabilité</TableHead>
                  <TableHead className="text-right">Marge pondérée</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtres.map((l) => (
                  <TableRow key={l.id}>
                    <TableCell className="font-medium">
                      <Link href={`/renovation/${l.ref}`} className="text-primary hover:underline">
                        {l.ref}
                      </Link>
                    </TableCell>
                    <TableCell className="max-w-72">
                      <span className="block truncate">{l.besoin}</span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {[l.contacts?.societe ?? [l.contacts?.prenom, l.contacts?.nom].filter(Boolean).join(" "), l.segment, l.ville]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                    </TableCell>
                    <TableCell>
                      <Pastille ton={TON_ETAPE_LEAD[l.etape]}>{l.etape}</Pastille>
                    </TableCell>
                    <TableCell className="chiffres text-right">{euros(l.devis_ht)}</TableCell>
                    <TableCell className="text-right">
                      {l.marge_pct === null ? (
                        "—"
                      ) : (
                        <Pastille ton={margeMin !== null && l.marge_pct < margeMin ? "danger" : "bon"} className="chiffres">
                          {pourcent(l.marge_pct)}
                        </Pastille>
                      )}
                    </TableCell>
                    <TableCell className="chiffres text-right">{pourcent(l.probabilite, 0)}</TableCell>
                    <TableCell className="chiffres text-right font-medium">{euros(l.marge_ponderee)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <ul className="space-y-2 md:hidden">
            {filtres.map((l) => (
              <li key={l.id} className="relative rounded-xl border bg-card p-3.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <Link href={`/renovation/${l.ref}`} className="block truncate font-medium after:absolute after:inset-0">
                      {l.ref} · {l.besoin}
                    </Link>
                    <p className="truncate text-xs text-muted-foreground">{[l.segment, l.ville].filter(Boolean).join(" · ")}</p>
                  </div>
                  <Pastille ton={TON_ETAPE_LEAD[l.etape]}>{l.etape}</Pastille>
                </div>
                <dl className="chiffres mt-3 grid grid-cols-3 gap-2 text-xs">
                  <div>
                    <dt className="text-muted-foreground">Devis HT</dt>
                    <dd className="font-medium">{euros(l.devis_ht)}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Marge</dt>
                    <dd className="font-medium">{pourcent(l.marge_pct)}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Pondérée</dt>
                    <dd className="font-medium">{euros(l.marge_ponderee)}</dd>
                  </div>
                </dl>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
