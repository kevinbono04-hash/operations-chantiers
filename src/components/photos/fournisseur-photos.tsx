"use client";

import { CloudOff, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { toast } from "sonner";
import { DetailsPhoto } from "@/components/photos/details-photo";
import { type CiblePhoto, compresserPhoto, datePhoto, type EnvoiPhoto, envoyerPhoto, fileAttente } from "@/lib/photos-navigateur";
import { createClient } from "@/lib/supabase/client";

// Prise de photo en deux gestes, depuis n'importe quel écran : « + » puis
// « Photo » (ou le bouton géant de l'exécution) ouvre l'appareil photo ;
// « Photothèque » ouvre l'app Photos pour en choisir plusieurs. Les photos
// partent aussitôt, ou attendent le réseau dans le téléphone.

type ContextePhotos = {
  cibles: CiblePhoto[];
  cible: CiblePhoto | null;
  choisirCible: (c: CiblePhoto) => void;
  /** Doit être appelé directement dans le clic (exigence de Safari sur iPhone). */
  prendrePhoto: (c?: CiblePhoto) => void;
  /** Idem, mais ouvre la photothèque (plusieurs photos à la fois). */
  choisirPhotos: (c?: CiblePhoto) => void;
  /** Fichiers déposés (glisser-déposer sur ordinateur). */
  ajouterFichiers: (fichiers: File[], c: CiblePhoto) => Promise<void>;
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
  const champPhototheque = useRef<HTMLInputElement>(null);
  const cibleDuClic = useRef<CiblePhoto | null>(null);
  const envoiEnCours = useRef(false);
  const choix = useSyncExternalStore(abonner, lireChoix, () => null);
  const cible = cibles.find((c) => c.objetId === choix) ?? cibles[0] ?? null;
  const [enAttente, setEnAttente] = useState(0);
  const [traitement, setTraitement] = useState(false);
  const [details, setDetails] = useState<{
    id: string;
    libelle: string;
  } | null>(null);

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
    const parCible = new Map<string, { libelle: string; ids: string[]; details: boolean }>();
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
        const groupe = parCible.get(e.objetId) ?? {
          libelle: e.libelle,
          ids: [],
          details: e.objetType === "chantier" || e.objetType === "tache",
        };
        groupe.ids.push(e.id);
        parCible.set(e.objetId, groupe);
      }
    } catch {
      toast.error("La file des photos est illisible sur cet appareil.");
    } finally {
      // Un seul message par cible, même pour vingt photos choisies d'un coup.
      for (const { libelle, ids, details } of parCible.values()) {
        const seule = ids.length === 1 ? ids[0] : undefined;
        toast.success(seule ? `Photo envoyée · ${libelle}` : `${ids.length} photos envoyées · ${libelle}`, {
          action:
            seule && details
              ? {
                  label: "Détails",
                  onClick: () => setDetails({ id: seule, libelle }),
                }
              : undefined,
        });
      }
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

  const ouvrir = useCallback(
    (entree: HTMLInputElement | null, c?: CiblePhoto) => {
      const choisie = c ?? cible;
      if (!choisie) {
        toast.info("Aucun chantier en cours sur lequel envoyer une photo.");
        return;
      }
      cibleDuClic.current = choisie;
      entree?.click();
    },
    [cible],
  );
  const prendrePhoto = useCallback((c?: CiblePhoto) => ouvrir(champ.current, c), [ouvrir]);
  const choisirPhotos = useCallback((c?: CiblePhoto) => ouvrir(champPhototheque.current, c), [ouvrir]);

  const ajouterFichiers = useCallback(
    async (tous: File[], c: CiblePhoto) => {
      const fichiers = tous.filter((f) => f.type.startsWith("image/") || f.type === "");
      if (!fichiers.length) return;
      const { libelle, dossier, objetType, objetId, chantierRef, typeMedia } = c;
      setTraitement(true);
      let illisibles = 0;
      try {
        for (const fichier of fichiers) {
          try {
            const [{ photo, miniature }, prisLe] = await Promise.all([compresserPhoto(fichier), datePhoto(fichier)]);
            const envoi: EnvoiPhoto = {
              libelle,
              dossier,
              objetType,
              objetId,
              chantierRef,
              typeMedia,
              id: crypto.randomUUID(),
              photo,
              miniature,
              prisLe,
            };
            await fileAttente.ajouter(envoi);
          } catch {
            illisibles += 1;
          }
        }
      } finally {
        setTraitement(false);
      }
      if (illisibles > 0) toast.error(illisibles > 1 ? `${illisibles} photos illisibles, ignorées.` : "Photo illisible, ignorée.");
      if (!navigator.onLine) {
        setEnAttente((await fileAttente.lister()).length);
        toast.info("Pas de réseau : les photos sont gardées dans le téléphone et partiront toutes seules.");
        return;
      }
      await viderFile();
    },
    [viderFile],
  );

  function photosChoisies(entree: HTMLInputElement) {
    const fichiers = Array.from(entree.files ?? []);
    entree.value = "";
    if (cibleDuClic.current) void ajouterFichiers(fichiers, cibleDuClic.current);
  }

  const valeur = useMemo(
    () => ({
      cibles,
      cible,
      choisirCible,
      prendrePhoto,
      choisirPhotos,
      ajouterFichiers,
      enAttente,
    }),
    [cibles, cible, choisirCible, prendrePhoto, choisirPhotos, ajouterFichiers, enAttente],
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
        onChange={(e) => photosChoisies(e.currentTarget)}
      />
      <input
        ref={champPhototheque}
        type="file"
        accept="image/*"
        multiple
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        data-testid="champ-phototheque"
        onChange={(e) => photosChoisies(e.currentTarget)}
      />
      {(traitement || enAttente > 0) && (
        <button
          type="button"
          onClick={() => void viderFile()}
          className="fixed right-3 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-40 flex min-h-11 items-center gap-2 rounded-full border bg-background px-4 text-sm font-medium shadow-lg lg:bottom-6"
        >
          {traitement ? (
            <>
              <Loader2 className="size-4 animate-spin" aria-hidden="true" /> Préparation des photos…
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
