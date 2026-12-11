"use client";

import { Gavel, Pencil, Plus, RotateCcw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { toast } from "sonner";
import {
  ajouterActivite,
  basculerPriorite,
  changerLettre,
  cocherRevue,
  enregistrerDecision,
  enregistrerPriorites,
  rouvrirDecision,
  trancherDecision,
} from "@/app/actions/semaine";
import { BarreAvancement } from "@/components/commun/barre-avancement";
import { Champ, CLASSE_CHAMP, SelectNatif } from "@/components/commun/champs";
import { useActionFormulaire } from "@/components/commun/use-action-formulaire";
import { Retour } from "@/components/finances/argent";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { IMPACTS_DECISION, LETTRES_RACI } from "@/lib/semaine";
import { cn } from "@/lib/utils";

type Option = { id: string; nom: string };
type RetourAction = { ok: boolean; message: string };

/** Lance une action rapide (case, liste) puis rafraîchit l'écran, avec un toast. */
function useActionRapide() {
  const router = useRouter();
  const [enCours, demarrer] = useTransition();
  const lancer = (action: () => Promise<RetourAction>, silencieux = false) =>
    demarrer(async () => {
      const r = await action();
      if (!r.ok) toast.error(r.message);
      else if (!silencieux) toast.success(r.message);
      router.refresh();
    });
  return [enCours, lancer] as const;
}

/** Formulaire dans une fenêtre : ferme et rafraîchit quand l'action réussit. */
function useDialogueAction(action: (e: RetourAction | undefined, fd: FormData) => Promise<RetourAction>) {
  const [ouvert, setOuvert] = useState(false);
  const router = useRouter();
  const [etat, envoyer, enCours] = useActionFormulaire(async (precedent: RetourAction | undefined, donnees: FormData) => {
    const r = await action(precedent, donnees);
    if (r.ok) {
      toast.success(r.message);
      setOuvert(false);
      router.refresh();
    }
    return r;
  });
  return { ouvert, setOuvert, etat, envoyer, enCours };
}

// -----------------------------------------------------------------------------
// Les 3 priorités et la revue de la semaine
// -----------------------------------------------------------------------------

export type Priorite = { id: string; rang: number; texte: string; faite: boolean };

export function PrioritesSemaine({ priorites, modifiable }: { priorites: Priorite[]; modifiable: boolean }) {
  const [enCours, lancer] = useActionRapide();
  const d = useDialogueAction(enregistrerPriorites);
  const id = useId();
  return (
    <div>
      {priorites.length === 0 ? (
        <p className="py-2 text-sm text-muted-foreground">Aucune priorité fixée pour cette semaine.</p>
      ) : (
        <ol className="space-y-1" data-testid="priorites">
          {priorites.map((p) => (
            <li key={p.id} className="flex min-h-11 items-center gap-3 border-b py-1.5 text-sm last:border-b-0">
              <span className="chiffres flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">{p.rang}</span>
              {modifiable ? (
                <label className="flex flex-1 cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    className="size-5 shrink-0"
                    checked={p.faite}
                    disabled={enCours}
                    onChange={(e) => lancer(() => basculerPriorite(p.id, e.target.checked))}
                  />
                  <span className={cn(p.faite && "text-muted-foreground line-through")}>{p.texte}</span>
                </label>
              ) : (
                <span className={cn("flex-1", p.faite && "text-muted-foreground line-through")}>{p.texte}</span>
              )}
            </li>
          ))}
        </ol>
      )}
      {modifiable && (
        <Dialog open={d.ouvert} onOpenChange={d.setOuvert}>
          <DialogTrigger asChild>
            <Button variant="outline" size="sm" className="mt-3 h-11 gap-1.5 lg:h-8">
              <Pencil className="size-3.5" aria-hidden="true" /> {priorites.length ? "Modifier les priorités" : "Fixer les priorités"}
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-lg">
            <DialogHeader>
              <DialogTitle>Les 3 priorités de la semaine</DialogTitle>
              <DialogDescription>Ce qui doit absolument avancer d&apos;ici vendredi. Laissez une ligne vide pour la retirer.</DialogDescription>
            </DialogHeader>
            <form onSubmit={d.envoyer} className="grid gap-3">
              {[1, 2, 3].map((rang) => (
                <Champ key={rang} libelle={`Priorité ${rang}`} htmlFor={`${id}-${rang}`}>
                  <Input id={`${id}-${rang}`} name={`priorite_${rang}`} maxLength={200} defaultValue={priorites.find((p) => p.rang === rang)?.texte ?? ""} className={CLASSE_CHAMP} />
                </Champ>
              ))}
              <div className="flex flex-wrap items-center gap-3">
                <Button type="submit" className="h-11 lg:h-10" disabled={d.enCours}>
                  Enregistrer
                </Button>
                {d.etat && !d.etat.ok && <Retour etat={d.etat} />}
              </div>
            </form>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}

export function RevueSemaine({ points, coches, modifiable }: { points: { id: string; libelle: string }[]; coches: string[]; modifiable: boolean }) {
  const [enCours, lancer] = useActionRapide();
  const faits = points.filter((p) => coches.includes(p.id)).length;
  return (
    <div>
      <div className="mb-3 flex items-center gap-3">
        <span className="chiffres text-2xl font-semibold" data-testid="revue-progression">
          {faits} sur {points.length}
        </span>
        <div className="flex-1">
          <BarreAvancement reel={points.length ? (faits / points.length) * 100 : 0} libelle="Revue de la semaine" />
        </div>
      </div>
      <ul>
        {points.map((p) => {
          const fait = coches.includes(p.id);
          return (
            <li key={p.id} className="border-b last:border-b-0">
              <label className={cn("flex min-h-11 items-center gap-2 py-1.5 text-sm", modifiable && "cursor-pointer")}>
                <input
                  type="checkbox"
                  className="size-5 shrink-0"
                  checked={fait}
                  disabled={!modifiable || enCours}
                  onChange={(e) => lancer(() => cocherRevue(p.id, e.target.checked), true)}
                />
                <span className={cn(fait && "text-muted-foreground")}>{p.libelle}</span>
              </label>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

// -----------------------------------------------------------------------------
// Registre des décisions
// -----------------------------------------------------------------------------

export type DecisionModifiable = {
  id: string;
  titre: string;
  contexte: string | null;
  societe_id: string | null;
  operation_id: string | null;
  chantier_id: string | null;
  decideur_id: string | null;
  echeance: string | null;
  impact: string;
};

export function DialogueDecision({
  decision,
  societes,
  operations,
  chantiers,
  profils,
  decideurParDefaut,
  declencheur,
}: {
  decision?: DecisionModifiable;
  societes: Option[];
  operations: { id: string; ref: string | null; titre: string | null }[];
  chantiers: { id: string; ref: string | null; nom: string | null }[];
  profils: Option[];
  decideurParDefaut?: string;
  declencheur?: React.ReactNode;
}) {
  const d = useDialogueAction(enregistrerDecision);
  const id = useId();
  const x = decision;
  return (
    <Dialog open={d.ouvert} onOpenChange={d.setOuvert}>
      <DialogTrigger asChild>
        {declencheur ?? (
          <Button className="h-11 gap-1.5 lg:h-9">
            <Plus className="size-4" aria-hidden="true" /> Nouvelle décision
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{x ? "Modifier la décision" : "Nouvelle décision à prendre"}</DialogTitle>
          <DialogDescription>La question à trancher, qui tranche, pour quand, et le dossier concerné.</DialogDescription>
        </DialogHeader>
        <form onSubmit={d.envoyer} className="grid gap-3 sm:grid-cols-2">
          {x && <input type="hidden" name="id" value={x.id} />}
          <Champ libelle="Décision à prendre" htmlFor={`${id}-titre`} className="sm:col-span-2">
            <Input id={`${id}-titre`} name="titre" required maxLength={200} defaultValue={x?.titre ?? ""} placeholder="Monter l'offre à … ?" className={CLASSE_CHAMP} />
          </Champ>
          <Champ libelle="Contexte" aide="Les chiffres et les options" htmlFor={`${id}-ctx`} className="sm:col-span-2">
            <Textarea id={`${id}-ctx`} name="contexte" rows={2} maxLength={2000} defaultValue={x?.contexte ?? ""} />
          </Champ>
          <Champ libelle="Qui tranche" htmlFor={`${id}-qui`}>
            <SelectNatif id={`${id}-qui`} name="decideur_id" defaultValue={x?.decideur_id ?? decideurParDefaut ?? ""}>
              <option value="">À définir</option>
              {profils.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nom}
                </option>
              ))}
            </SelectNatif>
          </Champ>
          <Champ libelle="Pour le" htmlFor={`${id}-ech`}>
            <Input id={`${id}-ech`} name="echeance" type="date" defaultValue={x?.echeance ?? ""} className={CLASSE_CHAMP} />
          </Champ>
          <Champ libelle="Impact" htmlFor={`${id}-impact`}>
            <SelectNatif id={`${id}-impact`} name="impact" defaultValue={x?.impact ?? "Moyen"}>
              {IMPACTS_DECISION.map((i) => (
                <option key={i}>{i}</option>
              ))}
            </SelectNatif>
          </Champ>
          <Champ libelle="Société" aide="Par défaut : celle du dossier" htmlFor={`${id}-soc`}>
            <SelectNatif id={`${id}-soc`} name="societe_id" defaultValue={x?.societe_id ?? ""}>
              <option value="">Celle du dossier, ou le groupe</option>
              {societes.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.nom}
                </option>
              ))}
            </SelectNatif>
          </Champ>
          <Champ libelle="Opération concernée" htmlFor={`${id}-op`}>
            <SelectNatif id={`${id}-op`} name="operation_id" defaultValue={x?.operation_id ?? ""}>
              <option value="">Aucune</option>
              {operations.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.ref} · {o.titre ?? ""}
                </option>
              ))}
            </SelectNatif>
          </Champ>
          <Champ libelle="Chantier concerné" htmlFor={`${id}-ch`}>
            <SelectNatif id={`${id}-ch`} name="chantier_id" defaultValue={x?.chantier_id ?? ""}>
              <option value="">Aucun</option>
              {chantiers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.ref} · {c.nom ?? ""}
                </option>
              ))}
            </SelectNatif>
          </Champ>
          <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
            <Button type="submit" className="h-11 lg:h-10" disabled={d.enCours}>
              {x ? "Enregistrer" : "Ajouter au registre"}
            </Button>
            {d.etat && !d.etat.ok && <Retour etat={d.etat} />}
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function DialogueTrancher({ id: decisionId, titre, aujourdhui }: { id: string; titre: string; aujourdhui: string }) {
  const d = useDialogueAction(trancherDecision);
  const id = useId();
  return (
    <Dialog open={d.ouvert} onOpenChange={d.setOuvert}>
      <DialogTrigger asChild>
        <Button size="sm" className="h-11 gap-1.5 lg:h-8" aria-label={`Trancher : ${titre}`}>
          <Gavel className="size-3.5" aria-hidden="true" /> Trancher
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Trancher</DialogTitle>
          <DialogDescription>{titre}</DialogDescription>
        </DialogHeader>
        <form onSubmit={d.envoyer} className="grid gap-3">
          <input type="hidden" name="id" value={decisionId} />
          <Champ libelle="Ce qui a été décidé" htmlFor={`${id}-dec`}>
            <Textarea id={`${id}-dec`} name="decision_prise" rows={3} maxLength={2000} />
          </Champ>
          <div className="grid gap-3 sm:grid-cols-2">
            <Champ libelle="Issue" htmlFor={`${id}-statut`}>
              <SelectNatif id={`${id}-statut`} name="statut" defaultValue="Décidée">
                <option>Décidée</option>
                <option>Abandonnée</option>
              </SelectNatif>
            </Champ>
            <Champ libelle="Le" htmlFor={`${id}-le`}>
              <Input id={`${id}-le`} name="decidee_le" type="date" defaultValue={aujourdhui} className={CLASSE_CHAMP} />
            </Champ>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" className="h-11 lg:h-10" disabled={d.enCours}>
              Enregistrer la décision
            </Button>
            {d.etat && !d.etat.ok && <Retour etat={d.etat} />}
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function BoutonRouvrir({ id, titre }: { id: string; titre: string }) {
  const [enCours, lancer] = useActionRapide();
  return (
    <Button variant="ghost" size="sm" className="h-11 gap-1.5 lg:h-8" disabled={enCours} aria-label={`Rouvrir : ${titre}`} onClick={() => lancer(() => rouvrirDecision(id))}>
      <RotateCcw className="size-3.5" aria-hidden="true" /> Rouvrir
    </Button>
  );
}

// -----------------------------------------------------------------------------
// Qui fait quoi
// -----------------------------------------------------------------------------

const CLASSES_LETTRE: Record<string, string> = {
  R: "bg-primary text-primary-foreground",
  A: "bg-warning/20 text-foreground ring-1 ring-warning",
  C: "bg-muted text-foreground",
};

export function CelluleRaci({ activiteId, profilId, lettre, libelle, modifiable }: { activiteId: string; profilId: string; lettre: string | null; libelle: string; modifiable: boolean }) {
  const [enCours, lancer] = useActionRapide();
  if (!modifiable) {
    return lettre ? (
      <span className={cn("inline-flex size-8 items-center justify-center rounded-md text-sm font-semibold", CLASSES_LETTRE[lettre])} title={LETTRES_RACI[lettre as keyof typeof LETTRES_RACI]}>
        {lettre}
        <span className="sr-only"> : {LETTRES_RACI[lettre as keyof typeof LETTRES_RACI]}</span>
      </span>
    ) : (
      <span className="text-muted-foreground" aria-label="Pas concerné">
        ·
      </span>
    );
  }
  return (
    <SelectNatif
      aria-label={libelle}
      value={lettre ?? ""}
      disabled={enCours}
      className={cn("h-11 w-16 text-center font-semibold lg:h-9", lettre && CLASSES_LETTRE[lettre])}
      onChange={(e) => {
        const valeur = e.target.value;
        lancer(() => changerLettre(activiteId, profilId, valeur), true);
      }}
    >
      <option value="">·</option>
      {Object.keys(LETTRES_RACI).map((l) => (
        <option key={l} value={l}>
          {l}
        </option>
      ))}
    </SelectNatif>
  );
}

export function FormulaireActivite() {
  const router = useRouter();
  const [etat, envoyer, enCours] = useActionFormulaire(
    async (precedent: RetourAction | undefined, donnees: FormData) => {
      const r = await ajouterActivite(precedent, donnees);
      if (r.ok) {
        toast.success(r.message);
        router.refresh();
      }
      return r;
    },
    { viderSiOk: true },
  );
  return (
    <form onSubmit={envoyer} className="flex flex-wrap items-end gap-2">
      <Champ libelle="Nouvelle activité" htmlFor="nouvelle-activite" className="min-w-56 flex-1">
        <Input id="nouvelle-activite" name="nom" maxLength={120} required placeholder="Ex. : Suivi des assurances" className={CLASSE_CHAMP} />
      </Champ>
      <Button type="submit" variant="outline" className="h-11 lg:h-10" disabled={enCours}>
        Ajouter l&apos;activité
      </Button>
      {etat && !etat.ok && <Retour etat={etat} />}
    </form>
  );
}
