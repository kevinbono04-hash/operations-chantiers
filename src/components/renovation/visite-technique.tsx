"use client";

import { Camera, ChevronLeft, ChevronRight, Images, Loader2, Mic, MicOff } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { conclureVisite, majPointVisite } from "@/app/actions/renovation";
import { usePhotos } from "@/components/photos/fournisseur-photos";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { CONCLUSIONS_VISITE, RISQUES } from "@/lib/renovation";
import { cn } from "@/lib/utils";

export type PointVisite = {
  id: string;
  rubrique: string;
  point: string;
  reponse: string | null;
  risque: string | null;
  action: string | null;
  photos: { id: string; url: string }[];
};

type Saisie = Pick<PointVisite, "reponse" | "risque" | "action">;

/**
 * Visite technique sur téléphone : une rubrique par écran, chaque point avec
 * sa réponse (dictée possible), son niveau de risque, l'action à prévoir et ses photos.
 * Tout s'enregistre en quittant le champ.
 */
export function VisiteTechnique({
  visiteId,
  leadRef,
  points,
  conclusionInitiale,
  syntheseInitiale,
}: {
  visiteId: string;
  leadRef: string;
  points: PointVisite[];
  conclusionInitiale: string | null;
  syntheseInitiale: string | null;
}) {
  const rubriques = [...new Set(points.map((p) => p.rubrique))];
  const etapes = rubriques.length + 1; // + l'écran de conclusion
  const [ecran, setEcran] = useState(0);
  const haut = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const changerEcran = (n: number) => {
    setEcran(n);
    // Les réponses déjà enregistrées remontent (résumé de la conclusion, photos).
    router.refresh();
    haut.current?.scrollIntoView({ block: "start" });
  };
  const rubrique = rubriques[ecran];

  return (
    <div ref={haut} className="mx-auto max-w-2xl scroll-mt-20">
      <nav aria-label="Avancement de la visite" className="mb-4">
        <p className="mb-2 text-sm text-muted-foreground">
          Écran {ecran + 1} sur {etapes} · <span className="font-medium text-foreground">{rubrique ?? "Conclusion"}</span>
        </p>
        <ol className="flex gap-1">
          {Array.from({ length: etapes }, (_, i) => (
            <li key={i} className="flex-1">
              <button
                type="button"
                onClick={() => changerEcran(i)}
                aria-label={i < rubriques.length ? rubriques[i] : "Conclusion"}
                aria-current={i === ecran ? "step" : undefined}
                className={cn("block h-2 w-full rounded-full", i === ecran ? "bg-primary" : i < ecran ? "bg-primary/40" : "bg-muted")}
              />
            </li>
          ))}
        </ol>
      </nav>

      {rubrique ? (
        <section aria-label={rubrique} className="space-y-4">
          <h2 className="text-lg font-semibold">{rubrique}</h2>
          {points
            .filter((p) => p.rubrique === rubrique)
            .map((p) => (
              <CartePoint key={p.id} point={p} visiteId={visiteId} />
            ))}
        </section>
      ) : (
        <Conclusion visiteId={visiteId} leadRef={leadRef} initiale={conclusionInitiale} syntheseInitiale={syntheseInitiale} points={points} />
      )}

      <div className="sticky bottom-[calc(env(safe-area-inset-bottom)+4.5rem)] mt-6 flex gap-2 rounded-xl border bg-background/95 p-2 backdrop-blur lg:bottom-4">
        <Button variant="outline" className="h-12 flex-1 gap-1" disabled={ecran === 0} onClick={() => changerEcran(ecran - 1)}>
          <ChevronLeft className="size-4" aria-hidden="true" /> Précédent
        </Button>
        {ecran < etapes - 1 && (
          <Button className="h-12 flex-1 gap-1" onClick={() => changerEcran(ecran + 1)}>
            Suivant <ChevronRight className="size-4" aria-hidden="true" />
          </Button>
        )}
      </div>
    </div>
  );
}

function CartePoint({ point, visiteId }: { point: PointVisite; visiteId: string }) {
  const { prendrePhoto, choisirPhotos } = usePhotos();
  const [saisie, setSaisie] = useState<Saisie>({
    reponse: point.reponse,
    risque: point.risque,
    action: point.action,
  });
  const enregistree = useRef<Saisie>(saisie);
  const [etat, setEtat] = useState<"" | "enCours" | "ok">("");

  async function enregistrer(s: Saisie) {
    if (s.reponse === enregistree.current.reponse && s.risque === enregistree.current.risque && s.action === enregistree.current.action) return;
    setEtat("enCours");
    const r = await majPointVisite(point.id, {
      reponse: s.reponse ?? "",
      risque: (s.risque || null) as "Faible" | null,
      action: s.action ?? "",
    });
    if (r.ok) {
      enregistree.current = s;
      setEtat("ok");
    } else {
      setEtat("");
      toast.error(r.message);
    }
  }

  const cible = {
    dossier: `visites/${visiteId}`,
    objetType: "point_visite" as const,
    objetId: point.id,
    libelle: point.point,
  };
  const idReponse = `reponse-${point.id}`;

  return (
    <article aria-label={point.point} className="space-y-3 rounded-xl border bg-card p-4">
      <div className="flex items-start justify-between gap-2">
        <h3 className="font-medium">{point.point}</h3>
        <span className="h-5 shrink-0 text-xs text-muted-foreground" aria-live="polite">
          {etat === "enCours" ? "…" : etat === "ok" ? "Enregistré" : ""}
        </span>
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <label htmlFor={idReponse} className="text-sm font-medium">
            Constat
          </label>
          <BoutonDictee
            onTexte={(t) => {
              const s = {
                ...saisie,
                reponse: [saisie.reponse, t].filter(Boolean).join(" "),
              };
              setSaisie(s);
              void enregistrer(s);
            }}
          />
        </div>
        <Textarea
          id={idReponse}
          value={saisie.reponse ?? ""}
          onChange={(e) => setSaisie({ ...saisie, reponse: e.target.value })}
          onBlur={() => void enregistrer(saisie)}
          placeholder="Ce que vous constatez (le micro du clavier permet de dicter)"
          className="min-h-20 text-base"
        />
      </div>

      <fieldset>
        <legend className="mb-1.5 text-sm font-medium">Risque</legend>
        <div className="grid grid-cols-4 gap-1.5">
          {["", ...RISQUES].map((r) => (
            <label
              key={r || "aucun"}
              className={cn(
                "flex h-11 cursor-pointer items-center justify-center rounded-lg border text-sm has-[:checked]:border-primary has-[:checked]:bg-primary has-[:checked]:text-primary-foreground has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/50",
              )}
            >
              <input
                type="radio"
                name={`risque-${point.id}`}
                className="sr-only"
                checked={(saisie.risque ?? "") === r}
                onChange={() => {
                  const s = { ...saisie, risque: r || null };
                  setSaisie(s);
                  void enregistrer(s);
                }}
              />
              {r || "Aucun"}
            </label>
          ))}
        </div>
      </fieldset>

      <div className="space-y-1.5">
        <label htmlFor={`action-${point.id}`} className="text-sm font-medium">
          Action à prévoir
        </label>
        <Input
          id={`action-${point.id}`}
          value={saisie.action ?? ""}
          onChange={(e) => setSaisie({ ...saisie, action: e.target.value })}
          onBlur={() => void enregistrer(saisie)}
          className="h-11 text-base"
          placeholder="Ex. : prévoir reprise du tableau électrique"
        />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {point.photos.map((ph) => (
          // eslint-disable-next-line @next/next/no-img-element -- lien signé temporaire du bucket privé
          <img key={ph.id} src={ph.url} alt={`Photo : ${point.point}`} className="size-16 rounded-lg bg-muted object-cover" />
        ))}
        <Button type="button" variant="outline" className="h-11 gap-2" onClick={() => prendrePhoto(cible)} aria-label={`Photo : ${point.point}`}>
          <Camera className="size-4" aria-hidden="true" /> Photo
        </Button>
        <Button type="button" variant="ghost" className="h-11 gap-2" onClick={() => choisirPhotos(cible)} aria-label={`Photothèque : ${point.point}`}>
          <Images className="size-4" aria-hidden="true" /> Photothèque
        </Button>
      </div>
    </article>
  );
}

type Reconnaissance = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
  start: () => void;
  stop: () => void;
};

/** Dictée du navigateur quand elle existe ; sinon, le micro du clavier du téléphone fait l'affaire. */
function BoutonDictee({ onTexte }: { onTexte: (texte: string) => void }) {
  const [disponible, setDisponible] = useState(false);
  const [ecoute, setEcoute] = useState(false);
  const reco = useRef<Reconnaissance | null>(null);

  useEffect(() => {
    const w = window as unknown as {
      SpeechRecognition?: new () => Reconnaissance;
      webkitSpeechRecognition?: new () => Reconnaissance;
    };
    // eslint-disable-next-line react-hooks/set-state-in-effect -- détection d'une possibilité du navigateur, une seule fois
    setDisponible(!!(w.SpeechRecognition ?? w.webkitSpeechRecognition));
  }, []);

  if (!disponible) return null;

  function basculer() {
    if (ecoute) {
      reco.current?.stop();
      return;
    }
    const w = window as unknown as {
      SpeechRecognition?: new () => Reconnaissance;
      webkitSpeechRecognition?: new () => Reconnaissance;
    };
    const Classe = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!Classe) return;
    const r = new Classe();
    r.lang = "fr-FR";
    r.interimResults = false;
    r.continuous = false;
    r.onresult = (e) => {
      const texte = Array.from(e.results)
        .map((res) => res[0]?.transcript ?? "")
        .join(" ")
        .trim();
      if (texte) onTexte(texte);
    };
    r.onend = () => setEcoute(false);
    r.onerror = () => {
      setEcoute(false);
      toast.error("Dictée indisponible : utilisez le micro du clavier.");
    };
    reco.current = r;
    setEcoute(true);
    r.start();
  }

  return (
    <Button type="button" variant={ecoute ? "default" : "ghost"} size="sm" className="h-9 gap-1.5" onClick={basculer} aria-pressed={ecoute}>
      {ecoute ? <MicOff className="size-4" aria-hidden="true" /> : <Mic className="size-4" aria-hidden="true" />}
      {ecoute ? "Arrêter" : "Dicter"}
    </Button>
  );
}

function Conclusion({
  visiteId,
  leadRef,
  initiale,
  syntheseInitiale,
  points,
}: {
  visiteId: string;
  leadRef: string;
  initiale: string | null;
  syntheseInitiale: string | null;
  points: PointVisite[];
}) {
  const router = useRouter();
  const [enCours, demarrer] = useTransition();
  const [suite, setSuite] = useState(initiale ?? "");
  const [texte, setTexte] = useState(syntheseInitiale ?? "");
  const risques = points.filter((p) => p.risque === "Élevé" || p.risque === "Moyen");
  const actions = points.filter((p) => p.action);

  return (
    <section aria-label="Conclusion" className="space-y-4">
      <h2 className="text-lg font-semibold">Conclusion</h2>
      {risques.length > 0 && (
        <div className="rounded-xl border bg-card p-4 text-sm">
          <h3 className="mb-2 font-medium">Points de vigilance</h3>
          <ul className="list-disc space-y-1 pl-5">
            {risques.map((p) => (
              <li key={p.id}>
                {p.point} : <span className={p.risque === "Élevé" ? "text-destructive" : "text-warning-foreground"}>{p.risque}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {actions.length > 0 && (
        <div className="rounded-xl border bg-card p-4 text-sm">
          <h3 className="mb-2 font-medium">Actions à chiffrer</h3>
          <ul className="list-disc space-y-1 pl-5">
            {actions.map((p) => (
              <li key={p.id}>{p.action}</li>
            ))}
          </ul>
        </div>
      )}
      <fieldset>
        <legend className="mb-1.5 text-sm font-medium">Suite à donner</legend>
        <div className="grid gap-1.5 sm:grid-cols-3">
          {CONCLUSIONS_VISITE.map((c) => (
            <label
              key={c}
              className="flex h-11 cursor-pointer items-center justify-center rounded-lg border px-2 text-sm has-[:checked]:border-primary has-[:checked]:bg-primary has-[:checked]:text-primary-foreground has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/50"
            >
              <input type="radio" name="suite-visite" className="sr-only" checked={suite === c} onChange={() => setSuite(c)} />
              {c}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="space-y-1.5">
        <label htmlFor="conclusion-visite" className="text-sm font-medium">
          Synthèse de la visite
        </label>
        <Textarea
          id="conclusion-visite"
          value={texte}
          onChange={(e) => setTexte(e.target.value)}
          className="min-h-32 text-base"
          placeholder="Ce qu'il faut chiffrer, les points de vigilance, l'avis général"
        />
      </div>
      <Button
        className="h-12 w-full gap-2"
        disabled={enCours || !suite}
        onClick={() =>
          demarrer(async () => {
            const r = await conclureVisite(visiteId, suite, texte);
            if (!r.ok) {
              toast.error(r.message);
              return;
            }
            toast.success(r.message);
            router.push(`/renovation/${leadRef}`);
          })
        }
      >
        {enCours && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
        {initiale ? "Mettre à jour la conclusion" : "Conclure la visite"}
      </Button>
    </section>
  );
}
