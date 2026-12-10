"use server";

import { z } from "zod";
import type { Retour } from "@/app/actions/parametres";
import { heureParisVersUtc } from "@/lib/exif";
import { aujourdhuiParis, plusJours } from "@/lib/format";
import type { DonneesRapportChantier } from "@/lib/pdf/donnees-rapport";
import { liensPhotos } from "@/lib/photos-serveur";
import { exigerRole } from "@/lib/session";

// Données du rapport hebdomadaire d'un chantier (les 7 derniers jours). Lecture seule :
// la RLS limite au périmètre de la personne ; le budget n'est joint que pour ceux qui
// voient les coûts, et le rapport ne contient jamais de prix de vente ni de marge.

export async function donneesRapportChantier(ref: string): Promise<Retour & { donnees?: DonneesRapportChantier }> {
  const { supabase, profil } = await exigerRole(["direction", "developpement", "execution"]);
  if (!z.string().regex(/^CH-\d+$/).safeParse(ref).success) return { ok: false, message: "Chantier inconnu." };
  const { data: ch } = await supabase.from("chantiers_vue").select("*").eq("ref", ref).is("archived_at", null).maybeSingle();
  if (!ch?.id) return { ok: false, message: "Chantier introuvable." };

  const fin = aujourdhuiParis();
  const debut = plusJours(fin, -6);
  const [a, m, j] = debut.split("-").map(Number);
  const depuis = heureParisVersUtc(a, m, j, 0, 0, 0).toISOString();
  const [entete, responsable, lots, taches, problemes, notes, photos] = await Promise.all([
    supabase.from("modeles_messages").select("texte").eq("code", "entete_documents").maybeSingle(),
    ch.responsable_id ? supabase.from("profiles").select("nom").eq("id", ch.responsable_id).maybeSingle() : Promise.resolve({ data: null }),
    supabase.from("lots_vue").select("nom, avancement_reel").eq("chantier_id", ch.id).is("archived_at", null).order("ordre"),
    supabase.from("taches").select("titre, statut, avancement, debut, updated_at").eq("chantier_id", ch.id).is("archived_at", null).order("debut"),
    supabase.from("problemes").select("titre, gravite, zone, statut, resolu_le").eq("chantier_id", ch.id).is("archived_at", null).order("created_at"),
    supabase.from("journal_chantier").select("date_journal, texte").eq("chantier_id", ch.id).gte("date_journal", debut).is("archived_at", null).order("date_journal"),
    supabase
      .from("medias")
      .select("bucket_path, miniature_path, legende, pris_le, created_at")
      .eq("chantier_id", ch.id)
      .eq("type", "photo")
      .neq("objet_type", "depense")
      .gte("created_at", depuis)
      .is("archived_at", null)
      .order("created_at", { ascending: false })
      .limit(12),
  ]);
  const listePhotos = photos.data ?? [];
  const liens = await liensPhotos(supabase, listePhotos.map((m) => m.miniature_path ?? m.bucket_path));
  const listeTaches = taches.data ?? [];
  const finSemaineProchaine = plusJours(fin, 7);
  const voitCouts = profil.role === "direction" || profil.role === "execution";

  return {
    ok: true,
    message: "Rapport prêt.",
    donnees: {
      entete: entete.data?.texte ?? "Opérations & Chantiers",
      ref: ch.ref ?? ref,
      nom: ch.nom ?? "",
      adresse: [ch.adresse, ch.ville].filter(Boolean).join(", ") || null,
      statut: ch.statut,
      debut,
      fin,
      dateDebut: ch.date_debut,
      dateFinPrevue: ch.date_fin_prevue,
      responsable: responsable.data?.nom ?? null,
      avancementReel: ch.avancement_reel,
      avancementPrevu: ch.avancement_prevu,
      joursRetard: ch.jours_retard,
      lots: (lots.data ?? []).map((l) => ({ nom: l.nom ?? "", avancement: l.avancement_reel })),
      tachesTerminees: listeTaches.filter((t) => t.statut === "Terminée" && t.updated_at >= depuis).map((t) => t.titre),
      tachesEnCours: listeTaches.filter((t) => t.statut === "En cours" || t.statut === "Bloquée").map((t) => ({ titre: t.titre, statut: t.statut, avancement: t.avancement })),
      tachesAVenir: listeTaches
        .filter((t) => t.statut === "À faire" && t.debut !== null && t.debut <= finSemaineProchaine)
        .map((t) => ({ titre: t.titre, debut: t.debut })),
      problemesOuverts: (problemes.data ?? []).filter((p) => p.statut !== "Résolu").map((p) => ({ titre: p.titre, gravite: p.gravite, zone: p.zone })),
      problemesResolus: (problemes.data ?? []).filter((p) => p.statut === "Résolu" && p.resolu_le !== null && p.resolu_le >= depuis).map((p) => p.titre),
      notes: (notes.data ?? []).filter((n) => n.texte).map((n) => ({ date: n.date_journal, texte: n.texte ?? "" })),
      budget: voitCouts ? { budget: ch.budget, depense: ch.depense_ht, engage: ch.engage_ht, reste: ch.reste_budget } : null,
      photos: listePhotos.flatMap((m) => {
        const url = liens.get(m.miniature_path ?? m.bucket_path);
        return url ? [{ url, legende: m.legende, date: m.pris_le ?? m.created_at }] : [];
      }),
    },
  };
}
