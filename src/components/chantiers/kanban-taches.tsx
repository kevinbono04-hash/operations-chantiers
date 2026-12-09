"use client";

import { DndContext, MouseSensor, TouchSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { CalendarDays, Link2, ListChecks, MapPin, Plus, Trash2, User } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { enregistrerTache, majTache } from "@/app/actions/chantiers";
import { CLASSE_CHAMP, Champ, Curseur, SelectNatif } from "@/components/commun/champs";
import { Pastille } from "@/components/commun/pastille";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { PRIORITES, resumeChecklist, STATUTS_TACHE, type ElementChecklist } from "@/lib/chantiers";
import { date } from "@/lib/format";
import { cn } from "@/lib/utils";

export type TacheChantier = {
  id: string;
  titre: string;
  description: string | null;
  lot_id: string | null;
  zone: string | null;
  debut: string | null;
  fin: string | null;
  depend_de: string | null;
  statut: string;
  avancement: number;
  priorite: string;
  checklist: ElementChecklist[];
  assigne_profil_id: string | null;
  assigne_sous_traitant_id: string | null;
  assigne: string | null;
};

type Option = { id: string; nom: string };

/**
 * Tâches du chantier en colonnes par statut. On glisse une carte d'une colonne
 * à l'autre (ordinateur) ou on l'ouvre pour changer statut, avancement et
 * checklist (téléphone). La direction modifie tout le reste.
 */
export function KanbanTaches({
  chantierId,
  taches: initiales,
  lots,
  direction,
  terrain,
  personnes,
  sousTraitants,
}: {
  chantierId: string;
  taches: TacheChantier[];
  lots: Option[];
  direction: boolean;
  terrain: boolean;
  personnes: Option[];
  sousTraitants: Option[];
}) {
  const [taches, setTaches] = useState(initiales);
  const [ouverte, setOuverte] = useState<TacheChantier | "nouvelle" | null>(null);
  const [, demarrer] = useTransition();
  const capteurs = useSensors(useSensor(MouseSensor, { activationConstraint: { distance: 6 } }), useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 8 } }));
  const nomLot = new Map(lots.map((l) => [l.id, l.nom]));
  const titres = new Map(taches.map((t) => [t.id, t.titre]));

  // Le serveur renvoie de nouvelles tâches après chaque enregistrement.
  const [source, setSource] = useState(initiales);
  if (source !== initiales) {
    setSource(initiales);
    setTaches(initiales);
  }

  function changerStatut(id: string, statut: string) {
    const avant = taches;
    setTaches((ts) => ts.map((t) => (t.id === id ? { ...t, statut, avancement: statut === "Terminée" ? 100 : t.avancement } : t)));
    demarrer(async () => {
      const r = await majTache(id, { statut: statut as (typeof STATUTS_TACHE)[number] });
      if (r.ok) toast.success(r.message);
      else {
        setTaches(avant);
        toast.error(r.message);
      }
    });
  }

  function finGlisse(e: DragEndEvent) {
    const statut = e.over?.id as string | undefined;
    const t = taches.find((x) => x.id === e.active.id);
    if (t && statut && statut !== t.statut) changerStatut(t.id, statut);
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          {taches.length} tâche(s) · {taches.filter((t) => t.statut === "Terminée").length} terminée(s)
        </p>
        {direction && (
          <Button className="h-11 gap-1.5 lg:h-9" onClick={() => setOuverte("nouvelle")}>
            <Plus className="size-4" aria-hidden="true" /> Nouvelle tâche
          </Button>
        )}
      </div>
      <DndContext sensors={capteurs} onDragEnd={finGlisse}>
        <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2 lg:mx-0 lg:grid lg:grid-cols-4 lg:px-0">
          {STATUTS_TACHE.map((s) => (
            <Colonne key={s} statut={s} nombre={taches.filter((t) => t.statut === s).length}>
              {taches
                .filter((t) => t.statut === s)
                .map((t) => (
                  <Carte
                    key={t.id}
                    tache={t}
                    lot={t.lot_id ? (nomLot.get(t.lot_id) ?? null) : null}
                    apres={t.depend_de ? (titres.get(t.depend_de) ?? null) : null}
                    deplacable={terrain || direction}
                    onOuvrir={() => setOuverte(t)}
                  />
                ))}
            </Colonne>
          ))}
        </div>
      </DndContext>
      <Sheet open={!!ouverte} onOpenChange={(o) => !o && setOuverte(null)}>
        <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-md">
          {ouverte && (
            <FicheTache
              key={ouverte === "nouvelle" ? "nouvelle" : ouverte.id}
              chantierId={chantierId}
              tache={ouverte === "nouvelle" ? null : ouverte}
              taches={taches}
              lots={lots}
              personnes={personnes}
              sousTraitants={sousTraitants}
              direction={direction}
              onFermer={() => setOuverte(null)}
              onStatut={changerStatut}
              onMaj={(t) => setTaches((ts) => ts.map((x) => (x.id === t.id ? t : x)))}
            />
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}

function Colonne({ statut, nombre, children }: { statut: string; nombre: number; children: React.ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id: statut });
  return (
    <section
      ref={setNodeRef}
      aria-label={`${statut} : ${nombre} tâche(s)`}
      className={cn("flex w-[80vw] max-w-xs shrink-0 snap-start flex-col gap-2 rounded-xl bg-muted/50 p-2 sm:w-72 lg:w-auto lg:max-w-none", isOver && "ring-2 ring-primary")}
    >
      <h2 className="flex items-center justify-between px-1 text-sm font-semibold">
        {statut} <span className="chiffres rounded-full bg-background px-2 text-xs">{nombre}</span>
      </h2>
      {children}
    </section>
  );
}

function Carte({
  tache: t,
  lot,
  apres,
  deplacable,
  onOuvrir,
}: {
  tache: TacheChantier;
  lot: string | null;
  apres: string | null;
  deplacable: boolean;
  onOuvrir: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: t.id, disabled: !deplacable });
  const checklist = resumeChecklist(t.checklist);
  return (
    <button
      ref={setNodeRef}
      type="button"
      {...listeners}
      {...attributes}
      onClick={onOuvrir}
      aria-roledescription="tâche"
      style={transform ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)` } : undefined}
      className={cn(
        "w-full space-y-1.5 rounded-lg border bg-card p-3 text-left text-sm shadow-xs transition-shadow hover:shadow-md",
        isDragging && "z-50 shadow-lg",
      )}
    >
      <span className="flex items-start justify-between gap-2">
        <span className="font-medium">{t.titre}</span>
        {(t.priorite === "Haute" || t.priorite === "Urgente") && <Pastille ton={t.priorite === "Urgente" ? "danger" : "alerte"}>{t.priorite}</Pastille>}
      </span>
      <span className="flex flex-wrap gap-x-2.5 gap-y-1 text-xs text-muted-foreground">
        {lot && <span>{lot}</span>}
        {t.zone && (
          <span className="flex items-center gap-0.5">
            <MapPin className="size-3" aria-hidden="true" />
            {t.zone}
          </span>
        )}
        {checklist && (
          <span className="flex items-center gap-0.5">
            <ListChecks className="size-3" aria-hidden="true" />
            {checklist}
          </span>
        )}
        {t.fin && (
          <span className="flex items-center gap-0.5">
            <CalendarDays className="size-3" aria-hidden="true" />
            {date(t.fin)}
          </span>
        )}
        {t.assigne && (
          <span className="flex items-center gap-0.5">
            <User className="size-3" aria-hidden="true" />
            {t.assigne}
          </span>
        )}
      </span>
      {apres && (
        <span className="flex items-center gap-1 text-xs text-muted-foreground">
          <Link2 className="size-3" aria-hidden="true" /> après « {apres} »
        </span>
      )}
      <span className="flex items-center gap-2">
        <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
          <span className="block h-full rounded-full bg-primary" style={{ width: `${t.avancement}%` }} />
        </span>
        <span className="chiffres w-9 text-right text-xs text-muted-foreground">{t.avancement} %</span>
      </span>
    </button>
  );
}

function FicheTache({
  chantierId,
  tache,
  taches,
  lots,
  personnes,
  sousTraitants,
  direction,
  onFermer,
  onStatut,
  onMaj,
}: {
  chantierId: string;
  tache: TacheChantier | null;
  taches: TacheChantier[];
  lots: Option[];
  personnes: Option[];
  sousTraitants: Option[];
  direction: boolean;
  onFermer: () => void;
  onStatut: (id: string, statut: string) => void;
  onMaj: (t: TacheChantier) => void;
}) {
  const [enCours, demarrer] = useTransition();
  const [avancement, setAvancement] = useState(tache?.avancement ?? 0);
  const [checklist, setChecklist] = useState<ElementChecklist[]>(tache?.checklist ?? []);
  const [nouvelElement, setNouvelElement] = useState("");

  function cocher(i: number) {
    if (!tache) return setChecklist((c) => c.map((e, j) => (j === i ? { ...e, fait: !e.fait } : e)));
    const liste = checklist.map((e, j) => (j === i ? { ...e, fait: !e.fait } : e));
    setChecklist(liste);
    demarrer(async () => {
      const r = await majTache(tache.id, { checklist: liste });
      if (r.ok) onMaj({ ...tache, checklist: liste, avancement });
      else {
        setChecklist(checklist);
        toast.error(r.message);
      }
    });
  }

  function enregistrerAvancement(v: number) {
    if (!tache) return;
    demarrer(async () => {
      const r = await majTache(tache.id, { avancement: v });
      if (r.ok) onMaj({ ...tache, avancement: v, checklist });
      else toast.error(r.message);
    });
  }

  function envoyer(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const v = (n: string) => {
      const x = f.get(n);
      return typeof x === "string" && x.trim() ? x.trim() : null;
    };
    demarrer(async () => {
      const r = await enregistrerTache(
        chantierId,
        {
          titre: v("titre") ?? "",
          description: v("description"),
          lot_id: v("lot_id"),
          zone: v("zone"),
          debut: v("debut"),
          fin: v("fin"),
          depend_de: v("depend_de"),
          priorite: (v("priorite") ?? "Normale") as (typeof PRIORITES)[number],
          assigne_profil_id: v("assigne_profil_id"),
          assigne_sous_traitant_id: v("assigne_sous_traitant_id"),
          checklist,
        },
        tache?.id,
      );
      if (r.ok) {
        toast.success(r.message);
        onFermer();
      } else toast.error(r.message);
    });
  }

  return (
    <>
      <SheetHeader>
        <SheetTitle>{tache ? tache.titre : "Nouvelle tâche"}</SheetTitle>
        <SheetDescription>
          {tache ? `${tache.statut} · ${date(tache.debut)} → ${date(tache.fin)}` : "Elle apparaîtra dans le planning dès qu'elle a des dates."}
        </SheetDescription>
      </SheetHeader>
      <div className="grid gap-5 px-4 pb-6">
        {tache && (
          <>
            <fieldset className="grid gap-1.5">
              <legend className="mb-1.5 text-sm font-medium">Statut</legend>
              <div className="grid grid-cols-2 gap-2">
                {STATUTS_TACHE.map((s) => (
                  <button
                    key={s}
                    type="button"
                    aria-pressed={tache.statut === s}
                    disabled={enCours}
                    onClick={() => {
                      onStatut(tache.id, s);
                      if (s === "Terminée") setAvancement(100);
                      onFermer();
                    }}
                    className={cn("min-h-11 rounded-lg border text-sm font-medium", tache.statut === s ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-accent")}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </fieldset>
            <div className="grid gap-1.5">
              <span className="flex justify-between text-sm font-medium">
                Avancement <span className="chiffres">{avancement} %</span>
              </span>
              <div onPointerUp={() => enregistrerAvancement(avancement)} onKeyUp={() => enregistrerAvancement(avancement)}>
                <Curseur libelle="Avancement de la tâche" valeur={avancement} min={0} max={100} pas={5} onValeur={setAvancement} disabled={enCours} />
              </div>
            </div>
          </>
        )}

        <fieldset className="grid gap-1.5">
          <legend className="mb-1.5 text-sm font-medium">Checklist {resumeChecklist(checklist) && `(${resumeChecklist(checklist)})`}</legend>
          {checklist.length === 0 && <p className="text-sm text-muted-foreground">Aucun point à vérifier.</p>}
          <ul className="grid gap-1">
            {checklist.map((e, i) => (
              <li key={`${i}-${e.texte}`} className="flex items-center gap-2">
                <label className="flex min-h-11 flex-1 items-center gap-3 rounded-lg px-1 text-sm hover:bg-accent">
                  <input type="checkbox" checked={e.fait} onChange={() => cocher(i)} disabled={enCours} className="size-5 accent-primary" />
                  <span className={cn(e.fait && "text-muted-foreground line-through")}>{e.texte}</span>
                </label>
                {direction && (
                  <Button type="button" variant="ghost" size="icon" aria-label={`Retirer « ${e.texte} »`} onClick={() => setChecklist((c) => c.filter((_, j) => j !== i))}>
                    <Trash2 className="size-4" aria-hidden="true" />
                  </Button>
                )}
              </li>
            ))}
          </ul>
          {direction && (
            <div className="flex gap-2">
              <Input
                value={nouvelElement}
                onChange={(e) => setNouvelElement(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && nouvelElement.trim()) {
                    e.preventDefault();
                    setChecklist((c) => [...c, { texte: nouvelElement.trim(), fait: false }]);
                    setNouvelElement("");
                  }
                }}
                placeholder="Nouveau point à vérifier"
                aria-label="Nouveau point de checklist"
                maxLength={200}
                className={CLASSE_CHAMP}
              />
              <Button
                type="button"
                variant="outline"
                className="h-11 lg:h-10"
                onClick={() => {
                  if (!nouvelElement.trim()) return;
                  setChecklist((c) => [...c, { texte: nouvelElement.trim(), fait: false }]);
                  setNouvelElement("");
                }}
              >
                Ajouter
              </Button>
            </div>
          )}
        </fieldset>

        {direction && (
          <form onSubmit={envoyer} className="grid gap-3 border-t pt-4">
            <Champ libelle="Titre" htmlFor="t-titre">
              <Input id="t-titre" name="titre" required defaultValue={tache?.titre} maxLength={140} className={CLASSE_CHAMP} />
            </Champ>
            <div className="grid grid-cols-2 gap-3">
              <Champ libelle="Lot" htmlFor="t-lot">
                <SelectNatif id="t-lot" name="lot_id" defaultValue={tache?.lot_id ?? ""}>
                  <option value="">—</option>
                  {lots.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.nom}
                    </option>
                  ))}
                </SelectNatif>
              </Champ>
              <Champ libelle="Pièce ou zone" htmlFor="t-zone">
                <Input id="t-zone" name="zone" defaultValue={tache?.zone ?? ""} maxLength={80} className={CLASSE_CHAMP} />
              </Champ>
              <Champ libelle="Début" htmlFor="t-debut">
                <Input id="t-debut" name="debut" type="date" defaultValue={tache?.debut ?? ""} className={CLASSE_CHAMP} />
              </Champ>
              <Champ libelle="Fin" htmlFor="t-fin">
                <Input id="t-fin" name="fin" type="date" defaultValue={tache?.fin ?? ""} className={CLASSE_CHAMP} />
              </Champ>
              <Champ libelle="Après la tâche" htmlFor="t-dep">
                <SelectNatif id="t-dep" name="depend_de" defaultValue={tache?.depend_de ?? ""}>
                  <option value="">—</option>
                  {taches
                    .filter((t) => t.id !== tache?.id)
                    .map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.titre}
                      </option>
                    ))}
                </SelectNatif>
              </Champ>
              <Champ libelle="Priorité" htmlFor="t-prio">
                <SelectNatif id="t-prio" name="priorite" defaultValue={tache?.priorite ?? "Normale"}>
                  {PRIORITES.map((p) => (
                    <option key={p}>{p}</option>
                  ))}
                </SelectNatif>
              </Champ>
              <Champ libelle="Équipe interne" htmlFor="t-profil">
                <SelectNatif id="t-profil" name="assigne_profil_id" defaultValue={tache?.assigne_profil_id ?? ""}>
                  <option value="">—</option>
                  {personnes.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nom}
                    </option>
                  ))}
                </SelectNatif>
              </Champ>
              <Champ libelle="Sous-traitant" htmlFor="t-st">
                <SelectNatif id="t-st" name="assigne_sous_traitant_id" defaultValue={tache?.assigne_sous_traitant_id ?? ""}>
                  <option value="">—</option>
                  {sousTraitants.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.nom}
                    </option>
                  ))}
                </SelectNatif>
              </Champ>
            </div>
            <Champ libelle="Description" htmlFor="t-desc">
              <Textarea id="t-desc" name="description" defaultValue={tache?.description ?? ""} rows={3} maxLength={2000} className="text-base lg:text-sm" />
            </Champ>
            <Button type="submit" className="h-11" disabled={enCours}>
              {enCours ? "Enregistrement…" : tache ? "Enregistrer la tâche" : "Créer la tâche"}
            </Button>
          </form>
        )}
      </div>
    </>
  );
}
