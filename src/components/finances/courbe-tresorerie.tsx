"use client";

import { useTheme } from "next-themes";
import { useSyncExternalStore } from "react";
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { date as dateFr, euros } from "@/lib/format";
import { couleurTrait } from "@/lib/societes";

export type SerieTresorerie = {
  id: string;
  nom: string;
  couleur: string;
  points: { date: string; solde: number }[];
};

const court = (jour: string) => `${jour.slice(8, 10)}/${jour.slice(5, 7)}`;

/** « 120 k€ », « −8 k€ », « 950 € » : axe des montants. */
function compact(v: number): string {
  const signe = v < 0 ? "−" : "";
  const a = Math.abs(v);
  if (a >= 1_000_000) return `${signe}${new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 }).format(a / 1_000_000)} M€`;
  if (a >= 10_000) return `${signe}${new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 }).format(a / 1_000)} k€`;
  return `${signe}${new Intl.NumberFormat("fr-FR").format(a)} €`;
}

/** Graduations rondes (pas de 1, 2, 2,5 ou 5 × 10ⁿ), 0 toujours inclus, 7 au plus. */
export function graduations(min: number, max: number): number[] {
  const bas = Math.min(0, min);
  const haut = Math.max(0, max);
  const etendue = haut - bas || Math.abs(haut) || 1;
  const brut = etendue / 6;
  const puissance = 10 ** Math.floor(Math.log10(brut));
  const pas = [1, 2, 2.5, 5, 10].map((m) => m * puissance).find((p) => p >= brut) ?? 10 * puissance;
  const debut = Math.floor(bas / pas) * pas;
  const fin = Math.ceil(haut / pas) * pas;
  const ticks: number[] = [];
  for (let v = debut; v <= fin + pas / 2; v += pas) ticks.push(Math.round(v));
  return ticks;
}

/**
 * Solde prévu jour par jour, une ligne par société (jamais additionnées : D-076).
 * Ligne en escalier : le solde ne bouge qu'aux jours d'un mouvement.
 */
export function CourbeTresorerie({ series, seuil }: { series: SerieTresorerie[]; seuil: number | null }) {
  const { resolvedTheme } = useTheme();
  // Vrai seulement dans le navigateur : le thème n'est connu qu'après le chargement.
  const monte = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
  const sombre = monte && resolvedTheme === "dark";

  const jours = series[0]?.points.map((p) => p.date) ?? [];
  const donnees = jours.map((jour, i) => ({ jour, ...Object.fromEntries(series.map((s) => [s.id, s.points[i]?.solde ?? null])) }));
  // Une date par semaine, plus le dernier jour (sauf s'il colle à la précédente).
  const valeurs = series.flatMap((s) => s.points.map((p) => p.solde));
  const graduationsY = graduations(Math.min(...valeurs, seuil ?? 0), Math.max(...valeurs, seuil ?? 0));
  const ticks = jours.filter((_, i) => (i % 7 === 0 && jours.length - 1 - i >= 4) || i === jours.length - 1);
  const resume = series
    .map((s) => `${s.nom} : ${euros(s.points[0]?.solde)} aujourd'hui, ${euros(s.points.at(-1)?.solde)} le ${dateFr(jours.at(-1))}`)
    .join(" ; ");

  return (
    <figure className="grid gap-3">
      {series.length > 1 && (
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground" aria-label="Légende">
          {series.map((s) => (
            <li key={s.id} className="flex items-center gap-1.5">
              <span aria-hidden="true" className="h-0.5 w-4 rounded-full" style={{ backgroundColor: couleurTrait(s.couleur, sombre) }} />
              {s.nom}
            </li>
          ))}
        </ul>
      )}
      <div className="h-64 w-full" role="img" aria-label={`Solde prévu sur ${Math.max(0, jours.length - 1)} jours. ${resume}`}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={donnees} margin={{ top: 8, right: 12, bottom: 0, left: 4 }}>
            <CartesianGrid vertical={false} stroke="var(--border)" strokeWidth={1} />
            <XAxis
              dataKey="jour"
              ticks={ticks}
              tickFormatter={court}
              tickLine={false}
              axisLine={{ stroke: "var(--border)" }}
              tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
              tickMargin={10}
              interval={0}
            />
            <YAxis
              ticks={graduationsY}
              domain={[graduationsY[0], graduationsY.at(-1) ?? 0]}
              tickFormatter={compact}
              tickLine={false}
              axisLine={false}
              width={64}
              tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
            />
            <ReferenceLine y={0} stroke="var(--muted-foreground)" strokeWidth={1} />
            {seuil !== null && seuil > 0 && (
              <ReferenceLine
                y={seuil}
                stroke="var(--destructive)"
                strokeOpacity={0.5}
                strokeWidth={1}
                label={{ value: `Seuil ${compact(seuil)}`, position: "insideTopLeft", fill: "var(--muted-foreground)", fontSize: 11 }}
              />
            )}
            <Tooltip
              cursor={{ stroke: "var(--muted-foreground)", strokeWidth: 1 }}
              content={({ active, payload, label }) =>
                active && payload?.length ? (
                  <div className="min-w-44 rounded-lg border bg-popover px-3 py-2 text-xs shadow-md">
                    <p className="mb-1 text-muted-foreground">{dateFr(String(label))}</p>
                    <ul className="grid gap-1">
                      {series.map((s) => {
                        const v = payload.find((p) => p.dataKey === s.id)?.value;
                        return (
                          <li key={s.id} className="flex items-center gap-2">
                            <span aria-hidden="true" className="h-0.5 w-3 rounded-full" style={{ backgroundColor: couleurTrait(s.couleur, sombre) }} />
                            <span className="chiffres font-semibold text-foreground">{euros(typeof v === "number" ? v : null)}</span>
                            <span className="truncate text-muted-foreground">{s.nom}</span>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                ) : null
              }
            />
            {series.map((s) => (
              <Line
                key={s.id}
                dataKey={s.id}
                name={s.nom}
                type="stepAfter"
                stroke={couleurTrait(s.couleur, sombre)}
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
                dot={false}
                activeDot={{ r: 4, strokeWidth: 2, stroke: "var(--card)" }}
                isAnimationActive={false}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
      <figcaption className="text-xs text-muted-foreground">
        Solde prévu en fin de journée. Les mouvements en retard (factures échues, dépenses à régler) comptent aujourd&apos;hui.
      </figcaption>
    </figure>
  );
}

/**
 * Petite courbe du solde prévu d'une seule société (tableau de bord) : pas d'axe ni de légende,
 * la valeur du jour s'affiche au survol. Le zéro (et le seuil bas s'il est réglé) reste visible.
 */
export function MiniCourbe({ serie, seuil }: { serie: SerieTresorerie; seuil: number | null }) {
  const { resolvedTheme } = useTheme();
  const monte = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
  const couleur = couleurTrait(serie.couleur, monte && resolvedTheme === "dark");
  const valeurs = serie.points.map((p) => p.solde);
  const bas = Math.min(...valeurs, 0, seuil ?? 0);
  const haut = Math.max(...valeurs, 0);
  const marge = (haut - bas || Math.abs(haut) || 1) * 0.08;
  const dernier = serie.points.at(-1);
  return (
    <div
      className="h-20 w-full"
      role="img"
      aria-label={`Solde prévu de ${serie.nom} : ${euros(serie.points[0]?.solde)} aujourd'hui, ${euros(dernier?.solde)} le ${dateFr(dernier?.date)}.`}
    >
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={serie.points} margin={{ top: 6, right: 6, bottom: 6, left: 6 }}>
          <XAxis dataKey="date" hide />
          <YAxis hide domain={[bas - marge, haut + marge]} />
          <ReferenceLine y={0} stroke="var(--border)" strokeWidth={1} />
          {seuil !== null && seuil > 0 && <ReferenceLine y={seuil} stroke="var(--destructive)" strokeOpacity={0.4} strokeDasharray="3 3" strokeWidth={1} />}
          <Tooltip
            cursor={{ stroke: "var(--muted-foreground)", strokeWidth: 1 }}
            content={({ active, payload }) =>
              active && payload?.length ? (
                <div className="rounded-lg border bg-popover px-2.5 py-1.5 text-xs shadow-md">
                  <p className="text-muted-foreground">{dateFr(String(payload[0].payload.date))}</p>
                  <p className="chiffres font-semibold text-foreground">{euros(Number(payload[0].value))}</p>
                </div>
              ) : null
            }
          />
          <Line
            dataKey="solde"
            type="stepAfter"
            stroke={couleur}
            strokeWidth={2}
            dot={false}
            activeDot={{ r: 4, stroke: "var(--card)", strokeWidth: 2, fill: couleur }}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
