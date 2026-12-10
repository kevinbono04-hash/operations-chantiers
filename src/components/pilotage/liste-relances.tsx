"use client";

import { Check, Copy, MessageCircle, Phone, Redo2 } from "lucide-react";
import Link from "next/link";
import { useTransition } from "react";
import { toast } from "sonner";
import { traiterRelance } from "@/app/actions/pilotage";
import { Pastille } from "@/components/commun/pastille";
import { Button } from "@/components/ui/button";

export type RelanceAffichee = {
  id: string;
  libelle: string;
  href: string | null;
  modele: string | null;
  datePrevue: string;
  texte: string | null;
  telephone: string | null;
  enRetard: boolean;
  aujourdhui: boolean;
};

/** Numéro au format international pour WhatsApp (06… → 336…). */
function numeroWhatsApp(telephone: string): string {
  const chiffres = telephone.replace(/\D/g, "");
  return chiffres.startsWith("0") ? `33${chiffres.slice(1)}` : chiffres;
}

export function ListeRelances({ relances }: { relances: RelanceAffichee[] }) {
  const [enCours, demarrer] = useTransition();

  function agir(id: string, statut: "Faite" | "Annulée" | "À faire", reporterJours?: number) {
    demarrer(async () => {
      const r = await traiterRelance({ id, statut, reporterJours });
      if (r.ok) toast.success(r.message);
      else toast.error(r.message);
    });
  }

  async function copier(texte: string) {
    try {
      await navigator.clipboard.writeText(texte);
      toast.success("Message copié.");
    } catch {
      toast.error("Copie impossible sur cet appareil.");
    }
  }

  return (
    <ul className="divide-y" data-testid="liste-relances">
      {relances.map((r) => (
        <li key={r.id} className="space-y-2 py-3">
          <div className="flex items-start gap-3">
            <div className="min-w-0 flex-1">
              {r.href ? (
                <Link href={r.href} className="block truncate font-medium hover:underline">
                  {r.libelle}
                </Link>
              ) : (
                <span className="block truncate font-medium">{r.libelle}</span>
              )}
              <span className="block text-xs text-muted-foreground">{r.modele}</span>
            </div>
            {r.enRetard ? (
              <Pastille ton="danger">En retard</Pastille>
            ) : r.aujourdhui ? (
              <Pastille ton="info">Aujourd&apos;hui</Pastille>
            ) : (
              <Pastille ton="discret">{new Date(`${r.datePrevue}T12:00:00Z`).toLocaleDateString("fr-FR")}</Pastille>
            )}
          </div>
          {r.texte && <p className="rounded-md bg-muted/60 px-3 py-2 text-sm whitespace-pre-line">{r.texte}</p>}
          <div className="flex flex-wrap gap-2">
            <Button size="sm" className="h-10 gap-1.5" disabled={enCours} onClick={() => agir(r.id, "Faite")}>
              <Check className="size-4" aria-hidden="true" /> Fait
            </Button>
            {r.texte && (
              <Button size="sm" variant="outline" className="h-10 gap-1.5" onClick={() => void copier(r.texte ?? "")}>
                <Copy className="size-4" aria-hidden="true" /> Copier le message
              </Button>
            )}
            {r.telephone && r.texte && (
              <Button asChild size="sm" variant="outline" className="h-10 gap-1.5">
                <a href={`https://wa.me/${numeroWhatsApp(r.telephone)}?text=${encodeURIComponent(r.texte)}`} target="_blank" rel="noreferrer">
                  <MessageCircle className="size-4" aria-hidden="true" /> WhatsApp
                </a>
              </Button>
            )}
            {r.telephone && (
              <Button asChild size="icon" variant="outline" className="size-10">
                <a href={`tel:${r.telephone.replace(/\s/g, "")}`} aria-label="Appeler">
                  <Phone className="size-4" aria-hidden="true" />
                </a>
              </Button>
            )}
            <Button size="sm" variant="ghost" className="h-10 gap-1.5" disabled={enCours} onClick={() => agir(r.id, "À faire", 2)}>
              <Redo2 className="size-4" aria-hidden="true" /> Reporter de 2 jours
            </Button>
            <Button size="sm" variant="ghost" className="h-10 text-muted-foreground" disabled={enCours} onClick={() => agir(r.id, "Annulée")}>
              Annuler
            </Button>
          </div>
        </li>
      ))}
    </ul>
  );
}
