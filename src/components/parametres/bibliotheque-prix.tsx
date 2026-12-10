"use client";

import { Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { archiverPrix, enregistrerPrix } from "@/app/actions/renovation";
import { Champ, ChampNombre, CLASSE_CHAMP } from "@/components/commun/champs";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { prixParLaMarge } from "@/lib/calculs/devis";
import { euros, pourcent } from "@/lib/format";

export type Prix = { id: string; lot: string; designation: string; unite: string; cout: number | null; prix: number | null };

/** Prix de référence repris dans les devis (coût interne et prix de vente HT). */
export function BibliothequePrix({ prix, margeMin }: { prix: Prix[]; margeMin: number | null }) {
  const [enCours, demarrer] = useTransition();
  const lots = [...new Set(prix.map((p) => p.lot))];
  return (
    <div className="space-y-4">
      <FormulairePrix margeMin={margeMin} />
      {lots.map((lot) => (
        <section key={lot} aria-label={lot}>
          <h3 className="mb-1 text-xs font-semibold text-muted-foreground uppercase">{lot}</h3>
          <ul className="divide-y rounded-lg border">
            {prix
              .filter((p) => p.lot === lot)
              .map((p) => {
                const marge = p.cout !== null && p.prix ? ((p.prix - p.cout) / p.prix) * 100 : null;
                return (
                  <li key={p.id} className="flex min-h-12 items-center gap-2 px-3 py-2 text-sm">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate">{p.designation}</span>
                      <span className="chiffres text-xs text-muted-foreground">
                        Coût {euros(p.cout, true)} · vente {euros(p.prix, true)} / {p.unite}
                        {marge !== null && ` · marge ${pourcent(marge, 0)}`}
                      </span>
                    </span>
                    <FormulairePrix margeMin={margeMin} existant={p} />
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-10"
                      aria-label={`Retirer ${p.designation}`}
                      disabled={enCours}
                      onClick={() =>
                        demarrer(async () => {
                          const r = await archiverPrix(p.id);
                          if (r.ok) toast.success(r.message);
                          else toast.error(r.message);
                        })
                      }
                    >
                      <Trash2 className="size-4" aria-hidden="true" />
                    </Button>
                  </li>
                );
              })}
          </ul>
        </section>
      ))}
    </div>
  );
}

function FormulairePrix({ existant, margeMin }: { existant?: Prix; margeMin: number | null }) {
  const [ouvert, setOuvert] = useState(false);
  const [enCours, demarrer] = useTransition();
  const [lot, setLot] = useState(existant?.lot ?? "");
  const [designation, setDesignation] = useState(existant?.designation ?? "");
  const [unite, setUnite] = useState(existant?.unite ?? "u");
  const [cout, setCout] = useState<number | null>(existant?.cout ?? null);
  const [prix, setPrix] = useState<number | null>(existant?.prix ?? null);
  const conseille = cout !== null && margeMin !== null ? prixParLaMarge(cout, margeMin) : null;

  function envoyer(e: React.FormEvent) {
    e.preventDefault();
    demarrer(async () => {
      const r = await enregistrerPrix(existant?.id ?? null, { lot, designation, unite, coutUnitaire: cout, prixVenteHt: prix });
      if (!r.ok) {
        toast.error(r.message);
        return;
      }
      toast.success(r.message);
      setOuvert(false);
      if (!existant) {
        setDesignation("");
        setCout(null);
        setPrix(null);
      }
    });
  }

  return (
    <Dialog open={ouvert} onOpenChange={setOuvert}>
      <DialogTrigger asChild>
        {existant ? (
          <Button variant="ghost" size="icon" className="size-10" aria-label={`Modifier ${existant.designation}`}>
            <Pencil className="size-4" aria-hidden="true" />
          </Button>
        ) : (
          <Button className="h-11 gap-2 lg:h-9">
            <Plus className="size-4" aria-hidden="true" /> Ajouter un prix
          </Button>
        )}
      </DialogTrigger>
      <DialogContent>
        <form onSubmit={envoyer} className="space-y-4">
          <DialogHeader>
            <DialogTitle>{existant ? "Modifier le prix" : "Nouveau prix"}</DialogTitle>
            <DialogDescription>Le coût interne n&apos;apparaît jamais sur le devis remis au client.</DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-3">
            <Champ libelle="Lot" htmlFor={`prix-lot-${existant?.id ?? "nouveau"}`}>
              <Input id={`prix-lot-${existant?.id ?? "nouveau"}`} value={lot} onChange={(e) => setLot(e.target.value)} required className={CLASSE_CHAMP} placeholder="Ex. : Peinture" />
            </Champ>
            <Champ libelle="Unité" htmlFor={`prix-unite-${existant?.id ?? "nouveau"}`}>
              <Input id={`prix-unite-${existant?.id ?? "nouveau"}`} value={unite} onChange={(e) => setUnite(e.target.value)} required className={CLASSE_CHAMP} placeholder="m², u, ml, forfait" />
            </Champ>
            <Champ libelle="Désignation" htmlFor={`prix-designation-${existant?.id ?? "nouveau"}`} className="col-span-2">
              <Input id={`prix-designation-${existant?.id ?? "nouveau"}`} value={designation} onChange={(e) => setDesignation(e.target.value)} required className={CLASSE_CHAMP} />
            </Champ>
            <ChampNombre libelle="Coût unitaire" valeur={cout} onValeur={setCout} unite="€" />
            <ChampNombre
              libelle="Prix de vente HT"
              valeur={prix}
              onValeur={setPrix}
              unite="€"
              aide={conseille !== null ? `${euros(conseille, true)} pour ${pourcent(margeMin, 0)} de marge` : undefined}
            />
          </div>
          <DialogFooter>
            <Button type="submit" disabled={enCours} className="h-11 gap-2">
              {enCours && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
              Enregistrer
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
