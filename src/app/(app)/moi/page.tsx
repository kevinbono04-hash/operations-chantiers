import { ChevronRight, LogOut, Receipt } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { seDeconnecter } from "@/app/actions/auth";
import { ICONES } from "@/components/coque/icones";
import { ChoixTheme } from "@/components/coque/theme";
import { FormulaireProfil } from "@/components/formulaire-profil";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { initiales } from "@/lib/format";
import { LIBELLES_ROLES, menuPour, PAGES_SECONDAIRES, peutAcceder } from "@/lib/roles";
import { exigerProfil } from "@/lib/session";

export const metadata: Metadata = { title: "Moi" };

export default async function PageMoi() {
  const { profil } = await exigerProfil();
  const menu = menuPour(profil.role);
  return (
    <div className="mx-auto max-w-xl space-y-4">
      <div className="flex items-center gap-4">
        <Avatar className="size-14">
          <AvatarFallback className="bg-primary/10 text-lg font-semibold text-primary">{initiales(profil.nom)}</AvatarFallback>
        </Avatar>
        <div className="min-w-0">
          <h1 className="truncate text-xl font-semibold">{profil.nom}</h1>
          <p className="truncate text-sm text-muted-foreground">
            {LIBELLES_ROLES[profil.role]} · {profil.email}
          </p>
        </div>
      </div>

      <Card className="gap-0 py-1 lg:hidden">
        <nav aria-label="Toutes les rubriques">
          {menu.map((e) => {
            const Icone = ICONES[e.icone];
            return (
              <Link key={e.href} href={e.href} className="flex min-h-12 items-center gap-3 border-b px-4 text-sm last:border-b-0">
                <Icone className="size-4.5 text-muted-foreground" aria-hidden="true" />
                <span className="flex-1">{e.libelle}</span>
                <ChevronRight className="size-4 text-muted-foreground" aria-hidden="true" />
              </Link>
            );
          })}
        </nav>
      </Card>

      {PAGES_SECONDAIRES.some((e) => e.roles.includes(profil.role)) && (
        <Card className="gap-0 py-1">
          <nav aria-label="Pilotage">
            {PAGES_SECONDAIRES.filter((e) => e.roles.includes(profil.role)).map((e) => {
              const Icone = ICONES[e.icone];
              return (
                <Link key={e.href} href={e.href} className="flex min-h-12 items-center gap-3 border-b px-4 text-sm last:border-b-0">
                  <Icone className="size-4.5 text-muted-foreground" aria-hidden="true" />
                  <span className="flex-1">{e.libelle}</span>
                  <ChevronRight className="size-4 text-muted-foreground" aria-hidden="true" />
                </Link>
              );
            })}
          </nav>
        </Card>
      )}

      {peutAcceder(profil.role, "/depenses") && (
        <Card className="gap-0 py-1">
          <Link href="/depenses" className="flex min-h-12 items-center gap-3 px-4 text-sm">
            <Receipt className="size-4.5 text-muted-foreground" aria-hidden="true" />
            <span className="flex-1">Mes dépenses</span>
            <ChevronRight className="size-4 text-muted-foreground" aria-hidden="true" />
          </Link>
        </Card>
      )}

      <Card className="gap-3 py-4">
        <CardHeader className="px-4">
          <CardTitle className="text-sm">Apparence</CardTitle>
        </CardHeader>
        <CardContent className="px-4">
          <ChoixTheme className="w-full" />
        </CardContent>
      </Card>

      <Card className="gap-3 py-4">
        <CardHeader className="px-4">
          <CardTitle className="text-sm">Mon profil</CardTitle>
        </CardHeader>
        <CardContent className="px-4">
          <FormulaireProfil nom={profil.nom} telephone={profil.telephone} />
        </CardContent>
      </Card>

      <form action={seDeconnecter}>
        <Button type="submit" variant="outline" className="h-11 w-full gap-2 text-destructive">
          <LogOut className="size-4" aria-hidden="true" />
          Se déconnecter
        </Button>
      </form>
    </div>
  );
}
