import { Building2 } from "lucide-react";
import type { Metadata } from "next";
import { EnTetePage } from "@/components/commun/en-tete-page";
import { EtatVide } from "@/components/commun/etat-vide";
import { Filtre, FiltresStatut, texteParam } from "@/components/commun/filtre";
import { Pastille, TON_STATUT_OPERATION, type Ton } from "@/components/commun/pastille";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { euros, pourcent } from "@/lib/format";
import { lireParametres } from "@/lib/parametres";
import { exigerAcces } from "@/lib/session";

export const metadata: Metadata = { title: "Immobilier" };

const STATUTS = ["Nouveau", "À chiffrer", "Analysé", "Visité", "Offre faite", "Offre acceptée", "Compromis", "Acheté", "En travaux", "En vente", "Vendu", "Abandonné"];

function tonMarge(marge: number | null, min: number | null): Ton {
  if (marge === null || min === null) return "discret";
  return marge < min ? "danger" : "bon";
}

export default async function PageImmobilier({ searchParams }: PageProps<"/immobilier">) {
  const { supabase } = await exigerAcces("/immobilier");
  const params = await searchParams;
  const q = texteParam(params.q);
  const statut = texteParam(params.statut);
  const margeMin = (await lireParametres()).valeur("immo_marge_min");

  const { data } = await supabase
    .from("operations_vue")
    .select("id, ref, titre, ville, type, statut, prix_achat, cout_total, benefice, marge_pct, marge_avec_tva_pct, mode_revente, nb_lots, profiles!operations_responsable_id_fkey(nom)")
    .is("archived_at", null)
    .order("ref", { ascending: false });

  const toutes = data ?? [];
  const recherche = q.toLowerCase();
  const filtrees = toutes.filter(
    (o) =>
      (!statut || o.statut === statut) &&
      (!recherche || [o.ref, o.titre, o.ville, o.type].some((v) => v?.toLowerCase().includes(recherche))),
  );

  return (
    <>
      <EnTetePage
        titre="Immobilier"
        description={`${toutes.length} opérations · marge minimale ${margeMin ?? "—"} % (Paramètres)`}
        actions={<Filtre q={q} placeholder="Réf., ville, type…" action="/immobilier" extra={{ statut }} />}
      />
      <div className="mb-4">
        <FiltresStatut
          base="/immobilier"
          actif={statut}
          q={q}
          options={[
            { valeur: "", libelle: "Toutes", nombre: toutes.length },
            ...STATUTS.map((s) => ({ valeur: s, libelle: s, nombre: toutes.filter((o) => o.statut === s).length })),
          ]}
        />
      </div>

      {filtrees.length === 0 ? (
        <EtatVide Icone={Building2} titre="Aucune opération" description="Aucune opération ne correspond à ce filtre. La création d'opérations arrive en phase 2." />
      ) : (
        <>
          <div className="hidden overflow-hidden rounded-xl border bg-card md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Réf.</TableHead>
                  <TableHead>Bien</TableHead>
                  <TableHead>Statut</TableHead>
                  <TableHead className="text-right">Coût total</TableHead>
                  <TableHead className="text-right">Bénéfice</TableHead>
                  <TableHead className="text-right">Marge</TableHead>
                  <TableHead className="text-right">Avec TVA</TableHead>
                  <TableHead>Responsable</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtrees.map((o) => (
                  <TableRow key={o.id}>
                    <TableCell className="font-medium">{o.ref}</TableCell>
                    <TableCell className="max-w-72">
                      <span className="block truncate">{o.titre}</span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {o.type} · {o.ville}
                        {o.mode_revente === "lots" && ` · ${o.nb_lots} lots`}
                      </span>
                    </TableCell>
                    <TableCell>
                      <Pastille ton={TON_STATUT_OPERATION[o.statut]}>{o.statut}</Pastille>
                    </TableCell>
                    <TableCell className="chiffres text-right">{euros(o.cout_total)}</TableCell>
                    <TableCell className="chiffres text-right">{euros(o.benefice)}</TableCell>
                    <TableCell className="text-right">
                      <Pastille ton={tonMarge(o.marge_pct, margeMin)} className="chiffres">
                        {pourcent(o.marge_pct)}
                      </Pastille>
                    </TableCell>
                    <TableCell className="chiffres text-right text-muted-foreground">{pourcent(o.marge_avec_tva_pct)}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">{o.profiles?.nom ?? "—"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          <ul className="space-y-2 md:hidden">
            {filtrees.map((o) => (
              <li key={o.id} className="rounded-xl border bg-card p-3.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate font-medium">
                      {o.ref} · {o.titre}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {o.type} · {o.ville}
                    </p>
                  </div>
                  <Pastille ton={TON_STATUT_OPERATION[o.statut]}>{o.statut}</Pastille>
                </div>
                <dl className="chiffres mt-3 grid grid-cols-3 gap-2 text-xs">
                  <div>
                    <dt className="text-muted-foreground">Coût total</dt>
                    <dd className="font-medium">{euros(o.cout_total)}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Bénéfice</dt>
                    <dd className="font-medium">{euros(o.benefice)}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Marge (avec TVA)</dt>
                    <dd>
                      <Pastille ton={tonMarge(o.marge_pct, margeMin)}>{pourcent(o.marge_pct)}</Pastille>{" "}
                      <span className="text-muted-foreground">({pourcent(o.marge_avec_tva_pct)})</span>
                    </dd>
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
