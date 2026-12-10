import "server-only";
import { cache } from "react";
import { type Cartographie, type Perimetre, perimetreDe } from "@/lib/perimetre";
import { lireSession } from "@/lib/session";
import { lireSocieteActive } from "@/lib/societes-serveur";

/** Opérations et chantiers avec leur société (une seule lecture par requête). */
export const lireCartographie = cache(async (): Promise<Cartographie> => {
  const session = await lireSession();
  if (!session) return { operations: [], chantiers: [] };
  const [ops, chantiers] = await Promise.all([
    session.supabase.from("operations").select("id, ref, societe_id").is("archived_at", null),
    session.supabase.from("chantiers").select("id, ref, societe_id, operation_id").is("archived_at", null),
  ]);
  return { operations: ops.data ?? [], chantiers: chantiers.data ?? [] };
});

/** Le périmètre de la société choisie en haut de l'écran, ou null pour « toutes les sociétés ». */
export const lirePerimetre = cache(async (): Promise<Perimetre | null> => {
  const societe = await lireSocieteActive();
  return societe ? perimetreDe(await lireCartographie(), societe) : null;
});
