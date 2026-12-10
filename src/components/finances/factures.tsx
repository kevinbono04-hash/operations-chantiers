"use client";

import { Banknote, FilePlus2, Loader2 } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { annulerFacture, creerFacture, encaisser } from "@/app/actions/finances";
import { Champ, ChampNombre, CLASSE_CHAMP, SelectNatif } from "@/components/commun/champs";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { factureAcompte } from "@/lib/calculs/finances";
import { euros } from "@/lib/format";

export type ChantierFacturable = { id: string; ref: string; nom: string; devisHt: number | null; tvaPct: number | null; acomptePct: number | null };

const TYPES = ["Acompte", "Situation", "Solde"] as const;
const TAUX = [20, 10, 5.5, 0];
const MOYENS = ["Virement", "Chèque", "Carte", "Espèces", "Autre"] as const;

/** Émettre une facture ; l'acompte se calcule tout seul depuis le devis accepté. */
export function NouvelleFacture({ chantiers, aujourdhui, tvaDefaut, acompteDefaut }: { chantiers: ChantierFacturable[]; aujourdhui: string; tvaDefaut: number; acompteDefaut: number }) {
  const [ouvert, setOuvert] = useState(false);
  const [enCours, demarrer] = useTransition();
  const [chantierId, setChantierId] = useState(chantiers[0]?.id ?? "");
  const [type, setType] = useState<(typeof TYPES)[number]>("Acompte");
  const [tva, setTva] = useState(tvaDefaut);
  const [montant, setMontant] = useState<number | null>(null);
  const [emise, setEmise] = useState(aujourdhui);
  const [echeance, setEcheance] = useState("");
  const chantier = chantiers.find((c) => c.id === chantierId);

  function proposerAcompte(c: ChantierFacturable | undefined, t: string) {
    if (t !== "Acompte" || !c?.devisHt) return;
    const taux = c.tvaPct ?? tvaDefaut;
    setTva(taux);
    setMontant(factureAcompte(c.devisHt, taux, c.acomptePct ?? acompteDefaut).ht);
  }

  function envoyer(e: React.FormEvent) {
    e.preventDefault();
    demarrer(async () => {
      const r = await creerFacture({ chantierId, type, montantHt: montant ?? 0, tvaPct: tva, emiseLe: emise, echeance: echeance || null });
      if (!r.ok) return void toast.error(r.message);
      toast.success(r.message);
      setOuvert(false);
      setMontant(null);
    });
  }

  return (
    <Dialog
      open={ouvert}
      onOpenChange={(o) => {
        setOuvert(o);
        if (o) proposerAcompte(chantier, type);
      }}
    >
      <DialogTrigger asChild>
        <Button className="h-11 gap-2 lg:h-10" disabled={!chantiers.length}>
          <FilePlus2 className="size-4" aria-hidden="true" /> Nouvelle facture
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Nouvelle facture</DialogTitle>
          <DialogDescription>Acompte, situation ou solde d&apos;un chantier. Le montant TTC se calcule avec la TVA choisie.</DialogDescription>
        </DialogHeader>
        <form onSubmit={envoyer} className="grid gap-3">
          <Champ libelle="Chantier" htmlFor="facture-chantier">
            <SelectNatif
              id="facture-chantier"
              value={chantierId}
              onChange={(e) => {
                setChantierId(e.target.value);
                proposerAcompte(chantiers.find((c) => c.id === e.target.value), type);
              }}
            >
              {chantiers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.ref} · {c.nom}
                </option>
              ))}
            </SelectNatif>
          </Champ>
          <div className="grid grid-cols-2 gap-3">
            <Champ libelle="Type" htmlFor="facture-type">
              <SelectNatif
                id="facture-type"
                value={type}
                onChange={(e) => {
                  const t = e.target.value as (typeof TYPES)[number];
                  setType(t);
                  proposerAcompte(chantier, t);
                }}
              >
                {TYPES.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </SelectNatif>
            </Champ>
            <Champ libelle="TVA" htmlFor="facture-tva">
              <SelectNatif id="facture-tva" value={String(tva)} onChange={(e) => setTva(Number(e.target.value))}>
                {TAUX.map((t) => (
                  <option key={t} value={t}>
                    {String(t).replace(".", ",")} %
                  </option>
                ))}
              </SelectNatif>
            </Champ>
          </div>
          <ChampNombre
            libelle="Montant HT"
            valeur={montant}
            onValeur={setMontant}
            unite="€"
            aide={montant ? `Soit ${euros(Math.round(montant * (1 + tva / 100) * 100) / 100, true)} TTC` : chantier?.devisHt ? `Devis du chantier : ${euros(chantier.devisHt)} HT` : undefined}
          />
          <div className="grid grid-cols-2 gap-3">
            <Champ libelle="Émise le" htmlFor="facture-emise">
              <Input id="facture-emise" type="date" value={emise} onChange={(e) => setEmise(e.target.value)} required className={CLASSE_CHAMP} />
            </Champ>
            <Champ libelle="Échéance" htmlFor="facture-echeance">
              <Input id="facture-echeance" type="date" value={echeance} min={emise} onChange={(e) => setEcheance(e.target.value)} className={CLASSE_CHAMP} />
            </Champ>
          </div>
          <DialogFooter>
            <Button type="submit" className="h-11 lg:h-10" disabled={enCours || !montant}>
              {enCours && <Loader2 className="size-4 animate-spin" aria-hidden="true" />} Émettre la facture
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Enregistrer un encaissement (le statut de la facture suit tout seul). */
export function Encaisser({ factureId, reference, reste, aujourdhui }: { factureId: string; reference: string; reste: number; aujourdhui: string }) {
  const [ouvert, setOuvert] = useState(false);
  const [enCours, demarrer] = useTransition();
  const [montant, setMontant] = useState<number | null>(reste);
  const [date, setDate] = useState(aujourdhui);
  const [moyen, setMoyen] = useState<(typeof MOYENS)[number]>("Virement");

  function envoyer(e: React.FormEvent) {
    e.preventDefault();
    demarrer(async () => {
      const r = await encaisser({ factureId, montant: montant ?? 0, date, moyen });
      if (!r.ok) return void toast.error(r.message);
      toast.success(`${r.message} (${reference})`);
      setOuvert(false);
    });
  }

  return (
    <Dialog open={ouvert} onOpenChange={setOuvert}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline" className="h-10 gap-1.5 lg:h-8" aria-label={`Encaisser ${reference}`}>
          <Banknote className="size-4" aria-hidden="true" /> Encaisser
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Encaissement · {reference}</DialogTitle>
          <DialogDescription>Reste à encaisser : {euros(reste, true)} TTC.</DialogDescription>
        </DialogHeader>
        <form onSubmit={envoyer} className="grid gap-3">
          <ChampNombre libelle="Montant encaissé (TTC)" valeur={montant} onValeur={setMontant} unite="€" />
          <div className="grid grid-cols-2 gap-3">
            <Champ libelle="Date" htmlFor="encaissement-date">
              <Input id="encaissement-date" type="date" value={date} max={aujourdhui} onChange={(e) => setDate(e.target.value)} required className={CLASSE_CHAMP} />
            </Champ>
            <Champ libelle="Moyen" htmlFor="encaissement-moyen">
              <SelectNatif id="encaissement-moyen" value={moyen} onChange={(e) => setMoyen(e.target.value as (typeof MOYENS)[number])}>
                {MOYENS.map((m) => (
                  <option key={m}>{m}</option>
                ))}
              </SelectNatif>
            </Champ>
          </div>
          <DialogFooter>
            <Button type="submit" className="h-11 lg:h-10" disabled={enCours || !montant}>
              Enregistrer l&apos;encaissement
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function AnnulerFacture({ factureId, reference }: { factureId: string; reference: string }) {
  const [enCours, demarrer] = useTransition();
  return (
    <Button
      size="sm"
      variant="ghost"
      className="h-10 text-muted-foreground lg:h-8"
      disabled={enCours}
      onClick={() =>
        demarrer(async () => {
          const r = await annulerFacture(factureId);
          if (r.ok) toast.success(`${reference} : ${r.message.toLowerCase()}`);
          else toast.error(r.message);
        })
      }
    >
      Annuler
    </Button>
  );
}
