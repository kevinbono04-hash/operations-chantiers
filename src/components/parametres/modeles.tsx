"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { modifierModele } from "@/app/actions/parametres";
import { Pastille } from "@/components/commun/pastille";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

/** Mots entre accolades remplacés automatiquement : {prenom}, {adresse}… */
export function variablesModele(texte: string): string[] {
  return [...new Set([...texte.matchAll(/\{(\w+)\}/g)].map((m) => m[1] ?? ""))].filter(Boolean);
}

export function ModeleEditable({ id, nom, canal, texte }: { id: string; nom: string; canal: string; texte: string }) {
  const router = useRouter();
  const [valeur, setValeur] = useState(texte);
  const [enCours, demarrer] = useTransition();
  const modifie = valeur !== texte;
  const variables = variablesModele(valeur);
  const idChamp = `modele-${id}`;

  return (
    <div className="grid gap-2 py-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label htmlFor={idChamp} className="font-medium">
          {nom}
        </label>
        <Pastille ton="discret">{canal}</Pastille>
      </div>
      <Textarea id={idChamp} value={valeur} onChange={(e) => setValeur(e.target.value)} maxLength={8000} className="min-h-28 text-sm" />
      {variables.length > 0 && (
        <p className="text-xs text-muted-foreground">
          Remplacés automatiquement : {variables.map((v) => `{${v}}`).join(", ")}
        </p>
      )}
      {modifie && (
        <div className="flex gap-2">
          <Button
            className="h-10"
            disabled={enCours}
            onClick={() =>
              demarrer(async () => {
                const r = await modifierModele(id, valeur);
                if (r.ok) {
                  toast.success(r.message);
                  router.refresh();
                } else toast.error(r.message);
              })
            }
          >
            {enCours ? "Enregistrement…" : "Enregistrer le modèle"}
          </Button>
          <Button variant="ghost" className="h-10" onClick={() => setValeur(texte)}>
            Annuler
          </Button>
        </div>
      )}
    </div>
  );
}
