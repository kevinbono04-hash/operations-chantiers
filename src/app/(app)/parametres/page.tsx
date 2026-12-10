import { DatabaseBackup, Download, HardDrive } from "lucide-react";
import type { Metadata } from "next";
import { EnTetePage } from "@/components/commun/en-tete-page";
import { ModeleEditable } from "@/components/parametres/modeles";
import { RegleEditable } from "@/components/parametres/regle";
import { FormulaireInvitation, LigneMembre } from "@/components/parametres/utilisateurs";
import { BibliothequePrix } from "@/components/parametres/bibliotheque-prix";
import { LotsTypes } from "@/components/parametres/lots-types";
import { EditeurEcheancierType } from "@/components/chantiers/echeancier";
import { FormulaireVille } from "@/components/parametres/villes";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { estRole } from "@/lib/roles";
import { exigerAcces } from "@/lib/session";

export const metadata: Metadata = { title: "Paramètres" };

const CATEGORIES = ["Immobilier", "Rénovation", "Chantiers", "Finances", "Sous-traitants", "Équipe", "Système"];

const ONGLETS = ["regles", "equipe", "villes", "modeles", "lots", "prix", "stockage", "donnees"];

const EXPORTS: [string, string][] = [
  ["/immobilier/export", "Opérations immobilières"],
  ["/exports/chantiers", "Chantiers"],
  ["/exports/leads", "Leads de rénovation"],
  ["/exports/contacts", "Contacts"],
  ["/exports/depenses", "Dépenses"],
  ["/exports/factures", "Factures"],
];

export default async function PageParametres({ searchParams }: PageProps<"/parametres">) {
  const onglet = (await searchParams).onglet;
  const { supabase, profil } = await exigerAcces("/parametres");
  const [parametres, membres, villes, modeles, lotsTypes, biblio, stockage, echeancier] = await Promise.all([
    supabase.from("parametres").select("cle, valeur, unite, description, categorie, ordre").order("ordre"),
    supabase.from("profiles").select("id, nom, email, role, actif").is("archived_at", null).order("nom"),
    supabase.from("villes").select("id, nom, secteur").is("archived_at", null).order("ordre"),
    supabase.from("modeles_messages").select("id, code, nom, canal, texte").is("archived_at", null).order("canal").order("nom"),
    supabase.from("lots_types").select("id, nom").is("archived_at", null).order("ordre"),
    supabase.from("bibliotheque_prix").select("id, lot, designation, unite, cout_unitaire, prix_vente_ht").is("archived_at", null).order("lot").order("designation"),
    supabase.rpc("stockage_utilisation").maybeSingle(),
    supabase.from("echeancier_type").select("id, libelle, moment, type_facture, pct").is("archived_at", null).order("ordre"),
  ]);
  const seuilStockage = (parametres.data ?? []).find((p) => p.cle === "stockage_alerte_pct")?.valeur ?? 80;
  const usage = stockage.data;
  const margeMin = (parametres.data ?? []).find((p) => p.cle === "reno_marge_min")?.valeur ?? null;
  const secteurs = [...new Set((villes.data ?? []).map((v) => v.secteur))];

  return (
    <>
      <EnTetePage titre="Paramètres" description="Règles de gestion, équipe et référentiels. Réservé à la direction." />
      <Tabs defaultValue={typeof onglet === "string" && ONGLETS.includes(onglet) ? onglet : "regles"}>
        <TabsList className="mb-4 h-10 w-full overflow-x-auto sm:w-auto">
          <TabsTrigger value="regles">Règles</TabsTrigger>
          <TabsTrigger value="equipe">Équipe</TabsTrigger>
          <TabsTrigger value="villes">Villes</TabsTrigger>
          <TabsTrigger value="lots">Lots types</TabsTrigger>
          <TabsTrigger value="prix">Prix</TabsTrigger>
          <TabsTrigger value="modeles">Modèles</TabsTrigger>
          <TabsTrigger value="stockage">Stockage</TabsTrigger>
          <TabsTrigger value="donnees">Données</TabsTrigger>
        </TabsList>

        <TabsContent value="regles" className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Chaque règle déclenche une alerte ou pré-remplit un champ. Modifier une hypothèse par défaut ne change pas les
            opérations déjà saisies.
          </p>
          {CATEGORIES.map((categorie) => {
            const regles = (parametres.data ?? []).filter((p) => p.categorie === categorie);
            if (regles.length === 0) return null;
            return (
              <Card key={categorie} className="gap-0 py-3">
                <CardHeader className="px-4 pb-1">
                  <CardTitle className="text-sm">{categorie}</CardTitle>
                </CardHeader>
                <CardContent className="divide-y px-4">
                  {regles.map((p) => (
                    <RegleEditable key={p.cle} cle={p.cle} valeur={p.valeur} unite={p.unite} description={p.description} />
                  ))}
                </CardContent>
              </Card>
            );
          })}
        </TabsContent>

        <TabsContent value="equipe" className="space-y-4">
          <Card className="gap-3 py-4">
            <CardHeader className="px-4">
              <CardTitle className="text-sm">Inviter un membre</CardTitle>
              <CardDescription>Un email lui permet de choisir son mot de passe. Son rôle fixe ce qu&apos;il voit.</CardDescription>
            </CardHeader>
            <CardContent className="px-4">
              <FormulaireInvitation />
            </CardContent>
          </Card>
          <Card className="gap-0 py-3">
            <CardHeader className="px-4 pb-1">
              <CardTitle className="text-sm">Équipe ({membres.data?.length ?? 0})</CardTitle>
            </CardHeader>
            <CardContent className="divide-y px-4">
              {(membres.data ?? []).map((m) =>
                estRole(m.role) ? (
                  <LigneMembre key={m.id} id={m.id} nom={m.nom} email={m.email} role={m.role} actif={m.actif} estMoi={m.id === profil.id} />
                ) : null,
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="lots" className="space-y-4">
          <Card className="gap-3 py-4">
            <CardHeader className="px-4">
              <CardTitle className="text-sm">Lots types</CardTitle>
              <CardDescription>Créés d&apos;office sur chaque nouveau chantier, y compris ceux des opérations achetées.</CardDescription>
            </CardHeader>
            <CardContent className="px-4">
              <LotsTypes lots={lotsTypes.data ?? []} />
            </CardContent>
          </Card>
          <Card className="gap-3 py-4">
            <CardHeader className="px-4">
              <CardTitle className="text-sm">Échéancier de facturation type</CardTitle>
              <CardDescription>Les tranches proposées pour préparer les factures d&apos;un chantier signé, en % du devis HT.</CardDescription>
            </CardHeader>
            <CardContent className="px-4">
              <EditeurEcheancierType tranches={echeancier.data ?? []} />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="prix" className="space-y-4">
          <Card className="gap-3 py-4">
            <CardHeader className="px-4">
              <CardTitle className="text-sm">Bibliothèque de prix</CardTitle>
              <CardDescription>Repris en un geste dans les devis de rénovation, avec le coût pour calculer la marge.</CardDescription>
            </CardHeader>
            <CardContent className="px-4">
              <BibliothequePrix
                margeMin={margeMin === null ? null : Number(margeMin)}
                prix={(biblio.data ?? []).map((b) => ({ id: b.id, lot: b.lot, designation: b.designation, unite: b.unite, cout: b.cout_unitaire, prix: b.prix_vente_ht }))}
              />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="villes" className="space-y-4">
          <Card className="gap-3 py-4">
            <CardHeader className="px-4">
              <CardTitle className="text-sm">Ajouter une ville</CardTitle>
              <CardDescription>Secteur cible : de Théoule à Menton, hors Nice.</CardDescription>
            </CardHeader>
            <CardContent className="px-4">
              <FormulaireVille />
            </CardContent>
          </Card>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            {secteurs.map((secteur) => (
              <Card key={secteur} className="gap-2 py-3">
                <CardHeader className="px-4">
                  <CardTitle className="text-sm">{secteur}</CardTitle>
                </CardHeader>
                <CardContent className="px-4">
                  <ul className="space-y-1 text-sm">
                    {(villes.data ?? [])
                      .filter((v) => v.secteur === secteur)
                      .map((v) => (
                        <li key={v.id}>{v.nom}</li>
                      ))}
                  </ul>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="modeles" className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Textes des documents et des relances. Les mots entre accolades, comme {"{prenom}"} ou {"{prix_offre}"}, sont remplacés
            automatiquement ; gardez-les tels quels.
          </p>
          <Card className="gap-0 py-0">
            <CardContent className="divide-y px-4">
              {(modeles.data ?? []).map((m) => (
                <ModeleEditable key={m.id} id={m.id} nom={m.nom} canal={m.canal} texte={m.texte} />
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="stockage">
          <Card>
            <CardContent className="space-y-3">
              <div className="flex items-center gap-2 font-medium">
                <HardDrive className="size-4" aria-hidden="true" /> Fichiers (photos, plans, justificatifs)
              </div>
              {usage ? (
                <>
                  <Progress
                    value={Math.min(100, Number(usage.pct ?? 0))}
                    className={Number(usage.pct ?? 0) >= seuilStockage ? "h-2 [&_[data-slot=progress-indicator]]:bg-destructive" : "h-2"}
                    aria-label={`Stockage utilisé : ${usage.pct} %`}
                  />
                  <p className="chiffres text-sm text-muted-foreground" data-testid="jauge-stockage">
                    {(Number(usage.octets) / 1048576).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} Mo utilisés sur{" "}
                    {(Number(usage.quota_octets) / 1048576).toLocaleString("fr-FR", { maximumFractionDigits: 0 })} Mo ({Number(usage.pct ?? 0).toLocaleString("fr-FR")} %).
                    Alerte à {seuilStockage} %.
                  </p>
                </>
              ) : (
                <p className="text-sm text-muted-foreground">Jauge indisponible.</p>
              )}
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="donnees">
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Exports CSV</CardTitle>
                <CardDescription>Fichiers lisibles directement par Excel (séparateur « ; », accents conservés).</CardDescription>
              </CardHeader>
              <CardContent className="divide-y">
                {EXPORTS.map(([href, libelle]) => (
                  <a key={href} href={href} download className="flex min-h-11 items-center gap-3 text-sm hover:underline">
                    <Download className="size-4 text-muted-foreground" aria-hidden="true" />
                    {libelle}
                  </a>
                ))}
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Sauvegarde complète</CardTitle>
                <CardDescription>
                  Toutes les données en un fichier JSON (fiches, chiffres, historique). Les photos restent dans le stockage : la sauvegarde contient leurs références.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Button asChild className="h-11 gap-2">
                  <a href="/parametres/sauvegarde" download>
                    <DatabaseBackup className="size-4" aria-hidden="true" /> Télécharger la sauvegarde
                  </a>
                </Button>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </>
  );
}
