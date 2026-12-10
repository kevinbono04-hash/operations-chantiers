import { Pastille, type Ton } from "@/components/commun/pastille";
import { PrioritesSemaine, RevueSemaine } from "@/components/semaine";
import { aujourdhuiParis, date } from "@/lib/format";
import { agendaSemaine, lundiDe, TYPES_AGENDA, type TypeAgenda } from "@/lib/semaine";
import { lireAgenda } from "@/lib/semaine-serveur";
import type { Profil } from "@/lib/session";
import type { Societe } from "@/lib/societes";
import type { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { Bloc, Ligne } from "./commun";

type Client = Awaited<ReturnType<typeof createClient>>;

export const TON_IMPACT: Record<string, Ton> = { Fort: "danger", Moyen: "alerte", Faible: "neutre" };
export const TON_AGENDA: Partial<Record<TypeAgenda, Ton>> = { rdv: "info", decision: "alerte", acte: "bon", vente: "bon", facture: "info", investisseur: "info" };
/** Au-delà, le jour affiche « et N autres » pour garder l'agenda lisible sur téléphone. */
const PAR_JOUR = 4;

/**
 * « Ma semaine » : les 3 priorités, les décisions à prendre, l'agenda des 7 jours ; pour la
 * direction, la revue de la semaine et les chiffres de chaque société avec leur trésorerie.
 */
export async function BlocsSemaine({ supabase, profil, societe }: { supabase: Client; profil: Profil; societe: Societe | null }) {
  const direction = profil.role === "direction";
  const aujourdhui = aujourdhuiParis();
  const semaine = lundiDe(aujourdhui);
  let requeteDecisions = supabase
    .from("decisions")
    .select("id, ref, titre, echeance, impact, decideur_id, profiles!decisions_decideur_id_fkey(nom)")
    .eq("statut", "Ouverte")
    .is("archived_at", null)
    .order("echeance", { nullsFirst: false });
  if (societe) requeteDecisions = requeteDecisions.or(`societe_id.eq.${societe.id},societe_id.is.null`);
  const [priorites, decisions, elements, points, coches] = await Promise.all([
    supabase.from("priorites_semaine").select("id, rang, texte, faite").eq("semaine", semaine).is("archived_at", null).order("rang"),
    requeteDecisions,
    lireAgenda(supabase, aujourdhui, societe?.id ?? null),
    direction ? supabase.from("revue_points").select("id, libelle").is("archived_at", null).order("ordre") : Promise.resolve({ data: [] }),
    direction ? supabase.from("revue_coches").select("point_id").eq("semaine", semaine).eq("fait", true) : Promise.resolve({ data: [] }),
  ]);
  const agenda = agendaSemaine(elements, aujourdhui);
  const aPrendre = decisions.data ?? [];
  const nbAgenda = agenda.reduce((s, j) => s + j.elements.length, 0);

  return (
    <section aria-label="Cette semaine" className="mb-4 grid gap-4 lg:mb-6 lg:grid-cols-3 lg:items-start">
      <Bloc titre="Les 3 priorités de la semaine">
        <PrioritesSemaine priorites={priorites.data ?? []} modifiable={direction} />
      </Bloc>

      <Bloc titre="Décisions à prendre" compteur={aPrendre.length} lien={{ href: "/decisions", libelle: "Registre" }}>
        {aPrendre.length === 0 ? (
          <p className="py-2 text-sm text-muted-foreground">Aucune décision en attente.</p>
        ) : (
          <ul data-testid="decisions-a-prendre">
            {aPrendre.slice(0, 5).map((d) => {
              const retard = d.echeance !== null && d.echeance < aujourdhui;
              return (
                <li key={d.id}>
                  <Ligne href={`/decisions#${d.ref}`}>
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium">{d.titre}</span>
                      <span className={cn("block text-xs", retard ? "text-destructive" : "text-muted-foreground")}>
                        {d.profiles?.nom ?? "Qui tranche ?"}
                        {d.echeance && ` · ${retard ? "en retard, " : ""}pour le ${date(d.echeance)}`}
                      </span>
                    </span>
                    <Pastille ton={TON_IMPACT[d.impact]}>{d.impact}</Pastille>
                  </Ligne>
                </li>
              );
            })}
          </ul>
        )}
      </Bloc>

      <Bloc titre="Agenda des 7 jours" compteur={nbAgenda} className="lg:row-span-2" lien={{ href: "/agenda", libelle: "Agenda complet" }}>
        <ol className="space-y-3" data-testid="agenda">
          {agenda.map((jour) => (
            <li key={jour.date}>
              <h3 className={cn("mb-1 text-xs font-semibold tracking-wide uppercase", jour.date === aujourdhui ? "text-primary" : "text-muted-foreground")}>{jour.libelle}</h3>
              {jour.elements.length === 0 ? (
                <p className="text-sm text-muted-foreground/70">Rien de prévu</p>
              ) : (
                <ul>
                  {jour.elements.slice(0, PAR_JOUR).map((e, i) => (
                    <li key={`${e.type}-${i}`}>
                      <Ligne href={e.href} className="min-h-10 py-1.5">
                        <Pastille ton={TON_AGENDA[e.type] ?? "neutre"} className="shrink-0">
                          {e.heure ?? TYPES_AGENDA[e.type]}
                        </Pastille>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate">{e.titre}</span>
                          {e.detail && <span className="block truncate text-xs text-muted-foreground">{e.detail}</span>}
                        </span>
                      </Ligne>
                    </li>
                  ))}
                  {jour.elements.length > PAR_JOUR && (
                    <li className="py-1 text-xs text-muted-foreground">et {jour.elements.length - PAR_JOUR} autre{jour.elements.length - PAR_JOUR > 1 ? "s" : ""}</li>
                  )}
                </ul>
              )}
            </li>
          ))}
        </ol>
      </Bloc>

      {direction && (
        <Bloc titre="Revue de la semaine" className="lg:col-span-2">
          <RevueSemaine points={points.data ?? []} coches={(coches.data ?? []).map((c) => c.point_id)} modifiable />
        </Bloc>
      )}
    </section>
  );
}
