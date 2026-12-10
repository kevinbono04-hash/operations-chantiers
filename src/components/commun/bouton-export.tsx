import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Lien de téléchargement d'un export CSV (fichier lisible par Excel). */
export function BoutonExport({ href, className }: { href: string; className?: string }) {
  return (
    <Button asChild variant="outline" className={className ?? "h-11 gap-1.5 lg:h-9"}>
      <a href={href} download>
        <Download className="size-4" aria-hidden="true" />
        <span className="hidden sm:inline">Exporter</span> CSV
      </a>
    </Button>
  );
}
