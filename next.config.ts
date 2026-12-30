import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./i18n/request.ts");

// Hôtes autorisés pour l'optimiseur d'images (`/_next/image`).
//
// ⚠️ Sans liste, l'optimiseur accepte N'IMPORTE QUELLE URL distante : n'importe
// qui peut faire transiter et redimensionner ses propres images par notre
// serveur (CPU + bande passante à notre charge).
//
// La liste vit ENTIÈREMENT dans `IMAGE_ALLOWED_HOSTS` (`.env`) : ajouter un CDN
// ne doit pas demander de toucher au code. Hôtes séparés par des virgules, `*.`
// accepté en préfixe.
//
// ⚠️ Elle doit couvrir TOUTES les images distantes, y compris celles qu'on ne
// choisit pas explicitement :
//   - le CDN des covers de parcs (et celui de Thrills.world) ;
//   - `lh3.googleusercontent.com` — les photos de profil Google, écrites dans
//     `user.image` par `auth.ts`. L'oublier casse tous les avatars.
//
// Un hôte mal orthographié ne provoque aucune erreur au build : les images
// concernées renvoient simplement 400 à l'exécution.
const allowedImageHosts = [
  ...new Set(
    (process.env.IMAGE_ALLOWED_HOSTS ?? "")
      .split(",")
      .map((host) => host.trim())
      .filter(Boolean),
  ),
];

// Variable absente = on ne casse aucune image, mais l'optimiseur redevient
// ouvert à tous : on le signale au démarrage plutôt que de le laisser passer
// inaperçu.
if (allowedImageHosts.length === 0 && process.env.NODE_ENV === "production") {
  console.warn(
    "[next.config] IMAGE_ALLOWED_HOSTS non défini : l'optimiseur d'images accepte tous les hôtes distants.",
  );
}

const nextConfig: NextConfig = {
  output: "standalone",

  /**
   * ⚠️ **Métadonnées BLOQUANTES pour tout le monde, pas seulement les robots.**
   *
   * Par défaut, Next ne fait attendre `generateMetadata` qu'aux robots qu'il
   * reconnaît ; pour les autres, il diffuse les métadonnées en streaming, dans
   * le corps, une fois résolues. Sur les pages `/park/{parc}/ride/{slug}`, dont
   * les métadonnées attendent la base (parc + attraction), le rendu serveur et
   * l'hydratation ne voyaient alors pas le même arbre : TOUS les `useId` de la
   * page divergeaient (pastilles de famille, déclencheurs Radix, menu de
   * langue) — « A tree hydrated but some attributes… » à chaque lien profond,
   * et des `aria-controls` qui pointaient dans le vide. Mesuré le 2026-10-08 :
   * 4 hydratations ratées sur 4 sans ce réglage, 0 sur 4 avec.
   *
   * Ça ne coûte rien : `generateMetadata` et la page lisent la même résolution
   * mémoïsée (`cache()`), que la page attend de toute façon avant de rendre.
   */
  htmlLimitedBots: /.*/,

  /**
   * ⚠️ **Sharp ne survit pas au build `standalone` sans ça.**
   *
   * Le tracing de Next suit les `require` et copie bien le binaire
   * `@img/sharp-<plateforme>/lib/sharp-<plateforme>.node`. Mais ce binaire
   * charge ENSUITE `libvips-cpp.so` par `dlopen`, à l'exécution : aucune
   * analyse statique ne peut le voir, et la route répond 500 à l'IMPORT du
   * module — hors de tout `try` du handler. Le même piège a déjà coûté l'upload
   * CDN de l'admin.
   *
   * `/api/image` redimensionne les bannières trop lourdes (voir sa route) ;
   * c'est la seule route qui charge sharp explicitement.
   */
  outputFileTracingIncludes: {
    "/api/image": ["./node_modules/@img/**/*", "./node_modules/sharp/**/*"],
  },
  eslint: {
    ignoreDuringBuilds: true,
  },
  typescript: {
    ignoreBuildErrors: false,
  },
  images: {
    remotePatterns:
      allowedImageHosts.length > 0
        ? allowedImageHosts.map((hostname) => ({
            protocol: "https" as const,
            hostname,
          }))
        : [{ protocol: "https" as const, hostname: "**" }],
    // Les covers de parcs et les avatars ne changent quasiment jamais : on garde
    // les variantes optimisées 7 jours au lieu du défaut (60 s), ce qui évite de
    // re-télécharger et ré-encoder la même image en boucle.
    minimumCacheTTL: 60 * 60 * 24 * 7,
    // ⚠️ **WebP seul, pas d'AVIF.** L'image est convertie à la PREMIÈRE demande
    // de chaque taille, pendant que le visiteur attend. Mesuré en production le
    // 2026-12-30 sur des bannières de parc : 0,5 à 0,8 s en AVIF, 0,2 à 0,3 s en
    // WebP, pour un fichier à peine plus lourd.
    formats: ["image/webp"],
    // Aucune image SVG distante n'est attendue : les refuser ferme un vecteur
    // d'injection (un SVG peut embarquer du script).
    dangerouslyAllowSVG: false,
  },
};

export default withNextIntl(nextConfig);
