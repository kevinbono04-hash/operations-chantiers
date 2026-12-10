import { Paperclip, Receipt } from "lucide-react";
import type { Metadata } from "next";
import { BoutonExport } from "@/components/commun/bouton-export";
import Link from "next/link";
import { CarteChiffre } from "@/components/commun/carte-chiffre";
import { EnTetePage } from "@/components/commun/en-tete-page";
import { EtatVide } from "@/components/commun/etat-vide";
import { Pastille, TON_FACTURE, TON_VALIDATION } from "@/components/commun/pastille";
import { DecisionDepense } from "@/components/finances/decision-depense";
import { AnnulerFacture, type ChantierFacturable, Encaisser, NouvelleFacture } from "@/components/finances/factures";
import { Bloc } from "@/components/tableaux/commun";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { factureEnRetard, resteAEncaisser, type StatutFacture } from "@/lib/calculs/finances";
import { aujourdhuiParis, date, euros, ilYA } from "@/lib/format";
import { lireParametres } from "@/lib/parametres";
import { liensPhotos } from "@/lib/photos-serveur";
import { exigerAcces } from "@/lib/session";
import { lireSocieteActive } from "@/lib/societes-serveur";

export const metadata: Metadata = { title: "Argent" };

export default async function PageFinances() {
  const { supabase } = await exigerAcces("/finances");
  const p = await lireParametres();
  const aujourdhui = aujourdhuiParis();
  const societe = await lireSocieteActive();
  // Le sélecteur du haut filtre dépenses, factures et chantiers sur la société choisie.
  // Ici, seuls comptent les chantiers qu'elle porte : l'argent d'un chantier (facturé, encaissé)
  // est celui de la société qui le réalise, pas celui de la société dont il sert l'opération.
  const parSociete = <T extends { eq: (colonne: "societe_id", valeur: string) => T }>(r: T) => (societe ? r.eq("societe_id", societe.id) : r);
  const chantiersFiltres = supabase
    .from("chantiers_vue")
    .select("id, ref, nom, statut, budget, depense_ht, engage_ht, reste_budget, devis_ht, facture_ttc, encaisse, reste_a_encaisser")
    .is("archived_at", null)
    .order("ref");
  const [attente, depenses, factures, chantiers, devis] = await Promise.all([
    parSociete(
      supabase
        .from("depenses")
        .select("id, libelle, montant_ht, montant_ttc, date_depense, created_at, justificatif_media_id, chantiers_vue(ref, nom), operations(ref), profiles!depenses_proposee_par_fkey(nom)")
        .eq("validation_statut", "En attente")
        .is("archived_at", null),
    ).order("created_at", { ascending: false }),
    parSociete(
      supabase
        .from("depenses")
        .select("id, libelle, montant_ht, statut, validation_statut, date_depense, justificatif_media_id, chantiers_vue(ref), operations(ref), profiles!depenses_proposee_par_fkey(nom)")
        .is("archived_at", null),
    )
      .order("created_at", { ascending: false })
      .limit(25),
    parSociete(
      supabase
        .from("factures")
        .select("id, ref, type, montant_ht, montant_ttc, emise_le, echeance, statut, chantiers_vue(ref, nom), encaissements(montant, archived_at)")
        .is("archived_at", null),
    ).order("emise_le", { ascending: false }),
    parSociete(chantiersFiltres),
    supabase.from("devis_vue").select("chantier_id, tva_taux, acompte_pct").eq("type", "Devis").eq("statut", "Accepté").not("chantier_id", "is", null),
  ]);

  const listeChantiers = chantiers.data ?? [];
  const somme = (cle: "facture_ttc" | "encaisse" | "reste_a_encaisser") => listeChantiers.reduce((s, c) => s + (c[cle] ?? 0), 0);
  const justificatifs = [...(attente.data ?? []), ...(depenses.data ?? [])].map((d) => d.justificatif_media_id).filter((x): x is string => !!x);
  const { data: medias } = justificatifs.length
    ? await supabase.from("medias").select("id, bucket_path, miniature_path").in("id", [...new Set(justificatifs)])
    : { data: [] };
  const liens = await liensPhotos(supabase, (medias ?? []).flatMap((m) => [m.bucket_path, m.miniature_path]));
  const ticket = (id: string | null) => {
    const m = medias?.find((x) => x.id === id);
    return m ? { grande: liens.get(m.bucket_path), mini: liens.get(m.miniature_path ?? "") ?? liens.get(m.bucket_path) } : null;
  };
  const devisParChantier = new Map((devis.data ?? []).map((d) => [d.chantier_id, d]));
  const facturables: ChantierFacturable[] = listeChantiers.flatMap((c) =>
    c.id && c.ref && c.statut !== "Terminé"
      ? [
          {
            id: c.id,
            ref: c.ref,
            nom: c.nom ?? "",
            devisHt: c.devis_ht,
            tvaPct: devisParChantier.get(c.id)?.tva_taux ?? null,
            acomptePct: devisParChantier.get(c.id)?.acompte_pct ?? null,
          },
        ]
      : [],
  );

  return (
    <>
      <EnTetePage
        titre={societe ? `Argent · ${societe.nom}` : "Argent"}
        description={`Une dépense au-dessus de ${euros(p.valeur("seuil_validation_depense_ht"))} HT attend votre validation (Paramètres → Règles).`}
        actions={<><BoutonExport href="/exports/depenses" /><NouvelleFacture chantiers={facturables} aujourdhui={aujourdhui} tvaDefaut={p.valeur("tva_taux") ?? 20} acompteDefaut={p.valeur("acompte_min") ?? 30} /></>}
      />
      <section aria-label="Trésorerie des chantiers" className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <CarteChiffre libelle="Facturé TTC" valeur={euros(somme("facture_ttc"))} />
        <CarteChiffre libelle="Encaissé" valeur={euros(somme("encaisse"))} ton="bon" />
        <CarteChiffre libelle="Reste à encaisser" valeur={euros(somme("reste_a_encaisser"))} ton="alerte" />
        <CarteChiffre libelle="Dépenses à valider" valeur={String(attente.data?.length ?? 0)} ton={attente.data?.length ? "alerte" : undefined} />
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <Bloc titre="Dépenses en attente de validation" compteur={attente.data?.length ?? 0} className="lg:col-span-2">
          {(attente.data ?? []).length === 0 ? (
            <EtatVide Icone={Receipt} titre="Rien à valider" description="Les dépenses proposées au-dessus du seuil apparaissent ici dès qu'elles sont envoyées." />
          ) : (
            <ul className="divide-y" data-testid="finances-a-valider">
              {(attente.data ?? []).map((d) => {
                const t = ticket(d.justificatif_media_id);
                return (
                  <li key={d.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-2.5 text-sm">
                    {t?.mini && (
                      <a href={t.grande} target="_blank" rel="noreferrer" className="shrink-0" aria-label={`Voir le ticket : ${d.libelle}`}>
                        {/* eslint-disable-next-line @next/next/no-img-element -- lien signé temporaire du bucket privé */}
                        <img src={t.mini} alt="" className="size-12 rounded-md border object-cover" />
                      </a>
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{d.libelle}</span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {d.chantiers_vue ? `${d.chantiers_vue.ref} · ${d.chantiers_vue.nom}` : d.operations?.ref} · proposée par {d.profiles?.nom} {ilYA(d.created_at)}
                      </span>
                    </span>
                    <span className="chiffres text-right font-semibold">
                      {euros(d.montant_ht, true)} HT
                      <span className="block text-xs font-normal text-muted-foreground">{euros(d.montant_ttc, true)} TTC</span>
                    </span>
                    <DecisionDepense id={d.id} libelle={d.libelle} />
                  </li>
                );
              })}
            </ul>
          )}
        </Bloc>

        <Bloc titre="Trésorerie des chantiers" className="lg:col-span-2">
          <div className="relative -mx-4 overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-4">Chantier</TableHead>
                  <TableHead className="text-right">Budget HT</TableHead>
                  <TableHead className="text-right">Dépensé + engagé</TableHead>
                  <TableHead className="text-right">Reste budget</TableHead>
                  <TableHead className="text-right">Facturé TTC</TableHead>
                  <TableHead className="text-right">Encaissé</TableHead>
                  <TableHead className="pr-4 text-right">Reste à encaisser</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {listeChantiers.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell className="pl-4">
                      <Link href={`/chantiers/${c.ref}?onglet=finances`} className="font-medium hover:underline">
                        {c.ref}
                      </Link>
                      <span className="block max-w-48 truncate text-xs text-muted-foreground">{c.nom}</span>
                    </TableCell>
                    <TableCell className="chiffres text-right">{euros(c.budget)}</TableCell>
                    <TableCell className="chiffres text-right">{euros((c.depense_ht ?? 0) + (c.engage_ht ?? 0))}</TableCell>
                    <TableCell className={`chiffres text-right ${(c.reste_budget ?? 0) < 0 ? "font-semibold text-destructive" : ""}`}>{euros(c.reste_budget)}</TableCell>
                    <TableCell className="chiffres text-right">{euros(c.facture_ttc)}</TableCell>
                    <TableCell className="chiffres text-right">{euros(c.encaisse)}</TableCell>
                    <TableCell className="chiffres pr-4 text-right font-medium">{euros(c.reste_a_encaisser)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </Bloc>

        <Bloc titre="Factures" compteur={factures.data?.length ?? 0} className="lg:col-span-2">
          <ul className="divide-y" aria-label="Factures">
            {(factures.data ?? []).map((f) => {
              const encaisse = (f.encaissements ?? []).filter((e) => !e.archived_at).reduce((s, e) => s + e.montant, 0);
              const reste = resteAEncaisser(f.montant_ttc, encaisse);
              const statut = f.statut as StatutFacture;
              const retard = factureEnRetard(f.echeance, statut, aujourdhui);
              return (
                <li key={f.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-2.5 text-sm">
                  <span className="min-w-0 flex-1">
                    <span className="font-medium">{f.ref}</span> · {f.type} · {f.chantiers_vue?.ref}
                    <span className="block text-xs text-muted-foreground">
                      Émise le {date(f.emise_le)}
                      {f.echeance && ` · échéance ${date(f.echeance)}`}
                      {encaisse > 0 && ` · encaissé ${euros(encaisse, true)}`}
                    </span>
                  </span>
                  <span className="chiffres text-right font-semibold">{euros(f.montant_ttc, true)} TTC</span>
                  <Pastille ton={retard ? "danger" : TON_FACTURE[f.statut]}>{retard ? "En retard" : f.statut}</Pastille>
                  {reste > 0 && statut !== "Annulée" && statut !== "Brouillon" && <Encaisser factureId={f.id} reference={f.ref ?? ""} reste={reste} aujourdhui={aujourdhui} />}
                  {encaisse === 0 && statut === "Émise" && <AnnulerFacture factureId={f.id} reference={f.ref ?? ""} />}
                </li>
              );
            })}
          </ul>
        </Bloc>

        <Bloc titre="Dernières dépenses" className="lg:col-span-2">
          <ul className="divide-y">
            {(depenses.data ?? []).map((d) => {
              const t = ticket(d.justificatif_media_id);
              return (
                <li key={d.id} className="flex min-h-11 items-center gap-3 py-2 text-sm">
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5">
                      <span className="truncate">{d.libelle}</span>
                      {t?.grande && (
                        <a href={t.grande} target="_blank" rel="noreferrer" aria-label={`Ticket : ${d.libelle}`} className="text-muted-foreground hover:text-foreground">
                          <Paperclip className="size-3.5" aria-hidden="true" />
                        </a>
                      )}
                    </span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {d.chantiers_vue?.ref ?? d.operations?.ref} · {date(d.date_depense)} · {d.statut === "Payé" ? "payée" : "engagée"} · {d.profiles?.nom}
                    </span>
                  </span>
                  {d.validation_statut !== "Non requise" && <Pastille ton={TON_VALIDATION[d.validation_statut]}>{d.validation_statut}</Pastille>}
                  <span className="chiffres w-24 text-right font-medium">{euros(d.montant_ht)}</span>
                </li>
              );
            })}
          </ul>
        </Bloc>
      </div>
    </>
  );
}
