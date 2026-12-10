"use client";

import { CalendarPlus, Loader2, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { toast } from "sonner";
import { enregistrerRendezVous, retirerRendezVous } from "@/app/actions/agenda";
import { Champ, CLASSE_CHAMP, SelectNatif } from "@/components/commun/champs";
import { useActionFormulaire } from "@/components/commun/use-action-formulaire";
import { Retour } from "@/components/finances/argent";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { TYPES_RENDEZ_VOUS } from "@/lib/semaine";

type RetourAction = { ok: boolean; message: string };
type Option = { id: string; libelle: string };

/** Nouveau rendez-vous à heure fixe : réunion, rendez-vous, visite ou appel. */
export function DialogueRendezVous({
  jourParDefaut,
  profils,
  chantiers,
  operations,
  moi,
}: {
  jourParDefaut: string;
  profils: Option[];
  chantiers: Option[];
  operations: Option[];
  moi: string;
}) {
  const [ouvert, setOuvert] = useState(false);
  const router = useRouter();
  const id = useId();
  const [etat, envoyer, enCours] = useActionFormulaire(async (precedent: RetourAction | undefined, donnees: FormData) => {
    const r = await enregistrerRendezVous(precedent, donnees);
    if (r.ok) {
      toast.success(r.message);
      setOuvert(false);
      router.refresh();
    }
    return r;
  });
  return (
    <Dialog open={ouvert} onOpenChange={setOuvert}>
      <DialogTrigger asChild>
        <Button className="h-11 gap-1.5 lg:h-9">
          <CalendarPlus className="size-4" aria-hidden="true" /> Nouveau rendez-vous
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Nouveau rendez-vous</DialogTitle>
          <DialogDescription>Une réunion, une visite, un rendez-vous ou un appel à heure fixe.</DialogDescription>
        </DialogHeader>
        <form onSubmit={envoyer} className="grid gap-3 sm:grid-cols-2">
          <Champ libelle="Objet" htmlFor={`${id}-titre`} className="sm:col-span-2">
            <Input id={`${id}-titre`} name="titre" required maxLength={200} placeholder="Réunion de chantier, signature…" className={CLASSE_CHAMP} />
          </Champ>
          <Champ libelle="Type" htmlFor={`${id}-type`}>
            <SelectNatif id={`${id}-type`} name="type" defaultValue="Rendez-vous">
              {TYPES_RENDEZ_VOUS.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </SelectNatif>
          </Champ>
          <Champ libelle="Date" htmlFor={`${id}-jour`}>
            <Input id={`${id}-jour`} name="jour" type="date" required defaultValue={jourParDefaut} className={CLASSE_CHAMP} />
          </Champ>
          <Champ libelle="Début" htmlFor={`${id}-debut`}>
            <Input id={`${id}-debut`} name="debut" type="time" required defaultValue="09:00" className={CLASSE_CHAMP} />
          </Champ>
          <Champ libelle="Fin" aide="Facultatif" htmlFor={`${id}-fin`}>
            <Input id={`${id}-fin`} name="fin" type="time" className={CLASSE_CHAMP} />
          </Champ>
          <Champ libelle="Lieu" htmlFor={`${id}-lieu`} className="sm:col-span-2">
            <Input id={`${id}-lieu`} name="lieu" maxLength={200} placeholder="Adresse, bureau, visio…" className={CLASSE_CHAMP} />
          </Champ>
          <Champ libelle="Chantier" htmlFor={`${id}-ch`}>
            <SelectNatif id={`${id}-ch`} name="chantier_id" defaultValue="">
              <option value="">Aucun</option>
              {chantiers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.libelle}
                </option>
              ))}
            </SelectNatif>
          </Champ>
          {operations.length > 0 && (
            <Champ libelle="Opération" htmlFor={`${id}-op`}>
              <SelectNatif id={`${id}-op`} name="operation_id" defaultValue="">
                <option value="">Aucune</option>
                {operations.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.libelle}
                  </option>
                ))}
              </SelectNatif>
            </Champ>
          )}
          <fieldset className="sm:col-span-2">
            <legend className="mb-1 text-sm font-medium">Participants</legend>
            <div className="flex flex-wrap gap-2">
              {profils.map((p) => (
                <label key={p.id} className="flex min-h-11 items-center gap-2 rounded-lg border px-3 text-sm has-checked:border-primary has-checked:bg-primary/5">
                  <input type="checkbox" name="participants" value={p.id} defaultChecked={p.id === moi} className="size-4 accent-primary" />
                  {p.libelle}
                </label>
              ))}
            </div>
          </fieldset>
          <Champ libelle="Notes" htmlFor={`${id}-notes`} className="sm:col-span-2">
            <Textarea id={`${id}-notes`} name="notes" rows={2} maxLength={2000} />
          </Champ>
          <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
            <Button type="submit" className="h-11 lg:h-10" disabled={enCours}>
              Ajouter à l&apos;agenda
            </Button>
            {etat && !etat.ok && <Retour etat={etat} />}
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function RetirerRendezVous({ id, titre }: { id: string; titre: string }) {
  const router = useRouter();
  const [enCours, demarrer] = useTransition();
  return (
    <button
      type="button"
      aria-label={`Retirer le rendez-vous « ${titre} »`}
      disabled={enCours}
      className="flex size-11 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground lg:size-8"
      onClick={() =>
        demarrer(async () => {
          const r = await retirerRendezVous(id);
          if (r.ok) {
            toast.success(r.message);
            router.refresh();
          } else toast.error(r.message);
        })
      }
    >
      {enCours ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <X className="size-4" aria-hidden="true" />}
    </button>
  );
}
