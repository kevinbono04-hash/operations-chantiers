"use client";

import { Camera, Images, Loader2, Receipt, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { proposerDepense } from "@/app/actions/finances";
import { Champ, ChampNombre, CLASSE_CHAMP, SelectNatif } from "@/components/commun/champs";
import { usePhotos } from "@/components/photos/fournisseur-photos";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { depuisTtc, montantTva, validationRequise } from "@/lib/calculs/finances";
import { euros } from "@/lib/format";
import { dossierChantier, dossierOperation } from "@/lib/photos";
import { cn } from "@/lib/utils";

export type CibleDepense = { type: "chantier" | "operation"; id: string; libelle: string; ref: string };
export type LotDepense = { id: string; nom: string; chantierId: string };

const TAUX = [20, 10, 5.5, 0];

/**
 * Une dépense en deux gestes depuis le téléphone (« + » puis « Dépense ») :
 * le montant du ticket, ce qui a été acheté, et la photo du ticket.
 */
export function FormulaireDepense({
  cibles,
  lots,
  cibleInitiale,
  seuil,
  tvaDefaut,
  estDirection,
  aujourdhui,
}: {
  cibles: CibleDepense[];
  lots: LotDepense[];
  cibleInitiale: string | null;
  seuil: number | null;
  tvaDefaut: number;
  estDirection: boolean;
  aujourdhui: string;
}) {
  const router = useRouter();
  const { cible: ciblePhoto, ajouterFichiers } = usePhotos();
  const appareil = useRef<HTMLInputElement>(null);
  const phototheque = useRef<HTMLInputElement>(null);
  const [cibleId, setCibleId] = useState(() => cibleInitiale ?? cibles.find((c) => c.id === ciblePhoto?.objetId)?.id ?? cibles[0]?.id ?? "");
  const [libelle, setLibelle] = useState("");
  const [montant, setMontant] = useState<number | null>(null);
  const [saisie, setSaisie] = useState<"TTC" | "HT">("TTC");
  const [tva, setTva] = useState(TAUX.includes(tvaDefaut) ? tvaDefaut : 20);
  const [lotId, setLotId] = useState("");
  const [date, setDate] = useState(aujourdhui);
  const [payee, setPayee] = useState(true);
  const [ticket, setTicket] = useState<File | null>(null);
  const [enCours, setEnCours] = useState(false);
  const apercu = useMemo(() => (ticket ? URL.createObjectURL(ticket) : null), [ticket]);
  useEffect(() => () => void (apercu && URL.revokeObjectURL(apercu)), [apercu]);

  const cible = cibles.find((c) => c.id === cibleId);
  const lotsCible = lots.filter((l) => l.chantierId === cibleId);
  const ht = montant === null ? null : saisie === "TTC" ? depuisTtc(montant, tva).ht : montant;
  const montantTvaCalcule = montant === null ? null : saisie === "TTC" ? depuisTtc(montant, tva).tva : montantTva(montant, tva);
  const aValider = ht !== null && validationRequise(ht, seuil);

  async function envoyer(e: React.FormEvent) {
    e.preventDefault();
    if (!cible) return toast.error("Choisissez un chantier ou une opération.");
    if (montant === null) return toast.error("Indiquez le montant.");
    setEnCours(true);
    try {
      const r = await proposerDepense({
        cible: cible.type,
        cibleId: cible.id,
        libelle,
        montant,
        saisie,
        tvaPct: tva,
        date,
        lotId: lotId || null,
        payee,
      });
      if (!r.ok || !r.id) {
        toast.error(r.message);
        return;
      }
      toast.success(r.message);
      if (ticket) {
        await ajouterFichiers([ticket], {
          dossier: cible.type === "chantier" ? dossierChantier(cible.id) : dossierOperation(cible.id),
          objetType: "depense",
          objetId: r.id,
          libelle: `Ticket · ${cible.ref}`,
        });
      }
      router.push("/depenses");
    } finally {
      setEnCours(false);
    }
  }

  const choisirFichier = (f: FileList | null) => f?.[0] && setTicket(f[0]);

  return (
    <form onSubmit={envoyer} className="grid max-w-xl gap-4">
      <Champ libelle="Sur" htmlFor="depense-cible">
        <SelectNatif id="depense-cible" value={cibleId} onChange={(e) => setCibleId(e.target.value)} required>
          {(["chantier", "operation"] as const).map((type) => {
            const liste = cibles.filter((c) => c.type === type);
            return liste.length ? (
              <optgroup key={type} label={type === "chantier" ? "Chantiers" : "Opérations"}>
                {liste.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.libelle}
                  </option>
                ))}
              </optgroup>
            ) : null;
          })}
        </SelectNatif>
      </Champ>

      <Champ libelle="Ce qui a été acheté" htmlFor="depense-libelle">
        <Input
          id="depense-libelle"
          value={libelle}
          onChange={(e) => setLibelle(e.target.value)}
          placeholder="Carrelage, location de benne…"
          required
          minLength={2}
          maxLength={160}
          className={CLASSE_CHAMP}
        />
      </Champ>

      <div className="grid grid-cols-[1fr_auto] items-end gap-3">
        <ChampNombre libelle={`Montant ${saisie}`} valeur={montant} onValeur={setMontant} unite="€" placeholder="0" />
        <div role="radiogroup" aria-label="Le montant saisi est" className="flex h-11 rounded-lg border p-0.5 lg:h-10">
          {(["TTC", "HT"] as const).map((s) => (
            <button
              key={s}
              type="button"
              role="radio"
              aria-checked={saisie === s}
              onClick={() => setSaisie(s)}
              className={cn("min-w-14 rounded-md px-3 text-sm font-medium", saisie === s ? "bg-primary text-primary-foreground" : "text-muted-foreground")}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Champ libelle="TVA" htmlFor="depense-tva">
          <SelectNatif id="depense-tva" value={String(tva)} onChange={(e) => setTva(Number(e.target.value))}>
            {TAUX.map((t) => (
              <option key={t} value={t}>
                {String(t).replace(".", ",")} %
              </option>
            ))}
          </SelectNatif>
        </Champ>
        <Champ libelle="Date" htmlFor="depense-date">
          <Input id="depense-date" type="date" value={date} max={aujourdhui} onChange={(e) => setDate(e.target.value)} required className={CLASSE_CHAMP} />
        </Champ>
      </div>

      {ht !== null && (
        <p className="chiffres -mt-1 text-sm text-muted-foreground" aria-live="polite">
          Soit {euros(ht, true)} HT · TVA {euros(montantTvaCalcule, true)}
          {aValider && (
            <span className="mt-1 block font-medium text-amber-700 dark:text-amber-400">
              {estDirection ? "Au-dessus du seuil : validée d'office (saisie par la direction)." : `Au-dessus de ${euros(seuil)} HT : la direction devra la valider.`}
            </span>
          )}
        </p>
      )}

      {lotsCible.length > 0 && (
        <Champ libelle="Lot (facultatif)" htmlFor="depense-lot">
          <SelectNatif id="depense-lot" value={lotId} onChange={(e) => setLotId(e.target.value)}>
            <option value="">—</option>
            {lotsCible.map((l) => (
              <option key={l.id} value={l.id}>
                {l.nom}
              </option>
            ))}
          </SelectNatif>
        </Champ>
      )}

      <label className="flex min-h-11 items-center gap-3 text-sm">
        <input type="checkbox" checked={payee} onChange={(e) => setPayee(e.target.checked)} className="size-5 accent-primary" />
        Déjà payée (sinon : engagée, à payer)
      </label>

      <fieldset className="grid gap-2">
        <legend className="mb-1.5 text-sm font-medium">Ticket ou facture (photo)</legend>
        {apercu ? (
          <div className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element -- aperçu local avant l'envoi */}
            <img src={apercu} alt="Ticket choisi" className="h-20 w-16 rounded-md border object-cover" />
            <Button type="button" variant="ghost" className="h-11 gap-2" onClick={() => setTicket(null)}>
              <X className="size-4" aria-hidden="true" /> Retirer
            </Button>
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" className="h-11 gap-2" onClick={() => appareil.current?.click()}>
              <Camera className="size-4" aria-hidden="true" /> Photo du ticket
            </Button>
            <Button type="button" variant="outline" className="h-11 gap-2" onClick={() => phototheque.current?.click()}>
              <Images className="size-4" aria-hidden="true" /> Photothèque
            </Button>
          </div>
        )}
        <input ref={appareil} type="file" accept="image/*" capture="environment" className="sr-only" tabIndex={-1} aria-hidden="true" data-testid="champ-ticket" onChange={(e) => choisirFichier(e.currentTarget.files)} />
        <input ref={phototheque} type="file" accept="image/*" className="sr-only" tabIndex={-1} aria-hidden="true" onChange={(e) => choisirFichier(e.currentTarget.files)} />
      </fieldset>

      <Button type="submit" className="h-12 gap-2 text-base" disabled={enCours || !cible}>
        {enCours ? <Loader2 className="size-5 animate-spin" aria-hidden="true" /> : <Receipt className="size-5" aria-hidden="true" />}
        {estDirection ? "Enregistrer la dépense" : "Proposer la dépense"}
      </Button>
    </form>
  );
}
