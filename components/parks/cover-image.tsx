"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { CoverImage } from "@/types/api";

const DEFAULT_COVER = "/default_cover.webp";

type ParkCoverImageProps = {
  parkIdentifier: string;
  parkName: string;
  coverUrls: CoverImage[] | null;
  imageScale: number;
};

export default function ParkCoverImage({
  parkIdentifier,
  parkName,
  coverUrls,
  imageScale,
}: ParkCoverImageProps) {
  // `null` tant que la bannière n'est pas choisie (l'ordre de rotation vit dans
  // `localStorage`, lisible seulement après l'hydratation), ou s'il n'y en a pas.
  const [selectedCover, setSelectedCover] = useState<CoverImage | null>(null);
  const [isImageLoaded, setIsImageLoaded] = useState(false);
  const hasProcessedRef = useRef<string | null>(null);

  useEffect(() => {
    if (hasProcessedRef.current === parkIdentifier) return;

    if (!coverUrls || coverUrls.length === 0) {
      setSelectedCover(null);
    } else {
      let allIndexes: Record<string, number> = {};

      try {
        allIndexes = JSON.parse(
          localStorage.getItem("park-cover-index") || "{}",
        );
      } catch {
        allIndexes = {};
      }

      const currentIndex = allIndexes[parkIdentifier] ?? -1;
      const nextIndex = (currentIndex + 1) % coverUrls.length;

      setSelectedCover(coverUrls[nextIndex]);
      setIsImageLoaded(false);

      allIndexes[parkIdentifier] = nextIndex;
      localStorage.setItem("park-cover-index", JSON.stringify(allIndexes));
    }

    hasProcessedRef.current = parkIdentifier;
  }, [coverUrls, parkIdentifier]);

  // ⚠️ **Seule l'image OPTIMISÉE est demandée, jamais l'original.** Ce composant
  // téléchargeait aussi le fichier d'origine du CDN (300 à 900 Ko) et attendait
  // sa fin pour révéler la bannière, puis préchargeait deux autres originaux que
  // la page n'affiche jamais sous cette URL.
  const showDefaultCover = !selectedCover || !isImageLoaded;

  return (
    <>
      {selectedCover && (
        <Image
          key={selectedCover.url}
          src={selectedCover.url}
          alt={parkName}
          fill
          sizes="(max-width: 896px) 100vw, 896px"
          className="absolute inset-0 object-cover"
          style={{
            transform: `scale(${imageScale})`,
          }}
          onLoad={() => setIsImageLoaded(true)}
          priority
        />
      )}

      <Image
        src={DEFAULT_COVER}
        alt={parkName}
        fill
        sizes="(max-width: 896px) 100vw, 896px"
        className="absolute inset-0 object-cover"
        style={{
          transform: `scale(${imageScale})`,
          opacity: showDefaultCover ? 1 : 0,
          transition: "opacity 500ms ease-in-out",
        }}
        fetchPriority="high"
        loading="eager"
        priority
      />

      {/* ⚠️ `pointer-events-none` : un crédit n'est pas une cible. Le même bloc,
          dans le popup de détail d'une attraction, se posait sur la croix de
          fermeture et lui volait ses clics. Rien ne le recouvre ICI aujourd'hui,
          mais les deux crédits sont censés rester identiques — et le prochain
          bouton posé dans ce coin retrouverait le même piège. */}
      {selectedCover?.credit && (
        <div className="pointer-events-none absolute top-3 right-4 z-50">
          <span className="text-[10px] text-white/60">
            © {selectedCover.credit}
          </span>
        </div>
      )}
    </>
  );
}
