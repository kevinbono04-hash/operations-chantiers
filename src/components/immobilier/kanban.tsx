"use client";

import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
  type KeyboardCoordinateGetter,
} from "@dnd-kit/core";
import { ArrowRightLeft, CalendarClock, ClipboardCheck } from "lucide-react";
import Link from "next/link";
import { useOptimistic, useState, useTransition } from "react";
import { toast } from "sonner";
import { changerStatut } from "@/app/actions/operations";
import { Point } from "@/components/commun/point";
import { Pastille, TON_ETAPE_OPERATION } from "@/components/commun/pastille";
import { PastilleSociete } from "@/components/coque/selecteur-societe";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { date, euros, initiales, pourcent } from "@/lib/format";
import {
  ETAPES_OPERATION,
  estEtapeOperation,
  etapeOperation,
  JALONS_STATUT,
  libelleEtapeJalon,
  NOMS_ETAPES,
  statutPourEtape,
  STATUTS_DIRECTION,
  type EtapeOperation,
  type StatutOperation,
} from "@/lib/operations";
import type { Societe } from "@/lib/societes";
import { cn } from "@/lib/utils";
import { DialogueAbandon } from "./changer-statut";

export type CarteOperation = {
  id: string;
  ref: string;
  titre: string | null;
  ville: string | null;
  type: string | null;
  statut: string;
  societe?: Pick<Societe, "nom" | "nom_court" | "couleur"> | null;
  modele?: string | null;
  benefice: number | null;
  marge_pct: number | null;
  responsable: string | null;
  echeance: string | null;
  nb_verifications: number;
  nb_verifications_faites: number;
  nb_verifications_probleme: number;
  /** Lien temporaire vers la photo de couverture (miniature), s'il y en a une. */
  photo?: string | null;
};

/** Flèches gauche / droite : une colonne à la fois (le déplacement au clavier). */
const flechesColonnes: KeyboardCoordinateGetter = (evenement, { currentCoordinates }) => {
  const colonne = document.querySelector("[data-colonne-kanban]");
  const pas = (colonne?.getBoundingClientRect().width ?? 280) + 12;
  if (evenement.code === "ArrowRight") return { ...currentCoordinates, x: currentCoordinates.x + pas };
  if (evenement.code === "ArrowLeft") return { ...currentCoordinates, x: currentCoordinates.x - pas };
  return undefined;
};

const INSTRUCTIONS =
  "Pour déplacer une opération : Espace ou Entrée pour la saisir, flèches gauche et droite pour changer d'étape, " +
  "Espace ou Entrée pour la déposer, Échap pour annuler.";

export function Kanban({
  operations,
  estDirection,
  margeMin,
}: {
  operations: CarteOperation[];
  estDirection: boolean;
  margeMin: number | null;
}) {
  const [, demarrer] = useTransition();
  const [affichees, deplacerAffichee] = useOptimistic(operations, (etat, m: { id: string; statut: string }) =>
    etat.map((o) => (o.id === m.id ? { ...o, statut: m.statut } : o)),
  );
  const [saisie, setSaisie] = useState<string | null>(null);
  const [abandon, setAbandon] = useState<string | null>(null);
  const capteurs = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    // Appui long sur téléphone : le glissement simple fait toujours défiler la page.
    useSensor(TouchSensor, {
      activationConstraint: { delay: 220, tolerance: 8 },
    }),
    useSensor(KeyboardSensor, { coordinateGetter: flechesColonnes }),
  );

  const parId = (id: string | number) => affichees.find((o) => o.id === id);

  function deplacer(id: string, statut: StatutOperation, motif?: string) {
    const op = parId(id);
    if (!op || op.statut === statut) return;
    if (!estDirection && STATUTS_DIRECTION.includes(statut)) {
      toast.error(`Seule la direction peut passer une opération en « ${statut} ».`);
      return;
    }
    if (statut === "Abandonné" && motif === undefined) {
      setAbandon(id);
      return;
    }
    demarrer(async () => {
      deplacerAffichee({ id, statut });
      const r = await changerStatut(id, statut, motif);
      if (r.ok) toast.success(`${op.ref} : ${libelleEtapeJalon(statut)}.`);
      else toast.error(r.message);
    });
  }

  /** Dépôt dans une étape : le statut d'entrée de l'étape, sauf si l'opération y est déjà. */
  function deposer(id: string, etape: EtapeOperation) {
    const op = parId(id);
    if (!op || etapeOperation(op.statut) === etape) return;
    deplacer(id, statutPourEtape(etape, op.statut));
  }

  function finGlisser(e: DragEndEvent) {
    setSaisie(null);
    const etape = e.over?.id;
    if (typeof etape === "string" && estEtapeOperation(etape)) deposer(String(e.active.id), etape);
  }

  const nomCarte = (id: string | number) => {
    const o = parId(id);
    return o ? `${o.ref} ${o.titre ?? ""}`.trim() : "L'opération";
  };
  const annonces: Announcements = {
    onDragStart: ({ active }) => `${nomCarte(active.id)} saisie.`,
    onDragOver: ({ active, over }) =>
      over ? `${nomCarte(active.id)} au-dessus de « ${over.id} ».` : `${nomCarte(active.id)} hors des colonnes.`,
    onDragEnd: ({ active, over }) =>
      over ? `${nomCarte(active.id)} déposée dans « ${over.id} ».` : `${nomCarte(active.id)} reposée à sa place.`,
    onDragCancel: ({ active }) => `Déplacement de ${nomCarte(active.id)} annulé.`,
  };
  const carteSaisie = saisie ? parId(saisie) : undefined;

  return (
    <>
      <DndContext
        id="kanban-immobilier"
        sensors={capteurs}
        accessibility={{
          announcements: annonces,
          screenReaderInstructions: { draggable: INSTRUCTIONS },
        }}
        onDragStart={(e) => setSaisie(String(e.active.id))}
        onDragCancel={() => setSaisie(null)}
        onDragEnd={finGlisser}
      >
        <div
          className="relative -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-4 lg:mx-0 lg:snap-none lg:px-0"
          aria-label="Opérations par étape"
          role="region"
          tabIndex={-1}
        >
          {NOMS_ETAPES.map((etape) => {
            const cartes = affichees.filter((o) => etapeOperation(o.statut) === etape);
            const entree = statutPourEtape(etape, "");
            return (
              <Colonne
                key={etape}
                etape={etape}
                cartes={cartes}
                reservee={!estDirection && STATUTS_DIRECTION.includes(entree)}
                enGlisse={saisie !== null}
              >
                {cartes.map((o) => (
                  <Carte key={o.id} op={o} margeMin={margeMin} estDirection={estDirection} onDeplacer={deplacer} onDeposer={deposer} />
                ))}
              </Colonne>
            );
          })}
        </div>
        <DragOverlay dropAnimation={null}>
          {carteSaisie ? <ContenuCarte op={carteSaisie} margeMin={margeMin} className="rotate-1 shadow-lg ring-2 ring-primary" /> : null}
        </DragOverlay>
      </DndContext>
      <DialogueAbandon
        ouvert={abandon !== null}
        onFermer={() => setAbandon(null)}
        onConfirmer={(motif) => {
          const id = abandon;
          setAbandon(null);
          if (id) deplacer(id, "Abandonné", motif);
        }}
      />
    </>
  );
}

function Colonne({
  etape,
  cartes,
  reservee,
  enGlisse,
  children,
}: {
  etape: EtapeOperation;
  cartes: CarteOperation[];
  reservee: boolean;
  enGlisse: boolean;
  children: React.ReactNode;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: etape });
  const total = cartes.reduce((s, o) => s + (o.benefice ?? 0), 0);
  const passage = ETAPES_OPERATION.find((e) => e.nom === etape)?.passage;
  const abandon = etape === "Abandonnée";
  return (
    <section
      data-colonne-kanban
      aria-label={`${etape} : ${cartes.length} opération${cartes.length > 1 ? "s" : ""}`}
      className={cn("flex w-[80vw] max-w-72 shrink-0 snap-start flex-col sm:w-64", abandon && "sm:w-52")}
    >
      <header className="mb-2 px-1">
       <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <Pastille ton={TON_ETAPE_OPERATION[etape]}>{etape}</Pastille>
          <span className="chiffres text-xs text-muted-foreground">{cartes.length}</span>
        </div>
        {total !== 0 && (
          <span className="chiffres truncate text-xs text-muted-foreground" title="Bénéfice prévu cumulé">
            <span className="sr-only">Bénéfice prévu cumulé : </span>
            {euros(total)}
          </span>
        )}
       </div>
        {passage && <p className="mt-1 truncate text-[0.7rem] text-muted-foreground" title={`Pour passer à l'étape suivante : ${passage}`}>Suite : {passage.toLowerCase()}</p>}
      </header>
      <div
        ref={setNodeRef}
        className={cn(
          "flex min-h-28 flex-1 flex-col gap-2 rounded-xl border border-transparent bg-muted/50 p-2 transition-colors",
          isOver && !reservee && "border-primary bg-primary/5",
          isOver && reservee && "border-destructive/50 bg-destructive/5",
          enGlisse && reservee && "opacity-60",
        )}
      >
        {children}
        {cartes.length === 0 && (
          <p className="m-auto px-2 py-4 text-center text-xs text-muted-foreground">
            {reservee ? "Réservé à la direction" : abandon ? "Aucune opération abandonnée" : "Aucune opération"}
          </p>
        )}
      </div>
    </section>
  );
}

function Carte({
  op,
  margeMin,
  estDirection,
  onDeplacer,
  onDeposer,
}: {
  op: CarteOperation;
  margeMin: number | null;
  estDirection: boolean;
  onDeplacer: (id: string, statut: StatutOperation) => void;
  onDeposer: (id: string, etape: EtapeOperation) => void;
}) {
  const etapeActuelle = etapeOperation(op.statut);
  const jalons = (ETAPES_OPERATION.find((e) => e.nom === etapeActuelle)?.statuts ?? []).filter((s) => s !== op.statut);
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: op.id,
  });
  // Le lien et le menu gardent leur clavier : Entrée ouvre la fiche, pas le glisser.
  const garderClavier = {
    onKeyDown: (e: React.KeyboardEvent) => e.stopPropagation(),
  };
  return (
    <div
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      // « group » plutôt que « button » : la carte contient déjà un lien et un menu.
      role="group"
      aria-pressed={undefined}
      aria-roledescription="carte déplaçable"
      aria-label={`${op.ref} ${op.titre ?? ""}`.trim()}
      data-testid={`carte-${op.ref}`}
      className={cn(
        "touch-manipulation rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
        isDragging && "opacity-40",
      )}
    >
      <ContenuCarte
        op={op}
        margeMin={margeMin}
        lien={
          <Link href={`/immobilier/${op.ref}`} draggable={false} className="after:absolute after:inset-0" {...garderClavier}>
            {op.ref}
            {op.titre ? ` · ${op.titre}` : ""}
          </Link>
        }
        menu={
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="relative z-10 -mt-1 -mr-1 size-8 shrink-0"
                aria-label={`Changer l'étape de ${op.ref}`}
                onMouseDown={(e) => e.stopPropagation()}
                onTouchStart={(e) => e.stopPropagation()}
                {...garderClavier}
              >
                <ArrowRightLeft className="size-4" aria-hidden="true" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="max-h-96 w-60">
              {jalons.length > 0 && (
                <>
                  <DropdownMenuLabel>Jalon de l&apos;étape {etapeActuelle}</DropdownMenuLabel>
                  {jalons.map((s) => {
                    const reserve = !estDirection && STATUTS_DIRECTION.includes(s);
                    return (
                      <DropdownMenuItem key={s} disabled={reserve} onSelect={() => onDeplacer(op.id, s)}>
                        {JALONS_STATUT[s]}
                        {reserve && <span className="ml-auto text-xs text-muted-foreground">direction</span>}
                      </DropdownMenuItem>
                    );
                  })}
                  <DropdownMenuSeparator />
                </>
              )}
              <DropdownMenuLabel>Passer à l&apos;étape…</DropdownMenuLabel>
              {NOMS_ETAPES.filter((e) => e !== etapeActuelle).map((e) => {
                const reserve = !estDirection && STATUTS_DIRECTION.includes(statutPourEtape(e, op.statut));
                return (
                  <DropdownMenuItem key={e} disabled={reserve} onSelect={() => onDeposer(op.id, e)}>
                    {e}
                    {reserve && <span className="ml-auto text-xs text-muted-foreground">direction</span>}
                  </DropdownMenuItem>
                );
              })}
            </DropdownMenuContent>
          </DropdownMenu>
        }
      />
    </div>
  );
}

function ContenuCarte({
  op,
  margeMin,
  lien,
  menu,
  className,
}: {
  op: CarteOperation;
  margeMin: number | null;
  lien?: React.ReactNode;
  menu?: React.ReactNode;
  className?: string;
}) {
  const sousSeuil = op.marge_pct !== null && margeMin !== null && op.marge_pct < margeMin;
  return (
    <article className={cn("relative rounded-lg border bg-card p-3 text-sm shadow-xs", className)}>
      {op.photo && (
        // eslint-disable-next-line @next/next/no-img-element -- lien signé temporaire du bucket privé
        <img
          src={op.photo}
          alt=""
          draggable={false}
          loading="lazy"
          data-photo-operation
          className="-mx-3 -mt-3 mb-2.5 h-24 w-[calc(100%+1.5rem)] max-w-none rounded-t-lg bg-muted object-cover"
        />
      )}
      <div className="flex items-start justify-between gap-1">
        <h3 className="line-clamp-2 min-w-0 font-medium">{lien ?? `${op.ref}${op.titre ? ` · ${op.titre}` : ""}`}</h3>
        {menu}
      </div>
      <p className="mt-0.5 truncate text-xs text-muted-foreground">{[op.type, op.ville].filter(Boolean).join(" · ")}</p>
      <div className="mt-1.5 flex flex-wrap items-center gap-1">
        <PastilleSociete societe={op.societe} />
        {op.modele && op.modele !== "Achat-revente" && (
          <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[0.7rem] font-medium text-primary">{op.modele === "SPV investisseurs" ? "SPV" : "Club"}</span>
        )}
        <span className="rounded-full border px-2 py-0.5 text-[0.7rem] text-muted-foreground">{JALONS_STATUT[op.statut as StatutOperation] ?? op.statut}</span>
      </div>
      <div className="chiffres mt-2.5 flex items-center justify-between gap-2">
        <span className="font-medium">{euros(op.benefice)}</span>
        <Pastille ton={op.marge_pct === null ? "discret" : sousSeuil ? "danger" : "bon"}>{pourcent(op.marge_pct)}</Pastille>
      </div>
      <div className="mt-2.5 flex items-center justify-between gap-2 text-xs text-muted-foreground">
        <span className="flex items-center gap-2">
          <span className="chiffres flex items-center gap-1" title="Vérifications faites">
            <ClipboardCheck className="size-3.5" aria-hidden="true" />
            <span className="sr-only">Vérifications :</span>
            {op.nb_verifications_faites}/{op.nb_verifications}
          </span>
          {op.nb_verifications_probleme > 0 && (
            <span className="chiffres flex items-center gap-1 text-destructive">
              <Point className="size-3.5" />
              {op.nb_verifications_probleme}
              <span className="sr-only">problème{op.nb_verifications_probleme > 1 ? "s" : ""}</span>
            </span>
          )}
          {op.echeance && (
            <span className="chiffres flex items-center gap-1">
              <CalendarClock className="size-3.5" aria-hidden="true" />
              <span className="sr-only">Échéance :</span>
              {date(op.echeance).slice(0, 5)}
            </span>
          )}
        </span>
        {op.responsable && (
          <span
            className="flex size-6 items-center justify-center rounded-full bg-primary/10 text-[0.65rem] font-semibold text-primary"
            title={op.responsable}
          >
            <span aria-hidden="true">{initiales(op.responsable)}</span>
            <span className="sr-only">Suivi par {op.responsable}</span>
          </span>
        )}
      </div>
    </article>
  );
}
