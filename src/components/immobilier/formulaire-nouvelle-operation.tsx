"use client";

import { useState } from "react";
import { creerOperation } from "@/app/actions/operations";
import { Champ, CLASSE_CHAMP, SelectNatif } from "@/components/commun/champs";
import { useActionFormulaire } from "@/components/commun/use-action-formulaire";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MODELES_OPERATION, SOURCES_OPERATION, TYPES_OPERATION } from "@/lib/operations";
import { cn } from "@/lib/utils";
import type { Societe } from "@/lib/societes";

/** Création en quelques champs, sans étape bloquante : le reste se complète sur la fiche. */
export function FormulaireNouvelleOperation({
  villes,
  societes,
  societeParDefaut,
}: {
  villes: { nom: string; secteur: string | null }[];
  societes: Pick<Societe, "id" | "nom" | "activite">[];
  societeParDefaut: string | null;
}) {
  const [etat, envoyer, enCours] = useActionFormulaire(creerOperation);
  const [modele, setModele] = useState<string>("Achat-revente");
  const [societe, setSociete] = useState(societeParDefaut ?? "");
  const club = societes.find((s) => s.activite === "Club");
  // Un accompagnement Club se range dans la société du Club ; les autres modèles, dans une société de marchand de biens.
  function choisirModele(valeur: string) {
    setModele(valeur);
    if (valeur === "Accompagnement Club" && club) setSociete(club.id);
    else if (societe === club?.id) setSociete(societeParDefaut ?? "");
  }
  return (
    <form onSubmit={envoyer} className="grid gap-4 sm:grid-cols-2">
      <fieldset className="sm:col-span-2">
        <legend className="mb-2 text-sm font-medium">Modèle</legend>
        <div className="grid gap-2 sm:grid-cols-3">
          {MODELES_OPERATION.map((m) => (
            <label
              key={m.valeur}
              className={cn(
                "flex min-h-11 cursor-pointer flex-col gap-0.5 rounded-lg border p-3 text-sm has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring",
                modele === m.valeur ? "border-primary bg-primary/5" : "hover:bg-accent",
              )}
            >
              <span className="flex items-center gap-2 font-medium">
                <input type="radio" name="modele" value={m.valeur} checked={modele === m.valeur} onChange={() => choisirModele(m.valeur)} className="size-4" />
                {m.libelle}
              </span>
              <span className="text-xs text-muted-foreground">{m.description}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <Champ libelle="Ville" htmlFor="op-ville" aide="Choisissez dans la liste ou tapez une nouvelle ville.">
        <Input id="op-ville" name="ville" list="op-villes" required autoComplete="off" maxLength={80} className={CLASSE_CHAMP} />
        <datalist id="op-villes">
          {villes.map((v) => (
            <option key={v.nom} value={v.nom}>
              {v.secteur ?? ""}
            </option>
          ))}
        </datalist>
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
      <Champ libelle="Société" htmlFor="op-societe" aide="Celle qui achète et revend le bien.">
        <SelectNatif id="op-societe" name="societe_id" value={societe} onChange={(e) => setSociete(e.target.value)}>
          {societes.length === 0 && <option value="">Aucune société</option>}
          {societes.map((s) => (
            <option key={s.id} value={s.id}>
              {s.nom}
            </option>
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
