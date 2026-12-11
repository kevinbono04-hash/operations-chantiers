import { Handshake } from "lucide-react";
import type { Metadata } from "next";
import { Point } from "@/components/commun/point";
import { EnTetePage } from "@/components/commun/en-tete-page";
import { EtatVide } from "@/components/commun/etat-vide";
import { Filtre, texteParam } from "@/components/commun/filtre";
import { Pastille, type Ton } from "@/components/commun/pastille";
import { Conformite } from "@/components/partenaires";
import { Note } from "@/components/sous-traitants";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { aujourdhuiParis } from "@/lib/format";
import { lireParametres } from "@/lib/parametres";
import { conformite } from "@/lib/partenaires";
import { exigerAcces } from "@/lib/session";

export const metadata: Metadata = { title: "Sous-traitants" };

const TON_STATUT: Record<string, Ton> = { "À qualifier": "info", Validé: "bon", "À éviter": "danger" };

export default async function PageSousTraitants({ searchParams }: PageProps<"/sous-traitants">) {
  const { supabase, profil } = await exigerAcces("/sous-traitants");
  const aujourdhui = aujourdhuiParis();
  const q = texteParam((await searchParams).q);
  const jours = (await lireParametres()).valeur("assurance_alerte_jours") ?? 30;
  const { data } = await supabase
    .from("sous_traitants")
    .select("id, ref, metiers, zone, assurance_decennale, assurance_expire_le, kbis_recu, kbis_expire_le, rc_pro_expire_le, urssaf_expire_le, qualite, reactivite, disponibilite, statut, base_tarifaire, contacts(societe, prenom, nom, telephone)")
    .is("archived_at", null)
    .order("ref");
  const r = q.toLowerCase();
  const liste = (data ?? [])
    .filter((s) => !r || [s.ref, s.zone, s.contacts?.societe, ...s.metiers].some((v) => v?.toLowerCase().includes(r)))
    .map((s) => ({ ...s, conformite: conformite(s, aujourdhui, jours) }));
  // Les sous-traitants « À éviter » ne comptent pas : on ne les fait plus travailler.
  const alertes = liste.filter((s) => s.statut !== "À éviter" && s.conformite.ton !== "bon").length;

  return (
    <>
      <EnTetePage
        titre="Sous-traitants"
        description={
          alertes > 0 ? (
            <span className="inline-flex items-center gap-1.5">
              <Point className="text-warning" />
              {alertes} sous-traitant(s) avec un document manquant ou à renouveler (alerte à {jours} jours)
            </span>
          ) : (
            `${liste.length} sous-traitants`
          )
        }
        actions={<Filtre q={q} placeholder="Métier, société, zone…" action="/sous-traitants" />}
      />
      {liste.length === 0 ? (
        <EtatVide Icone={Handshake} titre="Aucun sous-traitant" description="Aucun résultat pour cette recherche." />
      ) : (
        <div className="relative overflow-x-auto rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Réf.</TableHead>
                <TableHead>Société</TableHead>
                <TableHead>Métiers</TableHead>
                <TableHead>Qualité</TableHead>
                <TableHead>Réactivité</TableHead>
                <TableHead>Disponibilité</TableHead>
                <TableHead>Conformité</TableHead>
                <TableHead>Statut</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {liste.map((s) => {
                return (
                  <TableRow key={s.id}>
                    <TableCell className="font-medium">{s.ref}</TableCell>
                    <TableCell>
                      <span className="block font-medium">{s.contacts?.societe}</span>
                      <span className="block text-xs text-muted-foreground">{s.zone}</span>
                    </TableCell>
                    <TableCell className="text-sm">{s.metiers.join(", ")}</TableCell>
                    <TableCell>
                      <Note valeur={s.qualite} libelle="Qualité" />
                    </TableCell>
                    <TableCell>
                      <Note valeur={s.reactivite} libelle="Réactivité" />
                    </TableCell>
                    <TableCell className="text-sm">{s.disponibilite ?? "—"}</TableCell>
                    <TableCell>
                      <Conformite nom={s.contacts?.societe ?? s.ref ?? "Sous-traitant"} documents={s.conformite.documents} dossier={s} modifiable={profil.role === "direction"} />
                    </TableCell>
                    <TableCell>
                      <Pastille ton={TON_STATUT[s.statut]}>{s.statut}</Pastille>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}
    </>
  );
}
