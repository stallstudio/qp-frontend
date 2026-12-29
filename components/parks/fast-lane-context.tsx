"use client";

import { createContext, useContext } from "react";

/** Un pass coupe-file valable la journée : « Or », 35. */
export type FastLanePass = { name: string; price: number };

type FastLaneContextValue = {
  /** Les noms des files dans ce parc : `fastlane` → « Filotomatix ». */
  queueTypeLabels: Record<string, string> | null;
  /** Les pass journée du parc. */
  passes: { currency: string; items: FastLanePass[] } | null;
};

/**
 * Ce que le PARC dit de son coupe-file, pour les popups. Le prix d'une
 * attraction, lui, voyage avec elle (`WaitTime.fastLane`).
 *
 * ⚠️ **Un contexte et non une prop**, pour la même raison que
 * `TimedKindsProvider` : les popups sont ouverts depuis plusieurs listes, dont
 * la plupart n'ont pas l'usage de cette donnée.
 */
const FastLaneContext = createContext<FastLaneContextValue>({
  queueTypeLabels: null,
  passes: null,
});

export const FastLaneProvider = FastLaneContext.Provider;

export function useFastLane(): FastLaneContextValue {
  return useContext(FastLaneContext);
}
