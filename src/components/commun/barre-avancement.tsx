import { cn } from "@/lib/utils";

/** Avancement réel (barre pleine) comparé au prévu (repère vertical). */
export function BarreAvancement({
  reel,
  prevu,
  libelle,
}: {
  reel: number | null;
  prevu?: number | null;
  libelle: string;
}) {
  const r = Math.max(0, Math.min(100, reel ?? 0));
  const p = prevu === null || prevu === undefined ? null : Math.max(0, Math.min(100, prevu));
  const enRetard = p !== null && r + 5 < p;
  return (
    <div
      role="meter"
      aria-label={libelle}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(r)}
      aria-valuetext={`${Math.round(r)} % réalisé${p !== null ? `, ${Math.round(p)} % prévu` : ""}`}
      className="relative h-2.5 w-full overflow-visible rounded-full bg-muted"
    >
      <div
        className={cn("h-full rounded-full", enRetard ? "bg-warning" : "bg-primary")}
        style={{ width: `${r}%` }}
      />
      {p !== null && (
        <div
          className="absolute -top-1 h-4.5 w-0.5 rounded-full bg-foreground/60"
          style={{ left: `calc(${p}% - 1px)` }}
          aria-hidden="true"
        />
      )}
    </div>
  );
}
