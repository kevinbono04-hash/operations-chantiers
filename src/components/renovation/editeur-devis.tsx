"use client";

import { BookOpen, Check, CopyPlus, FileDown, Loader2, Plus, Send, Trash2, TriangleAlert, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import { changerStatutDevis, enregistrerDevis, nouvelleVersionDevis } from "@/app/actions/renovation";
import { Champ, CLASSE_CHAMP, lireNombre, SelectNatif } from "@/components/commun/champs";
import { Pastille, TON_DEVIS } from "@/components/commun/pastille";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { ajusterPrix, margeApresImprevus, prixConseille, prixParLaMarge, sousTotauxParLot, totalLigne, totauxDevis } from "@/lib/calculs/devis";
import { euros, pourcent } from "@/lib/format";
import type { DonneesDevisPdf } from "@/lib/pdf/donnees-devis";
import { cn } from "@/lib/utils";

export type LigneEditeur = {
  cle: string;
  id: string | null;
  lot: string;
  designation: string;
  quantite: number;
  unite: string;
  prixUnitaireHt: number;
  coutUnitaire: number | null;
};
export type PrixBibliotheque = {
  id: string;
  lot: string;
  designation: string;
  unite: string;
  cout: number | null;
  prix: number | null;
};
export type DevisEditeur = {
  id: string;
  ref: string;
  type: "Devis" | "Avenant";
  version: number;
  statut: string;
  objet: string;
  dateDevis: string;
  tvaTaux: number;
  acomptePct: number | null;
  conditions: string;
  lignes: Omit<LigneEditeur, "cle">[];
};

const TAUX_TVA = [20, 10, 5.5, 0];
let compteur = 0;
// Lignes du devis : clés fixes au chargement (identiques côté serveur et navigateur), puis compteur.
const nouvelleCle = () => `n${++compteur}`;

export function EditeurDevis({
  devis,
  bibliotheque,
  margeMin,
  provisionPct = null,
  pdf,
}: {
  devis: DevisEditeur;
  bibliotheque: PrixBibliotheque[];
  margeMin: number | null;
  /** Provision pour imprévus (Paramètres) : sert au prix conseillé. */
  provisionPct?: number | null;
  /** En-tête, client et mentions : le reste du PDF vient de l'écran. */
  pdf: Omit<DonneesDevisPdf, "lignes" | "objet" | "date" | "tvaTaux" | "acomptePct" | "conditions">;
}) {
  const router = useRouter();
  const [enCours, demarrer] = useTransition();
  const modifiable = devis.statut === "Brouillon";
  const [objet, setObjet] = useState(devis.objet);
  const [dateDevis, setDateDevis] = useState(devis.dateDevis);
  const [tva, setTva] = useState(devis.tvaTaux);
  const [acompte, setAcompte] = useState<number | null>(devis.acomptePct);
  const [conditions, setConditions] = useState(devis.conditions);
  const [lignes, setLignes] = useState<LigneEditeur[]>(() => devis.lignes.map((l, i) => ({ ...l, cle: `d${i}` })));
  const [modeMarge, setModeMarge] = useState(false);
  const [margeVisee, setMargeVisee] = useState<number | null>(margeMin);
  const [modifie, setModifie] = useState(false);
  const [confirmerEnvoi, setConfirmerEnvoi] = useState(false);

  const t = useMemo(() => totauxDevis(lignes, tva, acompte), [lignes, tva, acompte]);
  const lots = useMemo(() => sousTotauxParLot(lignes), [lignes]);
  const sousSeuil = t.margePct !== null && margeMin !== null && t.margePct < margeMin;
  const sansCout = lignes.filter((l) => l.coutUnitaire === null).length;
  const conseil = prixConseille(t.coutTotal, provisionPct, margeMin);
  const apresImprevus = margeApresImprevus(t.totalHt, conseil.coutRevient);
  const ecartConseil = conseil.prixHt === null ? null : Math.round((conseil.prixHt - t.totalHt) * 100) / 100;

  const toucher = () => setModifie(true);
  function majLigne(cle: string, champs: Partial<LigneEditeur>) {
    setLignes((ls) =>
      ls.map((l) => {
        if (l.cle !== cle) return l;
        const n = { ...l, ...champs };
        // Prix par la marge : le prix suit le coût et la marge visée.
        if (modeMarge && margeVisee !== null && "coutUnitaire" in champs && n.coutUnitaire !== null) {
          n.prixUnitaireHt = prixParLaMarge(n.coutUnitaire, margeVisee) ?? n.prixUnitaireHt;
        }
        return n;
      }),
    );
    toucher();
  }
  function appliquerMarge(m: number | null) {
    setMargeVisee(m);
    if (m === null) return;
    setLignes((ls) =>
      ls.map((l) =>
        l.coutUnitaire === null
          ? l
          : {
              ...l,
              prixUnitaireHt: prixParLaMarge(l.coutUnitaire, m) ?? l.prixUnitaireHt,
            },
      ),
    );
    toucher();
  }
  function ajouter(l?: PrixBibliotheque) {
    const cout = l?.cout ?? null;
    const prix = modeMarge && margeVisee !== null && cout !== null ? (prixParLaMarge(cout, margeVisee) ?? 0) : (l?.prix ?? 0);
    setLignes((ls) => [
      ...ls,
      {
        cle: nouvelleCle(),
        id: null,
        lot: l?.lot ?? ls.at(-1)?.lot ?? "",
        designation: l?.designation ?? "",
        quantite: 1,
        unite: l?.unite ?? "u",
        prixUnitaireHt: prix,
        coutUnitaire: cout,
      },
    ]);
    toucher();
  }

  async function sauver(): Promise<boolean> {
    const r = await enregistrerDevis(devis.id, {
      objet,
      dateDevis,
      tvaTaux: tva,
      acomptePct: acompte,
      conditionsPaiement: conditions,
      lignes: lignes.map((l) => ({
        id: l.id,
        lot: l.lot,
        designation: l.designation,
        quantite: l.quantite,
        unite: l.unite,
        prixUnitaireHt: l.prixUnitaireHt,
        coutUnitaire: l.coutUnitaire,
      })),
    });
    if (!r.ok) toast.error(r.message);
    else setModifie(false);
    return r.ok;
  }

  const enregistrer = () =>
    demarrer(async () => {
      if (await sauver()) {
        toast.success("Devis enregistré.");
        router.refresh();
      }
    });

  const statut = (s: "Envoyé" | "Accepté" | "Refusé") =>
    demarrer(async () => {
      if (s === "Envoyé" && modifiable && !(await sauver())) return;
      const r = await changerStatutDevis(devis.id, s);
      if (!r.ok) toast.error(r.message);
      else if (r.ref)
        toast.success(r.message, {
          action: {
            label: "Ouvrir",
            onClick: () => router.push(`/chantiers/${r.ref}`),
          },
        });
      else toast.success(r.message);
      router.refresh();
    });

  const nouvelleVersion = () =>
    demarrer(async () => {
      const r = await nouvelleVersionDevis(devis.id);
      if (!r.ok || !r.ref) {
        toast.error(r.message);
        return;
      }
      toast.success(r.message);
      router.push(`/renovation/devis/${r.ref}`);
    });

  async function telechargerPdf() {
    try {
      const { blobDevis } = await import("@/lib/pdf/devis");
      const blob = await blobDevis({
        ...pdf,
        objet,
        date: dateDevis,
        tvaTaux: tva,
        acomptePct: acompte,
        conditions,
        lignes: lignes
          .filter((l) => l.designation.trim())
          .map((l) => ({
            lot: l.lot || null,
            designation: l.designation,
            quantite: l.quantite,
            unite: l.unite,
            prixUnitaireHt: l.prixUnitaireHt,
          })),
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${devis.type} ${devis.ref}.pdf`;
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch {
      toast.error("Le PDF n'a pas pu être généré. Réessayez.");
    }
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_20rem] lg:items-start">
      <div className="min-w-0 space-y-4">
        <section aria-label="En-tête du devis" className="grid gap-3 rounded-xl border bg-card p-4 sm:grid-cols-2 lg:grid-cols-4">
          <Champ libelle="Objet" htmlFor="devis-objet" className="sm:col-span-2">
            <Input id="devis-objet" value={objet} disabled={!modifiable} onChange={(e) => (setObjet(e.target.value), toucher())} className={CLASSE_CHAMP} />
          </Champ>
          <Champ libelle="Date" htmlFor="devis-date">
            <Input
              id="devis-date"
              type="date"
              value={dateDevis}
              disabled={!modifiable}
              onChange={(e) => (setDateDevis(e.target.value), toucher())}
              className={CLASSE_CHAMP}
            />
          </Champ>
          <Champ libelle="TVA" htmlFor="devis-tva">
            <SelectNatif id="devis-tva" value={tva} disabled={!modifiable} onChange={(e) => (setTva(Number(e.target.value)), toucher())}>
              {TAUX_TVA.map((x) => (
                <option key={x} value={x}>
                  {String(x).replace(".", ",")} %
                </option>
              ))}
            </SelectNatif>
          </Champ>
          <Champ libelle="Acompte à la commande" htmlFor="devis-acompte">
            <NombreCourt id="devis-acompte" valeur={acompte} disabled={!modifiable} onValeur={(v) => (setAcompte(v), toucher())} unite="%" />
          </Champ>
          <Champ libelle="Conditions de paiement" htmlFor="devis-conditions" className="sm:col-span-1 lg:col-span-3">
            <Input
              id="devis-conditions"
              value={conditions}
              disabled={!modifiable}
              onChange={(e) => (setConditions(e.target.value), toucher())}
              className={CLASSE_CHAMP}
            />
          </Champ>
        </section>

        <section aria-label="Lignes du devis" className="space-y-3 rounded-xl border bg-card p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-semibold">Lignes</h2>
            {modifiable && (
              <div className="flex flex-wrap items-center gap-2">
                <label className="flex h-10 items-center gap-2 rounded-lg border px-3 text-sm">
                  <input type="checkbox" checked={modeMarge} onChange={(e) => setModeMarge(e.target.checked)} className="size-4 accent-primary" />
                  Prix par la marge
                </label>
                {modeMarge && (
                  <div className="w-28">
                    <NombreCourt id="marge-visee" valeur={margeVisee} onValeur={appliquerMarge} unite="%" libelle="Marge visée" />
                  </div>
                )}
              </div>
            )}
          </div>
          {modeMarge && modifiable && (
            <p className="text-xs text-muted-foreground">
              Le prix de vente de chaque ligne se calcule à partir de son coût pour obtenir la marge visée. Les lignes sans coût gardent leur prix.
            </p>
          )}

          <div className="hidden grid-cols-[8rem_1fr_4.5rem_4rem_6.5rem_6.5rem_6.5rem_2.5rem] gap-2 px-1 text-xs font-medium text-muted-foreground lg:grid">
            <span>Lot</span>
            <span>Désignation</span>
            <span className="text-right">Qté</span>
            <span>Unité</span>
            <span className="text-right">Coût unit.</span>
            <span className="text-right">PU HT</span>
            <span className="text-right">Total HT</span>
            <span />
          </div>
          {lignes.length === 0 && <p className="py-4 text-center text-sm text-muted-foreground">Aucune ligne : ajoutez-en depuis la bibliothèque de prix.</p>}
          <ol className="space-y-2">
            {lignes.map((l, i) => (
              <LigneDevis
                key={l.cle}
                ligne={l}
                numero={i + 1}
                modifiable={modifiable}
                prixCalcule={modeMarge && l.coutUnitaire !== null}
                margeMin={margeMin}
                onChange={(champs) => majLigne(l.cle, champs)}
                onRetirer={() => (setLignes((ls) => ls.filter((x) => x.cle !== l.cle)), toucher())}
              />
            ))}
          </ol>
          {modifiable && (
            <div className="flex flex-wrap gap-2">
              <Bibliotheque prix={bibliotheque} onChoisir={ajouter} />
              <Button type="button" variant="ghost" className="h-11 gap-2 lg:h-9" onClick={() => ajouter()}>
                <Plus className="size-4" aria-hidden="true" /> Ligne libre
              </Button>
            </div>
          )}
        </section>
      </div>

      <aside aria-label="Totaux du devis" className="space-y-3 lg:sticky lg:top-20">
        <div className="space-y-2 rounded-xl border bg-card p-4 text-sm">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">Totaux</h2>
            <Pastille ton={TON_DEVIS[devis.statut]}>{devis.statut}</Pastille>
          </div>
          <dl className="chiffres grid grid-cols-[1fr_auto] gap-x-3 gap-y-1">
            <dt>Total HT</dt>
            <dd className="text-right font-semibold" data-testid="total-ht">
              {euros(t.totalHt, true)}
            </dd>
            <dt className="text-muted-foreground">Coût interne</dt>
            <dd className="text-right text-muted-foreground">{euros(t.coutTotal, true)}</dd>
            <dt>Marge</dt>
            <dd className={cn("text-right font-semibold", sousSeuil ? "text-destructive" : "text-success")} data-testid="marge">
              {euros(t.margeHt, true)} · {pourcent(t.margePct)}
            </dd>
            {conseil.provision > 0 && (
              <>
                <dt className="text-muted-foreground">Imprévus ({pourcent(provisionPct, 0)})</dt>
                <dd className="text-right text-muted-foreground">{euros(conseil.provision, true)}</dd>
                <dt className="text-muted-foreground">Marge après imprévus</dt>
                <dd className="text-right text-muted-foreground" data-testid="marge-apres-imprevus">
                  {euros(apresImprevus.margeHt, true)} · {pourcent(apresImprevus.margePct)}
                </dd>
              </>
            )}
            <dt className="text-muted-foreground">TVA {String(tva).replace(".", ",")} %</dt>
            <dd className="text-right text-muted-foreground">{euros(t.tva, true)}</dd>
            <dt className="font-medium">Total TTC</dt>
            <dd className="text-right font-semibold">{euros(t.totalTtc, true)}</dd>
            {t.acompteTtc > 0 && (
              <>
                <dt className="text-muted-foreground">Acompte TTC</dt>
                <dd className="text-right text-muted-foreground">{euros(t.acompteTtc, true)}</dd>
              </>
            )}
          </dl>
          {conseil.prixHt !== null && ecartConseil !== null && (
            <div className="space-y-2 rounded-lg border border-dashed p-2 text-xs" data-testid="prix-conseille">
              <p className="flex items-baseline justify-between gap-2">
                <span className="font-medium">Prix conseillé</span>
                <span className="chiffres text-sm font-semibold">{euros(conseil.prixHt, true)} HT</span>
              </p>
              <p className="text-muted-foreground">
                Pour {pourcent(margeMin, 0)} de marge
                {conseil.provision > 0 ? `, imprévus de ${pourcent(provisionPct, 0)} compris` : ""}.{" "}
                {ecartConseil > 0.5
                  ? `Il manque ${euros(ecartConseil, true)} HT.`
                  : ecartConseil < -0.5
                    ? `Votre prix le dépasse de ${euros(-ecartConseil, true)} HT.`
                    : "Votre prix est au niveau conseillé."}
              </p>
              {modifiable && ecartConseil > 0.5 && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="min-h-11 w-full"
                  onClick={() => {
                    setLignes((ls) => ajusterPrix(ls, conseil.prixHt ?? 0, provisionPct ?? 0, margeMin ?? 0));
                    toucher();
                  }}
                >
                  Appliquer le prix conseillé
                </Button>
              )}
            </div>
          )}
          {sousSeuil && (
            <p role="alert" className="flex gap-2 rounded-lg bg-destructive/10 p-2 text-xs text-destructive">
              <TriangleAlert className="size-4 shrink-0" aria-hidden="true" />
              Marge sous le minimum de {pourcent(margeMin, 0)} (Paramètres).
            </p>
          )}
          {sansCout > 0 && (
            <p className="text-xs text-warning-foreground">
              {sansCout} ligne{sansCout > 1 ? "s" : ""} sans coût interne : la marge est surestimée.
            </p>
          )}
          {lots.length > 1 && (
            <details className="text-xs">
              <summary className="cursor-pointer py-1 text-muted-foreground">Sous-totaux par lot</summary>
              <ul className="chiffres mt-1 space-y-0.5">
                {lots.map((x) => (
                  <li key={x.lot} className="flex justify-between gap-2">
                    <span className="truncate">{x.lot}</span>
                    <span>
                      {euros(x.totalHt)} · {pourcent(x.totalHt > 0 ? ((x.totalHt - x.coutTotal) / x.totalHt) * 100 : null, 0)}
                    </span>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </div>

        <div className="flex flex-col gap-2">
          {modifiable && (
            <>
              <Button className="h-11 gap-2" disabled={enCours} onClick={enregistrer}>
                {enCours ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Check className="size-4" aria-hidden="true" />}
                Enregistrer{modifie ? " les modifications" : ""}
              </Button>
              <Button
                variant="outline"
                className="h-11 gap-2"
                disabled={enCours || lignes.length === 0}
                onClick={() => (sousSeuil ? setConfirmerEnvoi(true) : statut("Envoyé"))}
              >
                <Send className="size-4" aria-hidden="true" /> Marquer comme envoyé
              </Button>
            </>
          )}
          {devis.statut === "Envoyé" && (
            <div className="grid grid-cols-2 gap-2">
              <Button className="h-11 gap-2" disabled={enCours} onClick={() => statut("Accepté")}>
                <Check className="size-4" aria-hidden="true" /> Accepté
              </Button>
              <Button variant="outline" className="h-11 gap-2" disabled={enCours} onClick={() => statut("Refusé")}>
                <X className="size-4" aria-hidden="true" /> Refusé
              </Button>
            </div>
          )}
          {!modifiable && devis.statut !== "Accepté" && (
            <Button variant="outline" className="h-11 gap-2" disabled={enCours} onClick={nouvelleVersion}>
              <CopyPlus className="size-4" aria-hidden="true" /> Nouvelle version
            </Button>
          )}
          <Button variant="ghost" className="h-11 gap-2" onClick={telechargerPdf} disabled={lignes.length === 0}>
            <FileDown className="size-4" aria-hidden="true" /> Télécharger le PDF
          </Button>
          {!modifiable && <p className="text-xs text-muted-foreground">Un devis envoyé ne se modifie plus : créez une nouvelle version.</p>}
        </div>
      </aside>

      <Dialog open={confirmerEnvoi} onOpenChange={setConfirmerEnvoi}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Marge sous le minimum</DialogTitle>
            <DialogDescription>
              La marge de ce devis est de {pourcent(t.margePct)}, sous le minimum de {pourcent(margeMin, 0)} fixé dans les paramètres. L&apos;envoyer quand même
              ?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setConfirmerEnvoi(false)}>
              Revoir les prix
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                setConfirmerEnvoi(false);
                statut("Envoyé");
              }}
            >
              Envoyer quand même
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function LigneDevis({
  ligne: l,
  numero,
  modifiable,
  prixCalcule,
  margeMin,
  onChange,
  onRetirer,
}: {
  ligne: LigneEditeur;
  numero: number;
  modifiable: boolean;
  prixCalcule: boolean;
  margeMin: number | null;
  onChange: (c: Partial<LigneEditeur>) => void;
  onRetirer: () => void;
}) {
  const total = totalLigne(l.quantite, l.prixUnitaireHt);
  const marge = l.coutUnitaire !== null && l.prixUnitaireHt > 0 ? ((l.prixUnitaireHt - l.coutUnitaire) / l.prixUnitaireHt) * 100 : null;
  const nom = l.designation || `ligne ${numero}`;
  return (
    <li
      aria-label={`Ligne ${numero}`}
      className="grid grid-cols-4 gap-2 rounded-lg border p-2 lg:grid-cols-[8rem_1fr_4.5rem_4rem_6.5rem_6.5rem_6.5rem_2.5rem] lg:items-center lg:border-0 lg:p-1"
    >
      <Input
        aria-label={`Lot, ${nom}`}
        placeholder="Lot"
        value={l.lot}
        disabled={!modifiable}
        onChange={(e) => onChange({ lot: e.target.value })}
        className="col-span-4 h-10 lg:col-span-1"
      />
      <Input
        aria-label={`Désignation, ligne ${numero}`}
        placeholder="Désignation"
        value={l.designation}
        disabled={!modifiable}
        onChange={(e) => onChange({ designation: e.target.value })}
        className="col-span-4 h-10 lg:col-span-1"
      />
      <NombreCourt id={`q-${l.cle}`} libelle={`Quantité, ${nom}`} valeur={l.quantite} disabled={!modifiable} onValeur={(v) => onChange({ quantite: v ?? 0 })} />
      <Input aria-label={`Unité, ${nom}`} value={l.unite} disabled={!modifiable} onChange={(e) => onChange({ unite: e.target.value })} className="h-10" />
      <NombreCourt
        id={`c-${l.cle}`}
        libelle={`Coût unitaire, ${nom}`}
        valeur={l.coutUnitaire}
        disabled={!modifiable}
        onValeur={(v) => onChange({ coutUnitaire: v })}
        placeholder="Coût"
      />
      <NombreCourt
        id={`p-${l.cle}`}
        libelle={`Prix unitaire HT, ${nom}`}
        valeur={l.prixUnitaireHt}
        disabled={!modifiable || prixCalcule}
        onValeur={(v) => onChange({ prixUnitaireHt: v ?? 0 })}
      />
      <span className="chiffres col-span-3 flex flex-col justify-center text-right text-sm lg:col-span-1">
        <span className="font-medium">{euros(total, true)}</span>
        {marge !== null && (
          <span className={cn("text-xs", margeMin !== null && marge < margeMin ? "text-destructive" : "text-muted-foreground")}>{pourcent(marge, 0)}</span>
        )}
      </span>
      {modifiable ? (
        <Button type="button" variant="ghost" size="icon" className="size-10 justify-self-end" aria-label={`Retirer ${nom}`} onClick={onRetirer}>
          <Trash2 className="size-4" aria-hidden="true" />
        </Button>
      ) : (
        <span />
      )}
    </li>
  );
}

/** Petit champ numérique (virgule acceptée), pour les lignes et les pourcentages. */
function NombreCourt({
  id,
  valeur,
  onValeur,
  unite,
  libelle,
  disabled,
  placeholder,
}: {
  id: string;
  valeur: number | null;
  onValeur: (v: number | null) => void;
  unite?: string;
  libelle?: string;
  disabled?: boolean;
  placeholder?: string;
}) {
  const [saisie, setSaisie] = useState<string | null>(null);
  const affiche = saisie ?? (valeur === null ? "" : String(valeur).replace(".", ","));
  return (
    <div className="relative">
      <Input
        id={id}
        aria-label={libelle}
        inputMode="decimal"
        autoComplete="off"
        value={affiche}
        disabled={disabled}
        placeholder={placeholder}
        onFocus={() => setSaisie(valeur === null ? "" : String(valeur).replace(".", ","))}
        onChange={(e) => {
          setSaisie(e.target.value);
          const n = lireNombre(e.target.value);
          if (n !== undefined && (n === null || n >= 0)) onValeur(n);
        }}
        onBlur={() => setSaisie(null)}
        className={cn("chiffres h-10 text-right", unite && "pr-7")}
      />
      {unite && <span className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-sm text-muted-foreground">{unite}</span>}
    </div>
  );
}

function Bibliotheque({ prix, onChoisir }: { prix: PrixBibliotheque[]; onChoisir: (p: PrixBibliotheque) => void }) {
  const [ouvert, setOuvert] = useState(false);
  const [q, setQ] = useState("");
  const idRecherche = useId();
  const r = q.trim().toLowerCase();
  const filtres = prix.filter((p) => !r || p.designation.toLowerCase().includes(r) || p.lot.toLowerCase().includes(r));
  const lots = [...new Set(filtres.map((p) => p.lot))];
  return (
    <Dialog open={ouvert} onOpenChange={setOuvert}>
      <DialogTrigger asChild>
        <Button type="button" variant="outline" className="h-11 gap-2 lg:h-9">
          <BookOpen className="size-4" aria-hidden="true" /> Bibliothèque de prix
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Bibliothèque de prix</DialogTitle>
          <DialogDescription>Touchez un prix pour l&apos;ajouter au devis (coût et prix de vente repris).</DialogDescription>
        </DialogHeader>
        <label htmlFor={idRecherche} className="sr-only">
          Chercher un prix
        </label>
        <Input id={idRecherche} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Chercher (ex. : peinture)" className={CLASSE_CHAMP} />
        {lots.length === 0 && <p className="text-sm text-muted-foreground">Aucun prix trouvé.</p>}
        {lots.map((lot) => (
          <section key={lot} aria-label={lot}>
            <h3 className="mb-1 text-xs font-semibold text-muted-foreground uppercase">{lot}</h3>
            <ul className="divide-y rounded-lg border">
              {filtres
                .filter((p) => p.lot === lot)
                .map((p) => (
                  <li key={p.id}>
                    <button
                      type="button"
                      className="flex min-h-12 w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm hover:bg-accent"
                      onClick={() => {
                        onChoisir(p);
                        toast.success(`Ajouté : ${p.designation}`);
                      }}
                    >
                      <span>{p.designation}</span>
                      <span className="chiffres shrink-0 text-xs text-muted-foreground">
                        {euros(p.prix, true)} / {p.unite}
                      </span>
                    </button>
                  </li>
                ))}
            </ul>
          </section>
        ))}
        <DialogFooter>
          <Button variant="ghost" onClick={() => setOuvert(false)}>
            Fermer
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
