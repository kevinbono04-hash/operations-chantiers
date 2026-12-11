"use client";

import { FileText, Plus, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { toast } from "sonner";
import {
  ajouterApportSpv,
  changerStatutEtape,
  enregistrerAccompagnement,
  enregistrerReglesSpv,
  retirerApportSpv,
} from "@/app/actions/modeles";
import { Champ, CLASSE_CHAMP, SelectNatif } from "@/components/commun/champs";
import { useActionFormulaire } from "@/components/commun/use-action-formulaire";
import { ChampMontant, Retour } from "@/components/finances/argent";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { FORMULES_CLUB } from "@/lib/calculs/spv";
import type { DonneesCompteRenduSpv } from "@/lib/pdf/compte-rendu-spv";

type Option = { id: string; nom: string };
type RetourAction = { ok: boolean; message: string };

function useFormulaire(action: (e: RetourAction | undefined, fd: FormData) => Promise<RetourAction>, viderSiOk = false) {
  const router = useRouter();
  return useActionFormulaire(
    async (precedent: RetourAction | undefined, donnees: FormData) => {
      const r = await action(precedent, donnees);
      if (r.ok) {
        toast.success(r.message);
        router.refresh();
      }
      return r;
    },
    { viderSiOk },
  );
}

// -----------------------------------------------------------------------------
// SPV investisseurs
// -----------------------------------------------------------------------------

export function FormulaireReglesSpv({ operationId, prioritaire, surplus }: { operationId: string; prioritaire: number | null; surplus: number | null }) {
  const [etat, envoyer, enCours] = useFormulaire(enregistrerReglesSpv);
  const id = useId();
  return (
    <form onSubmit={envoyer} className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
      <input type="hidden" name="operation_id" value={operationId} />
      <Champ libelle="Rendement prioritaire annuel" htmlFor={`${id}-prio`}>
        <ChampMontant id={`${id}-prio`} name="spv_rendement_prioritaire_pct" unite="%" defaultValue={prioritaire} required />
      </Champ>
      <Champ libelle="Part du surplus aux investisseurs" htmlFor={`${id}-surplus`}>
        <ChampMontant id={`${id}-surplus`} name="spv_part_surplus_investisseurs_pct" unite="%" defaultValue={surplus} required />
      </Champ>
      <Button type="submit" variant="outline" className="h-11 lg:h-10" disabled={enCours}>
        Enregistrer les règles
      </Button>
      {etat && !etat.ok && <Retour etat={etat} className="sm:col-span-3" />}
    </form>
  );
}

export function FormulaireApportSpv({ operationId, investisseurs, operateur }: { operationId: string; investisseurs: Option[]; operateur: string }) {
  const [etat, envoyer, enCours] = useFormulaire(ajouterApportSpv, true);
  const id = useId();
  return (
    <form onSubmit={envoyer} className="grid gap-3 sm:grid-cols-[2fr_1fr_1fr_auto] sm:items-end">
      <input type="hidden" name="operation_id" value={operationId} />
      <Champ libelle="Qui apporte" htmlFor={`${id}-qui`}>
        <SelectNatif id={`${id}-qui`} name="contact_id" defaultValue="">
          <option value="">{operateur} (l&apos;opérateur)</option>
          {investisseurs.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nom}
            </option>
          ))}
        </SelectNatif>
      </Champ>
      <Champ libelle="Montant apporté" htmlFor={`${id}-mt`}>
        <ChampMontant id={`${id}-mt`} name="montant" required />
      </Champ>
      <Champ libelle="Versé le" htmlFor={`${id}-le`}>
        <Input id={`${id}-le`} name="verse_le" type="date" className={CLASSE_CHAMP} />
      </Champ>
      <Button type="submit" className="h-11 gap-1.5 lg:h-10" disabled={enCours}>
        <Plus className="size-4" aria-hidden="true" /> Ajouter l&apos;apport
      </Button>
      {etat && !etat.ok && <Retour etat={etat} className="sm:col-span-4" />}
    </form>
  );
}

export function BoutonRetirerApport({ id, nom }: { id: string; nom: string }) {
  const router = useRouter();
  const [enCours, demarrer] = useTransition();
  return (
    <Button
      variant="ghost"
      size="icon"
      className="size-11 lg:size-8"
      aria-label={`Retirer l'apport de ${nom}`}
      disabled={enCours}
      onClick={() =>
        demarrer(async () => {
          const r = await retirerApportSpv(id);
          if (r.ok) toast.success(r.message);
          else toast.error(r.message);
          router.refresh();
        })
      }
    >
      <X className="size-4" aria-hidden="true" />
    </Button>
  );
}

export function BoutonCompteRenduSpv({ donnees }: { donnees: DonneesCompteRenduSpv }) {
  const [enCours, setEnCours] = useState(false);
  async function telecharger() {
    setEnCours(true);
    try {
      const { blobCompteRenduSpv } = await import("@/lib/pdf/compte-rendu-spv");
      const url = URL.createObjectURL(await blobCompteRenduSpv(donnees));
      const lien = document.createElement("a");
      lien.href = url;
      lien.download = `Compte rendu investisseurs ${donnees.reference}.pdf`;
      document.body.append(lien);
      lien.click();
      lien.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch {
      toast.error("Le compte rendu n'a pas pu être généré. Réessayez.");
    } finally {
      setEnCours(false);
    }
  }
  return (
    <Button variant="outline" className="h-11 gap-2 lg:h-10" onClick={telecharger} disabled={enCours} aria-busy={enCours}>
      <FileText className="size-4" aria-hidden="true" />
      {enCours ? "Préparation…" : "Compte rendu investisseurs (PDF)"}
    </Button>
  );
}

// -----------------------------------------------------------------------------
// Accompagnement Club
// -----------------------------------------------------------------------------

export function FormulaireAccompagnement({
  operationId,
  membres,
  accompagnement,
}: {
  operationId: string;
  membres: Option[];
  accompagnement: { membre_id: string | null; formule: string; honoraires: number | null; pourcentage: number | null; notes: string | null } | null;
}) {
  const [etat, envoyer, enCours] = useFormulaire(enregistrerAccompagnement);
  const [formule, setFormule] = useState(accompagnement?.formule ?? "Honoraires fixes");
  const id = useId();
  return (
    <form onSubmit={envoyer} className="grid gap-3 sm:grid-cols-3 sm:items-end">
      <input type="hidden" name="operation_id" value={operationId} />
      <Champ libelle="Membre accompagné" htmlFor={`${id}-membre`}>
        <SelectNatif id={`${id}-membre`} name="membre_id" defaultValue={accompagnement?.membre_id ?? ""}>
          <option value="">À choisir</option>
          {membres.map((m) => (
            <option key={m.id} value={m.id}>
              {m.nom}
            </option>
          ))}
        </SelectNatif>
      </Champ>
      <Champ libelle="Formule" htmlFor={`${id}-formule`}>
        <SelectNatif id={`${id}-formule`} name="formule" value={formule} onChange={(e) => setFormule(e.target.value)}>
          {FORMULES_CLUB.map((f) => (
            <option key={f}>{f}</option>
          ))}
        </SelectNatif>
      </Champ>
      {formule === "Honoraires fixes" ? (
        <Champ libelle="Honoraires HT" htmlFor={`${id}-hon`}>
          <ChampMontant id={`${id}-hon`} name="honoraires" defaultValue={accompagnement?.honoraires} />
        </Champ>
      ) : (
        <Champ libelle={formule === "Participation au capital" ? "Participation" : "Pourcentage de la marge"} htmlFor={`${id}-pct`}>
          <ChampMontant id={`${id}-pct`} name="pourcentage" unite="%" defaultValue={accompagnement?.pourcentage} />
        </Champ>
      )}
      <Champ libelle="Notes" htmlFor={`${id}-notes`} className="sm:col-span-3">
        <Textarea id={`${id}-notes`} name="notes" rows={2} maxLength={2000} defaultValue={accompagnement?.notes ?? ""} />
      </Champ>
      <div className="flex flex-wrap items-center gap-3 sm:col-span-3">
        <Button type="submit" variant="outline" className="h-11 lg:h-10" disabled={enCours}>
          Enregistrer l&apos;accompagnement
        </Button>
        {etat && !etat.ok && <Retour etat={etat} />}
      </div>
    </form>
  );
}

export function StatutEtape({ id, nom, statut, modifiable }: { id: string; nom: string; statut: string; modifiable: boolean }) {
  const router = useRouter();
  const [enCours, demarrer] = useTransition();
  return (
    <SelectNatif
      aria-label={`Étape « ${nom} »`}
      value={statut}
      disabled={!modifiable || enCours}
      className="h-11 w-32 lg:h-9"
      onChange={(e) => {
        const valeur = e.target.value;
        demarrer(async () => {
          const r = await changerStatutEtape(id, valeur);
          if (r.ok) toast.success(r.message);
          else toast.error(r.message);
          router.refresh();
        });
      }}
    >
      {["À faire", "En cours", "Faite"].map((s) => (
        <option key={s}>{s}</option>
      ))}
    </SelectNatif>
  );
}
