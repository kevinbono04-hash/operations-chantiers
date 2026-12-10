"use client";

import { Check, Plus, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { toast } from "sonner";
import {
  ajouterCompte,
  ajouterMouvement,
  changerStatutFinancement,
  enregistrerFinancement,
  enregistrerReel,
  enregistrerSolde,
  rembourserFinancement,
  terminerMouvement,
} from "@/app/actions/argent";
import { Champ, CLASSE_CHAMP, SelectNatif } from "@/components/commun/champs";
import { useActionFormulaire } from "@/components/commun/use-action-formulaire";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { STATUTS_FINANCEMENT, TYPES_FINANCEMENT } from "@/lib/argent";
import { cn } from "@/lib/utils";

type Option = { id: string; nom: string };

/** Montant saisi en euros, au format français (« 120 000 » ou « 120000,50 »). */
export function ChampMontant({ id, name, defaultValue, required, unite = "€", className }: { id: string; name: string; defaultValue?: number | null; required?: boolean; unite?: string; className?: string }) {
  return (
    <div className={cn("relative", className)}>
      <Input
        id={id}
        name={name}
        inputMode="decimal"
        autoComplete="off"
        required={required}
        defaultValue={defaultValue === null || defaultValue === undefined ? "" : String(defaultValue).replace(".", ",")}
        className={cn(CLASSE_CHAMP, "chiffres pr-9 text-right")}
      />
      <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm text-muted-foreground">{unite}</span>
    </div>
  );
}

export function Retour({ etat, className }: { etat: { ok: boolean; message: string } | undefined; className?: string }) {
  if (!etat) return null;
  return (
    <p role="status" className={cn("text-sm", etat.ok ? "text-success" : "text-destructive", className)}>
      {etat.message}
    </p>
  );
}

// -----------------------------------------------------------------------------
// Trésorerie
// -----------------------------------------------------------------------------

/** Nouveau solde d'un compte, en une ligne : montant, date, Enregistrer. */
export function FormulaireSolde({ compteId, nomCompte, aujourdhui }: { compteId: string; nomCompte: string; aujourdhui: string }) {
  const [etat, envoyer, enCours] = useActionFormulaire(enregistrerSolde, { viderSiOk: true });
  const id = useId();
  return (
    <form onSubmit={envoyer} className="grid gap-2 sm:grid-cols-[1fr_9.5rem_auto] sm:items-end">
      <input type="hidden" name="compte_id" value={compteId} />
      <Champ libelle={<span className="sr-only sm:not-sr-only">Nouveau solde</span>} htmlFor={`${id}-m`}>
        <ChampMontant id={`${id}-m`} name="montant" required />
      </Champ>
      <Champ libelle={<span className="sr-only sm:not-sr-only">Au</span>} htmlFor={`${id}-d`}>
        <Input id={`${id}-d`} name="date_solde" type="date" required defaultValue={aujourdhui} max={aujourdhui} className={CLASSE_CHAMP} />
      </Champ>
      <Button type="submit" variant="outline" className="h-11 lg:h-10" disabled={enCours} aria-label={`Enregistrer le solde de ${nomCompte}`}>
        Enregistrer
      </Button>
      <Retour etat={etat} className="sm:col-span-3" />
    </form>
  );
}

export function FormulaireCompte({ societes, societeParDefaut }: { societes: Option[]; societeParDefaut: string | null }) {
  const [etat, envoyer, enCours] = useActionFormulaire(ajouterCompte, { viderSiOk: true });
  return (
    <form onSubmit={envoyer} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_7rem_auto] lg:items-end">
      <Champ libelle="Société" htmlFor="compte-societe">
        <SelectNatif id="compte-societe" name="societe_id" required defaultValue={societeParDefaut ?? ""}>
          <option value="" disabled>
            Choisir…
          </option>
          {societes.map((s) => (
            <option key={s.id} value={s.id}>
              {s.nom}
            </option>
          ))}
        </SelectNatif>
      </Champ>
      <Champ libelle="Nom du compte" htmlFor="compte-nom">
        <Input id="compte-nom" name="nom" required maxLength={80} placeholder="Compte courant" className={CLASSE_CHAMP} />
      </Champ>
      <Champ libelle="Banque" htmlFor="compte-banque">
        <Input id="compte-banque" name="banque" maxLength={80} className={CLASSE_CHAMP} />
      </Champ>
      <Champ libelle="Fin d'IBAN" aide="4 caractères" htmlFor="compte-iban">
        <Input id="compte-iban" name="fin_iban" maxLength={4} autoComplete="off" className={CLASSE_CHAMP} />
      </Champ>
      <Button type="submit" className="h-11 lg:h-10" disabled={enCours}>
        Ajouter le compte
      </Button>
      <Retour etat={etat} className="sm:col-span-2 lg:col-span-5" />
    </form>
  );
}

export function FormulaireMouvement({ societes, societeParDefaut, aujourdhui }: { societes: Option[]; societeParDefaut: string | null; aujourdhui: string }) {
  const [etat, envoyer, enCours] = useActionFormulaire(ajouterMouvement, { viderSiOk: true });
  return (
    <form onSubmit={envoyer} className="grid gap-3 sm:grid-cols-2">
      <Champ libelle="Société" htmlFor="mvt-societe">
        <SelectNatif id="mvt-societe" name="societe_id" required defaultValue={societeParDefaut ?? ""}>
          <option value="" disabled>
            Choisir…
          </option>
          {societes.map((s) => (
            <option key={s.id} value={s.id}>
              {s.nom}
            </option>
          ))}
        </SelectNatif>
      </Champ>
      <fieldset>
        <legend className="mb-1.5 text-sm font-medium">Sens</legend>
        <div className="grid grid-cols-2 gap-2">
          {(["Sortie", "Entrée"] as const).map((s) => (
            <label
              key={s}
              className="flex h-11 cursor-pointer items-center justify-center rounded-lg border text-sm has-[:checked]:border-primary has-[:checked]:bg-primary/10 has-[:checked]:font-medium lg:h-10"
            >
              <input type="radio" name="sens" value={s} defaultChecked={s === "Sortie"} className="sr-only" />
              {s}
            </label>
          ))}
        </div>
      </fieldset>
      <Champ libelle="Libellé" htmlFor="mvt-libelle" className="sm:col-span-2">
        <Input id="mvt-libelle" name="libelle" required maxLength={140} placeholder="TVA, salaires, honoraires…" className={CLASSE_CHAMP} />
      </Champ>
      <Champ libelle="Montant" htmlFor="mvt-montant">
        <ChampMontant id="mvt-montant" name="montant" required />
      </Champ>
      <Champ libelle="Date prévue" htmlFor="mvt-date">
        <Input id="mvt-date" name="date_prevue" type="date" required defaultValue={aujourdhui} className={CLASSE_CHAMP} />
      </Champ>
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <Button type="submit" className="h-11 lg:h-10" disabled={enCours}>
          Ajouter le mouvement
        </Button>
        <Retour etat={etat} />
      </div>
    </form>
  );
}

/** Boutons d'un mouvement saisi : fait (il sort de la projection) ou retiré. */
export function ActionsMouvement({ id, libelle }: { id: string; libelle: string }) {
  const router = useRouter();
  const [enCours, demarrer] = useTransition();
  const agir = (mode: "realise" | "annule") =>
    demarrer(async () => {
      const r = await terminerMouvement(id, mode);
      if (r.ok) toast.success(r.message);
      else toast.error(r.message);
      router.refresh();
    });
  return (
    <span className="inline-flex gap-1">
      <Button variant="ghost" size="icon" className="size-9" disabled={enCours} aria-label={`${libelle} : fait`} title="Fait" onClick={() => agir("realise")}>
        <Check className="size-4" aria-hidden="true" />
      </Button>
      <Button variant="ghost" size="icon" className="size-9" disabled={enCours} aria-label={`${libelle} : retirer`} title="Retirer" onClick={() => agir("annule")}>
        <X className="size-4" aria-hidden="true" />
      </Button>
    </span>
  );
}

// -----------------------------------------------------------------------------
// Financements
// -----------------------------------------------------------------------------

export type FinancementModifiable = {
  id: string;
  societe_id: string | null;
  operation_id: string | null;
  contact_id: string | null;
  type: string;
  libelle: string;
  montant: number;
  taux_annuel_pct: number | null;
  date_debut: string | null;
  echeance: string | null;
  ordre_remboursement: number | null;
  statut: string;
  notes: string | null;
};

/**
 * Ajout ou modification d'un financement, dans une fenêtre. Sur la fiche d'une opération,
 * `operationId` est fixé et la société suit l'opération.
 */
export function DialogueFinancement({
  societes,
  operations,
  financeurs,
  operationId,
  financement,
  declencheur,
}: {
  societes: Option[];
  operations: { id: string; ref: string | null; titre: string | null }[];
  financeurs: Option[];
  operationId?: string;
  financement?: FinancementModifiable;
  declencheur?: React.ReactNode;
}) {
  const [ouvert, setOuvert] = useState(false);
  const router = useRouter();
  const [etat, envoyer, enCours] = useActionFormulaire(async (precedent: { ok: boolean; message: string } | undefined, donnees: FormData) => {
    const r = await enregistrerFinancement(precedent, donnees);
    if (r.ok) {
      toast.success(r.message);
      setOuvert(false);
      router.refresh();
    }
    return r;
  });
  const f = financement;
  const id = useId();
  return (
    <Dialog open={ouvert} onOpenChange={setOuvert}>
      <DialogTrigger asChild>
        {declencheur ?? (
          <Button className="h-11 gap-1.5 lg:h-9">
            <Plus className="size-4" aria-hidden="true" /> Ajouter un financement
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{f ? "Modifier le financement" : "Nouveau financement"}</DialogTitle>
          <DialogDescription>Apport, compte courant, prêt ou investisseur : qui finance, combien, à quel taux et jusqu&apos;à quand.</DialogDescription>
        </DialogHeader>
        <form onSubmit={envoyer} className="grid gap-3 sm:grid-cols-2">
          {f && <input type="hidden" name="id" value={f.id} />}
          {operationId ? (
            <input type="hidden" name="operation_id" value={operationId} />
          ) : (
            <>
              <Champ libelle="Opération financée" htmlFor={`${id}-op`}>
                <SelectNatif id={`${id}-op`} name="operation_id" defaultValue={f?.operation_id ?? ""}>
                  <option value="">Aucune (financement de la société)</option>
                  {operations.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.ref} · {o.titre ?? ""}
                    </option>
                  ))}
                </SelectNatif>
              </Champ>
              <Champ libelle="Société" aide="Par défaut : celle de l'opération" htmlFor={`${id}-soc`}>
                <SelectNatif id={`${id}-soc`} name="societe_id" defaultValue={f?.societe_id ?? ""}>
                  <option value="">Celle de l&apos;opération</option>
                  {societes.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.nom}
                    </option>
                  ))}
                </SelectNatif>
              </Champ>
            </>
          )}
          <Champ libelle="Type" htmlFor={`${id}-type`}>
            <SelectNatif id={`${id}-type`} name="type" required defaultValue={f?.type ?? ""}>
              <option value="" disabled>
                Choisir…
              </option>
              {TYPES_FINANCEMENT.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </SelectNatif>
          </Champ>
          <Champ libelle="Financeur" aide="Banque, investisseur, associé…" htmlFor={`${id}-qui`}>
            <SelectNatif id={`${id}-qui`} name="contact_id" defaultValue={f?.contact_id ?? ""}>
              <option value="">Non précisé</option>
              {financeurs.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nom}
                </option>
              ))}
            </SelectNatif>
          </Champ>
          <Champ libelle="Libellé" htmlFor={`${id}-lib`} className="sm:col-span-2">
            <Input id={`${id}-lib`} name="libelle" maxLength={140} defaultValue={f?.libelle ?? ""} placeholder="Par défaut : le type" className={CLASSE_CHAMP} />
          </Champ>
          <Champ libelle="Montant" htmlFor={`${id}-mt`}>
            <ChampMontant id={`${id}-mt`} name="montant" required defaultValue={f?.montant} />
          </Champ>
          <Champ libelle="Taux annuel" aide="Vide si sans intérêts" htmlFor={`${id}-taux`}>
            <ChampMontant id={`${id}-taux`} name="taux_annuel_pct" unite="%" defaultValue={f?.taux_annuel_pct} />
          </Champ>
          <Champ libelle="Versé le" htmlFor={`${id}-debut`}>
            <Input id={`${id}-debut`} name="date_debut" type="date" defaultValue={f?.date_debut ?? ""} className={CLASSE_CHAMP} />
          </Champ>
          <Champ libelle="Échéance de remboursement" htmlFor={`${id}-fin`}>
            <Input id={`${id}-fin`} name="echeance" type="date" defaultValue={f?.echeance ?? ""} className={CLASSE_CHAMP} />
          </Champ>
          <Champ libelle="Ordre de remboursement" aide="1 = remboursé en premier" htmlFor={`${id}-ordre`}>
            <Input id={`${id}-ordre`} name="ordre_remboursement" type="number" min={1} max={20} defaultValue={f?.ordre_remboursement ?? ""} className={CLASSE_CHAMP} />
          </Champ>
          <Champ libelle="Statut" htmlFor={`${id}-statut`}>
            <SelectNatif id={`${id}-statut`} name="statut" defaultValue={f?.statut ?? "À vérifier"}>
              {STATUTS_FINANCEMENT.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </SelectNatif>
          </Champ>
          <Champ libelle="Notes" htmlFor={`${id}-notes`} className="sm:col-span-2">
            <Textarea id={`${id}-notes`} name="notes" rows={2} maxLength={2000} defaultValue={f?.notes ?? ""} />
          </Champ>
          <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
            <Button type="submit" className="h-11 lg:h-10" disabled={enCours}>
              {f ? "Enregistrer" : "Ajouter"}
            </Button>
            {etat && !etat.ok && <Retour etat={etat} />}
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function StatutFinancement({ id, statut, libelle }: { id: string; statut: string; libelle: string }) {
  const router = useRouter();
  const [enCours, demarrer] = useTransition();
  return (
    <SelectNatif
      aria-label={`Statut de ${libelle}`}
      value={statut}
      disabled={enCours}
      className="w-36"
      onChange={(e) => {
        const valeur = e.target.value;
        demarrer(async () => {
          const r = await changerStatutFinancement(id, valeur);
          if (r.ok) toast.success(r.message);
          else toast.error(r.message);
          router.refresh();
        });
      }}
    >
      {STATUTS_FINANCEMENT.map((s) => (
        <option key={s}>{s}</option>
      ))}
    </SelectNatif>
  );
}

export function BoutonRembourse({ id, libelle, aujourdhui }: { id: string; libelle: string; aujourdhui: string }) {
  const router = useRouter();
  const [enCours, demarrer] = useTransition();
  return (
    <Button
      variant="outline"
      size="sm"
      className="h-9"
      disabled={enCours}
      aria-label={`${libelle} : remboursé aujourd'hui`}
      onClick={() =>
        demarrer(async () => {
          const r = await rembourserFinancement(id, aujourdhui);
          if (r.ok) toast.success(r.message);
          else toast.error(r.message);
          router.refresh();
        })
      }
    >
      Remboursé
    </Button>
  );
}

// -----------------------------------------------------------------------------
// Réel d'une opération
// -----------------------------------------------------------------------------

export function FormulaireReel({
  operation,
}: {
  operation: { id: string; prix_achat_reel: number | null; frais_notaire_reels: number | null; revente_reelle: number | null; frais_vente_reels: number | null };
}) {
  const [etat, envoyer, enCours] = useActionFormulaire(enregistrerReel);
  const champs = [
    ["prix_achat_reel", "Prix d'achat réel", "Celui de l'acte"],
    ["frais_notaire_reels", "Frais de notaire réels", null],
    ["revente_reelle", "Revente réelle (FAI)", "Prix de l'acte de vente"],
    ["frais_vente_reels", "Frais de vente réels", "Honoraires d'agence…"],
  ] as const;
  return (
    <form onSubmit={envoyer} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <input type="hidden" name="id" value={operation.id} />
      {champs.map(([nom, libelle, aide]) => (
        <Champ key={nom} libelle={libelle} aide={aide ?? undefined} htmlFor={`reel-${nom}`}>
          <ChampMontant id={`reel-${nom}`} name={nom} defaultValue={operation[nom]} />
        </Champ>
      ))}
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2 lg:col-span-4">
        <Button type="submit" variant="outline" className="h-11 lg:h-10" disabled={enCours}>
          Enregistrer le réel
        </Button>
        <Retour etat={etat} />
      </div>
    </form>
  );
}
