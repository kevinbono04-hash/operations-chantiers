import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Logo } from "@/components/logo";
import type { ActionRapide, EntreeMenu } from "@/lib/roles";
import { BoutonAjouter } from "./bouton-ajouter";
import { Cloche } from "./cloche";
import { MenuUtilisateur } from "./menu-utilisateur";
import { Recherche } from "./recherche";
import { SelecteurSociete } from "./selecteur-societe";
import type { Societe } from "@/lib/societes";

export function Entete({
  nom,
  libelleRole,
  menu,
  actions,
  profilId,
  alertes,
  societes,
  societeActive,
}: {
  societes: Societe[];
  societeActive: string | null;
  profilId: string;
  alertes: boolean;
  nom: string;
  libelleRole: string;
  menu: EntreeMenu[];
  actions: ActionRapide[];
}) {
  return (
    <header className="sticky top-0 z-30 border-b bg-background/95 pt-[env(safe-area-inset-top)] backdrop-blur supports-[backdrop-filter]:bg-background/80">
      <div className="flex h-14 items-center gap-3 px-4 lg:h-16 lg:px-8">
        <Link href="/" className="lg:hidden" aria-label="Ma semaine">
          <Logo compact />
        </Link>
        {societes.length > 0 && <SelecteurSociete societes={societes} activeId={societeActive} />}
        <Recherche menu={menu} className="ml-auto w-10 justify-center px-0 sm:w-72 sm:justify-start sm:px-3 lg:ml-0 lg:w-80" />
        <div className="ml-auto hidden items-center gap-3 lg:flex">
          <BoutonAjouter actions={actions} variante="bouton" />
          <Badge variant="secondary" className="font-normal">
            {libelleRole}
          </Badge>
        </div>
        {alertes && <Cloche profilId={profilId} />}
        <MenuUtilisateur nom={nom} libelleRole={libelleRole} />
      </div>
    </header>
  );
}
