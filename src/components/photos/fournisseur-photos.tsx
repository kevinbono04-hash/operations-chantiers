"use client";

import { CloudOff, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { toast } from "sonner";
import { DetailsPhoto } from "@/components/photos/details-photo";
import { type CiblePhoto, compresserPhoto, type EnvoiPhoto, envoyerPhoto, fileAttente } from "@/lib/photos-navigateur";
import { createClient } from "@/lib/supabase/client";

// Prise de photo en deux gestes, depuis n'importe quel écran : « + » puis
// « Photo » (ou le bouton géant de l'exécution) ouvre l'appareil photo ; la
// photo part aussitôt, ou attend le réseau dans le téléphone.

type ContextePhotos = {
  cibles: CiblePhoto[];
  cible: CiblePhoto | null;
  choisirCible: (c: CiblePhoto) => void;
  /** Doit être appelé directement dans le clic (exigence de Safari sur iPhone). */
  prendrePhoto: (c?: CiblePhoto) => void;
  enAttente: number;
};

const Contexte = createContext<ContextePhotos | null>(null);
const CLE_CIBLE = "photo:cible";
const EVENEMENT_CIBLE = "photo:cible";

// Le dernier chantier choisi est retenu dans le téléphone (localStorage).
function abonner(rappel: () => void) {
  window.addEventListener(EVENEMENT_CIBLE, rappel);
  window.addEventListener("storage", rappel);
  return () => {
    window.removeEventListener(EVENEMENT_CIBLE, rappel);
    window.removeEventListener("storage", rappel);
  };
}
function lireChoix(): string | null {
  try {
    return localStorage.getItem(CLE_CIBLE);
  } catch {
    return null;
  }
}

export function usePhotos(): ContextePhotos {
  const c = useContext(Contexte);
  if (!c) throw new Error("usePhotos hors de FournisseurPhotos");
  return c;
}

/** Une page (fiche chantier, tâche) propose sa propre cible par défaut. */
export function useCiblePhoto(objetId: string | null | undefined) {
  const { cibles, choisirCible } = usePhotos();
  useEffect(() => {
    const c = cibles.find((x) => x.objetId === objetId);
    if (c) choisirCible(c);
  }, [objetId, cibles, choisirCible]);
}

export function FournisseurPhotos({ cibles, children }: { cibles: CiblePhoto[]; children: React.ReactNode }) {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const champ = useRef<HTMLInputElement>(null);
  const cibleDuClic = useRef<CiblePhoto | null>(null);
  const envoiEnCours = useRef(false);
  const choix = useSyncExternalStore(abonner, lireChoix, () => null);
  const cible = cibles.find((c) => c.objetId === choix) ?? cibles[0] ?? null;
  const [enAttente, setEnAttente] = useState(0);
  const [traitement, setTraitement] = useState(false);
  const [details, setDetails] = useState<{ id: string; libelle: string } | null>(null);

  const choisirCible = useCallback((c: CiblePhoto) => {
    try {
      if (localStorage.getItem(CLE_CIBLE) === c.objetId) return;
      localStorage.setItem(CLE_CIBLE, c.objetId);
    } catch {
      // Navigation privée : on ne retient simplement pas le choix.
    }
    window.dispatchEvent(new Event(EVENEMENT_CIBLE));
  }, []);

  const viderFile = useCallback(async () => {
    if (envoiEnCours.current || typeof indexedDB === "undefined") return;
    envoiEnCours.current = true;
    let envoyees = 0;
    try {
      const envois = await fileAttente.lister();
      for (const e of envois.sort((a, b) => a.prisLe.localeCompare(b.prisLe))) {
        const r = await envoyerPhoto(supabase, e);
        if (r.etat === "hors-ligne") break;
        if (r.etat === "refusee") {
          await fileAttente.ajouter({ ...e, erreur: r.message });
          toast.error(`${r.message} (${e.libelle})`);
          continue;
        }
        await fileAttente.retirer(e.id);
        envoyees += 1;
        toast.success(`Photo envoyée · ${e.libelle}`, {
          action: { label: "Détails", onClick: () => setDetails({ id: e.id, libelle: e.libelle }) },
        });
      }
    } catch {
      toast.error("La file des photos est illisible sur cet appareil.");
    } finally {
      envoiEnCours.current = false;
      setEnAttente((await fileAttente.lister().catch(() => [])).length);
      if (envoyees > 0) router.refresh();
    }
  }, [supabase, router]);

  useEffect(() => {
    void viderFile();
    const relancer = () => void viderFile();
    const visible = () => document.visibilityState === "visible" && void viderFile();
    window.addEventListener("online", relancer);
    document.addEventListener("visibilitychange", visible);
    return () => {
      window.removeEventListener("online", relancer);
      document.removeEventListener("visibilitychange", visible);
    };
  }, [viderFile]);

  const prendrePhoto = useCallback(
    (c?: CiblePhoto) => {
      const choisie = c ?? cible;
      if (!choisie) {
        toast.info("Aucun chantier en cours sur lequel envoyer une photo.");
        return;
      }
      cibleDuClic.current = choisie;
      champ.current?.click();
    },
    [cible],
  );

  async function photosChoisies(fichiers: FileList | null) {
    const c = cibleDuClic.current;
    if (!fichiers?.length || !c) return;
    setTraitement(true);
    try {
      for (const fichier of Array.from(fichiers)) {
        const { photo, miniature } = await compresserPhoto(fichier);
        const envoi: EnvoiPhoto = { ...c, id: crypto.randomUUID(), photo, miniature, prisLe: new Date().toISOString() };
        await fileAttente.ajouter(envoi);
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Photo illisible.");
    } finally {
      setTraitement(false);
      if (champ.current) champ.current.value = "";
    }
    if (!navigator.onLine) {
      setEnAttente((await fileAttente.lister()).length);
      toast.info("Pas de réseau : la photo est gardée dans le téléphone et partira toute seule.");
      return;
    }
    await viderFile();
  }

  const valeur = useMemo(
    () => ({ cibles, cible, choisirCible, prendrePhoto, enAttente }),
    [cibles, cible, choisirCible, prendrePhoto, enAttente],
  );

  return (
    <Contexte.Provider value={valeur}>
      {children}
      <input
        ref={champ}
        type="file"
        accept="image/*"
        capture="environment"
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        data-testid="champ-photo"
        onChange={(e) => void photosChoisies(e.currentTarget.files)}
      />
      {(traitement || enAttente > 0) && (
        <button
          type="button"
          onClick={() => void viderFile()}
          className="fixed right-3 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-40 flex min-h-11 items-center gap-2 rounded-full border bg-background px-4 text-sm font-medium shadow-lg lg:bottom-6"
        >
          {traitement ? (
            <>
              <Loader2 className="size-4 animate-spin" aria-hidden="true" /> Préparation de la photo…
            </>
          ) : (
            <>
              <CloudOff className="size-4 text-amber-600" aria-hidden="true" />
              {enAttente} photo{enAttente > 1 ? "s" : ""} en attente · réessayer
            </>
          )}
        </button>
      )}
      <DetailsPhoto photo={details} onFermer={() => setDetails(null)} />
    </Contexte.Provider>
  );
}
