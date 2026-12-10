"use client";

import { enregistrerSociete } from "@/app/actions/societes";
import { Champ, CLASSE_CHAMP, SelectNatif } from "@/components/commun/champs";
import { useActionFormulaire } from "@/components/commun/use-action-formulaire";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ACTIVITES_SOCIETE, classesCouleur, COULEURS_SOCIETE, REGIMES_TVA_SOCIETE, STATUTS_SOCIETE } from "@/lib/societes";
import { cn } from "@/lib/utils";

export type FicheSociete = {
  id: string;
  nom: string;
  nom_court: string | null;
  activite: string;
  couleur: string;
  statut: string;
  forme_juridique: string | null;
  associes: string | null;
  siret: string | null;
  rcs: string | null;
  capital_social: number | null;
  tva_intracom: string | null;
  adresse: string | null;
  regime_tva: string | null;
  assurance_decennale: string | null;
  conditions_paiement: string | null;
  notes: string | null;
};

const NOMS_COULEURS: Record<string, string> = {
  bleu: "Bleu",
  violet: "Violet",
  orange: "Orange",
  vert: "Vert",
  rose: "Rose",
  cyan: "Cyan",
  ambre: "Ambre",
  gris: "Gris",
};

/** Fiche d'une société : identité, mentions légales (en-têtes des PDF) et réglages. */
export function FormulaireSociete({ societe }: { societe?: FicheSociete }) {
  const [etat, envoyer, enCours] = useActionFormulaire(enregistrerSociete, { viderSiOk: !societe });
  const p = societe?.id ?? "nouvelle";
  const id = (champ: string) => `societe-${p}-${champ}`;
  return (
    <form onSubmit={envoyer} className="grid gap-4">
      {societe && <input type="hidden" name="id" value={societe.id} />}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Champ libelle="Nom" htmlFor={id("nom")} className="sm:col-span-2">
          <Input id={id("nom")} name="nom" required defaultValue={societe?.nom} className={CLASSE_CHAMP} />
        </Champ>
        <Champ libelle="Nom court" aide="Affiché dans les pastilles" htmlFor={id("nom_court")}>
          <Input id={id("nom_court")} name="nom_court" defaultValue={societe?.nom_court ?? ""} className={CLASSE_CHAMP} />
        </Champ>
        <Champ libelle="Activité" htmlFor={id("activite")}>
          <SelectNatif id={id("activite")} name="activite" defaultValue={societe?.activite ?? "Marchand de biens"}>
            {ACTIVITES_SOCIETE.map((a) => (
              <option key={a}>{a}</option>
            ))}
          </SelectNatif>
        </Champ>
        <Champ libelle="Statut" htmlFor={id("statut")}>
          <SelectNatif id={id("statut")} name="statut" defaultValue={societe?.statut ?? "Existe"}>
            {STATUTS_SOCIETE.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </SelectNatif>
        </Champ>
        <fieldset className="sm:col-span-2 lg:col-span-3">
          <legend className="mb-1.5 text-sm font-medium">Couleur</legend>
          <div className="flex flex-wrap gap-2">
            {COULEURS_SOCIETE.map((c) => (
              <label
                key={c}
                className="flex h-11 cursor-pointer items-center gap-2 rounded-lg border px-3 text-sm has-[:checked]:border-primary has-[:checked]:ring-2 has-[:checked]:ring-primary/30 lg:h-10"
              >
                <input type="radio" name="couleur" value={c} defaultChecked={(societe?.couleur ?? "gris") === c} className="sr-only" />
                <span aria-hidden="true" className={cn("size-3 rounded-full", classesCouleur(c).point)} />
                {NOMS_COULEURS[c]}
              </label>
            ))}
          </div>
        </fieldset>
      </div>

      <details className="group rounded-lg border p-3" open={!societe}>
        <summary className="cursor-pointer text-sm font-medium">Mentions légales et réglages</summary>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Champ libelle="Forme juridique" htmlFor={id("forme")}>
            <Input id={id("forme")} name="forme_juridique" defaultValue={societe?.forme_juridique ?? ""} placeholder="SAS, SARL, SCI…" className={CLASSE_CHAMP} />
          </Champ>
          <Champ libelle="Capital social (€)" htmlFor={id("capital")}>
            <Input
              id={id("capital")}
              name="capital_social"
              inputMode="decimal"
              defaultValue={societe?.capital_social ?? ""}
              className={cn(CLASSE_CHAMP, "chiffres")}
            />
          </Champ>
          <Champ libelle="SIRET" htmlFor={id("siret")}>
            <Input id={id("siret")} name="siret" defaultValue={societe?.siret ?? ""} className={CLASSE_CHAMP} />
          </Champ>
          <Champ libelle="RCS" htmlFor={id("rcs")}>
            <Input id={id("rcs")} name="rcs" defaultValue={societe?.rcs ?? ""} placeholder="RCS Cannes …" className={CLASSE_CHAMP} />
          </Champ>
          <Champ libelle="TVA intracommunautaire" htmlFor={id("tva")}>
            <Input id={id("tva")} name="tva_intracom" defaultValue={societe?.tva_intracom ?? ""} className={CLASSE_CHAMP} />
          </Champ>
          <Champ libelle="Régime de TVA par défaut" htmlFor={id("regime")}>
            <SelectNatif id={id("regime")} name="regime_tva" defaultValue={societe?.regime_tva ?? ""}>
              <option value="">Non précisé</option>
              {Object.entries(REGIMES_TVA_SOCIETE).map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </SelectNatif>
          </Champ>
          <Champ libelle="Adresse du siège" htmlFor={id("adresse")} className="sm:col-span-2">
            <Input id={id("adresse")} name="adresse" defaultValue={societe?.adresse ?? ""} className={CLASSE_CHAMP} />
          </Champ>
          <Champ libelle="Associés" aide="Noms et parts, en clair" htmlFor={id("associes")} className="sm:col-span-2">
            <Input id={id("associes")} name="associes" defaultValue={societe?.associes ?? ""} className={CLASSE_CHAMP} />
          </Champ>
          <Champ libelle="Assurance décennale" aide="Assureur, numéro, échéance" htmlFor={id("decennale")} className="sm:col-span-2">
            <Input id={id("decennale")} name="assurance_decennale" defaultValue={societe?.assurance_decennale ?? ""} className={CLASSE_CHAMP} />
          </Champ>
          <Champ libelle="Conditions de paiement" aide="Reprises sur les devis et factures" htmlFor={id("conditions")} className="sm:col-span-2 lg:col-span-4">
            <Input id={id("conditions")} name="conditions_paiement" defaultValue={societe?.conditions_paiement ?? ""} className={CLASSE_CHAMP} />
          </Champ>
          <Champ libelle="Notes" htmlFor={id("notes")} className="sm:col-span-2 lg:col-span-4">
            <Textarea id={id("notes")} name="notes" rows={2} defaultValue={societe?.notes ?? ""} />
          </Champ>
        </div>
      </details>

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" className="h-11 lg:h-10" disabled={enCours}>
          {societe ? "Enregistrer" : "Ajouter la société"}
        </Button>
        {etat && (
          <p role="status" className={cn("text-sm", etat.ok ? "text-success" : "text-destructive")}>
            {etat.message}
          </p>
        )}
      </div>
    </form>
  );
}
