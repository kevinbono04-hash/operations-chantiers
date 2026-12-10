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
import { ArrowRightLeft, Hourglass } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useOptimistic, useState, useTransition } from "react";
import { toast } from "sonner";
import { changerEtapeLead } from "@/app/actions/renovation";
import { Pastille, TON_ETAPE_LEAD } from "@/components/commun/pastille";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { euros, pourcent } from "@/lib/format";
import { ETAPES_LEAD } from "@/lib/renovation";
import { cn } from "@/lib/utils";
import { DialoguePerte } from "./dialogue-perte";

export type CarteLead = {
  id: string;
  ref: string;
  besoin: string | null;
  client: string | null;
  ville: string | null;
  etape: string;
  devisHt: number | null;
  margePct: number | null;
  margePonderee: number | null;
  budget: string | null;
  /** Heures restantes avant l'envoi attendu du devis (négatif : en retard). */
  heuresDevis: number | null;
};

const flechesColonnes: KeyboardCoordinateGetter = (evenement, { currentCoordinates }) => {
  const colonne = document.querySelector("[data-colonne-kanban]");
  const pas = (colonne?.getBoundingClientRect().width ?? 260) + 12;
  if (evenement.code === "ArrowRight") return { ...currentCoordinates, x: currentCoordinates.x + pas };
  if (evenement.code === "ArrowLeft") return { ...currentCoordinates, x: currentCoordinates.x - pas };
  return undefined;
};

export function KanbanLeads({ leads, margeMin }: { leads: CarteLead[]; margeMin: number | null }) {
  const router = useRouter();
  const [, demarrer] = useTransition();
  const [affiches, deplacerAffiche] = useOptimistic(leads, (etat, m: { id: string; etape: string }) =>
    etat.map((l) => (l.id === m.id ? { ...l, etape: m.etape } : l)),
  );
  const [saisie, setSaisie] = useState<string | null>(null);
  const [perte, setPerte] = useState<string | null>(null);
  const capteurs = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 220, tolerance: 8 },
    }),
    useSensor(KeyboardSensor, { coordinateGetter: flechesColonnes }),
  );
  const parId = (id: string | number) => affiches.find((l) => l.id === id);

  function deplacer(id: string, etape: string, motif?: string) {
    const lead = parId(id);
    if (!lead || lead.etape === etape) return;
    if (etape === "Perdu" && motif === undefined) {
      setPerte(id);
      return;
    }
    demarrer(async () => {
      deplacerAffiche({ id, etape });
      const r = await changerEtapeLead(id, etape, motif);
      if (!r.ok) toast.error(r.message);
      else if (r.ref)
        toast.success(r.message, {
          action: {
            label: "Ouvrir",
            onClick: () => router.push(`/chantiers/${r.ref}`),
          },
        });
      else toast.success(`${lead.ref} : ${etape}.`);
    });
  }

  function finGlisser(e: DragEndEvent) {
    setSaisie(null);
    const etape = e.over?.id;
    if (typeof etape === "string" && (ETAPES_LEAD as readonly string[]).includes(etape)) deplacer(String(e.active.id), etape);
  }

  const nom = (id: string | number) => parId(id)?.ref ?? "Le lead";
  const annonces: Announcements = {
    onDragStart: ({ active }) => `${nom(active.id)} saisi.`,
    onDragOver: ({ active, over }) => (over ? `${nom(active.id)} au-dessus de « ${over.id} ».` : `${nom(active.id)} hors des colonnes.`),
    onDragEnd: ({ active, over }) => (over ? `${nom(active.id)} déposé dans « ${over.id} ».` : `${nom(active.id)} reposé à sa place.`),
    onDragCancel: ({ active }) => `Déplacement de ${nom(active.id)} annulé.`,
  };
  const carteSaisie = saisie ? parId(saisie) : undefined;

  return (
    <>
      <DndContext
        id="kanban-leads"
        sensors={capteurs}
        accessibility={{
          announcements: annonces,
          screenReaderInstructions: {
            draggable:
              "Espace ou Entrée pour saisir le lead, flèches gauche et droite pour changer d'étape, Espace ou Entrée pour le déposer, Échap pour annuler.",
          },
        }}
        onDragStart={(e) => setSaisie(String(e.active.id))}
        onDragCancel={() => setSaisie(null)}
        onDragEnd={finGlisser}
      >
        <div
          className="relative -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-4 lg:mx-0 lg:snap-none lg:px-0"
          role="region"
          aria-label="Leads par étape"
          tabIndex={-1}
        >
          {ETAPES_LEAD.map((etape) => {
            const cartes = affiches.filter((l) => l.etape === etape);
            return (
              <Colonne key={etape} etape={etape} cartes={cartes}>
                {cartes.map((l) => (
                  <Carte key={l.id} lead={l} margeMin={margeMin} onDeplacer={deplacer} />
                ))}
              </Colonne>
            );
          })}
        </div>
        <DragOverlay dropAnimation={null}>
          {carteSaisie ? <ContenuCarte lead={carteSaisie} margeMin={margeMin} className="rotate-1 shadow-lg ring-2 ring-primary" /> : null}
        </DragOverlay>
      </DndContext>
      <DialoguePerte
        ouvert={perte !== null}
        onFermer={() => setPerte(null)}
        onConfirmer={(motif) => {
          const id = perte;
          setPerte(null);
          if (id) deplacer(id, "Perdu", motif);
        }}
      />
    </>
  );
}

function Colonne({ etape, cartes, children }: { etape: string; cartes: CarteLead[]; children: React.ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id: etape });
  const ponderee = cartes.reduce((s, l) => s + (l.margePonderee ?? 0), 0);
  return (
    <section
      data-colonne-kanban
      aria-label={`${etape} : ${cartes.length} lead${cartes.length > 1 ? "s" : ""}`}
      className="flex w-[80vw] max-w-72 shrink-0 snap-start flex-col sm:w-60"
    >
      <header className="mb-2 flex items-center justify-between gap-2 px-1">
        <div className="flex min-w-0 items-center gap-2">
          <Pastille ton={TON_ETAPE_LEAD[etape]}>{etape}</Pastille>
          <span className="chiffres text-xs text-muted-foreground">{cartes.length}</span>
        </div>
        {ponderee !== 0 && etape !== "Perdu" && (
          <span className="chiffres truncate text-xs text-muted-foreground" title="Marge pondérée de la colonne">
            <span className="sr-only">Marge pondérée : </span>
            {euros(ponderee)}
          </span>
        )}
      </header>
      <div
        ref={setNodeRef}
        className={cn(
          "flex min-h-28 flex-1 flex-col gap-2 rounded-xl border border-transparent bg-muted/50 p-2 transition-colors",
          isOver && "border-primary bg-primary/5",
        )}
      >
        {children}
        {cartes.length === 0 && <p className="m-auto px-2 py-4 text-center text-xs text-muted-foreground">Aucun lead</p>}
      </div>
    </section>
  );
}

function Carte({ lead, margeMin, onDeplacer }: { lead: CarteLead; margeMin: number | null; onDeplacer: (id: string, etape: string) => void }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: lead.id,
  });
  const garderClavier = {
    onKeyDown: (e: React.KeyboardEvent) => e.stopPropagation(),
  };
  return (
    <div
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      role="group"
      aria-pressed={undefined}
      aria-roledescription="carte déplaçable"
      aria-label={`${lead.ref} ${lead.besoin ?? ""}`.trim()}
      data-testid={`carte-${lead.ref}`}
      className={cn("touch-manipulation rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/50", isDragging && "opacity-40")}
    >
      <ContenuCarte
        lead={lead}
        margeMin={margeMin}
        lien={
          <Link href={`/renovation/${lead.ref}`} draggable={false} className="after:absolute after:inset-0" {...garderClavier}>
            {lead.ref}
            {lead.besoin ? ` · ${lead.besoin}` : ""}
          </Link>
        }
        menu={
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="relative z-10 -mt-1 -mr-1 size-8 shrink-0"
                aria-label={`Changer l'étape de ${lead.ref}`}
                onMouseDown={(e) => e.stopPropagation()}
                onTouchStart={(e) => e.stopPropagation()}
                {...garderClavier}
              >
                <ArrowRightLeft className="size-4" aria-hidden="true" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="max-h-80 w-56">
              <DropdownMenuLabel>Déplacer vers…</DropdownMenuLabel>
              <DropdownMenuSeparator />
              {ETAPES_LEAD.filter((e) => e !== lead.etape).map((e) => (
                <DropdownMenuItem key={e} onSelect={() => onDeplacer(lead.id, e)}>
                  {e}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        }
      />
    </div>
  );
}

/** Pastille du compte à rebours : temps restant pour envoyer le devis après la visite. */
export function CompteARebours({ heures }: { heures: number }) {
  const texte = heures < 0 ? `Devis en retard de ${Math.abs(heures)} h` : `Devis attendu sous ${heures} h`;
  return (
    <Pastille ton={heures < 0 ? "danger" : heures <= 24 ? "alerte" : "info"} className="chiffres gap-1">
      <Hourglass className="size-3" aria-hidden="true" />
      {texte}
    </Pastille>
  );
}

function ContenuCarte({
  lead,
  margeMin,
  lien,
  menu,
  className,
}: {
  lead: CarteLead;
  margeMin: number | null;
  lien?: React.ReactNode;
  menu?: React.ReactNode;
  className?: string;
}) {
  const sousSeuil = lead.margePct !== null && margeMin !== null && lead.margePct < margeMin;
  return (
    <article className={cn("relative rounded-lg border bg-card p-3 text-sm shadow-xs", className)}>
      <div className="flex items-start justify-between gap-1">
        <h3 className="line-clamp-2 min-w-0 font-medium">{lien ?? `${lead.ref}${lead.besoin ? ` · ${lead.besoin}` : ""}`}</h3>
        {menu}
      </div>
      <p className="mt-0.5 truncate text-xs text-muted-foreground">{[lead.client, lead.ville].filter(Boolean).join(" · ") || "—"}</p>
      {lead.devisHt !== null ? (
        <div className="chiffres mt-2.5 flex items-center justify-between gap-2">
          <span className="font-medium">{euros(lead.devisHt)} HT</span>
          {lead.margePct !== null && <Pastille ton={sousSeuil ? "danger" : "bon"}>{pourcent(lead.margePct)}</Pastille>}
        </div>
      ) : (
        lead.budget && <p className="chiffres mt-2.5 text-xs text-muted-foreground">Budget estimé {lead.budget}</p>
      )}
      {lead.heuresDevis !== null && (
        <div className="mt-2">
          <CompteARebours heures={lead.heuresDevis} />
        </div>
      )}
    </article>
  );
}
