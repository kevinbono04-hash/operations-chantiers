import type { LucideIcon } from "lucide-react";
import { Inbox } from "lucide-react";

export function EtatVide({
  titre,
  description,
  Icone = Inbox,
  action,
}: {
  titre: string;
  description?: string;
  Icone?: LucideIcon;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed px-6 py-10 text-center">
      <span className="mb-3 flex size-11 items-center justify-center rounded-full bg-muted">
        <Icone className="size-5 text-muted-foreground" aria-hidden="true" />
      </span>
      <p className="font-medium">{titre}</p>
      {description && <p className="mt-1 max-w-sm text-sm text-muted-foreground">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
