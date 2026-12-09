"use client";

import { Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { ajouterLot, archiverLot, modifierLot } from "@/app/actions/operations";
import { ChampNombre, CLASSE_CHAMP, SelectNatif } from "@/components/commun/champs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export type LotEdition = {
  id: string;
  nom: string;
  surface_m2: number | null;
  prix_vente_fai: number | null;
  frais_vente: number | null;
  statut: string;
};

const STATUTS_LOT = ["À vendre", "En vente", "Sous compromis", "Vendu"] as const;
type StatutLot = (typeof STATUTS_LOT)[number];

/** Lots d'une division (D-013) : chaque modification est enregistrée aussitôt. */
export function EditeurLots({ operationId, lots, modifiable }: { operationId: string; lots: LotEdition[]; modifiable: boolean }) {
  const router = useRouter();
  const [, demarrer] = useTransition();
  const [nouveau, setNouveau] = useState("");
  const [brouillons, setBrouillons] = useState<Record<string, Partial<LotEdition>>>({});

  const executer = (action: () => Promise<{ ok: boolean; message: string }>, silencieux = true) =>
    demarrer(async () => {
      const r = await action();
      if (!r.ok) toast.error(r.message);
      else if (!silencieux) toast.success(r.message);
      router.refresh();
    });

  const valeur = <K extends keyof LotEdition>(lot: LotEdition, cle: K): LotEdition[K] =>
    (brouillons[lot.id]?.[cle] as LotEdition[K] | undefined) ?? lot[cle];
  const changer = (id: string, champs: Partial<LotEdition>) => setBrouillons((b) => ({ ...b, [id]: { ...b[id], ...champs } }));
  const enregistrer = (lot: LotEdition, cle: "surface_m2" | "prix_vente_fai" | "frais_vente" | "nom") => {
    const v = brouillons[lot.id]?.[cle];
    if (v === undefined || v === lot[cle]) return;
    executer(() => modifierLot(lot.id, { [cle]: v }));
  };

  return (
    <div className="grid gap-3">
      {lots.length === 0 && <p className="text-sm text-muted-foreground">Aucun lot pour l&apos;instant. Ajoutez le premier ci-dessous.</p>}
      {lots.map((lot) => (
        <div key={lot.id} className="grid gap-3 rounded-lg border p-3 sm:grid-cols-[minmax(0,1.4fr)_repeat(3,minmax(0,1fr))_auto] sm:items-end">
          <div className="flex min-w-0 flex-col gap-1.5">
            <label className="text-sm font-medium" htmlFor={`lot-nom-${lot.id}`}>
              Lot
            </label>
            <Input
              id={`lot-nom-${lot.id}`}
              value={valeur(lot, "nom")}
              disabled={!modifiable}
              onChange={(e) => changer(lot.id, { nom: e.target.value })}
              onBlur={() => enregistrer(lot, "nom")}
              className={CLASSE_CHAMP}
            />
          </div>
          <ChampNombre
            libelle="Surface"
            unite="m²"
            valeur={valeur(lot, "surface_m2")}
            onValeur={(x) => changer(lot.id, { surface_m2: x })}
            onBlur={() => enregistrer(lot, "surface_m2")}
            disabled={!modifiable}
          />
          <ChampNombre
            libelle="Prix FAI"
            unite="€"
            valeur={valeur(lot, "prix_vente_fai")}
            onValeur={(x) => changer(lot.id, { prix_vente_fai: x })}
            onBlur={() => enregistrer(lot, "prix_vente_fai")}
            disabled={!modifiable}
          />
          <div className="flex min-w-0 flex-col gap-1.5">
            <label className="text-sm font-medium" htmlFor={`lot-statut-${lot.id}`}>
              Statut
            </label>
            <SelectNatif
              id={`lot-statut-${lot.id}`}
              value={lot.statut}
              disabled={!modifiable}
              onChange={(e) => executer(() => modifierLot(lot.id, { statut: e.target.value as StatutLot }))}
            >
              {STATUTS_LOT.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </SelectNatif>
          </div>
          {modifiable && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-11 text-muted-foreground lg:size-10"
              aria-label={`Retirer le lot ${lot.nom}`}
              onClick={() => executer(() => archiverLot(lot.id), false)}
            >
              <Trash2 className="size-4" aria-hidden="true" />
            </Button>
          )}
        </div>
      ))}
      {modifiable && (
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (!nouveau.trim()) return;
            executer(() => ajouterLot(operationId, nouveau), false);
            setNouveau("");
          }}
        >
          <Input
            value={nouveau}
            onChange={(e) => setNouveau(e.target.value)}
            placeholder="Nom du lot, ex. : Lot D – studio"
            aria-label="Nom du nouveau lot"
            className={CLASSE_CHAMP}
          />
          <Button type="submit" variant="secondary" className="h-11 gap-1.5 lg:h-10">
            <Plus className="size-4" aria-hidden="true" />
            Ajouter
          </Button>
        </form>
      )}
    </div>
  );
}
