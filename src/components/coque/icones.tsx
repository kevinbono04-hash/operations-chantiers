import {
  Building2,
  HardHat,
  House,
  ListChecks,
  NotebookPen,
  PaintRoller,
  Settings,
  UserRound,
  Users,
  Handshake,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import type { CleIcone } from "@/lib/roles";

export const ICONES: Record<CleIcone, LucideIcon> = {
  accueil: House,
  immobilier: Building2,
  renovation: PaintRoller,
  chantiers: HardHat,
  taches: ListChecks,
  contacts: Users,
  "sous-traitants": Handshake,
  finances: Wallet,
  "comptes-rendus": NotebookPen,
  parametres: Settings,
  moi: UserRound,
};
