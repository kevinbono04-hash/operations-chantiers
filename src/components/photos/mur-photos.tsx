"use client";

import { Camera } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ilYA } from "@/lib/format";
import { createClient } from "@/lib/supabase/client";

export type PhotoMur = {
  id: string;
  url: string;
  chantierRef: string;
  legende: string | null;
  prisLe: string;
  auteur: string | null;
};

const TAILLE = 8;

/**
 * Le mur de photos de la direction : les dernières photos de tous les chantiers,
 * et chaque nouvelle photo y apparaît d'elle-même (Supabase Realtime), sans
 * recharger la page (critère de la phase 3).
 */
export function MurPhotos({ initiales, refs }: { initiales: PhotoMur[]; refs: Record<string, string> }) {
  // Les photos arrivées en direct s'ajoutent devant celles chargées par le serveur.
  const [nouvelles, setNouvelles] = useState<PhotoMur[]>([]);
  const supabase = useMemo(() => createClient(), []);
  const photos = useMemo(() => {
    const connues = new Set(initiales.map((p) => p.id));
    return [...nouvelles.filter((p) => !connues.has(p.id)), ...initiales].slice(0, TAILLE);
  }, [nouvelles, initiales]);

  useEffect(() => {
    const canal = supabase
      .channel("mur-photos")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "medias" }, async ({ new: m }) => {
        const media = m as { id: string; miniature_path: string | null; bucket_path: string; chantier_id: string | null; legende: string | null; pris_le: string; type: string; objet_type: string };
        if (media.type !== "photo" || !media.chantier_id || media.objet_type === "depense") return;
        const { data } = await supabase.storage.from("photos").createSignedUrl(media.miniature_path ?? media.bucket_path, 3600);
        if (!data) return;
        setNouvelles((p) =>
          p.some((x) => x.id === media.id)
            ? p
            : [
                { id: media.id, url: data.signedUrl, chantierRef: refs[media.chantier_id!] ?? "", legende: media.legende, prisLe: media.pris_le, auteur: null },
                ...p,
              ].slice(0, TAILLE),
        );
      })
      .subscribe();
    return () => {
      void supabase.removeChannel(canal);
    };
  }, [supabase, refs]);

  if (photos.length === 0) {
    return (
      <p className="flex items-center gap-2 py-3 text-sm text-muted-foreground">
        <Camera className="size-4" aria-hidden="true" /> Aucune photo pour l&apos;instant.
      </p>
    );
  }
  return (
    <ul className="grid grid-cols-2 gap-2 py-1 sm:grid-cols-4" aria-label="Dernières photos des chantiers" data-testid="mur-photos">
      {photos.map((p) => (
        <li key={p.id}>
          <Link
            href={`/chantiers/${p.chantierRef}?onglet=photos`}
            className="group relative block aspect-[4/3] overflow-hidden rounded-lg bg-muted"
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- lien temporaire vers un bucket privé */}
            <img src={p.url} alt={p.legende ?? `Photo ${p.chantierRef}`} loading="lazy" className="size-full object-cover transition-transform group-hover:scale-[1.03]" />
            <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent px-2 pt-6 pb-1.5 text-xs text-white">
              <span className="font-semibold">{p.chantierRef}</span> · {ilYA(p.prisLe)}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
