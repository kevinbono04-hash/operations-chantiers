"use client";

import { Check, Circle, Minus, StickyNote } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { modifierVerification } from "@/app/actions/operations";
import { Point } from "@/components/commun/point";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { CATEGORIES_VERIFICATION, type StatutVerification } from "@/lib/operations";
import { cn } from "@/lib/utils";

export type Verification = {
  id: string;
  categorie: string;
  point: string;
  statut: string;
  notes: string | null;
};

const ETATS: { statut: StatutVerification; libelle: string; Icone: React.ComponentType<{ className?: string; "aria-hidden"?: boolean | "true" | "false" }>; actif: string }[] = [
  { statut: "À vérifier", libelle: "À vérifier", Icone: Circle, actif: "border-border bg-muted text-foreground" },
  { statut: "OK", libelle: "OK", Icone: Check, actif: "border-success/40 bg-success/12 text-success" },
  { statut: "Problème", libelle: "Problème", Icone: Point, actif: "border-destructive/40 bg-destructive/10 text-destructive" },
  { statut: "Sans objet", libelle: "Sans objet", Icone: Minus, actif: "border-border bg-muted text-muted-foreground" },
];

const fait = (s: string) => s === "OK" || s === "Sans objet";

function LignePoint({ v, modifiable }: { v: Verification; modifiable: boolean }) {
  const router = useRouter();
  const [statut, setStatut] = useState(v.statut);
  const [notes, setNotes] = useState(v.notes ?? "");
  const [ouvrirNotes, setOuvrirNotes] = useState(Boolean(v.notes));
  const [, demarrer] = useTransition();

  const enregistrer = (champs: { statut?: StatutVerification; notes?: string | null }, retour: () => void) =>
    demarrer(async () => {
      const r = await modifierVerification(v.id, champs);
      if (!r.ok) {
        toast.error(r.message);
        retour();
      }
      router.refresh();
    });

  return (
    <li className="py-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <p className={cn("text-sm", fait(statut) && "text-muted-foreground")}>{v.point}</p>
        <div className="flex shrink-0 items-center gap-1" role="radiogroup" aria-label={`État : ${v.point}`}>
          {ETATS.map(({ statut: s, libelle, Icone, actif }) => (
            <button
              key={s}
              type="button"
              role="radio"
              aria-checked={statut === s}
              aria-label={libelle}
              title={libelle}
              disabled={!modifiable}
              onClick={() => {
                if (s === statut) return;
                const avant = statut;
                setStatut(s);
                if (s === "Problème") setOuvrirNotes(true);
                enregistrer({ statut: s }, () => setStatut(avant));
              }}
              className={cn(
                "flex h-10 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors disabled:opacity-60 lg:h-9",
                statut === s ? actif : "border-transparent text-muted-foreground hover:bg-accent",
              )}
            >
              <Icone className="size-4" aria-hidden="true" />
              <span className="hidden md:inline">{libelle}</span>
            </button>
          ))}
          {modifiable && !ouvrirNotes && (
            <Button type="button" variant="ghost" size="icon" className="size-10 text-muted-foreground lg:size-9" aria-label={`Ajouter une note : ${v.point}`} onClick={() => setOuvrirNotes(true)}>
              <StickyNote className="size-4" aria-hidden="true" />
            </Button>
          )}
        </div>
      </div>
      {ouvrirNotes && (
        <Textarea
          value={notes}
          disabled={!modifiable}
          placeholder="Ce qui a été constaté, la pièce justificative, la suite à donner…"
          aria-label={`Note : ${v.point}`}
          onChange={(e) => setNotes(e.target.value)}
          onBlur={() => {
            if (notes === (v.notes ?? "")) return;
            enregistrer({ notes }, () => setNotes(v.notes ?? ""));
          }}
          className="mt-2 min-h-16 text-sm"
        />
      )}
    </li>
  );
}

/** Les 39 vérifications avant achat, par catégorie, avec leur progression. */
export function Verifications({ verifications, modifiable }: { verifications: Verification[]; modifiable: boolean }) {
  const [aTraiter, setATraiter] = useState(false);
  const total = verifications.length;
  const faites = verifications.filter((v) => fait(v.statut)).length;
  const problemes = verifications.filter((v) => v.statut === "Problème").length;
  const pct = total ? Math.round((faites / total) * 100) : 0;

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-60 flex-1">
          <p className="text-sm">
            <strong className="chiffres">
              {faites} / {total}
            </strong>{" "}
            points vérifiés
            {problemes > 0 && <span className="text-destructive"> · {problemes} problème{problemes > 1 ? "s" : ""}</span>}
          </p>
          <div role="progressbar" aria-label="Vérifications faites" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} className="mt-2 h-2 rounded-full bg-muted">
            <div className="h-full rounded-full bg-success" style={{ width: `${pct}%` }} />
          </div>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={aTraiter} onChange={(e) => setATraiter(e.target.checked)} className="size-4 accent-primary" />
          Seulement ce qui reste à traiter
        </label>
      </div>

      {CATEGORIES_VERIFICATION.map((categorie) => {
        const points = verifications.filter((v) => v.categorie === categorie);
        const visibles = aTraiter ? points.filter((v) => !fait(v.statut)) : points;
        if (points.length === 0 || visibles.length === 0) return null;
        return (
          <section key={categorie} className="rounded-xl border bg-card px-4" aria-labelledby={`verif-${categorie}`}>
            <h3 id={`verif-${categorie}`} className="flex items-center justify-between border-b py-3 text-sm font-semibold">
              {categorie}
              <span className="chiffres text-xs font-normal text-muted-foreground">
                {points.filter((v) => fait(v.statut)).length} / {points.length}
              </span>
            </h3>
            <ul className="divide-y">
              {visibles.map((v) => (
                <LignePoint key={v.id} v={v} modifiable={modifiable} />
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
