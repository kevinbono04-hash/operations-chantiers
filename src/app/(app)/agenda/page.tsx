import { ChevronLeft, ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { DialogueRendezVous, RetirerRendezVous } from "@/components/agenda";
import { EnTetePage } from "@/components/commun/en-tete-page";
import { Pastille } from "@/components/commun/pastille";
import { TON_AGENDA } from "@/components/tableaux/semaine";
import { aujourdhuiParis } from "@/lib/format";
import { elementsDuJour, libelleJour, periodeAgenda, TYPES_AGENDA, type ElementAgenda, type VueAgenda } from "@/lib/semaine";
import { lireAgenda } from "@/lib/semaine-serveur";
import { exigerAcces } from "@/lib/session";
import { lireSocieteActive } from "@/lib/societes-serveur";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Agenda" };

const JOURS_COURTS = ["Lun.", "Mar.", "Mer.", "Jeu.", "Ven.", "Sam.", "Dim."];
const PAR_CASE = 3;

export default async function PageAgenda({ searchParams }: PageProps<"/agenda">) {
  const { supabase, profil } = await exigerAcces("/agenda");
  const sp = await searchParams;
  const vue: VueAgenda = sp.vue === "mois" ? "mois" : "semaine";
  const aujourdhui = aujourdhuiParis();
  const ancre = typeof sp.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(sp.date) ? sp.date : aujourdhui;
  const periode = periodeAgenda(vue, ancre);
  const active = await lireSocieteActive();
  const execution = profil.role === "execution";
  const [elements, profils, chantiers, operations] = await Promise.all([
    lireAgenda(supabase, periode.debut, active?.id ?? null, periode.fin),
    supabase.from("profiles").select("id, nom").eq("actif", true).neq("role", "sous_traitant").is("archived_at", null).order("nom"),
    supabase.from("chantiers").select("id, ref, nom").neq("statut", "Terminé").is("archived_at", null).order("ref"),
    execution
      ? Promise.resolve({ data: [] as { id: string; ref: string | null; titre: string | null }[] })
      : supabase.from("operations").select("id, ref, titre").not("statut", "in", "(Vendu,Abandonné)").is("archived_at", null).order("ref"),
  ]);
  const lien = (v: VueAgenda, d: string) => `/agenda?vue=${v}&date=${d}`;
  const dansLeMois = (jour: string) => jour.slice(0, 7) === ancre.slice(0, 7);

  return (
    <>
      <EnTetePage
        titre="Agenda"
        description="Rendez-vous, visites, échéances, actes et fins de chantier : tout ce qui est daté, à la semaine ou au mois."
        actions={
          <DialogueRendezVous
            jourParDefaut={ancre < aujourdhui ? aujourdhui : ancre}
            moi={profil.id}
            profils={(profils.data ?? []).map((p) => ({ id: p.id, libelle: p.nom ?? "" }))}
            chantiers={(chantiers.data ?? []).map((c) => ({ id: c.id, libelle: `${c.ref} · ${c.nom ?? ""}` }))}
            operations={(operations.data ?? []).map((o) => ({ id: o.id, libelle: `${o.ref} · ${o.titre ?? ""}` }))}
          />
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <nav aria-label="Vue de l'agenda" className="flex rounded-lg border p-0.5">
          {(["semaine", "mois"] as const).map((v) => (
            <Link
              key={v}
              href={lien(v, ancre)}
              aria-current={vue === v ? "page" : undefined}
              className={cn("flex min-h-10 items-center rounded-md px-3 text-sm", vue === v ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground")}
            >
              {v === "semaine" ? "Semaine" : "Mois"}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-1">
          <Link href={lien(vue, periode.precedent)} aria-label="Période précédente" className="flex size-11 items-center justify-center rounded-md border hover:bg-muted lg:size-9">
            <ChevronLeft className="size-4" aria-hidden="true" />
          </Link>
          <Link href={lien(vue, aujourdhui)} className="flex min-h-11 items-center rounded-md border px-3 text-sm hover:bg-muted lg:min-h-9">
            Aujourd&apos;hui
          </Link>
          <Link href={lien(vue, periode.suivant)} aria-label="Période suivante" className="flex size-11 items-center justify-center rounded-md border hover:bg-muted lg:size-9">
            <ChevronRight className="size-4" aria-hidden="true" />
          </Link>
        </div>
        <h2 className="text-lg font-semibold" data-testid="titre-periode">
          {periode.titre}
        </h2>
      </div>

      {vue === "semaine" ? (
        <ol className="grid gap-3 lg:grid-cols-7" data-testid="agenda-semaine">
          {periode.jours.map((jour) => {
            const liste = elementsDuJour(elements, jour);
            return (
              <li key={jour} className={cn("min-w-0 rounded-xl border bg-card p-3 lg:min-h-48 lg:p-2", jour === aujourdhui && "border-primary")}>
                <h3 className={cn("mb-2 text-xs font-semibold tracking-wide uppercase", jour === aujourdhui ? "text-primary" : "text-muted-foreground")}>
                  {libelleJour(jour, aujourdhui)}
                </h3>
                {liste.length === 0 ? (
                  <p className="text-sm text-muted-foreground/70">Rien de prévu</p>
                ) : (
                  <ul className="space-y-1.5">
                    {liste.map((e, i) => (
                      <ElementJour key={`${e.type}-${e.id ?? i}`} e={e} />
                    ))}
                  </ul>
                )}
              </li>
            );
          })}
        </ol>
      ) : (
        <div data-testid="agenda-mois">
          <div className="hidden overflow-hidden rounded-xl border lg:grid lg:grid-cols-7">
            {JOURS_COURTS.map((j) => (
              <div key={j} className="border-b bg-muted/40 px-2 py-1 text-xs font-medium text-muted-foreground">
                {j}
              </div>
            ))}
            {periode.jours.map((jour) => {
              const liste = elementsDuJour(elements, jour);
              return (
                <div key={jour} className={cn("min-h-28 border-r border-b p-1.5 text-xs [&:nth-child(7n)]:border-r-0", !dansLeMois(jour) && "bg-muted/30 text-muted-foreground")}>
                  <Link
                    href={lien("semaine", jour)}
                    className={cn("mb-1 inline-flex size-6 items-center justify-center rounded-full font-medium hover:bg-muted", jour === aujourdhui && "bg-primary text-primary-foreground hover:bg-primary")}
                    aria-label={`Voir la semaine du ${libelleJour(jour, aujourdhui)}`}
                  >
                    {Number(jour.slice(8, 10))}
                  </Link>
                  <ul className="space-y-0.5">
                    {liste.slice(0, PAR_CASE).map((e, i) => (
                      <li key={`${e.type}-${e.id ?? i}`} className="truncate" title={e.titre}>
                        {e.href ? (
                          <Link href={e.href} className="hover:underline">
                            <span className="chiffres text-muted-foreground">{e.heure ?? "•"}</span> {e.titre}
                          </Link>
                        ) : (
                          <>
                            <span className="chiffres text-muted-foreground">{e.heure ?? "•"}</span> {e.titre}
                          </>
                        )}
                      </li>
                    ))}
                    {liste.length > PAR_CASE && <li className="text-muted-foreground">+{liste.length - PAR_CASE} autres</li>}
                  </ul>
                </div>
              );
            })}
          </div>
          <ol className="space-y-3 lg:hidden">
            {periode.jours
              .filter((jour) => dansLeMois(jour))
              .map((jour) => ({ jour, liste: elementsDuJour(elements, jour) }))
              .filter(({ liste }) => liste.length > 0)
              .map(({ jour, liste }) => (
                <li key={jour} className="rounded-xl border bg-card p-3">
                  <h3 className={cn("mb-2 text-xs font-semibold tracking-wide uppercase", jour === aujourdhui ? "text-primary" : "text-muted-foreground")}>
                    {libelleJour(jour, aujourdhui)}
                  </h3>
                  <ul className="space-y-1.5">
                    {liste.map((e, i) => (
                      <ElementJour key={`${e.type}-${e.id ?? i}`} e={e} />
                    ))}
                  </ul>
                </li>
              ))}
          </ol>
        </div>
      )}
    </>
  );
}

function ElementJour({ e }: { e: ElementAgenda }) {
  const contenu = (
    <>
      <Pastille ton={TON_AGENDA[e.type] ?? "neutre"} className="shrink-0">
        {e.heure ?? TYPES_AGENDA[e.type]}
      </Pastille>
      <span className="w-full min-w-0 flex-1">
        <span className="block text-sm leading-snug break-words">{e.titre}</span>
        {e.detail && <span className="block truncate text-xs text-muted-foreground">{e.detail}</span>}
      </span>
    </>
  );
  return (
    <li className="flex items-start gap-1" data-testid="element-agenda">
      {e.href ? (
        <Link href={e.href} className="-mx-1 flex min-h-11 min-w-0 flex-1 items-start gap-2 rounded-md px-1 py-1 hover:bg-accent/50 lg:min-h-0 lg:flex-col lg:gap-0.5">
          {contenu}
        </Link>
      ) : (
        <span className="flex min-h-11 min-w-0 flex-1 items-start gap-2 py-1 lg:min-h-0 lg:flex-col lg:gap-0.5">{contenu}</span>
      )}
      {e.type === "rdv" && e.id && <RetirerRendezVous id={e.id} titre={e.titre} />}
    </li>
  );
}
