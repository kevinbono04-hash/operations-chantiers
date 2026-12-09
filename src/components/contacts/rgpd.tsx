"use client";

import { Download, UserX } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { anonymiserContact } from "@/app/actions/contacts";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

/** RGPD (CLAUDE.md §11) : export des données d'une personne et anonymisation (direction). */
export function ActionsRgpd({ id, nom }: { id: string; nom: string }) {
  const router = useRouter();
  const [ouvert, setOuvert] = useState(false);
  const [enCours, demarrer] = useTransition();
  return (
    <div className="flex flex-wrap gap-2">
      <Button asChild variant="outline" className="h-11 gap-2 lg:h-10">
        <a href={`/contacts/${id}/export`} download>
          <Download className="size-4" aria-hidden="true" />
          Exporter ses données
        </a>
      </Button>
      <Button variant="outline" className="h-11 gap-2 text-destructive hover:text-destructive lg:h-10" onClick={() => setOuvert(true)}>
        <UserX className="size-4" aria-hidden="true" />
        Anonymiser
      </Button>
      <Dialog open={ouvert} onOpenChange={setOuvert}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Anonymiser {nom} ?</DialogTitle>
            <DialogDescription>
              Nom, prénom, téléphone, email, notes et contenu des échanges sont effacés définitivement. Les opérations et chantiers liés
              restent, sans données personnelles. Cette action est irréversible : exportez d&apos;abord les données si la personne les
              demande.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setOuvert(false)}>
              Annuler
            </Button>
            <Button
              variant="destructive"
              disabled={enCours}
              onClick={() =>
                demarrer(async () => {
                  const r = await anonymiserContact(id);
                  if (!r.ok) {
                    toast.error(r.message);
                    return;
                  }
                  toast.success(r.message);
                  setOuvert(false);
                  router.push("/contacts");
                })
              }
            >
              {enCours ? "Anonymisation…" : "Anonymiser définitivement"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
