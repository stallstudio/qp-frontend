/**
 * Le chemin de la page d'un parc, SANS la langue.
 *
 * ⚠️ `slug`, jamais `identifier` : l'adresse publique suit le nom du parc,
 * l'identifiant est la clé interne (favoris, alertes, rappels). Un lien fait
 * avec l'identifiant marche aussi — c'est ce que portent les notifications —,
 * au prix d'une redirection.
 */
export function getParkLink(park: { slug: string }): string {
  return `/park/${park.slug}`;
}

export type PageSearchParams = Record<string, string | string[] | undefined>;

/**
 * `path` avec les paramètres de la page demandée, pour rediriger une ancienne
 * adresse sans les perdre : une notification ouvre la bonne file (`?queue=`) ou
 * le bon onglet (`?tab=shows`).
 */
export function withSearchParams(path: string, params: PageSearchParams): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    for (const item of Array.isArray(value) ? value : [value]) {
      if (item !== undefined) query.append(key, item);
    }
  }
  const search = query.toString();
  return search ? `${path}?${search}` : path;
}
