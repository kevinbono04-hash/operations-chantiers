import { PaintRoller } from "lucide-react";
import type { Metadata } from "next";
import { EnTetePage } from "@/components/commun/en-tete-page";
import { EtatVide } from "@/components/commun/etat-vide";
import { Filtre, FiltresStatut, texteParam } from "@/components/commun/filtre";
import { Pastille, TON_ETAPE_LEAD } from "@/components/commun/pastille";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { euros, pourcent } from "@/lib/format";
import { lireParametres } from "@/lib/parametres";
import { exigerAcces } from "@/lib/session";

export const metadata: Metadata = { title: "Rénovation" };

const ETAPES = ["Nouveau", "Qualifié", "Visite planifiée", "Visite faite", "Devis en cours", "Devis envoyé", "Négociation", "Signé", "Perdu"];

export default async function PageRenovation({ searchParams }: PageProps<"/renovation">) {
  const { supabase } = await exigerAcces("/renovation");
  const params = await searchParams;
  const q = texteParam(params.q);
  const etape = texteParam(params.statut);
  const margeMin = (await lireParametres()).valeur("reno_marge_min");

  const { data } = await supabase
    .from("leads_vue")
    .select("id, ref, besoin, segment, ville, etape, devis_ht, marge_pct, probabilite, marge_ponderee, devis_attendu_avant, contacts(prenom, nom, societe)")
    .is("archived_at", null)
    .order("ref", { ascending: false });

  const tous = data ?? [];
  const r = q.toLowerCase();
  const filtres = tous.filter(
    (l) =>
      (!etape || l.etape === etape) &&
      (!r || [l.ref, l.besoin, l.ville, l.segment, l.contacts?.nom].some((v) => v?.toLowerCase().includes(r))),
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
        actions={<Filtre q={q} placeholder="Réf., client, ville…" action="/renovation" extra={{ statut: etape }} />}
      />
      <div className="mb-4">
        <FiltresStatut
          base="/renovation"
          actif={etape}
          q={q}
          options={[
            { valeur: "", libelle: "Tous", nombre: tous.length },
            ...ETAPES.map((e) => ({ valeur: e, libelle: e, nombre: tous.filter((l) => l.etape === e).length })),
          ]}
        />
      </div>
      {filtres.length === 0 ? (
        <EtatVide Icone={PaintRoller} titre="Aucun lead" description="Aucun lead ne correspond à ce filtre. La saisie des leads arrive en phase 4." />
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
                    <TableCell className="font-medium">{l.ref}</TableCell>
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
              <li key={l.id} className="rounded-xl border bg-card p-3.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate font-medium">
                      {l.ref} · {l.besoin}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {[l.segment, l.ville].filter(Boolean).join(" · ")}
                    </p>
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
