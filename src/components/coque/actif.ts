/** Une entrée de menu est active si on est sur sa page ou une sous-page. */
export function estActif(cheminCourant: string, href: string): boolean {
  if (href === "/") return cheminCourant === "/";
  return cheminCourant === href || cheminCourant.startsWith(`${href}/`);
}
