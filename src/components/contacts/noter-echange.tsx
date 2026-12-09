"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { noterEchange } from "@/app/actions/contacts";
import { Champ, CLASSE_CHAMP, SelectNatif } from "@/components/commun/champs";
import { useActionFormulaire } from "@/components/commun/use-action-formulaire";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { TYPES_ECHANGE, type TypeEchange } from "@/lib/contacts";
import { cn } from "@/lib/utils";

/**
 * Formulaire « Noter un échange ». Pour une agence, propose la prochaine relance
 * (aujourd'hui + le délai du paramètre agence_relance_jours).
 */
export function NoterEchange({
  contacts,
  objet,
  relanceParDefaut,
}: {
  contacts: { id: string; libelle: string; estAgence?: boolean }[];
  objet?: {
    type: "operation" | "lead" | "chantier" | "agence" | "devis";
    id: string;
  };
  relanceParDefaut?: string | null;
}) {
  const router = useRouter();
  const formulaire = useRef<HTMLFormElement>(null);
  const [etat, envoyer, enCours] = useActionFormulaire(noterEchange);
  const [type, setType] = useState<TypeEchange>("Appel");
  const [contactId, setContactId] = useState(contacts[0]?.id ?? "");
  const estAgence = contacts.find((c) => c.id === contactId)?.estAgence ?? false;

  useEffect(() => {
    if (!etat) return;
    if (etat.ok) {
      toast.success(etat.message);
      formulaire.current?.reset();
      router.refresh();
    } else toast.error(etat.message);
  }, [etat, router]);

  if (contacts.length === 0) return <p className="text-sm text-muted-foreground">Reliez d&apos;abord un contact pour noter un échange.</p>;

  return (
    <form ref={formulaire} onSubmit={envoyer} className="grid gap-3">
      {objet && (
        <>
          <input type="hidden" name="objet_type" value={objet.type} />
          <input type="hidden" name="objet_id" value={objet.id} />
        </>
      )}
      <input type="hidden" name="type" value={type} />
      {contacts.length > 1 ? (
        <Champ libelle="Avec" htmlFor="echange-contact">
          <SelectNatif id="echange-contact" name="contact_id" value={contactId} onChange={(e) => setContactId(e.target.value)}>
            {contacts.map((c) => (
              <option key={c.id} value={c.id}>
                {c.libelle}
              </option>
            ))}
          </SelectNatif>
        </Champ>
      ) : (
        <input type="hidden" name="contact_id" value={contactId} />
      )}
      <div role="radiogroup" aria-label="Type d'échange" className="flex flex-wrap gap-1.5">
        {TYPES_ECHANGE.map((t) => (
          <button
            key={t}
            type="button"
            role="radio"
            aria-checked={type === t}
            onClick={() => setType(t)}
            className={cn(
              "h-9 rounded-full border px-3 text-xs font-medium",
              type === t ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-accent",
            )}
          >
            {t}
          </button>
        ))}
      </div>
      <Champ libelle="Résumé" htmlFor="echange-resume">
        <Textarea id="echange-resume" name="resume" maxLength={2000} placeholder="Ce qui s'est dit, en deux lignes" className="min-h-20" />
      </Champ>
      <Champ libelle="Résultat" htmlFor="echange-resultat">
        <Input
          id="echange-resultat"
          name="resultat"
          maxLength={300}
          placeholder="Ex. : envoie 2 biens cette semaine"
          className={CLASSE_CHAMP}
        />
      </Champ>
      {estAgence && (
        <div className="grid gap-3 sm:grid-cols-2">
          <Champ libelle="Prochaine relance" htmlFor="echange-relance" aide="Proposée selon Paramètres ; videz pour ne rien planifier.">
            <Input id="echange-relance" name="prochaine_date" type="date" defaultValue={relanceParDefaut ?? ""} className={CLASSE_CHAMP} />
          </Champ>
          <Champ libelle="Prochaine action" htmlFor="echange-action">
            <Input
              id="echange-action"
              name="prochaine_action"
              maxLength={200}
              placeholder="Relancer pour les nouveaux mandats"
              className={CLASSE_CHAMP}
            />
          </Champ>
        </div>
      )}
      <Button type="submit" disabled={enCours} className="h-11 justify-self-start lg:h-10">
        {enCours ? "Enregistrement…" : "Noter l'échange"}
      </Button>
    </form>
  );
}
