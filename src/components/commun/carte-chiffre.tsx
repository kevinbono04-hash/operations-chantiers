import type { LucideIcon } from "lucide-react";
import Link from "next/link";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export function CarteChiffre({
  libelle,
  valeur,
  detail,
  Icone,
  ton = "neutre",
  href,
}: {
  libelle: string;
  valeur: string;
  detail?: React.ReactNode;
  Icone?: LucideIcon;
  ton?: "neutre" | "bon" | "alerte" | "danger";
  href?: string;
}) {
  const contenu = (
    <Card
      className={cn(
        "h-full gap-1 px-4 py-4 transition-colors",
        href && "hover:border-primary/40 hover:bg-accent/40",
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-muted-foreground">{libelle}</span>
        {Icone && (
          <Icone
            className={cn(
              "size-4 shrink-0",
              ton === "bon" && "text-success",
              ton === "alerte" && "text-warning",
              ton === "danger" && "text-destructive",
              ton === "neutre" && "text-muted-foreground",
            )}
            aria-hidden="true"
          />
        )}
      </div>
      <span
        className={cn(
          "chiffres text-xl font-semibold tracking-tight lg:text-2xl",
          ton === "danger" && "text-destructive",
        )}
      >
        {valeur}
      </span>
      {detail && <span className="text-xs text-muted-foreground">{detail}</span>}
    </Card>
  );
  return href ? (
    <Link href={href} className="block rounded-xl focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
      {contenu}
    </Link>
  ) : (
    contenu
  );
}
