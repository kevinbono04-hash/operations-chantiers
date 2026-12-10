import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { type PointVisite, VisiteTechnique } from "@/components/renovation/visite-technique";
import { liensPhotos } from "@/lib/photos-serveur";
import { exigerAcces } from "@/lib/session";

export async function generateMetadata({ params }: PageProps<"/renovation/[ref]/visite">): Promise<Metadata> {
  return { title: `Visite ${decodeURIComponent((await params).ref).toUpperCase()}` };
}

export default async function PageVisite({ params }: PageProps<"/renovation/[ref]/visite">) {
  const { supabase } = await exigerAcces("/renovation");
  const ref = decodeURIComponent((await params).ref).toUpperCase();
  const { data: lead } = await supabase.from("leads_renovation").select("id, ref, besoin").eq("ref", ref).is("archived_at", null).maybeSingle();
  if (!lead) notFound();
  const { data: visite } = await supabase
    .from("visites_techniques")
    .select("id, conclusion, synthese, lignes_visite(id, ordre, rubrique, point, reponse, risque, action, archived_at)")
    .eq("lead_id", lead.id)
    .is("archived_at", null)
    .maybeSingle();
  if (!visite) redirect(`/renovation/${ref}`);

  const lignes = visite.lignes_visite.filter((l) => !l.archived_at).sort((a, b) => a.ordre - b.ordre);
  const { data: medias } = lignes.length
    ? await supabase
        .from("medias")
        .select("id, objet_id, bucket_path, miniature_path")
        .eq("objet_type", "point_visite")
        .in("objet_id", lignes.map((l) => l.id))
        .is("archived_at", null)
        .order("pris_le")
    : { data: [] };
  const liens = await liensPhotos(supabase, (medias ?? []).map((m) => m.miniature_path ?? m.bucket_path));
  const points: PointVisite[] = lignes.map((l) => ({
    id: l.id,
    rubrique: l.rubrique,
    point: l.point,
    reponse: l.reponse,
    risque: l.risque,
    action: l.action,
    photos: (medias ?? []).filter((m) => m.objet_id === l.id).flatMap((m) => {
      const url = liens.get(m.miniature_path ?? m.bucket_path);
      return url ? [{ id: m.id, url }] : [];
    }),
  }));

  return (
    <>
      <header className="mx-auto mb-4 max-w-2xl">
        <p className="text-sm text-muted-foreground">
          <Link href={`/renovation/${ref}`} className="hover:underline">
            {ref}
          </Link>{" "}
          / Visite technique
        </p>
        <h1 className="text-xl font-semibold tracking-tight">{lead.besoin}</h1>
      </header>
      <VisiteTechnique visiteId={visite.id} leadRef={ref} points={points} conclusionInitiale={visite.conclusion} syntheseInitiale={visite.synthese} />
    </>
  );
}
