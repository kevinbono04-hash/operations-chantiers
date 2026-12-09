"use client";

import { startTransition, useActionState, useRef } from "react";

/**
 * Comme useActionState, mais le formulaire garde sa saisie après l'envoi : en cas
 * d'erreur (doublon, champ refusé…), l'utilisateur corrige sans tout retaper.
 * `viderSiOk` vide le formulaire quand l'action réussit (ajout d'une ligne, invitation…).
 */
export function useActionFormulaire<E>(
  action: (etat: E | undefined, donnees: FormData) => Promise<E>,
  { viderSiOk = false }: { viderSiOk?: boolean } = {},
) {
  const formulaire = useRef<HTMLFormElement | null>(null);
  const [etat, executer, enCours] = useActionState<E | undefined, FormData>(async (precedent, donnees) => {
    const resultat = await action(precedent, donnees);
    if (viderSiOk && (resultat as { ok?: boolean } | undefined)?.ok) formulaire.current?.reset();
    return resultat;
  }, undefined);
  const envoyer = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    formulaire.current = e.currentTarget;
    const donnees = new FormData(e.currentTarget);
    startTransition(() => executer(donnees));
  };
  return [etat, envoyer, enCours] as const;
}
