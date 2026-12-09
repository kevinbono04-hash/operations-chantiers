"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { inviterUtilisateur, modifierMembre } from "@/app/actions/parametres";
import { Pastille } from "@/components/commun/pastille";
import { useActionFormulaire } from "@/components/commun/use-action-formulaire";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { LIBELLES_ROLES, ROLES, type Role } from "@/lib/roles";

export function FormulaireInvitation() {
  const [etat, envoyer, enCours] = useActionFormulaire(inviterUtilisateur, { viderSiOk: true });
  return (
    <form onSubmit={envoyer} className="grid gap-3 sm:grid-cols-[1fr_1fr_12rem_auto] sm:items-end">
      <div className="space-y-1.5">
        <Label htmlFor="invite-nom">Nom</Label>
        <Input id="invite-nom" name="nom" required className="h-10" autoComplete="off" />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="invite-email">Email</Label>
        <Input id="invite-email" name="email" type="email" required className="h-10" autoComplete="off" />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="invite-role">Rôle</Label>
        <Select name="role" defaultValue="execution">
          <SelectTrigger id="invite-role" className="h-10 w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {ROLES.map((r) => (
              <SelectItem key={r} value={r}>
                {LIBELLES_ROLES[r]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <Button type="submit" className="h-10" disabled={enCours}>
        {enCours ? "Envoi…" : "Inviter"}
      </Button>
      {etat && (
        <p role="status" className={`text-sm sm:col-span-4 ${etat.ok ? "text-success" : "text-destructive"}`}>
          {etat.message}
        </p>
      )}
    </form>
  );
}

export function LigneMembre({
  id,
  nom,
  email,
  role,
  actif,
  estMoi,
}: {
  id: string;
  nom: string;
  email: string | null;
  role: Role;
  actif: boolean;
  estMoi: boolean;
}) {
  const [enCours, demarrer] = useTransition();
  function modifier(nouveauRole: Role, nouvelActif: boolean) {
    demarrer(async () => {
      const r = await modifierMembre(id, nouveauRole, nouvelActif);
      if (r.ok) toast.success(r.message);
      else toast.error(r.message);
    });
  }
  return (
    <div className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center">
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium">
          {nom} {estMoi && <Pastille ton="info">Vous</Pastille>}
        </p>
        <p className="truncate text-xs text-muted-foreground">{email}</p>
      </div>
      <div className="flex items-center gap-4">
        <Select defaultValue={role} disabled={enCours || estMoi} onValueChange={(v) => modifier(v as Role, actif)}>
          <SelectTrigger className="h-10 w-44" aria-label={`Rôle de ${nom}`}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {ROLES.map((r) => (
              <SelectItem key={r} value={r}>
                {LIBELLES_ROLES[r]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <label className="flex items-center gap-2 text-sm">
          <Switch
            defaultChecked={actif}
            disabled={enCours || estMoi}
            onCheckedChange={(v) => modifier(role, v)}
            aria-label={`Compte de ${nom} actif`}
          />
          Actif
        </label>
      </div>
    </div>
  );
}
