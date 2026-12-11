import { Building2, Columns3, Download, Image as ImageIcon, List, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Point } from "@/components/commun/point";
import { EnTetePage } from "@/components/commun/en-tete-page";
import { EtatVide } from "@/components/commun/etat-vide";
import { Pastille, TON_ETAPE_OPERATION, type Ton } from "@/components/commun/pastille";
import { PastilleSociete } from "@/components/coque/selecteur-societe";
import { BarreEtapes } from "@/components/immobilier/barre-etapes";
import { FiltresListe } from "@/components/immobilier/filtres-operations";
import { Kanban, type CarteOperation } from "@/components/immobilier/kanban";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { date, euros, pourcent } from "@/lib/format";
import { filtrerOperations, lireFiltres, paramsFiltres, valeursDistinctes, type FiltresOperations } from "@/lib/liste-operations";
import { etapeOperation, NOMS_ETAPES } from "@/lib/operations";
import { lireParametres } from "@/lib/parametres";
import { liensPhotos } from "@/lib/photos-serveur";
import { exigerAcces } from "@/lib/session";
import { lireSocieteActive, societesParId } from "@/lib/societes-serveur";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Opérations" };

function tonMarge(marge: number | null, min: number | null): Ton {
  if (marge === null || min === null) return "discret";
  return marge < min ? "danger" : "bon";
}

function Verifications({ faites, total, problemes }: { faites: number; total: number; problemes: number }) {
  if (total === 0) return <span className="text-muted-foreground">—</span>;
  return (
    <span className="chiffres inline-flex items-center gap-1.5">
      {faites}/{total}
      {problemes > 0 && (
        <span className="inline-flex items-center gap-0.5 text-destructive" title={`${problemes} problème(s)`}>
          <Point className="size-3.5" />
          {problemes}
          <span className="sr-only">problème{problemes > 1 ? "s" : ""}</span>
        </span>
      )}
    </span>
  );
}

function lien(chemin: string, p: URLSearchParams): string {
  return p.size ? `${chemin}?${p}` : chemin;
}

export default async function PageImmobilier({ searchParams }: PageProps<"/immobilier">) {
  const { supabase, profil } = await exigerAcces("/immobilier");
  const params = await searchParams;
  const filtres = lireFiltres(params);
  const vue = params.vue === "kanban" ? "kanban" : "tableau";
  const margeMin = (await lireParametres()).valeur("immo_marge_min");
  const [societeActive, societes] = await Promise.all([lireSocieteActive(), societesParId()]);

  let requete = supabase
    .from("operations_vue")
    .select(
      "id, ref, titre, ville, secteur, adresse, type, statut, potentiel, responsable_id, echeance, updated_at, cout_total, benefice, marge_pct, marge_avec_tva_pct, mode_revente, nb_lots, nb_verifications, nb_verifications_faites, nb_verifications_probleme, societe_id, modele",
    )
    .is("archived_at", null);
  // Sélecteur du haut de l'écran : une seule société, ou toutes.
  if (societeActive) requete = requete.eq("societe_id", societeActive.id);

  const [{ data }, { data: equipe }, { data: couvertures }] = await Promise.all([
    requete,
    supabase.from("profiles").select("id, nom").in("role", ["direction", "developpement"]).order("nom"),
    supabase.from("couvertures_operations").select("operation_id, miniature_path, bucket_path"),
  ]);
  // Une photo par opération (couverture, sinon la première) : reconnaître le bien d'un coup d'œil.
  const liens = await liensPhotos(supabase, (couvertures ?? []).map((c) => c.miniature_path ?? c.bucket_path));
  const photoDe = new Map(
    (couvertures ?? []).flatMap((c) => {
      const url = liens.get(c.miniature_path ?? c.bucket_path ?? "");
      return c.operation_id && url ? [[c.operation_id, url] as const] : [];
    }),
  );

  const toutes = (data ?? []).flatMap((o) => (o.id && o.ref && o.statut ? [{ ...o, id: o.id, ref: o.ref, statut: o.statut }] : []));
  const nomDe = new Map((equipe ?? []).map((p) => [p.id, p.nom]));
  const responsables = (equipe ?? []).filter((p) => toutes.some((o) => o.responsable_id === p.id));
  // Le kanban montre toutes les étapes : le filtre d'étape ne s'y applique pas.
  const filtresVue: FiltresOperations = vue === "kanban" ? { ...filtres, statut: "", etape: "" } : filtres;
  const societeDe = (id: string | null) => (id ? (societes.get(id) ?? null) : null);
  const filtrees = filtrerOperations(toutes, filtresVue);

  return (
    <>
      <EnTetePage
        titre="Opérations"
        description={`${toutes.length} opération${toutes.length > 1 ? "s" : ""}${societeActive ? ` de ${societeActive.nom}` : ", toutes sociétés"} · marge minimale ${margeMin ?? "à définir"} %`}
        actions={
          <>
            <Button asChild variant="outline" className="h-10 gap-1.5">
              <a href={lien("/immobilier/export", paramsFiltres(filtresVue))} download>
                <Download className="size-4" aria-hidden="true" />
                <span className="hidden sm:inline">Exporter</span> CSV
              </a>
            </Button>
            <Button asChild className="h-10 gap-1.5">
              <Link href="/immobilier/nouvelle">
                <Plus className="size-4" aria-hidden="true" />
                Nouvelle<span className="hidden sm:inline"> opération</span>
              </Link>
            </Button>
          </>
        }
      />

      <div className="mb-4 grid gap-3">
        <FiltresListe
          filtres={filtres}
          vue={vue}
          villes={valeursDistinctes(toutes.map((o) => o.ville))}
          types={valeursDistinctes(toutes.map((o) => o.type))}
          responsables={responsables}
          avant={
            <nav aria-label="Affichage" className="flex shrink-0 rounded-lg border bg-card p-0.5">
              {(
                [
                  ["tableau", "Tableau", List],
                  ["kanban", "Kanban", Columns3],
                ] as const
              ).map(([v, libelle, Icone]) => (
                <Link
                  key={v}
                  href={lien(
                    "/immobilier",
                    paramsFiltres(v === "kanban" ? { ...filtres, statut: "", etape: "" } : filtres, v === "kanban" ? { vue: v } : {}),
                  )}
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
          }
        />
        {vue === "tableau" && <PucesEtape filtres={filtres} nombres={compter(filtrerOperations(toutes, { ...filtres, statut: "", etape: "" }))} />}
      </div>

      {vue === "kanban" ? (
        <Kanban
          estDirection={profil.role === "direction"}
          margeMin={margeMin}
          operations={filtrees.map(
            (o): CarteOperation => ({
              id: o.id,
              ref: o.ref,
              titre: o.titre,
              ville: o.ville,
              type: o.type,
              statut: o.statut,
              societe: societeDe(o.societe_id),
              modele: o.modele,
              benefice: o.benefice,
              marge_pct: o.marge_pct,
              responsable: o.responsable_id ? (nomDe.get(o.responsable_id) ?? null) : null,
              echeance: o.echeance,
              nb_verifications: o.nb_verifications ?? 0,
              nb_verifications_faites: o.nb_verifications_faites ?? 0,
              nb_verifications_probleme: o.nb_verifications_probleme ?? 0,
              photo: photoDe.get(o.id) ?? null,
            }),
          )}
        />
      ) : filtrees.length === 0 ? (
        <EtatVide
          Icone={Building2}
          titre="Aucune opération"
          description={
            toutes.length ? "Aucune opération ne correspond à ces filtres." : "Créez votre première opération : 5 champs suffisent."
          }
        />
      ) : (
        <>
          <p className="sr-only" role="status">
            {filtrees.length} opération{filtrees.length > 1 ? "s" : ""} affichée
            {filtrees.length > 1 ? "s" : ""}
          </p>
          <div className="relative hidden overflow-x-auto rounded-xl border bg-card md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Bien</TableHead>
                  <TableHead>Étape</TableHead>
                  <TableHead>Vérif.</TableHead>
                  <TableHead className="text-right">Coût total</TableHead>
                  <TableHead className="text-right">Bénéfice</TableHead>
                  <TableHead className="text-right">Marge</TableHead>
                  <TableHead className="text-right">Avec TVA</TableHead>
                  <TableHead>Responsable</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtrees.map((o) => (
                  <TableRow key={o.id} className="relative">
                    <TableCell className="max-w-80">
                      <div className="flex items-center gap-3">
                        <Vignette url={photoDe.get(o.id)} className="h-10 w-14" />
                        <div className="min-w-0">
                          <Link
                            href={`/immobilier/${o.ref}`}
                            className="block truncate font-medium after:absolute after:inset-0 hover:underline"
                          >
                            {o.ref} · {o.titre}
                          </Link>
                          <span className="mt-0.5 flex min-w-0 items-center gap-1.5 truncate text-xs text-muted-foreground">
                            <PastilleSociete societe={societeDe(o.societe_id)} />
                            {o.type} · {o.ville}
                            {o.mode_revente === "lots" && ` · ${o.nb_lots} lots`}
                            {o.echeance && ` · échéance ${date(o.echeance)}`}
                          </span>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="w-32 space-y-1.5">
                        <div className="flex items-center gap-1.5">
                          <Pastille ton={TON_ETAPE_OPERATION[etapeOperation(o.statut)]}>{etapeOperation(o.statut)}</Pastille>
                        </div>
                        <BarreEtapes statut={o.statut} compacte />
                        <span className="block truncate text-xs text-muted-foreground">{o.statut}</span>
                      </div>
                    </TableCell>
                    <TableCell className="text-sm">
                      <Verifications
                        faites={o.nb_verifications_faites ?? 0}
                        total={o.nb_verifications ?? 0}
                        problemes={o.nb_verifications_probleme ?? 0}
                      />
                    </TableCell>
                    <TableCell className="chiffres text-right">{euros(o.cout_total)}</TableCell>
                    <TableCell className="chiffres text-right">{euros(o.benefice)}</TableCell>
                    <TableCell className="text-right">
                      <Pastille ton={tonMarge(o.marge_pct, margeMin)} className="chiffres">
                        {pourcent(o.marge_pct)}
                      </Pastille>
                    </TableCell>
                    <TableCell className="chiffres text-right text-muted-foreground">{pourcent(o.marge_avec_tva_pct)}</TableCell>
                    <TableCell className="text-sm whitespace-nowrap text-muted-foreground">
                      {o.responsable_id ? (nomDe.get(o.responsable_id) ?? "—") : "—"}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          <ul className="space-y-2 md:hidden">
            {filtrees.map((o) => (
              <li key={o.id}>
                <Link href={`/immobilier/${o.ref}`} className="block rounded-xl border bg-card p-3.5 active:bg-accent">
                  <div className="flex items-start justify-between gap-2">
                    <Vignette url={photoDe.get(o.id)} className="size-14" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">
                        {o.ref} · {o.titre}
                      </p>
                      <p className="mt-0.5 flex min-w-0 items-center gap-1.5 truncate text-xs text-muted-foreground">
                        <PastilleSociete societe={societeDe(o.societe_id)} />
                        {o.type} · {o.ville}
                      </p>
                    </div>
                    <Pastille ton={TON_ETAPE_OPERATION[etapeOperation(o.statut)]}>{etapeOperation(o.statut)}</Pastille>
                  </div>
                  <div className="mt-2.5">
                    <BarreEtapes statut={o.statut} compacte />
                  </div>
                  <dl className="chiffres mt-3 grid grid-cols-3 gap-2 text-xs">
                    <div>
                      <dt className="text-muted-foreground">Bénéfice</dt>
                      <dd className="font-medium">{euros(o.benefice)}</dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Marge</dt>
                      <dd>
                        <Pastille ton={tonMarge(o.marge_pct, margeMin)}>{pourcent(o.marge_pct)}</Pastille>
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Vérifications</dt>
                      <dd>
                        <Verifications
                          faites={o.nb_verifications_faites ?? 0}
                          total={o.nb_verifications ?? 0}
                          problemes={o.nb_verifications_probleme ?? 0}
                        />
                      </dd>
                    </div>
                  </dl>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}

function compter(ops: readonly { statut: string }[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const o of ops) {
    const e = etapeOperation(o.statut);
    m.set(e, (m.get(e) ?? 0) + 1);
  }
  return m;
}

/** Puces d'étape : elles gardent les autres filtres actifs. */
function PucesEtape({ filtres, nombres }: { filtres: FiltresOperations; nombres: Map<string, number> }) {
  const total = [...nombres.values()].reduce((a, b) => a + b, 0);
  const options = [
    { valeur: "", libelle: "Toutes", nombre: total },
    ...NOMS_ETAPES.map((e) => ({
      valeur: e,
      libelle: e,
      nombre: nombres.get(e) ?? 0,
    })),
  ];
  return (
    <nav aria-label="Filtrer par étape" className="relative -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 lg:mx-0 lg:flex-wrap lg:px-0">
      {options.map((o) => {
        const actif = filtres.etape === o.valeur && !filtres.statut;
        return (
          <Link
            key={o.valeur || "toutes"}
            href={lien("/immobilier", paramsFiltres({ ...filtres, statut: "", etape: o.valeur }))}
            scroll={false}
            aria-current={actif ? "page" : undefined}
            className={cn(
              "flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3 text-xs font-medium whitespace-nowrap transition-colors",
              actif ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-accent",
              !actif && o.nombre === 0 && "opacity-50",
            )}
          >
            {o.libelle}
            <span className="chiffres opacity-70">{o.nombre}</span>
          </Link>
        );
      })}
    </nav>
  );
}

/** Miniature de la photo de couverture, ou une case neutre pour garder l'alignement. */
function Vignette({ url, className }: { url: string | undefined; className: string }) {
  return url ? (
    // eslint-disable-next-line @next/next/no-img-element -- lien signé temporaire du bucket privé
    <img src={url} alt="" loading="lazy" data-photo-operation className={cn("shrink-0 rounded-md bg-muted object-cover", className)} />
  ) : (
    <span aria-hidden="true" className={cn("flex shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground/60", className)}>
      <ImageIcon className="size-4" />
    </span>
  );
}
