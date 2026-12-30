"use client";

import { useState } from "react";
import Image from "next/image";
import { CoverImage } from "@/types/api";
import { cn } from "@/lib/utils";

const DEFAULT_COVER = "/default_cover.webp";

type ParkCoverImageProps = {
  parkName: string;
  coverUrls: CoverImage[] | null;
  // Tirage au sort de la bannière, entre 0 et 1.
  //
  // ⚠️ **Fait par le SERVEUR** (`Math.random()` ici donnerait deux bannières
  // différentes au rendu serveur et à l'hydratation). C'est ce qui met la bonne
  // bannière et son aperçu dans le HTML : le flou est là dès le premier
  // affichage, et le navigateur précharge l'image sans attendre le JavaScript.
  coverSeed: number;
  imageScale: number;
};

/**
 * La bannière d'un parc : son aperçu flouté tout de suite, puis la photo qui se
 * révèle en fondu par-dessus.
 *
 * ⚠️ **Seule l'image OPTIMISÉE est demandée, jamais l'original** (300 à 900 Ko
 * sur le CDN).
 */
export default function ParkCoverImage({
  parkName,
  coverUrls,
  coverSeed,
  imageScale,
}: ParkCoverImageProps) {
  // Figée au montage : un rafraîchissement des données ne change pas d'image.
  const [cover] = useState<CoverImage | null>(() =>
    coverUrls?.length
      ? coverUrls[Math.floor(coverSeed * coverUrls.length) % coverUrls.length]
      : null,
  );
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  const blur = failed ? undefined : cover?.blur;
  const transform = `scale(${imageScale})`;

  return (
    <>
      {blur ? (
        // Agrandi au-delà du cadre : un flou s'éclaircit sur ses bords.
        <div
          aria-hidden="true"
          className="absolute inset-0 scale-125 bg-cover bg-center blur-2xl"
          style={{ backgroundImage: `url("${blur}")` }}
        />
      ) : (
        // Pas de bannière, pas encore d'aperçu, ou photo illisible.
        <Image
          src={DEFAULT_COVER}
          alt={cover && !failed ? "" : parkName}
          fill
          sizes="(max-width: 896px) 100vw, 896px"
          className="absolute inset-0 object-cover"
          style={{ transform }}
          priority
        />
      )}

      {cover && !failed && (
        <Image
          src={cover.url}
          alt={parkName}
          fill
          sizes="(max-width: 896px) 100vw, 896px"
          className={cn(
            "absolute inset-0 object-cover transition-opacity duration-700 ease-out motion-reduce:transition-none",
            loaded ? "opacity-100" : "opacity-0",
          )}
          style={{ transform }}
          onLoad={() => setLoaded(true)}
          onError={() => setFailed(true)}
          priority
        />
      )}

      {/* ⚠️ `pointer-events-none` : un crédit n'est pas une cible. Le même bloc,
          dans le popup de détail d'une attraction, se posait sur la croix de
          fermeture et lui volait ses clics. Rien ne le recouvre ICI aujourd'hui,
          mais les deux crédits sont censés rester identiques — et le prochain
          bouton posé dans ce coin retrouverait le même piège. */}
      {cover?.credit && !failed && (
        <div className="pointer-events-none absolute top-3 right-4 z-50">
          <span className="text-[10px] text-white/60">© {cover.credit}</span>
        </div>
      )}
    </>
  );
}
