import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export function Bloc({
  titre,
  lien,
  children,
  className,
  compteur,
}: {
  titre: string;
  lien?: { href: string; libelle: string };
  children: React.ReactNode;
  className?: string;
  compteur?: number;
}) {
  return (
    <Card className={cn("gap-3 py-4", className)}>
      <CardHeader className="flex flex-row items-center justify-between gap-2 px-4">
        <CardTitle className="flex items-center gap-2 text-sm font-semibold">
          <h2>{titre}</h2>
          {compteur !== undefined && (
            <span className="chiffres rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">{compteur}</span>
          )}
        </CardTitle>
        {lien && (
          <Link href={lien.href} className="flex items-center text-xs text-muted-foreground hover:text-foreground">
            {lien.libelle}
            <ChevronRight className="size-3.5" aria-hidden="true" />
          </Link>
        )}
      </CardHeader>
      <CardContent className="px-4">{children}</CardContent>
    </Card>
  );
}

export function Ligne({
  href,
  children,
  className,
}: {
  href?: string;
  children: React.ReactNode;
  className?: string;
}) {
  const classes = cn(
    "flex min-h-11 items-center gap-3 border-b py-2.5 text-sm last:border-b-0",
    href && "-mx-2 rounded-md px-2 hover:bg-accent/50",
    className,
  );
  return href ? (
    <Link href={href} className={classes}>
      {children}
    </Link>
  ) : (
    <div className={classes}>{children}</div>
  );
}

export function Bonjour({ nom, phrase }: { nom: string; phrase: string }) {
  const prenom = nom.split(" ")[0];
  const heure = Number(
    new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hourCycle: "h23", timeZone: "Europe/Paris" }).format(new Date()),
  );
  const salut = heure < 18 ? "Bonjour" : "Bonsoir";
  const jour = new Intl.DateTimeFormat("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "Europe/Paris",
  }).format(new Date());
  return (
    <div className="mb-5 lg:mb-7">
      <p className="text-sm text-muted-foreground first-letter:uppercase">{jour}</p>
      <h1 className="text-xl font-semibold tracking-tight lg:text-2xl">
        {salut} {prenom}
      </h1>
      <p className="mt-1 text-sm text-muted-foreground">{phrase}</p>
    </div>
  );
}
