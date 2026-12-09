"use client";

import { creerOperation } from "@/app/actions/operations";
import { Champ, CLASSE_CHAMP, SelectNatif } from "@/components/commun/champs";
import { useActionFormulaire } from "@/components/commun/use-action-formulaire";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SOURCES_OPERATION, TYPES_OPERATION } from "@/lib/operations";

/** Création en 5 champs, sans étape bloquante : le reste se complète sur la fiche. */
export function FormulaireNouvelleOperation({ villes }: { villes: { nom: string; secteur: string | null }[] }) {
  const [etat, envoyer, enCours] = useActionFormulaire(creerOperation);
  return (
    <form onSubmit={envoyer} className="grid gap-4 sm:grid-cols-2">
      <Champ libelle="Ville" htmlFor="op-ville">
        <SelectNatif id="op-ville" name="ville" required defaultValue="">
          <option value="" disabled>
            Choisir…
          </option>
          {villes.map((v) => (
            <option key={v.nom} value={v.nom}>
              {v.nom}
            </option>
          ))}
        </SelectNatif>
      </Champ>
      <Champ libelle="Type de bien" htmlFor="op-type">
        <SelectNatif id="op-type" name="type" required defaultValue="">
          <option value="" disabled>
            Choisir…
          </option>
          {TYPES_OPERATION.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </SelectNatif>
      </Champ>
      <Champ libelle="Prix demandé" htmlFor="op-prix" aide="En euros, frais d'agence inclus.">
        <div className="relative">
          <Input
            id="op-prix"
            name="prix_demande"
            inputMode="decimal"
            required
            autoComplete="off"
            className={`${CLASSE_CHAMP} chiffres pr-10 text-right`}
          />
          <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm text-muted-foreground">€</span>
        </div>
      </Champ>
      <Champ libelle="Surface" htmlFor="op-surface">
        <div className="relative">
          <Input
            id="op-surface"
            name="surface_m2"
            inputMode="decimal"
            required
            autoComplete="off"
            className={`${CLASSE_CHAMP} chiffres pr-12 text-right`}
          />
          <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm text-muted-foreground">m²</span>
        </div>
      </Champ>
      <Champ libelle="Source" htmlFor="op-source">
        <SelectNatif id="op-source" name="source" required defaultValue="">
          <option value="" disabled>
            Choisir…
          </option>
          {SOURCES_OPERATION.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </SelectNatif>
      </Champ>
      <Champ libelle="Nom du bien (facultatif)" htmlFor="op-titre" aide="Par défaut : le type et la surface.">
        <Input id="op-titre" name="titre" maxLength={140} placeholder="Ex. : 3 pièces vue mer" className={CLASSE_CHAMP} />
      </Champ>
      {etat && !etat.ok && (
        <p role="alert" className="text-sm text-destructive sm:col-span-2">
          {etat.message}
        </p>
      )}
      <div className="sm:col-span-2">
        <Button type="submit" className="h-11 w-full sm:w-auto sm:px-6" disabled={enCours}>
          {enCours ? "Création…" : "Créer et calculer la marge"}
        </Button>
      </div>
    </form>
  );
}
