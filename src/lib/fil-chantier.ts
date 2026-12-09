// Fil d'activité unique d'un chantier (fusion.md, partie D) : notes du journal,
// problèmes signalés ou résolus, photos et tâches terminées, du plus récent au
// plus ancien. Les photos prises d'affilée par la même personne sont regroupées.

export type ElementFil =
  | { cle: string; type: "note"; date: string; auteur: string | null; texte: string; meteo: string | null }
  | { cle: string; type: "probleme"; date: string; auteur: string | null; titre: string; gravite: string }
  | { cle: string; type: "resolution"; date: string; titre: string }
  | { cle: string; type: "tache"; date: string; titre: string }
  | { cle: string; type: "photos"; date: string; auteur: string | null; ids: string[] };

export type SourcesFil = {
  notes: { id: string; created_at: string; auteur: string | null; texte: string; meteo: string | null }[];
  problemes: { id: string; created_at: string; auteur: string | null; titre: string; gravite: string; resolu_le: string | null }[];
  taches: { id: string; titre: string; statut: string; updated_at: string }[];
  photos: { id: string; pris_le: string; auteur: string | null }[];
};

/** Deux photos du même auteur à moins de 30 minutes d'écart forment un seul envoi. */
export const ECART_ENVOI_MS = 30 * 60 * 1000;

export function construireFil(s: SourcesFil): ElementFil[] {
  const fil: ElementFil[] = [];

  for (const n of s.notes) {
    fil.push({ cle: `note:${n.id}`, type: "note", date: n.created_at, auteur: n.auteur, texte: n.texte, meteo: n.meteo });
  }
  for (const p of s.problemes) {
    fil.push({ cle: `pb:${p.id}`, type: "probleme", date: p.created_at, auteur: p.auteur, titre: p.titre, gravite: p.gravite });
    if (p.resolu_le) fil.push({ cle: `res:${p.id}`, type: "resolution", date: p.resolu_le, titre: p.titre });
  }
  for (const t of s.taches) {
    if (t.statut === "Terminée") fil.push({ cle: `tache:${t.id}`, type: "tache", date: t.updated_at, titre: t.titre });
  }

  const photos = [...s.photos].sort((a, b) => Date.parse(b.pris_le) - Date.parse(a.pris_le));
  let envoi: Extract<ElementFil, { type: "photos" }> | null = null;
  let derniere = 0;
  for (const p of photos) {
    const t = Date.parse(p.pris_le);
    if (envoi && envoi.auteur === p.auteur && derniere - t <= ECART_ENVOI_MS) {
      envoi.ids.push(p.id);
    } else {
      envoi = { cle: `photos:${p.id}`, type: "photos", date: p.pris_le, auteur: p.auteur, ids: [p.id] };
      fil.push(envoi);
    }
    derniere = t;
  }

  return fil.sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
}
