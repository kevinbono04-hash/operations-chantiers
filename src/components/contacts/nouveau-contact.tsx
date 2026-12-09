"use client";

import { UserRoundSearch } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { creerContact } from "@/app/actions/contacts";
import { Champ, CLASSE_CHAMP, SelectNatif } from "@/components/commun/champs";
import { useActionFormulaire } from "@/components/commun/use-action-formulaire";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { LIBELLES_TYPES_CONTACT, TYPES_CONTACT, type TypeContact } from "@/lib/contacts";

export function FormulaireNouveauContact({ typeInitial }: { typeInitial: TypeContact | "" }) {
  const [etat, envoyer, enCours] = useActionFormulaire(creerContact);
  const [type, setType] = useState<TypeContact | "">(typeInitial);
  const estSociete = type === "agence" || type === "notaire" || type === "banque" || type === "fournisseur";

  return (
    <form onSubmit={envoyer} className="grid gap-4">
      <Champ libelle="Type de contact" htmlFor="n-type">
        <SelectNatif id="n-type" name="type" required value={type} onChange={(e) => setType(e.target.value as TypeContact | "")}>
          <option value="" disabled>
            Choisir…
          </option>
          {TYPES_CONTACT.map((t) => (
            <option key={t} value={t}>
              {LIBELLES_TYPES_CONTACT[t]}
            </option>
          ))}
        </SelectNatif>
      </Champ>
      <Champ libelle={estSociete ? "Société (nom de l'agence, de l'étude…)" : "Société (facultatif)"} htmlFor="n-societe">
        <Input id="n-societe" name="societe" maxLength={120} required={type === "agence"} className={CLASSE_CHAMP} />
      </Champ>
      <div className="grid gap-4 sm:grid-cols-2">
        <Champ libelle="Prénom" htmlFor="n-prenom">
          <Input id="n-prenom" name="prenom" maxLength={80} autoComplete="off" className={CLASSE_CHAMP} />
        </Champ>
        <Champ libelle="Nom" htmlFor="n-nom">
          <Input id="n-nom" name="nom" maxLength={120} required autoComplete="off" className={CLASSE_CHAMP} />
        </Champ>
        <Champ libelle="Téléphone" htmlFor="n-tel">
          <Input id="n-tel" name="telephone" type="tel" maxLength={40} autoComplete="off" className={`${CLASSE_CHAMP} chiffres`} />
        </Champ>
        <Champ libelle="Email" htmlFor="n-email">
          <Input id="n-email" name="email" type="email" maxLength={160} autoComplete="off" className={CLASSE_CHAMP} />
        </Champ>
        <Champ libelle="Ville" htmlFor="n-ville">
          <Input id="n-ville" name="ville" maxLength={80} className={CLASSE_CHAMP} />
        </Champ>
        {type === "agence" && (
          <Champ libelle="Réseau (facultatif)" htmlFor="n-reseau" aide="Ex. : indépendant, Century 21, Orpi…">
            <Input id="n-reseau" name="reseau" maxLength={80} className={CLASSE_CHAMP} />
          </Champ>
        )}
      </div>
      <Champ libelle="Notes (facultatif)" htmlFor="n-notes">
        <Textarea id="n-notes" name="notes" maxLength={4000} className="min-h-20" />
      </Champ>

      {etat && !etat.ok && (
        <div role="alert" className="grid gap-2 rounded-lg border border-warning/40 bg-warning/10 p-3 text-sm">
          <p>{etat.message}</p>
          {etat.doublon && (
            <>
              <Button asChild variant="outline" className="h-10 justify-self-start gap-2">
                <Link href={`/contacts/${etat.doublon.id}`}>
                  <UserRoundSearch className="size-4" aria-hidden="true" />
                  Ouvrir la fiche de {etat.doublon.nom}
                </Link>
              </Button>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" name="forcer" value="1" className="size-4 accent-primary" />
                C&apos;est une autre personne : créer quand même
              </label>
            </>
          )}
        </div>
      )}

      <Button type="submit" disabled={enCours} className="h-12 text-base lg:h-10 lg:justify-self-start lg:text-sm">
        {enCours ? "Création…" : "Créer le contact"}
      </Button>
    </form>
  );
}
