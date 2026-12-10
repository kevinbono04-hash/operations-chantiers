import { BarreLaterale } from "@/components/coque/barre-laterale";
import { BarreOnglets } from "@/components/coque/barre-onglets";
import { Entete } from "@/components/coque/entete";
import { OngletsSection } from "@/components/coque/onglets-section";
import { EcouteDepenses } from "@/components/finances/ecoute-depenses";
import { FournisseurPhotos } from "@/components/photos/fournisseur-photos";
import { ciblesPhoto } from "@/lib/cibles-photo";
import { actionsRapidesPour, LIBELLES_ROLES, menuPour, ongletsPour } from "@/lib/roles";
import { exigerProfil } from "@/lib/session";
import { lireSocieteActive, listerSocietes } from "@/lib/societes-serveur";

export default async function LayoutApplication({ children }: LayoutProps<"/">) {
  const { supabase, profil } = await exigerProfil();
  const menu = menuPour(profil.role);
  const actions = actionsRapidesPour(profil.role);
  const cibles = actions.includes("photo") ? await ciblesPhoto(supabase, profil) : [];
  // Le sélecteur de société sert à qui voit plusieurs sociétés (direction, développement).
  const avecSocietes = profil.role === "direction" || profil.role === "developpement";
  const [societes, active] = avecSocietes ? await Promise.all([listerSocietes(), lireSocieteActive()]) : [[], null];
  return (
    <FournisseurPhotos cibles={cibles}>
    <div className="flex min-h-dvh" data-role={profil.role}>
      <BarreLaterale menu={menu} />
      <div className="flex min-w-0 flex-1 flex-col">
        <Entete societes={societes} societeActive={active?.id ?? null} profilId={profil.id} alertes={profil.role !== "sous_traitant"} nom={profil.nom} libelleRole={LIBELLES_ROLES[profil.role]} menu={menu} actions={actions} />
        <main id="contenu" className="flex-1 px-4 pt-5 pb-onglets lg:px-8 lg:pt-8 lg:pb-10">
          <OngletsSection menu={menu} />
          {children}
        </main>
      </div>
      <BarreOnglets onglets={ongletsPour(profil.role)} actions={actions} />
      {actions.includes("depense") && <EcouteDepenses profilId={profil.id} direction={profil.role === "direction"} />}
    </div>
    </FournisseurPhotos>
  );
}
