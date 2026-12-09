"use client";

import { useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { modifierParametre } from "@/app/actions/parametres";
import { Input } from "@/components/ui/input";

export function RegleEditable({
  cle,
  valeur,
  unite,
  description,
}: {
  cle: string;
  valeur: number | null;
  unite: string | null;
  description: string;
}) {
  const initiale = valeur === null ? "" : String(valeur).replace(".", ",");
  const [texte, setTexte] = useState(initiale);
  const [enregistre, setEnregistre] = useState(initiale);
  const [enCours, demarrer] = useTransition();

  // Valeur en cours d'envoi : Entrée puis perte du focus ne doivent pas enregistrer deux fois.
  const enVol = useRef<string | null>(null);

  function enregistrer() {
    const valeurTexte = texte.trim();
    if (valeurTexte === enregistre.trim() || valeurTexte === enVol.current) return;
    enVol.current = valeurTexte;
    demarrer(async () => {
      const r = await modifierParametre(cle, texte);
      enVol.current = null;
      if (r.ok) {
        setEnregistre(texte);
        toast.success(r.message);
      } else {
        toast.error(r.message);
        setTexte(enregistre);
      }
    });
  }

  return (
    <div className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:gap-6">
      <div className="min-w-0 flex-1">
        <label htmlFor={`regle-${cle}`} className="block text-sm">
          {description}
        </label>
        <code className="text-[11px] text-muted-foreground">{cle}</code>
      </div>
      <div className="flex items-center gap-2 sm:w-44">
        <Input
          id={`regle-${cle}`}
          inputMode="decimal"
          value={texte}
          placeholder="À définir"
          readOnly={enCours}
          aria-busy={enCours}
          onChange={(e) => setTexte(e.target.value)}
          onBlur={enregistrer}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              enregistrer();
            }
          }}
          className="chiffres h-10 text-right"
        />
        <span className="w-16 shrink-0 text-xs text-muted-foreground">{unite}</span>
      </div>
    </div>
  );
}
