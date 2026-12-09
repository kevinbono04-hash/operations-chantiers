import type { Metadata } from "next";
import Link from "next/link";
import { EnTetePage } from "@/components/commun/en-tete-page";
import { FormulaireNouveauContact } from "@/components/contacts/nouveau-contact";
import { Card } from "@/components/ui/card";
import { estTypeContact } from "@/lib/contacts";
import { exigerRole } from "@/lib/session";

export const metadata: Metadata = { title: "Nouveau contact" };

export default async function PageNouveauContact({ searchParams }: PageProps<"/contacts/nouveau">) {
  await exigerRole(["direction", "developpement"]);
  const { type } = await searchParams;
  return (
    <div className="mx-auto max-w-2xl">
      <p className="mb-2 text-sm">
        <Link href="/contacts" className="text-muted-foreground hover:text-foreground">
          ← Contacts
        </Link>
      </p>
      <EnTetePage
        titre="Nouveau contact"
        description="Une seule fiche par personne : si le téléphone ou l'email existe déjà, l'application vous propose la fiche existante."
      />
      <Card className="p-4 sm:p-6">
        <FormulaireNouveauContact typeInitial={typeof type === "string" && estTypeContact(type) ? type : ""} />
      </Card>
    </div>
  );
}
