import { cn } from "@/lib/utils";

/** Notre marque : un toit (l'immobilier) posé sur une poutre (le chantier). */
export function LogoMarque({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={cn("size-8 shrink-0", className)}>
      <rect width="32" height="32" rx="8" className="fill-primary" />
      <path
        d="M8 16.5 16 9.5l8 7"
        fill="none"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="stroke-primary-foreground"
      />
      <rect x="8" y="20.5" width="16" height="3" rx="1.5" className="fill-primary-foreground" opacity="0.85" />
    </svg>
  );
}

export function Logo({ className, compact = false }: { className?: string; compact?: boolean }) {
  return (
    <span className={cn("flex items-center gap-2.5", className)}>
      <LogoMarque />
      {!compact && (
        <span className="leading-tight">
          <span className="block text-sm font-semibold tracking-tight">Opérations</span>
          <span className="block text-xs text-muted-foreground">&amp; Chantiers</span>
        </span>
      )}
    </span>
  );
}
