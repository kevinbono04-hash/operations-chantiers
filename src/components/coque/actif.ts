import type { EntreeMenu } from "@/lib/roles";

/** Une entrée de menu est active si on est sur sa page ou une sous-page. */
export function estActif(cheminCourant: string, href: string): boolean {
  if (href === "/") return cheminCourant === "/";
  return cheminCourant === href || cheminCourant.startsWith(`${href}/`);
}

/** Une section du menu est active sur sa page et sur chacun de ses onglets. */
export function sectionActive(cheminCourant: string, entree: EntreeMenu): boolean {
  return [entree.href, ...(entree.onglets ?? []).map((o) => o.href)].some((h) => estActif(cheminCourant, h));
}
