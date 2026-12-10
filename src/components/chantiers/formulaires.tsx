"use client";

import { ChoixRepere } from "@/components/chantiers/plan-reserves";
import { useEffect, useRef, useTransition } from "react";
import { toast } from "sonner";
import { ajouterNote, changerStatutProbleme, creerChantier, signalerProbleme } from "@/app/actions/chantiers";
import { CLASSE_CHAMP, Champ, SelectNatif } from "@/components/commun/champs";
import { useActionFormulaire } from "@/components/commun/use-action-formulaire";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { GRAVITES, METEOS, STATUTS_PROBLEME } from "@/lib/chantiers";
import { cn } from "@/lib/utils";

function useToastRetour(etat: { ok: boolean; message: string } | undefined) {
  useEffect(() => {
    if (!etat) return;
    if (etat.ok) toast.success(etat.message);
    else toast.error(etat.message);
  }, [etat]);
}

/** Ouvert depuis « + » → « Note » : le champ prend le focus (le clavier sort). */
function useFocusSi(ouvert: boolean) {
  const ref = useRef<HTMLTextAreaElement & HTMLInputElement>(null);
  useEffect(() => {
    if (ouvert) ref.current?.focus();
  }, [ouvert]);
  return ref;
}

export function NouvelleNote({ chantierId, ouvert }: { chantierId: string; ouvert: boolean }) {
  const [etat, envoyer, enCours] = useActionFormulaire(ajouterNote, { viderSiOk: true });
  useToastRetour(etat);
  const focus = useFocusSi(ouvert);
  return (
    <Card className="gap-3 p-4 lg:sticky lg:top-4">
      <h2 className="font-semibold">Nouvelle note</h2>
      <form onSubmit={envoyer} className="grid gap-3">
        <input type="hidden" name="chantier_id" value={chantierId} />
        <Champ libelle="Note du jour" htmlFor="note-texte">
          <Textarea id="note-texte" name="texte" ref={focus} required rows={4} maxLength={4000} className="text-base lg:text-sm" placeholder="Ce qui a été fait, ce qui bloque…" />
        </Champ>
        <div className="grid grid-cols-2 gap-3">
          <Champ libelle="Météo" htmlFor="note-meteo">
            <SelectNatif id="note-meteo" name="meteo" defaultValue="">
              <option value="">—</option>
              {METEOS.map((m) => (
                <option key={m}>{m}</option>
              ))}
            </SelectNatif>
          </Champ>
          <Champ libelle="Présents" htmlFor="note-presents">
            <Input id="note-presents" name="presents" maxLength={300} className={CLASSE_CHAMP} />
          </Champ>
        </div>
        <Button type="submit" className="h-11" disabled={enCours}>
          {enCours ? "Enregistrement…" : "Ajouter au journal"}
        </Button>
      </form>
    </Card>
  );
}

export function NouveauProbleme({
  chantierId,
  taches,
  ouvert,
  plan,
}: {
  chantierId: string;
  taches: { id: string; titre: string }[];
  ouvert: boolean;
  plan?: { id: string; url: string } | null;
}) {
  const [etat, envoyer, enCours] = useActionFormulaire(signalerProbleme, { viderSiOk: true });
  useToastRetour(etat);
  const focus = useFocusSi(ouvert);
  return (
    <Card className="gap-3 p-4 lg:sticky lg:top-4">
      <h2 className="font-semibold">Signaler un problème</h2>
      <form onSubmit={envoyer} className="grid gap-3">
        <input type="hidden" name="chantier_id" value={chantierId} />
        <Champ libelle="Problème" htmlFor="pb-titre">
          <Input id="pb-titre" name="titre" ref={focus} required maxLength={140} className={CLASSE_CHAMP} placeholder="Fuite sous l'évier…" />
        </Champ>
        <Champ libelle="Détails" htmlFor="pb-description">
          <Textarea id="pb-description" name="description" rows={3} maxLength={2000} className="text-base lg:text-sm" />
        </Champ>
        <div className="grid grid-cols-2 gap-3">
          <Champ libelle="Gravité" htmlFor="pb-gravite">
            <SelectNatif id="pb-gravite" name="gravite" defaultValue="Moyenne">
              {GRAVITES.map((g) => (
                <option key={g}>{g}</option>
              ))}
            </SelectNatif>
          </Champ>
          <Champ libelle="Pièce ou zone" htmlFor="pb-zone">
            <Input id="pb-zone" name="zone" maxLength={80} className={CLASSE_CHAMP} />
          </Champ>
        </div>
        {taches.length > 0 && (
          <Champ libelle="Tâche concernée" htmlFor="pb-tache">
            <SelectNatif id="pb-tache" name="tache_id" defaultValue="">
              <option value="">—</option>
              {taches.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.titre}
                </option>
              ))}
            </SelectNatif>
          </Champ>
        )}
        <label className="flex min-h-11 items-center gap-2 text-sm">
          <input type="checkbox" name="est_reserve" className="size-5 accent-primary" />
          Réserve émise à la réception
        </label>
        {plan && <ChoixRepere plan={plan} />}
        <Button type="submit" className="h-11" disabled={enCours}>
          {enCours ? "Envoi…" : "Signaler"}
        </Button>
      </form>
    </Card>
  );
}

export function StatutProbleme({ id, statut }: { id: string; statut: string }) {
  const [enCours, demarrer] = useTransition();
  return (
    <div className="flex flex-wrap gap-1.5" role="group" aria-label="Statut du problème">
      {STATUTS_PROBLEME.map((s) => (
        <button
          key={s}
          type="button"
          disabled={enCours || s === statut}
          aria-pressed={s === statut}
          onClick={() =>
            demarrer(async () => {
              const r = await changerStatutProbleme(id, s);
              if (r.ok) toast.success(r.message);
              else toast.error(r.message);
            })
          }
          className={cn(
            "min-h-11 rounded-lg border px-3 text-sm font-medium lg:min-h-9",
            s === statut ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-accent",
          )}
        >
          {s}
        </button>
      ))}
    </div>
  );
}

export function FormulaireNouveauChantier({ personnes }: { personnes: { id: string; nom: string }[] }) {
  const [etat, envoyer, enCours] = useActionFormulaire(creerChantier);
  useToastRetour(etat);
  return (
    <form onSubmit={envoyer} className="grid max-w-2xl gap-4">
      <Champ libelle="Nom du chantier" htmlFor="ch-nom">
        <Input id="ch-nom" name="nom" required maxLength={140} className={CLASSE_CHAMP} placeholder="Maison Martin – salle de bain" />
      </Champ>
      <div className="grid gap-4 sm:grid-cols-2">
        <Champ libelle="Adresse" htmlFor="ch-adresse">
          <Input id="ch-adresse" name="adresse" maxLength={200} className={CLASSE_CHAMP} />
        </Champ>
        <Champ libelle="Ville" htmlFor="ch-ville">
          <Input id="ch-ville" name="ville" maxLength={80} className={CLASSE_CHAMP} />
        </Champ>
        <Champ libelle="Budget des coûts (€ HT)" htmlFor="ch-budget">
          <Input id="ch-budget" name="budget" inputMode="decimal" className={CLASSE_CHAMP} />
        </Champ>
        <Champ libelle="Responsable" htmlFor="ch-responsable">
          <SelectNatif id="ch-responsable" name="responsable_id" defaultValue="">
            <option value="">—</option>
            {personnes.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nom}
              </option>
            ))}
          </SelectNatif>
        </Champ>
        <Champ libelle="Début" htmlFor="ch-debut">
          <Input id="ch-debut" name="date_debut" type="date" className={CLASSE_CHAMP} />
        </Champ>
        <Champ libelle="Fin prévue" htmlFor="ch-fin">
          <Input id="ch-fin" name="date_fin_prevue" type="date" className={CLASSE_CHAMP} />
        </Champ>
      </div>
      <label className="flex min-h-11 items-center gap-2 text-sm">
        <input type="checkbox" name="lots_types" defaultChecked className="size-5 accent-primary" />
        Créer les lots types (Paramètres → Lots types)
      </label>
      <Button type="submit" className="h-11 sm:w-fit" disabled={enCours}>
        {enCours ? "Création…" : "Créer le chantier"}
      </Button>
    </form>
  );
}
