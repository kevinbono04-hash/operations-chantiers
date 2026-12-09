import { ShieldCheck } from "lucide-react";

export function AccesRefuse() {
  return (
    <p role="status" className="mb-5 flex items-center gap-2 rounded-lg border border-warning/40 bg-warning/10 px-3 py-2 text-sm">
      <ShieldCheck className="size-4 shrink-0 text-warning" aria-hidden="true" />
      Cette page est réservée à d&apos;autres rôles. Vous avez été redirigé vers votre tableau de bord.
    </p>
  );
}
