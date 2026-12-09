"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { modifierAgence, modifierContact } from "@/app/actions/contacts";
import { Champ, CLASSE_CHAMP, SelectNatif } from "@/components/commun/champs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { LIBELLES_TYPES_CONTACT, STATUTS_AGENCE, TYPES_CONTACT, type StatutAgence, type TypeContact } from "@/lib/contacts";
import { date } from "@/lib/format";

type Coordonnees = {
  type: TypeContact;
  societe: string | null;
  prenom: string | null;
  nom: string;
  telephone: string | null;
  email: string | null;
  ville: string | null;
  notes: string | null;
};

/** Différence entre l'état initial et l'état saisi (on n'envoie que ce qui change). */
function difference<T extends Record<string, unknown>>(avant: T, apres: T): Partial<T> {
  const d: Partial<T> = {};
  for (const k of Object.keys(apres) as (keyof T)[]) if (apres[k] !== avant[k]) d[k] = apres[k];
  return d;
}

function useEnregistrer() {
  const router = useRouter();
  const [enCours, demarrer] = useTransition();
  const executer = (action: () => Promise<{ ok: boolean; message: string }>) =>
    demarrer(async () => {
      const r = await action();
      if (r.ok) {
        toast.success(r.message);
        router.refresh();
      } else toast.error(r.message);
    });
  return { enCours, executer };
}

const vide = (v: string) => (v.trim() === "" ? null : v);

export function FormulaireCoordonnees({ id, initial, modifiable }: { id: string; initial: Coordonnees; modifiable: boolean }) {
  const [v, setV] = useState(initial);
  const { enCours, executer } = useEnregistrer();
  const modifs = difference(initial, v);
  const aEnregistrer = Object.keys(modifs).length > 0;
  const maj = <K extends keyof Coordonnees>(k: K, x: Coordonnees[K]) => setV((p) => ({ ...p, [k]: x }));
  const texte = (k: Exclude<keyof Coordonnees, "type">) => ({
    value: v[k] ?? "",
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      maj(k, (k === "nom" ? e.target.value : vide(e.target.value)) as never),
    disabled: !modifiable,
  });

  return (
    <form
      className="grid gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (aEnregistrer) executer(() => modifierContact(id, modifs));
      }}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <Champ libelle="Type" htmlFor="c-type">
          <SelectNatif
            id="c-type"
            value={v.type}
            disabled={!modifiable || initial.type === "agence"}
            onChange={(e) => maj("type", e.target.value as TypeContact)}
          >
            {TYPES_CONTACT.map((t) => (
              <option key={t} value={t}>
                {LIBELLES_TYPES_CONTACT[t]}
              </option>
            ))}
          </SelectNatif>
        </Champ>
        <Champ libelle="Société" htmlFor="c-societe">
          <Input id="c-societe" maxLength={120} className={CLASSE_CHAMP} {...texte("societe")} />
        </Champ>
        <Champ libelle="Prénom" htmlFor="c-prenom">
          <Input id="c-prenom" maxLength={80} autoComplete="off" className={CLASSE_CHAMP} {...texte("prenom")} />
        </Champ>
        <Champ libelle="Nom" htmlFor="c-nom">
          <Input id="c-nom" maxLength={120} required autoComplete="off" className={CLASSE_CHAMP} {...texte("nom")} />
        </Champ>
        <Champ libelle="Téléphone" htmlFor="c-tel">
          <Input id="c-tel" type="tel" maxLength={40} autoComplete="off" className={`${CLASSE_CHAMP} chiffres`} {...texte("telephone")} />
        </Champ>
        <Champ libelle="Email" htmlFor="c-email">
          <Input id="c-email" type="email" maxLength={160} autoComplete="off" className={CLASSE_CHAMP} {...texte("email")} />
        </Champ>
        <Champ libelle="Ville" htmlFor="c-ville">
          <Input id="c-ville" maxLength={80} className={CLASSE_CHAMP} {...texte("ville")} />
        </Champ>
      </div>
      <Champ libelle="Notes" htmlFor="c-notes">
        <Textarea id="c-notes" maxLength={4000} className="min-h-20" {...texte("notes")} />
      </Champ>
      {modifiable && (
        <div className="flex gap-2">
          <Button type="submit" disabled={!aEnregistrer || enCours} className="h-11 lg:h-10">
            {enCours ? "Enregistrement…" : aEnregistrer ? "Enregistrer" : "Enregistré"}
          </Button>
          {aEnregistrer && (
            <Button type="button" variant="ghost" className="h-11 lg:h-10" onClick={() => setV(initial)}>
              Annuler
            </Button>
          )}
        </div>
      )}
    </form>
  );
}

type Agence = {
  statut: StatutAgence;
  reseau: string | null;
  origine: string | null;
  resultat: string | null;
  nb_biens_transmis: number;
  prochaine_action: string | null;
  prochaine_date: string | null;
};

export function FicheAgence({
  id,
  initial,
  datePremierAppel,
  dernierContact,
  modifiable,
}: {
  id: string;
  initial: Agence;
  datePremierAppel: string | null;
  dernierContact: string | null;
  modifiable: boolean;
}) {
  const [v, setV] = useState(initial);
  const { enCours, executer } = useEnregistrer();
  const modifs = difference(initial, v);
  const aEnregistrer = Object.keys(modifs).length > 0;
  const maj = <K extends keyof Agence>(k: K, x: Agence[K]) => setV((p) => ({ ...p, [k]: x }));

  return (
    <form
      className="grid gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (aEnregistrer) executer(() => modifierAgence(id, modifs));
      }}
    >
      <dl className="chiffres grid grid-cols-2 gap-2 rounded-lg bg-muted/50 p-3 text-sm">
        <div>
          <dt className="text-xs text-muted-foreground">Premier appel</dt>
          <dd>{date(datePremierAppel)}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Dernier contact</dt>
          <dd>{date(dernierContact)}</dd>
        </div>
      </dl>
      <div className="grid gap-3 sm:grid-cols-2">
        <Champ libelle="Statut" htmlFor="a-statut">
          <SelectNatif
            id="a-statut"
            value={v.statut}
            disabled={!modifiable}
            onChange={(e) => maj("statut", e.target.value as StatutAgence)}
          >
            {STATUTS_AGENCE.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </SelectNatif>
        </Champ>
        <Champ libelle="Biens transmis" htmlFor="a-biens">
          <Input
            id="a-biens"
            type="number"
            inputMode="numeric"
            min={0}
            value={v.nb_biens_transmis}
            disabled={!modifiable}
            onChange={(e) => maj("nb_biens_transmis", Math.max(0, Math.trunc(Number(e.target.value) || 0)))}
            className={`${CLASSE_CHAMP} chiffres`}
          />
        </Champ>
        <Champ libelle="Réseau" htmlFor="a-reseau">
          <Input
            id="a-reseau"
            maxLength={80}
            value={v.reseau ?? ""}
            disabled={!modifiable}
            onChange={(e) => maj("reseau", vide(e.target.value))}
            className={CLASSE_CHAMP}
          />
        </Champ>
        <Champ libelle="Origine" htmlFor="a-origine">
          <Input
            id="a-origine"
            maxLength={120}
            value={v.origine ?? ""}
            disabled={!modifiable}
            onChange={(e) => maj("origine", vide(e.target.value))}
            className={CLASSE_CHAMP}
          />
        </Champ>
        <Champ libelle="Prochaine action" htmlFor="a-action">
          <Input
            id="a-action"
            maxLength={200}
            value={v.prochaine_action ?? ""}
            disabled={!modifiable}
            onChange={(e) => maj("prochaine_action", vide(e.target.value))}
            className={CLASSE_CHAMP}
          />
        </Champ>
        <Champ libelle="Date de la prochaine action" htmlFor="a-date">
          <Input
            id="a-date"
            type="date"
            value={v.prochaine_date ?? ""}
            disabled={!modifiable}
            onChange={(e) => maj("prochaine_date", vide(e.target.value))}
            className={CLASSE_CHAMP}
          />
        </Champ>
      </div>
      <Champ libelle="Résultat" htmlFor="a-resultat">
        <Input
          id="a-resultat"
          maxLength={300}
          value={v.resultat ?? ""}
          disabled={!modifiable}
          onChange={(e) => maj("resultat", vide(e.target.value))}
          className={CLASSE_CHAMP}
        />
      </Champ>
      {modifiable && (
        <Button type="submit" disabled={!aEnregistrer || enCours} className="h-11 justify-self-start lg:h-10">
          {enCours ? "Enregistrement…" : aEnregistrer ? "Enregistrer l'agence" : "Agence enregistrée"}
        </Button>
      )}
    </form>
  );
}
