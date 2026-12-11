// Ce qui appartient à une société (D-096). Une opération appartient à sa société ; un chantier
// à la société qui le réalise ET à celle de l'opération qu'il sert (c'est leur lien) ; les
// clients, devis, sous-traitants et la limite de chantiers simultanés à la rénovation ; les
// agences au marchand de biens. Les paramètres et le reste n'appartiennent qu'au groupe.
import type { Societe } from "@/lib/societes";

export type Cartographie = {
  operations: { id: string; ref: string | null; societe_id: string | null }[];
  chantiers: { id: string; ref: string | null; societe_id: string | null; operation_id: string | null }[];
};

export type Perimetre = {
  societe: Societe;
  operations: Set<string>;
  chantiers: Set<string>;
  refs: Set<string>;
  renovation: boolean;
  marchand: boolean;
};

export function perimetreDe(carto: Cartographie, societe: Societe): Perimetre {
  const operations = new Set(carto.operations.filter((o) => o.societe_id === societe.id).map((o) => o.id));
  const chantiers = new Set(carto.chantiers.filter((c) => c.societe_id === societe.id || (c.operation_id !== null && operations.has(c.operation_id))).map((c) => c.id));
  const refs = new Set<string>();
  for (const o of carto.operations) if (o.ref && operations.has(o.id)) refs.add(o.ref);
  for (const c of carto.chantiers) if (c.ref && chantiers.has(c.id)) refs.add(c.ref);
  return { societe, operations, chantiers, refs, renovation: societe.activite === "Rénovation", marchand: societe.activite === "Marchand de biens" };
}

/** Une référence (IM-001, CH-002, DV-003…) est-elle dans le périmètre ? Sans société choisie : tout l'est. */
export function refDansPerimetre(p: Perimetre | null, ref: string | null | undefined): boolean {
  if (!p) return true;
  if (!ref) return false;
  const prefixe = ref.slice(0, 2);
  if (prefixe === "IM" || prefixe === "CH") return p.refs.has(ref);
  if (prefixe === "RV" || prefixe === "DV" || prefixe === "FA" || prefixe === "ST") return p.renovation;
  if (prefixe === "AG") return p.marchand;
  return false;
}

/** Même règle pour un objet relié par son type (relances, médias, rendez-vous…). */
export function objetDansPerimetre(p: Perimetre | null, type: string, id: string | null | undefined): boolean {
  if (!p) return true;
  if (type === "operation") return !!id && p.operations.has(id);
  if (type === "chantier") return !!id && p.chantiers.has(id);
  if (type === "lead" || type === "devis") return p.renovation;
  if (type === "agence") return p.marchand;
  return true; // un contact appartient au carnet commun
}

/** Société qui porte une référence, pour sa pastille quand toutes les sociétés sont affichées. */
export function societeDeRef(carto: Cartographie, societes: Societe[], ref: string | null | undefined): Societe | null {
  if (!ref) return null;
  const parId = (id: string | null | undefined) => societes.find((s) => s.id === id) ?? null;
  if (ref.startsWith("IM")) return parId(carto.operations.find((o) => o.ref === ref)?.societe_id);
  if (ref.startsWith("CH")) return parId(carto.chantiers.find((c) => c.ref === ref)?.societe_id);
  if (["RV", "DV", "FA", "ST"].includes(ref.slice(0, 2))) return societes.find((s) => s.activite === "Rénovation") ?? null;
  return null;
}
