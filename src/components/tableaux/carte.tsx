"use client";

import "leaflet/dist/leaflet.css";
import { useEffect, useRef } from "react";

export type PointCarte = {
  type: "operation" | "chantier";
  ref: string;
  titre: string;
  statut: string;
  lat: number;
  lng: number;
  href: string;
};

// Couleur par statut (même logique que les pastilles de l'application).
export const COULEURS_CARTE: { libelle: string; couleur: string; statuts: string[] }[] = [
  { libelle: "Opération en prospection", couleur: "#64748b", statuts: ["Nouveau", "À chiffrer", "Analysé", "Visité", "Offre faite", "Offre acceptée"] },
  { libelle: "Opération engagée", couleur: "#7c3aed", statuts: ["Compromis", "Acheté", "En travaux"] },
  { libelle: "Opération en vente", couleur: "#16a34a", statuts: ["En vente"] },
  { libelle: "Chantier à venir", couleur: "#2563eb", statuts: ["À préparer", "Planifié"] },
  { libelle: "Chantier en cours", couleur: "#ea580c", statuts: ["En cours", "En pause"] },
  { libelle: "Chantier en réception", couleur: "#ca8a04", statuts: ["Réception", "Réserves"] },
];

function couleur(p: PointCarte) {
  const groupe = COULEURS_CARTE.find((g) => g.libelle.startsWith(p.type === "operation" ? "Opération" : "Chantier") && g.statuts.includes(p.statut));
  return groupe?.couleur ?? "#94a3b8";
}

const echapper = (t: string) => t.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Carte des opérations et chantiers (OpenStreetMap, gratuit, sans clé). */
export function Carte({ points }: { points: PointCarte[] }) {
  const conteneur = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let carte: import("leaflet").Map | undefined;
    let annule = false;
    void import("leaflet").then((L) => {
      if (annule || !conteneur.current) return;
      carte = L.map(conteneur.current, { scrollWheelZoom: false, attributionControl: true });
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      }).addTo(carte);
      const limites: [number, number][] = [];
      for (const p of points) {
        limites.push([p.lat, p.lng]);
        L.circleMarker([p.lat, p.lng], {
          radius: p.type === "chantier" ? 9 : 7,
          color: "#ffffff",
          weight: p.type === "chantier" ? 3 : 2,
          fillColor: couleur(p),
          fillOpacity: 0.95,
        })
          .bindPopup(`<a href="${echapper(p.href)}"><strong>${echapper(p.ref)}</strong></a><br>${echapper(p.titre)}<br><em>${echapper(p.statut)}</em>`)
          .addTo(carte);
      }
      if (limites.length) carte.fitBounds(limites, { padding: [24, 24], maxZoom: 14 });
      else carte.setView([43.7, 7.1], 10);
    });
    return () => {
      annule = true;
      carte?.remove();
    };
  }, [points]);

  return (
    <div>
      <div ref={conteneur} className="z-0 h-72 w-full overflow-hidden rounded-lg border lg:h-96" role="region" aria-label="Carte des opérations et des chantiers" data-testid="carte" />
      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
        {COULEURS_CARTE.map((g) => (
          <li key={g.libelle} className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-full" style={{ backgroundColor: g.couleur }} aria-hidden="true" />
            {g.libelle}
          </li>
        ))}
      </ul>
    </div>
  );
}
