import type { PoiKind } from "@/lib/poi-kinds";
import type { FastLanePrice, PoiPrice } from "@/lib/poi-facts";
import type { PoiMenuLink } from "@/types/waitTime";

/** Un créneau d'ouverture, bornes en ISO 8601 (UTC). */
export type PoiHoursSlot = {
  openTime: string;
  closeTime: string;
  /**
   * Nom du créneau tel que la source le publie (« dinner » chez Efteling),
   * donc NON TRADUIT. `null` sur la quasi-totalité des créneaux.
   */
  label: string | null;
};

/**
 * Les heures d'ouverture du jour d'un POI — restaurant, boutique, attraction,
 * hôtel, service —, lues dans `poi_hours`.
 *
 * ⚠️ **Rien à voir avec les représentations** (`ShowTime`) : ici chaque créneau
 * est une PLAGE dont les deux bornes sont connues. Les spectacles gardent leur
 * table et leur type.
 */
export type PoiHours = {
  poiId: number;
  name: string;
  kind: PoiKind;
  /** Même règle que `WaitTime.eventId` : un POI tagué ne vit que dans sa carte d'événement. */
  eventId: number | null;
  banner: string | null;
  zone: string | null;
  menu: string | null;
  /** Voir `WaitTime.menus`. */
  menus: PoiMenuLink[] | null;
  /**
   * Niveau de peur d'une maison hantée, de 1 à 5, et son prix d'accès en plus
   * de l'entrée — `null` quand la source n'en publie pas, c'est-à-dire presque
   * partout. Voir `lib/poi-facts.ts`.
   */
  fearLevel: number | null;
  price: PoiPrice | null;
  /** Prix du coupe-file, à l'unité. Absent quand aucune boutique n'en publie. */
  fastLane?: FastLanePrice;
  /** Triés par ouverture. */
  slots: PoiHoursSlot[];
};
