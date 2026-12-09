"use client";

import { ChevronDown } from "lucide-react";
import { useId, useState } from "react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

// Champs de formulaire communs : zones tactiles de 44 px sur téléphone (CLAUDE.md §7.7),
// nombres au format français, listes natives (le sélecteur de l'iPhone s'ouvre).

export const CLASSE_CHAMP = "h-11 text-base lg:h-10 lg:text-sm";

export function Champ({
  libelle,
  aide,
  htmlFor,
  children,
  className,
}: {
  libelle: React.ReactNode;
  aide?: React.ReactNode;
  htmlFor?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-1.5", className)}>
      <label htmlFor={htmlFor} className="text-sm font-medium">
        {libelle}
      </label>
      {children}
      {aide && <p className="text-xs text-muted-foreground">{aide}</p>}
    </div>
  );
}

const formateur = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 });

/** « 1 234 567,5 » ou « 1234567.5 » → 1234567.5 ; vide → null ; illisible → undefined. */
export function lireNombre(texte: string): number | null | undefined {
  const propre = texte.replace(/[\s  €%]/g, "").replace(",", ".");
  if (propre === "") return null;
  const n = Number(propre);
  return Number.isFinite(n) ? n : undefined;
}

/**
 * Saisie d'un nombre : affiché « 1 234 567 » au repos, brut pendant la frappe.
 * `onValeur` reçoit un nombre (ou null si vide) à chaque frappe valide.
 */
export function ChampNombre({
  libelle,
  valeur,
  onValeur,
  unite,
  aide,
  placeholder,
  disabled,
  min = 0,
  className,
  id: idFourni,
  onBlur,
}: {
  libelle: React.ReactNode;
  valeur: number | null;
  onValeur: (v: number | null) => void;
  unite?: string;
  aide?: React.ReactNode;
  placeholder?: string;
  disabled?: boolean;
  min?: number;
  className?: string;
  id?: string;
  onBlur?: () => void;
}) {
  const idAuto = useId();
  const id = idFourni ?? idAuto;
  const [enSaisie, setEnSaisie] = useState<string | null>(null);
  const affiche = enSaisie ?? (valeur === null ? "" : formateur.format(valeur));
  const invalide = enSaisie !== null && (lireNombre(enSaisie) === undefined || (lireNombre(enSaisie) ?? 0) < min);

  return (
    <Champ libelle={libelle} aide={aide} htmlFor={id} className={className}>
      <div className="relative">
        <Input
          id={id}
          inputMode="decimal"
          autoComplete="off"
          value={affiche}
          placeholder={placeholder}
          disabled={disabled}
          aria-invalid={invalide || undefined}
          onFocus={() => setEnSaisie(valeur === null ? "" : String(valeur).replace(".", ","))}
          onChange={(e) => {
            setEnSaisie(e.target.value);
            const n = lireNombre(e.target.value);
            if (n !== undefined && (n === null || n >= min)) onValeur(n);
          }}
          onBlur={() => {
            setEnSaisie(null);
            onBlur?.();
          }}
          className={cn(CLASSE_CHAMP, "chiffres text-right", unite && "pr-12")}
        />
        {unite && (
          <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm text-muted-foreground">
            {unite}
          </span>
        )}
      </div>
    </Champ>
  );
}

/** Liste déroulante native, stylée comme les autres champs. */
export function SelectNatif({ className, children, ...props }: React.ComponentProps<"select">) {
  return (
    <div className={cn("relative min-w-0", className)}>
      <select
        {...props}
        className={cn(
          CLASSE_CHAMP,
          "w-full min-w-0 appearance-none rounded-lg border border-input bg-transparent px-3 pr-9 outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50 dark:bg-input/30",
        )}
      >
        {children}
      </select>
      <ChevronDown
        className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted-foreground"
        aria-hidden="true"
      />
    </div>
  );
}

/** Curseur (input range natif : accessible au clavier et au doigt). */
export function Curseur({
  libelle,
  valeur,
  min,
  max,
  pas,
  onValeur,
  disabled,
}: {
  libelle: string;
  valeur: number;
  min: number;
  max: number;
  pas: number;
  onValeur: (v: number) => void;
  disabled?: boolean;
}) {
  return (
    <input
      type="range"
      aria-label={libelle}
      min={min}
      max={max}
      step={pas}
      value={Math.min(max, Math.max(min, valeur))}
      disabled={disabled}
      onChange={(e) => onValeur(Number(e.target.value))}
      className="h-6 w-full cursor-pointer accent-primary disabled:cursor-not-allowed"
    />
  );
}
