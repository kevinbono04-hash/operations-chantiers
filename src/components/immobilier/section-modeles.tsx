import { HandCoins, Landmark, PiggyBank, Sigma, Users } from "lucide-react";
import Link from "next/link";
import { BarreAvancement } from "@/components/commun/barre-avancement";
import { CarteChiffre } from "@/components/commun/carte-chiffre";
import { EtatVide } from "@/components/commun/etat-vide";
import { Pastille } from "@/components/commun/pastille";
import {
  BoutonCompteRenduSpv,
  BoutonRetirerApport,
  FormulaireAccompagnement,
  FormulaireApportSpv,
  FormulaireReglesSpv,
  StatutEtape,
} from "@/components/immobilier/modeles";
import { Bloc } from "@/components/tableaux/commun";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { avancementEtapes, remunerationClub, repartitionSpv } from "@/lib/calculs/spv";
import { nomContact } from "@/lib/contacts";
import { aujourdhuiParis, date, euros, pourcent } from "@/lib/format";
import type { DonneesCompteRenduSpv } from "@/lib/pdf/compte-rendu-spv";
import { exigerAcces } from "@/lib/session";
import { societesParId } from "@/lib/societes-serveur";
import type { Database } from "@/lib/supabase/database.types";
import { cn } from "@/lib/utils";

type Operation = Database["public"]["Views"]["operations_vue"]["Row"];
type ContactCourt = { id: string; societe: string | null; prenom: string | null; nom: string | null };
const nomDe = (c: ContactCourt) => c.societe ?? nomContact(c);

/** Bénéfice retenu : le réel figé à la vente, sinon le prévu de la fiche. */
function beneficeRetenu(op: Operation) {
  return op.cloture_benefice !== null ? { montant: op.cloture_benefice, nature: "réel" } : { montant: op.benefice ?? 0, nature: "prévu" };
}

// -----------------------------------------------------------------------------
// Onglet « Investisseurs » d'un SPV
// -----------------------------------------------------------------------------

export async function SectionSpv({ op, modifiable }: { op: Operation; modifiable: boolean }) {
  const { supabase } = await exigerAcces("/immobilier");
  const id = op.id!;
  const [{ data: apports }, { data: investisseurs }, societes] = await Promise.all([
    supabase
      .from("spv_apports")
      .select("id, contact_id, montant, verse_le, contacts(id, societe, prenom, nom)")
      .eq("operation_id", id)
      .is("archived_at", null)
      .order("montant", { ascending: false }),
    modifiable ? supabase.from("contacts").select("id, societe, prenom, nom").eq("type", "investisseur").is("archived_at", null).order("nom") : Promise.resolve({ data: [] }),
    societesParId(),
  ]);
  const operateur = (op.societe_id && societes.get(op.societe_id)?.nom) || "La société";
  const benefice = beneficeRetenu(op);
  const taux = op.spv_rendement_prioritaire_pct ?? 0;
  const partSurplus = op.spv_part_surplus_investisseurs_pct ?? 0;
  const r = repartitionSpv({
    apports: (apports ?? []).map((a) => ({ id: a.id, nom: a.contacts ? nomDe(a.contacts) : `${operateur} (opérateur)`, montant: a.montant, verse_le: a.verse_le, operateur: !a.contact_id })),
    benefice: benefice.montant,
    dateFin: op.date_vente,
    dureeMois: op.duree_mois,
    tauxPrioritaire: taux,
    partSurplusInvestisseurs: partSurplus,
  });
  const regles = `Rendement prioritaire de ${pourcent(taux)} par an, puis ${pourcent(partSurplus)} du surplus aux investisseurs et ${pourcent(100 - partSurplus)} à l'opérateur.`;
  const pdf: DonneesCompteRenduSpv = {
    reference: op.ref ?? "",
    titre: op.titre ?? "",
    societe: operateur,
    date: date(aujourdhuiParis()),
    nature: benefice.nature,
    benefice: euros(benefice.montant),
    regles,
    lignes: r.lignes.map((l) => ({
      nom: l.nom,
      apport: euros(l.montant),
      part: pourcent(l.part),
      prioritaire: euros(l.prioritaire),
      surplus: euros(l.surplus),
      gain: euros(l.gain),
      recoit: euros(l.recoit),
      rendement: pourcent(l.rendementPct),
    })),
    total: { apport: euros(r.capital), gain: euros(r.lignes.reduce((s, l) => s + l.gain, 0)), recoit: euros(r.lignes.reduce((s, l) => s + l.recoit, 0)) },
    operateur: euros(r.remunerationOperateur),
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <CarteChiffre libelle="Capital apporté" valeur={euros(r.capital)} Icone={Users} detail={`${r.lignes.length} apport${r.lignes.length > 1 ? "s" : ""}`} />
        <CarteChiffre libelle={`Bénéfice ${benefice.nature}`} valeur={euros(r.benefice)} Icone={Sigma} ton={r.benefice < 0 ? "danger" : "neutre"} detail="À répartir à la revente" />
        <CarteChiffre
          libelle="Rendement prioritaire"
          valeur={euros(r.totalPrioritaire)}
          Icone={PiggyBank}
          ton={r.prioritaireComplet ? "bon" : "alerte"}
          detail={r.prioritaireComplet ? `${pourcent(taux)} par an, servi en entier` : "Servi en partie seulement"}
        />
        <CarteChiffre libelle="Rémunération de l'opérateur" valeur={euros(r.remunerationOperateur)} Icone={Landmark} detail={`${pourcent(100 - partSurplus)} du surplus`} />
      </div>

      <Bloc titre="Répartition à la revente">
        <p className="mb-3 text-sm text-muted-foreground">
          {regles} Calcul sur le bénéfice {benefice.nature}
          {benefice.nature === "prévu" ? " de la fiche : il se met à jour avec le calculateur." : ", figé à la vente."}
        </p>
        {r.lignes.length === 0 ? (
          <EtatVide Icone={HandCoins} titre="Aucun apport" description="Ajoutez l'apport de chaque investisseur : la part de chacun se calcule aussitôt." />
        ) : (
          <div className="relative -mx-4 overflow-x-auto px-4">
            <Table data-testid="repartition-spv">
              <TableHeader>
                <TableRow>
                  <TableHead>Investisseur</TableHead>
                  <TableHead className="text-right">Apport</TableHead>
                  <TableHead className="text-right">Part</TableHead>
                  <TableHead className="text-right">Prioritaire</TableHead>
                  <TableHead className="text-right">Surplus</TableHead>
                  <TableHead className="text-right">Gain</TableHead>
                  <TableHead className="text-right">Reçoit</TableHead>
                  <TableHead className="text-right">Rendement</TableHead>
                  {modifiable && <TableHead className="w-12"><span className="sr-only">Actions</span></TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {r.lignes.map((l) => (
                  <TableRow key={l.id} data-testid="ligne-spv">
                    <TableCell className="font-medium">
                      {l.nom}
                      {l.verse_le && <span className="block text-xs font-normal text-muted-foreground">versé le {date(l.verse_le)}</span>}
                    </TableCell>
                    <TableCell className="chiffres text-right">{euros(l.montant)}</TableCell>
                    <TableCell className="chiffres text-right">{pourcent(l.part)}</TableCell>
                    <TableCell className="chiffres text-right">{euros(l.prioritaire)}</TableCell>
                    <TableCell className="chiffres text-right">{euros(l.surplus)}</TableCell>
                    <TableCell className={cn("chiffres text-right font-medium", l.gain < 0 && "text-destructive")}>{euros(l.gain)}</TableCell>
                    <TableCell className="chiffres text-right font-semibold">{euros(l.recoit)}</TableCell>
                    <TableCell className="chiffres text-right">{pourcent(l.rendementPct)}</TableCell>
                    {modifiable && (
                      <TableCell>
                        <BoutonRetirerApport id={l.id} nom={l.nom} />
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
              <TableFooter>
                <TableRow>
                  <TableCell>Rémunération de l&apos;opérateur</TableCell>
                  <TableCell colSpan={4} />
                  <TableCell className="chiffres text-right">{euros(r.remunerationOperateur)}</TableCell>
                  <TableCell colSpan={modifiable ? 3 : 2} />
                </TableRow>
              </TableFooter>
            </Table>
          </div>
        )}
        {r.lignes.length > 0 && (
          <div className="mt-3">
            <BoutonCompteRenduSpv donnees={pdf} />
          </div>
        )}
      </Bloc>

      {modifiable && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Bloc titre="Ajouter un apport">
            <FormulaireApportSpv operationId={id} investisseurs={(investisseurs ?? []).map((c) => ({ id: c.id, nom: nomDe(c) }))} operateur={operateur} />
            <p className="mt-2 text-xs text-muted-foreground">
              Un investisseur absent de la liste ? Ajoutez-le dans <Link href="/contacts/nouveau" className="underline">le carnet</Link>, type « Investisseur ».
            </p>
          </Bloc>
          <Bloc titre="Règles de partage">
            <FormulaireReglesSpv operationId={id} prioritaire={op.spv_rendement_prioritaire_pct} surplus={op.spv_part_surplus_investisseurs_pct} />
          </Bloc>
        </div>
      )}
    </div>
  );
}

// -----------------------------------------------------------------------------
// Onglet « Accompagnement » d'une opération du Club
// -----------------------------------------------------------------------------

const TON_ETAPE: Record<string, "bon" | "info" | "neutre"> = { Faite: "bon", "En cours": "info", "À faire": "neutre" };

export async function SectionClub({ op, modifiable }: { op: Operation; modifiable: boolean }) {
  const { supabase } = await exigerAcces("/immobilier");
  const id = op.id!;
  const [{ data: accompagnement }, { data: etapes }, { data: membres }, { data: chantiersLies }] = await Promise.all([
    supabase
      .from("accompagnements_club")
      .select("membre_id, formule, honoraires, pourcentage, notes, contacts(id, societe, prenom, nom, telephone)")
      .eq("operation_id", id)
      .maybeSingle(),
    supabase.from("etapes_club").select("id, ordre, nom, livrable, statut, date_prevue, faite_le").eq("operation_id", id).is("archived_at", null).order("ordre"),
    modifiable ? supabase.from("contacts").select("id, societe, prenom, nom").in("type", ["client", "investisseur", "autre"]).is("archived_at", null).order("nom") : Promise.resolve({ data: [] }),
    // Le chantier des travaux du membre : le seul pont entre le Club et les chantiers.
    supabase.from("chantiers").select("ref, nom, statut").eq("operation_id", id).is("archived_at", null).order("ref"),
  ]);
  const liste = etapes ?? [];
  const chantier = chantiersLies?.[0];
  const a = avancementEtapes(liste);
  const benefice = beneficeRetenu(op);
  const remuneration = accompagnement ? remunerationClub({ ...accompagnement, benefice: benefice.montant }) : 0;
  const membre = accompagnement?.contacts;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <CarteChiffre libelle="Membre accompagné" valeur={membre ? nomDe(membre) : "À choisir"} Icone={Users} href={membre ? `/contacts/${membre.id}` : undefined} detail={membre?.telephone ?? undefined} />
        <CarteChiffre libelle="Avancement" valeur={`${a.faites} / ${a.total}`} Icone={Sigma} detail={a.enCours ? `En cours : ${a.enCours.nom}` : "Accompagnement terminé"} />
        <CarteChiffre libelle="Formule" valeur={accompagnement?.formule ?? "—"} Icone={HandCoins} detail={accompagnement?.formule === "Honoraires fixes" ? "Montant convenu" : accompagnement?.pourcentage !== null && accompagnement ? pourcent(accompagnement.pourcentage) : undefined} />
        <CarteChiffre libelle="Rémunération du Club" valeur={euros(remuneration)} Icone={Landmark} ton={remuneration < 0 ? "danger" : "bon"} detail={`Sur le bénéfice ${benefice.nature} de ${euros(benefice.montant)}`} />
      </div>

      <Bloc titre="Étapes et livrables">
        <div className="mb-3">
          <BarreAvancement reel={a.pct} libelle="Avancement de l'accompagnement" />
        </div>
        <ol data-testid="etapes-club">
          {liste.map((e) => (
            <li key={e.id} className="flex flex-wrap items-center gap-3 border-b py-2.5 last:border-b-0">
              <span className="chiffres flex size-7 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold">{e.ordre / 10}</span>
              <div className="min-w-0 flex-1">
                <p className="font-medium">{e.nom}</p>
                <p className="text-xs text-muted-foreground">
                  Remis : {e.livrable ?? "—"}
                  {e.statut === "Faite" && e.faite_le ? ` · fait le ${date(e.faite_le)}` : e.date_prevue ? ` · prévu le ${date(e.date_prevue)}` : ""}
                </p>
                {e.nom === "Travaux" && chantier && (
                  <p className="text-xs">
                    Chantier :{" "}
                    <Link href={`/chantiers/${chantier.ref}`} className="font-medium text-primary hover:underline" data-testid="chantier-club">
                      {chantier.ref} · {chantier.statut}
                    </Link>
                  </p>
                )}
              </div>
              {modifiable ? <StatutEtape id={e.id} nom={e.nom} statut={e.statut} modifiable /> : <Pastille ton={TON_ETAPE[e.statut]}>{e.statut}</Pastille>}
            </li>
          ))}
        </ol>
      </Bloc>

      {modifiable && (
        <Bloc titre="Le membre et la formule">
          <FormulaireAccompagnement operationId={id} membres={(membres ?? []).map((c) => ({ id: c.id, nom: nomDe(c) }))} accompagnement={accompagnement} />
        </Bloc>
      )}
    </div>
  );
}
