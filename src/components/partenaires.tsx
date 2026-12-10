"use client";

import { Plus, ShieldCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { toast } from "sonner";
import { changerNiveauEngagement, enregistrerConformite, enregistrerEngagement } from "@/app/actions/partenaires";
import { Champ, CLASSE_CHAMP, SelectNatif } from "@/components/commun/champs";
import { useActionFormulaire } from "@/components/commun/use-action-formulaire";
import { Pastille } from "@/components/commun/pastille";
import { ChampMontant, Retour } from "@/components/finances/argent";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { type EtatDocument, NIVEAUX_ENGAGEMENT } from "@/lib/partenaires";

type Option = { id: string; nom: string };

export type EngagementModifiable = {
  id: string;
  contact_id: string;
  societe_id: string | null;
  operation_id: string | null;
  montant: number;
  taux_annuel_pct: number | null;
  niveau: string;
  prochaine_etape: string | null;
  prochaine_date: string | null;
  notes: string | null;
};

// -----------------------------------------------------------------------------
// Engagements des investisseurs
// -----------------------------------------------------------------------------

export function DialogueEngagement({
  investisseurs,
  societes,
  operations,
  engagement,
  declencheur,
}: {
  investisseurs: Option[];
  societes: Option[];
  operations: { id: string; ref: string | null; titre: string | null }[];
  engagement?: EngagementModifiable;
  declencheur?: React.ReactNode;
}) {
  const [ouvert, setOuvert] = useState(false);
  const router = useRouter();
  const [etat, envoyer, enCours] = useActionFormulaire(async (precedent: { ok: boolean; message: string } | undefined, donnees: FormData) => {
    const r = await enregistrerEngagement(precedent, donnees);
    if (r.ok) {
      toast.success(r.message);
      setOuvert(false);
      router.refresh();
    }
    return r;
  });
  const e = engagement;
  const id = useId();
  return (
    <Dialog open={ouvert} onOpenChange={setOuvert}>
      <DialogTrigger asChild>
        {declencheur ?? (
          <Button className="h-11 gap-1.5 lg:h-9">
            <Plus className="size-4" aria-hidden="true" /> Nouvel engagement
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{e ? "Modifier l'engagement" : "Nouvel engagement"}</DialogTitle>
          <DialogDescription>Ce qu&apos;un investisseur est prêt à mettre, sur quelle société ou quelle opération, et la prochaine étape.</DialogDescription>
        </DialogHeader>
        {investisseurs.length === 0 ? (
          <p className="text-sm text-muted-foreground">Ajoutez d&apos;abord un contact de type « Investisseur » dans le carnet.</p>
        ) : (
          <form onSubmit={envoyer} className="grid gap-3 sm:grid-cols-2">
            {e && <input type="hidden" name="id" value={e.id} />}
            <Champ libelle="Investisseur" htmlFor={`${id}-qui`}>
              <SelectNatif id={`${id}-qui`} name="contact_id" required defaultValue={e?.contact_id ?? ""}>
                <option value="" disabled>
                  Choisir…
                </option>
                {investisseurs.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nom}
                  </option>
                ))}
              </SelectNatif>
            </Champ>
            <Champ libelle="Niveau" htmlFor={`${id}-niveau`}>
              <SelectNatif id={`${id}-niveau`} name="niveau" defaultValue={e?.niveau ?? "Intention"}>
                {NIVEAUX_ENGAGEMENT.map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </SelectNatif>
            </Champ>
            <Champ libelle="Opération" aide="Vide si l'engagement vise la société" htmlFor={`${id}-op`}>
              <SelectNatif id={`${id}-op`} name="operation_id" defaultValue={e?.operation_id ?? ""}>
                <option value="">Aucune en particulier</option>
                {operations.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.ref} · {o.titre ?? ""}
                  </option>
                ))}
              </SelectNatif>
            </Champ>
            <Champ libelle="Société" aide="Par défaut : celle de l'opération" htmlFor={`${id}-soc`}>
              <SelectNatif id={`${id}-soc`} name="societe_id" defaultValue={e?.societe_id ?? ""}>
                <option value="">Celle de l&apos;opération</option>
                {societes.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.nom}
                  </option>
                ))}
              </SelectNatif>
            </Champ>
            <Champ libelle="Montant" htmlFor={`${id}-mt`}>
              <ChampMontant id={`${id}-mt`} name="montant" required defaultValue={e?.montant} />
            </Champ>
            <Champ libelle="Taux annuel attendu" aide="Vide si non discuté" htmlFor={`${id}-taux`}>
              <ChampMontant id={`${id}-taux`} name="taux_annuel_pct" unite="%" defaultValue={e?.taux_annuel_pct} />
            </Champ>
            <Champ libelle="Prochaine étape" htmlFor={`${id}-etape`}>
              <Input id={`${id}-etape`} name="prochaine_etape" maxLength={140} defaultValue={e?.prochaine_etape ?? ""} placeholder="Envoyer le dossier…" className={CLASSE_CHAMP} />
            </Champ>
            <Champ libelle="Pour le" htmlFor={`${id}-date`}>
              <Input id={`${id}-date`} name="prochaine_date" type="date" defaultValue={e?.prochaine_date ?? ""} className={CLASSE_CHAMP} />
            </Champ>
            <Champ libelle="Notes" htmlFor={`${id}-notes`} className="sm:col-span-2">
              <Textarea id={`${id}-notes`} name="notes" rows={2} maxLength={2000} defaultValue={e?.notes ?? ""} />
            </Champ>
            <p className="text-xs text-muted-foreground sm:col-span-2">
              Un contrat signé sur une opération s&apos;ajoute tout seul aux financements de sa fiche.
            </p>
            <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
              <Button type="submit" className="h-11 lg:h-10" disabled={enCours}>
                {e ? "Enregistrer" : "Ajouter"}
              </Button>
              {etat && !etat.ok && <Retour etat={etat} />}
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

export function NiveauEngagement({ id, niveau, libelle }: { id: string; niveau: string; libelle: string }) {
  const router = useRouter();
  const [enCours, demarrer] = useTransition();
  return (
    <SelectNatif
      aria-label={`Niveau de l'engagement de ${libelle}`}
      value={niveau}
      disabled={enCours}
      className="h-11 w-full lg:h-9"
      onChange={(ev) => {
        const valeur = ev.target.value;
        demarrer(async () => {
          const r = await changerNiveauEngagement(id, valeur);
          if (r.ok) toast.success(r.message);
          else toast.error(r.message);
          router.refresh();
        });
      }}
    >
      {NIVEAUX_ENGAGEMENT.map((n) => (
        <option key={n}>{n}</option>
      ))}
    </SelectNatif>
  );
}

// -----------------------------------------------------------------------------
// Conformité des sous-traitants
// -----------------------------------------------------------------------------

export type DossierModifiable = {
  id: string;
  kbis_recu: boolean;
  kbis_expire_le: string | null;
  rc_pro_expire_le: string | null;
  assurance_decennale: boolean;
  assurance_expire_le: string | null;
  urssaf_expire_le: string | null;
};

/** Les 4 pastilles (Kbis, RC Pro, Décennale, URSSAF) ; un clic ouvre le détail, modifiable par la direction. */
export function Conformite({ nom, documents, dossier, modifiable }: { nom: string; documents: EtatDocument[]; dossier: DossierModifiable; modifiable: boolean }) {
  const [ouvert, setOuvert] = useState(false);
  const router = useRouter();
  const [etat, envoyer, enCours] = useActionFormulaire(async (precedent: { ok: boolean; message: string } | undefined, donnees: FormData) => {
    const r = await enregistrerConformite(precedent, donnees);
    if (r.ok) {
      toast.success(r.message);
      setOuvert(false);
      router.refresh();
    }
    return r;
  });
  const id = useId();
  const resume = documents.map((d) => `${d.nom} : ${d.texte.toLowerCase()}`).join(" ; ");
  return (
    <Dialog open={ouvert} onOpenChange={setOuvert}>
      <DialogTrigger asChild>
        <button
          type="button"
          aria-label={`Conformité de ${nom} : ${resume}`}
          className="-m-1 flex min-h-11 flex-wrap items-center gap-1 rounded-md p-1 text-left outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
        >
          {documents.map((d) => (
            <Pastille key={d.code} ton={d.ton}>
              {d.nom}
            </Pastille>
          ))}
        </button>
      </DialogTrigger>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ShieldCheck className="size-5 text-muted-foreground" aria-hidden="true" /> Conformité · {nom}
          </DialogTitle>
          <DialogDescription>Vert : valable. Orange : expire bientôt. Rouge : expiré ou manquant.</DialogDescription>
        </DialogHeader>
        <ul className="divide-y rounded-lg border">
          {documents.map((d) => (
            <li key={d.code} className="flex items-center justify-between gap-3 px-3 py-2 text-sm" data-testid="document-conformite">
              <span className="font-medium">{d.nom}</span>
              <Pastille ton={d.ton}>{d.texte}</Pastille>
            </li>
          ))}
        </ul>
        {modifiable && (
          <form onSubmit={envoyer} className="grid gap-3 sm:grid-cols-2">
            <input type="hidden" name="id" value={dossier.id} />
            <Champ libelle="Kbis valable jusqu'au" aide="3 mois après son édition" htmlFor={`${id}-kbis`}>
              <Input id={`${id}-kbis`} name="kbis_expire_le" type="date" defaultValue={dossier.kbis_expire_le ?? ""} className={CLASSE_CHAMP} />
            </Champ>
            <label className="flex min-h-11 items-center gap-2 self-end text-sm">
              <input type="checkbox" name="kbis_recu" defaultChecked={dossier.kbis_recu} className="size-5" /> Kbis reçu
            </label>
            <Champ libelle="RC Pro valable jusqu'au" htmlFor={`${id}-rc`}>
              <Input id={`${id}-rc`} name="rc_pro_expire_le" type="date" defaultValue={dossier.rc_pro_expire_le ?? ""} className={CLASSE_CHAMP} />
            </Champ>
            <Champ libelle="URSSAF valable jusqu'au" aide="Attestation de vigilance : 6 mois" htmlFor={`${id}-urssaf`}>
              <Input id={`${id}-urssaf`} name="urssaf_expire_le" type="date" defaultValue={dossier.urssaf_expire_le ?? ""} className={CLASSE_CHAMP} />
            </Champ>
            <Champ libelle="Décennale valable jusqu'au" htmlFor={`${id}-dec`}>
              <Input id={`${id}-dec`} name="assurance_expire_le" type="date" defaultValue={dossier.assurance_expire_le ?? ""} className={CLASSE_CHAMP} />
            </Champ>
            <label className="flex min-h-11 items-center gap-2 self-end text-sm">
              <input type="checkbox" name="assurance_decennale" defaultChecked={dossier.assurance_decennale} className="size-5" /> Attestation décennale reçue
            </label>
            <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
              <Button type="submit" className="h-11 lg:h-10" disabled={enCours}>
                Enregistrer
              </Button>
              {etat && !etat.ok && <Retour etat={etat} />}
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
