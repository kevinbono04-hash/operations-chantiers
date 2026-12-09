"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { type ChampsOperation, enregistrerDecision, modifierOperation } from "@/app/actions/operations";
import { Champ, CLASSE_CHAMP, SelectNatif } from "@/components/commun/champs";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { POTENTIELS, SOURCES_OPERATION, TYPES_OPERATION } from "@/lib/operations";

export type InfosOperation = {
  titre: string | null;
  adresse: string | null;
  ville: string | null;
  type: string | null;
  source: string | null;
  contact_source_id: string | null;
  lien_annonce: string | null;
  potentiel: string | null;
  responsable_id: string | null;
  prochaine_action: string | null;
  echeance: string | null;
  documents_complets: boolean;
  notes: string | null;
  date_offre: string | null;
  date_compromis: string | null;
  date_fin_conditions: string | null;
  date_acte_achat: string | null;
  date_mise_en_vente: string | null;
  date_vente: string | null;
};

const DATES: { cle: keyof InfosOperation; libelle: string }[] = [
  { cle: "date_offre", libelle: "Offre" },
  { cle: "date_compromis", libelle: "Compromis" },
  { cle: "date_fin_conditions", libelle: "Fin des conditions suspensives" },
  { cle: "date_acte_achat", libelle: "Acte d'achat" },
  { cle: "date_mise_en_vente", libelle: "Mise en vente" },
  { cle: "date_vente", libelle: "Vente" },
];

export function FormulaireInfos({
  operationId,
  initial,
  villes,
  profils,
  contacts,
  modifiable,
}: {
  operationId: string;
  initial: InfosOperation;
  villes: string[];
  profils: { id: string; nom: string }[];
  contacts: { id: string; libelle: string }[];
  modifiable: boolean;
}) {
  const router = useRouter();
  const [v, setV] = useState(initial);
  const [base, setBase] = useState(initial);
  const [enCours, demarrer] = useTransition();
  const maj = (cle: keyof InfosOperation, valeur: string | boolean) =>
    setV((p) => ({ ...p, [cle]: typeof valeur === "string" && valeur.trim() === "" ? null : valeur }));
  const modifs = Object.fromEntries(
    (Object.keys(v) as (keyof InfosOperation)[]).filter((k) => v[k] !== base[k]).map((k) => [k, v[k]]),
  ) as ChampsOperation;
  const aEnregistrer = Object.keys(modifs).length > 0;

  const texte = (cle: keyof InfosOperation, libelle: string, props: React.ComponentProps<typeof Input> = {}) => (
    <Champ libelle={libelle} htmlFor={`info-${cle}`}>
      <Input id={`info-${cle}`} value={(v[cle] as string | null) ?? ""} onChange={(e) => maj(cle, e.target.value)} className={CLASSE_CHAMP} {...props} />
    </Champ>
  );

  return (
    <Card className="gap-4 p-4 sm:p-5">
      <h2 className="text-sm font-semibold">Informations et dates clés</h2>
      <fieldset disabled={!modifiable} className="grid gap-4 sm:grid-cols-2">
        {texte("titre", "Nom du bien", { maxLength: 140 })}
        {texte("adresse", "Adresse", { maxLength: 200, autoComplete: "off" })}
        <Champ libelle="Ville" htmlFor="info-ville">
          <SelectNatif id="info-ville" value={v.ville ?? ""} onChange={(e) => maj("ville", e.target.value)}>
            <option value="">—</option>
            {villes.map((n) => (
              <option key={n}>{n}</option>
            ))}
          </SelectNatif>
        </Champ>
        <Champ libelle="Type" htmlFor="info-type">
          <SelectNatif id="info-type" value={v.type ?? ""} onChange={(e) => maj("type", e.target.value)}>
            <option value="">—</option>
            {TYPES_OPERATION.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </SelectNatif>
        </Champ>
        <Champ libelle="Source" htmlFor="info-source">
          <SelectNatif id="info-source" value={v.source ?? ""} onChange={(e) => maj("source", e.target.value)}>
            <option value="">—</option>
            {SOURCES_OPERATION.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </SelectNatif>
        </Champ>
        <Champ libelle="Contact source (agence, apporteur, vendeur)" htmlFor="info-contact">
          <SelectNatif id="info-contact" value={v.contact_source_id ?? ""} onChange={(e) => maj("contact_source_id", e.target.value)}>
            <option value="">—</option>
            {contacts.map((c) => (
              <option key={c.id} value={c.id}>
                {c.libelle}
              </option>
            ))}
          </SelectNatif>
        </Champ>
        {texte("lien_annonce", "Lien de l'annonce", { type: "url", inputMode: "url", placeholder: "https://…" })}
        <Champ libelle="Potentiel" htmlFor="info-potentiel">
          <SelectNatif id="info-potentiel" value={v.potentiel ?? ""} onChange={(e) => maj("potentiel", e.target.value)}>
            <option value="">—</option>
            {POTENTIELS.map((p) => (
              <option key={p}>{p}</option>
            ))}
          </SelectNatif>
        </Champ>
        <Champ libelle="Responsable" htmlFor="info-responsable">
          <SelectNatif id="info-responsable" value={v.responsable_id ?? ""} onChange={(e) => maj("responsable_id", e.target.value)}>
            <option value="">—</option>
            {profils.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nom}
              </option>
            ))}
          </SelectNatif>
        </Champ>
        {texte("prochaine_action", "Prochaine action", { maxLength: 200 })}
        {texte("echeance", "Échéance de la prochaine action", { type: "date" })}
        <label className="flex items-center gap-2 text-sm sm:col-span-2">
          <input type="checkbox" checked={v.documents_complets} onChange={(e) => maj("documents_complets", e.target.checked)} className="size-4 accent-primary" />
          Documents complets
        </label>

        <div className="sm:col-span-2">
          <h3 className="mb-3 text-sm font-medium">Dates clés</h3>
          <div className="grid gap-3 sm:grid-cols-3">
            {DATES.map((d) => (
              <div key={d.cle}>{texte(d.cle, d.libelle, { type: "date" })}</div>
            ))}
          </div>
          <p className="mt-2 text-xs text-muted-foreground">Une date se remplit seule au passage du statut correspondant. Une alerte prévient avant les dates à venir (Paramètres).</p>
        </div>

        <Champ libelle="Notes" htmlFor="info-notes" className="sm:col-span-2">
          <Textarea id="info-notes" value={v.notes ?? ""} onChange={(e) => maj("notes", e.target.value)} className="min-h-24" />
        </Champ>
      </fieldset>
      {modifiable && (
        <Button
          className="h-11 w-full sm:w-auto sm:justify-self-start lg:h-10"
          disabled={!aEnregistrer || enCours}
          onClick={() =>
            demarrer(async () => {
              const r = await modifierOperation(operationId, modifs);
              if (r.ok) {
                setBase(v);
                toast.success(r.message);
                router.refresh();
              } else toast.error(r.message);
            })
          }
        >
          {aEnregistrer ? "Enregistrer les informations" : "Informations enregistrées"}
        </Button>
      )}
    </Card>
  );
}

/** Décision d'achat : écrite par la direction seulement (D-017). */
export function Decision({ operationId, decision, estDirection }: { operationId: string; decision: string | null; estDirection: boolean }) {
  const router = useRouter();
  const [texte, setTexte] = useState(decision ?? "");
  const [enCours, demarrer] = useTransition();
  if (!estDirection)
    return (
      <Card className="gap-1 p-4 sm:p-5">
        <h2 className="text-sm font-semibold">Décision d&apos;achat</h2>
        <p className="text-sm text-muted-foreground">{decision ?? "Pas encore de décision. Elle revient à la direction."}</p>
      </Card>
    );
  return (
    <Card className="gap-3 p-4 sm:p-5">
      <label htmlFor="decision" className="text-sm font-semibold">
        Décision d&apos;achat (direction)
      </label>
      <Textarea id="decision" value={texte} onChange={(e) => setTexte(e.target.value)} placeholder="Ex. : Go à 340 000 € maximum, sous réserve du devis toiture" className="min-h-20" />
      <Button
        variant="secondary"
        className="h-10 justify-self-start"
        disabled={enCours || texte === (decision ?? "")}
        onClick={() =>
          demarrer(async () => {
            const r = await enregistrerDecision(operationId, texte);
            if (r.ok) toast.success(r.message);
            else toast.error(r.message);
            router.refresh();
          })
        }
      >
        Enregistrer la décision
      </Button>
    </Card>
  );
}
