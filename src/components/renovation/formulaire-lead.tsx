"use client";

import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { type ChampsLead, creerLead, modifierLead } from "@/app/actions/renovation";
import { Champ, ChampNombre, CLASSE_CHAMP, SelectNatif } from "@/components/commun/champs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { depuisSaisieLocale, SEGMENTS, versSaisieLocale } from "@/lib/renovation";

export type OptionPersonne = { id: string; nom: string };
export type LeadSaisi = {
  id: string;
  besoin: string | null;
  segment: string | null;
  clientId: string | null;
  adresse: string | null;
  ville: string | null;
  budgetMin: number | null;
  budgetMax: number | null;
  dateVisitePrevue: string | null;
  prochaineAction: string | null;
  echeance: string | null;
  responsableId: string | null;
};

/** Création (sans `lead`) ou modification de la synthèse d'un lead. */
export function FormulaireLead({
  lead,
  clients,
  responsables,
  responsableParDefaut,
}: {
  lead?: LeadSaisi;
  clients: OptionPersonne[];
  responsables: OptionPersonne[];
  responsableParDefaut?: string;
}) {
  const router = useRouter();
  const [enCours, demarrer] = useTransition();
  const [besoin, setBesoin] = useState(lead?.besoin ?? "");
  const [segment, setSegment] = useState(lead?.segment ?? "Particulier");
  const [clientId, setClientId] = useState(lead?.clientId ?? "");
  const [adresse, setAdresse] = useState(lead?.adresse ?? "");
  const [ville, setVille] = useState(lead?.ville ?? "");
  const [budgetMin, setBudgetMin] = useState(lead?.budgetMin ?? null);
  const [budgetMax, setBudgetMax] = useState(lead?.budgetMax ?? null);
  const [visite, setVisite] = useState(versSaisieLocale(lead?.dateVisitePrevue ?? null));
  const [action, setAction] = useState(lead?.prochaineAction ?? "");
  const [echeance, setEcheance] = useState(lead?.echeance ?? "");
  const [responsableId, setResponsableId] = useState(lead?.responsableId ?? responsableParDefaut ?? "");

  function envoyer(e: React.FormEvent) {
    e.preventDefault();
    const champs: ChampsLead = {
      besoin,
      segment: (segment || null) as ChampsLead["segment"],
      clientId: clientId || null,
      adresse,
      ville,
      budgetMin,
      budgetMax,
      dateVisitePrevue: depuisSaisieLocale(visite),
      prochaineAction: action,
      echeance: echeance || null,
      responsableId: responsableId || null,
    };
    demarrer(async () => {
      const r = lead ? await modifierLead(lead.id, champs) : await creerLead(champs);
      if (!r.ok) {
        toast.error(r.message);
        return;
      }
      toast.success(r.message);
      if (!lead && "ref" in r && r.ref) router.push(`/renovation/${r.ref}`);
      else router.refresh();
    });
  }

  return (
    <form onSubmit={envoyer} className="grid gap-4 sm:grid-cols-2">
      <Champ libelle="Besoin" htmlFor="lead-besoin" className="sm:col-span-2">
        <Textarea
          id="lead-besoin"
          value={besoin}
          onChange={(e) => setBesoin(e.target.value)}
          required
          placeholder="Ex. : rénovation complète d'un T3"
          className="min-h-20 text-base lg:text-sm"
        />
      </Champ>
      <Champ libelle="Client" htmlFor="lead-client">
        <SelectNatif id="lead-client" value={clientId} onChange={(e) => setClientId(e.target.value)}>
          <option value="">— Pas encore de fiche —</option>
          {clients.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nom}
            </option>
          ))}
        </SelectNatif>
      </Champ>
      <Champ libelle="Segment" htmlFor="lead-segment">
        <SelectNatif id="lead-segment" value={segment} onChange={(e) => setSegment(e.target.value)}>
          {SEGMENTS.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </SelectNatif>
      </Champ>
      <Champ libelle="Adresse" htmlFor="lead-adresse">
        <Input id="lead-adresse" value={adresse} onChange={(e) => setAdresse(e.target.value)} className={CLASSE_CHAMP} autoComplete="street-address" />
      </Champ>
      <Champ libelle="Ville" htmlFor="lead-ville">
        <Input id="lead-ville" value={ville} onChange={(e) => setVille(e.target.value)} className={CLASSE_CHAMP} autoComplete="address-level2" />
      </Champ>
      <ChampNombre libelle="Budget estimé minimum" valeur={budgetMin} onValeur={setBudgetMin} unite="€" />
      <ChampNombre libelle="Budget estimé maximum" valeur={budgetMax} onValeur={setBudgetMax} unite="€" />
      <Champ libelle="Visite prévue le" htmlFor="lead-visite" aide="Renseignée, le lead passe en « Visite planifiée ».">
        <Input id="lead-visite" type="datetime-local" value={visite} onChange={(e) => setVisite(e.target.value)} className={CLASSE_CHAMP} />
      </Champ>
      <Champ libelle="Suivi par" htmlFor="lead-responsable">
        <SelectNatif id="lead-responsable" value={responsableId} onChange={(e) => setResponsableId(e.target.value)}>
          <option value="">—</option>
          {responsables.map((p) => (
            <option key={p.id} value={p.id}>
              {p.nom}
            </option>
          ))}
        </SelectNatif>
      </Champ>
      <Champ libelle="Prochaine action" htmlFor="lead-action">
        <Input
          id="lead-action"
          value={action}
          onChange={(e) => setAction(e.target.value)}
          className={CLASSE_CHAMP}
          placeholder="Ex. : rappeler pour fixer la visite"
        />
      </Champ>
      <Champ libelle="Pour le" htmlFor="lead-echeance">
        <Input id="lead-echeance" type="date" value={echeance} onChange={(e) => setEcheance(e.target.value)} className={CLASSE_CHAMP} />
      </Champ>
      <div className="sm:col-span-2">
        <Button type="submit" disabled={enCours} className="h-11 w-full gap-2 sm:w-auto">
          {enCours && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
          {lead ? "Enregistrer" : "Créer le lead"}
        </Button>
      </div>
    </form>
  );
}
