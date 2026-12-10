import type { SupabaseClient } from "@supabase/supabase-js";

// Les outils du serveur MCP (CLAUDE.md §8). Ils ne calculent rien eux-mêmes :
// les chiffres viennent des vues de la base (operations_vue, chantiers_vue,
// leads_vue, alertes, objectifs_vue), les mêmes que l'application.

type Resultat = { texte: string };
const ACTIVES = ["Nouveau", "À chiffrer", "Analysé", "Visité", "Offre faite", "Offre acceptée", "Compromis", "Acheté", "En travaux", "En vente"];

const eur = (n: number | null | undefined) =>
  n === null || n === undefined ? "—" : `${new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 }).format(Number(n))} €`;
const pct = (n: number | null | undefined, d = 1) =>
  n === null || n === undefined ? "—" : `${new Intl.NumberFormat("fr-FR", { maximumFractionDigits: d }).format(Number(n))} %`;
const jour = (d: string | null | undefined) => (d ? new Date(`${d.slice(0, 10)}T12:00:00Z`).toLocaleDateString("fr-FR") : "—");

/** Aujourd'hui à Paris (AAAA-MM-JJ). */
export function aujourdhui(maintenant = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(maintenant);
}

/** Lundi de la semaine d'une date AAAA-MM-JJ. */
export function lundi(j: string): string {
  const t = Date.parse(`${j}T12:00:00Z`);
  return new Date(t - ((new Date(t).getUTCDay() + 6) % 7) * 86_400_000).toISOString().slice(0, 10);
}

function erreur(e: { message: string } | null): never | void {
  if (e) throw new Error(`Lecture refusée par la base : ${e.message}`);
}

/** Échappe les caractères spéciaux d'un motif ILIKE et des filtres PostgREST. */
function motif(texte: string): string {
  return `%${texte.replace(/[%_\\]/g, (c) => `\\${c}`).replace(/[,()]/g, " ").trim()}%`;
}

export async function listerOperations(db: SupabaseClient, statut?: string, ville?: string): Promise<Resultat> {
  let q = db
    .from("operations_vue")
    .select("ref, titre, ville, statut, prix_achat, cout_total, revente_nette, benefice, marge_pct, prochaine_action, echeance")
    .is("archived_at", null)
    .order("ref");
  q = statut ? q.eq("statut", statut) : q.in("statut", ACTIVES);
  if (ville) q = q.ilike("ville", motif(ville));
  const { data, error } = await q.limit(100);
  erreur(error);
  if (!data?.length) return { texte: "Aucune opération ne correspond." };
  const lignes = data.map(
    (o) =>
      `- ${o.ref} · ${o.titre ?? ""} (${o.ville ?? "?"}) · ${o.statut} · achat ${eur(o.prix_achat)} · bénéfice ${eur(o.benefice)} · marge ${pct(o.marge_pct)}` +
      (o.prochaine_action ? ` · prochaine action : ${o.prochaine_action} (${jour(o.echeance)})` : ""),
  );
  return { texte: `${data.length} opération(s)${statut ? ` au statut « ${statut} »` : " actives"} :\n${lignes.join("\n")}` };
}

export async function ficheOperation(db: SupabaseClient, ref: string): Promise<Resultat> {
  const { data: o, error } = await db.from("operations_vue").select("*").eq("ref", ref.toUpperCase()).is("archived_at", null).maybeSingle();
  erreur(error);
  if (!o) return { texte: `Opération ${ref} introuvable (ou non visible avec ce compte).` };
  const [{ data: verifs }, { data: lots }] = await Promise.all([
    db.from("verifications").select("categorie, point, statut").eq("operation_id", o.id).is("archived_at", null),
    db.from("lots_revente").select("nom, statut, prix_vente_fai, surface_m2").eq("operation_id", o.id).is("archived_at", null),
  ]);
  const problemes = (verifs ?? []).filter((v) => v.statut === "Problème").map((v) => `${v.categorie} : ${v.point}`);
  return {
    texte: [
      `${o.ref} · ${o.titre ?? ""} — ${o.statut}`,
      `${[o.adresse, o.ville].filter(Boolean).join(", ")} · ${o.type ?? ""} · ${o.surface_m2 ?? "?"} m²`,
      `Prix demandé ${eur(o.prix_demande)} · offre cible ${eur(o.offre_cible)} · prix retenu ${eur(o.prix_achat)} (${eur(o.prix_m2)}/m²)`,
      `Frais de notaire ${eur(o.frais_notaire_retenus)} · travaux ${eur(o.travaux)} · financement ${eur(o.financement_retenu)} · portage ${eur(o.portage)}`,
      `Coût total ${eur(o.cout_total)} · revente FAI ${eur(o.revente_fai_retenue)} · frais de vente ${eur(o.frais_vente_retenus)} · revente nette ${eur(o.revente_nette)}`,
      `Bénéfice ${eur(o.benefice)} · marge ${pct(o.marge_pct)} · avec TVA (${o.regime_tva ?? "?"}) : ${eur(o.benefice_avec_tva)} (${pct(o.marge_avec_tva_pct)})`,
      `Durée ${o.duree_mois ?? "?"} mois · capital nécessaire ${eur(o.capital_necessaire)}`,
      `Dates : offre ${jour(o.date_offre)} · compromis ${jour(o.date_compromis)} · fin des conditions ${jour(o.date_fin_conditions)} · acte ${jour(o.date_acte_achat)}`,
      `Prochaine action : ${o.prochaine_action ?? "—"} (échéance ${jour(o.echeance)})`,
      `Vérifications : ${o.nb_verifications_faites ?? 0}/${o.nb_verifications ?? 0} faites, ${o.nb_verifications_probleme ?? 0} problème(s)${problemes.length ? ` : ${problemes.join(" ; ")}` : ""}`,
      lots?.length ? `Lots : ${lots.map((l) => `${l.nom} (${l.statut ?? "?"}, ${eur(l.prix_vente_fai)})`).join(" ; ")}` : "",
      o.notes ? `Notes : ${o.notes}` : "",
    ]
      .filter(Boolean)
      .join("\n"),
  };
}

export async function listerChantiers(db: SupabaseClient, statut?: string): Promise<Resultat> {
  let q = db
    .from("chantiers_vue")
    .select("ref, nom, ville, statut, avancement_reel, avancement_prevu, jours_retard, budget, depense_ht, reste_budget, nb_problemes_ouverts")
    .is("archived_at", null)
    .order("ref");
  q = statut ? q.eq("statut", statut) : q.neq("statut", "Terminé");
  const { data, error } = await q.limit(100);
  erreur(error);
  if (!data?.length) return { texte: "Aucun chantier ne correspond." };
  return {
    texte: `${data.length} chantier(s) :\n${data
      .map(
        (c) =>
          `- ${c.ref} · ${c.nom} (${c.ville ?? "?"}) · ${c.statut} · avancement ${pct(c.avancement_reel, 0)} (prévu ${pct(c.avancement_prevu, 0)})` +
          `${(c.jours_retard ?? 0) > 0 ? ` · ${c.jours_retard} j de retard` : ""}` +
          `${c.budget !== null ? ` · budget ${eur(c.budget)}, dépensé ${eur(c.depense_ht)}, reste ${eur(c.reste_budget)}` : ""}` +
          `${(c.nb_problemes_ouverts ?? 0) > 0 ? ` · ${c.nb_problemes_ouverts} problème(s) ouvert(s)` : ""}`,
      )
      .join("\n")}`,
  };
}

export async function etatChantier(db: SupabaseClient, ref: string): Promise<Resultat> {
  const { data: c, error } = await db.from("chantiers_vue").select("*").eq("ref", ref.toUpperCase()).is("archived_at", null).maybeSingle();
  erreur(error);
  if (!c) return { texte: `Chantier ${ref} introuvable (ou non visible avec ce compte).` };
  const [lots, problemes, taches, photos, responsable] = await Promise.all([
    db.from("lots_vue").select("nom, budget, depense_ht, avancement_reel").eq("chantier_id", c.id).is("archived_at", null).order("ordre"),
    db.from("problemes").select("titre, gravite, statut, zone, created_at").eq("chantier_id", c.id).neq("statut", "Résolu").is("archived_at", null).order("created_at"),
    db.from("taches").select("titre, statut, fin").eq("chantier_id", c.id).in("statut", ["En cours", "Bloquée"]).is("archived_at", null).order("fin"),
    db
      .from("medias")
      .select("bucket_path, legende, pris_le, created_at")
      .eq("chantier_id", c.id)
      .eq("type", "photo")
      .neq("objet_type", "depense")
      .is("archived_at", null)
      .order("created_at", { ascending: false })
      .limit(5),
    c.responsable_id ? db.from("profiles").select("nom").eq("id", c.responsable_id).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  const liens = new Map<string, string>();
  const chemins = (photos.data ?? []).map((p) => p.bucket_path);
  if (chemins.length) {
    const { data } = await db.storage.from("photos").createSignedUrls(chemins, 3600);
    for (const d of data ?? []) if (d.path && d.signedUrl) liens.set(d.path, d.signedUrl);
  }
  const l = [
    `${c.ref} · ${c.nom} — ${c.statut}`,
    `${[c.adresse, c.ville].filter(Boolean).join(", ")}${responsable.data?.nom ? ` · conduite : ${responsable.data.nom}` : ""}`,
    `Dates : début ${jour(c.date_debut)} · fin prévue ${jour(c.date_fin_prevue)}`,
    `Avancement : ${pct(c.avancement_reel, 0)} réalisé, ${pct(c.avancement_prevu, 0)} prévu à date${(c.jours_retard ?? 0) > 0 ? ` → ${c.jours_retard} jours de retard estimés` : " → dans les temps"}`,
  ];
  if (c.budget !== null) {
    l.push(
      `Budget : ${eur(c.budget)} · dépensé ${eur(c.depense_ht)} HT · engagé ${eur(c.engage_ht)} · reste ${eur(c.reste_budget)}${(c.reste_budget ?? 0) < 0 ? " (DÉPASSÉ)" : ""}` +
        `${(c.depenses_en_attente ?? 0) > 0 ? ` · ${c.depenses_en_attente} dépense(s) à valider` : ""}`,
    );
  }
  if (c.devis_ht !== null && c.devis_ht !== undefined) l.push(`Encaissements : devis ${eur(c.devis_ht)} HT · facturé ${eur(c.facture_ttc)} TTC · encaissé ${eur(c.encaisse)} · reste à encaisser ${eur(c.reste_a_encaisser)}`);
  if (lots.data?.length) l.push(`Lots : ${lots.data.map((x) => `${x.nom} ${pct(x.avancement_reel, 0)}`).join(" · ")}`);
  l.push(
    problemes.data?.length
      ? `Problèmes ouverts (${problemes.data.length}) :\n${problemes.data.map((p) => `  - [${p.gravite}] ${p.titre}${p.zone ? ` (${p.zone})` : ""} · ${p.statut} depuis le ${jour(p.created_at)}`).join("\n")}`
      : "Aucun problème ouvert.",
  );
  if (taches.data?.length) l.push(`Tâches en cours ou bloquées :\n${taches.data.map((t) => `  - ${t.titre} · ${t.statut}${t.fin ? ` (fin ${jour(t.fin)})` : ""}`).join("\n")}`);
  l.push(
    photos.data?.length
      ? `Dernières photos :\n${photos.data.map((p) => `  - ${jour(p.pris_le ?? p.created_at)}${p.legende ? ` · ${p.legende}` : ""}${liens.get(p.bucket_path) ? ` · ${liens.get(p.bucket_path)}` : ""}`).join("\n")}`
      : "Aucune photo.",
  );
  return { texte: l.join("\n") };
}

export async function alertes(db: SupabaseClient): Promise<Resultat> {
  const { data, error } = await db.from("alertes").select("gravite, categorie, titre, detail");
  erreur(error);
  if (!data?.length) return { texte: "Aucune alerte : toutes les règles sont respectées." };
  const tri = [...data].sort((a, b) => (a.gravite === b.gravite ? 0 : a.gravite === "haute" ? -1 : 1));
  const urgentes = tri.filter((a) => a.gravite === "haute").length;
  return {
    texte: `${data.length} alerte(s), dont ${urgentes} urgente(s) :\n${tri.map((a) => `- ${a.gravite === "haute" ? "URGENT" : "à surveiller"} · ${a.categorie} · ${a.titre} — ${a.detail}`).join("\n")}`,
  };
}

export async function pipelineRenovation(db: SupabaseClient): Promise<Resultat> {
  const { data, error } = await db.from("leads_vue").select("ref, etape, ville, besoin, devis_ht, marge_ponderee, probabilite, prochaine_action, echeance").is("archived_at", null);
  erreur(error);
  const etapes = ["Nouveau", "Qualifié", "Visite planifiée", "Visite faite", "Devis en cours", "Devis envoyé", "Négociation", "Signé", "Perdu"];
  const lignes = etapes.map((e) => {
    const l = (data ?? []).filter((x) => x.etape === e);
    const devis = l.reduce((s, x) => s + Number(x.devis_ht ?? 0), 0);
    const pondere = l.reduce((s, x) => s + Number(x.marge_ponderee ?? 0), 0);
    return `- ${e} : ${l.length} lead(s)${devis ? ` · devis ${eur(devis)} HT` : ""}${pondere ? ` · marge pondérée ${eur(pondere)}` : ""}`;
  });
  const ouverts = (data ?? []).filter((x) => x.etape !== "Signé" && x.etape !== "Perdu");
  const chauds = ouverts.filter((x) => x.etape === "Devis envoyé" || x.etape === "Négociation");
  return {
    texte: [
      `Pipeline rénovation : ${ouverts.length} lead(s) ouvert(s), marge pondérée totale ${eur(ouverts.reduce((s, x) => s + Number(x.marge_ponderee ?? 0), 0))}.`,
      ...lignes,
      chauds.length ? `Devis en attente de réponse :\n${chauds.map((x) => `  - ${x.ref} · ${x.ville ?? ""} · ${x.besoin ?? ""} · ${eur(x.devis_ht)} HT · ${x.probabilite ?? "?"} %`).join("\n")}` : "",
    ]
      .filter(Boolean)
      .join("\n"),
  };
}

export async function rechercherContact(db: SupabaseClient, texte: string): Promise<Resultat> {
  const m = motif(texte);
  if (m.length < 4) return { texte: "Donnez au moins deux caractères." };
  const { data, error } = await db
    .from("contacts")
    .select("type, societe, prenom, nom, telephone, email, ville")
    .is("archived_at", null)
    .or(`nom.ilike.${m},prenom.ilike.${m},societe.ilike.${m},email.ilike.${m},telephone.ilike.${m},ville.ilike.${m}`)
    .order("nom")
    .limit(20);
  erreur(error);
  if (!data?.length) return { texte: `Aucun contact pour « ${texte} ».` };
  return {
    texte: `${data.length} contact(s) :\n${data
      .map((c) => `- ${[c.prenom, c.nom].filter(Boolean).join(" ")}${c.societe ? ` (${c.societe})` : ""} · ${c.type} · ${c.ville ?? ""} · ${c.telephone ?? "—"} · ${c.email ?? "—"}`)
      .join("\n")}`,
  };
}

const LIBELLES: Record<string, string> = {
  appels: "appels",
  contacts_utiles: "contacts utiles",
  biens_recus: "biens reçus",
  analyses: "analyses",
  visites: "visites",
  devis: "devis envoyés",
  relances: "relances faites",
  signatures: "signatures",
  operations_achetees: "opérations achetées",
  chiffre_affaires_ht: "chiffre d'affaires HT",
};

export async function resumeSemaine(db: SupabaseClient, maintenant = new Date()): Promise<Resultat> {
  const fin = aujourdhui(maintenant);
  const debut = lundi(fin);
  const [activite, objectifs, problemes, photos] = await Promise.all([
    db.rpc("resume_activite", { p_debut: debut, p_fin: fin }),
    db.from("objectifs_vue").select("indicateur, cible, realise, profil_nom, date_debut, date_fin").is("archived_at", null).lte("date_debut", fin).gte("date_fin", fin),
    db.from("problemes").select("statut, created_at, resolu_le").is("archived_at", null).or(`created_at.gte.${debut},resolu_le.gte.${debut}`),
    db.from("medias").select("id", { count: "exact", head: true }).eq("type", "photo").gte("created_at", debut).is("archived_at", null),
  ]);
  erreur(activite.error);
  const parPersonne = new Map<string, string[]>();
  for (const a of (activite.data ?? []) as { profil: string; indicateur: string; valeur: number }[]) {
    if (!Number(a.valeur)) continue;
    const v = a.indicateur === "chiffre_affaires_ht" ? eur(a.valeur) : String(Number(a.valeur));
    parPersonne.set(a.profil, [...(parPersonne.get(a.profil) ?? []), `${v} ${LIBELLES[a.indicateur] ?? a.indicateur}`]);
  }
  const ouverts = (problemes.data ?? []).filter((p) => p.created_at >= debut).length;
  const resolus = (problemes.data ?? []).filter((p) => p.resolu_le && p.resolu_le >= debut).length;
  return {
    texte: [
      `Semaine du ${jour(debut)} au ${jour(fin)}.`,
      parPersonne.size
        ? `Activité :\n${[...parPersonne].map(([p, v]) => `- ${p} : ${v.join(", ")}`).join("\n")}`
        : "Aucune activité enregistrée cette semaine.",
      `Chantiers : ${photos.count ?? 0} photo(s), ${ouverts} problème(s) signalé(s), ${resolus} résolu(s).`,
      objectifs.data?.length
        ? `Objectifs en cours :\n${objectifs.data
            .map((o) => {
              const ca = o.indicateur === "chiffre_affaires_ht";
              const r = Number(o.realise ?? 0);
              const c = Number(o.cible ?? 0);
              return `- ${o.profil_nom ?? "Équipe"} · ${LIBELLES[o.indicateur] ?? o.indicateur} : ${ca ? eur(r) : r} / ${ca ? eur(c) : c} (${c ? Math.round((100 * r) / c) : 0} %, jusqu'au ${jour(o.date_fin)})`;
            })
            .join("\n")}`
        : "Aucun objectif en cours.",
    ].join("\n"),
  };
}

// ---------------------------------------------------------------------------
// Écriture (seulement si MCP_ECRITURE=oui) : la RLS du compte s'applique.
// ---------------------------------------------------------------------------

export async function ajouterNote(db: SupabaseClient, objet: string, texte: string): Promise<Resultat> {
  const ref = objet.trim().toUpperCase();
  const t = texte.trim();
  if (!t || t.length > 4000) return { texte: "La note doit faire entre 1 et 4 000 caractères." };
  if (ref.startsWith("CH-")) {
    const { data: c } = await db.from("chantiers_vue").select("id").eq("ref", ref).maybeSingle();
    if (!c) return { texte: `Chantier ${ref} introuvable.` };
    const { error } = await db.from("journal_chantier").insert({ chantier_id: c.id, texte: t, date_journal: aujourdhui() });
    if (error) return { texte: `Note refusée : ${error.message}` };
    return { texte: `Note ajoutée au journal du chantier ${ref}.` };
  }
  if (ref.startsWith("IM-")) {
    const { data: o } = await db.from("operations").select("id, notes").eq("ref", ref).maybeSingle();
    if (!o) return { texte: `Opération ${ref} introuvable.` };
    const notes = `${o.notes ? `${o.notes}\n` : ""}${new Date().toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" })} : ${t}`;
    const { error } = await db.from("operations").update({ notes }).eq("id", o.id);
    if (error) return { texte: `Note refusée : ${error.message}` };
    return { texte: `Note ajoutée à l'opération ${ref}.` };
  }
  return { texte: "Objet non reconnu : donnez une référence de chantier (CH-…) ou d'opération (IM-…)." };
}

export async function creerTache(db: SupabaseClient, chantier: string, titre: string, assigne?: string, echeance?: string): Promise<Resultat> {
  const ref = chantier.trim().toUpperCase();
  const { data: c } = await db.from("chantiers_vue").select("id").eq("ref", ref).maybeSingle();
  if (!c) return { texte: `Chantier ${ref} introuvable.` };
  if (echeance && !/^\d{4}-\d{2}-\d{2}$/.test(echeance)) return { texte: "Échéance attendue au format AAAA-MM-JJ." };
  const tache: Record<string, unknown> = { chantier_id: c.id, titre: titre.trim().slice(0, 200), fin: echeance ?? null };
  let qui = "";
  if (assigne?.trim()) {
    const { data: personnes } = await db.from("profiles").select("id, nom").ilike("nom", motif(assigne)).eq("actif", true).limit(2);
    if (personnes?.length === 1) {
      tache.assigne_profil_id = personnes[0].id;
      qui = ` · assignée à ${personnes[0].nom}`;
    } else {
      const { data: st } = await db.from("sous_traitants").select("id, contacts!inner(societe)").ilike("contacts.societe", motif(assigne)).limit(2);
      if (st?.length !== 1) return { texte: `Personne ou sous-traitant « ${assigne} » introuvable ou ambigu.` };
      tache.assigne_sous_traitant_id = st[0].id;
      qui = ` · assignée à ${assigne}`;
    }
  }
  const { error } = await db.from("taches").insert(tache);
  if (error) return { texte: `Tâche refusée : ${error.message}` };
  return { texte: `Tâche « ${tache.titre} » créée sur ${ref}${qui}${echeance ? ` · échéance ${jour(echeance)}` : ""}.` };
}
