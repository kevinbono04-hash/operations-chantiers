"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { replanifier } from "@/app/actions/chantiers";
import { date as dateFr, plusJours } from "@/lib/format";
import { ajouterJoursOuvres, bornesPlanning, decalerEnCascade, ecartJours, estJourOuvre, type Changement } from "@/lib/planning";
import { cn } from "@/lib/utils";

type TachePlanning = {
  id: string;
  titre: string;
  lot_id: string | null;
  debut: string | null;
  fin: string | null;
  depend_de: string | null;
  statut: string;
  avancement: number;
};

const JOUR_PX = 28;
const COULEUR: Record<string, string> = {
  "À faire": "bg-slate-400",
  "En cours": "bg-primary",
  Bloquée: "bg-destructive",
  Terminée: "bg-emerald-600",
};

/**
 * Planning (Gantt) par lot. Sur ordinateur, la direction déplace une barre
 * (glisser, ou flèches du clavier) et l'étire par son bord droit ; les tâches
 * qui en dépendent suivent en cascade, week-ends exclus. Sur téléphone, lecture.
 */
export function Planning({ taches: initiales, lots, modifiable }: { taches: TachePlanning[]; lots: { id: string; nom: string }[]; modifiable: boolean }) {
  const [taches, setTaches] = useState(initiales);
  const [enCours, demarrer] = useTransition();
  const glisse = useRef<{ id: string; mode: "deplacer" | "etirer"; x0: number; debut: string; fin: string } | null>(null);
  const [apercu, setApercu] = useState<{ id: string; debut: string; fin: string } | null>(null);

  const bornes = useMemo(() => bornesPlanning(taches), [taches]);
  const groupes = useMemo(() => {
    const parLot = new Map<string | null, TachePlanning[]>();
    for (const t of taches) parLot.set(t.lot_id, [...(parLot.get(t.lot_id) ?? []), t]);
    const ordre = [...lots.map((l) => ({ id: l.id as string | null, nom: l.nom })), { id: null, nom: "Sans lot" }];
    return ordre.filter((g) => parLot.has(g.id)).map((g) => ({ ...g, taches: parLot.get(g.id)! }));
  }, [taches, lots]);

  if (!bornes) return <p className="text-sm text-muted-foreground">Aucune tâche datée : renseignez début et fin dans l&apos;onglet « Tâches ».</p>;
  const nbJours = ecartJours(bornes.debut, bornes.fin) + 1;
  const jours = Array.from({ length: nbJours }, (_, i) => plusJours(bornes.debut, i));
  const aujourdhui = new Date().toISOString().slice(0, 10);

  function appliquer(id: string, debut: string, fin?: string) {
    const changements = decalerEnCascade(taches, id, debut, fin);
    if (changements.length === 0) return;
    const avant = taches;
    const parId = new Map(changements.map((c) => [c.id, c]));
    setTaches((ts) => ts.map((t) => (parId.has(t.id) ? { ...t, ...parId.get(t.id)! } : t)));
    demarrer(async () => {
      const r = await replanifier(changements);
      if (r.ok) toast.success(r.message);
      else {
        setTaches(avant);
        toast.error(r.message);
      }
    });
  }

  function positionner(t: { debut: string | null; fin: string | null }) {
    if (!t.debut) return null;
    const gauche = ecartJours(bornes!.debut, t.debut) * JOUR_PX;
    const largeur = (ecartJours(t.debut, t.fin ?? t.debut) + 1) * JOUR_PX;
    return { left: gauche, width: largeur };
  }

  function demarrerGlisse(e: React.PointerEvent, t: TachePlanning, mode: "deplacer" | "etirer") {
    // Au doigt, on laisse défiler le planning : il se modifie à la souris.
    if (!modifiable || !t.debut || !t.fin || enCours || e.pointerType === "touch") return;
    e.preventDefault();
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    glisse.current = { id: t.id, mode, x0: e.clientX, debut: t.debut, fin: t.fin };
  }

  function bouger(e: React.PointerEvent) {
    const g = glisse.current;
    if (!g) return;
    const decalage = Math.round((e.clientX - g.x0) / JOUR_PX);
    if (g.mode === "deplacer") setApercu({ id: g.id, debut: plusJours(g.debut, decalage), fin: plusJours(g.fin, decalage) });
    else {
      const fin = plusJours(g.fin, decalage);
      setApercu({ id: g.id, debut: g.debut, fin: fin < g.debut ? g.debut : fin });
    }
  }

  function lacher() {
    const g = glisse.current;
    glisse.current = null;
    if (!g || !apercu) return setApercu(null);
    const a = apercu;
    setApercu(null);
    if (a.debut === g.debut && a.fin === g.fin) return;
    if (g.mode === "deplacer") appliquer(g.id, a.debut);
    else appliquer(g.id, g.debut, a.fin);
  }

  function clavier(e: React.KeyboardEvent, t: TachePlanning) {
    if (!modifiable || !t.debut || !t.fin || enCours) return;
    const pas = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!pas) return;
    e.preventDefault();
    if (e.shiftKey) appliquer(t.id, t.debut, ajouterJoursOuvres(t.fin, pas));
    else appliquer(t.id, ajouterJoursOuvres(t.debut, pas));
  }

  const titres = new Map(taches.map((t) => [t.id, t.titre]));

  return (
    <div className="space-y-2">
      <p className="text-sm text-muted-foreground">
        {modifiable ? (
          <>
            <span className="hidden lg:inline">Glissez une barre pour la déplacer, tirez son bord droit pour l&apos;allonger (ou flèches ← →, Maj pour la durée). </span>
            Les tâches dépendantes suivent ; samedis et dimanches ne comptent pas.
          </>
        ) : (
          "Planning en lecture : il se modifie depuis un ordinateur par la direction."
        )}
      </p>
      <div className="overflow-x-auto rounded-xl border bg-card" onPointerMove={bouger} onPointerUp={lacher} onPointerCancel={lacher}>
        <div className="relative" style={{ width: 176 + nbJours * JOUR_PX }}>
          {/* En-tête des jours */}
          <div className="sticky top-0 z-10 flex border-b bg-card text-[10px] text-muted-foreground">
            <div className="sticky left-0 z-20 w-44 shrink-0 border-r bg-card px-3 py-1.5 text-xs font-medium">Tâche</div>
            {jours.map((j) => (
              <div
                key={j}
                className={cn("flex shrink-0 flex-col items-center justify-center border-r py-1", !estJourOuvre(j) && "bg-muted/60", j === aujourdhui && "bg-primary/10 font-semibold text-primary")}
                style={{ width: JOUR_PX }}
              >
                <span>{["D", "L", "M", "M", "J", "V", "S"][new Date(`${j}T12:00:00Z`).getUTCDay()]}</span>
                <span className="chiffres">{j.slice(8)}</span>
              </div>
            ))}
          </div>

          {groupes.map((g) => (
            <div key={g.id ?? "sans-lot"} role="group" aria-label={`Lot ${g.nom}`}>
              <div className="sticky left-0 w-44 border-b bg-muted/40 px-3 py-1 text-xs font-semibold">{g.nom}</div>
              {g.taches.map((t) => {
                const vue = apercu?.id === t.id ? { ...t, ...apercu } : t;
                const pos = positionner(vue);
                return (
                  <div key={t.id} className="relative flex h-11 items-center border-b last:border-b-0">
                    <div className="sticky left-0 z-10 flex h-full w-44 shrink-0 flex-col justify-center border-r bg-card px-3">
                      <span className="truncate text-xs font-medium">{t.titre}</span>
                      {t.depend_de && <span className="truncate text-[10px] text-muted-foreground">après {titres.get(t.depend_de) ?? "—"}</span>}
                    </div>
                    <div className="absolute inset-y-0" style={{ left: 176, right: 0 }}>
                      {jours.map((j, i) =>
                        estJourOuvre(j) ? null : <div key={j} className="absolute inset-y-0 bg-muted/40" style={{ left: i * JOUR_PX, width: JOUR_PX }} />,
                      )}
                      {pos && (
                        <div
                          role="button"
                          tabIndex={0}
                          aria-label={`${t.titre} : du ${dateFr(vue.debut)} au ${dateFr(vue.fin)}, ${t.statut}, ${t.avancement} %`}
                          data-tache={t.id}
                          onPointerDown={(e) => demarrerGlisse(e, t, "deplacer")}
                          onKeyDown={(e) => clavier(e, t)}
                          className={cn(
                            "absolute top-2 flex h-7 items-center overflow-hidden rounded-md text-[11px] font-medium text-white shadow-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/60",
                            COULEUR[t.statut] ?? "bg-slate-400",
                            modifiable && "lg:cursor-grab lg:active:cursor-grabbing",
                            apercu?.id === t.id && "opacity-80 ring-2 ring-primary",
                          )}
                          style={{ left: pos.left + 1, width: pos.width - 2 }}
                        >
                          <span className="absolute inset-y-0 left-0 bg-black/15" style={{ width: `${t.avancement}%` }} aria-hidden="true" />
                          <span className="relative truncate px-2">{t.avancement} %</span>
                          {modifiable && (
                            <span
                              aria-hidden="true"
                              onPointerDown={(e) => demarrerGlisse(e, t, "etirer")}
                              className="absolute inset-y-0 right-0 w-2.5 cursor-ew-resize bg-black/20"
                            />
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>
      {enCours && <p className="text-xs text-muted-foreground">Enregistrement du planning…</p>}
    </div>
  );
}

export type { Changement };
